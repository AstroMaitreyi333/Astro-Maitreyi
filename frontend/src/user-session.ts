export const USER_SESSION_CHANGED = 'astrowebapp:user-session-changed'

export function notifyUserSessionChanged() {
  window.dispatchEvent(new Event(USER_SESSION_CHANGED))
}
