import { useEffect, useState } from 'react'
import { publicApi, type BookingShoutout } from '../api/public'

function bookingText({ callType, astrologerName }: BookingShoutout) {
  const type = callType[0].toUpperCase() + callType.slice(1)
  return <>A user booked {callType === 'urgent' ? 'an' : 'a'} {type} call with <strong>{astrologerName}</strong>.</>
}

export function BookingShoutouts() {
  const [rows, setRows] = useState<BookingShoutout[]>([])
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    let active = true
    void publicApi.getBookingShoutouts().then((result) => {
      if (active && Array.isArray(result)) setRows(result)
    }).catch(() => undefined)
    return () => { active = false }
  }, [])

  if (!rows.length) return null
  const items = rows.map((row, index) => (
    <div className="booking-shoutout card" key={index}>
      <span aria-hidden="true" className="booking-shoutout__mark">✓</span>
      <p>{bookingText(row)}</p>
    </div>
  ))
  return (
    <section aria-label="Recent bookings" className="booking-shoutouts" data-paused={paused}>
      <ul className="visually-hidden">{rows.map((row, index) => <li key={index}>{bookingText(row)}</li>)}</ul>
      <div aria-hidden="true" className="booking-shoutout-static">{items}</div>
      <div aria-hidden="true" className="booking-shoutout-viewport">
        <div className="booking-shoutout-track">
          {Array.from({ length: 8 }, (_, index) => <div key={index} className="booking-shoutout-group">{items}</div>)}
        </div>
      </div>
      <button aria-label={(paused ? 'Resume' : 'Pause') + ' booking updates'} aria-pressed={paused} className="booking-shoutout-pause" onClick={() => setPaused(!paused)} type="button">{paused ? '▷' : 'Ⅱ'}</button>
    </section>
  )
}
