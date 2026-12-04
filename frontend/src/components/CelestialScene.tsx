/** Decorative CSS geometry only; it never affects focus or application state. */
export function CelestialScene() {
  return (
    <div aria-hidden="true" className="celestial-scene">
      <span className="celestial-scene__sphere" />
      <span className="celestial-scene__ring celestial-scene__ring--cross" />
      <span className="celestial-scene__ring" />
      <span className="celestial-scene__star">✧</span>
    </div>
  )
}

export function PanelIntro({ title, description }: { title: string; description: string }) {
  return (
    <header className="panel-intro">
      <p className="panel-intro__eyebrow">Your workspace</p>
      <h1>{title}</h1>
      <p>{description}</p>
      <CelestialScene />
    </header>
  )
}
