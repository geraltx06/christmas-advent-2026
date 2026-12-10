// Post that has come to you, kept on this device: every postcard link you open is filed in the
// post office's pigeonholes (by its day). The first hole always holds a letter from the post office.
import { encodeCard } from './share'

const KEY = 'twelve-days-inbox'
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || [] } catch { return [] } }

export const WELCOME = {
  d: 1, t: 'you', f: 'The Post Office', k: 'song',
  m: 'Welcome to the Twelve Days post office! Pick a postcard from the gallery, write on it at the desk and pop it in the red box. Every stamp you collect goes up in the registry.',
  ti: 'Sleigh Ride', b: 'Leroy Anderson', n: 'the post office radio, every Christmas Eve',
}

let welcome = null
export async function inbox() {
  welcome ??= encodeCard(WELCOME)
  const list = read()
  return [{ code: await welcome, d: 1, from: WELCOME.f, at: 0, welcome: true }, ...list]
}

export function file(code, card) {
  const list = read().filter((m) => m.code !== code)
  list.unshift({ code, d: card.d, from: card.f || 'someone', at: Date.now() })
  try { localStorage.setItem(KEY, JSON.stringify(list.slice(0, 48))) } catch { /* private mode: keep it for this visit only */ }
}
