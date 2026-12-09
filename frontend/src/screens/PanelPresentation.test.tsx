// @vitest-environment jsdom

import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ownerApi } from '../api/owner'
import { astrologerApi } from '../api/astrologer'
import { publicApi } from '../api/public'
import OwnerPage from './OwnerPage'
import AstrologerPage from './AstrologerPage'

afterEach(() => { cleanup(); vi.restoreAllMocks() })

describe('Restyled staff workspaces', () => {
  it('keeps the owner sections and settings destination unchanged', async () => {
    vi.spyOn(ownerApi, 'session').mockResolvedValue({ authenticated: true })
    vi.spyOn(ownerApi, 'listAstrologers').mockResolvedValue([])
    vi.spyOn(ownerApi, 'getSettings').mockResolvedValue({
      normalPricePaise: 0, urgentPricePaise: 30000, subscriptionPricePaise: 99900,
      normalDurationMin: 15, urgentDurationMin: 15, subscriptionDurationMin: 15,
      subscriptionCallsPerPack: 4,
    })
    render(<MemoryRouter><OwnerPage /></MemoryRouter>)
    expect(await screen.findByRole('heading', { level: 1, name: 'Owner panel' })).toBeDefined()
    const navigation = screen.getByRole('navigation', { name: 'Owner sections' })
    expect(within(navigation).getAllByRole('button').map((button) => button.textContent)).toEqual([
      'Astrologers', 'Bookings', 'Pricing & call settings', 'Panchang', 'Blogs', 'Reviews',
    ])
    await userEvent.click(within(navigation).getByRole('button', { name: 'Pricing & call settings' }))
    expect(screen.getByRole('region', { name: 'Pricing & call settings' })).toBeDefined()
    expect(within(navigation).getByRole('button', { name: 'Pricing & call settings' }).getAttribute('aria-pressed')).toBe('true')
    expect(screen.queryByRole('navigation', { name: 'Main navigation' })).toBeNull()
  })

  it('shows Panchang and reviews only when their own owner tab is selected', async () => {
    vi.spyOn(ownerApi, 'session').mockResolvedValue({ authenticated: true })
    vi.spyOn(ownerApi, 'listAstrologers').mockResolvedValue([])
    vi.spyOn(ownerApi, 'getSettings').mockResolvedValue({
      normalPricePaise: 0, urgentPricePaise: 30000, subscriptionPricePaise: 99900,
      normalDurationMin: 15, urgentDurationMin: 15, subscriptionDurationMin: 15,
      subscriptionCallsPerPack: 4,
    })
    vi.spyOn(publicApi, 'getPanchang').mockResolvedValue(null)
    const getReviews = vi.spyOn(ownerApi, 'getReviews').mockResolvedValue([])
    const user = userEvent.setup()
    render(<MemoryRouter><OwnerPage /></MemoryRouter>)
    await screen.findByRole('heading', { level: 1, name: 'Owner panel' })
    const navigation = within(screen.getByRole('navigation', { name: 'Owner sections' }))

    await user.click(navigation.getByRole('button', { name: 'Panchang' }))
    expect(await screen.findByRole('button', { name: 'Publish Panchang' })).toBeDefined()
    expect(screen.queryByRole('heading', { name: 'Call reviews' })).toBeNull()
    expect(getReviews).not.toHaveBeenCalled()

    await user.click(navigation.getByRole('button', { name: 'Reviews' }))
    expect(screen.getByRole('heading', { name: 'Call reviews' })).toBeDefined()
    expect(screen.queryByRole('heading', { name: 'Panchang' })).toBeNull()
    expect(screen.queryByLabelText('Publication date')).toBeNull()
    expect(getReviews).toHaveBeenCalledOnce()

    await user.click(navigation.getByRole('button', { name: 'Panchang' }))
    expect(await screen.findByRole('button', { name: 'Publish Panchang' })).toBeDefined()
    expect(screen.queryByRole('heading', { name: 'Call reviews' })).toBeNull()
    expect(getReviews).toHaveBeenCalledOnce()
  })

  it('keeps astrologer navigation restricted to availability and bookings', async () => {
    vi.spyOn(astrologerApi, 'session').mockResolvedValue({
      authenticated: true, astrologer: { id: 'guide', displayName: 'Guide' }, mustChangePassword: false,
    })
    vi.spyOn(astrologerApi, 'getAvailability').mockResolvedValue({ date: '2026-12-03', hours: {
      normal: [], urgent: [], subscription: [],
    } })
    const getBookings = vi.spyOn(astrologerApi, 'getBookings').mockResolvedValue({ upcoming: [], past: [] })
    render(<MemoryRouter><AstrologerPage /></MemoryRouter>)
    expect(await screen.findByRole('heading', { level: 1, name: 'Astrologer panel' })).toBeDefined()
    const navigation = screen.getByRole('navigation', { name: 'Astrologer sections' })
    expect(within(navigation).getAllByRole('button').map((button) => button.textContent)).toEqual(['Availability', 'Bookings'])
    await userEvent.click(within(navigation).getByRole('button', { name: 'Bookings' }))
    expect(screen.getByRole('region', { name: 'Bookings' })).toBeDefined()
    expect(getBookings).toHaveBeenCalledOnce()
    expect(screen.queryByRole('button', { name: 'Profile' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Blogs' })).toBeNull()
  })
})
