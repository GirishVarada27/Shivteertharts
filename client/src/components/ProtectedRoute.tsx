import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'

export function ProtectedRoute() {
  const { isAuthenticated, isPending } = useAuth()

  if (isPending) return <p>Loading...</p>
  if (!isAuthenticated) return <Navigate to="/login" replace />

  return <Outlet />
}
