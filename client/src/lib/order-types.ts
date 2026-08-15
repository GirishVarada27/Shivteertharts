export type OrderStatus = 'in_progress' | 'completed' | 'cancelled'
export type PaymentStatus = 'unpaid' | 'partially_paid' | 'paid'

export interface Order {
  id: string
  bookingId: string
  orderNumber: string
  workshopTitle: string
  slotStartTime: string
  seats: number
  pricePerSeat: string
  totalAmount: string
  status: OrderStatus
  paymentStatus: PaymentStatus
  createdAt: string
}

export interface OrderWithAmountDue extends Order {
  amountDue: string
}

export interface AdminOrderRow {
  order: Order
  customerName: string
}

export interface Receipt {
  orderNumber: string
  dateBooked: string
  status: OrderStatus
  workshop: {
    title: string
    slotStartTime: string
  }
  seats: number
  pricePerSeat: string
  totalAmount: string
  paymentStatus: PaymentStatus
  amountDue: string
  customer: {
    name: string
    email: string
    phone: string
  }
  payment:
    | {
        recorded: true
        method: 'cash' | 'other'
        amountPaid: string
        paidAt: string
        receiptNumber: string | null
      }
    | {
        recorded: false
        message: string
      }
  adminContact: {
    email: string | null
    phone: string | null
  }
}
