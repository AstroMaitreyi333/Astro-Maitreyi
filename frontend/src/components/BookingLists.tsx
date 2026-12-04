import { useId, useMemo, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import type {
  AstrologerBooking,
  BookingSections,
  UserBooking,
} from '../api/booking-history'
import {
  bookingStatusAt,
  formatBookingDateTime,
  formatBookingTime,
  formatPhone,
  formatPrice,
} from '../booking-display'
import { Avatar } from './Avatar'
import { Card } from './Card'
import { StatusBadge } from './StatusBadge'
import { useBookingClock } from '../use-booking-clock'
import { userApi } from '../api/user'
import { Button } from './Button'
import { BookedUserDetails } from './BookedUserDetails'

type BookingListsProps = {
  audience: 'user' | 'astrologer'
  bookings: BookingSections<UserBooking> | BookingSections<AstrologerBooking>
}

function allBookings(bookings: BookingListsProps['bookings']) {
  return [...bookings.upcoming, ...bookings.past]
}

function userName(booking: UserBooking | AstrologerBooking, audience: BookingListsProps['audience']) {
  return audience === 'user'
    ? (booking as UserBooking).astrologer.displayName
    : (booking as AstrologerBooking).user.name
}

function personId(booking: UserBooking | AstrologerBooking, audience: BookingListsProps['audience']) {
  return audience === 'user'
    ? (booking as UserBooking).astrologer.id
    : (booking as AstrologerBooking).user.id
}

function personPhoto(booking: UserBooking | AstrologerBooking, audience: BookingListsProps['audience']) {
  return audience === 'user' ? (booking as UserBooking).astrologer.photoUrl : null
}

function ReviewForm({ booking }: { booking: UserBooking }) {
  const feedbackId = useId()
  const [rating, setRating] = useState(0)
  const [feedback, setFeedback] = useState('')
  const [saved, setSaved] = useState<UserBooking['review']>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!rating) { setError('Choose a star rating.'); return }
    if (!feedback.trim()) { setError('Write your feedback.'); return }
    setBusy(true)
    setError('')
    try {
      const review = await userApi.saveReview(booking.id, { rating, feedback: feedback.trim() })
      setSaved(review)
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'The review could not be saved. Please try again.')
    } finally { setBusy(false) }
  }

  const review = booking.review ?? saved
  if (review) return (
    <section className="booking-review" aria-label="Your review">
      <h4>Your review</h4>
      <p>{review.rating} out of 5 stars</p>
      <p>{review.feedback}</p>
    </section>
  )

  return (
    <form className="booking-review" onSubmit={submit}>
      <fieldset disabled={busy}><legend>Review this call</legend><div className="booking-review__stars">
        {[1, 2, 3, 4, 5].map((star) => <button aria-label={`${star} star${star === 1 ? '' : 's'}`} aria-pressed={rating === star} className="booking-review__star" key={star} onClick={() => setRating(star)} type="button">{star <= rating ? '★' : '☆'}</button>)}
      </div></fieldset>
      <p className="field__hint">Only you and the owner can read your feedback. Your review is final once submitted.</p>
      <label className="field" htmlFor={feedbackId}><span className="field__label">Feedback</span><textarea className="input" id={feedbackId} disabled={busy} maxLength={1000} onChange={(event) => setFeedback(event.target.value)} placeholder="Share how the call went" rows={3} value={feedback} /><span className="field__hint">{feedback.length}/1000</span></label>
      {error ? <p className="field__error" role="alert">{error}</p> : null}
      <Button disabled={busy} type="submit" variant="secondary">{busy ? 'Saving…' : 'Save review'}</Button>
    </form>
  )
}

function BookingCard({
  audience,
  booking,
  now,
}: {
  audience: BookingListsProps['audience']
  booking: UserBooking | AstrologerBooking
  now: number
}) {
  const name = userName(booking, audience)
  const status = bookingStatusAt(booking, now)
  const hasStarted = now >= Date.parse(booking.startsAt)
  const hasEnded = now >= Date.parse(booking.endsAt)
  const callPath = audience === 'user'
    ? `/call/${booking.id}`
    : `/astrologer/call/${booking.id}`
  const isPhoneCall = booking.callMode === 'phone'
  const userBooking = booking as UserBooking

  return (
    <Card className="booking-card">
      <header className="booking-card__header">
        <div className="booking-card__person">
          <Avatar id={personId(booking, audience)} name={name} size={40} src={personPhoto(booking, audience)} />
          <div>
            <h3>{name}</h3>
            <p>
              {isPhoneCall && audience === 'astrologer'
                ? `Phone call · ${formatBookingDateTime(booking.startsAt)}`
                : `${booking.callType[0].toLocaleUpperCase()}${booking.callType.slice(1)} call`}
            </p>
          </div>
        </div>
        <StatusBadge status={status} />
      </header>
      <dl className="booking-card__facts">
        <div><dt>Date and time</dt><dd>{formatBookingDateTime(booking.startsAt)}</dd></div>
        <div><dt>Duration</dt><dd>{booking.durationMin} min</dd></div>
        <div><dt>Paid</dt><dd>{formatPrice(booking)}</dd></div>
      </dl>
      {audience === 'astrologer' ? (
        <BookedUserDetails booking={booking as AstrologerBooking} />
      ) : null}
      {isPhoneCall && audience === 'user' && !hasEnded && userBooking.phone ? (
        <div className="booking-card__phone-call">
          <span aria-hidden="true">☎</span>
          <p>
            {name} will call you at {formatBookingTime(booking.startsAt)} on{' '}
            {formatPhone(userBooking.phone)}. Please keep your phone nearby.
          </p>
          <Link to="/settings">Wrong number? Update it in Settings.</Link>
        </div>
      ) : null}
      {!isPhoneCall && !hasEnded ? (
        <Link
          className={`button ${hasStarted ? 'button--primary button--soft-glow' : 'button--secondary'} booking-card__action`}
          to={callPath}
        >
          {hasStarted ? 'Join now' : 'Join'}
        </Link>
      ) : null}
      {audience === 'user' && hasEnded && userBooking.endedStatus !== 'missed' ? <ReviewForm booking={userBooking} /> : null}
    </Card>
  )
}

export function BookingLists({ audience, bookings }: BookingListsProps) {
  const combined = useMemo(() => allBookings(bookings), [bookings])
  const now = useBookingClock(combined)
  const sections = useMemo(() => ({
    upcoming: combined
      .filter((booking) => Date.parse(booking.endsAt) > now)
      .sort((left, right) => left.startsAt.localeCompare(right.startsAt)),
    past: combined
      .filter((booking) => Date.parse(booking.endsAt) <= now)
      .sort((left, right) => right.startsAt.localeCompare(left.startsAt)),
  }), [combined, now])

  return (
    <div className="booking-sections">
      <section aria-labelledby={`${audience}-upcoming-heading`}>
        <h2 id={`${audience}-upcoming-heading`}>Upcoming</h2>
        {sections.upcoming.length ? (
          <div className="booking-list">
            {sections.upcoming.map((booking) => (
              <BookingCard audience={audience} booking={booking} key={booking.id} now={now} />
            ))}
          </div>
        ) : <p className="booking-empty">No upcoming calls.</p>}
      </section>
      <section aria-labelledby={`${audience}-past-heading`}>
        <h2 id={`${audience}-past-heading`}>Past</h2>
        {sections.past.length ? (
          <div className="booking-list">
            {sections.past.map((booking) => (
              <BookingCard audience={audience} booking={booking} key={booking.id} now={now} />
            ))}
          </div>
        ) : <p className="booking-empty">No past calls yet.</p>}
      </section>
    </div>
  )
}
