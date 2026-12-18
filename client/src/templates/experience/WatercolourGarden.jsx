// Watercolour Secret Garden: a hand-painted wedding in sage, dusty rose and cream
// (pictures in /public/watercolour-garden).
//
// Opening ("Painted in"): on cream watercolour paper a wet brush sweeps across, and the paint
// blooms and bleeds into a garden gate standing open. "You are invited" appears, the couple's
// names are written in by hand, then the date and "Open Invitation". Tapping starts the music
// (if chosen) and you walk through the gate into the invitation.
//
// The invitation ("A walk through the garden"): each part of the invitation sits at a different
// spot in the same painted garden — the path (the names), the bench (when and where), the
// gazebo (the reply). Each painting washes in as you reach it, the paintings drift a little slower
// than the page and the flowers in front a little faster, so walking down the page feels like
// walking into the garden.

import { useEffect, useId, useRef, useState } from 'react'
import { EventDetails, OpenReply } from './DetailLayouts'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { names, prefersReducedMotion, galleryClass } from './shared'
import { formatDate } from '../strings'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'
import './watercolourGarden.css'

const FOLDER = 'watercolour-garden'
const asset = (file) => `${import.meta.env.BASE_URL}${FOLDER}/${file}`

// After the tap (ms): you walk through the gate, then the screen fades into the invitation
const REVEAL_AT = 900
const DONE_AT = 1700
// If the pictures are slow to load, start the opening anyway after this long (ms)
const START_ANYWAY = 2500

// Where the paint lands, in order (x, y, size, delay in s): a brush sweeping across the paper,
// then the last big blooms that fill the whole painting
const BLOOMS = [
  [180, 260, 230, 0],
  [360, 200, 250, 0.14],
  [560, 260, 260, 0.28],
  [760, 220, 250, 0.42],
  [840, 440, 260, 0.56],
  [620, 500, 280, 0.7],
  [380, 520, 280, 0.84],
  [160, 560, 260, 0.98],
  [240, 800, 270, 1.12],
  [500, 780, 290, 1.26],
  [780, 760, 280, 1.4],
  [500, 500, 760, 1.6],
]

// A painting that washes in like paint spreading on wet paper. The picture's white paper
// disappears into the page (multiply), so it looks painted straight onto it.
function PaintedScene({ src, painted, className = '', seed = 2 }) {
  const id = useId().replace(/:/g, '')
  return (
    <svg className={`wg-scene ${painted ? 'is-painted' : ''} ${className}`} viewBox="0 0 1000 1000" aria-hidden="true" focusable="false">
      <defs>
        <filter id={`${id}-bleed`} x="-20%" y="-20%" width="140%" height="140%" colorInterpolationFilters="sRGB">
          <feTurbulence type="fractalNoise" baseFrequency="0.011" numOctaves="3" seed={seed} result="noise" />
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="150" xChannelSelector="R" yChannelSelector="G" result="bled" />
          <feGaussianBlur in="bled" stdDeviation="9" />
        </filter>
        <mask id={`${id}-mask`} maskUnits="userSpaceOnUse" x="0" y="0" width="1000" height="1000">
          <g filter={`url(#${id}-bleed)`}>
            {BLOOMS.map(([cx, cy, r, d]) => (
              <circle key={`${cx}-${cy}`} className="wg-bloom" cx={cx} cy={cy} r={r / 2} style={{ '--d': `${d}s` }} />
            ))}
          </g>
        </mask>
      </defs>
      <image href={src} width="1000" height="1000" mask={`url(#${id}-mask)`} preserveAspectRatio="xMidYMid meet" />
    </svg>
  )
}

// A painting further down the page: it washes in when you reach it
function SceneOnArrival({ src, seed }) {
  const ref = useRef(null)
  const [painted, setPainted] = useState(() => typeof IntersectionObserver === 'undefined' || prefersReducedMotion())
  useEffect(() => {
    if (painted) return undefined
    const el = ref.current
    if (!el) return undefined
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setPainted(true)
        io.disconnect()
      }
    }, { threshold: 0.18 })
    io.observe(el)
    return () => io.disconnect()
  }, [painted])
  return (
    <div ref={ref} className="wg-view">
      <div className="wg-scene-wrap">
        <PaintedScene src={src} painted={painted} seed={seed} />
      </div>
      <img src={asset('foreground.webp')} alt="" aria-hidden="true" className="wg-fore" loading="lazy" />
    </div>
  )
}

// A watercolour brush stroke that paints itself across when it comes into view
function BrushStroke({ className = '' }) {
  return (
    <svg className={`wg-stroke ${className}`} viewBox="0 0 260 30" aria-hidden="true" focusable="false">
      <path pathLength="1" d="M8 18 C52 8 96 22 130 15 C164 8 206 20 252 12" />
      <circle cx="130" cy="15" r="3.2" />
    </svg>
  )
}

// The paintings drift a little slower than the page and the flowers in front a little faster
function useGardenWalk(rootRef, on) {
  useEffect(() => {
    const root = rootRef.current
    if (!on || !root || prefersReducedMotion()) return undefined
    let frame = 0
    const update = () => {
      frame = 0
      const vh = window.innerHeight || 800
      root.querySelectorAll('.wg-walk').forEach((el) => {
        const r = el.getBoundingClientRect()
        if (r.bottom < -200 || r.top > vh + 200) return
        const p = Math.max(-1, Math.min(1, (r.top + Math.min(r.height, vh) / 2 - vh / 2) / vh))
        el.style.setProperty('--p', p.toFixed(3))
      })
    }
    const ask = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    // capture: the invitation may scroll inside a box (previews) as well as the window
    window.addEventListener('scroll', ask, { capture: true, passive: true })
    window.addEventListener('resize', ask, { passive: true })
    return () => {
      window.removeEventListener('scroll', ask, { capture: true })
      window.removeEventListener('resize', ask)
      if (frame) cancelAnimationFrame(frame)
    }
  }, [rootRef, on])
}

export default function WatercolourGarden({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
  const [phase, setPhase] = useState(startOpen ? 'open' : 'closed') // closed → opening → revealing → open
  const [loaded, setLoaded] = useState(0) // how many of the opening's two pictures have loaded
  const [waited, setWaited] = useState(false)
  const timers = useRef([])
  const openBtnRef = useRef(null)
  const headingRef = useRef(null)
  const mainRef = useRef(null)
  const latin = lang === 'en'
  const { one, two } = names(invitation)
  const ready = poster || loaded >= 2 || waited
  const local = latin ? '' : 'is-local'

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  // Load the opening's pictures first, so the paint never washes in over nothing
  useEffect(() => {
    if (poster || startOpen) return undefined
    let live = true
    ;['scene-gate.webp', 'paper.webp'].forEach((f) => {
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
    const id = setTimeout(() => openBtnRef.current?.focus({ preventScroll: true }), prefersReducedMotion() ? 0 : 4500)
    return () => clearTimeout(id)
  }, [phase, poster, ready])

  useGardenWalk(mainRef, phase === 'revealing' || phase === 'open')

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

  return (
    <div className="wg-root">
      {/* ---------- Opening: the garden gate is painted in, the names are written ---------- */}
      {phase !== 'open' && (
        <div
          className={`wg-opening ${ready ? 'is-ready' : ''} ${phase !== 'closed' ? 'is-opening' : ''} ${phase === 'revealing' ? 'is-leaving' : ''}`}
          style={{ backgroundImage: `url(${asset('paper.webp')})` }}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          <div className="wg-stage" lang={lang}>
            <div className="wg-art">
              <PaintedScene src={asset('scene-gate.webp')} painted={ready} seed={3} />
            </div>
            <div className="wg-words">
              <p className={`wg-eyebrow ${local} wg-step s1`}>{guestName ? t.forGuest(guestName) : t.youAreInvited}</p>
              <p className="wg-open-names">
                <span className="wg-write w1">{one}</span>
                <span className="wg-amp wg-step s2">{t.and}</span>
                <span className="wg-write w2">{two}</span>
              </p>
              {invitation.eventDate && (
                <p className={`wg-open-date ${local} wg-step s3`}>{formatDate(invitation.eventDate, lang, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
              )}
              <button ref={openBtnRef} type="button" className="wg-open-btn wg-step s4" onClick={enter} disabled={phase !== 'closed'}>
                {t.openInvitation}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- The invitation: a walk through the garden ---------- */}
      {(phase === 'revealing' || phase === 'open') && (
        <main ref={mainRef} className={`wg-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang}>
          {/* the path: the names */}
          <section className="wg-walk wg-first">
            <SceneOnArrival src={asset('scene-path.webp')} seed={5} />
            <div className="wg-text">
              <Reveal variant="fade">{!guestNamedInLine(invitation) && <p className="wg-greeting">{guestName ? t.dear(guestName) : t.dearGuest}</p>}</Reveal>
              {invitation.blessing && (
                <Reveal variant="fade" delay={80}>
                  <p className="wg-blessing">
                    <Blessing text={invitation.blessing} />
                  </p>
                </Reveal>
              )}
              <Reveal delay={150}>
                {/* the hosts' own line replaces "together with their families" */}
                {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`wg-eyebrow ${local} mt-6`}>{t.together}</p>}
                {invitation.hostLine && <p className="wg-hostline">{invitation.hostLine}</p>}
              </Reveal>
              <h1 ref={headingRef} tabIndex={-1} className="wg-names outline-none">
                <span className="wg-name wg-write" style={{ animationDelay: '0.4s' }}>
                  <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>{one}</NameWithParents>
                </span>
                <span className="wg-amp wg-fadein" style={{ animationDelay: '1.2s' }}>
                  {t.and}
                </span>
                <span className="wg-name wg-write" style={{ animationDelay: '1.4s' }}>
                  <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>{two}</NameWithParents>
                </span>
              </h1>
              <Reveal delay={600}>
                <BrushStroke />
              </Reveal>
              <Reveal delay={800}>
                <p className="wg-message">{invitation.message || t.defaultInvite}</p>
                <InviteLine invitation={invitation} guestName={guestName} />
              </Reveal>
            </div>
          </section>

          {/* the bench: when and where */}
          <section className="wg-walk">
            <SceneOnArrival src={asset('scene-bench.webp')} seed={7} />
            <div className="wg-text wg-details">
              <EventDetails variant="printed" invitation={invitation} t={t} lang={lang} />
            </div>
          </section>

          {photos.length > 0 && (
            <section className="wg-section" aria-label={t.ourMoments}>
              <Reveal>
                <h2 className={`wg-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
                <BrushStroke className="small" />
              </Reveal>
              <div className={`wg-photos ${galleryClass(photos.length, 6)}`}>
                {photos.map((p, i) => (
                  <Reveal key={p.id} variant="fade" delay={i * 110} className="wg-photo">
                    <img src={p.url} alt="" loading="lazy" />
                  </Reveal>
                ))}
              </div>
            </section>
          )}

          {/* the gazebo: the reply */}
          <section className="wg-walk wg-last">
            <SceneOnArrival src={asset('scene-gazebo.webp')} seed={9} />
            <div className="wg-text">
              <OpenReply invitation={invitation} t={t} lang={lang} rsvp={rsvp} id="wg-rsvp-h" />
              <Reveal className="wg-closing">
                <BrushStroke className="small" />
                <p className="wg-sign">
                  {one} <span className="wg-amp">{t.and}</span> {two}
                </p>
                {guestName && (
                  <p className="mx-auto mt-4 max-w-sm text-[12px]" style={{ color: 'var(--ei-muted)' }}>
                    {t.personalNote(guestName)}
                  </p>
                )}
              </Reveal>
            </div>
          </section>
        </main>
      )}

      <MusicButton music={music} labels={t} />
    </div>
  )
}
