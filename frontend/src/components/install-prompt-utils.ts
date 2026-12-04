export function isIosDevice(device: Pick<Navigator, 'maxTouchPoints' | 'platform' | 'userAgent'>) {
  return /iPad|iPhone|iPod/u.test(device.userAgent)
    || (device.platform === 'MacIntel' && device.maxTouchPoints > 1)
}

export function isStandalone() {
  return (navigator as Navigator & { standalone?: boolean }).standalone === true
    || window.matchMedia?.('(display-mode: standalone)').matches === true
}

export function isIosSafari(device: Pick<Navigator, 'maxTouchPoints' | 'platform' | 'userAgent'>) {
  const isAnotherIosBrowser = /CriOS|EdgiOS|FxiOS|OPiOS/u.test(device.userAgent)
  return isIosDevice(device) && /Safari/u.test(device.userAgent) && !isAnotherIosBrowser
}
