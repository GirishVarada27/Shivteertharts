import { useEffect, useState } from 'react'

export function Admin() {
  const [message, setMessage] = useState<string>('Loading...')

  useEffect(() => {
    fetch('/api/admin/ping')
      .then((res) => {
        if (!res.ok) throw new Error(`Request failed: ${res.status}`)
        return res.json() as Promise<{ message: string }>
      })
      .then((data) => setMessage(data.message))
      .catch((err: Error) => setMessage(`Error: ${err.message}`))
  }, [])

  return (
    <div>
      <h1>Admin</h1>
      <p>{message}</p>
    </div>
  )
}
