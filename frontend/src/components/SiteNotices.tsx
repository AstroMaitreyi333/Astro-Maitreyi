import { useEffect, useRef, useState } from 'react'
import { publicApi, type SiteNotice } from '../api/public'
import { Dialog } from './Dialog'

function storageKey(notice: SiteNotice) {
  return 'astromaitreyi.notice.' + notice.id
}

export function SiteNotices() {
  const [notices, setNotices] = useState<SiteNotice[]>([])
  const [current, setCurrent] = useState<SiteNotice | null>(null)
  const buttons = useRef<Partial<Record<SiteNotice['id'], HTMLButtonElement | null>>>({})
  useEffect(() => {
    let active = true
    void publicApi.getSiteNotices().then((items) => {
      if (!active || !Array.isArray(items)) return
      const offers = items.filter(item => item.id === 'offer')
      setNotices(offers)
      const next = offers.find((item) => {
        try { return sessionStorage.getItem(storageKey(item)) !== item.revision }
        catch { return true }
      })
      if (next && !document.querySelector('.modal-layer[data-state="open"], dialog[open]')) setCurrent(next)
    }).catch(() => undefined)
    return () => { active = false }
  }, [])

  function rememberCurrent() {
    if (!current) return
    try { sessionStorage.setItem(storageKey(current), current.revision) } catch { /* Storage is optional. */ }
  }
  function minimize() {
    if (!current) return
    rememberCurrent()
    setCurrent(null)
    buttons.current[current.id]?.focus()
  }
  return <>
    {notices.map((item) => (
      <button className="notice-trigger" key={item.id} ref={(button) => { buttons.current[item.id] = button }} aria-haspopup="dialog" type="button" onClick={() => setCurrent(item)}>
        Announcement
      </button>
    ))}
    {current && <Dialog key={current.id} open title={current.title || 'Announcement'} onClose={minimize}>
      {current.hasImage && <img className="notice-image" src="/api/site-notices/offer/image" alt={current.title || 'Announcement image'} />}
      {current.message && <p className="notice-message">{current.message}</p>}
    </Dialog>}
  </>
}
