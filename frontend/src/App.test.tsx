// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import App from './App'

function response(body: unknown, status = 200) {
  return { json: async () => body, ok: status >= 200 && status < 300, status } as Response
}

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe('App connectivity', () => {
  it('shows the offline message and restores the current route when connectivity returns', async () => {
    const online = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false)
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === '/api/astrologers') return response({ astrologers: [] })
      if (String(input) === '/api/settings/public') {
        return response({
          normalPricePaise: 0,
          urgentPricePaise: 30_000,
          subscriptionPricePaise: 99_900,
          subscriptionCallsPerPack: 4,
          normalDurationMin: 15,
          urgentDurationMin: 15,
          subscriptionDurationMin: 15,
        })
      }
      if (String(input) === '/api/me') return response({ error: 'Sign in required.' }, 401)
      throw new Error(`Unexpected request: ${String(input)}`)
    }))

    render(<MemoryRouter><App /></MemoryRouter>)
    expect(screen.getByText("You're offline. Please check your internet connection.")).toBeDefined()
    expect(screen.getByRole('img', { name: 'Astromaitreyi' })).toHaveProperty('src', 'http://localhost:3000/app-icon-header.png')

    online.mockReturnValue(true)
    fireEvent(window, new Event('online'))
    expect(await screen.findByText('No astrologers are available right now. Please check again later.')).toBeDefined()
    expect(screen.queryByRole('link', { name: /History/ })).toBeNull()
    expect(screen.queryByRole('link', { name: /Profile/ })).toBeNull()
    const mobileNav = screen.getByRole('navigation', { name: 'Main navigation' })
    expect(mobileNav.querySelectorAll('a')).toHaveLength(2)
    expect(mobileNav.textContent).toContain('Book a call')
    expect(mobileNav.textContent).toContain('Sign in')
    expect(screen.getByRole('navigation', { name: 'Explore' }).textContent).toContain('Blog')
    const brand = screen.getByRole('link', { name: /Astromaitreyi/ })
    expect(brand).toBeDefined()
    expect(brand.querySelector('img')).toHaveProperty('src', 'http://localhost:3000/app-icon-header.png')
  })

  it('keeps the Join header free of menus while offering Google sign-in', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => response({ error: 'Sign in required.' }, 401)))
    const { container } = render(<MemoryRouter initialEntries={['/join/']}><App /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'Continue with Google' })).toBeDefined()
    expect(container.querySelector('.public-header .app-brand')?.getAttribute('href')).toBe('/')
    expect(screen.queryByRole('navigation')).toBeNull()
  })

  it('shows a receipt when an applicant returns to Join', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) =>
      String(input).endsWith('/astrologer-application')
        ? response({ application: { introduction: 'My practice' } })
        : response({ user: { id: 'user-1' } })))
    render(<MemoryRouter initialEntries={['/join']}><App /></MemoryRouter>)
    expect(await screen.findByRole('heading', { name: 'Application received' })).toBeDefined()
    expect(screen.queryByRole('textbox')).toBeNull()
  })

  it('shows History navigation only for a signed-in user', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input) === '/api/astrologers') return response({ astrologers: [] })
      if (String(input) === '/api/settings/public') return response({
        normalPricePaise: 0,
        urgentPricePaise: 30_000,
        subscriptionPricePaise: 99_900,
        subscriptionCallsPerPack: 4,
        normalDurationMin: 15,
        urgentDurationMin: 15,
        subscriptionDurationMin: 15,
      })
      if (String(input) === '/api/me') return response({ user: { id: 'user-1' } })
      throw new Error(`Unexpected request: ${String(input)}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    render(<MemoryRouter><App /></MemoryRouter>)

    expect(await screen.findByRole('link', { name: /History/ })).toBeDefined()
    expect(screen.getByRole('link', { name: /Profile/ })).toBeDefined()
    const mobileNav = screen.getByRole('navigation', { name: 'Main navigation' })
    expect(mobileNav.querySelectorAll('a')).toHaveLength(3)
    expect(mobileNav.textContent).not.toContain('Blog')
  })
})
