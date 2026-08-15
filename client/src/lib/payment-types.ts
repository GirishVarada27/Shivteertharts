export interface Payment {
  id: string
  bookingId: string
  amount: string
  method: 'cash' | 'other'
  receiptNumber: string | null
  paidAt: string
  recordedByAdminId: string | null
  notes: string | null
}

export interface AdminPaymentRow {
  payment: Payment
  customerName: string
  workshopTitle: string
}
