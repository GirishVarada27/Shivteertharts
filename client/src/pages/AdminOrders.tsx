import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { OrderStatusBadge } from '../components/OrderStatusBadge'
import { apiFetch } from '../lib/api'
import type { AdminOrderRow, OrderStatus } from '../lib/order-types'
import type { Workshop } from '../lib/workshop-types'

const STATUS_OPTIONS: OrderStatus[] = ['in_progress', 'completed', 'cancelled']

export function AdminOrders() {
  const [workshopId, setWorkshopId] = useState('')
  const [status, setStatus] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const { data: workshopsData } = useQuery({
    queryKey: ['admin-workshops'],
    queryFn: () => apiFetch<{ workshops: Workshop[] }>('/api/admin/workshops'),
  })

  const params = new URLSearchParams()
  if (workshopId) params.set('workshopId', workshopId)
  if (status) params.set('status', status)
  if (from) params.set('from', from)
  if (to) params.set('to', to)
  const queryString = params.toString()

  const {
    data: ordersData,
    isPending,
    error,
  } = useQuery({
    queryKey: ['admin-orders', workshopId, status, from, to],
    queryFn: () =>
      apiFetch<{ orders: AdminOrderRow[] }>(
        `/api/admin/orders${queryString ? `?${queryString}` : ''}`,
      ),
  })

  return (
    <div>
      <h1>Admin — Orders</h1>

      <div>
        <label>
          Workshop:{' '}
          <select value={workshopId} onChange={(e) => setWorkshopId(e.target.value)}>
            <option value="">All</option>
            {workshopsData?.workshops.map((w) => (
              <option key={w.id} value={w.id}>
                {w.title}
              </option>
            ))}
          </select>
        </label>{' '}
        <label>
          Status:{' '}
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>{' '}
        <label>
          From: <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>{' '}
        <label>
          To: <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>
      </div>

      {error && <p role="alert">Error: {error.message}</p>}
      {isPending && <p>Loading...</p>}

      {ordersData && (
        <table>
          <thead>
            <tr>
              <th>Order #</th>
              <th>Customer</th>
              <th>Workshop</th>
              <th>Amount</th>
              <th>Status</th>
              <th>Payment</th>
            </tr>
          </thead>
          <tbody>
            {ordersData.orders.map(({ order, customerName }) => (
              <tr key={order.id}>
                <td>{order.orderNumber}</td>
                <td>{customerName}</td>
                <td>{order.workshopTitle}</td>
                <td>AED {order.totalAmount}</td>
                <td>
                  <OrderStatusBadge status={order.status} />
                </td>
                <td>{order.paymentStatus}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  )
}
