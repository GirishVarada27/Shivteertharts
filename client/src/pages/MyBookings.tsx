import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { BoardingPassModal } from '../components/BoardingPassModal'
import { BookingStatusBadge } from '../components/BookingStatusBadge'
import { apiFetch } from '../lib/api'
import type { BookingWithSlot } from '../lib/workshop-types'

export function MyBookings() {
  const [boardingPassBookingId, setBoardingPassBookingId] = useState<string | null>(null)

  const { data, isPending, error } = useQuery({
    queryKey: ['my-bookings'],
    queryFn: () => apiFetch<{ bookings: BookingWithSlot[] }>('/api/bookings/me'),
  })

  return (
    <div>
      <h1>My Bookings</h1>
      {error && <p role="alert">Error: {error.message}</p>}
      {isPending && <p>Loading...</p>}
      {data?.bookings.length === 0 && <p>You haven't booked any workshops yet.</p>}
      <ul>
        {data?.bookings.map(({ booking, slot, workshopTitle }) => (
          <li key={booking.id}>
            <BookingStatusBadge status={booking.status} /> {workshopTitle} —{' '}
            {new Date(slot.startTime).toLocaleString()} — {slot.location ?? 'TBA'} —{' '}
            {booking.numberOfSeats} seat{booking.numberOfSeats > 1 ? 's' : ''}
            {booking.status === 'confirmed' && (
              <>
                {' '}
                <button type="button" onClick={() => setBoardingPassBookingId(booking.id)}>
                  View Boarding Pass
                </button>
              </>
            )}
          </li>
        ))}
      </ul>

      {boardingPassBookingId && (
        <BoardingPassModal
          bookingId={boardingPassBookingId}
          onClose={() => setBoardingPassBookingId(null)}
        />
      )}
    </div>
  )
}
