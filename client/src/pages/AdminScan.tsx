import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Scanner, type IDetectedBarcode } from '@yudiel/react-qr-scanner'
import { useState } from 'react'
import { ApiError, apiFetch } from '../lib/api'
import type { BoardApiError, BoardingCount, BoardResult, SearchResultBooking } from '../lib/scan-types'
import type { Workshop, WorkshopSlot } from '../lib/workshop-types'

type ScanResult =
  | { kind: 'success'; data: BoardResult }
  | { kind: 'error'; message: string; customerName?: string; workshopTitle?: string }

// The QR encodes {CLIENT_URL}/board/:boardingToken — pull the token out of
// that path. Falls back to treating the raw scan as the token itself, in
// case a differently-shaped code ever gets scanned.
function extractBoardingToken(scannedText: string): string {
  try {
    const url = new URL(scannedText)
    const segments = url.pathname.split('/').filter(Boolean)
    const boardIndex = segments.indexOf('board')
    if (boardIndex !== -1 && segments[boardIndex + 1]) {
      return segments[boardIndex + 1]
    }
  } catch {
    // Not a URL — fall through.
  }
  return scannedText
}

function ResultOverlay({ result }: { result: ScanResult }) {
  const isSuccess = result.kind === 'success'
  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center gap-3 text-center text-white ${
        isSuccess ? 'bg-green-700' : 'bg-red-700'
      }`}
    >
      <div className="text-8xl">{isSuccess ? '✓' : '✕'}</div>
      <h1 className="text-3xl font-bold tracking-wide">
        {isSuccess ? 'BOARDING COMPLETE' : 'BOARDING FAILED'}
      </h1>
      {isSuccess ? (
        <>
          <p className="text-xl">{result.data.booking.customerName}</p>
          <p>{result.data.workshop.title}</p>
        </>
      ) : (
        <>
          <p className="text-xl">{result.message}</p>
          {result.customerName && <p>{result.customerName}</p>}
          {result.workshopTitle && <p>{result.workshopTitle}</p>}
        </>
      )}
    </div>
  )
}

export function AdminScan() {
  const queryClient = useQueryClient()
  const [workshopId, setWorkshopId] = useState('')
  const [slotId, setSlotId] = useState('')
  const [result, setResult] = useState<ScanResult | null>(null)
  const [searchQuery, setSearchQuery] = useState('')

  const { data: workshopsData } = useQuery({
    queryKey: ['admin-workshops'],
    queryFn: () => apiFetch<{ workshops: Workshop[] }>('/api/admin/workshops'),
  })

  const { data: workshopDetail } = useQuery({
    queryKey: ['admin-workshop', workshopId],
    queryFn: () =>
      apiFetch<{ workshop: Workshop; slots: WorkshopSlot[] }>(`/api/admin/workshops/${workshopId}`),
    enabled: Boolean(workshopId),
  })

  const { data: boardingCount } = useQuery({
    queryKey: ['boarding-count', slotId],
    queryFn: () => apiFetch<BoardingCount>(`/api/admin/slots/${slotId}/boarding-count`),
    enabled: Boolean(slotId),
  })

  const { data: searchResults } = useQuery({
    queryKey: ['boarding-search', searchQuery],
    queryFn: () =>
      apiFetch<{ bookings: SearchResultBooking[] }>(
        `/api/admin/bookings/search?q=${encodeURIComponent(searchQuery)}`,
      ),
    enabled: searchQuery.trim().length >= 2,
  })

  const boardMutation = useMutation({
    mutationFn: (boardingToken: string) =>
      apiFetch<BoardResult>('/api/admin/board', {
        method: 'POST',
        body: JSON.stringify({ boardingToken }),
      }),
    onSuccess: (data) => {
      setResult({ kind: 'success', data })
    },
    onError: (err) => {
      if (err instanceof ApiError) {
        const body = err.data as BoardApiError | null
        setResult({
          kind: 'error',
          message: err.message,
          customerName: body?.customerName,
          workshopTitle: body?.workshopTitle,
        })
      } else {
        setResult({ kind: 'error', message: (err as Error).message })
      }
    },
    onSettled: () => {
      if (slotId) queryClient.invalidateQueries({ queryKey: ['boarding-count', slotId] })
      setTimeout(() => setResult(null), 2000)
    },
  })

  function handleScan(codes: IDetectedBarcode[]) {
    if (boardMutation.isPending || result) return
    const raw = codes[0]?.rawValue
    if (!raw) return
    boardMutation.mutate(extractBoardingToken(raw))
  }

  return (
    <div>
      <h1>Admin — Scan</h1>

      <div>
        <label>
          Workshop:{' '}
          <select
            value={workshopId}
            onChange={(e) => {
              setWorkshopId(e.target.value)
              setSlotId('')
            }}
          >
            <option value="">Select a workshop...</option>
            {workshopsData?.workshops.map((w) => (
              <option key={w.id} value={w.id}>
                {w.title}
              </option>
            ))}
          </select>
        </label>{' '}
        <label>
          Slot:{' '}
          <select value={slotId} onChange={(e) => setSlotId(e.target.value)} disabled={!workshopId}>
            <option value="">Select a slot...</option>
            {workshopDetail?.slots.map((s) => (
              <option key={s.id} value={s.id}>
                {new Date(s.startTime).toLocaleString()}
              </option>
            ))}
          </select>
        </label>
      </div>

      {slotId && (
        <>
          <p>
            <strong>
              {boardingCount
                ? `${boardingCount.boarded} of ${boardingCount.total} boarded`
                : 'Loading count...'}
            </strong>
          </p>

          <div style={{ maxWidth: 400 }}>
            <Scanner onScan={handleScan} paused={boardMutation.isPending || result !== null} />
          </div>

          <h2>Manual check-in</h2>
          <p>For QRs that won't scan — search by name or phone.</p>
          <input
            type="text"
            placeholder="Search by name or phone"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
          <ul>
            {searchResults?.bookings.map((b) => (
              <li key={b.id}>
                {b.customerName} — {b.customerPhone} — {b.workshopTitle} —{' '}
                {new Date(b.slotStartTime).toLocaleString()} ({b.numberOfSeats} seat
                {b.numberOfSeats > 1 ? 's' : ''}){' '}
                <button
                  type="button"
                  onClick={() => boardMutation.mutate(b.boardingToken)}
                  disabled={boardMutation.isPending || b.boardingStatus !== 'not_started'}
                >
                  {b.boardingStatus === 'not_started' ? 'Board' : 'Already boarded'}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}

      {result && <ResultOverlay result={result} />}
    </div>
  )
}
