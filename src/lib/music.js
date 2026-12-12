// The post office's record player: a hidden YouTube player running one playlist.
// Paste the playlist's id (the PL… part of its link) here. Empty = nothing to play yet.
const PLAYLIST = ''

let player
const load = () => (load.p ??= new Promise((res) => {
  window.onYouTubeIframeAPIReady = () => {
    const box = document.createElement('div')
    box.style.cssText = 'position:fixed;left:0;bottom:0;width:1px;height:1px;opacity:0;pointer-events:none'
    document.body.append(box)
    player = new window.YT.Player(box, {
      width: 1, height: 1,
      playerVars: { listType: 'playlist', list: PLAYLIST, playsinline: 1 },
      events: { onReady: () => { player.setLoop(true); res(player) } },
    })
  }
  const s = document.createElement('script')
  s.src = 'https://www.youtube.com/iframe_api'
  document.head.append(s)
}))

export const hasMusic = !!PLAYLIST
export const warmMusic = () => { if (PLAYLIST) load() }

// play or pause; resolves to whether music is playing now
export async function toggleMusic() {
  if (!PLAYLIST) return false
  const p = await load()
  const on = p.getPlayerState() === 1 // 1 = playing
  if (on) p.pauseVideo(); else p.playVideo()
  return !on
}
