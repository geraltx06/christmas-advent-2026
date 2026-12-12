import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import { loadWorld } from './lib/world'
import '@fontsource/coming-soon/400.css'
import '@fontsource/courier-prime/400.css'
import '@fontsource/caveat/500.css'
import '@fontsource/caveat/700.css'
import '@fontsource/fraunces/400.css'
import '@fontsource/fraunces/400-italic.css'
import '@fontsource/fraunces/600.css'
import '@fontsource/instrument-sans/400.css'
import '@fontsource/instrument-sans/500.css'
import '@fontsource/instrument-sans/600.css'
import './styles.css'

loadWorld().then(() => createRoot(document.getElementById('root')).render(<App />))

// ?fps shows a small frame-rate meter (worst frame of each half second too), for checking smoothness on real devices
if (new URLSearchParams(location.search).has('fps')) {
  const el = Object.assign(document.createElement('div'), { className: 'fps-meter' })
  document.body.append(el)
  let last = performance.now(), n = 0, worst = 0, t0 = last
  const tick = (t) => {
    worst = Math.max(worst, t - last); last = t; n++
    if (t - t0 >= 500) { el.textContent = `${Math.round((n * 1000) / (t - t0))} fps · worst ${worst.toFixed(0)}ms`; n = 0; worst = 0; t0 = t }
    requestAnimationFrame(tick)
  }
  requestAnimationFrame(tick)
}
