// POST   /api/cards          post a card: checks it, saves it, returns its short id and any new stamps
// GET    /api/cards?id=...   read a card for showing (public: the link is the key)
// DELETE /api/cards?id=...   the sender takes it back
import { db, PREVIEW, json, fail, failFrom, user, body, isId } from './_lib.js'

// ---------- tidying what people type ----------
// control characters, bidi overrides and zero-width characters never reach the card
const clean = (s, max) => String(s ?? '').replace(/[\u0000-\u0009\u000B-\u001F\u007F​-‏‪-‮⁠-⁩﻿]/g, '').trim().slice(0, max)
// the card's words for matching secret words: no accents, no punctuation, single spaces
export const normalise = (s) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()

// ---------- short ids: 7 random base58 characters (no 0 O I l) ----------
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'
export function newId() {
  let id = ''
  while (id.length < 7) {
    for (const b of crypto.getRandomValues(new Uint8Array(8))) if (b < 232 && id.length < 7) id += B58[b % 58]
  }
  return id
}

// ---------- the postmark: where and when, from the sender's time zone ----------
const INKS = ['black', 'red', 'violet', 'blue']
const hash = (s) => [...s].reduce((h, ch) => (Math.imul(h, 31) + ch.charCodeAt(0)) | 0, 7) >>> 0
export function postmark(tz, id) {
  let zone = tz, date
  try { date = new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date()) } catch { zone = 'UTC'; date = new Date().toISOString().slice(0, 10) }
  const city = zone.split('/').pop().replace(/_/g, ' ').toUpperCase()
  const h = hash(id)
  // about 1 card in 20 gets a happy accident at the sorting office (cosmetic only)
  const accident = h % 20 ? null : h % 200 === 0 ? 'upside-down' : ['misregistered', 'double-cancel'][h % 2]
  return { city, date, ink: INKS[hash(city) % 4], accident }
}

// ---------- moderation ----------
const SEVERE = new Set(['sexual/minors', 'hate/threatening', 'harassment/threatening', 'self-harm/instructions', 'violence/graphic'])
async function moderate(text) {
  const key = process.env.OPENAI_API_KEY
  if (!key) return { status: 'live', moderation: { unchecked: 'no key' } }
  try {
    const r = await fetch('https://api.openai.com/v1/moderations', {
      method: 'POST', signal: AbortSignal.timeout(2500),
      headers: { authorization: `Bearer ${key}`, 'content-type': 'application/json' },
      body: JSON.stringify({ model: 'omni-moderation-latest', input: text }),
    })
    const res = (await r.json()).results?.[0]
    if (!res) throw new Error(`moderation ${r.status}`)
    const flagged = Object.keys(res.categories).filter((k) => res.categories[k])
    const severe = flagged.some((k) => SEVERE.has(k)) || Object.values(res.category_scores).some((s) => s >= 0.9)
    return { status: severe ? 'reject' : flagged.length ? 'held' : 'live', moderation: { flagged } }
  } catch (e) {
    // ponytail: if the filter is down the card goes out unchecked; hold + re-check queue if abuse shows up
    console.error(e)
    return { status: 'live', moderation: { unchecked: String(e.message || e) } }
  }
}

export async function POST(req) {
  const me = await user(req)
  if (!me) return fail('unauthenticated')
  const b = await body(req)
  const card = {
    nonce: String(b.nonce || ''), day: Number(b.day), tz: clean(b.tz, 64) || 'UTC',
    to: clean(b.to, 24), from: clean(b.from, 24), message: clean(b.message, 600),
    stamps: Array.isArray(b.stamps) ? [...new Set(b.stamps.filter((s) => typeof s === 'string').map((s) => s.slice(0, 20)))] : [],
    parentId: isId(b.parentId) ? b.parentId : null,
  }
  const bad = []
  if (!/^[0-9a-f-]{36}$/i.test(card.nonce)) bad.push('nonce')
  if (!(card.day >= 1 && card.day <= 12 && Number.isInteger(card.day))) bad.push('day')
  if (!card.from) bad.push('from')
  if (!card.message) bad.push('message')
  if (card.stamps.length < 1 || card.stamps.length > 3) bad.push('stamps')
  if (bad.length) return fail('validation_failed', { fields: bad })

  const check = await moderate([card.to, card.from, card.message].join('\n'))
  if (check.status === 'reject') return fail('content_rejected')

  const norm = normalise([card.to, card.from, card.message].join(' '))
  for (let tries = 0; ; tries++) {
    const id = newId()
    const p = { ...card, id, postmark: postmark(card.tz, id), status: check.status, moderation: check.moderation }
    const { data, error } = await db.rpc('post_card', { uid: me.id, p, norm, preview: PREVIEW })
    // two cards drawing the same id is a one-in-trillions event; draw again
    if (error?.code === '23505' && error.message.includes('cards_pkey') && tries < 3) continue
    if (error) return failFrom(error)
    return json({ ...data, held: check.status === 'held' }, 201)
  }
}

export async function GET(req) {
  const id = new URL(req.url).searchParams.get('id')
  const card = isId(id) && await readCard(id)
  if (!card) return fail('card_not_found')
  if (card.status === 'recalled') return fail('card_recalled')
  if (card.status === 'removed') return fail('card_removed')
  return json(card)
}

// the public face of a card: never the moderation notes, the nonce or who sent it
export async function readCard(id) {
  const { data } = await db.from('cards')
    .select('id, day_n, to_name, from_name, message, postmark, status, parent_id, posted_at, card_stamps(position, stamp_id, serial)')
    .eq('id', id).maybeSingle()
  if (!data) return null
  if (data.status === 'held') return { id, status: 'held', day_n: data.day_n, from_name: data.from_name }
  data.card_stamps.sort((a, b) => a.position - b.position)
  return data
}

export async function DELETE(req) {
  const me = await user(req)
  if (!me) return fail('unauthenticated')
  const id = new URL(req.url).searchParams.get('id')
  if (!isId(id)) return fail('card_not_found')
  const { data, error } = await db.rpc('recall_card', { uid: me.id, cid: id })
  if (error) return failFrom(error)
  return data ? json({ recalled: true }) : fail('card_not_found')
}
