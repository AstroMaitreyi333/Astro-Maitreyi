import { useEffect, useState, type FormEvent } from 'react'
import { userApi, UserApiError, type UserDetails } from '../api/user'
import { Button, Card, PageHeader, UserSignIn } from '../components'

function ApplicationForm({ user, onSubmitted }: { user: UserDetails; onSubmitted: () => void }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  async function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const photo = form.get('photo')
    if (photo instanceof File) {
      if (!photo.name) form.delete('photo')
      else if (!photo.size || photo.size > 5 * 1024 * 1024) {
        setError('Choose a non-empty photo no larger than 5 MB.')
        return
      }
    }
    form.set('phone', '+91' + form.get('phone'))
    setBusy(true)
    setError('')
    try {
      await userApi.applyAsAstrologer(form)
      onSubmitted()
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Please try again.')
    } finally { setBusy(false) }
  }

  return <Card><form className="application-form stack" onSubmit={apply}>
    <fieldset disabled={busy} className="owner-fieldset stack">
      <legend>Contact details</legend>
      <div className="owner-form-grid">
        <label className="field"><span className="field__label">Full name</span>
          <input className="input" name="name" autoComplete="name" required minLength={2} maxLength={60} defaultValue={user.name} />
        </label>
        <label className="field"><span className="field__label">Email address</span>
          <input className="input" type="email" readOnly value={user.email} />
          <span className="field__hint">From your Google account</span>
        </label>
        <label className="field"><span className="field__label">Mobile number (+91)</span>
          <input className="input" type="tel" name="phone" autoComplete="tel-national" required pattern="[6-9][0-9]{9}" maxLength={10} title="Enter a 10-digit Indian mobile number." defaultValue={(user.phone ?? '').replace(/^\+91/, '')} />
          <span className="field__hint">Enter your 10-digit Indian mobile number.</span>
        </label>
        <label className="field"><span className="field__label">Application photo (optional)</span>
          <input className="input" type="file" name="photo" accept="image/jpeg,image/png,image/webp" />
          <span className="field__hint">JPG, PNG or WebP, up to 5 MB. Only the owner can view the uploaded photo.</span>
        </label>
      </div>
    </fieldset>
    <fieldset disabled={busy} className="owner-fieldset stack">
      <legend>Professional details</legend>
      <div className="owner-form-grid">
        <label className="field"><span className="field__label">Years of experience</span>
          <input className="input" type="number" name="experienceYears" required min={0} max={60} step={1} />
        </label>
        <label className="field"><span className="field__label">Consultation languages</span>
          <input className="input" name="languages" required maxLength={160} placeholder="e.g. Hindi, English" />
        </label>
      </div>
      <label className="field"><span className="field__label">Specialities</span>
        <input className="input" name="specialities" required maxLength={240} placeholder="e.g. Kundali matching, career astrology" />
      </label>
      <label className="field"><span className="field__label">About your practice</span>
        <textarea className="input" name="introduction" required minLength={10} maxLength={1200} rows={4} />
      </label>
    </fieldset>
    <p className="field__hint">Check your details before submitting. Your application is final.</p>
    {error && <p role="alert" className="field__error">{error}</p>}
    <Button disabled={busy} type="submit">{busy ? 'Submitting…' : 'Submit application'}</Button>
  </form></Card>
}

export function JoinPage() {
  const [user, setUser] = useState<UserDetails | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  useEffect(() => {
    let active = true
    async function load() {
      try {
        const me = await userApi.getMe()
        const application = await userApi.getApplication()
        if (active) { setUser(me); setSubmitted(Boolean(application)) }
      } catch (failure) {
        if (active && !(failure instanceof UserApiError && failure.status === 401)) setError('Your application could not be loaded. Refresh to try again.')
      } finally { if (active) setLoading(false) }
    }
    void load()
    return () => { active = false }
  }, [])
  return <section className="screen reading-screen stack">
    <PageHeader title="Join as an astrologer" intro={submitted ? undefined : "Tell the Astromaitreyi team about your practice and the consultations you offer."} />
    {error ? <p role="alert" className="field__error">{error}</p>
      : loading ? <p role="status">Loading your account…</p>
      : submitted ? <Card><h2>Application received</h2><p>Our team can now review your application and contact you by email.</p></Card>
      : !user ? <UserSignIn description="Use the Google account where you would like to hear from our team." returnTo="/join" />
      : <ApplicationForm user={user} onSubmitted={() => setSubmitted(true)} />}
  </section>
}
