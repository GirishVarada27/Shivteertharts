import { asc, eq } from 'drizzle-orm'
import { Router, type Request, type Response } from 'express'
import multer from 'multer'
import { extname } from 'node:path'
import { db } from '../db/index.js'
import { galleryItems } from '../db/schema.js'
import { requireAdmin } from '../middleware/auth.js'
import { deleteFromR2, uploadToR2 } from '../lib/r2.js'

export const galleryRouter = Router()

// Public — all gallery items, in curated display order.
galleryRouter.get('/api/gallery', async (_req, res) => {
  const rows = await db.select().from(galleryItems).orderBy(asc(galleryItems.displayOrder))
  res.json({ items: rows })
})

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 50 * 1024 * 1024 },
})
const uploadFields = upload.fields([
  { name: 'file', maxCount: 1 },
  { name: 'thumbnail', maxCount: 1 },
])

function runUploadMiddleware(req: Request, res: Response): Promise<void> {
  return new Promise((resolve, reject) => {
    uploadFields(req, res, (err: unknown) => (err ? reject(err) : resolve()))
  })
}

// Admin — upload an image or video (+ optional thumbnail, useful for
// videos) to R2 and record it in gallery_items. `type` is inferred from
// the uploaded file's mimetype, not a form field the admin has to set.
galleryRouter.post('/api/admin/gallery', requireAdmin, async (req, res) => {
  try {
    await runUploadMiddleware(req, res)
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Upload failed' })
    return
  }

  const files = req.files as { file?: Express.Multer.File[]; thumbnail?: Express.Multer.File[] } | undefined
  const file = files?.file?.[0]
  if (!file) {
    res.status(400).json({ error: 'file is required' })
    return
  }

  let type: 'image' | 'video'
  if (file.mimetype.startsWith('image/')) {
    type = 'image'
  } else if (file.mimetype.startsWith('video/')) {
    type = 'video'
  } else {
    res.status(400).json({ error: 'File must be an image or video' })
    return
  }

  const { caption, displayOrder } = req.body as { caption?: string; displayOrder?: string }

  const { url } = await uploadToR2({
    buffer: file.buffer,
    contentType: file.mimetype,
    extension: extname(file.originalname) || (type === 'image' ? '.jpg' : '.mp4'),
    prefix: 'gallery',
  })

  let thumbnailUrl: string | null = null
  const thumbnailFile = files?.thumbnail?.[0]
  if (thumbnailFile) {
    const uploadedThumbnail = await uploadToR2({
      buffer: thumbnailFile.buffer,
      contentType: thumbnailFile.mimetype,
      extension: extname(thumbnailFile.originalname) || '.jpg',
      prefix: 'gallery/thumbnails',
    })
    thumbnailUrl = uploadedThumbnail.url
  }

  const [created] = await db
    .insert(galleryItems)
    .values({
      type,
      url,
      thumbnailUrl,
      caption: caption || null,
      displayOrder: displayOrder ? Number(displayOrder) : 0,
    })
    .returning()

  res.status(201).json({ item: created })
})

// Admin — edit caption/displayOrder only, no re-upload.
galleryRouter.patch('/api/admin/gallery/:id', requireAdmin, async (req, res) => {
  const id = String(req.params.id)
  const { caption, displayOrder } = req.body as { caption?: string | null; displayOrder?: number }

  const updates: Partial<typeof galleryItems.$inferInsert> = {}
  if (caption !== undefined) updates.caption = caption
  if (displayOrder !== undefined) updates.displayOrder = displayOrder

  if (Object.keys(updates).length === 0) {
    res.status(400).json({ error: 'Nothing to update' })
    return
  }

  const [updated] = await db.update(galleryItems).set(updates).where(eq(galleryItems.id, id)).returning()
  if (!updated) {
    res.status(404).json({ error: 'Gallery item not found' })
    return
  }

  res.json({ item: updated })
})

// Admin — delete. The DB row (what the public API actually serves) goes
// first; R2 cleanup is best-effort afterward, since an orphaned blob in
// storage is harmless but a public API pointing at a deleted one isn't.
galleryRouter.delete('/api/admin/gallery/:id', requireAdmin, async (req, res) => {
  const id = String(req.params.id)

  const [deleted] = await db.delete(galleryItems).where(eq(galleryItems.id, id)).returning()
  if (!deleted) {
    res.status(404).json({ error: 'Gallery item not found' })
    return
  }

  try {
    await deleteFromR2(deleted.url)
    if (deleted.thumbnailUrl) await deleteFromR2(deleted.thumbnailUrl)
  } catch (err) {
    console.error(`Failed to delete R2 object(s) for gallery item ${deleted.id}:`, err)
  }

  res.json({ success: true })
})
