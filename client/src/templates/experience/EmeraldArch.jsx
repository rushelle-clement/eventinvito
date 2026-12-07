// Emerald Arch: a Nikah invitation in deep emerald, ivory and gold, with Islamic arches, lanterns
// and geometric stars.
//
// Opening ("The arch"): a night sky in deep emerald with small stars, three brass lanterns hanging
// from the top and swaying gently, and a tall gold arch. Inside the arch are two lattice doors
// (eight-pointed stars, drawn in code) with the couple's names on a small ivory plaque. Tapping
// "Open Invitation" starts the music (if chosen): the plaque fades, the doors swing open, warm
// light pours out of the arch and fills the screen, and the invitation opens.
//
// The invitation: the card is a carved ivory arch with emerald and gold panels and white roses
// climbing over it; the words sit inside the arch. Lanterns hang above it, photos sit in arched
// frames and a spray of white flowers sits by the reply.
//
// Pictures in /public/emerald-arch: bg-tall / bg-wide (the night sky), lantern, arch (the gold arch
// with roses, transparent) and arch-inside (a mask of its opening, where the doors go), the card
// in three pieces (card-top, card-mid repeated down a long card, card-foot) and spray (flowers).
// The small stars, the lattice doors and the medallion are drawn here.

import { useEffect, useRef, useState } from 'react'
import { CalendarDays, Clock, MapPin, Shirt } from 'lucide-react'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { ceremonyList, names, prefersReducedMotion, timeRange, galleryClass } from './shared'
import { formatDate } from '../strings'
import './emeraldArch.css'
import { Blessing, Parents, InviteLine } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'

const DONE_AT = 1900
const ART = `${import.meta.env.BASE_URL}emerald-arch/`
const img = (name) => `${ART}${name}.webp`

function seeded(i, k) {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}

// Small stars in the night sky: fixed positions, so re-renders never move them
const STARS = Array.from({ length: 26 }, (_, i) => ({
  left: `${(seeded(i, 1) * 100).toFixed(1)}%`,
  top: `${(seeded(i, 2) * 62).toFixed(1)}%`,
  size: (1.5 + seeded(i, 3) * 2.5).toFixed(1),
  delay: `${(-seeded(i, 4) * 4).toFixed(2)}s`,
  dur: `${(2.6 + seeded(i, 5) * 3).toFixed(2)}s`,
}))

// Lanterns over the opening: [left %, chain length (vh), size (px), sway delay s]
const OPEN_LANTERNS = [
  [11, 4, 44, 0],
  [50, 1, 36, -1.6],
  [89, 7, 48, -0.8],
]

// An eight-pointed star (two squares, one turned 45°) as SVG points
function star8(cx, cy, r) {
  const pts = []
  for (let i = 0; i < 16; i += 1) {
    const a = (Math.PI / 8) * i - Math.PI / 2
    const rr = i % 2 === 0 ? r : r * 0.76
    pts.push(`${(cx + Math.cos(a) * rr).toFixed(2)},${(cy + Math.sin(a) * rr).toFixed(2)}`)
  }
  return pts.join(' ')
}

// One lattice door: a tile of interlaced eight-pointed stars repeated over the door
function Door({ side }) {
  const id = `ea-lattice-${side}`
  return (
    <span className={`ea-door ${side}`}>
      <svg viewBox="0 0 100 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <pattern id={id} width="25" height="25" patternUnits="userSpaceOnUse">
            <rect width="25" height="25" className="ea-door-bg" />
            <polygon points={star8(12.5, 12.5, 9.5)} className="ea-lat" />
            <rect x="6.5" y="6.5" width="12" height="12" className="ea-lat thin" />
            <rect x="6.5" y="6.5" width="12" height="12" transform="rotate(45 12.5 12.5)" className="ea-lat thin" />
            <path d="M0 0L4 4M25 0L21 4M0 25L4 21M25 25L21 21" className="ea-lat thin" />
          </pattern>
        </defs>
        <rect width="100" height="300" fill={`url(#${id})`} />
      </svg>
      <span className="ea-door-handle" />
    </span>
  )
}

// The medallion over the names: a crescent above an interlaced star in a ring of small stars
function Medallion({ className = '' }) {
  const ring = Array.from({ length: 8 }, (_, i) => {
    const a = (Math.PI / 4) * i - Math.PI / 2
    return [60 + Math.cos(a) * 44, 70 + Math.sin(a) * 44]
  })
  const sq = (turn) =>
    Array.from({ length: 4 }, (_, i) => {
      const a = turn + (Math.PI / 2) * i
      return `${(60 + Math.cos(a) * 30).toFixed(2)},${(70 + Math.sin(a) * 30).toFixed(2)}`
    }).join(' ')
  return (
    <svg className={`ea-medallion ${className}`} viewBox="0 0 120 130" aria-hidden="true">
      <path d="M60 2 a9 9 0 1 0 6.5 15.5 a7 7 0 1 1 -6.5 -15.5z" className="ea-gold-fill" />
      <circle cx="60" cy="70" r="52" className="ea-gold-line thin" />
      <circle cx="60" cy="70" r="36" className="ea-gold-line thin" />
      <polygon points={sq(0)} className="ea-gold-line" />
      <polygon points={sq(Math.PI / 4)} className="ea-gold-line" />
      <polygon points={star8(60, 70, 13)} className="ea-emerald-fill" />
      <circle cx="60" cy="70" r="4" className="ea-gold-fill" />
      {ring.map(([x, y], i) => (
        <polygon key={i} points={star8(x, y, 5)} className="ea-gold-fill" />
      ))}
    </svg>
  )
}

// A hanging lantern: a chain from the top, then the lantern, swaying from its chain
function Lantern({ style, className = '' }) {
  return (
    <span className={`ea-lantern ${className}`} style={style} aria-hidden="true">
      <span className="ea-chain" />
      <span className="ea-lantern-glow" />
      <img src={img('lantern')} alt="" decoding="async" />
    </span>
  )
}

// ---------- the design ----------

export default function EmeraldArch({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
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
    const delay = prefersReducedMotion() ? 0 : 3400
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
      {/* ---------- Opening: the arch ---------- */}
      {phase !== 'open' && (
        <div className={`ea-opening ${phase === 'revealing' ? 'is-leaving' : ''}`} role="dialog" aria-modal="true" aria-label={t.openInvitation}>
          <div className="ea-bg" aria-hidden="true">
            <picture>
              <source media="(min-aspect-ratio: 1/1)" srcSet={img('bg-wide')} />
              <img src={img('bg-tall')} alt="" decoding="async" />
            </picture>
          </div>
          <div className="ea-stars" aria-hidden="true">
            {STARS.map((s, i) => (
              <span key={i} style={{ left: s.left, top: s.top, width: `${s.size}px`, height: `${s.size}px`, animationDelay: s.delay, animationDuration: s.dur }} />
            ))}
          </div>
          {OPEN_LANTERNS.map(([left, chain, size, delay], i) => (
            <Lantern
              key={i}
              className={`ea-open-lantern l${i + 1}`}
              style={{ left: `${left}%`, '--chain': `calc(${chain} * var(--ei-vh, 1svh))`, '--size': `${size}px`, '--sway-delay': `${delay}s` }}
            />
          ))}

          <p className={`ea-eyebrow ea-open-guest ${local} ea-step s1`} lang={lang}>
            {guestName ? t.forGuest(guestName) : t.youAreInvited}
          </p>

          <div className="ea-arch-wrap">
            <div className="ea-arch" style={{ '--ea-mask': `url(${ART}arch-inside.png)` }}>
              <span className="ea-light" aria-hidden="true" />
              <div className="ea-doors">
                <Door side="left" />
                <Door side="right" />
              </div>
              <div className="ea-plaque" lang={lang}>
                <Medallion className="small" />
                <p className="ea-open-names">
                  <span>{one}</span>
                  <span className="ea-amp">{t.and}</span>
                  <span>{two}</span>
                </p>
              </div>
            </div>
            <img className="ea-arch-frame" src={img('arch')} alt="" aria-hidden="true" decoding="async" />
          </div>

          <div className="ea-open-foot" lang={lang}>
            <p className={`ea-open-date ${local} ea-step s3`}>{invitation.eventDate ? formatDate(invitation.eventDate, lang, { day: 'numeric', month: 'long', year: 'numeric' }) : '—'}</p>
            <button ref={openBtnRef} type="button" className="ea-open-btn ea-step s4" onClick={enter} disabled={phase !== 'closed'}>
              {t.openInvitation}
            </button>
          </div>
        </div>
      )}

      {/* ---------- The invitation ---------- */}
      {phase !== 'closed' && (
        <main className={`ea-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang}>
          <section className="ea-section ea-hero">
            <Lantern className="ea-hero-lantern left" />
            <Lantern className="ea-hero-lantern right" />
            <div className="ea-card">
              <img className="ea-card-top" src={img('card-top')} alt="" aria-hidden="true" decoding="async" />
              <span className="ea-card-mid" style={{ backgroundImage: `url(${img('card-mid')})` }} aria-hidden="true" />
              <img className="ea-card-foot" src={img('card-foot')} alt="" aria-hidden="true" decoding="async" />
              <div className="ea-card-body">
                <Reveal variant="fade">
                  {!guestNamedInLine(invitation) && <p className="ea-greeting">{guestName ? t.dear(guestName) : t.dearGuest}</p>}
                </Reveal>
                {invitation.blessing && (
                  <Reveal variant="fade" delay={80}>
                    <p className="ea-blessing"><Blessing text={invitation.blessing} /></p>
                  </Reveal>
                )}
                <Reveal delay={150}>
                  {/* the hosts' own line replaces "together with their families" */}
                  {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`ea-eyebrow ${local} mt-6`}>{t.together}</p>}
                  {invitation.hostLine && <p className="ea-hostline">{invitation.hostLine}</p>}
                </Reveal>
                <h1 ref={headingRef} tabIndex={-1} className="ea-names outline-none">
                  <span className="ea-name" style={{ animationDelay: '0.3s' }}>
                    <Parents text={invitation.partnerOneParents} />
                    {one}
                  </span>
                  <span className="ea-amp" style={{ animationDelay: '0.6s' }}>
                    {t.and}
                  </span>
                  <span className="ea-name" style={{ animationDelay: '0.8s' }}>
                    <Parents text={invitation.partnerTwoParents} />
                    {two}
                  </span>
                </h1>
                <Reveal delay={900}>
                  <p className="ea-message">{invitation.message || t.defaultInvite}</p>
                  <InviteLine invitation={invitation} guestName={guestName} />
                </Reveal>
              </div>
            </div>
          </section>

          <section className="ea-section">
            <div className="ea-details">
              <Reveal className="ea-panel">
                <CalendarDays className="ea-icon" size={20} aria-hidden="true" />
                <p className={`ea-eyebrow ${local}`}>{t.when}</p>
                <p className="ea-panel-title">{date || '—'}</p>
                {time && (
                  <p className="ea-sub inline-flex items-center gap-2">
                    <Clock size={15} aria-hidden="true" /> {time}
                  </p>
                )}
              </Reveal>
              <Reveal className="ea-panel" delay={120}>
                <MapPin className="ea-icon" size={20} aria-hidden="true" />
                <p className={`ea-eyebrow ${local}`}>{t.where}</p>
                <p className="ea-panel-title">{invitation.venueName || '—'}</p>
                {invitation.address && <p className="ea-sub">{invitation.address}</p>}
                {invitation.mapUrl && (
                  <a href={invitation.mapUrl} target="_blank" rel="noopener noreferrer" className="ea-link">
                    {t.viewMap}
                  </a>
                )}
              </Reveal>
            </div>
            {invitation.dressCode && (
              <Reveal className="mt-6 text-center">
                <p className="ea-sub inline-flex items-center gap-2">
                  <Shirt size={15} aria-hidden="true" /> {t.dressCode}: {invitation.dressCode}
                </p>
              </Reveal>
            )}
          </section>

          {/* Optional: Nikah ceremony, Walima, reception… */}
          {ceremonies.length > 0 && (
            <section className="ea-section" aria-labelledby="ea-cer-h">
              <Reveal className="ea-panel">
                <span className="ea-star big" aria-hidden="true" />
                <h2 id="ea-cer-h" className={`ea-eyebrow ${local}`}>
                  {t.programme}
                </h2>
                <ol className="ea-ceremonies">
                  {ceremonies.map((c, i) => (
                    <li key={`${c.name}-${i}`}>
                      <p className="ea-cer-name">{c.name}</p>
                      {(c.dateText || c.timeText) && (
                        <p className="ea-cer-when">
                          {c.dateText && <span className="whitespace-nowrap">{c.dateText}</span>}
                          {c.dateText && c.timeText && ' · '}
                          {c.timeText && <span className="whitespace-nowrap">{c.timeText}</span>}
                        </p>
                      )}
                      {c.venue && <p className="ea-sub">{c.venue}</p>}
                      {c.mapUrl && (
                        <a href={c.mapUrl} target="_blank" rel="noopener noreferrer" className="ea-link ei-cer-map">
                          {t.viewMap}
                        </a>
                      )}
                      {c.note && <p className="ea-sub italic">{c.note}</p>}
                    </li>
                  ))}
                </ol>
              </Reveal>
            </section>
          )}

          {photos.length > 0 && (
            <section className="ea-section" aria-label={t.ourMoments}>
              <Reveal>
                <h2 className={`ea-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
              </Reveal>
              <div className={`ea-photos ${galleryClass(photos.length, 6)}`}>
                {photos.map((p, i) => (
                  <Reveal key={p.id} variant="scale" delay={i * 100} className="ea-photo">
                    <img src={p.url} alt="" loading="lazy" />
                  </Reveal>
                ))}
              </div>
            </section>
          )}

          <section className="ea-section ea-last" aria-labelledby="ea-rsvp-h">
            <Reveal className="ea-panel ea-rsvp">
              <img className="ea-spray" src={img('spray')} alt="" aria-hidden="true" loading="lazy" decoding="async" />
              <p className={`ea-eyebrow ${local}`}>{t.kindlyReply}</p>
              <h2 id="ea-rsvp-h" className="ea-panel-title big">
                {t.rsvpPrompt}
              </h2>
              {invitation.rsvpDeadline && <p className="ea-sub">{t.rsvpBy(formatDate(invitation.rsvpDeadline, lang, { day: 'numeric', month: 'long', year: 'numeric' }))}</p>}
              <div className="mx-auto max-w-md">{rsvp}</div>
            </Reveal>
            <Reveal className="mt-12 text-center">
              <span className="ea-star big" aria-hidden="true" />
              <p className="ea-sign">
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
