// The stamps you have collected, kept on this device. A stamp is yours to keep: putting it on a
// card doesn't use it up, but each stamp goes on a card only once, so the stamps you can stick
// on are the stamps you own (one on day one, more as you collect).
//
// How you collect:
//   - check in: visiting on one of the twelve days gives you that day's stamp
//   - kind acts and secret words: earned when you post a card (see `forPosting`)
// ponytail: localStorage only, so a collection lives on one device; move it server-side with logins.
const KEY = 'twelve-days-stamps'
const FIRST = new Date(2026, 11, 14)

let cache = null
export const owned = () => {
  if (!cache) { try { cache = JSON.parse(localStorage.getItem(KEY)) || {} } catch { cache = {} } }
  return cache
}
export const has = (id) => !!owned()[id]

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

// What posting this card earns (ids from the stamp book).
const WORDS = [/snow ?day/i, /mistletoe/i, /hot cocoa/i, /north star/i, /jingle/i, /\bhome\b/i]
export function forPosting(card) {
  const ids = ['kind-1']
  if (card.re) ids.push('kind-2')
  if (card.m.length >= 80) ids.push('kind-5')
  WORDS.forEach((w, i) => { if (w.test(card.m)) ids.push(`word-${i + 1}`) })
  return earn(ids)
}

if (import.meta.env.DEV && typeof window !== 'undefined') {
  // try the drawer with more stamps: __stamps.earn(['day-2', 'day-3']), __stamps.reset()
  window.__stamps = { earn, owned, reset: () => { cache = {}; localStorage.removeItem(KEY) } }
}
