// The stamps you have collected, kept on this device. A stamp is yours to keep: putting it on a
// card doesn't use it up, but each stamp goes on a card only once, so the stamps you can stick
// on are the stamps you own (one on day one, more as you collect).
//
// How you collect:
//   - check in: visiting on one of the twelve days gives you that day's stamp
//   - kind acts and secret words: earned when you post a card (see `forPosting`)
// The server keeps the real book (see `sync`); this copy makes the book instant to open and keeps
// things working when the server can't be reached.
const KEY = 'twelve-days-stamps'
const FIRST = new Date(2026, 11, 14)

let cache = null
export const owned = () => {
  if (!cache) { try { cache = JSON.parse(localStorage.getItem(KEY)) || {} } catch { cache = {} } }
  return cache
}
export const has = (id) => !!owned()[id]

// Which stamps have had their unwrapping played. Kept apart from the book, which the server replaces:
// a stamp can leave the book and come back, but its present only ever opens once.
// ponytail: per browser, like the visitor's account itself; use user_stamps.seen_at once an account
// can be opened on a second device
const SEEN = 'twelve-days-revealed'
let seen = null
// visitors from before this list existed have already unwrapped whatever is in their book
try { if (!localStorage.getItem(SEEN)) localStorage.setItem(SEEN, JSON.stringify(Object.keys(owned()))) } catch { /* private mode */ }
export function firstReveal(ids) {
  try { seen = JSON.parse(localStorage.getItem(SEEN)) || seen } catch { /* private mode: kept for this visit */ }
  const done = new Set(seen)
  const fresh = [...new Set(ids)].filter((id) => !done.has(id))
  seen = [...done, ...fresh]
  if (fresh.length) try { localStorage.setItem(SEEN, JSON.stringify(seen)) } catch { /* private mode */ }
  return fresh
}

const today = () => new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
// gives you any of `ids` you don't have yet; returns the new ones
export function earn(ids) {
  const mine = owned()
  const fresh = ids.filter((id) => !mine[id])
  fresh.forEach((id) => { mine[id] = { date: today(), serial: String(1000 + Math.floor(Math.random() * 9000)), from: 'The Post Office' } })
  if (fresh.length) try { localStorage.setItem(KEY, JSON.stringify(mine)) } catch { /* private mode: kept for this visit */ }
  return fresh
}

// Today's day of the twelve: day 1 until the calendar starts, day 12 once it's over.
export const dayToday = (now = new Date()) => Math.min(12, Math.max(1, Math.floor((now - FIRST) / 864e5) + 1))
export const checkIn = () => earn([`day-${dayToday()}`])

// What posting this card earns when the server is out of reach (secret words are only ever
// checked on the server, so they never ship in this file).
export function forPosting(card) {
  const ids = ['kind-1']
  if (card.re) ids.push('kind-2')
  if (card.m.length >= 80) ids.push('kind-5')
  return earn(ids)
}

// The server's book replaces this one. Returns the ids that are new to this device.
const short = (iso) => new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
export function sync(stamps) {
  if (!stamps) return []
  const before = owned()
  const fresh = Object.keys(stamps).filter((id) => !before[id])
  cache = Object.fromEntries(Object.entries(stamps).map(([id, s]) => [id, {
    date: short(s.at), serial: String(s.serial ?? ''), from: s.from || 'The Post Office', early: !!s.early,
  }]))
  try { localStorage.setItem(KEY, JSON.stringify(cache)) } catch { /* private mode */ }
  return fresh
}

if (import.meta.env.DEV && typeof window !== 'undefined') {
  // try the drawer with more stamps: __stamps.earn(['day-2', 'day-3']), __stamps.reset()
  window.__stamps = { earn, owned, reset: () => { cache = {}; seen = null; localStorage.removeItem(KEY); localStorage.removeItem(SEEN) } }
}
