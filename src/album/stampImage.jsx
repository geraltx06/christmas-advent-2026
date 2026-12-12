// A stamp from the book as a picture the postcard can paint: the book's own SVG artwork, cropped
// to the printed window (the card draws its own perforated paper around it). An SVG drawn as an
// image can't reach outside files, so its pictures and fonts are inlined first.
import { flushSync } from 'react-dom'
import { createRoot } from 'react-dom/client'
import fraunces from '@fontsource/fraunces/files/fraunces-latin-600-normal.woff2?url'
import instrument from '@fontsource/instrument-sans/files/instrument-sans-latin-600-normal.woff2?url'
import StampArt from './StampArt'
import { SLOTS } from './stamps'

const inlined = {}
const inline = (url) => (inlined[url] ??= fetch(url).then((r) => r.blob()).then((b) => new Promise((res) => {
  const f = new FileReader()
  f.onload = () => res(f.result)
  f.readAsDataURL(b)
})).catch(() => ''))

let fontCss
const fonts = () => (fontCss ??= Promise.all([inline(fraunces), inline(instrument)]).then(([a, b]) =>
  `@font-face{font-family:Fraunces;font-weight:600;src:url(${a})}@font-face{font-family:'Instrument Sans';font-weight:600;src:url(${b})}`))

const cache = {}
export function stampImage(id) {
  const stamp = SLOTS.find((s) => s.id === id)
  if (!stamp) return Promise.resolve(null)
  return (cache[id] ??= (async () => {
    const css = await fonts() // (also keeps the render below out of whatever effect asked for it)
    const div = document.createElement('div')
    const root = createRoot(div)
    flushSync(() => root.render(<StampArt stamp={stamp} id={`card-${id}`} />))
    const svg = div.querySelector('svg').cloneNode(true)
    root.unmount()
    // the window the artwork is printed in, at the card's stamp panel size (2x)
    svg.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    svg.setAttribute('viewBox', '9 9 102 132')
    svg.setAttribute('preserveAspectRatio', 'xMidYMid slice')
    svg.setAttribute('width', 488); svg.setAttribute('height', 640)
    const style = document.createElementNS('http://www.w3.org/2000/svg', 'style')
    style.textContent = css
    svg.prepend(style)
    await Promise.all([...svg.querySelectorAll('image')].map(async (im) => {
      im.setAttribute('href', await inline(new URL(im.getAttribute('href'), document.baseURI).href))
    }))
    const url = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type: 'image/svg+xml' }))
    const img = new Image()
    img.src = url
    try { await img.decode() } catch { return null }
    return img
  })())
}
