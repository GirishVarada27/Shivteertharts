import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useParams } from 'react-router-dom'
import { apiFetch } from '../lib/api'
import type { BoardingCount } from '../lib/scan-types'
import type { WorkshopSlot } from '../lib/workshop-types'

interface EndWorkshopSummary {
  slotId: string
  boarded: number
  notificationsSent: number
  notificationsFailed: number
}

export function AdminSlotDetail() {
  const { id } = useParams<{ id: string }>()
  const queryClient = useQueryClient()
  const [override, setOverride] = useState(false)
  const [summary, setSummary] = useState<EndWorkshopSummary | null>(null)

  const { data, isPending, error } = useQuery({
    queryKey: ['admin-slot', id],
    queryFn: () => apiFetch<{ slot: WorkshopSlot; workshopTitle: string }>(`/api/admin/slots/${id}`),
    enabled: Boolean(id),
  })

  const { data: boardingCount } = useQuery({
    queryKey: ['boarding-count', id],
    queryFn: () => apiFetch<BoardingCount>(`/api/admin/slots/${id}/boarding-count`),
    enabled: Boolean(id),
  })

  const endMutation = useMutation({
    mutationFn: () => apiFetch<EndWorkshopSummary>(`/api/admin/slots/${id}/end`, { method: 'POST' }),
    onSuccess: (result) => {
      setSummary(result)
      queryClient.invalidateQueries({ queryKey: ['boarding-count', id] })
    },
  })

  if (error) return <p role="alert">Error: {error.message}</p>
  if (isPending || !data) return <p>Loading...</p>

  const { slot, workshopTitle } = data
  const endTimeHasPassed = new Date(slot.endTime) < new Date()
  const canEnd = endTimeHasPassed || override

  function handleEnd() {
    const confirmed = confirm(
      `End "${workshopTitle}"? This marks every boarded attendee's booking as completed and sends them a thank-you email. This can't be undone.`,
    )
    if (!confirmed) return
    endMutation.mutate()
  }

  return (
    <div>
      <h1>End Workshop</h1>
      <h2>{workshopTitle}</h2>
      <p>
        {new Date(slot.startTime).toLocaleString()} – {new Date(slot.endTime).toLocaleString()}
      </p>
      <p>{slot.location ?? 'TBA'}</p>
      <p>
        {boardingCount
          ? `${boardingCount.boarded} of ${boardingCount.total} boarded`
          : 'Loading boarding count...'}
      </p>

      {!endTimeHasPassed && !summary && (
        <label>
          <input
            type="checkbox"
            checked={override}
            onChange={(e) => setOverride(e.target.checked)}
          />{' '}
          Override — end before the scheduled end time
        </label>
      )}

      {!summary && (
        <div>
          <button type="button" onClick={handleEnd} disabled={!canEnd || endMutation.isPending}>
            {endMutation.isPending ? 'Ending...' : 'End Workshop'}
          </button>
          {!canEnd && <p>Enabled once the slot's end time passes, or check the override above.</p>}
          {endMutation.isError && <p role="alert">{endMutation.error.message}</p>}
        </div>
      )}

      {summary && (
        <div>
          <h3>Workshop ended</h3>
          <p>
            {summary.boarded} attendee{summary.boarded === 1 ? '' : 's'} marked complete.
          </p>
          <p>
            {summary.notificationsSent} thank-you email{summary.notificationsSent === 1 ? '' : 's'} sent
            successfully.
          </p>
          {summary.notificationsFailed > 0 && (
            <p role="alert">
              {summary.notificationsFailed} failed to send — check the Notification Log.
            </p>
          )}
        </div>
      )}
    </div>
  )
}
