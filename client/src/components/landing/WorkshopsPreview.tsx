import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { StatusBadge } from '../StatusBadge'
import { apiFetch } from '../../lib/api'
import type { WorkshopWithSlots } from '../../lib/workshop-types'
import { ScrollReveal } from './ScrollReveal'

export function WorkshopsPreview() {
  const { data, isPending, error } = useQuery({
    queryKey: ['workshops'],
    queryFn: () => apiFetch<{ workshops: WorkshopWithSlots[] }>('/api/workshops'),
  })

  const preview = data?.workshops.slice(0, 3) ?? []

  // Nothing to preview yet — skip the section rather than showing it empty.
  if (!isPending && !error && preview.length === 0) {
    return null
  }

  return (
    <section id="workshops" className="bg-brand-cream px-6 py-20">
      <div className="mx-auto max-w-6xl">
        <ScrollReveal className="text-center">
          <p className="font-display text-sm font-semibold tracking-[0.3em] text-brand-gold-dark uppercase">
            Upcoming
          </p>
          <h2 className="mt-2 font-display text-4xl font-bold text-brand-ink">Workshops</h2>
        </ScrollReveal>

        {error && (
          <p role="alert" className="mt-6 text-center text-red-600">
            Error: {error.message}
          </p>
        )}

        <div className="mt-10 grid gap-6 sm:grid-cols-3">
          {preview.map((workshop, i) => {
            const nextSlot = workshop.slots[0]
            return (
              <ScrollReveal key={workshop.id} delay={i * 0.1}>
                <Link
                  to={`/workshops/${workshop.id}`}
                  className="block h-full overflow-hidden rounded-2xl bg-white shadow-md transition hover:shadow-lg"
                >
                  {workshop.imageUrl && (
                    <img
                      src={workshop.imageUrl}
                      alt={workshop.title}
                      className="h-44 w-full object-cover"
                      loading="lazy"
                    />
                  )}
                  <div className="p-5">
                    <StatusBadge status={workshop.status} />
                    <h3 className="mt-2 font-display text-lg font-bold text-brand-ink">
                      {workshop.title}
                    </h3>
                    <p className="mt-1 text-sm text-brand-ink/70">{workshop.category}</p>
                    <p className="mt-3 text-sm text-brand-ink/70">
                      {nextSlot
                        ? `Next: ${new Date(nextSlot.startTime).toLocaleDateString()}`
                        : 'Dates coming soon'}
                    </p>
                  </div>
                </Link>
              </ScrollReveal>
            )
          })}
        </div>

        <ScrollReveal className="mt-10 text-center">
          <Link
            to="/workshops"
            className="inline-block rounded-full border-2 border-brand-teal px-8 py-3 font-semibold text-brand-teal transition hover:bg-brand-teal hover:text-white"
          >
            View All Workshops
          </Link>
        </ScrollReveal>
      </div>
    </section>
  )
}
