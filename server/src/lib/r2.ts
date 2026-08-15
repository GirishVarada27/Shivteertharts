import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3'
import { randomUUID } from 'node:crypto'

function requireR2Config() {
  const { R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_PUBLIC_URL } = process.env
  if (!R2_ENDPOINT || !R2_BUCKET || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_PUBLIC_URL) {
    throw new Error(
      'R2 is not fully configured (need R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_PUBLIC_URL)',
    )
  }
  return { R2_ENDPOINT, R2_BUCKET, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_PUBLIC_URL }
}

let client: S3Client | null = null
function getClient(): S3Client {
  if (!client) {
    const { R2_ENDPOINT, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY } = requireR2Config()
    client = new S3Client({
      region: 'auto',
      endpoint: R2_ENDPOINT,
      credentials: { accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY },
    })
  }
  return client
}

export async function uploadToR2(params: {
  buffer: Buffer
  contentType: string
  extension: string
  prefix: string
}): Promise<{ key: string; url: string }> {
  const { R2_BUCKET, R2_PUBLIC_URL } = requireR2Config()
  const key = `${params.prefix}/${randomUUID()}${params.extension}`

  await getClient().send(
    new PutObjectCommand({
      Bucket: R2_BUCKET,
      Key: key,
      Body: params.buffer,
      ContentType: params.contentType,
    }),
  )

  return { key, url: `${R2_PUBLIC_URL}/${key}` }
}

// Best-effort cleanup — derives the object key from a URL previously
// returned by uploadToR2. Silently no-ops on a URL that isn't ours.
export async function deleteFromR2(url: string): Promise<void> {
  const { R2_BUCKET, R2_PUBLIC_URL } = requireR2Config()
  if (!url.startsWith(`${R2_PUBLIC_URL}/`)) return

  const key = url.slice(R2_PUBLIC_URL.length + 1)
  await getClient().send(new DeleteObjectCommand({ Bucket: R2_BUCKET, Key: key }))
}
