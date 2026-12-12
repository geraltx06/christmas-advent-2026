// The lettering on painted signs uses the app's own fonts, embedded into each painted layer.
import { loadPaperFonts } from './paper'
import frauncesItalic from '@fontsource/fraunces/files/fraunces-latin-400-italic.woff2?url'
import fraunces600 from '@fontsource/fraunces/files/fraunces-latin-600-normal.woff2?url'
import caveat700 from '@fontsource/caveat/files/caveat-latin-700-normal.woff2?url'
import instrumentSerif from '@fontsource/instrument-serif/files/instrument-serif-latin-400-normal.woff2?url'

export const paperFonts = loadPaperFonts([
  ['Fraunces', 400, 'italic', frauncesItalic],
  ['Fraunces', 600, 'normal', fraunces600],
  ['Caveat', 700, 'normal', caveat700],
  ['Instrument Serif', 400, 'normal', instrumentSerif],
])
