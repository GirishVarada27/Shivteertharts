import { drizzle } from 'drizzle-orm/postgres-js'
import postgres from 'postgres'
import * as schema from './schema.js'

const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  throw new Error('DATABASE_URL is not set')
}

// idle_timeout closes idle connections client-side before Neon's pooler
// force-closes them server-side — without it, a connection that goes idle
// between requests can die out from under us and crash the process with an
// unhandled CONNECTION_CLOSED error instead of just failing the next query.
const client = postgres(connectionString, { idle_timeout: 20 })

export const db = drizzle(client, { schema })
