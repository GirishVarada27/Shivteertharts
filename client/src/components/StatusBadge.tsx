import type { WorkshopStatus } from '../lib/workshop-types'

const STYLES: Record<WorkshopStatus, string> = {
  open: 'bg-amber-400 text-amber-950',
  closed: 'bg-gray-300 text-gray-700',
  draft: 'bg-gray-200 text-gray-500',
}

const LABELS: Record<WorkshopStatus, string> = {
  open: 'NOW BOOKING',
  closed: 'BOOKING CLOSED',
  draft: 'DRAFT (not public)',
}

export function StatusBadge({ status }: { status: WorkshopStatus }) {
  return (
    <span
      className={`inline-block rounded px-2 py-1 text-xs font-bold tracking-wide ${STYLES[status]}`}
    >
      {LABELS[status]}
    </span>
  )
}
