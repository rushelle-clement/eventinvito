// Blossom Wreath: a quiet, elegant pastel wedding in three colours only — blush, cream and sage
// (peonies, garden roses, ranunculus, sweet peas and eucalyptus) on cream paper.
//
// Opening ("The wreath"): cream paper fades in and a wreath of flowers paints itself around the
// circle, like a brush going round. The couple's names and the date appear in the middle, and
// "Open Invitation" waits below; a few blush and cream petals drift. Tapping it starts the music
// (if chosen): the wreath opens out and fades, petals scatter, and the invitation opens.
//
// The flowers are watercolour illustration in /public/pastel-bloom (transparent WebP), shared with
// the Flower Wall birthday design; this design uses the calm "-blush" versions (the blue and lilac
// flowers turned to blush) and the cream paper.

import { useEffect, useRef, useState } from 'react'
import { CalendarDays, Clock, MapPin, Shirt } from 'lucide-react'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { ceremonyList, names, prefersReducedMotion, timeRange, galleryClass } from './shared'
import { formatDate } from '../strings'
import { DriftingPieces } from './floralParts'
import './blossomWreath.css'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'

const DONE_AT = 1300
const ART = `${import.meta.env.BASE_URL}pastel-bloom/`
const img = (name) => `${ART}${name}.webp`
const PETALS = ['petal-1', 'petal-cream', 'petal-1', 'petal-cream'].map(img)

// Petals thrown outward when the wreath opens: [angle°, distance (vmin), which petal, delay s]
const SCATTER = [
  [-150, 50, 'petal-1', 0],
  [-105, 46, 'petal-cream', 0.05],
  [-65, 52, 'petal-1', 0.02],
  [-25, 48, 'petal-cream', 0.08],
  [15, 54, 'petal-1', 0.04],
  [55, 46, 'petal-cream', 0.1],
  [100, 50, 'petal-1', 0.06],
  [145, 48, 'petal-cream', 0.03],
  [185, 52, 'petal-1', 0.09],
]

// ---------- the design ----------

export default function BlossomWreath({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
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
    const delay = prefersReducedMotion() ? 0 : 3900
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
      {/* ---------- Opening: the wreath ---------- */}
      {phase !== 'open' && (
        <div className={`bw-opening ${phase === 'revealing' ? 'is-leaving' : ''}`} role="dialog" aria-modal="true" aria-label={t.openInvitation}>
          <div className="bw-bg" aria-hidden="true">
            <picture>
              <source media="(min-aspect-ratio: 1/1)" srcSet={img('bg-wide-cream')} />
              <img src={img('bg-tall-cream')} alt="" decoding="async" />
            </picture>
          </div>
          {!poster && <DriftingPieces srcs={PETALS} count={8} className="bw-open-drift" duration={[12, 20]} />}

          <p className={`bw-eyebrow bw-open-guest ${local} bw-step s1`} lang={lang}>
            {guestName ? t.forGuest(guestName) : t.youAreInvited}
          </p>

          <div className="bw-wreath-wrap">
            <span className="bw-wreath-glow" aria-hidden="true" />
            <img className="bw-wreath" src={img('wreath-blush')} alt="" aria-hidden="true" decoding="async" />
            <div className="bw-centre" lang={lang}>
              <p className="bw-open-names bw-step s2">
                <span>{one}</span>
                <span className="bw-amp">{t.and}</span>
                <span>{two}</span>
              </p>
              <p className={`bw-open-date ${local} bw-step s3`}>{invitation.eventDate ? formatDate(invitation.eventDate, lang, { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}</p>
            </div>
          </div>

          <div className="bw-open-foot" lang={lang}>
            {invitation.venueName && <p className={`bw-open-venue ${local} bw-step s4`}>{invitation.venueName}</p>}
            <button ref={openBtnRef} type="button" className="bw-open-btn bw-step s5" onClick={enter} disabled={phase !== 'closed'}>
              {t.openInvitation}
            </button>
          </div>

          <div className="bw-scatter" aria-hidden="true">
            {SCATTER.map(([angle, dist, n, delay], i) => (
              <span key={i} style={{ '--a': `${angle}deg`, '--r': `calc(${dist} * var(--ei-vmin, 1vmin))`, '--dl': `${delay}s` }}>
                <img src={img(n)} alt="" decoding="async" />
              </span>
            ))}
          </div>
        </div>
      )}

      {/* ---------- The invitation ---------- */}
      {phase !== 'closed' && (
        <main className={`bw-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang}>
          <DriftingPieces srcs={PETALS} count={6} className="bw-invite-drift" duration={[16, 26]} />
          <section className="bw-section bw-hero">
            <img className="bw-corner tl" src={img('corner-blush')} alt="" aria-hidden="true" decoding="async" />
            <img className="bw-corner br" src={img('corner-blush')} alt="" aria-hidden="true" decoding="async" />
            <div className="bw-card">
              <img className="bw-crown" src={img('crown-blush')} alt="" aria-hidden="true" decoding="async" />
              <div className="bw-card-body">
                <Reveal variant="fade">
                  {!guestNamedInLine(invitation) && <p className="bw-greeting">{guestName ? t.dear(guestName) : t.dearGuest}</p>}
                </Reveal>
                {invitation.blessing && (
                  <Reveal variant="fade" delay={80}>
                    <p className="bw-blessing"><Blessing text={invitation.blessing} /></p>
                  </Reveal>
                )}
                <Reveal delay={150}>
                  {/* the hosts' own line replaces "together with their families" */}
                  {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`bw-eyebrow ${local} mt-6`}>{t.together}</p>}
                  {invitation.hostLine && <p className="bw-hostline">{invitation.hostLine}</p>}
                </Reveal>
                <h1 ref={headingRef} tabIndex={-1} className="bw-names outline-none">
                  <span className="bw-name" style={{ animationDelay: '0.3s' }}>
                    <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>{one}</NameWithParents>
                  </span>
                  <span className="bw-amp" style={{ animationDelay: '0.6s' }}>
                    {t.and}
                  </span>
                  <span className="bw-name" style={{ animationDelay: '0.8s' }}>
                    <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>{two}</NameWithParents>
                  </span>
                </h1>
                <Reveal delay={900}>
                  <p className="bw-message">{invitation.message || t.defaultInvite}</p>
                  <InviteLine invitation={invitation} guestName={guestName} />
                </Reveal>
              </div>
            </div>
          </section>

          <section className="bw-section">
            <div className="bw-details">
              <Reveal className="bw-panel">
                <CalendarDays className="bw-icon" size={20} aria-hidden="true" />
                <p className={`bw-eyebrow ${local}`}>{t.when}</p>
                <p className="bw-panel-title">{date || '—'}</p>
                {time && (
                  <p className="bw-sub inline-flex items-center gap-2">
                    <Clock size={15} aria-hidden="true" /> {time}
                  </p>
                )}
              </Reveal>
              <Reveal className="bw-panel" delay={120}>
                <MapPin className="bw-icon" size={20} aria-hidden="true" />
                <p className={`bw-eyebrow ${local}`}>{t.where}</p>
                <p className="bw-panel-title">{invitation.venueName || '—'}</p>
                {invitation.address && <p className="bw-sub">{invitation.address}</p>}
                {invitation.mapUrl && (
                  <a href={invitation.mapUrl} target="_blank" rel="noopener noreferrer" className="bw-link">
                    {t.viewMap}
                  </a>
                )}
              </Reveal>
            </div>
            {invitation.dressCode && (
              <Reveal className="mt-6 text-center">
                <p className="bw-sub inline-flex items-center gap-2">
                  <Shirt size={15} aria-hidden="true" /> {t.dressCode}: {invitation.dressCode}
                </p>
              </Reveal>
            )}
          </section>

          {/* Optional: church ceremony, Poruwa ceremony, homecoming, reception… */}
          {ceremonies.length > 0 && (
            <section className="bw-section" aria-labelledby="bw-cer-h">
              <Reveal className="bw-panel">
                <img className="bw-panel-flower" src={img('bloom-rose-blush')} alt="" aria-hidden="true" loading="lazy" decoding="async" />
                <h2 id="bw-cer-h" className={`bw-eyebrow ${local}`}>
                  {t.programme}
                </h2>
                <ol className="bw-ceremonies">
                  {ceremonies.map((c, i) => (
                    <li key={`${c.name}-${i}`}>
                      <p className="bw-cer-name">{c.name}</p>
                      {(c.dateText || c.timeText) && (
                        <p className="bw-cer-when">
                          {c.dateText && <span className="whitespace-nowrap">{c.dateText}</span>}
                          {c.dateText && c.timeText && ' · '}
                          {c.timeText && <span className="whitespace-nowrap">{c.timeText}</span>}
                        </p>
                      )}
                      {c.venue && <p className="bw-sub">{c.venue}</p>}
                      {c.mapUrl && (
                        <a href={c.mapUrl} target="_blank" rel="noopener noreferrer" className="bw-link ei-cer-map">
                          {t.viewMap}
                        </a>
                      )}
                      {c.note && <p className="bw-sub italic">{c.note}</p>}
                    </li>
                  ))}
                </ol>
              </Reveal>
            </section>
          )}

          {photos.length > 0 && (
            <section className="bw-section" aria-label={t.ourMoments}>
              <Reveal>
                <h2 className={`bw-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
              </Reveal>
              <div className={`bw-photos ${galleryClass(photos.length, 6)}`}>
                {photos.map((p, i) => (
                  <Reveal key={p.id} variant="scale" delay={i * 100} className="bw-photo">
                    <img src={p.url} alt="" loading="lazy" />
                  </Reveal>
                ))}
              </div>
            </section>
          )}

          <section className="bw-section bw-last" aria-labelledby="bw-rsvp-h">
            <Reveal className="bw-panel bw-rsvp">
              <img className="bw-bouquet" src={img('bouquet-blush')} alt="" aria-hidden="true" loading="lazy" decoding="async" />
              <p className={`bw-eyebrow ${local}`}>{t.kindlyReply}</p>
              <h2 id="bw-rsvp-h" className="bw-panel-title big">
                {t.rsvpPrompt}
              </h2>
              {invitation.rsvpDeadline && <p className="bw-sub">{t.rsvpBy(formatDate(invitation.rsvpDeadline, lang, { day: 'numeric', month: 'long', year: 'numeric' }))}</p>}
              <div className="mx-auto max-w-md">{rsvp}</div>
            </Reveal>
            <Reveal className="mt-12 text-center">
              <p className="bw-sign">
                {one} {t.and} {two}
              </p>
              <img className="bw-sign-spray" src={img('spray-blush')} alt="" aria-hidden="true" loading="lazy" decoding="async" />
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
