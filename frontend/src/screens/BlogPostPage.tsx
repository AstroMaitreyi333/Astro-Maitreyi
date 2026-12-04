import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { blogsApi, type BlogPost } from '../api/blogs'
import { Avatar, BlogDocument, Card, Skeleton } from '../components'
import { withLowercaseDayPeriod } from '../display-time'

function formatDate(value: string) {
  return withLowercaseDayPeriod(new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium',
    timeZone: 'Asia/Kolkata',
  }).format(new Date(value)))
}

export default function BlogPostPage() {
  const { id = '' } = useParams()
  const [post, setPost] = useState<BlogPost | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    void blogsApi.get(id).then((loaded) => {
      if (active) setPost(loaded)
    }).catch((loadError: unknown) => {
      if (active) setError(loadError instanceof Error ? loadError.message : 'This post is unavailable.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [id])

  if (loading) return <section className="screen user-screen"><Card aria-busy="true"><Skeleton variant="title" /><Skeleton /><Skeleton /></Card></section>
  if (!post) return <section className="screen user-screen"><Card className="home-state"><h1>Post unavailable</h1><p className="field__error" role="alert">{error}</p><Link className="button button--secondary" to="/blogs">Back to Blogs</Link></Card></section>

  return (
    <article className="screen user-screen blog-post">
      <Link className="button button--text blog-post__back" to="/blogs">← Back to Blogs</Link>
      <header>
        <h1>{post.title}</h1>
        <div className="blog-author">
          <Avatar id={post.author.id} name={post.author.displayName} size={40} src={post.author.photoUrl} />
          <div><strong>{post.author.displayName}</strong><time dateTime={post.publishedAt}>{formatDate(post.publishedAt)} · {post.readingMinutes} min read</time></div>
        </div>
      </header>
      <div className="blog-post__body"><BlogDocument document={post.body} /></div>
    </article>
  )
}
