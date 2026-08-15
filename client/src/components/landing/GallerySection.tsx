import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { apiFetch } from '../../lib/api'
import type { GalleryItem } from '../../lib/gallery-types'
import { ScrollReveal } from './ScrollReveal'

function Lightbox({ item, onClose }: { item: GalleryItem; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute top-4 right-4 text-3xl text-white"
        aria-label="Close"
      >
        ×
      </button>
      <div className="max-h-[85vh] max-w-3xl" onClick={(e) => e.stopPropagation()}>
        {item.type === 'image' ? (
          <img
            src={item.url}
            alt={item.caption ?? ''}
            className="max-h-[85vh] w-full rounded-lg object-contain"
          />
        ) : (
          <video src={item.url} controls autoPlay className="max-h-[85vh] w-full rounded-lg" />
        )}
        {item.caption && <p className="mt-3 text-center text-white">{item.caption}</p>}
      </div>
    </div>
  )
}

function GalleryThumb({ item }: { item: GalleryItem }) {
  if (item.type === 'video' && !item.thumbnailUrl) {
    // No custom thumbnail — show the video itself (metadata only, muted, no
    // autoplay) so the browser paints its first frame as a natural poster.
    return (
      <video
        src={item.url}
        className="w-full"
        preload="metadata"
        muted
        aria-label={item.caption ?? 'Video'}
      />
    )
  }
  return (
    <img
      src={item.type === 'image' ? item.url : item.thumbnailUrl!}
      alt={item.caption ?? ''}
      className="w-full"
      loading="lazy"
    />
  )
}

export function GallerySection() {
  const [active, setActive] = useState<GalleryItem | null>(null)

  const { data, isPending, error } = useQuery({
    queryKey: ['gallery'],
    queryFn: () => apiFetch<{ items: GalleryItem[] }>('/api/gallery'),
  })

  // Nothing uploaded yet — skip the section rather than showing an empty block.
  if (!isPending && !error && (data?.items.length ?? 0) === 0) {
    return null
  }

  return (
    <section id="gallery" className="bg-brand-cream px-6 py-20">
      <div className="mx-auto max-w-6xl">
        <ScrollReveal className="text-center">
          <p className="font-display text-sm font-semibold tracking-[0.3em] text-brand-gold-dark uppercase">
            Gallery
          </p>
          <h2 className="mt-2 font-display text-4xl font-bold text-brand-ink">Our Work</h2>
        </ScrollReveal>

        {error && (
          <p role="alert" className="mt-6 text-center text-red-600">
            Error: {error.message}
          </p>
        )}

        <div className="mt-10 columns-2 gap-4 sm:columns-3 md:columns-4">
          {data?.items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActive(item)}
              className="mb-4 block w-full overflow-hidden rounded-xl shadow-sm transition hover:opacity-90"
              style={{ breakInside: 'avoid' }}
            >
              <div className="relative">
                <GalleryThumb item={item} />
                {item.type === 'video' && (
                  <span className="absolute inset-0 flex items-center justify-center bg-black/20">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-white/90 text-brand-teal">
                      ▶
                    </span>
                  </span>
                )}
              </div>
            </button>
          ))}
        </div>
      </div>

      {active && <Lightbox item={active} onClose={() => setActive(null)} />}
    </section>
  )
}
