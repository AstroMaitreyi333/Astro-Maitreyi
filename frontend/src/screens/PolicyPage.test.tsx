// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import PolicyPage from './PolicyPage'

const settings = {
  normalPricePaise: 0,
  urgentPricePaise: 30_000,
  subscriptionPricePaise: 99_900,
  subscriptionCallsPerPack: 4,
  normalDurationMin: 15,
  urgentDurationMin: 15,
  subscriptionDurationMin: 15,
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

describe('PolicyPage', () => {
  it.each([
    ['about', 'About us'],
    ['contact', 'Contact us'],
    ['privacy', 'Privacy policy'],
    ['refunds', 'Cancellation and refunds'],
    ['shipping', 'Shipping policy'],
    ['terms', 'Terms and conditions'],
  ] as const)('shows real copy and the appropriate date visibility on the %s page', (kind, title) => {
    render(<MemoryRouter><PolicyPage kind={kind} /></MemoryRouter>)

    expect(screen.getByRole('heading', { name: title })).toBeDefined()
    if (kind === 'about' || kind === 'contact' || kind === 'privacy' || kind === 'terms') {
      expect(screen.queryByText(/Last updated:/)).toBeNull()
    } else {
      expect(screen.getByText('Last updated: 2026-12-01')).toBeDefined()
    }
    expect(document.body.textContent).not.toMatch(/\[owner:|GSTIN|Shashank Pokhariyal/i)
    for (const link of screen.getAllByRole('link', { name: 'support@astromaitreyi.com' })) {
      expect(link.getAttribute('href')).toBe('mailto:support@astromaitreyi.com')
    }
  })

  it('explains digital delivery for every call type', () => {
    render(<MemoryRouter><PolicyPage kind="shipping" /></MemoryRouter>)

    expect(screen.getByText(/Nothing is shipped and there are no delivery charges/)).toBeDefined()
    expect(screen.getByText(/Normal consultation is delivered as an audio call inside the app/)).toBeDefined()
    expect(screen.getByText(/Urgent or Subscription consultation is delivered by phone/)).toBeDefined()
  })

  it('includes the terms disclaimer, account rules and consumer grievance timing', () => {
    render(<MemoryRouter><PolicyPage kind="terms" /></MemoryRouter>)

    expect(screen.getByText(/must be at least 18 years old/)).toBeDefined()
    expect(screen.getByText(/not a substitute for medical, legal, financial or psychological advice/)).toBeDefined()
    expect(screen.getByText(/independent consultants and are not employees/)).toBeDefined()
    expect(screen.getByText(/Payments are processed by Razorpay/)).toBeDefined()
    expect(screen.getByText(/acknowledge a consumer complaint within 48 hours/)).toBeDefined()
    expect(screen.getByText(/resolve it within one month/)).toBeDefined()
  })

  it('describes privacy law, processors, phone use and deletion requests', () => {
    render(<MemoryRouter><PolicyPage kind="privacy" /></MemoryRouter>)

    expect(screen.getByText(/Digital Personal Data Protection Act, 2023/)).toBeDefined()
    expect(screen.getByText(/treat birth details as sensitive/)).toBeDefined()
    expect(screen.getByText(/phone number is not used for marketing/)).toBeDefined()
    expect(screen.getByText(/Google Identity Services/)).toBeDefined()
    expect(screen.getByText(/Cloudflare R2/)).toBeDefined()
    expect(screen.getByText(/request access, correction or deletion/)).toBeDefined()
  })

  it('states the implemented payment, conflict-refund and missed-call rules', () => {
    render(<MemoryRouter><PolicyPage kind="refunds" /></MemoryRouter>)

    expect(screen.getByText(/Normal calls are free, so there is no payment to refund/)).toBeDefined()
    expect(screen.getByText(/automatically asks Razorpay to refund/)).toBeDefined()
    expect(screen.getByText(/does not issue an automatic refund or automatically restore a Subscription credit/)).toBeDefined()
    expect(screen.getByText(/usually appears within 5–7 working days/)).toBeDefined()
  })

  it('loads every displayed price and duration from public Settings', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => response(settings)))
    render(<MemoryRouter><PolicyPage kind="pricing" /></MemoryRouter>)

    expect(await screen.findByText('Free')).toBeDefined()
    expect(screen.getByRole('link', { name: 'support@astromaitreyi.com' }).getAttribute('href')).toBe('mailto:support@astromaitreyi.com')
    expect(document.body.textContent).not.toMatch(/GSTIN|\[owner:/i)
    expect(screen.getByText('₹300 per call')).toBeDefined()
    expect(screen.getByText('₹999 for 4 calls')).toBeDefined()
    expect(screen.getByText('15 minutes · Via the app')).toBeDefined()
    expect(screen.getAllByText(/Via a phone call/)).toHaveLength(2)
    expect(screen.getAllByText(/15 minutes/)).toHaveLength(3)
    expect(screen.getByText(/inclusive of applicable taxes, if any/)).toBeDefined()
    expect(screen.getByText('Last updated: 2026-12-01')).toBeDefined()
  })

  it('keeps the public Pricing page usable when Settings cannot load', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => response({ error: 'Unavailable' }, 503)))
    render(<MemoryRouter><PolicyPage kind="pricing" /></MemoryRouter>)

    expect(await screen.findByText('Pricing is unavailable. Please try again.')).toBeDefined()
    expect(screen.getByRole('button', { name: 'Try again' })).toBeDefined()
    expect(screen.getByRole('link', { name: 'Back to Home' })).toBeDefined()
  })
})
