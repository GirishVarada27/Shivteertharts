import 'dotenv/config'
import cors from 'cors'
import express from 'express'
import { toNodeHandler } from 'better-auth/node'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import { auth } from './auth.js'
import { requireAdmin, requireAuth } from './middleware/auth.js'
import { bookingsRouter } from './routes/bookings.js'
import { galleryRouter } from './routes/gallery.js'
import { internalRouter } from './routes/internal.js'
import { ordersRouter } from './routes/orders.js'
import { paymentsRouter } from './routes/payments.js'
import { scanRouter } from './routes/scan.js'
import { workshopsRouter } from './routes/workshops.js'

const dirname = path.dirname(fileURLToPath(import.meta.url))

const app = express()
const port = process.env.PORT ? Number(process.env.PORT) : 3001

app.use(
  cors({
    // Same RENDER_EXTERNAL_URL fallback as auth.ts — irrelevant in the
    // single-service prod deploy (same-origin, browser never sends this
    // header) but keeps local/two-service setups working without it set.
    origin: process.env.CLIENT_URL ?? process.env.RENDER_EXTERNAL_URL ?? 'http://localhost:5173',
    credentials: true,
  }),
)

// Must be mounted before express.json() — Better Auth parses its own body.
app.all('/api/auth/*', toNodeHandler(auth))

app.use(express.json())

// No DB/dependency check on purpose — a transient blip elsewhere shouldn't
// make Render think this whole process is down and cycle it.
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' })
})

app.get('/api/hello', (_req, res) => {
  res.json({ message: 'Hello World' })
})

app.get('/api/me', requireAuth, (req, res) => {
  res.json({ user: req.user })
})

app.get('/api/admin/ping', requireAdmin, (_req, res) => {
  res.json({ message: 'pong from an admin-only route' })
})

app.use(workshopsRouter)
app.use(bookingsRouter)
app.use(ordersRouter)
app.use(paymentsRouter)
app.use(internalRouter)
app.use(scanRouter)
app.use(galleryRouter)

// Any /api/* request that fell through every router above is a genuine
// 404, not a client-side route — must come before the SPA catch-all below,
// or an unmatched API path would silently return index.html instead.
app.use('/api', (_req, res) => {
  res.status(404).json({ error: 'Not found' })
})

// Single-service deploy: in production this same process serves the built
// client too, so the browser never makes a cross-origin request and CORS/
// cookie settings just work the way they do in dev (Vite's proxy makes dev
// same-origin the same way). Not used in dev — Vite's own dev server
// handles that instead.
if (process.env.NODE_ENV === 'production') {
  const clientDist = path.join(dirname, '../../client/dist')
  app.use(express.static(clientDist))
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'))
  })
}

app.listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`)
})
