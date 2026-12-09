// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AvailabilityEditor } from './AvailabilityEditor'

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

describe('AvailabilityEditor', () => {
  it('validates split hours and saves just the selected date', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const date = String(input).split('date=')[1]
      return response({ availability: init?.method === 'PUT'
        ? { ...JSON.parse(String(init.body)), displacedBookingCount: 0 }
        : { date, hours: {
          normal: [{ startTime: '09:00', endTime: '12:00' }],
          urgent: [],
          subscription: [],
        } } })
    })
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    render(<AvailabilityEditor onSignedOut={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Availability date'), { target: { value: '2028-02-29' } })
    await user.click(await screen.findByRole('button', { name: 'Add hours' }))
    await user.click(screen.getByRole('button', { name: 'Save availability' }))
    expect(screen.getByRole('status').textContent).toContain('non-overlapping')
    fireEvent.change(screen.getAllByLabelText('Start')[1]!, { target: { value: '13:00' } })
    await user.click(screen.getByRole('button', { name: 'Save availability' }))
    expect(await screen.findByText('Availability saved.')).toBeDefined()
    const put = fetchMock.mock.calls.find(([, init]) => init?.method === 'PUT')
    expect(JSON.parse(String(put?.[1]?.body))).toEqual({ date: '2028-02-29', hours: {
      normal: [
        { startTime: '09:00', endTime: '12:00' }, { startTime: '13:00', endTime: '17:00' },
      ],
      urgent: [],
      subscription: [],
    } })
  })
})
