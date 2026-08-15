import { createAuthClient } from 'better-auth/react'

// No baseURL: requests go to the current origin (localhost:5173 in dev),
// which Vite's dev server proxies to Express at /api — see vite.config.ts.
export const authClient = createAuthClient({
  basePath: '/api/auth',
})
