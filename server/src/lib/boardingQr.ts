import QRCode from 'qrcode'

const QR_OPTIONS = { margin: 1, width: 320 } as const

function boardingUrl(boardingToken: string): string {
  const clientUrl = process.env.CLIENT_URL ?? 'http://localhost:5173'
  return `${clientUrl}/board/${boardingToken}`
}

// Used by the boarding-pass endpoint (embedded directly in an <img src>).
export async function generateBoardingQrDataUrl(boardingToken: string): Promise<string> {
  return QRCode.toDataURL(boardingUrl(boardingToken), QR_OPTIONS)
}

// Used by the boarding reminder email (attached inline via Resend's cid).
export async function generateBoardingQrBuffer(boardingToken: string): Promise<Buffer> {
  return QRCode.toBuffer(boardingUrl(boardingToken), QR_OPTIONS)
}
