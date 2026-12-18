// Reflection Pool: a still, dark pool at dusk with floating rose petals, in deep green-black
// with blush and ivory (pictures in /public/reflection-pool).
//
// Opening ("A petal drops"): petals float on the still water. One petal drops onto the middle
// of the pool, rings of ripples spread out, and in the rippling water the couple's names appear
// like a reflection, wavering, then settling, still shimmering a little. Tapping starts the music
// (if chosen), one more ripple spreads and the screen fades into the invitation.
//
// The invitation: on the dark water, each part arrives with a gentle ripple, and petals float
// by at the edges.

import { useEffect, useId, useRef, useState } from 'react'
import { EventDetails, OpenReply } from './DetailLayouts'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { names, prefersReducedMotion, galleryClass } from './shared'
import { formatDate } from '../strings'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'
import './reflectionPool.css'

const FOLDER = 'reflection-pool'
const asset = (file) => `${import.meta.env.BASE_URL}${FOLDER}/${file}`

// After the tap (ms): one more ripple, then the screen fades into the invitation
const REVEAL_AT = 1100
const DONE_AT = 1900
// If the pictures are slow to load, start the opening anyway after this long (ms)
const START_ANYWAY = 2500

// Petals floating on the water: which petal picture, where, how big, how it turns
// (in the invitation they keep to the edges, away from the words)
const EDGES = [
  { n: 2, x: -3, y: 14, s: 40, r: -20, d: 16 },
  { n: 5, x: 93, y: 30, s: 36, r: 35, d: 19 },
  { n: 3, x: -3, y: 78, s: 38, r: 10, d: 17 },
  { n: 8, x: 93, y: 86, s: 34, r: -40, d: 21 },
]
const FLOATING = [
  { n: 2, x: 8, y: 18, s: 54, r: -20, d: 16 },
  { n: 5, x: 78, y: 30, s: 46, r: 35, d: 19 },
  { n: 3, x: 14, y: 74, s: 50, r: 10, d: 17 },
  { n: 8, x: 82, y: 82, s: 44, r: -40, d: 21 },
  { n: 6, x: 62, y: 12, s: 36, r: 60, d: 23 },
]

function FloatingPetals({ items = FLOATING, className = '' }) {
  return (
    <div className={`rp-floating ${className}`} aria-hidden="true">
      {items.map((p, i) => (
        <img
          key={i}
          src={asset(`petal-${p.n}.webp`)}
          alt=""
          style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.s, '--r': `${p.r}deg`, '--d': `${p.d}s`, animationDelay: `${-i * 3}s` }}
        />
      ))}
    </div>
  )
}

// Rings of ripples spreading from one point
function Ripples({ className = '' }) {
  return (
    <span className={`rp-ripples ${className}`} aria-hidden="true">
      <i />
      <i />
      <i />
      <i />
    </span>
  )
}

// The water's waver, for the reflected names: strong when the petal lands, then settling
function WaterFilter({ id, still }) {
  return (
    <svg className="rp-filter" aria-hidden="true" focusable="false" width="0" height="0">
      <filter id={id} x="-10%" y="-30%" width="120%" height="160%">
        <feTurbulence type="fractalNoise" baseFrequency="0.012 0.09" numOctaves="2" seed="4" result="noise">
          {!still && <animate attributeName="baseFrequency" dur="9s" values="0.012 0.09;0.016 0.11;0.012 0.09" repeatCount="indefinite" />}
        </feTurbulence>
        <feDisplacementMap in="SourceGraphic" in2="noise" scale={still ? 3 : 4} xChannelSelector="R" yChannelSelector="G" />
      </filter>
    </svg>
  )
}

export default function ReflectionPool({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
  const [phase, setPhase] = useState(startOpen ? 'open' : 'closed') // closed → opening → revealing → open
  const [loaded, setLoaded] = useState(0)
  const [waited, setWaited] = useState(false)
  const timers = useRef([])
  const openBtnRef = useRef(null)
  const headingRef = useRef(null)
  const latin = lang === 'en'
  const { one, two } = names(invitation)
  const ready = poster || loaded >= 2 || waited
  const local = latin ? '' : 'is-local'
  const still = poster || prefersReducedMotion()
  const filterId = `rp-water-${useId().replace(/:/g, '')}`

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  useEffect(() => {
    if (poster || startOpen) return undefined
    let live = true
    ;['water.webp', 'petal-1.webp'].forEach((f) => {
      const img = new Image()
      img.onload = img.onerror = () => live && setLoaded((n) => n + 1)
      img.src = asset(f)
    })
    const id = setTimeout(() => live && setWaited(true), START_ANYWAY)
    return () => {
      live = false
      clearTimeout(id)
    }
  }, [poster, startOpen])

  // Keyboard users land on the button once it appears; after opening, on the invitation
  useEffect(() => {
    if (poster) return undefined
    if (phase === 'open') {
      headingRef.current?.focus({ preventScroll: true })
      return undefined
    }
    if (phase !== 'closed' || !ready) return undefined
    const id = setTimeout(() => openBtnRef.current?.focus({ preventScroll: true }), prefersReducedMotion() ? 0 : 4400)
    return () => clearTimeout(id)
  }, [phase, poster, ready])

  function enter() {
    music.play() // inside the tap, so browsers allow sound
    timers.current.forEach(clearTimeout)
    if (prefersReducedMotion()) {
      setPhase('open')
      return
    }
    setPhase('opening')
    timers.current = [setTimeout(() => setPhase('revealing'), REVEAL_AT), setTimeout(() => setPhase('open'), DONE_AT)]
  }

  const photos = invitation.photos || []
  const water = { backgroundImage: `url(${asset('water.webp')})` }
  const shimmer = { filter: `url(#${filterId})` }

  return (
    <div className="rp-root">
      <WaterFilter id={filterId} still={still} />

      {/* ---------- Opening: a petal drops, the names appear in the ripples ---------- */}
      {phase !== 'open' && (
        <div
          className={`rp-opening ${ready ? 'is-ready' : ''} ${phase !== 'closed' ? 'is-opening' : ''} ${phase === 'revealing' ? 'is-leaving' : ''}`}
          style={water}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          <img src={asset('leaves.webp')} alt="" aria-hidden="true" className="rp-leaves" />
          <FloatingPetals />
          <div className="rp-stage" lang={lang}>
            <div className="rp-drop-point">
              <Ripples className="first" />
              <Ripples className="second" />
              <img src={asset('petal-1.webp')} alt="" aria-hidden="true" className="rp-falling" />
            </div>
            <p className={`rp-eyebrow ${local} rp-step s1`}>{guestName ? t.forGuest(guestName) : t.youAreInvited}</p>
            <p className="rp-open-names">
              <span style={shimmer}>{one}</span>
              <span className="rp-amp">{t.and}</span>
              <span style={shimmer}>{two}</span>
            </p>
            {invitation.eventDate && (
              <p className={`rp-open-date ${local} rp-step s3`}>{formatDate(invitation.eventDate, lang, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
            )}
            <button ref={openBtnRef} type="button" className="rp-open-btn rp-step s4" onClick={enter} disabled={phase !== 'closed'}>
              {t.openInvitation}
            </button>
          </div>
        </div>
      )}

      {/* ---------- The invitation ---------- */}
      {(phase === 'revealing' || phase === 'open') && (
        <main className={`rp-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang}>
          <section className="rp-hero" style={water}>
            <img src={asset('leaves.webp')} alt="" aria-hidden="true" className="rp-leaves" />
            <FloatingPetals items={EDGES} />
            <div className="rp-hero-body">
              <Reveal variant="fade">{!guestNamedInLine(invitation) && <p className="rp-greeting">{guestName ? t.dear(guestName) : t.dearGuest}</p>}</Reveal>
              {invitation.blessing && (
                <Reveal variant="fade" delay={80}>
                  <p className="rp-blessing">
                    <Blessing text={invitation.blessing} />
                  </p>
                </Reveal>
              )}
              <Reveal delay={150}>
                {/* the hosts' own line replaces "together with their families" */}
                {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`rp-eyebrow ${local} mt-6`}>{t.together}</p>}
                {invitation.hostLine && <p className="rp-hostline">{invitation.hostLine}</p>}
              </Reveal>
              <h1 ref={headingRef} tabIndex={-1} className="rp-names outline-none">
                <span className="rp-name" style={{ animationDelay: '0.3s' }}>
                  <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>
                    <span style={shimmer}>{one}</span>
                  </NameWithParents>
                </span>
                <span className="rp-amp rp-name" style={{ animationDelay: '0.6s' }}>
                  {t.and}
                </span>
                <span className="rp-name" style={{ animationDelay: '0.8s' }}>
                  <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>
                    <span style={shimmer}>{two}</span>
                  </NameWithParents>
                </span>
              </h1>
              <Reveal delay={700}>
                <p className="rp-message">{invitation.message || t.defaultInvite}</p>
                <InviteLine invitation={invitation} guestName={guestName} />
              </Reveal>
            </div>
          </section>

          <section className="rp-section">
            <Reveal className="rp-ring-in">
              <Ripples className="soft" />
            </Reveal>
            <EventDetails variant="icons" invitation={invitation} t={t} lang={lang} />
            <FloatingPetals items={[EDGES[1], EDGES[2]]} className="is-side" />
          </section>

          {photos.length > 0 && (
            <section className="rp-section" aria-label={t.ourMoments}>
              <Reveal>
                <h2 className={`rp-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
              </Reveal>
              <div className={`rp-photos ${galleryClass(photos.length, 6)}`}>
                {photos.map((p, i) => (
                  <Reveal key={p.id} variant="fade" delay={i * 110} className="rp-photo">
                    <img src={p.url} alt="" loading="lazy" />
                  </Reveal>
                ))}
              </div>
            </section>
          )}

          <section className="rp-section rp-last">
            <Reveal className="rp-ring-in">
              <Ripples className="soft" />
            </Reveal>
            <OpenReply invitation={invitation} t={t} lang={lang} rsvp={rsvp} id="rp-rsvp-h" />
            <Reveal className="rp-closing">
              <p className="rp-sign">
                {one} <span className="rp-amp">{t.and}</span> {two}
              </p>
              {guestName && (
                <p className="mx-auto mt-4 max-w-sm text-[12px]" style={{ color: 'var(--ei-muted)' }}>
                  {t.personalNote(guestName)}
                </p>
              )}
            </Reveal>
            <FloatingPetals items={[EDGES[3], EDGES[0]]} className="is-side" />
          </section>
        </main>
      )}

      <MusicButton music={music} labels={t} />
    </div>
  )
}
