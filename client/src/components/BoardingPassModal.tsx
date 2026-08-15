import { useQuery } from '@tanstack/react-query'
import { toPng } from 'html-to-image'
import { useRef } from 'react'
import { apiFetch } from '../lib/api'
import type { BoardingPass } from '../lib/boarding-types'

const TEAL = '#0d3b3e'
const TEAL_DARK = '#0a2426'
const GOLD = '#d4af37'

function Notch({ position }: { position: 'top' | 'bottom' }) {
  return (
    <div
      className="absolute left-1/2 h-6 w-6 -translate-x-1/2 rounded-full bg-white"
      style={position === 'top' ? { top: -12 } : { bottom: -12 }}
    />
  )
}

export function BoardingPassModal({
  bookingId,
  onClose,
}: {
  bookingId: string
  onClose: () => void
}) {
  const passRef = useRef<HTMLDivElement>(null)

  const { data: pass, isPending, error } = useQuery({
    queryKey: ['boarding-pass', bookingId],
    queryFn: () => apiFetch<BoardingPass>(`/api/bookings/${bookingId}/boarding-pass`),
  })

  async function handleDownload() {
    if (!passRef.current) return
    const dataUrl = await toPng(passRef.current, { backgroundColor: TEAL })
    const link = document.createElement('a')
    link.download = `boarding-pass-${pass?.booking.id ?? bookingId}.png`
    link.href = dataUrl
    link.click()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="w-full max-w-lg">
        {error && (
          <p role="alert" className="text-white">
            Error: {error.message}
          </p>
        )}
        {isPending && <p className="text-white">Loading...</p>}

        {pass && (
          <div
            ref={passRef}
            className="relative flex overflow-hidden rounded-lg shadow-2xl"
            style={{ backgroundColor: TEAL }}
          >
            <div
              className="absolute inset-x-0 top-0 h-1.5"
              style={{ background: `linear-gradient(90deg, ${GOLD}, #a3266b, ${TEAL})` }}
            />

            <div className="flex-1 p-6 pt-8 text-amber-50">
              <div className="mb-5 flex items-center justify-between">
                <span className="text-xs font-bold tracking-[0.2em]" style={{ color: GOLD }}>
                  SHIVTEERTH ART
                </span>
                <span className="text-xs uppercase tracking-widest text-amber-100/60">
                  Boarding Pass
                </span>
              </div>

              <div className="mb-5">
                <p className="text-xs uppercase tracking-wide text-amber-100/60">Destination</p>
                <p className="text-xl font-bold">{pass.workshop.title}</p>
              </div>

              <div className="mb-5 grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs uppercase tracking-wide text-amber-100/60">Boarding Time</p>
                  <p className="font-semibold">{new Date(pass.slot.startTime).toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-amber-100/60">Gate</p>
                  <p className="font-semibold">{pass.slot.location ?? 'TBA'}</p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <p className="text-xs uppercase tracking-wide text-amber-100/60">Passenger</p>
                  <p className="font-semibold">{pass.booking.customerName}</p>
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-amber-100/60">Seats</p>
                  <p className="font-semibold">{pass.booking.numberOfSeats}</p>
                </div>
              </div>
            </div>

            <div className="relative w-px border-l-2 border-dashed" style={{ borderColor: GOLD }}>
              <Notch position="top" />
              <Notch position="bottom" />
            </div>

            <div
              className="flex w-32 flex-col items-center justify-center gap-2 p-4"
              style={{ backgroundColor: TEAL_DARK }}
            >
              <img
                src={pass.qrCodeDataUrl}
                alt="Boarding QR code"
                className="w-full rounded bg-white p-1"
              />
              <p className="text-center text-[10px] uppercase tracking-widest text-amber-100/60">
                Scan to board
              </p>
            </div>
          </div>
        )}

        <div className="mt-4 flex justify-center gap-2">
          {pass && (
            <button type="button" onClick={handleDownload}>
              Download
            </button>
          )}
          <button type="button" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  )
}
