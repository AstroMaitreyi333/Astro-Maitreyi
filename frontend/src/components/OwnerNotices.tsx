import { useEffect, useState, type FormEvent } from 'react'
import { ownerApi, OwnerApiError, type OwnerNotice } from '../api/owner'
import { Button, Card } from './index'

function NoticeEditor({ initial, onSignedOut }: { initial?: OwnerNotice; onSignedOut: () => void }) {
  const [hasImage, setHasImage] = useState(Boolean(initial?.hasImage))
  const [revision, setRevision] = useState(initial?.revision ?? '')
  const [file, setFile] = useState<File | null>(null)
  const [remove, setRemove] = useState(false)
  const [title, setTitle] = useState(initial?.title ?? '')
  const [message, setMessage] = useState(initial?.message ?? '')
  const [enabled, setEnabled] = useState(initial?.enabled ?? false)
  const [saving, setSaving] = useState(false)
  const [status, setStatus] = useState('')
  async function save(event: FormEvent) {
    event.preventDefault()
    if (!title.trim() && !message.trim() && !file && (!hasImage || remove)) { setStatus('Add text or an image before saving.'); return }
    if (file && (!file.size || file.size > 5 * 1024 * 1024)) { setStatus('Choose an image up to 5 MB.'); return }
    const form = new FormData()
    form.set('title', title)
    form.set('message', message)
    form.set('enabled', String(enabled))
    form.set('removeImage', String(remove))
    if (file) form.set('image', file)
    setSaving(true)
    setStatus('')
    try {
      const saved = await ownerApi.saveNotice('offer', form)
      setHasImage(Boolean(saved.hasImage))
      setRevision(saved.revision)
      setFile(null)
      setRemove(false)
      setTitle(saved.title)
      setMessage(saved.message)
      setStatus(saved.enabled ? 'Published. Visitors can see this popup.' : 'Saved. This popup is hidden.')
    } catch (error) {
      if (error instanceof OwnerApiError && error.status === 401) onSignedOut()
      else setStatus(error instanceof Error ? error.message : 'Could not save this popup.')
    } finally { setSaving(false) }
  }
  return <Card><form aria-label="Offer or announcement" className="stack" onSubmit={save}>
    <h3>Offer or announcement</h3>
    <label className="field"><span className="field__label">Title</span><input className="input" disabled={saving} maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
    <label className="field"><span className="field__label">Message</span><textarea className="input" disabled={saving} rows={3} maxLength={600} value={message} onChange={(event) => setMessage(event.target.value)} /></label>
    <label className="field"><span>Announcement image (optional)</span>
      <input className="input" key={revision} type="file" disabled={saving} accept="image/jpeg,image/png,image/webp" onChange={event => { setFile(event.target.files?.[0] ?? null); setRemove(false) }} />
      <span className="field__hint">JPG, PNG or WebP, up to 5 MB.</span>
    </label>
    {hasImage && !file && <><img className="notice-image" key={revision} src="/api/owner/site-notices/offer/image" alt="Current announcement" />
      <label className="choice-label"><input type="checkbox" checked={remove} disabled={saving} onChange={event => setRemove(event.target.checked)} />Remove saved image</label></>}
    <label className="choice-label"><input type="checkbox" disabled={saving} checked={enabled} onChange={(event) => setEnabled(event.target.checked)} /> Show to visitors</label>
    <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save popup'}</Button>
    {status && <p role="status">{status}</p>}
  </form></Card>
}

export function OwnerNotices({ onSignedOut }: { onSignedOut: () => void }) {
  const [rows, setRows] = useState<OwnerNotice[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    void ownerApi.notices().then((items) => {
      if (active) setRows(items)
    }).catch((error: unknown) => {
      if (!active) return
      if (error instanceof OwnerApiError && error.status === 401) onSignedOut()
      else setFailed(true)
    })
    return () => { active = false }
  }, [attempt, onSignedOut])
  return <section className="stack" aria-labelledby="popup-settings">
    <h2 id="popup-settings">Website popups</h2>
    <p>Visitors can close the announcement and reopen it from navigation. For a discount, update the consultation price in pricing settings too.</p>
    {failed ? <div role="alert">Popups could not load. <Button onClick={() => { setFailed(false); setAttempt(attempt + 1) }}>Try again</Button></div>
      : rows ? <NoticeEditor initial={rows.find(row => row.id === 'offer')} onSignedOut={onSignedOut} />
      : <p>Loading popups…</p>}
  </section>
}
