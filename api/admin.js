// The owner's back office (admin.html). Every call needs the ADMIN_PASSWORD in the x-admin-key header;
// without a long enough ADMIN_PASSWORD set on the server, nobody gets in at all.
//   POST /api/admin {do, ...}              everything except pictures
//   PUT  /api/admin?kind=day|stamp&id=...  a JPEG: becomes that day's or stamp's art
import { createHash, timingSafeEqual } from 'node:crypto'
import { db, json, failFrom, body } from './_lib.js'
import { normalise } from './cards.js'

const digest = (s) => createHash('sha256').update(String(s)).digest()
async function refuse(req) {
  const want = process.env.ADMIN_PASSWORD || ''
  if (want.length < 16) return json({ error: { code: 'admin_off' } }, 503)
  if (timingSafeEqual(digest(req.headers.get('x-admin-key')), digest(want))) return null
  await new Promise((r) => setTimeout(r, 800)) // slow down guessing
  return json({ error: { code: 'wrong_password' } }, 401)
}
const bad = (what) => json({ error: { code: 'validation_failed', what } }, 400)
const text = (s, max) => String(s ?? '').trim().slice(0, max)
// a query's answer, or throw so the handler reports it
const ok = async (q) => { const r = await q; if (r.error) throw r.error; return r }
const count = async (table, f = (q) => q) => (await ok(f(db.from(table).select('*', { count: 'exact', head: true })))).count

const actions = {
  async overview() {
    const day = new Date(Date.now() - 864e5).toISOString()
    const [visitors, cards, today, opens, held, reports, stamps] = await Promise.all([
      count('profiles'), count('cards'), count('cards', (q) => q.gte('posted_at', day)),
      count('deliveries', (q) => q.gte('first_opened_at', day)), count('cards', (q) => q.eq('status', 'held')),
      count('reports', (q) => q.is('resolved_at', null)), count('user_stamps')])
    return { visitors, cards, today, opens, held, reports, stamps }
  },
  async cards({ status }) {
    let q = db.from('cards').select('id, sender_id, day_n, to_name, from_name, message, status, moderation, posted_at, card_stamps(position, stamp_id), profiles!cards_sender_id_fkey(banned_at), reports(reason, note, resolved_at)')
    if (['live', 'held', 'removed', 'recalled'].includes(status)) q = q.eq('status', status)
    // ponytail: the newest 100; add paging when there are more cards than you can scroll
    return { cards: (await ok(q.order('posted_at', { ascending: false }).limit(100))).data }
  },
  async card({ id, status }) {
    if (!['live', 'removed'].includes(status)) return bad('status')
    // a card its sender took back stays taken back
    const { data } = await ok(db.from('cards').update({ status }).eq('id', String(id)).neq('status', 'recalled').select('id'))
    if (!data.length) return bad('id')
    await ok(db.from('reports').update({ resolved_at: new Date().toISOString() }).eq('card_id', String(id)).is('resolved_at', null))
    return { done: true }
  },
  async ban({ sender, on }) {
    if (!/^[0-9a-f-]{36}$/i.test(sender)) return bad('sender')
    await ok(db.from('profiles').update({ banned_at: on ? new Date().toISOString() : null }).eq('id', sender))
    if (on) await ok(db.from('cards').update({ status: 'removed' }).eq('sender_id', sender).neq('status', 'recalled'))
    return { done: true }
  },
  async catalog() {
    const [days, stamps] = await Promise.all([ok(db.from('days').select('*').order('n')), ok(db.from('stamps').select('*').order('sort'))])
    return { days: days.data, stamps: stamps.data }
  },
  async day({ n, line, art }) {
    const up = {}
    if (line !== undefined && !(up.line = text(line, 60))) return bad('line')
    if (art === null) up.art_path = null // back to the built-in picture
    const { data } = await ok(db.from('days').update(up).eq('n', Number(n)).select('n'))
    return data.length ? { done: true } : bad('n')
  },
  async stamp({ id, name, artist, note, day, art }) {
    const up = {}
    if (name !== undefined && !(up.name = text(name, 40))) return bad('name')
    if (artist !== undefined) up.artist = text(artist, 60) || null
    if (note !== undefined) up.note = text(note, 240) || null
    if (art === null) up.art_path = null
    if (day !== undefined) {
      if (!/^guest-/.test(id) || !(day === null || (Number.isInteger(day) && day >= 1 && day <= 12))) return bad('day')
      up.day_n = day
    }
    const { data } = await ok(db.from('stamps').update(up).eq('id', String(id)).select('id'))
    return data.length ? { done: true } : bad('id')
  },
  async secrets() { return { secrets: (await ok(db.rpc('admin_secrets'))).data } },
  async addSecret({ stamp, phrase }) {
    const words = normalise(text(phrase, 60))
    if (words.length < 3) return bad('phrase')
    await ok(db.rpc('admin_add_secret', { sid: String(stamp), words }))
    return actions.secrets()
  },
  async dropSecret({ id }) { await ok(db.rpc('admin_drop_secret', { tid: Number(id) })); return actions.secrets() },
}

const run = async (fn) => {
  try { const r = await fn(); return r instanceof Response ? r : json(r) } catch (e) { return failFrom(e) }
}

export async function POST(req) {
  const no = await refuse(req)
  if (no) return no
  const b = await body(req)
  return Object.hasOwn(actions, b.do) ? run(() => actions[b.do](b)) : bad('do')
}

export async function PUT(req) {
  const no = await refuse(req)
  if (no) return no
  const q = new URL(req.url).searchParams, id = q.get('id') || ''
  const [table, key] = q.get('kind') === 'day' ? ['days', 'n'] : ['stamps', 'id']
  if (!(table === 'days' ? /^([1-9]|1[0-2])$/ : /^[a-z]+-\d+$/).test(id)) return bad('id')
  const pic = new Uint8Array(await req.arrayBuffer())
  if (!(pic[0] === 0xff && pic[1] === 0xd8 && pic[2] === 0xff) || pic.length > 4e6) return bad('picture')
  return run(async () => {
    if (!(await ok(db.storage.listBuckets())).data.some((b) => b.name === 'art')) await ok(db.storage.createBucket('art', { public: true }))
    // a new name every time, so it can be cached forever; random, so unreleased art can't be guessed
    const path = `${table}/${id}-${crypto.randomUUID()}.jpg`
    await ok(db.storage.from('art').upload(path, pic, { contentType: 'image/jpeg', cacheControl: '31536000' }))
    const url = db.storage.from('art').getPublicUrl(path).data.publicUrl
    const { data } = await ok(db.from(table).update({ art_path: url }).eq(key, id).select(key))
    return data.length ? { url } : bad('id')
  })
}
