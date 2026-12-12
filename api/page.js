// GET /c/:id (rewritten here by vercel.json): the app's own page, with this card's share preview
// ("A postcard from Priya" + the day's painting) written into it, and the card itself tucked in
// so the app can show it without asking again.
import fs from 'node:fs/promises'
import { db } from './_lib.js'
import { readCard } from './cards.js'

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)

async function shell(origin) {
  try { return await fs.readFile(new URL('../dist/index.html', import.meta.url), 'utf8') } catch {}
  try { return await fs.readFile(`${process.cwd()}/dist/index.html`, 'utf8') } catch {}
  return (await fetch(origin + '/')).text()
}

export async function GET(req) {
  const url = new URL(req.url)
  const id = url.searchParams.get('id') || url.pathname.split('/').pop()
  const origin = process.env.SITE_URL || url.origin
  const [html, card] = await Promise.all([shell(origin), /^[1-9A-HJ-NP-Za-km-z]{7}$/.test(id) ? readCard(id) : null])
  const live = card && card.status === 'live'
  const day = card && (await db.from('days').select('line, art_path').eq('n', card.day_n).maybeSingle()).data

  // never the message, the To name or anything private: a preview in a group chat shows only this
  const title = !card || ['recalled', 'removed'].includes(card.status) ? 'Twelve Days'
    : live ? `A postcard from ${card.from_name}` : 'A postcard is on its way'
  const desc = day ? `Day ${card.day_n} of Twelve Days · ${day.line}` : 'Postcards for the twelve days of Christmas'
  const image = new URL(day?.art_path || 'art/day-01.jpg', origin + '/').href
  const head = `
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(image)}">
<meta property="og:url" content="${esc(`${origin}/c/${id}`)}">
<meta property="og:type" content="website">
<meta name="twitter:card" content="summary_large_image">
<meta name="robots" content="noindex, nofollow">
<script>window.__CARD = ${JSON.stringify(card ? { ...card, id } : { id, missing: true }).replace(/</g, '\\u003c')}</script>
`
  const page = html.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`).replace('</head>', head + '</head>')
  return new Response(page, {
    status: card ? 200 : 404,
    headers: {
      'content-type': 'text/html; charset=utf-8',
      'referrer-policy': 'no-referrer',
      'x-robots-tag': 'noindex, nofollow',
      'cache-control': 'public, max-age=0, s-maxage=60',
    },
  })
}
