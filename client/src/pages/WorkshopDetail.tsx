import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { BoardingPassModal } from '../components/BoardingPassModal'
import { StatusBadge } from '../components/StatusBadge'
import { apiFetch } from '../lib/api'
import { useAuth } from '../lib/AuthProvider'
import type { Booking, Workshop, WorkshopSlot } from '../lib/workshop-types'

function BookingModal({
  workshop,
  slot,
  onClose,
  onBooked,
}: {
  workshop: Workshop
  slot: WorkshopSlot
  onClose: () => void
  onBooked: (bookingId: string) => void
}) {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const [numberOfSeats, setNumberOfSeats] = useState(1)
  const seatsRemaining = slot.capacity - slot.seatsBooked

  const mutation = useMutation({
    mutationFn: () =>
      apiFetch<{ booking: Booking }>('/api/bookings', {
        method: 'POST',
        body: JSON.stringify({ slotId: slot.id, numberOfSeats }),
      }),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['workshop', workshop.id] })
      queryClient.invalidateQueries({ queryKey: ['workshops'] })
      queryClient.invalidateQueries({ queryKey: ['my-bookings'] })
      queryClient.invalidateQueries({ queryKey: ['my-orders'] })
      onBooked(result.booking.id)
    },
  })

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black/50">
      <div className="max-w-sm rounded bg-white p-6">
        <h2>Confirm booking</h2>
        <p>{workshop.title}</p>
        <p>{new Date(slot.startTime).toLocaleString()}</p>
        <p>{slot.location ?? 'Location TBA'}</p>

        <label>
          Number of seats
          <br />
          <input
            type="number"
            min={1}
            max={seatsRemaining}
            value={numberOfSeats}
            onChange={(e) => setNumberOfSeats(Number(e.target.value))}
          />
        </label>
        <p>{seatsRemaining} seats remaining</p>

        <h3>Your contact info</h3>
        <p>{user?.name}</p>
        <p>{user?.email}</p>
        <p>{user?.phone}</p>

        {mutation.isError && <p role="alert">{mutation.error.message}</p>}

        <button
          type="button"
          onClick={() => mutation.mutate()}
          disabled={mutation.isPending || numberOfSeats < 1 || numberOfSeats > seatsRemaining}
        >
          {mutation.isPending ? 'Booking...' : 'Confirm booking'}
        </button>
        <button type="button" onClick={onClose} disabled={mutation.isPending}>
          Cancel
        </button>
      </div>
    </div>
  )
}

export function WorkshopDetail() {
  const { id } = useParams<{ id: string }>()
  const { isAuthenticated } = useAuth()
  const navigate = useNavigate()
  const [bookingSlot, setBookingSlot] = useState<WorkshopSlot | null>(null)
  const [boardingPassBookingId, setBoardingPassBookingId] = useState<string | null>(null)
  const [showConfirmationToast, setShowConfirmationToast] = useState(false)

  const { data, isPending, error } = useQuery({
    queryKey: ['workshop', id],
    queryFn: () => apiFetch<{ workshop: Workshop; slots: WorkshopSlot[] }>(`/api/workshops/${id}`),
    enabled: Boolean(id),
  })

  useEffect(() => {
    if (!showConfirmationToast) return
    const timer = setTimeout(() => setShowConfirmationToast(false), 6000)
    return () => clearTimeout(timer)
  }, [showConfirmationToast])

  function handleBooked(bookingId: string) {
    // Auto-open the boarding pass right after booking; the "order confirmed"
    // toast only appears once that pop-out is dismissed, so we never stack
    // two pop-outs on the user.
    setBookingSlot(null)
    setBoardingPassBookingId(bookingId)
  }

  function handleBoardingPassClosed() {
    setBoardingPassBookingId(null)
    setShowConfirmationToast(true)
  }

  if (error) return <p role="alert">Error: {error.message}</p>
  if (isPending || !data) return <p>Loading...</p>

  const { workshop, slots } = data
  const upcomingSlots = slots
    .filter((slot) => new Date(slot.startTime) > new Date())
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime())
  const isOpen = workshop.status === 'open'

  return (
    <div>
      <div className="mb-2">
        <StatusBadge status={workshop.status} />
      </div>
      <h1>{workshop.title}</h1>
      <p>{workshop.description}</p>
      <p>Category: {workshop.category}</p>
      <p>Duration: {workshop.durationMinutes} minutes</p>
      <p>{workshop.price ? `AED ${workshop.price}` : 'Price TBA'}</p>

      <h2>Slots</h2>
      {upcomingSlots.length === 0 && <p>No upcoming slots scheduled.</p>}
      {!isOpen && <p>This workshop is not currently accepting bookings.</p>}
      <ul>
        {upcomingSlots.map((slot) => {
          const seatsRemaining = slot.capacity - slot.seatsBooked
          return (
            <li key={slot.id}>
              {new Date(slot.startTime).toLocaleString()} — {slot.location ?? 'TBA'} (
              {seatsRemaining} of {slot.capacity} seats left)
              {isOpen && (
                <button
                  type="button"
                  onClick={() => (isAuthenticated ? setBookingSlot(slot) : navigate('/login'))}
                  disabled={seatsRemaining <= 0}
                  style={{ marginLeft: '0.5rem' }}
                >
                  {seatsRemaining <= 0 ? 'Full' : 'Book Now'}
                </button>
              )}
            </li>
          )
        })}
      </ul>

      {bookingSlot && (
        <BookingModal
          workshop={workshop}
          slot={bookingSlot}
          onClose={() => setBookingSlot(null)}
          onBooked={handleBooked}
        />
      )}

      {boardingPassBookingId && (
        <BoardingPassModal bookingId={boardingPassBookingId} onClose={handleBoardingPassClosed} />
      )}

      {showConfirmationToast && (
        <div className="fixed bottom-4 right-4 rounded bg-teal-900 p-4 text-white shadow-lg">
          Order confirmed — view it anytime in{' '}
          <Link to="/my-orders" className="underline">
            My Orders
          </Link>
        </div>
      )}
    </div>
  )
}
