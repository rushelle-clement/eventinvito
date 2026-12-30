// Little Princess: a fairy-tale birthday in teal, pink and gold (pictures in /public/little-princess).
//
// Opening ("Sparkle reveal"): on deep teal silk, sparkles swirl in from every side and gather in
// the middle; with a soft flash the palace room appears out of them (a tall view on phones, a
// wide one on wider screens), the little princess in her gown looking out at the castle. A gold
// tiara settles above her name and age, and sparkles keep twinkling around the room.
// Tapping starts the music (if chosen) and the screen fades into the invitation.
//
// The invitation: pearl-white cards on teal silk, each crowned with pink roses, teal flowers and
// gold leaves; the tiara crowns the name.

import { useEffect, useRef, useState } from 'react'
import { EventDetails, OpenReply } from './DetailLayouts'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { prefersReducedMotion, galleryClass } from './shared'
import { InviteLine } from './Wording'
import { guestNamedInLine } from '../wording'
import { AgeMark } from './BirthdayCard'
import './littlePrincess.css'

const FOLDER = 'little-princess'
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
const SPARK_COLOURS = ['#fff6d8', '#f7c8dc', '#ffd98a', '#9fe8df', '#ffffff']

// The sparkles that swirl in and gather (fixed values, so re-renders never move them)
const SWIRL = Array.from({ length: 44 }, (_, i) => ({
  a: Math.round(seeded(i, 1) * 360),
  r: Math.round(40 + seeded(i, 2) * 45), // how far out each starts (vmax)
  s: Math.round(4 + seeded(i, 3) * 9),
  delay: (seeded(i, 4) * 0.7).toFixed(2),
  c: SPARK_COLOURS[i % SPARK_COLOURS.length],
}))

// Sparkles twinkling around the room afterwards
const TWINKLE = Array.from({ length: 16 }, (_, i) => ({
  x: Math.round(4 + seeded(i, 5) * 92),
  y: Math.round(4 + seeded(i, 6) * 88),
  s: Math.round(10 + seeded(i, 7) * 16),
  d: (2.2 + seeded(i, 8) * 2.4).toFixed(2),
  delay: (seeded(i, 9) * 3).toFixed(2),
}))

export default function LittlePrincess({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
  const [phase, setPhase] = useState(startOpen ? 'open' : 'closed') // closed → opening → revealing → open
  const [loaded, setLoaded] = useState(0)
  const [waited, setWaited] = useState(false)
  const timers = useRef([])
  const openBtnRef = useRef(null)
  const headingRef = useRef(null)
  const latin = lang === 'en'
  const local = latin ? '' : 'is-local'
  const name = invitation.celebrant || '…'
  const ready = poster || loaded >= 3 || waited

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  useEffect(() => {
    if (poster || startOpen) return undefined
    let live = true
    const wide = window.matchMedia('(min-aspect-ratio: 1/1)').matches
    ;[wide ? 'scene-wide.webp' : 'scene.webp', 'silk.webp', 'tiara.webp'].forEach((f) => {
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
  const silk = { backgroundImage: `url(${asset('silk.webp')})` }
  const scene = {
    '--lpr-scene': `url(${asset('scene.webp')})`,
    '--lpr-scene-wide': `url(${asset('scene-wide.webp')})`,
  }
  const garland = <img src={asset('garland.webp')} alt="" aria-hidden="true" className="lpr-garland" loading="lazy" />

  return (
    <div className="lpr-root">
      {/* ---------- Opening: sparkles gather, and the palace room appears ---------- */}
      {phase !== 'open' && (
        <div
          className={`lpr-opening ${ready ? 'is-ready' : ''} ${phase !== 'closed' ? 'is-opening' : ''} ${phase === 'revealing' ? 'is-leaving' : ''}`}
          style={silk}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          <div className="lpr-scene" style={scene} />
          {/* the tiara, name, age and button, together in the middle of the screen */}
          <div className="lpr-words" lang={lang}>
            <img src={asset('tiara.webp')} alt="" aria-hidden="true" className="lpr-tiara lpr-step s1" />
            <p className={`lpr-eyebrow ${local} lpr-step s2`}>{guestName ? t.forGuest(guestName) : t.youAreInvited}</p>
            <p className="lpr-open-name lpr-step s3">{name}</p>
            <div className="lpr-step s4">
              <AgeMark age={invitation.age} t={t} latin={latin} className="lpr-open-age" />
            </div>
            <button ref={openBtnRef} type="button" className="lpr-open-btn lpr-step s5" onClick={enter} disabled={phase !== 'closed'}>
              {t.openInvitation}
            </button>
          </div>
          <div className="lpr-twinkles" aria-hidden="true">
            {TWINKLE.map((p, i) => (
              <span key={i} style={{ left: `${p.x}%`, top: `${p.y}%`, width: p.s, height: p.s, '--d': `${p.d}s`, '--delay': `${(Number(p.delay) + 2.6).toFixed(2)}s` }} />
            ))}
          </div>
          {/* the swirl of sparkles, and the flash as they meet */}
          <div className="lpr-swirl" aria-hidden="true">
            {SWIRL.map((p, i) => (
              <span
                key={i}
                style={{ width: p.s, height: p.s, color: p.c, '--a': `${p.a}deg`, '--r': `${p.r}vmax`, '--delay': `${p.delay}s` }}
              />
            ))}
          </div>
          <span className="lpr-flash" aria-hidden="true" />
        </div>
      )}

      {/* ---------- The invitation: pearl cards on teal silk ---------- */}
      {(phase === 'revealing' || phase === 'open') && (
        <main className={`lpr-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang} style={silk}>
          <section className="lpr-card lpr-hero">
            {garland}
            <Reveal variant="fade">
              {!guestNamedInLine(invitation) && <p className={`lpr-greeting ${local}`}>{guestName ? t.dear(guestName) : t.together}</p>}
              {invitation.hostLine && <p className="lpr-hostline">{invitation.hostLine}</p>}
              <p className={`lpr-eyebrow ${local}`}>{t.bdayJoin}</p>
            </Reveal>
            <Reveal delay={150} variant="scale">
              <img src={asset('tiara.webp')} alt="" aria-hidden="true" className="lpr-hero-tiara" loading="lazy" />
            </Reveal>
            <h1 ref={headingRef} tabIndex={-1} className="lpr-name outline-none">
              {name}
            </h1>
            <Reveal delay={300} variant="scale">
              <AgeMark age={invitation.age} t={t} latin={latin} className="lpr-age" />
            </Reveal>
            <Reveal delay={500}>
              <span className="lpr-rule" aria-hidden="true" />
              <p className="lpr-message">{invitation.message || t.defaultInvite}</p>
              <InviteLine invitation={invitation} guestName={guestName} />
            </Reveal>
          </section>

          {photos.length > 0 && (
            <section className="lpr-card" aria-label={t.ourMoments}>
              {garland}
              <Reveal>
                <h2 className={`lpr-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
                <span className="lpr-rule" aria-hidden="true" />
              </Reveal>
              <div className={`lpr-photos ${galleryClass(photos.length, 4)}`}>
                {photos.map((p, i) => (
                  <Reveal key={p.id} variant="scale" delay={(i % 4) * 110} className="lpr-photo">
                    <img src={p.url} alt="" loading="lazy" />
                  </Reveal>
                ))}
              </div>
            </section>
          )}

          <section className="lpr-card">
            {garland}
            <EventDetails variant="bigdate" invitation={invitation} t={t} lang={lang} />
          </section>

          <section className="lpr-card lpr-last" aria-labelledby="lpr-rsvp-h">
            {garland}
            <OpenReply invitation={invitation} t={t} lang={lang} rsvp={rsvp} id="lpr-rsvp-h" />
            <Reveal className="lpr-closing">
              <span className="lpr-rule" aria-hidden="true" />
              <p className="lpr-signoff">{t.bdaySignoff}</p>
              <p className="lpr-sign">{name}</p>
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
