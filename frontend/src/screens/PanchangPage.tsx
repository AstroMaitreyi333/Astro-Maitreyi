import { useEffect, useState } from 'react'
import { publicApi, type PanchangEntry } from '../api/public'
import { bookingDayInIst } from '../booking-display'
import { Button, Card, PageHeader } from '../components'
import { PanchangReadings } from '../components/PanchangReadings'

function PublishedDay({ date }: { date: string }) {
  const [entry, setEntry] = useState<PanchangEntry | null | undefined>(undefined)
  const [error, setError] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    void publicApi.getPanchang(date).then(value => { if (active) setEntry(value) })
      .catch(() => { if (active) setError(true) })
    return () => { active = false }
  }, [date, attempt])
  if (error) return <Card><p role="alert">The Panchang could not be loaded.</p><Button onClick={() => { setError(false); setAttempt(attempt + 1) }}>Try again</Button></Card>
  if (!entry) return <Card><p role="status">{entry === undefined ? 'Loading Panchang…' : 'The Panchang for this date has not been published.'}</p></Card>
  return <Card><PanchangReadings fields={entry.fields} /></Card>
}

export default function PanchangPage() {
  const [date, setDate] = useState(() => bookingDayInIst(Date.now()))
  return <section className="screen reading-screen stack"><PageHeader title="Daily Panchang" />
    <label className="field"><span className="field__label">Date</span>
      <input className="input" type="date" value={date} onChange={event => setDate(event.target.value)} />
    </label>{date && <PublishedDay key={date} date={date} />}
  </section>
}
