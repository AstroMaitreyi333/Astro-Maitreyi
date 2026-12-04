import { useEffect, useState, type FormEvent } from 'react'
import { AstrologerApiError, astrologerApi, type DayRange } from '../api/astrologer'
import { bookingDayInIst } from '../booking-display'
import { Button } from './Button'
import { Card } from './Card'

function DateHours({ date, onSignedOut }: { date: string; onSignedOut: () => void }) {
  const [hours, setHours] = useState<DayRange[] | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    void astrologerApi.getAvailability(date).then(day => { if (active) setHours(day.hours) }).catch((error: unknown) => {
      if (!active) return
      if (error instanceof AstrologerApiError && error.status === 401) onSignedOut()
      else setStatus('Hours could not be loaded.')
    })
    return () => { active = false }
  }, [date, onSignedOut, attempt])

  async function save(event: FormEvent) {
    event.preventDefault()
    if (!hours) return
    const ordered = [...hours].sort((a, b) => a.startTime.localeCompare(b.startTime))
    if (ordered.some((row, i) => row.endTime <= row.startTime || (i > 0 && row.startTime < ordered[i - 1]!.endTime))) {
      setStatus('Enter non-overlapping hours with the end after the start.'); return
    }
    setBusy(true)
    setStatus('')
    try {
      const saved = await astrologerApi.saveAvailability({ date, hours: ordered })
      setHours(saved.hours)
      setStatus(saved.displacedBookingCount ? 'Availability saved. Existing bookings outside these hours are still scheduled.' : 'Availability saved.')
    } catch (error) {
      if (error instanceof AstrologerApiError && error.status === 401) onSignedOut()
      else setStatus('Hours could not be saved. Please try again.')
    } finally { setBusy(false) }
  }

  if (!hours) return <div role="status">{status || 'Loading hours…'} {status && <Button onClick={() => { setStatus(''); setAttempt(attempt + 1) }}>Try again</Button>}</div>
  return <form className="stack" onSubmit={save}>
    <fieldset className="owner-fieldset stack" disabled={busy}><legend>Hours for this date (IST)</legend>
      {hours.length === 0 && <p>No hours scheduled.</p>}
      {hours.map((range, index) => <div className="owner-form-grid" key={index}>
        {(['startTime', 'endTime'] as const).map(field => <label className="field" key={field}>
          <span>{field === 'startTime' ? 'Start' : 'End'}</span>
          <input className="input" type="time" required value={range[field]} onChange={event =>
            setHours(hours.map((row, i) => i === index ? { ...row, [field]: event.target.value } : row))} />
        </label>)}
        <Button variant="secondary" onClick={() => setHours(hours.filter((_, i) => i !== index))}>Remove hours</Button>
      </div>)}
      <Button variant="secondary" disabled={hours.length >= 48} onClick={() => setHours([...hours, { startTime: '09:00', endTime: '17:00' }])}>Add hours</Button>
    </fieldset>
    <Button disabled={busy} type="submit">{busy ? 'Saving…' : 'Save availability'}</Button>
    {status && <p role="status">{status}</p>}
  </form>
}

export function AvailabilityEditor({ onSignedOut }: { onSignedOut: () => void }) {
  const [date, setDate] = useState(() => bookingDayInIst(Date.now()))
  return <Card className="stack"><label className="field"><span>Availability date</span>
    <input type="date" className="input" value={date} onChange={event => setDate(event.target.value)} />
  </label>{date && <DateHours key={date} date={date} onSignedOut={onSignedOut} />}</Card>
}
