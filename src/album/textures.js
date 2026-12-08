// Binder textures, pre-rendered to files in public/art/tex/ so nothing is generated at runtime:
// leather.jpg (tileable pebbled grain, used with an overlay blend), paper.png (page tooth) and
// grain.png (print grain on the stamps). Both pngs are greyscale and multiplied over colour.
const TEX = { leather: 'art/tex/leather.jpg', paper: 'art/tex/paper.png', grain: 'art/tex/grain.png' }
// absolute URLs: a relative url() inside a CSS variable would resolve against the stylesheet
let abs = null
export const textures = () => abs || (abs = typeof document === 'undefined' ? TEX
  : Object.fromEntries(Object.entries(TEX).map(([k, v]) => [k, new URL(v, document.baseURI).href])))
