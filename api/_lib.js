// Shared by the api/* functions (files starting with _ are not routes on Vercel).
import { createClient } from '@supabase/supabase-js'

const URL = process.env.VITE_SUPABASE_URL
// the secret key: full access, server only
export const db = createClient(URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false, autoRefreshToken: false } })
// PREVIEW_ALL=true opens every day (preview deploys and testing before Dec 14)
export const PREVIEW = process.env.PREVIEW_ALL === 'true'

export const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers } })

// error codes the app turns into a note on the card
const STATUS = { validation_failed: 400, unauthenticated: 401, stamp_not_owned: 403, day_locked: 403, banned: 403,
  card_not_found: 404, card_recalled: 410, card_removed: 410, content_rejected: 422, rate_limited: 429 }
export const fail = (code, extra = {}) => json({ error: { code, ...extra } }, STATUS[code] || 500)

// a Postgres function raised one of our codes, or something unexpected went wrong
export const failFrom = (error) => {
  const code = Object.keys(STATUS).find((c) => error?.message === c)
  if (!code) console.error(error)
  return fail(code || 'server_error')
}

// who is calling: the visitor's session token, checked with Supabase
export async function user(req) {
  const token = req.headers.get('authorization')?.replace(/^Bearer /, '')
  if (!token) return null
  const { data, error } = await db.auth.getUser(token)
  return error ? null : data.user
}

export const body = async (req) => { try { return await req.json() } catch { return {} } }
export const isId = (id) => typeof id === 'string' && /^[1-9A-HJ-NP-Za-km-z]{7}$/.test(id)
