import { useEffect, useId, useMemo, useState, type FormEvent } from 'react'
import { ownerApi, OwnerApiError, type AstrologerProfile, type IndirectBooking } from '../api/owner'
import { preferenceFields } from '../api/astrologer'
import { publicApi, type CallType, type SlotResult } from '../api/public'
import { formatBookingDateTime, formatBookingTime } from '../booking-display'
import { Button } from './Button'
import { Card } from './Card'
import { Dialog } from './Dialog'
import { Skeleton } from './Skeleton'

function messageFrom(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

function callTypeLabel(callType: CallType) {
  return callType[0].toUpperCase() + callType.slice(1)
}

function dateLabel(date: string) {
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'UTC',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  }).format(new Date(`${date}T00:00:00Z`))
}

export function OwnerIndirectBookings({
  astrologers,
  onChanged,
  onSignedOut,
}: {
  onChanged?: () => void
  astrologers: AstrologerProfile[]
  onSignedOut: () => void
}) {
  const customerNameId = useId()
  const customerNameHintId = useId()
  const eligibleAstrologers = useMemo(
    () => astrologers.filter((astrologer) => (
      astrologer.isActive && astrologer.isListed && astrologer.profileSavedAt
    )),
    [astrologers],
  )
  const [bookings, setBookings] = useState<IndirectBooking[] | null>(null)
  const [astrologerId, setAstrologerId] = useState(eligibleAstrologers[0]?.id ?? '')
  const [preferredType, setCallType] = useState<CallType>('normal')
  const [customerName, setCustomerName] = useState('')
  const [slots, setSlots] = useState<SlotResult | null>(null)
  const [selectedDate, setSelectedDate] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [loadingSlots, setLoadingSlots] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [removeTarget, setRemoveTarget] = useState<IndirectBooking | null>(null)
  const [removing, setRemoving] = useState(false)
  const selectedAstrologerId = astrologerId || eligibleAstrologers[0]?.id || ''

  const profile = eligibleAstrologers.find((item) => item.id === selectedAstrologerId)
  const allowedTypes = (Object.keys(preferenceFields) as CallType[]).filter((type) => profile?.[preferenceFields[type]] !== false)
  const callType = allowedTypes.includes(preferredType) ? preferredType : allowedTypes[0]

  const loadBookings = async () => {
    try {
      setBookings(await ownerApi.getIndirectBookings())
    } catch (failure) {
      if (failure instanceof OwnerApiError && failure.status === 401) onSignedOut()
      else setError(messageFrom(failure))
    }
  }

  useEffect(() => {
    let active = true
    void ownerApi.getIndirectBookings()
      .then((loaded) => { if (active) setBookings(loaded) })
      .catch((failure) => {
        if (!active) return
        if (failure instanceof OwnerApiError && failure.status === 401) onSignedOut()
        else setError(messageFrom(failure))
      })
    return () => { active = false }
  }, [onSignedOut])

  const loadSlots = async () => {
    if (!selectedAstrologerId || !callType) return
    setLoadingSlots(true)
    setError('')
    setSlots(null)
    setStartsAt('')
    try {
      const result = await publicApi.getSlots(selectedAstrologerId, callType)
      setSlots(result)
      setSelectedDate(
        result.days.find((day) => day.slots.some((slot) => slot.available))?.date
          ?? result.days[0]?.date
          ?? '',
      )
    } catch (failure) {
      setError(messageFrom(failure))
    } finally {
      setLoadingSlots(false)
    }
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!customerName.trim()) { setError('Enter the customer name or reference.'); return }
    if (!callType) { setError('This astrologer has paused bookings.'); return }
    if (!startsAt) { setError('Choose an available time.'); return }
    setSaving(true)
    setError('')
    try {
      await ownerApi.createIndirectBooking({
        astrologerId: selectedAstrologerId,
        callType,
        customerName: customerName.trim(),
        startsAt,
      })
      onChanged?.()
      setCustomerName('')
      setStartsAt('')
      await Promise.all([loadBookings(), loadSlots()])
    } catch (failure) {
      if (failure instanceof OwnerApiError && failure.status === 401) onSignedOut()
      else setError(messageFrom(failure))
    } finally {
      setSaving(false)
    }
  }

  const remove = async () => {
    if (!removeTarget) return
    setRemoving(true)
    setError('')
    try {
      await ownerApi.deleteIndirectBooking(removeTarget.id)
      onChanged?.()
      setRemoveTarget(null)
      await loadBookings()
      if (slots) await loadSlots()
    } catch (failure) {
      if (failure instanceof OwnerApiError && failure.status === 401) onSignedOut()
      else setError(messageFrom(failure))
    } finally {
      setRemoving(false)
    }
  }

  const selectedDay = slots?.days.find((day) => day.date === selectedDate)

  if (eligibleAstrologers.length === 0) {
    return <Card><p>Show an active, completed astrologer profile on Home before adding an indirect booking.</p></Card>
  }

  return (
    <div className="owner-indirect-bookings">
      <Card>
        <form className="stack" noValidate onSubmit={save}>
          <div className="owner-form-grid">
            <label className="field">
              <span className="field__label">Astrologer</span>
              <select className="select" onChange={(event) => { setAstrologerId(event.target.value); setSlots(null); setStartsAt('') }} value={selectedAstrologerId}>
                {eligibleAstrologers.map((astrologer) => <option key={astrologer.id} value={astrologer.id}>{astrologer.displayName}</option>)}
              </select>
            </label>
            <label className="field">
              <span className="field__label">Call type</span>
              <select className="select" onChange={(event) => { setCallType(event.target.value as CallType); setSlots(null); setStartsAt('') }} value={callType}>
                {allowedTypes.map((type) => <option key={type} value={type}>{callTypeLabel(type)}</option>)}
                {!callType && <option value="">Bookings paused</option>}
              </select>
            </label>
            <div className="field">
              <label className="field__label" htmlFor={customerNameId}>Customer name or reference</label>
              <input aria-describedby={customerNameHintId} className="input" id={customerNameId} maxLength={80} onChange={(event) => setCustomerName(event.target.value)} required value={customerName} />
              <span className="field__hint" id={customerNameHintId}>Visible only to the owner.</span>
            </div>
          </div>
          <Button disabled={loadingSlots || !callType} onClick={() => void loadSlots()} type="button" variant="secondary">
            {loadingSlots ? 'Loading times…' : 'Show available times'}
          </Button>
          {loadingSlots ? <div aria-busy="true" className="stack"><Skeleton variant="title" /><Skeleton /></div> : null}
          {slots ? (
            <div className="slot-picker">
              <div>
                <h3>Choose a date</h3>
                <div aria-label="Booking dates" className="date-chip-list">
                  {slots.days.map((day) => (
                    <button
                      aria-pressed={selectedDate === day.date}
                      className="date-chip"
                      disabled={!day.slots.some((slot) => slot.available)}
                      key={day.date}
                      onClick={() => { setSelectedDate(day.date); setStartsAt('') }}
                      type="button"
                    >
                      {dateLabel(day.date)}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <h3>Choose a time</h3>
                {selectedDay && selectedDay.slots.length > 0 ? (
                  <div aria-label="Booking times" className="time-chip-list">
                    {selectedDay.slots.map((slot) => (
                      <button
                        aria-label={`${formatBookingTime(slot.startsAt)}${slot.available ? '' : ' · Booked'}`}
                        aria-pressed={startsAt === slot.startsAt}
                        className={`time-chip${slot.available ? '' : ' time-chip--booked'}`}
                        disabled={!slot.available}
                        key={slot.startsAt}
                        onClick={() => setStartsAt(slot.startsAt)}
                        type="button"
                      >
                        <span>{formatBookingTime(slot.startsAt)}</span>
                        {!slot.available ? <span className="time-chip__status">Booked</span> : null}
                      </button>
                    ))}
                  </div>
                ) : <p>No free times on this day. Please try another day.</p>}
              </div>
            </div>
          ) : null}
          {error ? <p className="field__error" role="alert">{error}</p> : null}
          <Button disabled={saving || !startsAt} type="submit">{saving ? 'Marking as booked…' : 'Mark selected time as booked'}</Button>
        </form>
      </Card>

      <section aria-labelledby="indirect-upcoming-heading">
        <h3 id="indirect-upcoming-heading">Upcoming indirect bookings</h3>
        {bookings === null ? (
          <div aria-busy="true" className="owner-card-grid"><Card><Skeleton variant="title" /><Skeleton /></Card></div>
        ) : bookings.length === 0 ? (
          <Card><p>No upcoming indirect bookings.</p></Card>
        ) : (
          <div className="owner-card-grid">
            {bookings.map((booking) => (
              <Card key={booking.id}>
                <h4>{booking.customerName}</h4>
                <dl className="owner-detail-list">
                  <div><dt>Astrologer</dt><dd>{booking.astrologerName}</dd></div>
                  <div><dt>Call type</dt><dd>{callTypeLabel(booking.callType)}</dd></div>
                  <div><dt>Date and time</dt><dd>{formatBookingDateTime(booking.startsAt)}</dd></div>
                </dl>
                <Button onClick={() => setRemoveTarget(booking)} variant="text">Remove booking</Button>
              </Card>
            ))}
          </div>
        )}
      </section>

      <Dialog onClose={() => setRemoveTarget(null)} open={Boolean(removeTarget)} title="Remove indirect booking?">
        <div className="stack">
          <p>This time will become available for users again.</p>
          <Button disabled={removing} onClick={() => void remove()}>{removing ? 'Removing…' : 'Remove booking'}</Button>
          <Button disabled={removing} onClick={() => setRemoveTarget(null)} variant="secondary">Keep booking</Button>
        </div>
      </Dialog>
    </div>
  )
}
