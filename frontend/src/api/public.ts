import type { AstrologerCardProfile } from '../components'

export type PublicSettings = {
  normalDurationMin: 10 | 15 | 30
  normalPricePaise: number
  subscriptionCallsPerPack: number
  subscriptionDurationMin: 10 | 15 | 30
  subscriptionPricePaise: number
  urgentDurationMin: 10 | 15 | 30
  urgentPricePaise: number
}

export type CallType = 'normal' | 'urgent' | 'subscription'

export type BookingShoutout = {
  astrologerName: string
  callType: CallType
}

export type AvailableSlot = {
  available: boolean
  endsAt: string
  startsAt: string
}

export type SlotDay = {
  date: string
  slots: AvailableSlot[]
}

export type SlotResult = {
  days: SlotDay[]
  durationMin: 10 | 15 | 30
  timeZone: 'Asia/Kolkata'
}

export class PublicApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function publicRequest<T>(path: string) {
  const response = await fetch(path)
  const body = (await response.json().catch(() => ({}))) as { error?: string } & T

  if (!response.ok) {
    throw new PublicApiError(
      body.error ?? 'Something went wrong. Please try again.',
      response.status,
    )
  }

  return body
}

export type SiteNotice = { id: 'offer'; hasImage?: boolean; title: string; message: string; revision: string }

export type PanchangField = { label: string; value: string; align: 'left' | 'center' | 'right' }
export type PanchangEntry = { fields: PanchangField[] }

export const publicApi = {
  getPanchang: async (date: string) => (await publicRequest<{ entry: PanchangEntry | null }>('/api/panchang/' + encodeURIComponent(date))).entry,
  getSiteNotices: async () => (await publicRequest<{ notices: SiteNotice[] }>('/api/site-notices')).notices,
  getAstrologers: async () =>
    (await publicRequest<{ astrologers: AstrologerCardProfile[] }>('/api/astrologers'))
      .astrologers,
  getSettings: () => publicRequest<PublicSettings>('/api/settings/public'),
  getBookingShoutouts: async () =>
    (await publicRequest<{ shoutouts: BookingShoutout[] }>('/api/booking-shoutouts'))
      .shoutouts,
  getSlots: (astrologerId: string, callType: CallType) =>
    publicRequest<SlotResult>(
      `/api/astrologers/${encodeURIComponent(astrologerId)}/slots?type=${callType}`,
    ),
}
