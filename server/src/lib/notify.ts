import { db } from '../db/index.js'
import { notificationLogs } from '../db/schema.js'

// Shared send-and-log wrapper — never throws, so a notification failure can
// never break the caller's response. `channel` is a plain string (not an
// enum) so future channels (sms, whatsapp) can be added without a migration.
// Returns whether the send succeeded, so callers that need to react to that
// (e.g. only stamping reminderSentAt on success) don't have to re-implement
// the try/catch themselves.
export async function notify(
  bookingId: string,
  channel: string,
  send: () => Promise<void>,
): Promise<boolean> {
  try {
    await send()
    await db.insert(notificationLogs).values({ bookingId, channel, status: 'sent' })
    return true
  } catch (err) {
    await db.insert(notificationLogs).values({
      bookingId,
      channel,
      status: 'failed',
      error: err instanceof Error ? err.message : String(err),
    })
    return false
  }
}
