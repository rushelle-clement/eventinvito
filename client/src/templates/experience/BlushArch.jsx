// Blush Arch: a soft watercolour wedding in blush and sage (pictures in /public/blush-arch).
//
// Opening ("A curtain of petals"): the screen starts covered in a shower of watercolour rose
// petals. The curtain parts to either side, and behind it is a painted stone arch hung with
// blush roses (a tall arch on phones, a wide one on wider screens). The bride and groom stand
// under it, loose petals drift down, and the names are written inside the arch.
// Tapping starts the music (if chosen) and the screen fades into the invitation.
//
// The invitation: blush watercolour paper, an arch-topped card for the names, and soft cards
// each crowned with a painted rose garland; the couple appears again at the sign-off.

import { useEffect, useRef, useState } from 'react'
import { EventDetails, OpenReply } from './DetailLayouts'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { names, prefersReducedMotion, galleryClass } from './shared'
import { formatDate } from '../strings'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'
import './blushArch.css'

const FOLDER = 'blush-arch'
const asset = (file) => `${import.meta.env.BASE_URL}${FOLDER}/${file}`

// After the tap (ms): the screen fades into the invitation
const REVEAL_AT = 700
const DONE_AT = 1500
// If the pictures are slow to load, start the opening anyway after this long (ms)
const START_ANYWAY = 2500

// Loose petals drifting down in the opening. Fixed values, so re-renders never move them.
const FALLING = [
  { n: 1, x: 8, d: 11, w: 34, delay: 0 },
  { n: 4, x: 22, d: 14, w: 26, delay: 3.5 },
  { n: 6, x: 36, d: 12, w: 30, delay: 7 },
  { n: 2, x: 52, d: 15, w: 24, delay: 1.5 },
  { n: 9, x: 66, d: 13, w: 32, delay: 5 },
  { n: 7, x: 80, d: 11.5, w: 26, delay: 2.5 },
  { n: 11, x: 92, d: 14.5, w: 30, delay: 8 },
  { n: 3, x: 44, d: 16, w: 22, delay: 10 },
]

export default function BlushArch({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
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
    ;[wide ? 'arch-wide.webp' : 'arch.webp', 'curtain.webp', 'couple.webp'].forEach((f) => {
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
    const id = setTimeout(() => openBtnRef.current?.focus({ preventScroll: true }), prefersReducedMotion() ? 0 : 3800)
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
  const paper = { backgroundImage: `url(${asset('paper.webp')})` }
  const scene = {
    '--ba-arch': `url(${asset('arch.webp')})`,
    '--ba-arch-wide': `url(${asset('arch-wide.webp')})`,
  }
  const curtain = { backgroundImage: `url(${asset('curtain.webp')})` }
  const garland = <img src={asset('garland.webp')} alt="" aria-hidden="true" className="ba-garland" loading="lazy" />

  return (
    <div className="ba-root">
      {/* ---------- Opening: the petal curtain parts on the rose arch ---------- */}
      {phase !== 'open' && (
        <div
          className={`ba-opening ${ready ? 'is-ready' : ''} ${phase !== 'closed' ? 'is-opening' : ''} ${phase === 'revealing' ? 'is-leaving' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          <div className="ba-scene" style={scene}>
            <div className="ba-words" lang={lang}>
              <p className={`ba-eyebrow ${local} ba-step s1`}>{guestName ? t.forGuest(guestName) : t.youAreInvited}</p>
              <p className="ba-open-names">
                <span className="ba-step s2">{one}</span>
                <span className="ba-amp ba-step s3">{t.and}</span>
                <span className="ba-step s4">{two}</span>
              </p>
              {invitation.eventDate && (
                <p className={`ba-open-date ${local} ba-step s5`}>
                  {formatDate(invitation.eventDate, lang, { day: 'numeric', month: 'long', year: 'numeric' })}
                </p>
              )}
              <button ref={openBtnRef} type="button" className="ba-open-btn ba-step s6" onClick={enter} disabled={phase !== 'closed'}>
                {t.openInvitation}
              </button>
            </div>
            <img src={asset('couple.webp')} alt="" aria-hidden="true" className="ba-couple" />
          </div>
          <div className="ba-fall" aria-hidden="true">
            {FALLING.map((p) => (
              <img
                key={p.n}
                src={asset(`petal-${p.n}.webp`)}
                alt=""
                style={{ left: `${p.x}%`, width: `${p.w}px`, '--d': `${p.d}s`, '--delay': `${p.delay + 1.4}s` }}
              />
            ))}
          </div>
          {/* the curtain of petals, in two halves that drift apart */}
          <div className="ba-curtain left" style={curtain} aria-hidden="true" />
          <div className="ba-curtain right" style={curtain} aria-hidden="true" />
        </div>
      )}

      {/* ---------- The invitation: soft cards on blush watercolour paper ---------- */}
      {(phase === 'revealing' || phase === 'open') && (
        <main className={`ba-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang} style={paper}>
          <section className="ba-card ba-hero">
            {garland}
            <Reveal variant="fade">{!guestNamedInLine(invitation) && <p className="ba-greeting">{guestName ? t.dear(guestName) : t.dearGuest}</p>}</Reveal>
            {invitation.blessing && (
              <Reveal variant="fade" delay={80}>
                <p className="ba-blessing">
                  <Blessing text={invitation.blessing} />
                </p>
              </Reveal>
            )}
            <Reveal delay={150}>
              {/* the hosts' own line replaces "together with their families" */}
              {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`ba-eyebrow ${local} mt-5`}>{t.together}</p>}
              {invitation.hostLine && <p className="ba-hostline">{invitation.hostLine}</p>}
            </Reveal>
            <h1 ref={headingRef} tabIndex={-1} className="ba-names outline-none">
              <span className="ba-name" style={{ animationDelay: '0.3s' }}>
                <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>
                  {one}
                </NameWithParents>
              </span>
              <span className="ba-amp ba-name" style={{ animationDelay: '0.6s' }}>
                {t.and}
              </span>
              <span className="ba-name" style={{ animationDelay: '0.8s' }}>
                <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>
                  {two}
                </NameWithParents>
              </span>
            </h1>
            <Reveal delay={700}>
              <span className="ba-rule" aria-hidden="true" />
              <p className="ba-message">{invitation.message || t.defaultInvite}</p>
              <InviteLine invitation={invitation} guestName={guestName} />
            </Reveal>
          </section>

          <section className="ba-card">
            {garland}
            <EventDetails variant="printed" invitation={invitation} t={t} lang={lang} />
          </section>

          {photos.length > 0 && (
            <section className="ba-card" aria-label={t.ourMoments}>
              {garland}
              <Reveal>
                <h2 className={`ba-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
                <span className="ba-rule" aria-hidden="true" />
              </Reveal>
              <div className={`ba-photos ${galleryClass(photos.length, 6)}`}>
                {photos.map((p, i) => (
                  <Reveal key={p.id} variant="fade" delay={i * 110} className="ba-photo">
                    <img src={p.url} alt="" loading="lazy" />
                  </Reveal>
                ))}
              </div>
            </section>
          )}

          <section className="ba-card ba-last">
            {garland}
            <OpenReply invitation={invitation} t={t} lang={lang} rsvp={rsvp} id="ba-rsvp-h" />
            <Reveal className="ba-closing">
              <img src={asset('couple.webp')} alt="" aria-hidden="true" className="ba-sign-couple" loading="lazy" />
              <p className="ba-sign">
                {one} <span className="ba-amp">{t.and}</span> {two}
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
