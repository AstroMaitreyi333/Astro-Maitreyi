// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { publicApi, type SiteNotice } from '../api/public'
import { SiteNotices } from './SiteNotices'
import { ownerApi } from '../api/owner'
import { OwnerNotices } from './OwnerNotices'

afterEach(() => { cleanup(); sessionStorage.clear(); vi.restoreAllMocks() })

it('opens published messages, remembers minimization and opens an edited revision', async () => {
  const offer: SiteNotice = { id: 'offer', title: 'Weekend offer', message: '', hasImage: true, revision: '2' }
  const load = vi.spyOn(publicApi, 'getSiteNotices').mockResolvedValue([offer])
  const first = render(<SiteNotices />)
  expect(await screen.findByRole('dialog', { name: offer.title })).toBeDefined()
  expect(screen.getByRole('img').getAttribute('src')).toBe('/api/site-notices/offer/image')
  fireEvent.click(screen.getByRole('button', { name: 'Close dialog' }))
  expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Announcement' }))
  first.unmount()
  const second = render(<SiteNotices />)
  fireEvent.click(await screen.findByRole('button', { name: 'Announcement' }))
  expect(screen.getByRole('dialog', { name: offer.title })).toBeDefined()
  fireEvent.keyDown(document, { key: 'Escape' })
  expect(screen.queryByRole('dialog')).toBeNull()
  second.unmount()
  load.mockResolvedValue([{ ...offer, revision: '3' }])
  render(<SiteNotices />)
  expect(await screen.findByRole('dialog', { name: offer.title })).toBeDefined()
})

it('lets the owner publish a text announcement', async () => {
  vi.spyOn(ownerApi, 'notices').mockResolvedValue([])
  const save = vi.spyOn(ownerApi, 'saveNotice').mockImplementation(async id => ({ id, title: 'Weekend offer', message: 'This weekend only.', enabled: true, revision: 'new' }))
  render(<OwnerNotices onSignedOut={vi.fn()} />)
  const editor = within(await screen.findByRole('form', { name: 'Offer or announcement' }))
  fireEvent.change(editor.getByLabelText('Title'), { target: { value: 'Weekend offer' } })
  fireEvent.change(editor.getByLabelText('Message'), { target: { value: 'This weekend only.' } })
  fireEvent.click(editor.getByLabelText('Show to visitors'))
  fireEvent.click(editor.getByRole('button', { name: 'Save popup' }))
  expect(await editor.findByRole('status')).toBeDefined()
  expect(Object.fromEntries(save.mock.calls[0]![1])).toMatchObject({ title: 'Weekend offer', message: 'This weekend only.', enabled: 'true' })
})
