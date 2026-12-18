// Barakah: a Nikah invitation in ivory and gold, with ivory roses and gold leaves.
//
// Opening ("The envelope"): on ivory paper with soft gold light and drifting gold dust, a tall
// ivory envelope whose flap is a pointed Moorish arch, edged in gold and closed with a gold wax
// seal (a crescent and star). Ivory roses sit in two corners. Tapping "Open Invitation" starts the
// music (if chosen): the seal lifts away, the arch flap folds up to show its gold star lining, the
// card (arched at the top) slides up out of the envelope, and the scene dissolves into the
// invitation.
//
// The invitation: the card is a carved ivory arch with gold filigree and roses climbing over it,
// with the words inside the arch; photos sit in arched frames and a garland sits by the reply.
//
// Pictures in /public/barakah: bg-tall / bg-wide (ivory paper and gold light), seal, roses (a
// top-left corner arrangement), garland, and the card in three pieces (card-top, card-mid repeated
// down a long card, card-foot). The envelope, its arch flap, the star lining and the gold dust are
// drawn here.

import { useEffect, useRef, useState } from 'react'
import { CalendarDays, Clock, MapPin, Shirt } from 'lucide-react'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { ceremonyList, names, prefersReducedMotion, timeRange, galleryClass } from './shared'
import { formatDate } from '../strings'
import './barakah.css'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'

// Timeline after the tap (ms): seal lifts, the flap folds up, the card slides out, then the scene dissolves
const REVEAL_AT = 2900
const DONE_AT = 3800
const ART = `${import.meta.env.BASE_URL}barakah/`
const img = (name) => `${ART}${name}.webp`

function seeded(i, k) {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}

// Gold dust rising slowly: fixed positions, so re-renders never move it
const DUST = Array.from({ length: 22 }, (_, i) => ({
  left: `${(seeded(i, 1) * 100).toFixed(1)}%`,
  size: (2 + seeded(i, 2) * 3.5).toFixed(1),
  dur: `${(9 + seeded(i, 3) * 9).toFixed(2)}s`,
  delay: `${(-seeded(i, 4) * 18).toFixed(2)}s`,
  drift: `${((seeded(i, 5) - 0.5) * 60).toFixed(0)}px`,
}))

function GoldDust({ className = '' }) {
  return (
    <div className={`bk-dust ${className}`} aria-hidden="true">
      {DUST.map((d, i) => (
        <span key={i} style={{ left: d.left, width: `${d.size}px`, height: `${d.size}px`, animationDuration: d.dur, animationDelay: d.delay, '--drift': d.drift }} />
      ))}
    </div>
  )
}

// An eight-pointed star (two squares, one turned 45°) as SVG points
function star8(cx, cy, r) {
  const pts = []
  for (let i = 0; i < 16; i += 1) {
    const ang = (Math.PI / 8) * i - Math.PI / 2
    const rr = i % 2 === 0 ? r : r * 0.76
    pts.push(`${(cx + Math.cos(ang) * rr).toFixed(2)},${(cy + Math.sin(ang) * rr).toFixed(2)}`)
  }
  return pts.join(' ')
}

// The arch flap: a pointed Moorish arch pointing down, edged in gold with a fine inner line.
// Drawn in a 100 × 60 box; the tip is at the bottom centre.
const FLAP = 'M0 0 H100 V8 C100 26 78 34 62 42 C55 46 52 52 50 60 C48 52 45 46 38 42 C22 34 0 26 0 8 Z'
const FLAP_INNER = 'M4 3 H96 V9 C96 24 76 31 60.5 39 C54 42.5 51.5 47 50 53 C48.5 47 46 42.5 39.5 39 C24 31 4 24 4 9 Z'

function Flap() {
  return (
    <span className="bk-flap" aria-hidden="true">
      <svg className="bk-flap-front" viewBox="0 0 100 60" preserveAspectRatio="none">
        <defs>
          <linearGradient id="bk-foil" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#9b7630" />
            <stop offset="0.45" stopColor="#e9cf86" />
            <stop offset="0.7" stopColor="#a98436" />
            <stop offset="1" stopColor="#d9b86a" />
          </linearGradient>
          <linearGradient id="bk-paper" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fffaf0" />
            <stop offset="1" stopColor="#f3e9d6" />
          </linearGradient>
        </defs>
        <path d={FLAP} fill="url(#bk-paper)" stroke="url(#bk-foil)" strokeWidth="1.1" vectorEffect="non-scaling-stroke" />
        <path d={FLAP_INNER} fill="none" stroke="url(#bk-foil)" strokeWidth="0.6" vectorEffect="non-scaling-stroke" opacity="0.8" />
      </svg>
      {/* the lining: gold stars on champagne, seen once the flap has folded up */}
      <svg className="bk-flap-back" viewBox="0 0 100 60" preserveAspectRatio="none">
        <defs>
          <pattern id="bk-liner" width="10" height="10" patternUnits="userSpaceOnUse">
            <rect width="10" height="10" fill="#efe1c2" />
            <polygon points={star8(5, 5, 3.6)} fill="none" stroke="#b89148" strokeWidth="0.35" />
            <rect x="3" y="3" width="4" height="4" transform="rotate(45 5 5)" fill="#c9a55a" opacity="0.55" />
            <path d="M0 0L1.6 1.6M10 0L8.4 1.6M0 10L1.6 8.4M10 10L8.4 8.4" stroke="#b89148" strokeWidth="0.3" />
          </pattern>
        </defs>
        <path d={FLAP} fill="url(#bk-liner)" stroke="#b89148" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      </svg>
    </span>
  )
}

export default function Barakah({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
  // The gallery's still (poster) shows the opened card: the arch with roses and the names
  const [phase, setPhase] = useState(startOpen || poster ? 'open' : 'closed') // closed → opening → revealing → open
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
    const delay = prefersReducedMotion() ? 0 : 1800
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
    setPhase('opening')
    timers.current = [setTimeout(() => setPhase('revealing'), REVEAL_AT), setTimeout(() => setPhase('open'), DONE_AT)]
  }

  const date = formatDate(invitation.eventDate, lang)
  const time = timeRange(invitation.eventTime, invitation.endTime, lang)
  const ceremonies = ceremonyList(invitation, lang)
  const photos = invitation.photos || []
  const local = latin ? '' : 'is-local'

  return (
    <>
      {/* ---------- Opening: the envelope ---------- */}
      {phase !== 'open' && (
        <div
          className={`bk-opening ${phase !== 'closed' ? 'is-opening' : ''} ${phase === 'revealing' ? 'is-leaving' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          <div className="bk-bg" aria-hidden="true">
            <picture>
              <source media="(min-aspect-ratio: 1/1)" srcSet={img('bg-wide')} />
              <img src={img('bg-tall')} alt="" decoding="async" />
            </picture>
          </div>
          <img className="bk-scene-roses tl" src={img('roses')} alt="" aria-hidden="true" decoding="async" />
          <img className="bk-scene-roses br" src={img('roses')} alt="" aria-hidden="true" decoding="async" />
          {!poster && <GoldDust />}

          <div className="bk-stage" lang={lang}>
            <p className={`bk-eyebrow ${local} bk-step s1`}>{t.youAreInvited}</p>
            <p className="bk-for bk-step s1">{guestName ? t.forGuest(guestName) : `${one} ${t.and} ${two}`}</p>

            <div className="bk-envelope bk-step s0">
              <span className="bk-env-back" aria-hidden="true" />
              {/* the card inside, which slides out */}
              <div className="bk-env-card" aria-hidden="true">
                <span className="bk-star" />
                <p className="bk-card-names">
                  <span>{one}</span>
                  <span className="bk-amp">{t.and}</span>
                  <span>{two}</span>
                </p>
                {invitation.eventDate && <p className="bk-card-date">{formatDate(invitation.eventDate, lang, { day: 'numeric', month: 'long', year: 'numeric' })}</p>}
              </div>
              <span className="bk-env-pocket" aria-hidden="true" />
              <Flap />
              <img className="bk-seal" src={img('seal')} alt="" aria-hidden="true" decoding="async" />
            </div>

            <button ref={openBtnRef} type="button" className="bk-open-btn bk-step s2" onClick={enter} disabled={phase !== 'closed'}>
              {t.openInvitation}
            </button>
          </div>
        </div>
      )}

      {/* ---------- The invitation ---------- */}
      {(phase === 'revealing' || phase === 'open') && (
        <main className={`bk-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang}>
          <section className="bk-section bk-hero">
            <div className="bk-card">
              <img className="bk-card-top" src={img('card-top')} alt="" aria-hidden="true" decoding="async" />
              <span className="bk-card-mid" style={{ backgroundImage: `url(${img('card-mid')})` }} aria-hidden="true" />
              <img className="bk-card-foot" src={img('card-foot')} alt="" aria-hidden="true" decoding="async" />
              <div className="bk-card-body">
                <Reveal variant="fade">
                  {!guestNamedInLine(invitation) && <p className="bk-greeting">{guestName ? t.dear(guestName) : t.dearGuest}</p>}
                </Reveal>
                {invitation.blessing && (
                  <Reveal variant="fade" delay={80}>
                    <p className="bk-blessing"><Blessing text={invitation.blessing} /></p>
                  </Reveal>
                )}
                <Reveal delay={150}>
                  {/* the hosts' own line replaces "together with their families" */}
                  {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`bk-eyebrow ${local} mt-6`}>{t.together}</p>}
                  {invitation.hostLine && <p className="bk-hostline">{invitation.hostLine}</p>}
                </Reveal>
                <h1 ref={headingRef} tabIndex={-1} className="bk-names outline-none">
                  <span className="bk-name" style={{ animationDelay: '0.3s' }}>
                    <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>{one}</NameWithParents>
                  </span>
                  <span className="bk-amp" style={{ animationDelay: '0.6s' }}>
                    {t.and}
                  </span>
                  <span className="bk-name" style={{ animationDelay: '0.8s' }}>
                    <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>{two}</NameWithParents>
                  </span>
                </h1>
                <Reveal delay={900}>
                  <p className="bk-message">{invitation.message || t.defaultInvite}</p>
                  <InviteLine invitation={invitation} guestName={guestName} />
                </Reveal>
              </div>
            </div>
          </section>

          <section className="bk-section">
            <div className="bk-details">
              <Reveal className="bk-panel">
                <CalendarDays className="bk-icon" size={20} aria-hidden="true" />
                <p className={`bk-eyebrow ${local}`}>{t.when}</p>
                <p className="bk-panel-title">{date || '—'}</p>
                {time && (
                  <p className="bk-sub inline-flex items-center gap-2">
                    <Clock size={15} aria-hidden="true" /> {time}
                  </p>
                )}
              </Reveal>
              <Reveal className="bk-panel" delay={120}>
                <MapPin className="bk-icon" size={20} aria-hidden="true" />
                <p className={`bk-eyebrow ${local}`}>{t.where}</p>
                <p className="bk-panel-title">{invitation.venueName || '—'}</p>
                {invitation.address && <p className="bk-sub">{invitation.address}</p>}
                {invitation.mapUrl && (
                  <a href={invitation.mapUrl} target="_blank" rel="noopener noreferrer" className="bk-link">
                    {t.viewMap}
                  </a>
                )}
              </Reveal>
            </div>
            {invitation.dressCode && (
              <Reveal className="mt-6 text-center">
                <p className="bk-sub inline-flex items-center gap-2">
                  <Shirt size={15} aria-hidden="true" /> {t.dressCode}: {invitation.dressCode}
                </p>
              </Reveal>
            )}
          </section>

          {/* Optional: Nikah ceremony, Walima, reception… */}
          {ceremonies.length > 0 && (
            <section className="bk-section" aria-labelledby="bk-cer-h">
              <Reveal className="bk-panel">
                <span className="bk-star big" aria-hidden="true" />
                <h2 id="bk-cer-h" className={`bk-eyebrow ${local}`}>
                  {t.programme}
                </h2>
                <ol className="bk-ceremonies">
                  {ceremonies.map((c, i) => (
                    <li key={`${c.name}-${i}`}>
                      <p className="bk-cer-name">{c.name}</p>
                      {(c.dateText || c.timeText) && (
                        <p className="bk-cer-when">
                          {c.dateText && <span className="whitespace-nowrap">{c.dateText}</span>}
                          {c.dateText && c.timeText && ' · '}
                          {c.timeText && <span className="whitespace-nowrap">{c.timeText}</span>}
                        </p>
                      )}
                      {c.venue && <p className="bk-sub">{c.venue}</p>}
                      {c.mapUrl && (
                        <a href={c.mapUrl} target="_blank" rel="noopener noreferrer" className="bk-link ei-cer-map">
                          {t.viewMap}
                        </a>
                      )}
                      {c.note && <p className="bk-sub italic">{c.note}</p>}
                    </li>
                  ))}
                </ol>
              </Reveal>
            </section>
          )}

          {photos.length > 0 && (
            <section className="bk-section" aria-label={t.ourMoments}>
              <Reveal>
                <h2 className={`bk-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
              </Reveal>
              <div className={`bk-photos ${galleryClass(photos.length, 6)}`}>
                {photos.map((p, i) => (
                  <Reveal key={p.id} variant="scale" delay={i * 100} className="bk-photo">
                    <img src={p.url} alt="" loading="lazy" />
                  </Reveal>
                ))}
              </div>
            </section>
          )}

          <section className="bk-section bk-last" aria-labelledby="bk-rsvp-h">
            <Reveal className="bk-panel bk-rsvp">
              <img className="bk-garland" src={img('garland')} alt="" aria-hidden="true" loading="lazy" decoding="async" />
              <p className={`bk-eyebrow ${local}`}>{t.kindlyReply}</p>
              <h2 id="bk-rsvp-h" className="bk-panel-title big">
                {t.rsvpPrompt}
              </h2>
              {invitation.rsvpDeadline && <p className="bk-sub">{t.rsvpBy(formatDate(invitation.rsvpDeadline, lang, { day: 'numeric', month: 'long', year: 'numeric' }))}</p>}
              <div className="mx-auto max-w-md">{rsvp}</div>
            </Reveal>
            <Reveal className="mt-12 text-center">
              <span className="bk-star big" aria-hidden="true" />
              <p className="bk-sign">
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
