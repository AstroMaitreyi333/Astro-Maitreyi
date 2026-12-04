import { useEffect, useState } from 'react'
import { OwnerApiError, ownerApi, type OwnerReview } from '../api/owner'
import { withLowercaseDayPeriod } from '../display-time'
import { Card } from './Card'
import { Skeleton } from './Skeleton'

function formatDate(value: string) {
  return withLowercaseDayPeriod(new Intl.DateTimeFormat('en-IN', {
    dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata',
  }).format(new Date(value)))
}

export function OwnerReviews({ onSignedOut }: { onSignedOut: () => void }) {
  const [reviews, setReviews] = useState<OwnerReview[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    let active = true
    void ownerApi.getReviews().then((loaded) => {
      if (active) setReviews(loaded)
    }).catch((failure: unknown) => {
      if (!active) return
      if (failure instanceof OwnerApiError && failure.status === 401) onSignedOut()
      else setError(failure instanceof Error ? failure.message : 'Reviews are unavailable. Please try again.')
    }).finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [onSignedOut])

  if (loading) return <Card aria-busy="true"><Skeleton variant="title" /><Skeleton /><Skeleton /></Card>
  if (error) return <Card><p className="field__error" role="alert">{error}</p></Card>
  if (!reviews.length) return <Card className="home-state"><p>No call reviews yet.</p></Card>

  return <div className="owner-card-grid">{reviews.map((review) => (
    <Card key={review.bookingId}>
      <div className="owner-section__heading"><div><h3>{review.astrologerName}</h3><p className="owner-muted">{review.userName} · {formatDate(review.startsAt)}</p></div><strong aria-label={`${review.rating} out of 5 stars`}>{'★'.repeat(review.rating)}{'☆'.repeat(5 - review.rating)}</strong></div>
      <p>{review.feedback}</p>
    </Card>
  ))}</div>
}
