// POST /api/open {id, tz}: the card has actually been shown to this visitor. Files it in their
// pigeonholes and copies its stamps into their book. Kept apart from GET /api/cards so link-preview
// bots (which only ever GET) never count as opening a card.
import { db, PREVIEW, json, fail, failFrom, user, body, isId } from './_lib.js'

export async function POST(req) {
  const me = await user(req)
  if (!me) return fail('unauthenticated')
  const { id, tz } = await body(req)
  if (!isId(id)) return fail('card_not_found')
  const { data, error } = await db.rpc('open_card', { uid: me.id, cid: id, tz: String(tz || 'UTC').slice(0, 64), preview: PREVIEW })
  return error ? failFrom(error) : json(data)
}
