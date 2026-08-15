import type { Workshop } from '../db/schema.js'
import { escapeHtml, renderEmailLayout } from './layout.js'

export function renderWorkshopThankYouEmail(params: { workshop: Pick<Workshop, 'title'> }) {
  const { workshop } = params

  const bodyHtml = `
    <p style="margin:0 0 16px;">We hope you enjoyed ${escapeHtml(workshop.title)}!</p>
    <p style="margin:0 0 16px;">Share your creation with us @shivteerthart.</p>
    <p style="margin:0;">See you on your next journey — Shivteerth Art</p>
  `

  return {
    subject: '🙏 Thank You For Traveling With Us',
    html: renderEmailLayout('Thank You', bodyHtml),
  }
}
