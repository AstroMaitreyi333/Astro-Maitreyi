// After a deploy, the old service worker serves the previous app once while the new one
// installs in the background. Reload when the new one takes over, but only before the
// person has tapped or typed anything, and never inside a call room.
const CALL_ROOM_PATH = /^\/(?:astrologer\/)?call(?:\/|$)/

export function reloadWhenUpdated(win: Window = window) {
  const container = win.navigator.serviceWorker
  // No controller means a first visit, and that page already came from the network.
  if (!container?.controller) return

  let interacted = false
  const markInteracted = () => { interacted = true }
  win.addEventListener('pointerdown', markInteracted, { capture: true, once: true })
  win.addEventListener('keydown', markInteracted, { capture: true, once: true })

  container.addEventListener('controllerchange', () => {
    if (!interacted && !CALL_ROOM_PATH.test(win.location.pathname)) win.location.reload()
  }, { once: true })
}
