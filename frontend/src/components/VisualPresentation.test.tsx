// @vitest-environment jsdom

import { cleanup, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PanelIntro } from './CelestialScene'
import { LandingIntro } from './LandingSections'
import { PageHeader } from './PageHeader'

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.restoreAllMocks() })

describe('Shared visual presentation', () => {
  it('uses the same light card treatment for all nine services', () => {
    render(<MemoryRouter><LandingIntro /></MemoryRouter>)
    const services = screen.getByRole('region', { name: /Guidance for the questions/ })
    const cards = within(services).getAllByRole('link')
    expect(cards).toHaveLength(9)
    for (const card of cards) expect(card.className).toBe('landing-service')
  })

  it('keeps a panel heading accessible and celestial layers out of the accessibility tree', () => {
    const { container } = render(<PanelIntro title="Owner panel" description="Manage your platform." />)
    expect(screen.getByRole('heading', { level: 1, name: 'Owner panel' })).toBeDefined()
    const decoration = container.querySelector('.celestial-scene')!
    expect(decoration.getAttribute('aria-hidden')).toBe('true')
    expect(decoration.querySelector('a, button, input, [tabindex]')).toBeNull()
  })

  it('retains page header actions and a single primary heading', () => {
    render(<PageHeader eyebrow="Your account" title="Settings" intro="Your details." actions={<button>Save</button>} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeDefined()
    expect(screen.getByRole('button', { name: 'Save' })).toBeDefined()
  })

  it('keeps all nine services linked to consultations with reduced motion enabled', () => {
    const observe = vi.fn()
    vi.stubGlobal('matchMedia', vi.fn(() => ({ matches: true })))
    vi.stubGlobal('IntersectionObserver', class { observe = observe; disconnect = vi.fn() })
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ top: 2000 } as DOMRect)
    const { container } = render(<MemoryRouter><LandingIntro /></MemoryRouter>)
    const services = screen.getByRole('region', { name: /Guidance for the questions/ })
    expect(within(services).getAllByRole('link')).toHaveLength(9)
    for (const link of within(services).getAllByRole('link')) expect(link.getAttribute('href')).toBe('#consultations')
    expect(within(services).getByText(/जन्म कुंडली/)).toBeDefined()
    expect(within(services).getByRole('heading', { name: 'Spiritual healing' })).toBeDefined()
    expect(screen.getByRole('link', { name: 'Talk to an astrologer' }).getAttribute('href')).toBe('#consultations')
    expect(container.querySelector('[data-reveal="waiting"]')).toBeNull()
    expect(observe).not.toHaveBeenCalled()
  })
})
