// @vitest-environment jsdom

import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import BlogsPage from './BlogsPage'
import BlogPostPage from './BlogPostPage'

const summary = {
  id: '43f7d52f-98aa-4f2d-bc32-3baa7382080f',
  title: 'A gentle guide',
  excerpt: 'A calm excerpt for the list.',
  publishedAt: '2026-10-02T07:00:00Z',
  author: { id: 'ee6438fd-fc87-4d4c-a3ec-ebac07a814f0', displayName: 'Anika Rao', photoUrl: null },
  coverUrl: null,
  readingMinutes: 1,
}

afterEach(() => { cleanup(); vi.unstubAllGlobals() })

describe('Blogs', () => {
  it('loads twenty-post pages through the Load more action without reaction counts', async () => {
    vi.stubGlobal('fetch', vi.fn(async (input: RequestInfo | URL) => ({
      json: async () => String(input).endsWith('page=1')
        ? { posts: [summary], nextPage: 2 }
        : { posts: [{ ...summary, id: '8b834d55-89c3-47d2-ab28-b8373842fd40', title: 'Second post' }], nextPage: null },
      ok: true,
      status: 200,
    } as Response)))
    render(<MemoryRouter><BlogsPage /></MemoryRouter>)

    expect(await screen.findByRole('heading', { name: summary.title })).toBeDefined()
    const postLink = screen.getByRole('link', { name: /A gentle guide/ })
    expect(postLink.getAttribute('href')).toBe(`/blogs/${summary.id}`)
    expect(postLink.querySelector('.blog-card__art')?.getAttribute('aria-hidden')).toBe('true')
    expect(screen.queryByText(/likes|comments/u)).toBeNull()
    await userEvent.click(screen.getByRole('button', { name: 'Load more' }))
    expect(await screen.findByRole('heading', { name: 'Second post' })).toBeDefined()
  })

  it('renders rich blog text safely and shows no like or comment controls', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => ({
      json: async () => ({ post: {
        ...summary,
        body: { type: 'doc', content: [
          { type: 'paragraph', content: [{ type: 'text', text: '<script>alert(1)</script>' }] },
          { type: 'paragraph', content: [{ type: 'text', text: 'A second paragraph.' }] },
        ] },
      } }),
      ok: true,
      status: 200,
    } as Response)))
    render(<MemoryRouter initialEntries={[`/blogs/${summary.id}`]}><Routes><Route path="/blogs/:id" element={<BlogPostPage />} /></Routes></MemoryRouter>)

    expect(await screen.findByText('<script>alert(1)</script>')).toBeDefined()
    expect(document.querySelector('.blog-post script')).toBeNull()
    expect(screen.queryByRole('button', { name: /like/i })).toBeNull()
    expect(screen.queryByLabelText(/comment/i)).toBeNull()
  })
})
