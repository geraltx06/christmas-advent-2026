// The stamp book's contents. Everything here is dummy data until the real stamps exist:
// swap `art` for an image path (portrait, 4:5) once a stamp is drawn, and the slot uses it.
//
// The book has six pages of six sleeves (2 x 3), 36 slots in all:
//   pages 1-2  the twelve day stamps
//   page 3     kind acts       page 4  secret words
//   page 5     doodles         page 6  guest artists
//
// `got` holds the collected copy (date, serial, who it came from). A slot without `got` is
// shown as an empty sleeve with a pencilled outline.

const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']

const DAYS = [
  ['A partridge in a pear tree', 'partridge', '#b3262d', 'solid', 'The first one. A fat little bird who refuses to leave the pear tree, no matter how hard it snows.'],
  ['Two turtle doves', 'doves', '#2f5d8a', 'cream', 'Two doves on one holly branch, sitting close against the snow. Send it to the person you would share a branch with.'],
  ['Three French hens', 'hen', '#c0582a', 'solid', 'Three hens in berets, very serious about croissants.'],
  ['Four calling birds', 'bird', '#1f6b55', 'cream', 'Calling birds are just blackbirds that phone home. Send it to someone you owe a call.'],
  ['Five gold rings', 'rings', '#a8781e', 'solid', 'The loudest line of the song, printed in the quietest gold.'],
  ['Six geese a-laying', 'goose', '#55407a', 'cream', 'Six geese, one very proud egg.'],
  ['Seven swans a-swimming', 'swan', '#2b6f8f', 'solid', 'A swan on a frozen lake, gliding anyway.'],
  ['Eight maids a-milking', 'pail', '#8a3b52', 'cream', 'A milk pail and a warm barn on the coldest morning.'],
  ['Nine ladies dancing', 'dancer', '#b3262d', 'cream', 'Nine dancers, one ballroom, snow on the windows.'],
  ['Ten lords a-leaping', 'crown', '#2f5d3c', 'solid', 'Lords mid-leap. Nobody knows where they are going.'],
  ['Eleven pipers piping', 'pipe', '#3d4d86', 'cream', 'You can almost hear it if you hold the stamp to your ear.'],
  ['Twelve drummers drumming', 'drum', '#9d2a2a', 'solid', 'The last day. Twelve drums, and the whole street awake.'],
]

const KIND = [
  ['First postcard', 'envelope', '#b3262d', 'Posted your very first card.', 'You sent your first postcard. Every collection starts with one.'],
  ['Write back', 'heart', '#c0476a', 'Replied to a card you received.', 'Somebody wrote to you and you wrote back. That is the whole point.'],
  ['Pen pals', 'doves', '#2f5d8a', 'Sent cards to the same friend three times.', 'Three cards to the same person. That is a correspondence now.'],
  ['Far away', 'globe', '#1f6b55', 'Sent a card to another country.', 'This one went a long way.'],
  ['Grandma\'s favourite', 'mitten', '#8a3b52', 'Sent a card with a long message.', 'For the people who still read every word.'],
  ['Twelve for twelve', 'star', '#a8781e', 'Sent a card on all twelve days.', 'Every single day. A gold star, and you earned it.'],
]

const WORDS = [
  ['Snow day', 'snowflake', '#2b6f8f', 'Hidden word on a card.', 'Somebody wrote the right words. No school, no work, just snow.'],
  ['Mistletoe', 'mistletoe', '#2f5d3c', 'Hidden word on a card.', 'Found under a very specific sprig of words.'],
  ['Hot cocoa', 'cocoa', '#7a4a2a', 'Hidden word on a card.', 'Two marshmallows. Non-negotiable.'],
  ['North star', 'star', '#3d4d86', 'Hidden word on a card.', 'For finding your way home.'],
  ['Jingle', 'bell', '#a8781e', 'Hidden word on a card.', 'Say it out loud on a card and see what happens.'],
  ['Home', 'house', '#9d2a2a', 'Hidden word on a card.', 'The shortest secret, and the hardest to find.'],
]

const DOODLES = [
  ['Snowman', 'snowman', '#2b6f8f', 'Drew a snowman in your signature.', 'Three circles and a carrot. Classic.'],
  ['Little tree', 'tree', '#2f5d3c', 'Drew a tree in your signature.', 'Any triangle can be a tree if it believes.'],
  ['Shooting star', 'star', '#a8781e', 'Drew a star in your signature.', 'Five points, one wish.'],
  ['Candy cane', 'cane', '#b3262d', 'Drew a candy cane in your signature.', 'Hook first, stripes after.'],
  ['Candle', 'candle', '#8a3b52', 'Drew a candle in your signature.', 'A small light, signed by you.'],
  ['Moon', 'moon', '#3d4d86', 'Drew a moon in your signature.', 'For the night owls writing cards after midnight.'],
]

// Finished stamp art, by day. Drop a 4:5 image in public/art/stamps/ and list it here.
const FACES = { 2: 'art/stamps/day-02.jpg' }

const pad = (n) => String(n).padStart(4, '0')
const date = (d) => new Date(2026, 11, d).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
const FROM = ['Asha', 'you', 'Leo', 'Mira', 'Sam', 'you', 'Noor', 'Kabir', 'Elle']

function make() {
  const slots = []
  DAYS.forEach(([line, motif, ink, style, note], i) => {
    const n = i + 1
    const open = n <= 9 // dummy: days 10-12 not here yet
    slots.push({
      id: `day-${n}`, set: 'Day stamps', name: line, short: `Day ${ROMAN[i]}`, value: ROMAN[i],
      motif, ink, style, note, art: n === 1 ? 'art/day-01.jpg' : null,
      // finished stamp artwork (portrait 4:5, full bleed); the perforated paper edge is added in code
      face: FACES[n] || null, artist: FACES[n] ? 'Mayank' : null,
      how: `Comes on every card sent on day ${n}, ${date(13 + n)}.`,
      hint: `Opens on ${date(13 + n)}.`,
      got: open ? { date: date(13 + n), serial: pad(37 + n * 113), of: 'day', from: FROM[i % FROM.length] } : null,
    })
  })
  const add = (list, set, prefix, gotMask, hintText) => list.forEach(([name, motif, ink, how, note], i) => {
    slots.push({
      id: `${prefix}-${i + 1}`, set, name, short: name, value: set === 'Doodles' ? '✎' : '★',
      motif, ink, style: i % 2 ? 'cream' : 'solid', note, how, hint: hintText(how),
      secret: set === 'Secret words' || set === 'Doodles' ? (set === 'Doodles' ? 'A secret doodle' : 'A secret word') : null,
      got: gotMask[i] ? { date: date(14 + ((i * 3) % 9)), serial: pad(12 + i * 71), from: FROM[(i + 3) % FROM.length] } : null,
    })
  })
  add(KIND, 'Kind acts', 'kind', [1, 1, 1, 0, 1, 0], (how) => how)
  add(WORDS, 'Secret words', 'word', [1, 0, 1, 1, 0, 0], () => 'Somebody has to write the right words on a card.')
  add(DOODLES, 'Doodles', 'doodle', [1, 1, 0, 1, 0, 0], () => 'Try drawing something next to your name.')

  // Guest artists. The first one is reserved for the snail mail club stamp.
  slots.push({
    id: 'guest-1', set: 'Guest stamps', name: 'Snail mail club', short: 'Snail mail', label: 'Snail mail', value: 'G',
    motif: 'snail', ink: '#c0582a', style: 'cream', guest: true,
    artist: 'Guest artist, snail mail club', artistNote: 'Name and link go here once the stamp is in.',
    note: 'A guest stamp, drawn by a friend who runs a snail mail club. Placeholder art until theirs arrives.',
    how: 'Featured guest stamp. Comes on cards sent during the guest week.',
    hint: 'Coming soon.',
    got: { date: date(20), serial: pad(7), from: 'the club' },
  })
  for (let i = 2; i <= 6; i++) {
    slots.push({
      id: `guest-${i}`, set: 'Guest stamps', name: 'Guest stamp', short: 'Guest stamp', value: 'G',
      motif: 'envelope', ink: '#6a6f80', style: 'cream', guest: true, note: 'A space for the next guest artist.',
      how: 'Not announced yet.', hint: 'An empty sleeve for a future guest artist.', got: null,
    })
  }
  return slots
}

export const SLOTS = make()
export const PER_PAGE = 6
export const PAGES = Array.from({ length: Math.ceil(SLOTS.length / PER_PAGE) }, (_, p) => SLOTS.slice(p * PER_PAGE, p * PER_PAGE + PER_PAGE))
export const PAGE_TITLES = ['Day stamps', 'Day stamps', 'Kind acts', 'Secret words', 'Doodles', 'Guest stamps']
// What to call a slot you have not found yet, so empty sleeves never spoil a secret.
export const shownName = (s) => (s.got ? s.name : s.secret || (s.guest ? 'Guest stamp' : s.name))
export const shownShort = (s) => (s.got ? s.short : s.secret ? s.secret.replace(/^A secret /, 'Secret ') : s.guest ? 'Guest' : s.short)

export const collected = () => SLOTS.filter((s) => s.got).length
