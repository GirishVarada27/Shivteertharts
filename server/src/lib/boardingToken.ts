import jwt from 'jsonwebtoken'

export interface BoardingTokenPayload {
  bookingId: string
  slotId: string
}

// Signed JWT is the only scannable value for a boarding pass — never the
// raw bookingId, so a pass can't be forged by guessing ids. No expiry: the
// pass must stay valid for however far in advance the booking was made.
export function signBoardingToken(payload: BoardingTokenPayload): string {
  const secret = process.env.BOARDING_SECRET
  if (!secret) {
    throw new Error('BOARDING_SECRET is not set')
  }
  return jwt.sign(payload, secret)
}

// Returns the payload if the token's signature is valid, or null otherwise
// (bad signature, malformed token, wrong secret) — never throws, so callers
// can treat "invalid token" as an ordinary rejection, not an error path.
export function verifyBoardingToken(token: string): BoardingTokenPayload | null {
  const secret = process.env.BOARDING_SECRET
  if (!secret) {
    throw new Error('BOARDING_SECRET is not set')
  }
  try {
    const decoded = jwt.verify(token, secret)
    if (
      typeof decoded === 'object' &&
      decoded !== null &&
      typeof decoded.bookingId === 'string' &&
      typeof decoded.slotId === 'string'
    ) {
      return { bookingId: decoded.bookingId, slotId: decoded.slotId }
    }
    return null
  } catch {
    return null
  }
}
