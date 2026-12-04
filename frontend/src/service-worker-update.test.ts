import { describe, expect, it, vi } from 'vitest'
import { reloadWhenUpdated } from './service-worker-update'

function fakeWindow(pathname: string, controller: object | null = {}) {
  const serviceWorker = Object.assign(new EventTarget(), { controller })
  const reload = vi.fn()
  const win = Object.assign(new EventTarget(), { navigator: { serviceWorker }, location: { pathname, reload } })
  reloadWhenUpdated(win as unknown as Window)
  return {
    reload,
    interact: () => win.dispatchEvent(new Event('pointerdown')),
    takeOver: () => serviceWorker.dispatchEvent(new Event('controllerchange')),
  }
}

describe('reloadWhenUpdated', () => {
  it('reloads once when a new version takes over before any interaction', () => {
    const page = fakeWindow('/')
    page.takeOver()
    page.takeOver()
    expect(page.reload).toHaveBeenCalledOnce()
  })

  it('keeps the page after the person has started using it', () => {
    const page = fakeWindow('/')
    page.interact()
    page.takeOver()
    expect(page.reload).not.toHaveBeenCalled()
  })

  it.each(['/call/booking-1', '/astrologer/call/booking-1'])('never reloads the call room at %s', (path) => {
    const page = fakeWindow(path)
    page.takeOver()
    expect(page.reload).not.toHaveBeenCalled()
  })

  it('ignores the first install on a first visit', () => {
    const page = fakeWindow('/', null)
    page.takeOver()
    expect(page.reload).not.toHaveBeenCalled()
  })
})
