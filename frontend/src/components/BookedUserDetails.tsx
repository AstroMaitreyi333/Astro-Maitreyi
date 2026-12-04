import type { AstrologerBooking } from '../api/booking-history'
import { formatBirthDate, formatBirthTime, formatPhone } from '../booking-display'

export function BookedUserDetails({ booking }: { booking: AstrologerBooking }) {
  const gender = booking.user.gender
    ? `${booking.user.gender[0].toLocaleUpperCase()}${booking.user.gender.slice(1)}`
    : 'Not provided'

  return (
    <dl className="booking-card__user-details">
      <div><dt>Date of birth</dt><dd>{formatBirthDate(booking.user.birthDate)}</dd></div>
      <div><dt>Time of birth</dt><dd>{formatBirthTime(booking.user.birthTime)}</dd></div>
      <div><dt>Place of birth</dt><dd>{booking.user.birthPlace ?? 'Not provided'}</dd></div>
      <div><dt>Gender</dt><dd>{gender}</dd></div>
      <div>
        <dt>Phone number</dt>
        <dd>
          {booking.user.phone
            ? booking.callMode === 'phone'
              ? <a href={`tel:${booking.user.phone}`}>{formatPhone(booking.user.phone)}</a>
              : formatPhone(booking.user.phone)
            : 'Not provided'}
        </dd>
      </div>
    </dl>
  )
}
