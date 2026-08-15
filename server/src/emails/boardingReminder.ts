import type { Booking, Workshop, WorkshopSlot } from '../db/schema.js'
import { escapeHtml, renderEmailLayout } from './layout.js'

export function renderBoardingReminderEmail(params: {
  booking: Pick<Booking, 'customerName'>
  workshop: Pick<Workshop, 'title'>
  slot: Pick<WorkshopSlot, 'startTime' | 'location'>
}) {
  const { booking, workshop, slot } = params
  const boardingTime = new Date(slot.startTime).toLocaleString('en-AE', {
    dateStyle: 'full',
    timeStyle: 'short',
  })
  const clientUrl = process.env.CLIENT_URL ?? 'http://localhost:5173'

  const bodyHtml = `
    <p style="margin:0 0 16px;">Hi ${escapeHtml(booking.customerName)},</p>
    <p style="margin:0 0 16px;">Your workshop is starting soon — here's your boarding info:</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;border-collapse:collapse;">
      <tr>
        <td style="padding:8px 0;color:#6b7280;width:140px;">Workshop</td>
        <td style="padding:8px 0;font-weight:bold;">${escapeHtml(workshop.title)}</td>
      </tr>
      <tr>
        <td style="padding:8px 0;color:#6b7280;">Gate</td>
        <td style="padding:8px 0;">${escapeHtml(slot.location ?? 'To be confirmed')}</td>
      </tr>
      <tr>
        <td style="padding:8px 0;color:#6b7280;">Boarding time</td>
        <td style="padding:8px 0;">${escapeHtml(boardingTime)}</td>
      </tr>
    </table>
    <p style="margin:0 0 16px;">
      Please bring your boarding pass QR code — it's attached below, and you can
      always view it again in
      <a href="${clientUrl}/my-orders" style="color:#0d3b3e;">My Orders</a>.
    </p>
    <div style="text-align:center;margin:20px 0 0;">
      <img src="cid:boarding-qr" alt="Boarding pass QR code" width="180" height="180" style="display:inline-block;" />
    </div>
  `

  return {
    subject: `✈️ Now Boarding — ${workshop.title}`,
    html: renderEmailLayout('Now Boarding', bodyHtml),
  }
}
