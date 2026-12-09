import type { AstrologerBooking, BookingSections } from './booking-history'

export type DayRange = { startTime: string; endTime: string }
export type CallType = 'normal' | 'urgent' | 'subscription'
export type AvailabilityByCallType = Record<CallType, DayRange[]>
export type AvailabilityInput = { date: string; hours: AvailabilityByCallType }

export type SavedAvailability = AvailabilityInput & {
  displacedBookingCount: number
}

export type BlogDocument = { type: 'doc'; content?: BlogNode[] }

export type BlogNode = {
  attrs?: Record<string, unknown>
  content?: BlogNode[]
  marks?: Array<{ attrs?: Record<string, unknown>; type: string }>
  text?: string
  type: string
}

export type MediaAsset = {
  bytes: number
  createdAt: string
  height: number
  id: string
  kind: 'profile_photo' | 'blog_image'
  url: string
  width: number
}

export type AstrologerBlogPost = {
  body: BlogDocument
  coverMediaId: string | null
  coverUrl: string | null
  createdAt: string
  id: string
  readingMinutes: number
  publishedAt: string | null
  status: 'draft' | 'published'
  title: string
  updatedAt: string
}

export class AstrologerApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function astrologerRequest<T>(path: string, options: RequestInit = {}) {
  const response = await fetch(path, {
    credentials: 'include',
    ...options,
    headers: options.body && !(options.body instanceof FormData)
      ? { 'Content-Type': 'application/json', ...options.headers }
      : options.headers,
  })

  if (response.status === 204) return undefined as T

  const body = (await response.json().catch(() => ({}))) as { error?: string } & T

  if (!response.ok) {
    throw new AstrologerApiError(
      body.error ?? 'Something went wrong. Please try again.',
      response.status,
    )
  }

  return body
}

export type CallPreferences = { acceptsNormal: boolean; acceptsUrgent: boolean; acceptsSubscription: boolean }
export const preferenceFields = {
  normal: 'acceptsNormal', urgent: 'acceptsUrgent', subscription: 'acceptsSubscription',
} as const

export const astrologerApi = {
  getCallTypes: () => astrologerRequest<CallPreferences>('/api/astrologer/call-types'),
  saveCallTypes: (preferences: CallPreferences) => astrologerRequest<void>('/api/astrologer/call-types', {
    method: 'PUT', body: JSON.stringify(preferences),
  }),
  session: () =>
    astrologerRequest<{ authenticated: true; astrologer: { displayName: string; id: string }; mustChangePassword: boolean }>(
      '/api/astrologer/session',
    ),
  login: (email: string, password: string) =>
    astrologerRequest<{ mustChangePassword: boolean }>('/api/auth/astrologer/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  logout: () =>
    astrologerRequest<void>('/api/astrologer/logout', { method: 'POST' }),
  replaceTemporaryPassword: (newPassword: string) =>
    astrologerRequest<{ ok: true }>('/api/astrologer/password', {
      method: 'PUT',
      body: JSON.stringify({ newPassword }),
    }),
  getAvailability: async (date: string) =>
    (
      await astrologerRequest<{ availability: AvailabilityInput }>(
        '/api/astrologer/availability?date=' + encodeURIComponent(date),
      )
    ).availability,
  saveAvailability: async (availability: AvailabilityInput) =>
    (
      await astrologerRequest<{ availability: SavedAvailability }>(
        '/api/astrologer/availability',
        { method: 'PUT', body: JSON.stringify(availability) },
      )
    ).availability,
  getBookings: () => astrologerRequest<BookingSections<AstrologerBooking>>(
    '/api/astrologer/bookings',
  ),
  getBooking: async (bookingId: string) => (
    await astrologerRequest<{ booking: AstrologerBooking }>(
      `/api/astrologer/bookings/${bookingId}`,
    )
  ).booking,
}
