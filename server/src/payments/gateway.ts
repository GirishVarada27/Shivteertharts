import type { Order } from '../db/schema.js'

export interface PaymentIntent {
  provider: 'manual' | 'stripe' | 'telr' | 'paytabs' | 'ziina'
  checkoutUrl: string | null
  status: 'not_configured' | 'pending' | 'succeeded' | 'failed'
}

// No real gateway wired up yet. Swapping one in later (Stripe, or a
// UAE-specific option like Telr/PayTabs/Ziina) should only mean changing
// this function — nothing in orders/receipt logic should need to change.
export async function createPaymentIntent(_order: Order): Promise<PaymentIntent> {
  return {
    provider: 'manual',
    checkoutUrl: null,
    status: 'not_configured',
  }
}
