// POST /api/me {tz}: called when the app opens. Remembers the visitor's time zone, hands out the
// day stamps that are open for them, and returns their stamp book and pigeonholes.
import { db, PREVIEW, json, fail, failFrom, user, body } from './_lib.js'

export async function POST(req) {
  const me = await user(req)
  if (!me) return fail('unauthenticated')
  const { tz } = await body(req)
  const { data, error } = await db.rpc('touch_me', { uid: me.id, tz: String(tz || 'UTC').slice(0, 64), preview: PREVIEW })
  return error ? failFrom(error) : json(data)
}
