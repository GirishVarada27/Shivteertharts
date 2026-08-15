import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'

export function AdminRoute() {
  const { isAuthenticated, isAdmin, isPending } = useAuth()

  if (isPending) return <p>Loading...</p>
  if (!isAuthenticated) return <Navigate to="/login" replace />
  if (!isAdmin) return <Navigate to="/dashboard" replace />

  return <Outlet />
}
