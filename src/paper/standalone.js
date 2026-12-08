// The diorama on its own page. From the console: diorama.setLayerVisible('forest-far', false),
// diorama.setParallax(false), diorama.find('cottage'). ?parallax=off starts it still.
import '@fontsource/fraunces/400-italic.css'
import '../styles.css'
import { createDiorama } from './diorama'

const still = matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).get('parallax') === 'off'
window.diorama = createDiorama(document.getElementById('stage'), { parallax: !still })
window.diorama.ready.then(() => window.diorama.open())
