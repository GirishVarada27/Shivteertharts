import 'dotenv/config'
import { eq } from 'drizzle-orm'
import { auth } from '../auth.js'
import { db } from './index.js'
import { users } from './schema.js'

async function seedAdmin() {
  const email = process.env.ADMIN_EMAIL
  const password = process.env.ADMIN_PASSWORD
  const name = process.env.ADMIN_NAME ?? 'Admin'
  const phone = process.env.ADMIN_PHONE

  if (!email || !password || !phone) {
    throw new Error('ADMIN_EMAIL, ADMIN_PASSWORD, and ADMIN_PHONE must be set to seed the admin user')
  }

  const [existing] = await db.select().from(users).where(eq(users.email, email))

  if (existing) {
    if (existing.role !== 'admin') {
      await db.update(users).set({ role: 'admin' }).where(eq(users.id, existing.id))
      console.log(`Promoted existing user ${email} to admin.`)
    } else {
      console.log(`Admin user ${email} already exists.`)
    }
    return
  }

  const result = await auth.api.signUpEmail({
    body: { email, password, name, phone },
  })

  await db.update(users).set({ role: 'admin' }).where(eq(users.id, result.user.id))
  console.log(`Created admin user ${email}.`)
}

seedAdmin()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error(err)
    process.exit(1)
  })
