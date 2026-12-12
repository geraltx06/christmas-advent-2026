// Borrowed artwork for the painted room: the stamp book's own stamp designs and motifs, rendered
// once to plain SVG elements so they can be cut into the paper layers, and small copies of the
// paintings (an SVG painted as an image can't fetch files, so pictures go in as data URLs).
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import StampArt, { MOTIFS, OUTLINE } from '../album/StampArt'

export { OUTLINE }

// render some React SVG into detached elements
function renderAll(nodes) {
  const div = document.createElement('div')
  const root = createRoot(div)
  flushSync(() => root.render(<>{nodes}</>))
  const out = [...div.children].map((n) => n.cloneNode(true))
  root.unmount()
  return out
}

const cache = new Map()
// a picture shrunk to w x h (cover-cropped) as a JPEG data URL
export function smallImage(src, w, h) {
  const key = `${src}|${w}x${h}`
  if (!cache.has(key)) {
    cache.set(key, new Promise((resolve) => {
      const img = new Image()
      img.crossOrigin = 'anonymous' // uploaded art lives on another host
      img.onload = () => {
        const c = document.createElement('canvas')
        c.width = w; c.height = h
        const k = Math.max(w / img.width, h / img.height), sw = w / k, sh = h / k
        c.getContext('2d').drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, w, h)
        resolve(c.toDataURL('image/jpeg', 0.86))
      }
      img.onerror = () => resolve(null)
      img.src = src
    }))
  }
  return cache.get(key)
}

// every stamp as its own <svg> (viewBox 0 0 120 150), pictures swapped for small inline copies
export async function stampSVGs(slots) {
  const pics = new Map()
  await Promise.all([...new Set(slots.flatMap((s) => [s.face, s.art]).filter(Boolean))].map(async (src) => pics.set(src, await smallImage(src, 200, 250))))
  const els = renderAll(slots.map((s) => <StampArt key={s.id} stamp={s} id={`reg-${s.id}`} />))
  const out = new Map()
  els.forEach((svg, i) => {
    for (const im of svg.querySelectorAll('image')) {
      const href = im.getAttribute('href') || ''
      const src = [...pics.keys()].find((k) => href === k || href.endsWith('/' + k))
      if (src && pics.get(src)) im.setAttribute('href', pics.get(src)); else im.remove()
    }
    svg.removeAttribute('class')
    out.set(slots[i].id, svg)
  })
  return out
}

// a motif drawing (about 60 x 60 around its origin) as an SVG <g>
export function motifs(list) {
  const els = renderAll(list.map(([m, fg, bg], i) => <svg key={i}><g>{(MOTIFS[m] || MOTIFS.star)(fg, bg)}</g></svg>))
  return els.map((svg) => svg.firstChild)
}
