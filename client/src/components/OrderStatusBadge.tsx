import type { OrderStatus } from '../lib/order-types'

const STYLES: Record<OrderStatus, string> = {
  in_progress: 'bg-blue-200 text-blue-900',
  completed: 'bg-green-200 text-green-900',
  cancelled: 'bg-gray-200 text-gray-600',
}

const LABELS: Record<OrderStatus, string> = {
  in_progress: 'Upcoming',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return (
    <span
      className={`inline-block rounded px-2 py-1 text-xs font-bold tracking-wide ${STYLES[status]}`}
    >
      {LABELS[status]}
    </span>
  )
}
