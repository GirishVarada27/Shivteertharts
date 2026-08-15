import type { Booking, Workshop, WorkshopSlot } from '../db/schema.js'
import { renderAdminBookingEmail } from '../emails/bookingConfirmationAdmin.js'
import { renderCustomerBookingEmail } from '../emails/bookingConfirmationCustomer.js'
import { notify } from '../lib/notify.js'
import { EMAIL_FROM, resend } from '../lib/resend.js'

// Called right after a booking is created (outside the DB transaction —
// email delivery is external I/O and must never roll back a real booking).
// Two log rows per booking: one per recipient, so admin can see e.g. "the
// customer email failed but the admin one went through."
export async function sendBookingConfirmationNotifications(params: {
  booking: Booking
  workshop: Pick<Workshop, 'title'>
  slot: Pick<WorkshopSlot, 'startTime' | 'location'>
}) {
  const { booking, workshop, slot } = params

  await notify(booking.id, 'email', async () => {
    const { subject, html } = renderCustomerBookingEmail({ booking, workshop, slot })
    const { error } = await resend.emails.send({
      from: EMAIL_FROM,
      to: booking.customerEmail,
      subject,
      html,
    })
    if (error) throw new Error(error.message)
  })

  await notify(booking.id, 'email', async () => {
    const adminEmailAddress = process.env.ADMIN_EMAIL
    if (!adminEmailAddress) {
      throw new Error('ADMIN_EMAIL is not configured')
    }
    const { subject, html } = renderAdminBookingEmail({ booking, workshop, slot })
    const { error } = await resend.emails.send({
      from: EMAIL_FROM,
      to: adminEmailAddress,
      subject,
      html,
    })
    if (error) throw new Error(error.message)
  })
}
