/// <reference types="node" />

import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

// Vitest stubs CSS imports by default; read the actual token source in Node.
const css = readFileSync(new URL('./design.css', import.meta.url), 'utf8')
const root = css.slice(css.indexOf(':root {'), css.indexOf('}'))
const colours = new Map([...root.matchAll(/(--color-[\w-]+):\s*(#[\da-f]{6});/gi)].map((match) => [match[1], match[2]]))

function luminance(token: string) {
  const colour = colours.get(token)
  if (!colour) throw new Error(`Missing colour token: ${token}`)
  const channels = [1, 3, 5].map((offset) => {
    const value = parseInt(colour.slice(offset, offset + 2), 16) / 255
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4
  })
  return channels[0] * 0.2126 + channels[1] * 0.7152 + channels[2] * 0.0722
}

describe('Shared design colour contracts', () => {
  it.each([
    ['--color-text', '--color-bg'],
    ['--color-text-muted', '--color-surface'],
    ['--color-link', '--color-surface'],
    ['--color-text', '--color-surface-soft'],
    ['--color-text-muted', '--color-surface-soft'],
    ['--color-link', '--color-surface-soft'],
    ['--color-on-primary', '--color-primary'],
    ['--color-on-primary', '--color-primary-hover'],
    ['--color-on-ink', '--color-ink'],
    ['--color-on-ink', '--color-ink-raised'],
    ['--color-ink-muted', '--color-ink'],
    ['--color-accent-on-ink', '--color-ink'],
    ['--color-accent-on-ink', '--color-ink-raised'],
    ['--color-success', '--color-success-bg'],
    ['--color-danger', '--color-danger-bg'],
  ])('%s is readable on %s at WCAG AA normal-text contrast', (foreground, background) => {
    const first = luminance(foreground)
    const second = luminance(background)
    expect((Math.max(first, second) + 0.05) / (Math.min(first, second) + 0.05)).toBeGreaterThanOrEqual(4.5)
  })
})

describe('Service-card interaction styles', () => {
  it('keeps cards neutral by default and limits gold highlighting to pointer hover', () => {
    const base = css.match(/\.landing-service\s*\{([^}]+)\}/)?.[1]
    expect(base).toContain('background: var(--color-surface);')
    expect(base).toContain('border: 1px solid var(--color-border);')
    expect(css).not.toContain('landing-service--featured')

    const hover = css.match(/@media\s*\(hover: hover\) and \(pointer: fine\)\s*\{\s*\.landing-service:hover\s*\{([^}]+)\}/)?.[1]
    expect(hover).toContain('background: var(--color-surface-soft);')
    expect(hover).toContain('border-color: var(--color-border-strong);')
  })
})
