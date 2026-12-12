import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// `npm run dev` also answers /api/* with the same functions Vercel runs (api/*.js), so the whole
// post office works locally. Server keys come from .env.local.
const api = {
  name: 'local-api',
  configureServer(server) {
    Object.assign(process.env, loadEnv('development', process.cwd(), ''))
    server.middlewares.use(async (req, res, next) => {
      if (req.url === '/admin') req.url = '/admin.html' // as vercel.json does
      const route = req.url.match(/^\/api\/(\w+)/)?.[1]
      if (!route || route.startsWith('_')) return next()
      try {
        const fn = (await server.ssrLoadModule(`/api/${route}.js`))[req.method]
        if (!fn) { res.statusCode = 405; return res.end() }
        const chunks = []
        for await (const c of req) chunks.push(c)
        const r = await fn(new Request(`http://${req.headers.host}${req.url}`, {
          method: req.method, headers: req.headers, body: chunks.length ? Buffer.concat(chunks) : undefined,
        }))
        res.statusCode = r.status
        r.headers.forEach((v, k) => res.setHeader(k, v))
        res.end(Buffer.from(await r.arrayBuffer()))
      } catch (e) { next(e) }
    })
  },
}

export default defineConfig({
  base: './',
  plugins: [react(), api],
  build: { rollupOptions: { input: { main: 'index.html', paper: 'paper.html', mailroom: 'mailroom.html', admin: 'admin.html' } } },
})
