import { useEffect, useState } from 'react'
import { userApi } from '../api/user'
import { astrologerApi } from '../api/astrologer'
import { Button } from './Button'
import { isIosDevice, isStandalone } from './install-prompt-utils'

type Props = { account: string; audience: 'user' | 'astrologer' }
const changed = 'call-reminders-changed'
const minute = 60_000
const reminderDescription = 'Receive a reminder five minutes before a booked call while the app is open. Reminders are not sent when the app is closed or suspended.'

function notificationHelp() {
  if (!window.isSecureContext) return 'Call notifications require a secure connection. Open the HTTPS website; a local HTTP address on your phone cannot enable notifications.'
  if (isIosDevice(navigator) && !isStandalone()) {
    return 'On iPhone or iPad, notifications require iOS or iPadOS 16.4 or later and the Home Screen app. Open this website in Safari, tap Share, then Add to Home Screen. Open Astromaitreyi from that icon, sign in if needed, and tap Enable call notifications.'
  }
  if (typeof window.Notification !== 'function') {
    return isIosDevice(navigator)
      ? 'Notifications are not supported in this Home Screen app. Check that your device uses iOS or iPadOS 16.4 or later and allows notifications, then reopen Astromaitreyi.'
      : 'This browser does not support call notifications. Try a browser with notification support.'
  }
  return null
}

function preferenceKey({ account, audience }: Props) {
  return 'call-reminders:' + audience + ':' + account
}

export function CallReminderControl(props: Props) {
  const key = preferenceKey(props)
  const [enabled, setEnabled] = useState(() => localStorage.getItem(key) === 'on')
  const [message, setMessage] = useState('')
  const help = notificationHelp()
  if (help) return <div className="stack"><p>{help}</p><p>{reminderDescription}</p></div>
  const active = enabled && Notification.permission === 'granted'
  async function toggle() {
    try {
      if (!active && await Notification.requestPermission() !== 'granted') {
        setMessage(isIosDevice(navigator)
          ? 'Open your device Settings, then Notifications, then Astromaitreyi, and allow notifications. Return here to enable call reminders.'
          : 'Allow notifications in your browser settings to receive call reminders.')
        return
      }
      if (!active && isIosDevice(navigator) && !(await navigator.serviceWorker?.getRegistration())?.active) {
        setMessage('The app is still getting ready for notifications. Reopen Astromaitreyi from your Home Screen and try again.')
        return
      }
      localStorage.setItem(key, active ? 'off' : 'on')
      setEnabled(!active)
      setMessage('')
      window.dispatchEvent(new Event(changed))
    } catch { setMessage('This browser could not enable call notifications.') }
  }
  return <div className="stack"><p>{reminderDescription}</p>
    <Button variant="secondary" onClick={() => void toggle()}>{active ? 'Turn off call notifications' : 'Enable call notifications'}</Button>
    {message && <p role="status">{message}</p>}
  </div>
}

export function CallReminders({ account, audience }: Props) {
  useEffect(() => {
    if (notificationHelp()) return
    const key = preferenceKey({ account, audience })
    let active = true
    let loading = false
    const enabled = () => active && localStorage.getItem(key) === 'on' && Notification.permission === 'granted'
    async function check() {
      if (!enabled() || loading) return
      loading = true
      try {
        const { upcoming } = await (audience === 'user' ? userApi.getBookings() : astrologerApi.getBookings())
        const now = Date.now()
        const today = new Date(now).toISOString().slice(0, 10)
        const seenKey = key + ':sent'
        const saved = JSON.parse(localStorage.getItem(seenKey) || '{}') as { date?: string; ids?: string[] }
        const ids = new Set(saved.date === today ? saved.ids : [])
        for (const booking of upcoming) {
          if (!enabled()) break
          if (ids.has(booking.id) || Date.parse(booking.startsAt) > now + 5 * minute || Date.parse(booking.endsAt) <= now) continue
          const body = booking.callMode === 'phone' ? 'Your booked phone consultation is due.' : 'Open your bookings to join your in-app call.'
          const options = { body, tag: 'call-' + booking.id, icon: '/pwa-192x192.png' }
          const registration = await navigator.serviceWorker?.getRegistration()
          if (!enabled()) break
          if (registration?.active) await registration.showNotification('Astromaitreyi call reminder', options)
          else if (!isIosDevice(navigator)) new Notification('Astromaitreyi call reminder', options)
          else continue // iOS requires an active service worker; retry once it is ready.
          ids.add(booking.id)
          localStorage.setItem(seenKey, JSON.stringify({ date: today, ids: [...ids] }))
        }
      } catch { /* A suspended tab or an expired session can retry on the next check. */ }
      finally { loading = false }
    }
    void check()
    const timer = window.setInterval(() => void check(), minute)
    window.addEventListener(changed, check)
    window.addEventListener('focus', check)
    return () => { active = false; clearInterval(timer); window.removeEventListener(changed, check); window.removeEventListener('focus', check) }
  }, [account, audience])
  return null
}
