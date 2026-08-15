import { useQuery } from '@tanstack/react-query'
import { toPng } from 'html-to-image'
import { useRef } from 'react'
import { apiFetch } from '../lib/api'
import type { Receipt } from '../lib/order-types'
import { AmountDueDisplay, PayNowButton } from './PaymentStatus'

export function ReceiptModal({ orderId, onClose }: { orderId: string; onClose: () => void }) {
  const receiptRef = useRef<HTMLDivElement>(null)

  const { data: receipt, isPending, error } = useQuery({
    queryKey: ['receipt', orderId],
    queryFn: () => apiFetch<Receipt>(`/api/orders/${orderId}/receipt`),
  })

  async function handleDownload() {
    if (!receiptRef.current) return
    const dataUrl = await toPng(receiptRef.current, { backgroundColor: '#ffffff' })
    const link = document.createElement('a')
    link.download = `${receipt?.orderNumber ?? 'receipt'}.png`
    link.href = dataUrl
    link.click()
  }

  const canPay = receipt && receipt.status !== 'cancelled' && receipt.paymentStatus !== 'paid'

  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black/50">
      <div className="max-w-md rounded bg-white p-6">
        {error && <p role="alert">Error: {error.message}</p>}
        {isPending && <p>Loading...</p>}

        {receipt && (
          <div ref={receiptRef} className="bg-white p-4">
            <div className="mb-4 border-b-2 border-amber-400 pb-2 text-center">
              <h2 className="text-xl font-bold tracking-wide text-teal-900">Shivteerth Art</h2>
              <p className="text-sm text-gray-500">Order Receipt</p>
            </div>

            <p>Order #: {receipt.orderNumber}</p>
            <p>Date booked: {new Date(receipt.dateBooked).toLocaleDateString()}</p>
            <p>
              Bill to: {receipt.customer.name} ({receipt.customer.email})
            </p>

            <table className="mt-4 w-full">
              <thead>
                <tr>
                  <th className="text-left">Item</th>
                  <th className="text-right">Qty</th>
                  <th className="text-right">Price</th>
                  <th className="text-right">Total</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>
                    {receipt.workshop.title}
                    <br />
                    <span className="text-xs text-gray-500">
                      {new Date(receipt.workshop.slotStartTime).toLocaleString()}
                    </span>
                  </td>
                  <td className="text-right">{receipt.seats}</td>
                  <td className="text-right">AED {receipt.pricePerSeat}</td>
                  <td className="text-right">AED {receipt.totalAmount}</td>
                </tr>
              </tbody>
            </table>

            <p className="mt-4 text-right font-bold">Total: AED {receipt.totalAmount}</p>

            <div className="mt-2">
              <AmountDueDisplay paymentStatus={receipt.paymentStatus} amountDue={receipt.amountDue} />
            </div>

            {receipt.payment.recorded ? (
              <p>
                Paid via {receipt.payment.method} on{' '}
                {new Date(receipt.payment.paidAt).toLocaleDateString()} — AED{' '}
                {receipt.payment.amountPaid}
              </p>
            ) : (
              <p>{receipt.payment.message}</p>
            )}

            <p className="mt-4 text-xs text-gray-500">
              Questions? Contact us at {receipt.adminContact.email ?? 'the studio'}
              {receipt.adminContact.phone ? ` / ${receipt.adminContact.phone}` : ''}
            </p>
          </div>
        )}

        {canPay && <PayNowButton orderId={orderId} />}

        <div className="mt-4 flex gap-2">
          {receipt && (
            <button type="button" onClick={handleDownload}>
              Download Receipt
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
