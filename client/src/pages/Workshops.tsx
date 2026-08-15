import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { StatusBadge } from '../components/StatusBadge'
import { apiFetch } from '../lib/api'
import type { WorkshopWithSlots } from '../lib/workshop-types'

export function Workshops() {
  const { data, isPending, error } = useQuery({
    queryKey: ['workshops'],
    queryFn: () => apiFetch<{ workshops: WorkshopWithSlots[] }>('/api/workshops'),
  })

  return (
    <div>
      <h1>Workshops</h1>
      {error && <p role="alert">Error: {error.message}</p>}
      {isPending && <p>Loading...</p>}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
        {data?.workshops.map((workshop) => {
          const nextSlot = workshop.slots[0]
          return (
            <Link
              key={workshop.id}
              to={`/workshops/${workshop.id}`}
              className="block rounded border p-4 no-underline"
            >
              {workshop.imageUrl && (
                <img
                  src={workshop.imageUrl}
                  alt={workshop.title}
                  className="mb-2 h-40 w-full rounded object-cover"
                />
              )}
              <div className="mb-2">
                <StatusBadge status={workshop.status} />
              </div>
              <h2 className="text-lg font-semibold">{workshop.title}</h2>
              <p>{workshop.category}</p>
              <p>{workshop.price ? `AED ${workshop.price}` : 'Price TBA'}</p>
              <p>
                {nextSlot
                  ? `Next slot: ${new Date(nextSlot.startTime).toLocaleString()}`
                  : 'No upcoming slots'}
              </p>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
