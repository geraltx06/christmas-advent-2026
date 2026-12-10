// The twelve days. Unlock dates are a guess: Dec 14 to Dec 25, one per day.
// Drop artwork into public/art/ and point `art` at it. Landscape 16:9, 3200x1800 (the design's 2x export).
const LINES = [
  'A partridge in a pear tree', 'Two turtle doves', 'Three French hens', 'Four calling birds',
  'Five gold rings', 'Six geese a-laying', 'Seven swans a-swimming', 'Eight maids a-milking',
  'Nine ladies dancing', 'Ten lords a-leaping', 'Eleven pipers piping', 'Twelve drummers drumming',
]
const ART = { 1: 'art/day-01.jpg' }
const TONES = ['#2b3f63', '#7b2f2a', '#2f4a3a', '#8a6a2c', '#4b3558', '#25514f',
  '#5a2f3f', '#33415e', '#6b4a24', '#2d4f45', '#58304a', '#3b3f2a']

// Prototype switch: open every day so the whole calendar can be previewed.
export const PREVIEW_ALL = true

export const DAYS = LINES.map((line, i) => ({
  n: i + 1,
  line,
  date: new Date(2026, 11, 14 + i),
  art: ART[i + 1] || null,
  tone: TONES[i],
}))

export const isOpen = (d) => PREVIEW_ALL || new Date() >= d.date
export const fmtDate = (d) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
