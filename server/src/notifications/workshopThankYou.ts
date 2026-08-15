import type { Booking, Workshop } from '../db/schema.js'
import { renderWorkshopThankYouEmail } from '../emails/workshopThankYou.js'
import { notify } from '../lib/notify.js'
import { EMAIL_FROM, resend } from '../lib/resend.js'

// Same shared notify() used for every channel (Stage 6C's note applies
// here too) — swapping or adding an sms/whatsapp send later is a change
// inside this one function, not a rewrite of the "end workshop" route.
export async function sendWorkshopThankYouNotification(params: {
  booking: Pick<Booking, 'id' | 'customerEmail'>
  workshop: Pick<Workshop, 'title'>
}): Promise<boolean> {
  const { booking, workshop } = params

  return notify(booking.id, 'email', async () => {
    const { subject, html } = renderWorkshopThankYouEmail({ workshop })
    const { error } = await resend.emails.send({
      from: EMAIL_FROM,
      to: booking.customerEmail,
      subject,
      html,
    })
    if (error) throw new Error(error.message)
  })
}
