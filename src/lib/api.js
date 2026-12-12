// Talking to the post office's server. Every visitor quietly gets an account the first time they
// need one (no sign-in, nothing to fill in), kept in this browser.
// If the server can't be reached, calls fail with code 'offline' and the app carries on locally.
const URL = import.meta.env.VITE_SUPABASE_URL
const KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY

let ready = null
function client() {
  // loaded on first use, so it never slows the curtains opening
  ready ??= import('@supabase/supabase-js').then(async ({ createClient }) => {
    const sb = createClient(URL, KEY)
    const { data } = await sb.auth.getSession()
    if (!data.session) {
      const { error } = await sb.auth.signInAnonymously()
      if (error) throw error
    }
    return sb
  }).catch((e) => { ready = null; throw e })
  return ready
}

async function token() {
  if (!URL || !KEY) return null
  try { return (await (await client()).auth.getSession()).data.session?.access_token ?? null } catch { return null }
}

export const tz = () => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone } catch { return 'UTC' } }

// the admin page's stage (/?director): a private copy of the app it can direct, always offline so
// nothing played there is ever saved
export const DIRECTOR = new URLSearchParams(location.search).has('director')

export async function api(path, { method = 'POST', body } = {}) {
  if (DIRECTOR) throw Object.assign(new Error('offline'), { code: 'offline' })
  let res, data
  try {
    const t = await token()
    res = await fetch('/api/' + path, {
      method,
      headers: { 'content-type': 'application/json', ...(t && { authorization: 'Bearer ' + t }) },
      body: body && JSON.stringify(body),
    })
    data = res.headers.get('content-type')?.includes('application/json') ? await res.json() : null
  } catch { /* no network */ }
  // no answer, not from our server, or no account could be made: carry on locally, never an error
  if (!data || res.status === 401) throw Object.assign(new Error('offline'), { code: 'offline' })
  if (!res.ok) throw Object.assign(new Error(data.error?.code), { code: data.error?.code || 'server_error', status: res.status })
  return data
}

// what each refusal says, written on the card rather than in an alert
export const SAY = {
  stamp_not_owned: 'That stamp isn\'t in your book yet.',
  day_locked: 'That day\'s postcard isn\'t out yet.',
  content_rejected: 'Let\'s keep it kind. Try rewording it.',
  rate_limited: 'The post office is busy. Try again in a minute.',
  banned: 'This post office can\'t send that card.',
  validation_failed: 'Something on the card needs another look.',
  card_not_found: 'This postcard got lost in the post.',
  card_recalled: 'The sender took this one back.',
  card_removed: 'This postcard was removed.',
  card_held: 'This postcard is being checked. Try again shortly.',
}
export const say = (code) => SAY[code] || 'The post office hit a snag. Try again in a moment.'
