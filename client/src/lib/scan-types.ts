export interface BoardResult {
  booking: {
    id: string
    customerName: string
    numberOfSeats: number
    boardingStatus: string
    boardedAt: string
  }
  workshop: { title: string }
}

export interface BoardApiError {
  error: string
  customerName?: string
  workshopTitle?: string
  boardedAt?: string
}

export interface SearchResultBooking {
  id: string
  customerName: string
  customerPhone: string
  numberOfSeats: number
  boardingStatus: string
  boardingToken: string
  workshopTitle: string
  slotStartTime: string
}

export interface BoardingCount {
  boarded: number
  total: number
}
