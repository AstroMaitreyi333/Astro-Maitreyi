import { useEffect, useState } from 'react'
import { astrologerApi, AstrologerApiError, preferenceFields, type CallPreferences } from '../api/astrologer'
import { Button } from './Button'
import { Card } from './Card'

export function CallTypesEditor({ onSignedOut }: { onSignedOut: () => void }) {
  const [preferences, setPreferences] = useState<CallPreferences | null>(null)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const [attempt, setAttempt] = useState(0)
  useEffect(() => {
    let active = true
    void astrologerApi.getCallTypes().then((value) => { if (active) setPreferences(value) }).catch((error: unknown) => {
      if (!active) return
      if (error instanceof AstrologerApiError && error.status === 401) onSignedOut()
      else setMessage('Call types could not be loaded.')
    })
    return () => { active = false }
  }, [onSignedOut, attempt])
  async function save() {
    if (!preferences) return
    setBusy(true)
    try { await astrologerApi.saveCallTypes(preferences); setMessage('Call types saved.') }
    catch (error) {
      if (error instanceof AstrologerApiError && error.status === 401) onSignedOut()
      else setMessage('Call types could not be saved. Please try again.')
    } finally { setBusy(false) }
  }
  return <Card className="stack"><h3>Calls you accept</h3><p>Select the types of calls people can book with you.</p>
    {preferences && <fieldset disabled={busy} className="choice-group"><legend className="visually-hidden">Calls you accept</legend>
      {Object.entries(preferenceFields).map(([type, key]) => <label className="choice-label" key={key}>
        <input type="checkbox" checked={preferences[key]} onChange={(event) => { setPreferences({ ...preferences, [key]: event.target.checked }); setMessage('') }} />
        {type[0].toUpperCase() + type.slice(1)}
      </label>)}
    </fieldset>}
    {message && <p role="status">{message}</p>}
    {preferences ? <Button disabled={busy} onClick={() => void save()} variant="secondary">Save call types</Button> :
      message ? <Button onClick={() => { setMessage(''); setAttempt(attempt + 1) }}>Try again</Button> : <p>Loading call types…</p>}
  </Card>
}
