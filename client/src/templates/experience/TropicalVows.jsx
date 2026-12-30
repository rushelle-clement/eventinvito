// Tropical Vows: a vivid tropical wedding in jungle green, crimson, flame orange, hot pink and
// golden yellow on ivory (heliconia, red and pink ginger, anthurium, monstera and palm).
//
// Opening ("Into the garden"): a soft tropical garden at golden hour. Curtains of leaves and
// flowers slide in from both sides and sway; a few petals drift. A card crowned with tropical
// flowers appears with the guest's name, the couple's names, the date, the venue and "Open
// Invitation". Tapping it starts the music (if chosen): the leaves sweep apart, petals scatter
// and the invitation opens.
//
// The invitation: ivory cards over the soft tropical garden (it stays put as guests scroll), one
// flower crown on the names card, and all the details together in one card.
//
// The flowers and leaves are watercolour illustration in /public/tropical-vows (transparent WebP).

import { useEffect, useRef, useState } from 'react'
import Reveal from './Reveal'
import { EventDetails } from './DetailLayouts'
import MusicButton from './MusicButton'
import { names, prefersReducedMotion, galleryClass } from './shared'
import { formatDate } from '../strings'
import { DriftingPieces } from './floralParts'
import './tropicalVows.css'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'

const DONE_AT = 1300
const ART = `${import.meta.env.BASE_URL}tropical-vows/`
const img = (name) => `${ART}${name}.webp`
const PETALS = [1, 2, 3, 4].map((n) => img(`petal-${n}`))

// Petals thrown outward when the leaves part: [angle°, distance (vmin), which petal, delay s]
const SCATTER = [
  [-150, 52, 1, 0],
  [-110, 46, 3, 0.05],
  [-70, 50, 2, 0.02],
  [-30, 48, 4, 0.08],
  [10, 54, 1, 0.04],
  [50, 46, 3, 0.1],
  [95, 50, 2, 0.06],
  [140, 48, 4, 0.03],
  [180, 52, 3, 0.09],
]

// ---------- the design ----------

export default function TropicalVows({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
  const [phase, setPhase] = useState(startOpen ? 'open' : 'closed') // closed → revealing → open
  const timers = useRef([])
  const openBtnRef = useRef(null)
  const headingRef = useRef(null)
  const latin = lang === 'en'
  const { one, two } = names(invitation)

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  // Keyboard users land on the button once it appears; after opening, on the invitation
  useEffect(() => {
    if (poster) return undefined
    if (phase === 'open') {
      headingRef.current?.focus({ preventScroll: true })
      return undefined
    }
    if (phase !== 'closed') return undefined
    const delay = prefersReducedMotion() ? 0 : 4600
    const id = setTimeout(() => openBtnRef.current?.focus({ preventScroll: true }), delay)
    return () => clearTimeout(id)
  }, [phase, poster])

  function enter() {
    music.play() // inside the tap, so browsers allow sound
    timers.current.forEach(clearTimeout)
    if (prefersReducedMotion()) {
      setPhase('open')
      return
    }
    setPhase('revealing')
    timers.current = [setTimeout(() => setPhase('open'), DONE_AT)]
  }

  const date = formatDate(invitation.eventDate, lang)
  const photos = invitation.photos || []
  const local = latin ? '' : 'is-local'

  return (
    <>
      {/* ---------- Opening: into the tropical garden ---------- */}
      {phase !== 'open' && (
        <div className={`tv-opening ${phase === 'revealing' ? 'is-leaving' : ''}`} role="dialog" aria-modal="true" aria-label={t.openInvitation}>
          <div className="tv-bg" aria-hidden="true">
            <picture>
              <source media="(min-aspect-ratio: 1/1)" srcSet={img('bg-wide')} />
              <img src={img('bg-tall')} alt="" decoding="async" />
            </picture>
          </div>
          <span className="tv-glow" aria-hidden="true" />
          {!poster && <DriftingPieces srcs={PETALS} count={4} className="tv-open-drift" duration={[12, 19]} />}

          <div className="tv-curtains" aria-hidden="true">
            <span className="tv-curtain left">
              <img src={img('leaves-left')} alt="" decoding="async" />
            </span>
            <span className="tv-curtain right">
              <img src={img('leaves-right')} alt="" decoding="async" />
            </span>
          </div>

          <div className="tv-scatter" aria-hidden="true">
            {SCATTER.map(([angle, dist, n, delay], i) => (
              <span key={i} style={{ '--a': `${angle}deg`, '--r': `calc(${dist} * var(--ei-vmin, 1vmin))`, '--dl': `${delay}s` }}>
                <img src={img(`petal-${n}`)} alt="" decoding="async" />
              </span>
            ))}
          </div>

          <div className="tv-open-card">
            <img className="tv-crown" src={img('crown')} alt="" aria-hidden="true" decoding="async" />
            <div className="tv-open-text" lang={lang}>
              <p className={`tv-eyebrow ${local} tv-step s1`}>{guestName ? t.forGuest(guestName) : t.youAreInvited}</p>
              <p className="tv-open-names tv-step s2">
                <span>{one}</span>
                <span className="tv-amp">{t.and}</span>
                <span>{two}</span>
              </p>
              <p className={`tv-open-date ${local} tv-step s3`}>{date}</p>
              {invitation.venueName && <p className={`tv-open-venue ${local} tv-step s4`}>{invitation.venueName}</p>}
              <button ref={openBtnRef} type="button" className="tv-open-btn tv-step s5" onClick={enter} disabled={phase !== 'closed'}>
                {t.openInvitation}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- The invitation ---------- */}
      {phase !== 'closed' && (
        <main className={`tv-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang}>
          {/* the garden at golden hour behind the cards, staying in place as guests scroll */}
          <div className="tv-invite-bg" aria-hidden="true">
            <picture>
              <source media="(min-aspect-ratio: 1/1)" srcSet={img('bg-wide')} />
              <img src={img('bg-tall')} alt="" decoding="async" />
            </picture>
          </div>
          <section className="tv-section tv-hero">
            <div className="tv-card">
              <img className="tv-crown" src={img('crown')} alt="" aria-hidden="true" decoding="async" />
              <div className="tv-card-body">
                <Reveal variant="fade">
                  {!guestNamedInLine(invitation) && <p className="tv-greeting">{guestName ? t.dear(guestName) : t.dearGuest}</p>}
                </Reveal>
                {invitation.blessing && (
                  <Reveal variant="fade" delay={80}>
                    <p className="tv-blessing"><Blessing text={invitation.blessing} /></p>
                  </Reveal>
                )}
                <Reveal delay={150}>
                  {/* the hosts' own line replaces "together with their families" */}
                  {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`tv-eyebrow ${local} mt-6`}>{t.together}</p>}
                  {invitation.hostLine && <p className="tv-hostline">{invitation.hostLine}</p>}
                </Reveal>
                <h1 ref={headingRef} tabIndex={-1} className="tv-names outline-none">
                  <span className="tv-name" style={{ animationDelay: '0.3s' }}>
                    <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>{one}</NameWithParents>
                  </span>
                  <span className="tv-amp" style={{ animationDelay: '0.6s' }}>
                    {t.and}
                  </span>
                  <span className="tv-name" style={{ animationDelay: '0.8s' }}>
                    <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>{two}</NameWithParents>
                  </span>
                </h1>
                <Reveal delay={900}>
                  <p className="tv-message">{invitation.message || t.defaultInvite}</p>
                  <InviteLine invitation={invitation} guestName={guestName} />
                </Reveal>
              </div>
            </div>
          </section>

          {/* the date, time, venue, dress code and celebrations together, in one card */}
          <section className="tv-section">
            <div className="tv-panel tv-all">
              <EventDetails variant="timeline" invitation={invitation} t={t} lang={lang} />
            </div>
          </section>

          {photos.length > 0 && (
            <section className="tv-section" aria-label={t.ourMoments}>
              <Reveal>
                <h2 className={`tv-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
              </Reveal>
              <div className={`tv-photos ${galleryClass(photos.length, 6)}`}>
                {photos.map((p, i) => (
                  <Reveal key={p.id} variant="scale" delay={i * 100} className="tv-photo">
                    <img src={p.url} alt="" loading="lazy" />
                  </Reveal>
                ))}
              </div>
            </section>
          )}

          <section className="tv-section tv-last" aria-labelledby="tv-rsvp-h">
            <Reveal className="tv-panel tv-rsvp">
              <p className={`tv-eyebrow ${local}`}>{t.kindlyReply}</p>
              <h2 id="tv-rsvp-h" className="tv-panel-title big">
                {t.rsvpPrompt}
              </h2>
              {invitation.rsvpDeadline && <p className="tv-sub">{t.rsvpBy(formatDate(invitation.rsvpDeadline, lang, { day: 'numeric', month: 'long', year: 'numeric' }))}</p>}
              <div className="mx-auto max-w-md">{rsvp}</div>
            </Reveal>
            <Reveal className="mt-12 text-center">
              <p className="tv-sign">
                {one} {t.and} {two}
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
    </>
  )
}
