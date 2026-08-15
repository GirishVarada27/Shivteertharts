import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { OrderStatusBadge } from '../components/OrderStatusBadge'
import { AmountDueDisplay, PayNowButton } from '../components/PaymentStatus'
import { ReceiptModal } from '../components/ReceiptModal'
import { apiFetch } from '../lib/api'
import type { OrderWithAmountDue } from '../lib/order-types'

function OrderCard({ order, muted }: { order: OrderWithAmountDue; muted: boolean }) {
  const [showReceipt, setShowReceipt] = useState(false)
  const canPay = order.status !== 'cancelled' && order.paymentStatus !== 'paid'

  return (
    <div className={`rounded border p-4 ${muted ? 'opacity-60 grayscale' : ''}`}>
      <div className="mb-2">
        <OrderStatusBadge status={order.status} />
      </div>
      <h3 className="font-semibold">{order.workshopTitle}</h3>
      <p>{new Date(order.slotStartTime).toLocaleString()}</p>
      <p>
        {order.seats} seat{order.seats > 1 ? 's' : ''} — AED {order.totalAmount}
      </p>
      <AmountDueDisplay paymentStatus={order.paymentStatus} amountDue={order.amountDue} />
      {/* "View Boarding Pass" button goes here once Stage 6B (boarding
          passes) exists — nothing to link to yet. */}
      <button type="button" onClick={() => setShowReceipt(true)}>
        View Receipt
      </button>
      {canPay && <PayNowButton orderId={order.id} />}
      {showReceipt && <ReceiptModal orderId={order.id} onClose={() => setShowReceipt(false)} />}
    </div>
  )
}

export function MyOrders() {
  const [tab, setTab] = useState<'upcoming' | 'past'>('upcoming')

  const { data, isPending, error } = useQuery({
    queryKey: ['my-orders'],
    queryFn: () => apiFetch<{ orders: OrderWithAmountDue[] }>('/api/orders/me'),
  })

  const upcoming = data?.orders.filter((o) => o.status === 'in_progress') ?? []
  const past = data?.orders.filter((o) => o.status === 'completed' || o.status === 'cancelled') ?? []
  const shown = tab === 'upcoming' ? upcoming : past

  return (
    <div>
      <h1>My Orders</h1>
      {error && <p role="alert">Error: {error.message}</p>}
      {isPending && <p>Loading...</p>}

      <div>
        <button type="button" onClick={() => setTab('upcoming')} disabled={tab === 'upcoming'}>
          Upcoming ({upcoming.length})
        </button>{' '}
        <button type="button" onClick={() => setTab('past')} disabled={tab === 'past'}>
          Past ({past.length})
        </button>
      </div>

      {data && shown.length === 0 && <p>Nothing here yet.</p>}
      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3">
        {shown.map((order) => (
          <OrderCard key={order.id} order={order} muted={tab === 'past'} />
        ))}
      </div>
    </div>
  )
}
