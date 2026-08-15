import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { BookingStatusBadge } from '../components/BookingStatusBadge'
import { RecordPaymentModal } from '../components/RecordPaymentModal'
import { apiFetch } from '../lib/api'
import type { Booking, BookingStatus, BookingWithSlot, Workshop } from '../lib/workshop-types'

const STATUS_OPTIONS: BookingStatus[] = ['confirmed', 'cancelled', 'attended', 'no_show']

export function AdminBookings() {
  const [workshopId, setWorkshopId] = useState('')
  const [date, setDate] = useState('')
  const [status, setStatus] = useState('')
  const [paymentTarget, setPaymentTarget] = useState<{ bookingId: string; customerName: string } | null>(
    null,
  )
  const queryClient = useQueryClient()

  const { data: workshopsData } = useQuery({
    queryKey: ['admin-workshops'],
    queryFn: () => apiFetch<{ workshops: Workshop[] }>('/api/admin/workshops'),
  })

  const params = new URLSearchParams()
  if (workshopId) params.set('workshopId', workshopId)
  if (date) params.set('date', date)
  if (status) params.set('status', status)
  const queryString = params.toString()

  const {
    data: bookingsData,
    isPending,
    error,
  } = useQuery({
    queryKey: ['admin-bookings', workshopId, date, status],
    queryFn: () =>
      apiFetch<{ bookings: BookingWithSlot[] }>(
        `/api/admin/bookings${queryString ? `?${queryString}` : ''}`,
      ),
  })

  const updateStatus = useMutation({
    mutationFn: ({ id, status: newStatus }: { id: string; status: BookingStatus }) =>
      apiFetch<{ booking: Booking }>(`/api/admin/bookings/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status: newStatus }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-bookings'] })
    },
  })

  return (
    <div>
      <h1>Admin — Bookings</h1>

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
          Date: <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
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
        </label>
      </div>

      {error && <p role="alert">Error: {error.message}</p>}
      {isPending && <p>Loading...</p>}

      {bookingsData && (
        <table>
          <thead>
            <tr>
              <th>Workshop</th>
              <th>Slot</th>
              <th>Customer</th>
              <th>Contact</th>
              <th>Seats</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {bookingsData.bookings.map(({ booking, slot, workshopTitle }) => (
              <tr key={booking.id}>
                <td>{workshopTitle}</td>
                <td>{new Date(slot.startTime).toLocaleString()}</td>
                <td>{booking.customerName}</td>
                <td>
                  {booking.customerEmail} / {booking.customerPhone}
                </td>
                <td>{booking.numberOfSeats}</td>
                <td>
                  <BookingStatusBadge status={booking.status} />
                </td>
                <td>
                  <button
                    type="button"
                    disabled={updateStatus.isPending || booking.status === 'attended'}
                    onClick={() => updateStatus.mutate({ id: booking.id, status: 'attended' })}
                  >
                    Mark Attended
                  </button>{' '}
                  <button
                    type="button"
                    disabled={updateStatus.isPending || booking.status === 'no_show'}
                    onClick={() => updateStatus.mutate({ id: booking.id, status: 'no_show' })}
                  >
                    Mark No-show
                  </button>{' '}
                  <button
                    type="button"
                    onClick={() =>
                      setPaymentTarget({ bookingId: booking.id, customerName: booking.customerName })
                    }
                  >
                    Record Payment
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {paymentTarget && (
        <RecordPaymentModal
          bookingId={paymentTarget.bookingId}
          customerName={paymentTarget.customerName}
          onClose={() => setPaymentTarget(null)}
        />
      )}
    </div>
  )
}
