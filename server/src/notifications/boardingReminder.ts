import type { Booking, Workshop, WorkshopSlot } from '../db/schema.js'
import { renderBoardingReminderEmail } from '../emails/boardingReminder.js'
import { generateBoardingQrBuffer } from '../lib/boardingQr.js'
import { notify } from '../lib/notify.js'
import { EMAIL_FROM, resend } from '../lib/resend.js'

// Same shared notify() used for every channel — swapping or adding an
// sms/whatsapp send later is a change inside this one function, not a
// rewrite of the cron route that calls it.
export async function sendBoardingReminderNotification(params: {
  booking: Pick<Booking, 'id' | 'customerEmail' | 'customerName' | 'boardingToken'>
  workshop: Pick<Workshop, 'title'>
  slot: Pick<WorkshopSlot, 'startTime' | 'location'>
}): Promise<boolean> {
  const { booking, workshop, slot } = params

  return notify(booking.id, 'email', async () => {
    const { subject, html } = renderBoardingReminderEmail({ booking, workshop, slot })
    const qrBuffer = await generateBoardingQrBuffer(booking.boardingToken)

    const { error } = await resend.emails.send({
      from: EMAIL_FROM,
      to: booking.customerEmail,
      subject,
      html,
      attachments: [
        {
          content: qrBuffer,
          filename: 'boarding-pass-qr.png',
          contentType: 'image/png',
          contentId: 'boarding-qr',
        },
      ],
    })
    if (error) throw new Error(error.message)
  })
}
