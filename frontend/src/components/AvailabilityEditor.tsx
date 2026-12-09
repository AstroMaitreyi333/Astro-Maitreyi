import { useEffect, useState, type FormEvent } from 'react'
import { AstrologerApiError, astrologerApi, type AvailabilityByCallType, type CallType, type DayRange } from '../api/astrologer'
import { bookingDayInIst } from '../booking-display'
import { Button } from './Button'
import { Card } from './Card'

function DateHours({ date, onSignedOut }: { date: string; onSignedOut: () => void }) {
  const [hours, setHours] = useState<AvailabilityByCallType | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [attempt, setAttempt] = useState(0)
  const callTypes: Array<{ key: CallType; label: string; description: string }> = [
    { key: 'normal', label: 'Normal / free calls', description: 'Choose when you can take regular calls.' },
    { key: 'urgent', label: 'Urgent calls', description: 'Set separate hours for urgent bookings.' },
    { key: 'subscription', label: 'Subscription calls', description: 'Set separate hours for subscription sessions.' },
  ]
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
    const ordered = Object.fromEntries((Object.keys(hours) as CallType[]).map(type => {
      const ranges = [...hours[type]].sort((a, b) => a.startTime.localeCompare(b.startTime))
      return [type, ranges]
    })) as AvailabilityByCallType
    if (Object.values(ordered).some(ranges => ranges.some((row, i) => row.endTime <= row.startTime || (i > 0 && row.startTime < ranges[i - 1]!.endTime)))) {
      setStatus('Enter valid, non-overlapping hours for each call type.'); return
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
      {callTypes.map(({ key, label, description }) => <section className="stack" key={key}>
        <h3>{label}</h3><p>{description}</p>
        {hours[key].length === 0 && <p>No hours scheduled for this call type.</p>}
        {hours[key].map((range, index) => <div className="owner-form-grid" key={index}>
        {(['startTime', 'endTime'] as const).map(field => <label className="field" key={field}>
          <span>{field === 'startTime' ? 'Start' : 'End'}</span>
          <input className="input" type="time" required value={range[field]} onChange={event =>
            setHours({ ...hours, [key]: hours[key].map((row, i) => i === index ? { ...row, [field]: event.target.value } : row) })} />
        </label>)}
        <Button variant="secondary" onClick={() => setHours({ ...hours, [key]: hours[key].filter((_, i) => i !== index) })}>Remove hours</Button>
        </div>)}
        <Button variant="secondary" disabled={hours[key].length >= 48} onClick={() => setHours({ ...hours, [key]: [...hours[key], { startTime: '09:00', endTime: '17:00' }] })}>Add hours</Button>
      </section>)}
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
