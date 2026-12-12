// End-to-end check of the API against the Supabase project in .env.local: two throwaway visitors
// post, open, gift, reply and take back cards; both are deleted at the end. Run: npm run check:api
import fs from 'fs'
import { createClient } from '@supabase/supabase-js'
for (const l of fs.readFileSync('.env.local', 'utf8').split(/\r?\n/)) { const i = l.indexOf('='); if (i > 0 && !l.startsWith('#')) process.env[l.slice(0, i)] ??= l.slice(i + 1).trim() }
const me = await import('../api/me.js'), cards = await import('../api/cards.js'), open = await import('../api/open.js'), page = await import('../api/page.js')
const { db } = await import('../api/_lib.js')
const anon = async () => {
  const sb = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false } })
  let { data, error } = await sb.auth.signInAnonymously()
  if (error?.message.includes('disabled')) {
    // stand-in until anonymous sign-ins are switched on: a throwaway test account
    const email = `t${Date.now()}${Math.random().toString(36).slice(2, 6)}@test.invalid`, password = crypto.randomUUID()
    await db.auth.admin.createUser({ email, password, email_confirm: true })
    ;({ data, error } = await sb.auth.signInWithPassword({ email, password }))
  }
  if (error) throw new Error('sign-in: ' + error.message)
  return data.session
}
const call = async (fn, method, path, token, body) => {
  const r = await fn(new Request('http://localhost' + path, { method, headers: { 'content-type': 'application/json', ...(token && { authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body) }))
  const t = await r.text(); let j; try { j = JSON.parse(t) } catch { j = t }
  return { status: r.status, body: j }
}
const ok = (cond, msg) => { console.log((cond ? 'PASS ' : 'FAIL ') + msg); if (!cond) process.exitCode = 1 }
const users = []
try {
  const A = await anon(), B = await anon(); users.push(A.user.id, B.user.id)
  let r = await call(me.POST, 'POST', '/api/me', A.access_token, { tz: 'Asia/Kolkata' })
  ok(r.status === 200 && r.body.stamps['day-1'], 'A checks in and gets the day-1 stamp')
  ok((await call(me.POST, 'POST', '/api/me', null, {})).status === 401, 'no session is refused')
  const nonce = crypto.randomUUID()
  const card = { nonce, day: 1, to: 'Bea', from: 'Ana', message: 'Hope it is a snow-day there, love!', stamps: ['day-1'], tz: 'Asia/Kolkata' }
  r = await call(cards.POST, 'POST', '/api/cards', A.access_token, card)
  ok(r.status === 201 && /^[1-9A-HJ-NP-Za-km-z]{7}$/.test(r.body.id), `A posts a card -> /c/${r.body.id}`)
  ok(r.body.earned?.includes('kind-1') && r.body.earned?.includes('word-1'), 'earns First postcard and the snow day secret: ' + JSON.stringify(r.body.earned))
  ok(r.body.placed?.includes('word-1'), 'the secret rides along on the card: ' + JSON.stringify(r.body.placed))
  const id = r.body.id
  r = await call(cards.POST, 'POST', '/api/cards', A.access_token, card)
  ok(r.body.id === id && r.body.again, 'posting the same card twice makes one card')
  r = await call(cards.POST, 'POST', '/api/cards', A.access_token, { ...card, nonce: crypto.randomUUID(), stamps: ['kind-6'] })
  ok(r.status === 403 && r.body.error.code === 'stamp_not_owned', 'cannot stick on a stamp you do not own')
  r = await call(cards.POST, 'POST', '/api/cards', A.access_token, { ...card, nonce: crypto.randomUUID(), message: '' })
  ok(r.status === 400, 'an empty message is refused')
  r = await call(cards.GET, 'GET', '/api/cards?id=' + id)
  ok(r.status === 200 && r.body.message === card.message && !('moderation' in r.body) && !('sender_id' in r.body), 'anyone with the link reads it, without private fields')
  r = await call(page.GET, 'GET', '/api/page?id=' + id)
  ok(typeof r.body === 'string' && r.body.includes('A postcard from Ana') && !r.body.includes('snow-day there') === false, 'share page carries the preview title')
  const head = r.body.split('<script>window.__CARD')[0]
  ok(!head.includes('snow-day') && !head.includes('Bea'), 'share preview tags never include the message or the To name')
  await db.from('profiles').select('id').limit(1) // warm
  r = await call(open.POST, 'POST', '/api/open', B.access_token, { id, tz: 'Europe/London' })
  ok(r.status === 200 && r.body.first && r.body.gifts.includes('day-1') && r.body.gifts.includes('word-1'), 'B opens it and gets both stamps as gifts: ' + JSON.stringify(r.body.gifts))
  ok(r.body.stamps['word-1']?.from === 'Ana', 'gift is labelled with the sender\'s name')
  ok(r.body.mail.some((m) => m.id === id), 'card is filed in B\'s pigeonholes')
  r = await call(open.POST, 'POST', '/api/open', B.access_token, { id, tz: 'Europe/London' })
  ok(r.body.first === false && r.body.gifts.length === 0, 'opening twice gifts nothing new')
  r = await call(open.POST, 'POST', '/api/open', A.access_token, { id, tz: 'Asia/Kolkata' })
  ok(r.body.own === true, 'sender opening their own card is a no-op')
  r = await call(me.POST, 'POST', '/api/me', A.access_token, { tz: 'Asia/Kolkata' })
  ok(r.body.stamps['kind-4'], 'A earns Far away (card opened 5.5h away)')
  r = await call(cards.POST, 'POST', '/api/cards', B.access_token, { nonce: crypto.randomUUID(), day: 1, to: 'Ana', from: 'Bea', message: 'Back at you!', stamps: ['word-1'], parentId: id, tz: 'Europe/London' })
  ok(r.status === 201 && r.body.earned.includes('kind-2'), 'B replies with the gifted stamp and earns Write back')
  const reply = r.body.id
  r = await call(me.POST, 'POST', '/api/me', A.access_token, { tz: 'Asia/Kolkata' })
  ok(r.body.mail.some((m) => m.id === reply), 'the reply lands in A\'s pigeonholes without a link')
  r = await call(cards.DELETE, 'DELETE', '/api/cards?id=' + id, B.access_token)
  ok(r.status === 404, 'B cannot take back A\'s card')
  r = await call(cards.DELETE, 'DELETE', '/api/cards?id=' + id, A.access_token)
  ok(r.status === 200, 'A takes the card back')
  r = await call(cards.GET, 'GET', '/api/cards?id=' + id)
  ok(r.status === 410 && r.body.error.code === 'card_recalled', 'its link now says it was taken back')
  // browsers can't read other people's things
  const sbB = createClient(process.env.VITE_SUPABASE_URL, process.env.VITE_SUPABASE_PUBLISHABLE_KEY, { auth: { persistSession: false }, global: { headers: { authorization: 'Bearer ' + B.access_token } } })
  const theirs = await sbB.from('user_stamps').select('user_id').eq('user_id', A.user.id)
  ok(!theirs.data?.length, 'B cannot read A\'s stamp book')
  const write = await sbB.from('cards').update({ message: 'x' }).eq('id', reply).select()
  ok(write.error || !write.data?.length, 'B cannot edit cards from the browser')
} catch (e) { console.log('FAIL', e.message); process.exitCode = 1 }
finally {
  for (const u of users) await db.auth.admin.deleteUser(u)
  console.log('cleaned up', users.length, 'test users')
}
