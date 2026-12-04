import { useEffect, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

const services = [
  { name: 'Natal astrology', hindi: 'जन्म कुंडली', icon: 'chart', note: 'Your birth chart. Your unique cosmic blueprint.', description: 'Explore your Ascendant, Nakshatras and planetary placements through a personalised Janam Kundli analysis.' },
  { name: 'Predictive astrology', icon: 'orbit', note: 'Understand your present. Explore what may lie ahead.', description: 'Explore Mahadasha, Antardasha and planetary transits to understand the astrological influences associated with different stages of life.' },
  { name: 'Career astrology', icon: 'career', note: 'Find your career direction', description: 'Thinking about a job change, career growth or starting a business? Explore the 10th house and relevant Dasha periods in your chart.' },
  { name: 'Kundali matching', icon: 'heart', note: 'Because meaningful relationships deserve understanding.', description: 'Explore marriage timing, Kundli matching and relationship compatibility through your birth charts.' },
  { name: 'Financial astrology', icon: 'finance', note: 'Explore financial themes in your birth chart', description: 'Explore the traditional significance of Jupiter, Venus and Dhan Yoga, and reflect on your financial habits and priorities.' },
  { name: 'Medical astrology', icon: 'health', note: 'A traditional lens on wellbeing', description: 'Explore wellbeing themes in your chart. This is spiritual guidance, not a diagnosis or medical treatment.' },
  { name: 'Vedic remedial astrology', icon: 'flame', note: 'Traditional remedies for everyday life', description: 'Explore mantra chanting, prayer, meditation and charity according to your beliefs.' },
  { name: 'Spiritual and karmic astrology', icon: 'lotus', note: 'Look inward, with curiosity', description: 'Reflect on recurring life themes, personal growth and your sense of purpose through a spiritual lens.' },
  { name: 'Spiritual healing', icon: 'sun', note: 'Create a little space for yourself', description: 'Make time for grounding, reflection and spiritual practices that support your personal journey.' },
] as const

type IconName = typeof services[number]['icon'] | 'arrow' | 'shield' | 'clock'

export function LandingIcon({ name, className = '' }: { name: IconName; className?: string }) {
  const paths: Record<IconName, ReactNode> = {
    chart: <><path d="M12 2 22 12 12 22 2 12Z M2 12h20M12 2v20M7 7l10 10M17 7 7 17" /><circle cx="12" cy="12" r="3" /></>,
    orbit: <><circle cx="12" cy="12" r="4" /><ellipse cx="12" cy="12" rx="11" ry="5" transform="rotate(-35 12 12)" /><path d="M12 1v2M22 10h-2M4 21l2-2" /></>,
    career: <><rect x="3" y="7" width="18" height="14" rx="2" /><path d="M8 7V4h8v3M3 12l9 3 9-3M12 13v4" /></>,
    heart: <><path d="M12 21S2 15 2 8a5 5 0 0 1 10-1A5 5 0 0 1 22 8c0 7-10 13-10 13Z" /><path d="m8 11 3 3 5-5" /></>,
    finance: <><circle cx="12" cy="12" r="10" /><path d="M8 6h8M8 10h8M10 6c6 0 6 7-2 7l7 6" /></>,
    health: <><path d="M12 21V10M12 16C3 17 2 10 3 6c6 0 10 3 9 10ZM12 12C11 5 16 2 22 3c0 6-4 10-10 9Z" /></>,
    flame: <><path d="M3 15h18c-1 5-5 7-9 7s-8-2-9-7ZM12 13c-5-2-2-5 0-11 5 5 6 9 0 11ZM1 11l2 1M21 12l2-1" /></>,
    lotus: <><path d="M12 21C5 15 5 8 12 2c7 6 7 13 0 19ZM12 21C3 21 1 13 2 8c6 1 9 5 10 13ZM12 21c9 0 11-8 10-13-6 1-9 5-10 13Z" /></>,
    sun: <><circle cx="12" cy="12" r="5" /><path d="M12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2" /></>,
    arrow: <path d="M4 12h16m-6-6 6 6-6 6" />,
    shield: <><path d="m12 2 8 3v7c0 5-8 10-8 10S4 17 4 12V5Z" /><path d="m8 11 3 3 5-5" /></>,
    clock: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
  }
  return <svg aria-hidden="true" className={`landing-icon ${className}`} fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.3" viewBox="0 0 24 24">{paths[name]}</svg>
}

// Content is visible by default. Only off-screen elements opt into the entrance effect.
function Reveal({ children, className = '' }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const element = ref.current
    if (!element || !('IntersectionObserver' in window) || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    if (element.getBoundingClientRect().top < window.innerHeight) return
    element.dataset.reveal = 'waiting'
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        element.dataset.reveal = 'visible'
        observer.disconnect()
      }
    }, { rootMargin: '0px 0px 15% 0px' }) // Start just before the section scrolls in, so no blank gap shows
    observer.observe(element)
    return () => { observer.disconnect(); delete element.dataset.reveal }
  }, [])
  return <div className={`landing-reveal ${className}`} ref={ref}>{children}</div>
}

function CelestialWheel() {
  return (
    <svg aria-hidden="true" className="landing-wheel" fill="none" viewBox="0 0 600 600">
      <circle cx="300" cy="300" r="285" /><circle cx="300" cy="300" r="270" />
      <circle cx="300" cy="300" r="224" /><circle cx="300" cy="300" r="210" />
      {Array.from({ length: 12 }, (_, index) => (
        <g key={index} transform={`rotate(${index * 30} 300 300)`}>
          <path d="M300 15v61M300 24l5 9-5 9-5-9Z" />
          <path d="m293 60 7-7 7 7-7 7Z" />
        </g>
      ))}
      <path d="M300 90 482 405H118ZM300 510 118 195h364Z" />
    </svg>
  )
}

function ServiceCarousel() {
  const viewport = useRef<HTMLDivElement>(null)

  function moveService(direction: -1 | 1) {
    const rail = viewport.current
    if (!rail || rail.children.length < 2) return
    const [first, second] = rail.children
    const step = second.getBoundingClientRect().left - first.getBoundingClientRect().left
    const end = rail.scrollWidth - rail.clientWidth
    let target = (Math.round(rail.scrollLeft / step) + direction) * step
    if (direction < 0 && rail.scrollLeft <= 1) target = end
    if (direction > 0 && rail.scrollLeft >= end - 1) target = 0
    rail.scrollTo({ left: target, behavior: 'instant' })
  }

  const cards = services.map((service) => (
    <a key={service.name} className="landing-service" href="#consultations">
      <div className="landing-service__top" data-photo={service.icon}><LandingIcon name={service.icon} /></div>
      <h3>{service.name}{'hindi' in service ? <span lang="hi"> ({service.hindi})</span> : null}</h3>
      <p className="landing-service__note">{service.note}</p>
      <p>{service.description}</p>
      <span className="landing-service__link">Explore a consultation <LandingIcon name="arrow" /></span>
    </a>
  ))
  return (
    <div className="service-carousel">
      <div className="service-arrows">
        <button type="button" aria-label="Previous service" aria-controls="service-cards" onClick={() => moveService(-1)}>
          <LandingIcon name="arrow" className="service-arrow-back" />
        </button>
        <button type="button" aria-label="Next service" aria-controls="service-cards" onClick={() => moveService(1)}>
          <LandingIcon name="arrow" />
        </button>
      </div>
      <div id="service-cards" className="services-viewport" role="group" aria-label="Astrology services" ref={viewport}>
        {cards}
      </div>
    </div>
  )
}

export function LandingIntro() {
  return (
    <>
      <section aria-labelledby="landing-heading" className="landing-hero">
        <div className="landing-hero__copy">
          <p className="landing-eyebrow"><span aria-hidden="true">✧</span> Personalised Vedic astrology</p>
          <h1 id="landing-heading">Find clarity <br />in the <em>stars.</em></h1>
          <p className="landing-hero__intro">Have questions about your career, marriage or relationships?</p>
          <p className="landing-hero__description">Explore your birth chart in a one-to-one online consultation. Bring the questions that matter most to you.</p>
          <div className="landing-actions">
            <a className="button button--primary landing-primary" href="#consultations">Talk to an astrologer <LandingIcon name="arrow" /></a>
            <a className="landing-text-link" href="#services">Explore astrology services <span aria-hidden="true">↗</span></a>
          </div>
        </div>
        <div className="landing-hero__visual">
          <div className="landing-hero__halo" aria-hidden="true" />
          <CelestialWheel />
          <span aria-hidden="true" className="landing-star landing-star--one">✦</span>
          <span aria-hidden="true" className="landing-star landing-star--two">✧</span>
          <figure className="landing-portrait">
            <img alt="Illustration of a seated astrologer reading a book" fetchPriority="high" height="500" src="/hero-portrait.webp" width="500" />
            <figcaption><a href="#our-approach">About our astrologers <LandingIcon name="arrow" /></a></figcaption>
          </figure>
        </div>
      </section>


      <section aria-labelledby="services-heading" className="landing-section" id="services">
        <Reveal className="landing-section-heading services-heading">
          <div><p className="landing-eyebrow">Astrology services</p><h2 id="services-heading">Guidance for the questions <br />that <em>matter most.</em></h2></div>
          <p>Every person has a different story, and every birth chart has its own planetary combinations. Choose a consultation that speaks to your concerns.</p>
        </Reveal>
        <ServiceCarousel />
      </section>

      <section aria-labelledby="approach-heading" className="landing-about landing-section" id="our-approach">
        <Reveal className="landing-about__visual">
          <img alt="An astrologer explains a kundali chart during a consultation" decoding="async" height="960" loading="lazy" src="/about-consultation.webp" width="960" />
          <div className="landing-about__caption"><span aria-hidden="true">✧</span><p>Ancient knowledge. <br /><em>A human connection.</em></p></div>
        </Reveal>
        <Reveal className="landing-about__copy">
          <p className="landing-eyebrow">About us</p>
          <h2 id="approach-heading">Meet the astrologers <br />behind <em>Astromaitreyi.</em></h2>
          <p>At Astromaitreyi, we offer personalised Vedic astrology consultations focused on your birth chart, planetary combinations and individual concerns.</p>
          <p>From Janam Kundli analysis to career, marriage and spiritual guidance, each conversation begins with the questions you bring.</p>
          <div className="landing-about__thought"><LandingIcon name="sun" /><p>Guidance to reflect on. <br /><strong>Choices that remain yours.</strong></p></div>
          <a className="landing-text-link" href="#consultations">Make time for your questions <LandingIcon name="arrow" /></a>
        </Reveal>
      </section>

    </>
  )
}

export function LandingClosing() {
  return (
    <>
      <section aria-labelledby="faq-heading" className="landing-faq landing-section">
        <Reveal><p className="landing-eyebrow">Before we begin</p><h2 id="faq-heading">Questions about <br /><em>your consultation.</em></h2><p>Have another question? <br /><Link className="landing-text-link" to="/contact">Get in touch <LandingIcon name="arrow" /></Link></p></Reveal>
        <Reveal className="landing-faq__list">
          <details><summary>What can I discuss in a consultation?</summary><p>You can bring questions about your birth chart, relationships, career, life transitions, traditional remedies or spiritual growth. Choose a guide whose listed expertise fits your question.</p></details>
          <details><summary>How does an online consultation work?</summary><p>Select an astrologer, choose a call type, sign in and book an available time. Normal calls happen inside the app. For Urgent and Subscription calls, your astrologer calls your saved phone number at the booked time.</p></details>
          <details><summary>What information is required for Janam Kundli analysis?</summary><p>Keep your birth date, birth time and birthplace ready, along with the questions you want to discuss. Phone consultations also need your phone number.</p></details>
          <details><summary>How much does a consultation cost?</summary><p>Choose an astrologer and select Call to see the current prices and durations. The booking summary shows the exact amount before you confirm. You can also visit our <Link to="/pricing">pricing page</Link>.</p></details>
          <details><summary>Is an exact birth time important?</summary><p>An accurate birth time helps with Ascendant calculations, house placements and certain divisional charts. If your birth time is uncertain, mention this before your consultation.</p></details>
          <details><summary>Can I discuss career changes?</summary><p>Career astrology explores the 10th house, 6th house and relevant Dasha periods. Bring questions about job changes, professional opportunities or starting a business.</p></details>
          <details><summary>What does Kundali matching explore?</summary><p>A marriage astrology consultation may examine the 7th house, Venus, Jupiter and the Navamsa chart. You can discuss compatibility, marriage timing and relationship concerns.</p></details>
          <details><summary>Are Vedic astrology remedies compulsory?</summary><p>No. Mantra chanting, meditation, prayer and charity are optional spiritual practices. Your beliefs and preferences guide your choices.</p></details>
          <details><summary>Can astrology replace medical or financial advice?</summary><p>No. Astrology and spiritual healing are for personal reflection and spiritual guidance. They do not provide medical diagnosis, treatment, financial advice or guaranteed outcomes. For health or financial decisions, consult a qualified professional.</p></details>
        </Reveal>
      </section>
      <Reveal>
        <section aria-labelledby="closing-heading" className="landing-closing">
          <LandingIcon name="lotus" />
          <p className="landing-eyebrow">A moment for yourself</p>
          <h2 id="closing-heading">The stars have a story. <br /><em>Let’s explore yours.</em></h2>
          <p>Bring your questions. We’ll make space for the conversation.</p>
          <a className="button button--primary landing-primary" href="#consultations">Book a call <LandingIcon name="arrow" /></a>
          <span className="landing-closing__star" aria-hidden="true">✦</span>
        </section>
      </Reveal>
    </>
  )
}
