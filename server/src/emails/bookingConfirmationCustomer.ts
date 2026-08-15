import type { Booking, Workshop, WorkshopSlot } from '../db/schema.js'
import { escapeHtml, renderEmailLayout } from './layout.js'

export function renderCustomerBookingEmail(params: {
  booking: Booking
  workshop: Pick<Workshop, 'title'>
  slot: Pick<WorkshopSlot, 'startTime' | 'location'>
}) {
  const { booking, workshop, slot } = params
  const dateTime = new Date(slot.startTime).toLocaleString('en-AE', {
    dateStyle: 'full',
    timeStyle: 'short',
  })

  const bodyHtml = `
    <p style="margin:0 0 16px;">Hi ${escapeHtml(booking.customerName)},</p>
    <p style="margin:0 0 16px;">Your booking is confirmed! Here are the details:</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;border-collapse:collapse;">
      <tr>
        <td style="padding:8px 0;color:#6b7280;width:140px;">Workshop</td>
        <td style="padding:8px 0;font-weight:bold;">${escapeHtml(workshop.title)}</td>
      </tr>
      <tr>
        <td style="padding:8px 0;color:#6b7280;">Date &amp; time</td>
        <td style="padding:8px 0;">${escapeHtml(dateTime)}</td>
      </tr>
      <tr>
        <td style="padding:8px 0;color:#6b7280;">Location</td>
        <td style="padding:8px 0;">${escapeHtml(slot.location ?? 'To be confirmed')}</td>
      </tr>
      <tr>
        <td style="padding:8px 0;color:#6b7280;">Seats</td>
        <td style="padding:8px 0;">${booking.numberOfSeats}</td>
      </tr>
      <tr>
        <td style="padding:8px 0;color:#6b7280;">Booking reference</td>
        <td style="padding:8px 0;font-family:monospace;">${escapeHtml(booking.id)}</td>
      </tr>
    </table>
    <p style="margin:0;">We look forward to seeing you there!</p>
  `

  return {
    subject: `Booking confirmed — ${workshop.title}`,
    html: renderEmailLayout('Booking Confirmed', bodyHtml),
  }
}
