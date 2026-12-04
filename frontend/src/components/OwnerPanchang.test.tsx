// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import { publicApi } from '../api/public'
import { ownerApi } from '../api/owner'
import { OwnerPanchang } from './OwnerPanchang'
import PanchangPage from '../screens/PanchangPage'

afterEach(() => { cleanup(); vi.restoreAllMocks() })

it('previews and publishes custom multiline text with alignment and safely displays it publicly', async () => {
  const read = vi.spyOn(publicApi, 'getPanchang').mockResolvedValue(null)
  const save = vi.spyOn(ownerApi, 'savePanchang').mockResolvedValue(undefined)
  const editor = render(<OwnerPanchang onSignedOut={vi.fn()} />)
  const input = await screen.findByLabelText('Panchang text')
  expect((input as HTMLTextAreaElement).value).toBe('')
  const text = 'आज का पंचांग\n\nDay after the readings\n<script>alert(1)</script>'
  fireEvent.change(input, { target: { value: text } })
  fireEvent.change(screen.getByLabelText('Text alignment'), { target: { value: 'right' } })
  const preview = screen.getByRole('region', { name: 'Live preview' })
  expect(preview.querySelector('.panchang-readings p')?.textContent).toBe(text)
  expect(preview.querySelector('[data-align]')?.getAttribute('data-align')).toBe('right')
  expect(preview.querySelector('script')).toBeNull()
  expect(save).not.toHaveBeenCalled()
  fireEvent.click(screen.getByRole('button', { name: 'Publish Panchang' }))
  await screen.findByText(/Panchang published/)
  expect(save.mock.calls[0]![1]).toEqual({ fields: [{ label: '', value: text, align: 'right' }] })
  editor.unmount()
  read.mockResolvedValue(save.mock.calls[0]![1])
  render(<PanchangPage />)
  await screen.findByText(/आज का पंचांग/)
  expect(document.querySelector('.panchang-readings p')?.textContent).toBe(text)
  expect(document.querySelector('.panchang-readings script')).toBeNull()
})

it('loads the selected date without publishing and prevents empty entries', async () => {
  const read = vi.spyOn(publicApi, 'getPanchang').mockResolvedValue({ fields: [{ label: '', value: 'Saved text', align: 'center' }] })
  const save = vi.spyOn(ownerApi, 'savePanchang').mockResolvedValue(undefined)
  render(<OwnerPanchang onSignedOut={vi.fn()} />)
  const input = await screen.findByLabelText('Panchang text')
  expect((input as HTMLTextAreaElement).value).toBe('Saved text')
  expect((screen.getByLabelText('Text alignment') as HTMLSelectElement).value).toBe('center')
  fireEvent.change(input, { target: { value: '   ' } })
  expect((screen.getByRole('button', { name: 'Publish Panchang' }) as HTMLButtonElement).disabled).toBe(true)
  expect(within(screen.getByRole('region', { name: 'Live preview' })).getByText('Write your Panchang to see a preview.')).toBeDefined()
  read.mockResolvedValue(null)
  fireEvent.change(screen.getByLabelText('Publication date'), { target: { value: '2027-01-04' } })
  expect((await screen.findByLabelText('Panchang text') as HTMLTextAreaElement).value).toBe('')
  expect(read).toHaveBeenLastCalledWith('2027-01-04')
  expect(save).not.toHaveBeenCalled()
})

it('keeps previously published field-based entries readable', async () => {
  vi.spyOn(publicApi, 'getPanchang').mockResolvedValue({ fields: [
    { label: 'Day', value: 'Tuesday', align: 'right' },
    { label: 'Date', value: '2028-02-29', align: 'left' },
  ] })
  render(<PanchangPage />)
  expect((await screen.findByText('Day')).parentElement?.dataset.align).toBe('right')
  expect(screen.getAllByRole('term').map(node => node.textContent)).toEqual(['Day', 'Date'])
})
