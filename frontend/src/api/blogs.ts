import type { BlogDocument } from './astrologer'

export type BlogAuthor = {
  displayName: string
  id: string
  photoUrl: string | null
}

export type BlogSummary = {
  author: BlogAuthor
  excerpt: string
  coverUrl: string | null
  id: string
  publishedAt: string
  readingMinutes: number
  title: string
}

export type BlogPost = BlogSummary & {
  body: BlogDocument
}

export class BlogApiError extends Error {
  status: number

  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

async function blogRequest<T>(path: string, init?: RequestInit) {
  const response = await fetch(path, {
    credentials: 'same-origin',
    ...init,
    headers: init?.body
      ? { 'Content-Type': 'application/json', ...init.headers }
      : init?.headers,
  })
  const body = (response.status === 204
    ? {}
    : await response.json().catch(() => ({}))) as { error?: string } & T
  if (!response.ok) {
    throw new BlogApiError(body.error ?? 'Something went wrong. Please try again.', response.status)
  }
  return body
}

export const blogsApi = {
  list: (page: number) => blogRequest<{ nextPage: number | null; posts: BlogSummary[] }>(
    `/api/blogs?page=${page}`,
  ),
  get: async (id: string) => (
    await blogRequest<{ post: BlogPost }>(`/api/blogs/${id}`)
  ).post,
}
