export interface BoardingPass {
  booking: {
    id: string
    customerName: string
    numberOfSeats: number
    status: string
    boardingStatus: 'not_started' | 'boarded' | 'completed'
  }
  workshop: {
    title: string
  }
  slot: {
    startTime: string
    endTime: string
    location: string | null
  }
  qrCodeDataUrl: string
}
