import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { apiFetch } from '../lib/api'

const METHOD_OPTIONS = ['cash', 'other'] as const

export function RecordPaymentModal({
  bookingId,
  customerName,
  onClose,
}: {
  bookingId: string
  customerName: string
  onClose: () => void
}) {
  const queryClient = useQueryClient()
  const [amount, setAmount] = useState('')
  const [method, setMethod] = useState<(typeof METHOD_OPTIONS)[number]>('cash')
  const [receiptNumber, setReceiptNumber] = useState('')
  const [notes, setNotes] = useState('')

  const { data: suggestion } = useQuery({
    queryKey: ['next-receipt-number'],
    queryFn: () => apiFetch<{ receiptNumber: string }>('/api/admin/payments/next-receipt-number'),
  })

  useEffect(() => {
    if (suggestion?.receiptNumber) setReceiptNumber(suggestion.receiptNumber)
  }, [suggestion])

  const mutation = useMutation({
    mutationFn: () =>
      apiFetch('/api/admin/payments', {
        method: 'POST',
        body: JSON.stringify({
          bookingId,
          amount,
          method,
          receiptNumber: receiptNumber || null,
          notes: notes || null,
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['admin-bookings'] })
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] })
      queryClient.invalidateQueries({ queryKey: ['admin-payments'] })
      queryClient.invalidateQueries({ queryKey: ['next-receipt-number'] })
      onClose()
    },
  })

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black/50">
      <div className="max-w-sm rounded bg-white p-6">
        <h2>Record Payment</h2>
        <p>For {customerName}</p>

        <label>
          Amount (AED)
          <br />
          <input
            type="number"
            min="0"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
          />
        </label>
        <br />
        <label>
          Method
          <br />
          <select value={method} onChange={(e) => setMethod(e.target.value as typeof method)}>
            {METHOD_OPTIONS.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
        </label>
        <br />
        <label>
          Receipt number
          <br />
          <input value={receiptNumber} onChange={(e) => setReceiptNumber(e.target.value)} />
        </label>
        <br />
        <label>
          Notes
          <br />
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} />
        </label>

        {mutation.isError && <p role="alert">{mutation.error.message}</p>}

        <div>
          <button
            type="button"
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending || !amount}
          >
            {mutation.isPending ? 'Saving...' : 'Save Payment'}
          </button>
          <button type="button" onClick={onClose} disabled={mutation.isPending}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}
