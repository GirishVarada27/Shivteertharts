import type { BookingStatus } from '../lib/workshop-types'

const STYLES: Record<BookingStatus, string> = {
  confirmed: 'bg-blue-200 text-blue-900',
  attended: 'bg-green-200 text-green-900',
  no_show: 'bg-red-200 text-red-900',
  cancelled: 'bg-gray-200 text-gray-600',
}

const LABELS: Record<BookingStatus, string> = {
  confirmed: 'Confirmed',
  attended: 'Attended',
  no_show: 'No-show',
  cancelled: 'Cancelled',
}

export function BookingStatusBadge({ status }: { status: BookingStatus }) {
  return (
    <span
      className={`inline-block rounded px-2 py-1 text-xs font-bold tracking-wide ${STYLES[status]}`}
    >
      {LABELS[status]}
    </span>
  )
}
