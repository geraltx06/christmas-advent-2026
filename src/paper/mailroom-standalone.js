// The post office on its own page (mailroom.html), with the theatre in front. From the console:
// mailroom.focus('registry'), mailroom.focus(null), mailroom.room.moveTo({ x: -300 }).
import '@fontsource/fraunces/400-italic.css'
import '@fontsource/fraunces/600.css'
import '@fontsource/caveat/700.css'
import '../styles.css'
import { createDefs } from './paper'
import { createTheatre } from './theatre'
import { createMailroom } from './mailroom'
import './fonts'

const stage = document.getElementById('stage')
stage.classList.add('diorama')
stage.append(createDefs())
const m = createMailroom(stage, { onAction: (kind, arg) => console.log('action', kind, arg) })
const theatre = createTheatre()
stage.append(theatre.el)
theatre.build(stage.clientWidth, stage.clientHeight)
m.start()
m.setEnabled(true)
m.el.classList.add('shown')
m.ready.then(async () => {
  const { rasterize } = await import('./paper')
  await rasterize(theatre.drapes, [0, 0, stage.clientWidth, stage.clientHeight], stage.clientWidth, stage.clientHeight, Math.min(devicePixelRatio, 1.5))
  await rasterize(theatre, [0, 0, stage.clientWidth, stage.clientHeight], stage.clientWidth, stage.clientHeight, Math.min(devicePixelRatio, 1.5))
  theatre.open()
  document.body.dataset.ready = '1'
})
window.mailroom = m
