import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { StatusBadge } from '../components/StatusBadge'
import { WorkshopSlotsManager } from '../components/WorkshopSlotsManager'
import { apiFetch } from '../lib/api'
import type { Workshop, WorkshopSlot, WorkshopStatus } from '../lib/workshop-types'

const AUDIENCE_OPTIONS = ['kids', 'women', 'all'] as const

type WorkshopDetailsInput = {
  title: string
  description: string | null
  category: string
  audience: string
  imageUrl: string | null
  durationMinutes: number
}

export function AdminWorkshopForm() {
  const { id } = useParams<{ id: string }>()
  const isEdit = Boolean(id)
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const { data, isPending: loading } = useQuery({
    queryKey: ['admin-workshop', id],
    queryFn: () =>
      apiFetch<{ workshop: Workshop; slots: WorkshopSlot[] }>(`/api/admin/workshops/${id}`),
    enabled: isEdit,
  })

  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [category, setCategory] = useState('')
  const [audience, setAudience] = useState<(typeof AUDIENCE_OPTIONS)[number]>('all')
  const [imageUrl, setImageUrl] = useState('')
  const [durationMinutes, setDurationMinutes] = useState(60)
  const [price, setPrice] = useState('')

  useEffect(() => {
    if (!data?.workshop) return
    const w = data.workshop
    setTitle(w.title)
    setDescription(w.description ?? '')
    setCategory(w.category)
    setAudience(w.audience)
    setImageUrl(w.imageUrl ?? '')
    setDurationMinutes(w.durationMinutes)
    setPrice(w.price ?? '')
  }, [data])

  function invalidateWorkshopQueries() {
    queryClient.invalidateQueries({ queryKey: ['admin-workshop', id] })
    queryClient.invalidateQueries({ queryKey: ['admin-workshops'] })
  }

  const saveDetails = useMutation({
    mutationFn: (body: WorkshopDetailsInput) => {
      const url = isEdit ? `/api/admin/workshops/${id}` : '/api/admin/workshops'
      return apiFetch<{ workshop: Workshop }>(url, {
        method: isEdit ? 'PATCH' : 'POST',
        body: JSON.stringify(body),
      })
    },
    onSuccess: (result) => {
      invalidateWorkshopQueries()
      if (!isEdit) navigate(`/admin/workshops/${result.workshop.id}`)
    },
  })

  const savePrice = useMutation({
    mutationFn: () =>
      apiFetch<{ workshop: Workshop }>(`/api/admin/workshops/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ price: price === '' ? null : price }),
      }),
    onSuccess: invalidateWorkshopQueries,
  })

  const setStatus = useMutation({
    mutationFn: (status: WorkshopStatus) =>
      apiFetch<{ workshop: Workshop }>(`/api/admin/workshops/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      }),
    onSuccess: invalidateWorkshopQueries,
  })

  function handleSubmitDetails(e: FormEvent) {
    e.preventDefault()
    saveDetails.mutate({
      title,
      description: description || null,
      category,
      audience,
      imageUrl: imageUrl || null,
      durationMinutes,
    })
  }

  function handleSetStatus(status: WorkshopStatus) {
    if (data?.workshop.status === 'open' && status !== 'open') {
      if (!confirm('Change status away from "open"? People may be mid-booking.')) return
    }
    setStatus.mutate(status)
  }

  if (isEdit && loading) return <p>Loading...</p>

  const workshop = data?.workshop
  const priceIsSet = workshop ? workshop.price !== null && Number(workshop.price) !== 0 : false

  return (
    <div>
      <h1>{isEdit ? 'Edit Workshop' : 'Create Workshop'}</h1>

      <form onSubmit={handleSubmitDetails}>
        <div>
          <label>
            Title
            <br />
            <input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </label>
        </div>
        <div>
          <label>
            Description
            <br />
            <textarea value={description} onChange={(e) => setDescription(e.target.value)} />
          </label>
        </div>
        <div>
          <label>
            Category
            <br />
            <input value={category} onChange={(e) => setCategory(e.target.value)} required />
          </label>
        </div>
        <div>
          <label>
            Audience
            <br />
            <select value={audience} onChange={(e) => setAudience(e.target.value as typeof audience)}>
              {AUDIENCE_OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div>
          <label>
            Image URL
            <br />
            <input value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} />
          </label>
        </div>
        <div>
          <label>
            Duration (minutes)
            <br />
            <input
              type="number"
              min={1}
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(Number(e.target.value))}
              required
            />
          </label>
        </div>
        {saveDetails.isError && <p role="alert">{saveDetails.error.message}</p>}
        <button type="submit" disabled={saveDetails.isPending}>
          {isEdit ? 'Save Details' : 'Create Workshop'}
        </button>
      </form>

      {isEdit && workshop && (
        <>
          <h2>Pricing &amp; Status</h2>
          <p>
            Current status: <StatusBadge status={workshop.status} />
          </p>
          <label>
            Price (AED)
            <br />
            <input
              type="number"
              min="0"
              step="0.01"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
            />
          </label>
          <button type="button" onClick={() => savePrice.mutate()} disabled={savePrice.isPending}>
            Save Price
          </button>
          {savePrice.isError && <p role="alert">{savePrice.error.message}</p>}

          <div>
            <button
              type="button"
              disabled={setStatus.isPending || workshop.status === 'draft'}
              onClick={() => handleSetStatus('draft')}
            >
              Save as Draft
            </button>{' '}
            <button
              type="button"
              disabled={setStatus.isPending || workshop.status === 'open' || !priceIsSet}
              title={!priceIsSet ? 'Set a price before opening for booking' : undefined}
              onClick={() => handleSetStatus('open')}
            >
              Open for Booking
            </button>{' '}
            <button
              type="button"
              disabled={setStatus.isPending || workshop.status === 'closed'}
              onClick={() => handleSetStatus('closed')}
            >
              Close Booking (Deactivate)
            </button>
          </div>
          {setStatus.isError && <p role="alert">{setStatus.error.message}</p>}

          <WorkshopSlotsManager workshopId={id!} slots={data.slots} />
        </>
      )}
    </div>
  )
}
