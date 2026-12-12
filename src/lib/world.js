// What the admin page changed about the days and stamps, laid over the built-in ones before the app
// starts. If the server is slow or away, the built-in ones are used as they are.
import { DAYS } from './days'
import { SLOTS } from '../album/stamps'

export function applyWorld({ days = [], stamps = [] }) {
  for (const w of days) {
    const d = DAYS[w.n - 1]
    if (!d) continue
    d.line = w.line || d.line
    if (w.art) { d.art = w.art; SLOTS.find((s) => s.id === `day-${w.n}`).art = w.art }
  }
  for (const w of stamps) {
    const s = SLOTS.find((x) => x.id === w.id)
    if (!s) continue
    if (w.name && w.name !== s.name) { if (s.short === s.name) s.short = w.name; s.name = w.name; s.label = null }
    if (w.art) s.face = w.art
    if (w.artist) { s.artist = w.artist; s.artistNote = null }
    if (w.note) s.note = w.note
    if (w.day) {
      const on = DAYS[w.day - 1].date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
      s.how = `A guest stamp, handed out from ${on}.`; s.hint = `Arrives on ${on}.`
    }
  }
}
export async function loadWorld() {
  try {
    const r = await fetch('/api/world', { signal: AbortSignal.timeout(1800) })
    if (r.ok) applyWorld(await r.json())
  } catch { /* the built-in days and stamps will do */ }
}
