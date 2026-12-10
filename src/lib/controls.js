// One mutable object that the pointer handlers, the buttons and the render loop all share.
// Angles in radians. ry = 0 shows the art side, ry = PI the writing side.
export function createControls() {
  let markCardReady
  const cardReady = new Promise((r) => { markCardReady = r })
  return {
    cardReady, markCardReady,    // resolves once the card's paper and art are on it
    ry: 0, rx: 0, vy: 0, vx: 0, ty: 0,
    drag: false, lx: 0, ly: 0, lt: 0,
    hx: 0, hy: 0, tiltX: 0, tiltY: 0,
    bx: 0, by: 0, zoom: 1,
    y: 2.4, vp: 0,               // drop-in intro
    held: true,                  // card waits above the stage until the curtain opens
    lifted: false,
    away: false,                 // put down: the card drops out of view (you're looking around the post office)
    scene: null,                 // the scene with the mailbox the card flies to (village or post office)
    flight: 0, flightTo: 0,      // 0 = in your hands, 1 = inside the mailbox
    door: 0, doorTo: 0, flag: 0, flagTo: 0,
    onLift: null,
    flip() { this.ty = Math.round(this.ry / Math.PI) * Math.PI + Math.PI },
    show(side) {
      const k = Math.round(this.ty / Math.PI)
      const odd = ((k % 2) + 2) % 2 === 1
      if ((side === 'writing') !== odd) this.ty = (k + 1) * Math.PI
    },
    setLifted(v) { this.lifted = v; this.onLift && this.onLift(v) },
    intro() { this.y = 2.4; this.vp = 0; this.ry = -0.6; this.ty = 0; this.vy = 0; this.rx = -0.5 },
  }
}
