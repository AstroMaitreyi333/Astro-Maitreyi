// @vitest-environment jsdom

import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OwnerBlogs } from './AstrologerBlogs'

vi.mock('./RichBlogEditor', () => ({
  RichBlogEditor: () => <textarea aria-label="Post body" />,
}))

const astrologerId = 'ee6438fd-fc87-4d4c-a3ec-ebac07a814f0'
const post = {
  id: '43f7d52f-98aa-4f2d-bc32-3baa7382080f',
  title: 'A gentle guide',
  body: { type: 'doc' as const, content: [{ type: 'paragraph' }] },
  coverMediaId: null,
  coverUrl: null,
  status: 'published' as const,
  publishedAt: '2026-10-02T07:00:00Z',
  createdAt: '2026-10-02T06:00:00Z',
  updatedAt: '2026-10-02T07:00:00Z',
  readingMinutes: 1,
}

function response(value: unknown, status = 200) {
  return { json: async () => value, ok: status >= 200 && status < 300, status } as Response
}

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('OwnerBlogs', () => {
  it('loads posts only through the owner route', async () => {
    const fetchMock = vi.fn(async () => response({ posts: [post] }))
    vi.stubGlobal('fetch', fetchMock)
    render(<OwnerBlogs astrologerId={astrologerId} onSignedOut={vi.fn()} />)

    expect(await screen.findByRole('heading', { name: post.title })).toBeDefined()
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/owner/astrologers/${astrologerId}/blogs`,
      expect.objectContaining({ credentials: 'include' }),
    )
    expect(screen.queryByText(/likes|comments/u)).toBeNull()
  })

  it('deletes a post only after owner confirmation', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, init?: RequestInit) => (
      init?.method === 'DELETE' ? response({}, 204) : response({ posts: [post] })
    ))
    vi.stubGlobal('fetch', fetchMock)
    const user = userEvent.setup()
    render(<OwnerBlogs astrologerId={astrologerId} onSignedOut={vi.fn()} />)

    await user.click(await screen.findByRole('button', { name: 'Edit' }))
    await user.click(screen.getByRole('button', { name: 'Delete' }))
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'DELETE')).toBe(false)
    await user.click(screen.getByRole('button', { name: 'Delete post' }))

    await waitFor(() => expect(screen.queryByRole('heading', { name: post.title })).toBeNull())
    expect(fetchMock).toHaveBeenCalledWith(
      `/api/owner/astrologers/${astrologerId}/blogs/${post.id}`,
      expect.objectContaining({ method: 'DELETE' }),
    )
  })
})
