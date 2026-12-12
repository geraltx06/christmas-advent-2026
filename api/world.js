// GET /api/world: what the admin page has changed about the days and stamps (names, art, credits),
// read once as the app starts. Art for a day that hasn't begun anywhere yet is left out, so nobody
// can peek. (Secret stamps' names already ship in the app's code, so they aren't hidden here.)
import { db, PREVIEW, json, failFrom } from './_lib.js'

export async function GET() {
  const [days, stamps] = await Promise.all([db.from('days').select('*').order('n'), db.from('stamps').select('*').order('sort')])
  if (days.error || stamps.error) return failFrom(days.error || stamps.error)
  const first = new Date(Date.now() + 14 * 3600e3).toISOString().slice(0, 10) // the date in the first zone to reach it
  const open = new Set(days.data.filter((d) => PREVIEW || d.unlock_on <= first).map((d) => d.n))
  return json({
    days: days.data.map((d) => ({ n: d.n, line: d.line, art: open.has(d.n) ? d.art_path : null })),
    stamps: stamps.data.map((s) => ({ id: s.id, name: s.name, artist: s.artist, note: s.note, day: s.family === 'guest' ? s.day_n : null,
      art: s.day_n && !open.has(s.day_n) ? null : s.art_path })),
  }, 200, { 'cache-control': 'public, max-age=0, s-maxage=30, stale-while-revalidate=300' })
}
