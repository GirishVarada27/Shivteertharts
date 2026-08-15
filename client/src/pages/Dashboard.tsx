import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../lib/AuthProvider'

type HelloResponse = {
  message: string
}

export function Dashboard() {
  const { user, isAdmin, logout } = useAuth()
  const [message, setMessage] = useState<string>('Loading...')
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    fetch('/api/hello')
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed: ${res.status}`)
        return res.json() as Promise<HelloResponse>
      })
      .then((data) => setMessage(data.message))
      .catch((err: Error) => setError(err.message))
  }, [])

  return (
    <div>
      <p>
        <Link to="/">← Back to site</Link>
      </p>
      <h1>Dashboard</h1>
      <p>{error ? `Error: ${error}` : `API says: ${message}`}</p>
      <p>
        Signed in as {user?.name} ({user?.email}) — role: {user?.role}
      </p>
      <p>
        <Link to="/workshops">Browse workshops</Link> · <Link to="/my-orders">My orders</Link> ·{' '}
        <Link to="/my-bookings">My bookings</Link>
      </p>
      {isAdmin && (
        <p>
          <Link to="/admin">Admin page</Link> · <Link to="/admin/workshops">Manage workshops</Link>{' '}
          · <Link to="/admin/bookings">Manage bookings</Link> ·{' '}
          <Link to="/admin/orders">Manage orders</Link> ·{' '}
          <Link to="/admin/payments">Manage payments</Link> ·{' '}
          <Link to="/admin/scan">Scan boarding passes</Link> ·{' '}
          <Link to="/admin/gallery">Manage gallery</Link>
        </p>
      )}
      <button type="button" onClick={() => logout()}>
        Log out
      </button>
    </div>
  )
}
