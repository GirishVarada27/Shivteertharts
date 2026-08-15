import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState, type FormEvent } from 'react'
import { apiFetch } from '../lib/api'
import type { GalleryItem } from '../lib/gallery-types'

function UploadForm() {
  const queryClient = useQueryClient()
  const [file, setFile] = useState<File | null>(null)
  const [thumbnail, setThumbnail] = useState<File | null>(null)
  const [caption, setCaption] = useState('')
  const [displayOrder, setDisplayOrder] = useState(0)

  const isVideo = file?.type.startsWith('video/')

  const mutation = useMutation({
    mutationFn: () => {
      if (!file) throw new Error('Choose a file first')
      const formData = new FormData()
      formData.append('file', file)
      if (thumbnail) formData.append('thumbnail', thumbnail)
      formData.append('caption', caption)
      formData.append('displayOrder', String(displayOrder))
      return apiFetch<{ item: GalleryItem }>('/api/admin/gallery', {
        method: 'POST',
        body: formData,
      })
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['gallery'] })
      setFile(null)
      setThumbnail(null)
      setCaption('')
      setDisplayOrder(0)
    },
  })

  function handleSubmit(e: FormEvent) {
    e.preventDefault()
    mutation.mutate()
  }

  return (
    <form onSubmit={handleSubmit}>
      <h2>Upload</h2>
      <div>
        <label>
          File (image or video)
          <br />
          <input
            type="file"
            accept="image/*,video/*"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            required
          />
        </label>
      </div>
      {isVideo && (
        <div>
          <label>
            Thumbnail (optional — shown in the gallery grid before it plays)
            <br />
            <input
              type="file"
              accept="image/*"
              onChange={(e) => setThumbnail(e.target.files?.[0] ?? null)}
            />
          </label>
        </div>
      )}
      <div>
        <label>
          Caption
          <br />
          <input type="text" value={caption} onChange={(e) => setCaption(e.target.value)} />
        </label>
      </div>
      <div>
        <label>
          Display order
          <br />
          <input
            type="number"
            value={displayOrder}
            onChange={(e) => setDisplayOrder(Number(e.target.value))}
          />
        </label>
      </div>
      {mutation.isError && <p role="alert">{mutation.error.message}</p>}
      <button type="submit" disabled={!file || mutation.isPending}>
        {mutation.isPending ? 'Uploading...' : 'Upload'}
      </button>
    </form>
  )
}

function GalleryGrid() {
  const queryClient = useQueryClient()

  const { data, isPending, error } = useQuery({
    queryKey: ['gallery'],
    queryFn: () => apiFetch<{ items: GalleryItem[] }>('/api/gallery'),
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => apiFetch(`/api/admin/gallery/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['gallery'] }),
  })

  if (error) return <p role="alert">Error: {error.message}</p>
  if (isPending) return <p>Loading...</p>

  return (
    <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 md:grid-cols-4">
      {data?.items.map((item) => (
        <div key={item.id} className="rounded border p-2">
          {item.type === 'image' ? (
            <img src={item.url} alt={item.caption ?? ''} className="h-32 w-full object-cover" />
          ) : (
            <video
              src={item.url}
              poster={item.thumbnailUrl ?? undefined}
              className="h-32 w-full object-cover"
              controls
            />
          )}
          <p>{item.caption}</p>
          <p>Order: {item.displayOrder}</p>
          <button
            type="button"
            onClick={() => deleteMutation.mutate(item.id)}
            disabled={deleteMutation.isPending}
          >
            Delete
          </button>
        </div>
      ))}
      {data?.items.length === 0 && <p>No gallery items yet.</p>}
    </div>
  )
}

export function AdminGallery() {
  return (
    <div>
      <h1>Admin — Gallery</h1>
      <UploadForm />
      <GalleryGrid />
    </div>
  )
}
