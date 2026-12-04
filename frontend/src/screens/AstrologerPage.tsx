import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useLocation } from 'react-router-dom'
import { AstrologerApiError, astrologerApi } from '../api/astrologer'
import { AppBar, AppBrand, AstrologerBookings, AvailabilityEditor, Button, Card, Skeleton, Toast } from '../components'
import { CallReminders, CallReminderControl } from '../components/CallReminders'
import { CallTypesEditor } from '../components/CallTypesEditor'
import { PanelIntro } from '../components/CelestialScene'
import { LandingIcon } from '../components/LandingSections'

type AuthState = 'checking' | 'logged-out' | 'password' | 'logged-in'
type AstrologerSection = 'availability' | 'bookings'
type ToastState = { kind: 'success' | 'error'; message: string } | null

function messageFrom(error: unknown) {
  return error instanceof Error ? error.message : 'Something went wrong. Please try again.'
}

export default function AstrologerPage() {
  const location = useLocation()
  const [account, setAccount] = useState('')
  const [authState, setAuthState] = useState<AuthState>('checking')
  const [section, setSection] = useState<AstrologerSection>(() => (
    new URLSearchParams(location.search).get('section') === 'bookings' ? 'bookings' : 'availability'
  ))
  const [loginEmail, setLoginEmail] = useState('')
  const [loginPassword, setLoginPassword] = useState('')
  const [loginError, setLoginError] = useState('')
  const [loginBusy, setLoginBusy] = useState(false)
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [passwordError, setPasswordError] = useState('')
  const [passwordBusy, setPasswordBusy] = useState(false)
  const [toast, setToast] = useState<ToastState>(null)

  const handleSessionEnded = useCallback(() => setAuthState('logged-out'), [])

  useEffect(() => {
    let active = true
    void astrologerApi.session().then((session) => {
      if (!active) return
      setAccount(session.astrologer.id)
      setAuthState(session.mustChangePassword ? 'password' : 'logged-in')
    }).catch((error: unknown) => {
      if (!active) return
      setAuthState('logged-out')
      if (!(error instanceof AstrologerApiError && error.status === 401)) setLoginError(messageFrom(error))
    })
    return () => { active = false }
  }, [])

  const handleLogin = async (event: FormEvent) => {
    event.preventDefault()
    setLoginBusy(true)
    setLoginError('')
    try {
      const result = await astrologerApi.login(loginEmail, loginPassword)
      setLoginPassword('')
      const session = await astrologerApi.session()
      setAccount(session.astrologer.id)
      setAuthState(result.mustChangePassword ? 'password' : 'logged-in')
    } catch (error) {
      setLoginError(messageFrom(error))
    } finally {
      setLoginBusy(false)
    }
  }

  const handleLogout = async () => {
    try {
      await astrologerApi.logout()
      setAuthState('logged-out')
      setLoginEmail('')
      setLoginPassword('')
      setNewPassword('')
      setConfirmPassword('')
    } catch (error) {
      if (error instanceof AstrologerApiError && error.status === 401) setAuthState('logged-out')
      else setToast({ kind: 'error', message: messageFrom(error) })
    }
  }

  const handlePassword = async (event: FormEvent) => {
    event.preventDefault()
    setPasswordError('')
    if (newPassword.length < 10) {
      setPasswordError('Your new password must be at least 10 characters.')
      return
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('The passwords do not match. Enter them again.')
      return
    }
    setPasswordBusy(true)
    try {
      await astrologerApi.replaceTemporaryPassword(newPassword)
      setNewPassword('')
      setConfirmPassword('')
      setAuthState('logged-in')
      setToast({ kind: 'success', message: 'Your new password is ready.' })
    } catch (error) {
      if (error instanceof AstrologerApiError && error.status === 401) setAuthState('logged-out')
      else setPasswordError(messageFrom(error))
    } finally {
      setPasswordBusy(false)
    }
  }

  if (authState === 'checking') {
    return <main aria-busy="true" className="standalone-page screen"><Card className="astrologer-login-card"><AppBrand large /><Skeleton variant="title" /><Skeleton /><Skeleton /></Card></main>
  }

  if (authState === 'logged-out') {
    return (
      <main className="standalone-page screen">
        <Card className="astrologer-login-card"><AppBrand large /><h1>Astrologer login</h1><p className="screen__intro">Sign in with the account the owner created for you.</p>
          <form className="stack" onSubmit={handleLogin}>
            <label className="field"><span className="field__label">Email</span><input autoComplete="username" className="input" onChange={(event) => setLoginEmail(event.target.value)} required type="email" value={loginEmail} /></label>
            <label className="field"><span className="field__label">Password</span><input autoComplete="current-password" className="input" onChange={(event) => setLoginPassword(event.target.value)} required type="password" value={loginPassword} /></label>
            {loginError ? <p className="field__error" role="alert">{loginError}</p> : null}<Button disabled={loginBusy} type="submit">{loginBusy ? 'Signing in…' : 'Sign in'}</Button>
          </form>
        </Card>
      </main>
    )
  }

  if (authState === 'password') {
    return (
      <main className="standalone-page screen"><Card className="astrologer-login-card"><AppBrand large /><h1>Set a new password</h1><p className="screen__intro">Replace the temporary password before continuing.</p>
        <form className="stack" onSubmit={handlePassword}>
          <label className="field"><span className="field__label">New password</span><input aria-describedby={passwordError ? 'new-password-error' : undefined} aria-invalid={Boolean(passwordError)} autoComplete="new-password" className="input" minLength={10} onChange={(event) => setNewPassword(event.target.value)} required type="password" value={newPassword} /><span className="field__hint">At least 10 characters.</span></label>
          <label className="field"><span className="field__label">Confirm new password</span><input aria-describedby={passwordError ? 'new-password-error' : undefined} aria-invalid={Boolean(passwordError)} autoComplete="new-password" className="input" minLength={10} onChange={(event) => setConfirmPassword(event.target.value)} required type="password" value={confirmPassword} /></label>
          {passwordError ? <p className="field__error" id="new-password-error" role="alert">{passwordError}</p> : null}<Button disabled={passwordBusy} type="submit">{passwordBusy ? 'Saving…' : 'Save new password'}</Button><Button onClick={() => void handleLogout()} variant="text">Log out</Button>
        </form>
      </Card><Toast kind={toast?.kind} message={toast?.message ?? ''} onDismiss={() => setToast(null)} open={Boolean(toast)} /></main>
    )
  }

  return (
    <main className="astrologer-page screen">
      <AppBar actions={<Button onClick={() => void handleLogout()} variant="secondary">Log out</Button>} panelLabel="Astrologer panel" />
      {account && <CallReminders account={account} audience="astrologer" />}
      <PanelIntro title="Astrologer panel" description="Make space for your conversations. Manage your hours and bookings here." />
      <nav aria-label="Astrologer sections" className="astrologer-section-nav">
        {(['availability', 'bookings'] as const).map((item) => <button aria-pressed={section === item} className="chip" key={item} onClick={() => setSection(item)} type="button"><LandingIcon className="panel-nav-icon" name={item === 'availability' ? 'sun' : 'clock'} />{item[0].toLocaleUpperCase()}{item.slice(1)}</button>)}
      </nav>
      {section === 'availability' ? (
        <section aria-labelledby="availability-heading" className="astrologer-section"><div className="owner-section__heading"><div><h2 id="availability-heading">Availability</h2><p className="screen__intro">Set the IST hours users can choose.</p></div></div><CallTypesEditor onSignedOut={handleSessionEnded} /><AvailabilityEditor onSignedOut={handleSessionEnded} /></section>
      ) : (
        <section aria-labelledby="bookings-heading" className="astrologer-section"><div className="owner-section__heading"><div><h2 id="bookings-heading">Bookings</h2><p className="screen__intro">Your upcoming and past calls.</p></div></div><AstrologerBookings onSignedOut={handleSessionEnded} />{account && <Card><h3>Call notifications</h3><CallReminderControl account={account} audience="astrologer" /></Card>}</section>
      )}
      <Toast kind={toast?.kind} message={toast?.message ?? ''} onDismiss={() => setToast(null)} open={Boolean(toast)} />
    </main>
  )
}
