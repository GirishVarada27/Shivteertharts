export type WorkshopStatus = 'draft' | 'open' | 'closed'
export type BookingStatus = 'confirmed' | 'cancelled' | 'attended' | 'no_show'

export interface Workshop {
  id: string
  title: string
  description: string | null
  category: string
  audience: 'kids' | 'women' | 'all'
  imageUrl: string | null
  durationMinutes: number
  price: string | null
  status: WorkshopStatus
  createdAt: string
}

export interface WorkshopWithSlots extends Workshop {
  slots: WorkshopSlot[]
}

export interface WorkshopSlot {
  id: string
  workshopId: string
  startTime: string
  endTime: string
  capacity: number
  seatsBooked: number
  location: string | null
  createdAt: string
}

export interface Booking {
  id: string
  slotId: string
  userId: string | null
  customerName: string
  customerEmail: string
  customerPhone: string
  numberOfSeats: number
  status: BookingStatus
  createdAt: string
}

export interface BookingWithSlot {
  booking: Booking
  slot: WorkshopSlot
  workshopTitle: string
}
