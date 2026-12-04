import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'

type AppBrandProps = {
  large?: boolean
  panelLabel?: string
  showTagline?: boolean
  to?: string
}

export function AppBrand({ large = false, panelLabel, showTagline = false, to }: AppBrandProps) {
  const content = (
    <>
      <img
        alt="Astromaitreyi"
        className="app-brand__logo"
        src="/app-icon-header.png"
        width="400"
        height="284"
      />
      {showTagline && <span className="app-brand__tagline">A little clarity. A personal connection.</span>}
      {panelLabel && <span className="app-brand__panel">{panelLabel}</span>}
    </>
  )

  return to ? (
    <Link className={`app-brand${large ? ' app-brand--large' : ''}`} to={to}>
      {content}
    </Link>
  ) : (
    <div className={`app-brand${large ? ' app-brand--large' : ''}`}>
      {content}
    </div>
  )
}

type AppBarProps = {
  actions?: ReactNode
  panelLabel?: string
  showTagline?: boolean
}

export function AppBar({ actions, panelLabel, showTagline = false }: AppBarProps) {
  return (
    <header className="app-bar">
      <AppBrand panelLabel={panelLabel} showTagline={showTagline} to={panelLabel ? undefined : '/'} />
      {actions ? <div className="app-bar__actions">{actions}</div> : null}
    </header>
  )
}
