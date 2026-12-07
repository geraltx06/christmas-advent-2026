import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import '@fontsource/caveat/500.css'
import '@fontsource/caveat/700.css'
import '@fontsource/fraunces/400.css'
import '@fontsource/fraunces/400-italic.css'
import '@fontsource/fraunces/600.css'
import '@fontsource/instrument-sans/400.css'
import '@fontsource/instrument-sans/500.css'
import '@fontsource/instrument-sans/600.css'
import './styles.css'

createRoot(document.getElementById('root')).render(<App />)
