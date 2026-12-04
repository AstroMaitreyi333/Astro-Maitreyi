import { useEffect, useState } from 'react'
import { ownerApi, OwnerApiError, type AstrologerApplication, type AstrologerProfile, type ScheduleEntry } from '../api/owner'
import { bookingDayInIst, formatBookingTime } from '../booking-display'
import { Button } from './Button'
import { Card } from './Card'

export function OwnerApplications({ onSignedOut }: { onSignedOut: () => void }) {
  const [rows, setRows] = useState<AstrologerApplication[] | null>(null)
  const [error, setError] = useState('')
  const [deleting, setDeleting] = useState('')
  async function remove(row: AstrologerApplication) {
    if (!window.confirm('Delete the application and uploaded photo for ' + row.name + '?')) return
    setDeleting(row.id)
    setError('')
    try {
      await ownerApi.deleteApplication(row.id)
      setRows(current => current?.filter(item => item.id !== row.id) ?? null)
    } catch (failure) {
      if (failure instanceof OwnerApiError && failure.status === 401) onSignedOut()
      else setError('The application could not be deleted. Please try again.')
    } finally { setDeleting('') }
  }
  useEffect(() => {
    let active = true
    void ownerApi.applications().then((items) => { if (active) setRows(items) }).catch((failure: unknown) => {
      if (!active) return
      if (failure instanceof OwnerApiError && failure.status === 401) onSignedOut()
      else setError('Applications could not be loaded.')
    })
    return () => { active = false }
  }, [onSignedOut])
  return <Card><details className="staff-details"><summary>Astrologer applications{rows ? ' (' + rows.length + ')' : ''}</summary>
    {error && <p role="alert">{error}</p>}
    {rows?.map((row) => <article key={row.id}>
      <h3>{row.name}</h3>
      {row.hasPhoto && <img className="application-portrait" src={`/api/owner/applications/${encodeURIComponent(row.id)}/photo`} alt={'Application photo of ' + row.name} loading="lazy" width={96} height={96} />}
      <p>{row.email}{row.phone && <> · {row.phone}</>}</p>
      {row.experienceYears != null && <p>Experience: {row.experienceYears} {row.experienceYears === 1 ? 'year' : 'years'}</p>}
      {row.languages && <p>Consultation languages: {row.languages}</p>}
      {row.specialities && <p>Specialities: {row.specialities}</p>}
      <p>{row.introduction}</p>
      <Button variant="secondary" disabled={Boolean(deleting)} onClick={() => void remove(row)}>Delete application</Button>
    </article>)}
    {rows?.length === 0 && <p>No applications yet.</p>}
  </details></Card>
}

export function OwnerSchedule({ astrologers, revision, onSignedOut }: { astrologers: AstrologerProfile[]; revision: number; onSignedOut: () => void }) {
  const [date, setDate] = useState(() => bookingDayInIst(Date.now()))
  const [refresh, setRefresh] = useState(0)
  const [data, setData] = useState<{ date: string; rows: ScheduleEntry[] } | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    let active = true
    if (date) void ownerApi.schedule(date).then((rows) => { if (active) { setData({ date, rows }); setError('') } }).catch((failure: unknown) => {
      if (!active) return
      if (failure instanceof OwnerApiError && failure.status === 401) onSignedOut()
      else setError('Bookings could not be loaded. Please try again.')
    })
    return () => { active = false }
  }, [date, refresh, onSignedOut, revision])
  const profiles = new Map(astrologers.map(row => [row.id, row.displayName]))
  for (const row of data?.rows ?? []) {
    if (row.formerAstrologerName) profiles.set(row.astrologerId, row.formerAstrologerName + ' (deleted)')
  }
  return <Card className="stack"><h3>Daily schedule</h3>
    <label className="field"><span>Booking date (IST)</span><input required className="input" type="date" value={date} onChange={(event) => setDate(event.target.value)} /></label>
    <Button variant="secondary" onClick={() => { setData(null); setError(''); setRefresh(refresh + 1) }}>Refresh schedule</Button>
    {error ? <p role="alert">{error}</p> : !date ? <p>Choose a date to see bookings.</p> : data?.date !== date ? <p role="status">Loading bookings…</p> : [...profiles].map(([id, name]) => {
      const rows = data.rows.filter((row) => row.astrologerId === id)
      const calls = rows.filter((row) => ['indirect', 'confirmed', 'completed', 'missed'].includes(row.status)).length
      return <details className="staff-details" key={id}><summary>{name} · {calls} {calls === 1 ? 'call' : 'calls'}</summary>
        {rows.length ? <ul>{rows.map((row) => <li key={row.id}>{formatBookingTime(row.startsAt)} · {row.callType} · {row.status.replaceAll('_', ' ')}</li>)}</ul> : <p>No bookings on this date.</p>}
      </details>
    })}
  </Card>
}
