import { useMutation } from '@tanstack/react-query'
import { useState } from 'react'
import { apiFetch } from '../lib/api'
import type { PaymentStatus } from '../lib/order-types'

export function AmountDueDisplay({
  paymentStatus,
  amountDue,
}: {
  paymentStatus: PaymentStatus
  amountDue: string
}) {
  if (paymentStatus === 'paid') {
    return (
      <span className="inline-block rounded bg-green-200 px-2 py-1 text-xs font-bold tracking-wide text-green-900">
        Paid in Full
      </span>
    )
  }
  return <p className="font-bold">Amount Due: AED {amountDue}</p>
}

export function PayNowButton({ orderId }: { orderId: string }) {
  const [message, setMessage] = useState<string | null>(null)

  const mutation = useMutation({
    mutationFn: () => apiFetch<{ status: string }>(`/api/orders/${orderId}/pay`, { method: 'POST' }),
    onSuccess: () => {
      setMessage('Online payment is coming soon — you can pay by cash at the workshop.')
    },
  })

  return (
    <div>
      <button type="button" onClick={() => mutation.mutate()} disabled={mutation.isPending}>
        Pay Now
      </button>
      {message && <p>{message}</p>}
      {mutation.isError && <p role="alert">{mutation.error.message}</p>}
    </div>
  )
}
