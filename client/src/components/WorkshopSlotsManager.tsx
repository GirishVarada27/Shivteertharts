import { useMutation, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { apiFetch } from '../lib/api'
import type { WorkshopSlot } from '../lib/workshop-types'

function toLocalInputValue(iso: string): string {
  const d = new Date(iso)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`
}

function SlotRow({ workshopId, slot }: { workshopId: string; slot: WorkshopSlot }) {
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [startTime, setStartTime] = useState(toLocalInputValue(slot.startTime))
  const [endTime, setEndTime] = useState(toLocalInputValue(slot.endTime))
  const [capacity, setCapacity] = useState(slot.capacity)
  const [location, setLocation] = useState(slot.location ?? '')

  const mutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/admin/slots/${slot.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          startTime: new Date(startTime).toISOString(),
          endTime: new Date(endTime).toISOString(),
          capacity,
          location: location || null,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-workshop', workshopId] })
      setEditing(false)
    },
  })

  const seatsRemaining = slot.capacity - slot.seatsBooked

  if (!editing) {
    return (
      <li>
        {new Date(slot.startTime).toLocaleString()} – {new Date(slot.endTime).toLocaleString()} ·{' '}
        {slot.location ?? 'TBA'} · {slot.seatsBooked}/{slot.capacity} booked ({seatsRemaining} left){' '}
        <button type="button" onClick={() => setEditing(true)}>
          Edit
        </button>{' '}
        <Link to={`/admin/slots/${slot.id}`}>End Workshop →</Link>
      </li>
    )
  }

  return (
    <li>
      <label>
        Start{' '}
        <input
          type="datetime-local"
          value={startTime}
          onChange={(e) => setStartTime(e.target.value)}
        />
      </label>{' '}
      <label>
        End <input type="datetime-local" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
      </label>{' '}
      <label>
        Capacity{' '}
        <input
          type="number"
          min={slot.seatsBooked}
          value={capacity}
          onChange={(e) => setCapacity(Number(e.target.value))}
        />
      </label>{' '}
      <label>
        Location <input value={location} onChange={(e) => setLocation(e.target.value)} />
      </label>
      {mutation.isError && <p role="alert">{mutation.error.message}</p>}
      <button type="button" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
        Save
      </button>
      <button type="button" onClick={() => setEditing(false)} disabled={mutation.isPending}>
        Cancel
      </button>
    </li>
  )
}

function AddSlotForm({ workshopId }: { workshopId: string }) {
  const queryClient = useQueryClient()
  const [startTime, setStartTime] = useState('')
  const [endTime, setEndTime] = useState('')
  const [capacity, setCapacity] = useState(10)
  const [location, setLocation] = useState('')

  const mutation = useMutation({
    mutationFn: () =>
      apiFetch(`/api/admin/workshops/${workshopId}/slots`, {
        method: 'POST',
        body: JSON.stringify({
          startTime: new Date(startTime).toISOString(),
          endTime: new Date(endTime).toISOString(),
          capacity,
          location: location || null,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-workshop', workshopId] })
      setStartTime('')
      setEndTime('')
      setLocation('')
    },
  })

  return (
    <div>
      <h3>Add Slot</h3>
      <label>
        Start{' '}
        <input
          type="datetime-local"
          value={startTime}
          onChange={(e) => setStartTime(e.target.value)}
        />
      </label>{' '}
      <label>
        End <input type="datetime-local" value={endTime} onChange={(e) => setEndTime(e.target.value)} />
      </label>{' '}
      <label>
        Capacity{' '}
        <input
          type="number"
          min={1}
          value={capacity}
          onChange={(e) => setCapacity(Number(e.target.value))}
        />
      </label>{' '}
      <label>
        Location <input value={location} onChange={(e) => setLocation(e.target.value)} />
      </label>
      {mutation.isError && <p role="alert">{mutation.error.message}</p>}
      <button
        type="button"
        onClick={() => mutation.mutate()}
        disabled={mutation.isPending || !startTime || !endTime}
      >
        {mutation.isPending ? 'Adding...' : 'Add Slot'}
      </button>
    </div>
  )
}

export function WorkshopSlotsManager({
  workshopId,
  slots,
}: {
  workshopId: string
  slots: WorkshopSlot[]
}) {
  const sorted = [...slots].sort(
    (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime(),
  )

  return (
    <div>
      <h2>Slots</h2>
      {sorted.length === 0 && <p>No slots yet.</p>}
      <ul>
        {sorted.map((slot) => (
          <SlotRow key={slot.id} workshopId={workshopId} slot={slot} />
        ))}
      </ul>
      <AddSlotForm workshopId={workshopId} />
    </div>
  )
}
