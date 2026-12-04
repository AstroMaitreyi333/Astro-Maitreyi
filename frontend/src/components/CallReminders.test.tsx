// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { userApi } from '../api/user'
import { CallReminderControl, CallReminders } from './CallReminders'

afterEach(() => { cleanup(); localStorage.clear(); vi.restoreAllMocks(); vi.unstubAllGlobals() })

it.each(['desktop', 'iphone'])('waits for opt-in, announces a due call once and stops after opt-out on %s', async (device) => {
  const sent = vi.fn()
  const constructed = vi.fn()
  class BrowserNotification {
    static permission = 'default'
    static async requestPermission() { this.permission = 'granted'; return this.permission }
    constructor(title: string, options: NotificationOptions) { constructed(); sent(title, options) }
  }
  vi.stubGlobal('Notification', BrowserNotification)
  vi.stubGlobal('isSecureContext', true)
  if (device === 'iphone') {
    vi.stubGlobal('navigator', {
      userAgent: 'iPhone', platform: 'iPhone', maxTouchPoints: 5, standalone: true,
      serviceWorker: { getRegistration: vi.fn().mockResolvedValue({ active: {}, showNotification: sent }) },
    })
  }
  const now = Date.now()
  const bookings = vi.spyOn(userApi, 'getBookings').mockResolvedValue({
    upcoming: [{ id: 'call', startsAt: new Date(now + 60000).toISOString(), endsAt: new Date(now + 900000).toISOString(),
      callType: 'normal', callMode: 'in_app', durationMin: 15, endedStatus: 'missed', pricePaise: 0,
      status: 'upcoming', usedCredit: false, phone: null, review: null, astrologer: { id: 'a', displayName: 'Guide' } }],
    past: [], subscriptionCredits: 0,
  })
  render(<><CallReminders account="user" audience="user" /><CallReminderControl account="user" audience="user" /></>)
  expect(bookings).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Enable call notifications' }))
  await waitFor(() => expect(sent).toHaveBeenCalledTimes(1))
  fireEvent.focus(window)
  await waitFor(() => expect(bookings).toHaveBeenCalledTimes(2))
  fireEvent.click(screen.getByRole('button', { name: 'Turn off call notifications' }))
  fireEvent.focus(window)
  expect(bookings).toHaveBeenCalledTimes(2)
  expect(sent).toHaveBeenCalledTimes(1)
  expect(constructed).toHaveBeenCalledTimes(device === 'iphone' ? 0 : 1)
})

it.each([
  { userAgent: 'Mozilla/5.0 (iPhone) Version/18.0 Mobile Safari/604.1', platform: 'iPhone', maxTouchPoints: 5 },
  { userAgent: 'Mozilla/5.0 (iPhone) CriOS/140.0 Mobile Safari/604.1', platform: 'iPhone', maxTouchPoints: 5 },
  { userAgent: 'Mozilla/5.0 (Macintosh) Version/18.0 Mobile Safari/604.1', platform: 'MacIntel', maxTouchPoints: 5 },
])('explains Home Screen installation for $userAgent', (device) => {
  vi.stubGlobal('navigator', device)
  vi.stubGlobal('Notification', undefined)
  vi.stubGlobal('isSecureContext', true)
  render(<CallReminderControl account="user" audience="user" />)
  expect(screen.getByText(/tap Share, then Add to Home Screen/)).toBeDefined()
  expect(screen.getByText(/closed or suspended/)).toBeDefined()
  expect(screen.queryByRole('button')).toBeNull()
})

it('explains HTTPS when testing an iPhone over a local HTTP address', () => {
  vi.stubGlobal('navigator', { userAgent: 'iPhone' })
  vi.stubGlobal('isSecureContext', false)
  render(<CallReminderControl account="user" audience="user" />)
  expect(screen.getByText(/Open the HTTPS website/)).toBeDefined()
  expect(screen.queryByRole('button')).toBeNull()
})

it('explains device support when an installed iPhone app has no Notification API', () => {
  vi.stubGlobal('navigator', { userAgent: 'iPhone', standalone: true })
  vi.stubGlobal('Notification', undefined)
  vi.stubGlobal('isSecureContext', true)
  render(<CallReminderControl account="user" audience="user" />)
  expect(screen.getByText(/Check that your device uses iOS or iPadOS 16.4 or later/)).toBeDefined()
  expect(screen.queryByText(/tap Share/)).toBeNull()
})

it('requests permission only on tap and explains iOS settings when permission is denied', async () => {
  const request = vi.fn().mockResolvedValue('denied')
  vi.stubGlobal('Notification', class { static permission = 'denied'; static requestPermission = request })
  vi.stubGlobal('navigator', { userAgent: 'iPhone', standalone: true })
  vi.stubGlobal('isSecureContext', true)
  render(<CallReminderControl account="astrologer" audience="astrologer" />)
  expect(request).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Enable call notifications' }))
  expect(request).toHaveBeenCalledOnce()
  expect((await screen.findByRole('status')).textContent).toContain('device Settings, then Notifications, then Astromaitreyi')
  expect(localStorage.getItem('call-reminders:astrologer:astrologer')).toBeNull()
})

it('does not report enabled on iOS before the service worker is active', async () => {
  vi.stubGlobal('Notification', class { static permission = 'granted'; static async requestPermission() { return 'granted' } })
  vi.stubGlobal('navigator', {
    userAgent: 'iPhone', standalone: true,
    serviceWorker: { getRegistration: vi.fn().mockResolvedValue(undefined) },
  })
  vi.stubGlobal('isSecureContext', true)
  render(<CallReminderControl account="user" audience="user" />)
  fireEvent.click(screen.getByRole('button', { name: 'Enable call notifications' }))
  expect((await screen.findByRole('status')).textContent).toContain('still getting ready')
  expect(localStorage.getItem('call-reminders:user:user')).toBeNull()
  expect(screen.getByRole('button', { name: 'Enable call notifications' })).toBeDefined()
})
