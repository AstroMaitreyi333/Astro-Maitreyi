// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { AstrologerProfile, IndirectBooking } from '../api/owner'
import { OwnerIndirectBookings } from './OwnerIndirectBookings'

const astrologer: AstrologerProfile = {
  id: 'ee6438fd-fc87-4d4c-a3ec-ebac07a814f0',
  displayName: 'Anika Rao',
  email: 'anika@example.com',
  expertise: ['Vedic'],
  languages: ['Hindi'],
  experienceYears: 8,
  isActive: true,
  isListed: true,
  mustChangePassword: false,
  profileSavedAt: '2026-10-01T00:00:00Z',
  photoUrl: null,
  createdAt: '2026-10-01T00:00:00Z',
}

const startsAt = '2026-10-09T04:30:00Z'
const booking: IndirectBooking = {
  id: 'e7d753f0-a41e-47b6-9317-cabb3b4af668',
  astrologerId: astrologer.id,
  astrologerName: astrologer.displayName,
  callType: 'normal',
  customerName: 'Walk-in customer',
  startsAt,
  endsAt: '2026-10-09T04:45:00Z',
  createdAt: '2026-10-08T04:00:00Z',
}

function response(body: unknown, status = 200) {
  return {
    json: async () => body,
    ok: status >= 200 && status < 300,
    status,
  } as Response
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('OwnerIndirectBookings', () => {
  it('marks an exact available slot booked and lists the private reference', async () => {
    let saved = false
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const path = String(input)
      if (path === '/api/owner/indirect-bookings' && init?.method === 'POST') {
        saved = true
        return response({ booking }, 201)
      }
      if (path === '/api/owner/indirect-bookings') {
        return response({ bookings: saved ? [booking] : [] })
      }
      if (path === `/api/astrologers/${astrologer.id}/slots?type=normal`) {
        return response({
          durationMin: 15,
          timeZone: 'Asia/Kolkata',
          days: [{
            date: '2026-10-09',
            slots: [{ available: !saved, startsAt, endsAt: booking.endsAt }],
          }],
        })
      }
      throw new Error(`Unexpected request: ${path}`)
    })
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()

    render(<OwnerIndirectBookings astrologers={[astrologer]} onSignedOut={vi.fn()} />)

    expect(await screen.findByText('No upcoming indirect bookings.')).toBeDefined()
    await user.type(screen.getByLabelText('Customer name or reference'), 'Walk-in customer')
    await user.click(screen.getByRole('button', { name: 'Show available times' }))
    await user.click(await screen.findByRole('button', { name: '10:00 am' }))
    await user.click(screen.getByRole('button', { name: 'Mark selected time as booked' }))

    expect(await screen.findByRole('heading', { name: 'Walk-in customer' })).toBeDefined()
    const createCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')
    expect(JSON.parse(String(createCall?.[1]?.body))).toEqual({
      astrologerId: astrologer.id,
      callType: 'normal',
      customerName: 'Walk-in customer',
      startsAt,
    })
    await waitFor(() => {
      expect((screen.getByRole('button', { name: /10:00 am.*Booked/i }) as HTMLButtonElement).disabled).toBe(true)
    })
  })
})
