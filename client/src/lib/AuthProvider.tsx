import { createContext, useContext, type ReactNode } from 'react'
import { authClient } from './auth-client'
import type { AuthUser } from './auth-types'

type RegisterFields = {
  name: string
  email: string
  password: string
  phone: string
}

type AuthContextValue = {
  user: AuthUser | undefined
  isPending: boolean
  isAuthenticated: boolean
  isAdmin: boolean
  login: (email: string, password: string) => Promise<{ error?: string }>
  register: (fields: RegisterFields) => Promise<{ error?: string }>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const { data: session, isPending } = authClient.useSession()
  const user = session?.user as AuthUser | undefined

  async function login(email: string, password: string) {
    const { error } = await authClient.signIn.email({ email, password })
    return { error: error?.message }
  }

  async function register(fields: RegisterFields) {
    const { error } = await authClient.signUp.email(fields)
    return { error: error?.message }
  }

  async function logout() {
    await authClient.signOut()
  }

  const value: AuthContextValue = {
    user,
    isPending,
    isAuthenticated: Boolean(user),
    isAdmin: user?.role === 'admin',
    login,
    register,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return ctx
}
