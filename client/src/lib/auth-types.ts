export type Role = 'admin' | 'customer'

// Mirrors server/src/db/schema.ts `users` + the `role`/`phone` additionalFields
// declared in server/src/auth.ts. Client and server are separate packages
// (no shared workspace), so this is kept in sync by hand rather than inferred.
export interface AuthUser {
  id: string
  name: string
  email: string
  emailVerified: boolean
  image?: string | null
  role: Role
  phone: string
  createdAt: string | Date
  updatedAt: string | Date
}
