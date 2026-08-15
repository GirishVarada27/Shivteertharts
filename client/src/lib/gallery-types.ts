export type GalleryItemType = 'image' | 'video'

export interface GalleryItem {
  id: string
  type: GalleryItemType
  url: string
  thumbnailUrl: string | null
  caption: string | null
  displayOrder: number
  createdAt: string
}
