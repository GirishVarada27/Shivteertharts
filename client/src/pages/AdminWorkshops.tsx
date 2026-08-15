import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { StatusBadge } from '../components/StatusBadge'
import { apiFetch } from '../lib/api'
import type { Workshop } from '../lib/workshop-types'

export function AdminWorkshops() {
  const { data, isPending, error } = useQuery({
    queryKey: ['admin-workshops'],
    queryFn: () => apiFetch<{ workshops: Workshop[] }>('/api/admin/workshops'),
  })

  return (
    <div>
      <h1>Admin — Workshops</h1>
      <p>
        <Link to="/admin/workshops/new">+ Create Workshop</Link>
      </p>
      {error && <p role="alert">Error: {error.message}</p>}
      {isPending && <p>Loading...</p>}
      {data && (
        <table>
          <thead>
            <tr>
              <th>Title</th>
              <th>Category</th>
              <th>Status</th>
              <th>Price</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            {data.workshops.map((workshop) => (
              <tr key={workshop.id}>
                <td>{workshop.title}</td>
                <td>{workshop.category}</td>
                <td>
                  <StatusBadge status={workshop.status} />
                </td>
                <td>{workshop.price ? `AED ${workshop.price}` : 'Not set'}</td>
                <td>
                  <Link to={`/admin/workshops/${workshop.id}`}>Edit</Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
