// Tropical Vows: a vivid tropical wedding in jungle green, crimson, flame orange, hot pink and
// golden yellow on ivory (heliconia, red and pink ginger, anthurium, monstera and palm).
//
// Opening ("Into the garden"): a soft tropical garden at golden hour. Curtains of leaves and
// flowers slide in from both sides and sway; a hanging heliconia drops in from the top; petals
// drift. A card crowned with tropical flowers appears with the guest's name, the couple's names,
// the date, the venue and "Open Invitation". Tapping it starts the music (if chosen): the leaves
// sweep apart, the heliconia lifts away, petals scatter and the invitation opens.
//
// The flowers and leaves are watercolour illustration in /public/tropical-vows (transparent WebP).

import { useEffect, useRef, useState } from 'react'
import { CalendarDays, Clock, MapPin, Shirt } from 'lucide-react'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { ceremonyList, names, prefersReducedMotion, timeRange, galleryClass } from './shared'
import { formatDate } from '../strings'
import { DriftingPieces } from './floralParts'
import './tropicalVows.css'
import { Parents, InviteLine } from './Wording'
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

// "Saturday · 12 December 2026", with a small anthurium either side of the date
function DateLine({ iso, lang }) {
  if (!iso) return <p className="tv-date">—</p>
  return (
    <>
      <p className="tv-weekday">{formatDate(iso, lang, { weekday: 'long' })}</p>
      <p className="tv-date">
        <img className="tv-date-flower" src={img('anthurium')} alt="" decoding="async" />
        <span>{formatDate(iso, lang, { day: 'numeric', month: 'long', year: 'numeric' })}</span>
        <img className="tv-date-flower is-flipped" src={img('anthurium')} alt="" decoding="async" />
      </p>
    </>
  )
}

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
  const time = timeRange(invitation.eventTime, invitation.endTime, lang)
  const ceremonies = ceremonyList(invitation, lang)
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
          {!poster && <DriftingPieces srcs={PETALS} count={7} className="tv-open-drift" duration={[11, 18]} />}

          <div className="tv-curtains" aria-hidden="true">
            <span className="tv-curtain left">
              <img src={img('leaves-left')} alt="" decoding="async" />
            </span>
            <span className="tv-curtain right">
              <img src={img('leaves-right')} alt="" decoding="async" />
            </span>
            <span className="tv-heliconia">
              <img src={img('hanging-heliconia')} alt="" decoding="async" />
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
          <DriftingPieces srcs={PETALS} count={6} className="tv-invite-drift" duration={[16, 26]} />
          <section className="tv-section tv-hero">
            <img className="tv-corner tl" src={img('corner')} alt="" aria-hidden="true" decoding="async" />
            <img className="tv-corner br" src={img('corner')} alt="" aria-hidden="true" decoding="async" />
            <div className="tv-card">
              <img className="tv-crown" src={img('crown')} alt="" aria-hidden="true" decoding="async" />
              <div className="tv-card-body">
                <Reveal variant="fade">
                  {!guestNamedInLine(invitation) && <p className="tv-greeting">{guestName ? t.dear(guestName) : t.dearGuest}</p>}
                </Reveal>
                {invitation.blessing && (
                  <Reveal variant="fade" delay={80}>
                    <p className="tv-blessing">{invitation.blessing}</p>
                  </Reveal>
                )}
                <Reveal delay={150}>
                  {/* the hosts' own line replaces "together with their families" */}
                  {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`tv-eyebrow ${local} mt-6`}>{t.together}</p>}
                  {invitation.hostLine && <p className="tv-hostline">{invitation.hostLine}</p>}
                </Reveal>
                <h1 ref={headingRef} tabIndex={-1} className="tv-names outline-none">
                  <span className="tv-name" style={{ animationDelay: '0.3s' }}>
                    <Parents text={invitation.partnerOneParents} />
                    {one}
                  </span>
                  <span className="tv-amp" style={{ animationDelay: '0.6s' }}>
                    {t.and}
                  </span>
                  <span className="tv-name" style={{ animationDelay: '0.8s' }}>
                    <Parents text={invitation.partnerTwoParents} />
                    {two}
                  </span>
                </h1>
                <Reveal delay={900}>
                  <p className="tv-message">{invitation.message || t.defaultInvite}</p>
                  <InviteLine invitation={invitation} guestName={guestName} />
                </Reveal>
                <Reveal delay={1100}>
                  <span className="sr-only">{date}</span>
                  <div aria-hidden="true">
                    <DateLine iso={invitation.eventDate} lang={lang} />
                  </div>
                  {time && <p className={`tv-when ${local}`}>{time}</p>}
                  {invitation.venueName && <p className={`tv-venue ${local}`}>{invitation.venueName}</p>}
                </Reveal>
              </div>
            </div>
          </section>

          <section className="tv-section">
            <div className="tv-details">
              <Reveal className="tv-panel">
                <CalendarDays className="tv-icon" size={20} aria-hidden="true" />
                <p className={`tv-eyebrow ${local}`}>{t.when}</p>
                <p className="tv-panel-title">{date || '—'}</p>
                {time && (
                  <p className="tv-sub inline-flex items-center gap-2">
                    <Clock size={15} aria-hidden="true" /> {time}
                  </p>
                )}
              </Reveal>
              <Reveal className="tv-panel" delay={120}>
                <MapPin className="tv-icon" size={20} aria-hidden="true" />
                <p className={`tv-eyebrow ${local}`}>{t.where}</p>
                <p className="tv-panel-title">{invitation.venueName || '—'}</p>
                {invitation.address && <p className="tv-sub">{invitation.address}</p>}
                {invitation.mapUrl && (
                  <a href={invitation.mapUrl} target="_blank" rel="noopener noreferrer" className="tv-link">
                    {t.viewMap}
                  </a>
                )}
              </Reveal>
            </div>
            {invitation.dressCode && (
              <Reveal className="mt-6 text-center">
                <p className="tv-sub inline-flex items-center gap-2">
                  <Shirt size={15} aria-hidden="true" /> {t.dressCode}: {invitation.dressCode}
                </p>
              </Reveal>
            )}
          </section>

          {/* Optional: church ceremony, Poruwa ceremony, homecoming, reception… */}
          {ceremonies.length > 0 && (
            <section className="tv-section" aria-labelledby="tv-cer-h">
              <Reveal className="tv-panel">
                <img className="tv-panel-flower" src={img('anthurium')} alt="" aria-hidden="true" loading="lazy" decoding="async" />
                <h2 id="tv-cer-h" className={`tv-eyebrow ${local}`}>
                  {t.programme}
                </h2>
                <ol className="tv-ceremonies">
                  {ceremonies.map((c, i) => (
                    <li key={`${c.name}-${i}`}>
                      <p className="tv-cer-name">{c.name}</p>
                      {(c.dateText || c.timeText) && (
                        <p className="tv-cer-when">
                          {c.dateText && <span className="whitespace-nowrap">{c.dateText}</span>}
                          {c.dateText && c.timeText && ' · '}
                          {c.timeText && <span className="whitespace-nowrap">{c.timeText}</span>}
                        </p>
                      )}
                      {c.venue && <p className="tv-sub">{c.venue}</p>}
                      {c.note && <p className="tv-sub italic">{c.note}</p>}
                    </li>
                  ))}
                </ol>
              </Reveal>
            </section>
          )}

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
              <img className="tv-bouquet" src={img('bouquet')} alt="" aria-hidden="true" loading="lazy" decoding="async" />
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
              <img className="tv-sign-spray" src={img('spray')} alt="" aria-hidden="true" loading="lazy" decoding="async" />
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
