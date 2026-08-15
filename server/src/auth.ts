import { betterAuth } from 'better-auth'
import { drizzleAdapter } from '@better-auth/drizzle-adapter'
import { db } from './db/index.js'
import * as schema from './db/schema.js'

// RENDER_EXTERNAL_URL is injected automatically by Render on every web
// service — falling back to it means BETTER_AUTH_URL/CLIENT_URL don't have
// to be known and set by hand before the first deploy (its value only
// exists once the service is created).
const clientUrl = process.env.CLIENT_URL ?? process.env.RENDER_EXTERNAL_URL ?? 'http://localhost:5173'

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: {
      ...schema,
      user: schema.users,
    },
  }),
  secret: process.env.BETTER_AUTH_SECRET,
  baseURL: process.env.BETTER_AUTH_URL ?? process.env.RENDER_EXTERNAL_URL ?? 'http://localhost:3001',
  trustedOrigins: [clientUrl],
  emailAndPassword: {
    enabled: true,
  },
  user: {
    modelName: 'users',
    additionalFields: {
      phone: {
        type: 'string',
        required: true,
      },
      role: {
        type: 'string',
        input: false,
        defaultValue: 'customer',
      },
    },
  },
})
