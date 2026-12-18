// Crimson Rose Path: a deep red and gold garden wedding (pictures in /public/rose-path).
//
// Opening ("Petals scatter"): the screen starts as burgundy velvet strewn with red rose petals.
// A breeze carries the petals away across the screen, the velvet melts into a rose garden at
// golden hour (a tall view on phones, a wide one on wider screens), with a stone path lined by
// crimson roses and glowing lanterns, and the names are written in the warm sky above it.
// Tapping starts the music (if chosen) and the screen fades into the invitation.
//
// The invitation: ivory cards with fine gold frames on burgundy rose-damask velvet, each crowned
// with a garland of crimson roses and gold leaves; between them the rose garden melts out of
// the velvet across the full width.

import { useEffect, useRef, useState } from 'react'
import { EventDetails, OpenReply } from './DetailLayouts'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { names, prefersReducedMotion, galleryClass } from './shared'
import { formatDate } from '../strings'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'
import './rosePath.css'

const FOLDER = 'rose-path'
const asset = (file) => `${import.meta.env.BASE_URL}${FOLDER}/${file}`

// After the tap (ms): the screen fades into the invitation
const REVEAL_AT = 700
const DONE_AT = 1500
// If the pictures are slow to load, start the opening anyway after this long (ms)
const START_ANYWAY = 2500

function seeded(i, k) {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}

// The petals strewn over the velvet. Fixed values, so re-renders never move them. Each is
// blown away by the breeze, the ones on the left first.
const STREWN = Array.from({ length: 46 }, (_, i) => {
  const x = (i % 7) * 15 + seeded(i, 1) * 15 - 6
  const y = Math.floor(i / 7) * 15 + seeded(i, 2) * 14 - 6
  return {
    n: 1 + (i % 12),
    x,
    y,
    w: Math.round(56 + seeded(i, 3) * 70),
    r: Math.round(seeded(i, 4) * 360),
    delay: (0.5 + (x / 100) * 0.9 + seeded(i, 5) * 0.35).toFixed(2),
    dx: Math.round(70 + seeded(i, 6) * 60),
    dy: Math.round(-25 - seeded(i, 7) * 45),
    spin: Math.round(200 + seeded(i, 8) * 260),
  }
})

// A few petals that keep drifting over the garden afterwards
const DRIFT = [
  { n: 3, y: 12, d: 13, w: 26, delay: 0 },
  { n: 7, y: 34, d: 16, w: 22, delay: 4 },
  { n: 10, y: 22, d: 14, w: 30, delay: 8 },
  { n: 1, y: 48, d: 17, w: 24, delay: 2 },
  { n: 12, y: 6, d: 15, w: 20, delay: 11 },
]

export default function RosePath({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
  const [phase, setPhase] = useState(startOpen ? 'open' : 'closed') // closed → opening → revealing → open
  const [loaded, setLoaded] = useState(0)
  const [waited, setWaited] = useState(false)
  const timers = useRef([])
  const openBtnRef = useRef(null)
  const headingRef = useRef(null)
  const latin = lang === 'en'
  const { one, two } = names(invitation)
  const ready = poster || loaded >= 3 || waited
  const local = latin ? '' : 'is-local'

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  useEffect(() => {
    if (poster || startOpen) return undefined
    let live = true
    const wide = window.matchMedia('(min-aspect-ratio: 1/1)').matches
    ;[wide ? 'path-wide.webp' : 'path.webp', 'velvet.webp', 'petal-1.webp'].forEach((f) => {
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
    const id = setTimeout(() => openBtnRef.current?.focus({ preventScroll: true }), prefersReducedMotion() ? 0 : 4200)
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
  const velvet = { backgroundImage: `url(${asset('velvet.webp')})` }
  const scene = {
    '--cr-path': `url(${asset('path.webp')})`,
    '--cr-path-wide': `url(${asset('path-wide.webp')})`,
  }
  const garland = <img src={asset('garland.webp')} alt="" aria-hidden="true" className="cr-garland" loading="lazy" />
  // the rose garden melting out of the velvet between the cards, so it carries on as guests scroll
  const banner = (name) => (
    <Reveal variant="fade" className="cr-banner">
      <img src={asset(`banner-${name}.webp`)} alt="" aria-hidden="true" loading="lazy" />
    </Reveal>
  )

  return (
    <div className="cr-root">
      {/* ---------- Opening: the petals blow away and the rose garden appears ---------- */}
      {phase !== 'open' && (
        <div
          className={`cr-opening ${ready ? 'is-ready' : ''} ${phase !== 'closed' ? 'is-opening' : ''} ${phase === 'revealing' ? 'is-leaving' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          <div className="cr-scene" style={scene}>
            <span className="cr-glow" aria-hidden="true" />
            <div className="cr-words" lang={lang}>
              <p className={`cr-eyebrow ${local} cr-step s1`}>{guestName ? t.forGuest(guestName) : t.youAreInvited}</p>
              <p className="cr-open-names">
                <span className="cr-step s2">{one}</span>
                <span className="cr-amp cr-step s3">{t.and}</span>
                <span className="cr-step s4">{two}</span>
              </p>
              <span className="cr-rule cr-step s5" aria-hidden="true" />
              {invitation.eventDate && (
                <p className={`cr-open-date ${local} cr-step s5`}>
                  {formatDate(invitation.eventDate, lang, { day: 'numeric', month: 'long', year: 'numeric' })}
                </p>
              )}
              <button ref={openBtnRef} type="button" className="cr-open-btn cr-step s6" onClick={enter} disabled={phase !== 'closed'}>
                {t.openInvitation}
              </button>
            </div>
          </div>
          <div className="cr-drift" aria-hidden="true">
            {DRIFT.map((p) => (
              <img
                key={p.n}
                src={asset(`petal-${p.n}.webp`)}
                alt=""
                style={{ top: `${p.y}%`, width: `${p.w}px`, '--d': `${p.d}s`, '--delay': `${p.delay + 2.6}s` }}
              />
            ))}
          </div>
          {/* burgundy velvet strewn with petals, which the breeze carries away */}
          <div className="cr-cover" style={velvet} aria-hidden="true" />
          <div className="cr-strewn" aria-hidden="true">
            {STREWN.map((p, i) => (
              <img
                key={i}
                src={asset(`petal-${p.n}.webp`)}
                alt=""
                style={{
                  left: `${p.x}%`,
                  top: `${p.y}%`,
                  width: `${p.w}px`,
                  '--r': `${p.r}deg`,
                  '--dx': `${p.dx}vw`,
                  '--dy': `${p.dy}vh`,
                  '--spin': `${p.spin}deg`,
                  '--delay': `${p.delay}s`,
                }}
              />
            ))}
          </div>
        </div>
      )}

      {/* ---------- The invitation: ivory cards on burgundy velvet ---------- */}
      {(phase === 'revealing' || phase === 'open') && (
        <main className={`cr-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang} style={velvet}>
          <section className="cr-card cr-hero">
            {garland}
            <Reveal variant="fade">{!guestNamedInLine(invitation) && <p className="cr-greeting">{guestName ? t.dear(guestName) : t.dearGuest}</p>}</Reveal>
            {invitation.blessing && (
              <Reveal variant="fade" delay={80}>
                <p className="cr-blessing">
                  <Blessing text={invitation.blessing} />
                </p>
              </Reveal>
            )}
            <Reveal delay={150}>
              {/* the hosts' own line replaces "together with their families" */}
              {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`cr-eyebrow ${local} mt-5`}>{t.together}</p>}
              {invitation.hostLine && <p className="cr-hostline">{invitation.hostLine}</p>}
            </Reveal>
            <h1 ref={headingRef} tabIndex={-1} className="cr-names outline-none">
              <span className="cr-name" style={{ animationDelay: '0.3s' }}>
                <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>
                  {one}
                </NameWithParents>
              </span>
              <span className="cr-amp cr-name" style={{ animationDelay: '0.6s' }}>
                {t.and}
              </span>
              <span className="cr-name" style={{ animationDelay: '0.8s' }}>
                <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>
                  {two}
                </NameWithParents>
              </span>
            </h1>
            <Reveal delay={700}>
              <span className="cr-rule" aria-hidden="true" />
              <p className="cr-message">{invitation.message || t.defaultInvite}</p>
              <InviteLine invitation={invitation} guestName={guestName} />
            </Reveal>
          </section>

          {banner('path')}

          <section className="cr-card">
            {garland}
            <EventDetails variant="printed" invitation={invitation} t={t} lang={lang} />
          </section>

          {banner('lantern-left')}

          {photos.length > 0 && (
            <section className="cr-card" aria-label={t.ourMoments}>
              {garland}
              <Reveal>
                <h2 className={`cr-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
                <span className="cr-rule" aria-hidden="true" />
              </Reveal>
              <div className={`cr-photos ${galleryClass(photos.length, 6)}`}>
                {photos.map((p, i) => (
                  <Reveal key={p.id} variant="fade" delay={i * 110} className="cr-photo">
                    <img src={p.url} alt="" loading="lazy" />
                  </Reveal>
                ))}
              </div>
            </section>
          )}

          {photos.length > 0 && banner('lantern-right')}

          <section className="cr-card cr-last">
            {garland}
            <OpenReply invitation={invitation} t={t} lang={lang} rsvp={rsvp} id="cr-rsvp-h" />
            <Reveal className="cr-closing">
              <span className="cr-rule" aria-hidden="true" />
              <p className="cr-sign">
                {one} <span className="cr-amp">{t.and}</span> {two}
              </p>
              {guestName && (
                <p className="mx-auto mt-4 max-w-sm text-[12px]" style={{ color: 'var(--ei-muted)' }}>
                  {t.personalNote(guestName)}
                </p>
              )}
            </Reveal>
          </section>
        </main>
      )}

      <MusicButton music={music} labels={t} />
    </div>
  )
}
