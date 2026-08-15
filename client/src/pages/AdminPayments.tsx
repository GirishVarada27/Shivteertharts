import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { apiFetch } from '../lib/api'
import type { AdminPaymentRow } from '../lib/payment-types'
import type { Workshop } from '../lib/workshop-types'

function csvField(value: string): string {
  if (/[",\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`
  }
  return value
}

function downloadCsv(rows: AdminPaymentRow[]) {
  const header = ['Date', 'Receipt #', 'Customer', 'Workshop', 'Method', 'Amount (AED)', 'Notes']
  const lines = rows.map(({ payment, customerName, workshopTitle }) =>
    [
      new Date(payment.paidAt).toISOString(),
      payment.receiptNumber ?? '',
      customerName,
      workshopTitle,
      payment.method,
      payment.amount,
      payment.notes ?? '',
    ]
      .map(csvField)
      .join(','),
  )
  const csv = [header.join(','), ...lines].join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `payments-${new Date().toISOString().slice(0, 10)}.csv`
  link.click()
  URL.revokeObjectURL(url)
}

export function AdminPayments() {
  const [workshopId, setWorkshopId] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')

  const { data: workshopsData } = useQuery({
    queryKey: ['admin-workshops'],
    queryFn: () => apiFetch<{ workshops: Workshop[] }>('/api/admin/workshops'),
  })

  const params = new URLSearchParams()
  if (workshopId) params.set('workshopId', workshopId)
  if (from) params.set('from', from)
  if (to) params.set('to', to)
  const queryString = params.toString()

  const { data, isPending, error } = useQuery({
    queryKey: ['admin-payments', workshopId, from, to],
    queryFn: () =>
      apiFetch<{ payments: AdminPaymentRow[] }>(
        `/api/admin/payments${queryString ? `?${queryString}` : ''}`,
      ),
  })

  const rows = data?.payments ?? []
  const total = rows.reduce((sum, r) => sum + Number(r.payment.amount), 0)

  return (
    <div>
      <h1>Admin — Payments</h1>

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
          From: <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
        </label>{' '}
        <label>
          To: <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
        </label>{' '}
        <button type="button" onClick={() => downloadCsv(rows)} disabled={rows.length === 0}>
          Export CSV
        </button>
      </div>

      {error && <p role="alert">Error: {error.message}</p>}
      {isPending && <p>Loading...</p>}

      {data && (
        <>
          <p>
            <strong>Total for selection: AED {total.toFixed(2)}</strong> ({rows.length} payment
            {rows.length === 1 ? '' : 's'})
          </p>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Receipt #</th>
                <th>Customer</th>
                <th>Workshop</th>
                <th>Method</th>
                <th>Amount</th>
                <th>Notes</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ payment, customerName, workshopTitle }) => (
                <tr key={payment.id}>
                  <td>{new Date(payment.paidAt).toLocaleString()}</td>
                  <td>{payment.receiptNumber ?? '—'}</td>
                  <td>{customerName}</td>
                  <td>{workshopTitle}</td>
                  <td>{payment.method}</td>
                  <td>AED {payment.amount}</td>
                  <td>{payment.notes ?? ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
    </div>
  )
}
