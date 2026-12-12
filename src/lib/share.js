// Card data lives entirely in the link: JSON -> deflate -> base32 (letters + digits only).
import { cleanStamps } from './card'

const AL = 'abcdefghijklmnopqrstuvwxyz234567'
// new keys go on the end, so older links still open
const KEYS = ['d', 't', 'f', 'm', 'k', 'ti', 'b', 'n', 's']

function b32(bytes) {
  let bits = 0, val = 0, out = ''
  for (const b of bytes) {
    val = (val << 8) | b; bits += 8
    while (bits >= 5) { out += AL[(val >>> (bits - 5)) & 31]; bits -= 5 }
    val &= (1 << bits) - 1
  }
  if (bits > 0) out += AL[(val << (5 - bits)) & 31]
  return out
}
function unb32(s) {
  let bits = 0, val = 0
  const out = []
  for (const ch of s) {
    const i = AL.indexOf(ch)
    if (i < 0) throw new Error('bad link')
    val = (val << 5) | i; bits += 5
    if (bits >= 8) { out.push((val >>> (bits - 8)) & 255); bits -= 8 }
    val &= (1 << bits) - 1
  }
  return new Uint8Array(out)
}
const pipe = async (bytes, stream) =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer())

export async function encodeCard(card) {
  const raw = new TextEncoder().encode(JSON.stringify(KEYS.map((k) => (k === 's' ? (card.s || []).join(',') : card[k]))))
  if (typeof CompressionStream === 'undefined') return 'u' + b32(raw)
  return 'z' + b32(await pipe(raw, new CompressionStream('deflate-raw')))
}

export async function decodeCard(code) {
  let bytes = unb32(code.slice(1))
  if (code[0] === 'z') bytes = await pipe(bytes, new DecompressionStream('deflate-raw'))
  const arr = JSON.parse(new TextDecoder().decode(bytes))
  const card = {}
  KEYS.forEach((k, i) => { card[k] = k === 'd' ? Math.min(12, Math.max(1, Number(arr[i]) || 1)) : String(arr[i] ?? '').slice(0, 260) })
  if (card.k !== 'song') card.k = 'movie'
  card.s = cleanStamps(card.s)
  return card
}
