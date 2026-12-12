// Phones and tablets close a tab that holds too much picture memory ("a problem repeatedly occurred"),
// so on touch devices big pictures are kept smaller and scenes you aren't in aren't kept painted.
export const small = typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches
// hand a finished scratch canvas' memory back now: Safari holds on to it long after it's forgotten
export const drop = (c) => { c.width = c.height = 0 }
// A phone held upright gets the tall postcard (card.js, portraitArt.js). Decided once at load; ?portrait forces it for testing.
export const portrait = typeof window !== 'undefined'
  && (new URLSearchParams(location.search).has('portrait') || (window.innerWidth < 700 && window.innerHeight > window.innerWidth))
