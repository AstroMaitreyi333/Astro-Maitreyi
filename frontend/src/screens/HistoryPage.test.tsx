// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import HistoryPage from './HistoryPage'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

describe('HistoryPage', () => {
  it('redirects a signed-out visitor without showing History', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      json: async () => ({ error: 'Continue with Google to proceed.' }),
      ok: false,
      status: 401,
    } as Response)))

    render(
      <MemoryRouter initialEntries={['/history']}>
        <Routes>
          <Route path="/" element={<p>Home page</p>} />
          <Route path="/history" element={<HistoryPage />} />
        </Routes>
      </MemoryRouter>,
    )

    expect(await screen.findByText('Home page')).toBeDefined()
    expect(screen.queryByRole('heading', { name: 'History' })).toBeNull()
  })

  it('loads only the current user booking sections', async () => {
    const fetchMock = vi.fn(async () => ({
      json: async () => ({ upcoming: [], past: [], subscriptionCredits: 3 }),
      ok: true,
      status: 200,
    } as Response))
    vi.stubGlobal('fetch', fetchMock)

    render(<MemoryRouter><HistoryPage /></MemoryRouter>)

    expect(await screen.findByText('No upcoming calls.')).toBeDefined()
    expect(screen.getByText('No past calls yet.')).toBeDefined()
    expect(screen.getByText('Subscription: 3 calls left')).toBeDefined()
    expect(fetchMock).toHaveBeenCalledWith('/api/me/bookings', expect.objectContaining({
      credentials: 'same-origin',
    }))
  })
})
