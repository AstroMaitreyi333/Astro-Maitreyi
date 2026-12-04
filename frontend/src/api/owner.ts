import type { PanchangEntry, SiteNotice } from './public'

export type OwnerNotice = SiteNotice & { enabled: boolean }

export type AstrologerProfile = Partial<import('./astrologer').CallPreferences> & {
  description?: string
  createdAt: string
  displayName: string
  email: string
  expertise: string[]
  experienceYears: number
  id: string
  isActive: boolean
  isListed: boolean
  languages: string[]
  mustChangePassword: boolean
  profileSavedAt: string | null
  photoUrl: string | null
}

export type OwnerSettings = {
  normalDurationMin: 10 | 15 | 30
  normalPricePaise: number
  subscriptionCallsPerPack: number
  subscriptionDurationMin: 10 | 15 | 30
  subscriptionPricePaise: number
  urgentDurationMin: 10 | 15 | 30
  urgentPricePaise: number
}

export type OwnerReview = {
  astrologerName: string
  bookingId: string
  callType: 'normal' | 'urgent' | 'subscription'
  feedback: string
  createdAt: string
  rating: number
  startsAt: string
  updatedAt: string
  userName: string
}

export type IndirectBooking = {
  astrologerId: string
  astrologerName: string
  callType: 'normal' | 'urgent' | 'subscription'
  createdAt: string
  customerName: string
  endsAt: string
  id: string
  startsAt: string
}

export class OwnerApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function ownerRequest<T>(path: string, options: RequestInit = {}) {
  const response = await fetch(path, {
    credentials: 'include',
    ...options,
    headers: options.body && !(options.body instanceof FormData)
      ? { 'Content-Type': 'application/json', ...options.headers }
      : options.headers,
  })

  if (response.status === 204) return undefined as T

  const body = (await response.json().catch(() => ({}))) as {
    error?: string
  } & T

  if (!response.ok) {
    throw new OwnerApiError(
      body.error ?? 'Something went wrong. Please try again.',
      response.status,
    )
  }

  return body
}

export type ScheduleEntry = Pick<IndirectBooking, 'id' | 'astrologerId' | 'callType' | 'startsAt'> & { status: string; formerAstrologerName?: string }
export type AstrologerApplication = {
  id: string
  name: string
  email: string
  phone: string | null
  experienceYears: number | null
  languages: string | null
  specialities: string | null
  hasPhoto: boolean
  introduction: string
}

export const ownerApi = {
  notices: async () => (await ownerRequest<{ notices: OwnerNotice[] }>('/api/owner/site-notices')).notices,
  saveNotice: async (id: SiteNotice['id'], input: FormData) =>
    (await ownerRequest<{ notice: OwnerNotice }>('/api/owner/site-notices/' + id, { method: 'PUT', body: input })).notice,
  savePanchang: (date: string, entry: PanchangEntry) =>
    ownerRequest<void>('/api/owner/panchang/' + encodeURIComponent(date), { method: 'PUT', body: JSON.stringify(entry) }),
  deleteAstrologer: (id: string) => ownerRequest<void>('/api/owner/astrologers/' + encodeURIComponent(id), { method: 'DELETE' }),
  deleteApplication: (id: string) => ownerRequest<void>('/api/owner/applications/' + encodeURIComponent(id), { method: 'DELETE' }),
  applications: async () => (await ownerRequest<{ applications: AstrologerApplication[] }>('/api/owner/applications')).applications,
  schedule: async (date: string) => (await ownerRequest<{ bookings: ScheduleEntry[] }>('/api/owner/schedule?date=' + encodeURIComponent(date))).bookings,
  session: () => ownerRequest<{ authenticated: true }>('/api/owner/session'),
  login: (email: string, password: string) =>
    ownerRequest<{ ok: true }>('/api/auth/owner/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  logout: () => ownerRequest<void>('/api/owner/logout', { method: 'POST' }),
  listAstrologers: async () =>
    (await ownerRequest<{ astrologers: AstrologerProfile[] }>('/api/owner/astrologers'))
      .astrologers,
  getAstrologer: async (id: string) =>
    (await ownerRequest<{ astrologer: AstrologerProfile }>(`/api/owner/astrologers/${id}`))
      .astrologer,
  createAstrologer: async (input: {
    displayName: string
    email: string
    temporaryPassword: string
  }) =>
    (
      await ownerRequest<{ astrologer: AstrologerProfile }>('/api/owner/astrologers', {
        method: 'POST',
        body: JSON.stringify(input),
      })
    ).astrologer,
  updateAstrologer: async (id: string, input: {
    description?: string
    displayName: string
    email: string
    expertise: string[]
    experienceYears: number
    languages: string[]
  }) =>
    (
      await ownerRequest<{ astrologer: AstrologerProfile }>(`/api/owner/astrologers/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(input),
      })
    ).astrologer,
  setListed: async (id: string, isListed: boolean) =>
    (
      await ownerRequest<{ astrologer: AstrologerProfile }>(
        `/api/owner/astrologers/${id}/listing`,
        { method: 'PATCH', body: JSON.stringify({ isListed }) },
      )
    ).astrologer,
  setActive: async (id: string, isActive: boolean) =>
    (
      await ownerRequest<{ astrologer: AstrologerProfile }>(
        `/api/owner/astrologers/${id}/active`,
        { method: 'PATCH', body: JSON.stringify({ isActive }) },
      )
    ).astrologer,
  resetPassword: (id: string, temporaryPassword: string) =>
    ownerRequest<{ ok: true }>(`/api/owner/astrologers/${id}/reset-password`, {
      method: 'POST',
      body: JSON.stringify({ temporaryPassword }),
    }),
  removePhoto: (id: string) => ownerRequest<void>(`/api/owner/astrologers/${id}/photo`, {
    method: 'DELETE',
  }),
  uploadProfilePhoto: async (id: string, file: File) => {
    const body = new FormData()
    body.append('image', file)
    return (await ownerRequest<{ asset: MediaAsset }>(`/api/owner/astrologers/${id}/photo`, {
      method: 'POST', body,
    })).asset
  },
  getSettings: async () =>
    (await ownerRequest<{ settings: OwnerSettings }>('/api/owner/settings')).settings,
  updateSettings: async (settings: OwnerSettings) =>
    (
      await ownerRequest<{ settings: OwnerSettings }>('/api/owner/settings', {
        method: 'PUT',
        body: JSON.stringify(settings),
      })
    ).settings,
  getBlogs: async (astrologerId: string) => (
    await ownerRequest<{ posts: AstrologerBlogPost[] }>(`/api/owner/astrologers/${astrologerId}/blogs`)
  ).posts,
  saveBlog: async (astrologerId: string, id: string | null, input: {
    body: BlogDocument
    coverMediaId: string | null
    status: 'draft' | 'published'
    title: string
  }) => (await ownerRequest<{ post: AstrologerBlogPost }>(
    id ? `/api/owner/astrologers/${astrologerId}/blogs/${id}` : `/api/owner/astrologers/${astrologerId}/blogs`,
    { method: id ? 'PUT' : 'POST', body: JSON.stringify(input) },
  )).post,
  deleteBlog: (astrologerId: string, id: string) => ownerRequest<void>(
    `/api/owner/astrologers/${astrologerId}/blogs/${id}`,
    { method: 'DELETE' },
  ),
  uploadBlogImage: async (astrologerId: string, file: File) => {
    const body = new FormData()
    body.append('image', file)
    return (await ownerRequest<{ asset: MediaAsset }>(
      `/api/owner/astrologers/${astrologerId}/blog-images`,
      { method: 'POST', body },
    )).asset
  },
  getReviews: async () => (
    await ownerRequest<{ reviews: OwnerReview[] }>('/api/owner/reviews')
  ).reviews,
  getIndirectBookings: async () => (
    await ownerRequest<{ bookings: IndirectBooking[] }>('/api/owner/indirect-bookings')
  ).bookings,
  createIndirectBooking: async (input: {
    astrologerId: string
    callType: 'normal' | 'urgent' | 'subscription'
    customerName: string
    startsAt: string
  }) => (
    await ownerRequest<{ booking: IndirectBooking }>('/api/owner/indirect-bookings', {
      method: 'POST',
      body: JSON.stringify(input),
    })
  ).booking,
  deleteIndirectBooking: (id: string) => ownerRequest<void>(
    `/api/owner/indirect-bookings/${id}`,
    { method: 'DELETE' },
  ),
}

export function paiseToRupees(paise: number) {
  const value = (paise / 100).toFixed(2)
  return value.endsWith('.00') ? value.slice(0, -3) : value
}

export function rupeesToPaise(rupees: string) {
  const normalized = rupees.trim()
  if (!/^\d+(?:\.\d{1,2})?$/.test(normalized)) return null

  const [whole, fraction = ''] = normalized.split('.')
  const paise = Number(whole) * 100 + Number(fraction.padEnd(2, '0'))

  return Number.isSafeInteger(paise) && paise <= 2_147_483_647 ? paise : null
}
import type { AstrologerBlogPost, BlogDocument, MediaAsset } from './astrologer'
