import { useEffect, useState, type FormEvent } from 'react'
import { ownerApi, OwnerApiError } from '../api/owner'
import { publicApi } from '../api/public'
import { bookingDayInIst } from '../booking-display'
import { panchangDraft, type PanchangDraft } from '../panchang'
import { Button } from './Button'
import { Card } from './Card'
import { PanchangReadings } from './PanchangReadings'

function DayEditor({ date, onSignedOut }: { date: string; onSignedOut: () => void }) {
  const [draft, setDraft] = useState<PanchangDraft | null>(null)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState('')
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    void publicApi.getPanchang(date).then(entry => {
      if (active) setDraft(panchangDraft(entry))
    }).catch(() => { if (active) setStatus('This date could not be loaded.') })
    return () => { active = false }
  }, [date, attempt])

  async function publish(event: FormEvent) {
    event.preventDefault()
    if (!draft?.text.trim()) return
    setBusy(true)
    setStatus('')
    try {
      await ownerApi.savePanchang(date, { fields: [{ label: '', value: draft.text, align: draft.align }] })
      setStatus('Panchang published for ' + date + '.')
    } catch (error) {
      if (error instanceof OwnerApiError && error.status === 401) onSignedOut()
      else setStatus(error instanceof Error ? error.message : 'The Panchang could not be saved.')
    } finally { setBusy(false) }
  }
  if (!draft) return <p role="status">{status || 'Loading…'} {status && <Button onClick={() => { setAttempt(attempt + 1); setStatus('') }}>Try again</Button>}</p>
  return <div className="panchang-editor-layout">
    <section aria-labelledby="panchang-preview-heading" className="panchang-preview stack">
      <h3 id="panchang-preview-heading">Live preview</h3>
      <p className="field__hint">Preview for {date}. Changes appear here as you write. Visitors see them after you publish.</p>
      <Card>{draft.text.trim() ? <PanchangReadings fields={[{ label: '', value: draft.text, align: draft.align }]} /> : <p>Write your Panchang to see a preview.</p>}</Card>
    </section>
    <form className="stack panchang-editor-form" onSubmit={publish}>
      <div className="field"><label htmlFor="panchang-text">Panchang text</label>
        <textarea id="panchang-text" className="input" rows={18} maxLength={24000} required disabled={busy} value={draft.text} onChange={e => { setDraft({ ...draft, text: e.target.value }); setStatus('') }} aria-describedby="panchang-writing-hint" />
        <span className="field__hint" id="panchang-writing-hint">Write or paste your complete Panchang in any language. Add the date, day and readings wherever you want. Paragraphs and line breaks are preserved.</span>
      </div>
      <label className="field"><span>Text alignment</span><select className="select" disabled={busy} value={draft.align} onChange={e => { setDraft({ ...draft, align: e.target.value as PanchangDraft['align'] }); setStatus('') }}>
        <option value="left">Left</option><option value="center">Centre</option><option value="right">Right</option>
      </select></label>
      <Button disabled={busy || !draft.text.trim() || draft.text.length > 24000} type="submit">Publish Panchang</Button>
      {status && <p role="status">{status}</p>}
    </form>
  </div>
}

export function OwnerPanchang({ onSignedOut }: { onSignedOut: () => void }) {
  const [date, setDate] = useState(() => bookingDayInIst(Date.now()))
  return <section className="owner-section stack"><h2>Panchang</h2><Card className="stack">
    <label className="field"><span>Publication date</span><input type="date" className="input" value={date} onChange={e => setDate(e.target.value)} /></label>
    {date && <DayEditor key={date} date={date} onSignedOut={onSignedOut} />}
  </Card></section>
}
