export class ApiError extends Error {
  status: number
  data: unknown

  constructor(message: string, status: number, data: unknown) {
    super(message)
    this.status = status
    this.data = data
  }
}

export async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  // FormData bodies (file uploads) need the browser to set its own
  // Content-Type with the multipart boundary — forcing JSON here would
  // break them.
  const isFormData = init?.body instanceof FormData
  const res = await fetch(url, {
    ...init,
    headers: isFormData ? init?.headers : { 'Content-Type': 'application/json', ...init?.headers },
  })
  const data = await res.json().catch(() => null)
  if (!res.ok) {
    throw new ApiError(data?.error ?? `Request failed: ${res.status}`, res.status, data)
  }
  return data as T
}
