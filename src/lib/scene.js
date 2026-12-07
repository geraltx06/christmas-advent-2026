// Which world sits behind the card: the paper-cut theatre (default) or the original 3D night scene (?world=3d).
export const PAPER = typeof location === 'undefined' || new URLSearchParams(location.search).get('world') !== '3d'
