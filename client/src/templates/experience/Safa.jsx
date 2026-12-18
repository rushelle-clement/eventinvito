// Safa: a modern Nikah invitation in white and gold. A custom design (hidden until the admin gives
// it to a couple). Everything is drawn here — gold-foil lines, lanterns and sparkles, no pictures.
//
// Opening ("Fade-in"): on soft white, gold lanterns hang on chains from the top and sway, gold
// sparkles drift up, and a gold eight-pointed star draws itself line by line. Then "You are
// invited", the couple's names in shimmering gold foil, the date, the guest's name and "Open
// Invitation" fade in. Tapping starts the music (if chosen): the star turns once and the screen
// fades into the invitation.
//
// The invitation: lanterns hang over a white card framed by a double gold-foil pointed arch; a
// soft shine sweeps across the card now and then; a quiet gold star pattern on the page; panels
// with gold-foil edges; arched photo frames.

import { useEffect, useId, useRef, useState } from 'react'
import { CalendarDays, Clock, MapPin, Shirt } from 'lucide-react'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { ceremonyList, names, prefersReducedMotion, timeRange, galleryClass } from './shared'
import { formatDate } from '../strings'
import './safa.css'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'

// After the tap (ms): the star turns, then the screen fades into the invitation
const REVEAL_AT = 900
const DONE_AT = 1700

function seeded(i, k) {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}

// Gold sparkles drifting up: fixed positions, so re-renders never move them
const SPARKLES = Array.from({ length: 24 }, (_, i) => ({
  left: `${(seeded(i, 1) * 100).toFixed(1)}%`,
  size: (2 + seeded(i, 2) * 3).toFixed(1),
  dur: `${(10 + seeded(i, 3) * 10).toFixed(2)}s`,
  delay: `${(-seeded(i, 4) * 20).toFixed(2)}s`,
  drift: `${((seeded(i, 5) - 0.5) * 50).toFixed(0)}px`,
}))

function Sparkles({ className = '' }) {
  return (
    <div className={`sf-sparkles ${className}`} aria-hidden="true">
      {SPARKLES.map((d, i) => (
        <span key={i} style={{ left: d.left, width: `${d.size}px`, height: `${d.size}px`, animationDuration: d.dur, animationDelay: d.delay, '--drift': d.drift }} />
      ))}
    </div>
  )
}

// A plain id for SVG gradients (React's ids contain colons)
const useSvgId = () => `sf${useId().replace(/[^a-zA-Z0-9]/g, '')}`

// One gold lantern on a chain: a domed cap, a six-sided body with a pointed-arch window and
// lattice, a warm flickering glow inside, and a tassel. `chain` = chain length in px.
function Lantern({ chain = 60, size = 46, delay = 0, className = '' }) {
  const id = useSvgId()
  return (
    <div className={`sf-lantern ${className}`} style={{ '--chain': `${chain}px`, '--size': `${size}px`, animationDelay: `${delay}s` }} aria-hidden="true">
      <span className="sf-chain" />
      <svg viewBox="0 0 60 112" className="sf-lantern-art">
        <defs>
          <linearGradient id={`${id}f`} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#9b7630" />
            <stop offset="0.45" stopColor="#f0d58c" />
            <stop offset="0.7" stopColor="#a98436" />
            <stop offset="1" stopColor="#dcbc6c" />
          </linearGradient>
          <radialGradient id={`${id}g`} cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#fff6d2" />
            <stop offset="0.55" stopColor="#ffd98a" stopOpacity="0.75" />
            <stop offset="1" stopColor="#ffd98a" stopOpacity="0" />
          </radialGradient>
        </defs>
        <circle cx="30" cy="4" r="3" fill="none" stroke={`url(#${id}f)`} strokeWidth="1.4" />
        <path d="M30 7 V12" stroke={`url(#${id}f)`} strokeWidth="1.4" />
        <path d="M17 24 Q30 6 43 24 Z" fill={`url(#${id}f)`} />
        <rect x="14" y="23" width="32" height="4" rx="1" fill={`url(#${id}f)`} />
        <ellipse className="sf-glow" cx="30" cy="53" rx="20" ry="26" fill={`url(#${id}g)`} />
        <path d="M16 27 H44 L48 50 L44 80 H16 L12 50 Z" fill="rgba(255,250,235,0.35)" stroke={`url(#${id}f)`} strokeWidth="1.3" />
        <path d="M23 76 V48 Q23 38 30 33 Q37 38 37 48 V76 Z" fill="none" stroke={`url(#${id}f)`} strokeWidth="1" />
        <path d="M30 34 V76 M23 50 H37 M23 62 H37 M16 27 L12 50 L16 80 M44 27 L48 50 L44 80" fill="none" stroke={`url(#${id}f)`} strokeWidth="0.7" />
        <rect x="14" y="80" width="32" height="4" rx="1" fill={`url(#${id}f)`} />
        <path d="M18 84 H42 L36 92 H24 Z" fill={`url(#${id}f)`} />
        <circle cx="30" cy="95" r="2.6" fill={`url(#${id}f)`} />
        <path d="M30 97 V110 M28 99 L27 110 M32 99 L33 110" stroke={`url(#${id}f)`} strokeWidth="0.8" />
      </svg>
    </div>
  )
}

// A row of lanterns hanging from the top: [left position %, chain px, size px, sway delay s]
function Lanterns({ set, className = '' }) {
  return (
    <div className={`sf-lanterns ${className}`} aria-hidden="true">
      {set.map(([left, chain, size, delay], i) => (
        <div key={i} className="sf-lantern-spot" style={{ left: `${left}%` }}>
          <Lantern chain={chain} size={size} delay={delay} />
        </div>
      ))}
    </div>
  )
}
const OPENING_LANTERNS = [
  [9, 34, 40, 0],
  [24, 92, 52, -1.4],
  [76, 70, 48, -0.7],
  [91, 20, 38, -2.1],
]
const CARD_LANTERNS = [
  [6, 26, 44, -0.4],
  [20, 66, 36, -1.8],
  [80, 46, 40, -1.1],
  [94, 12, 46, -2.6],
]

// An eight-pointed star (two squares, one turned 45°) as SVG points, centred on 50,50
function star8(r) {
  const pts = []
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI / 8) * i - Math.PI / 2
    const rr = i % 2 === 0 ? r : r * 0.76
    pts.push(`${(50 + rr * Math.cos(a)).toFixed(2)},${(50 + rr * Math.sin(a)).toFixed(2)}`)
  }
  return pts.join(' ')
}

// The opening's star: an outer star, the two squares inside it and a small circle, drawn as lines
function FoilGradient({ id }) {
  return (
    <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stopColor="#9b7630" />
      <stop offset="0.42" stopColor="#e9cd84" />
      <stop offset="0.68" stopColor="#a98436" />
      <stop offset="1" stopColor="#d9b86a" />
    </linearGradient>
  )
}

function StarMark({ className = '' }) {
  const id = useSvgId()
  const stroke = `url(#${id})`
  return (
    <svg className={`sf-mark ${className}`} viewBox="0 0 100 100" aria-hidden="true">
      <defs>
        <FoilGradient id={id} />
      </defs>
      <polygon className="sf-line l1" points={star8(46)} pathLength="1" stroke={stroke} />
      <rect className="sf-line l2" x="27" y="27" width="46" height="46" pathLength="1" stroke={stroke} />
      <rect className="sf-line l2" x="27" y="27" width="46" height="46" transform="rotate(45 50 50)" pathLength="1" stroke={stroke} />
      <circle className="sf-line l3" cx="50" cy="50" r="12" pathLength="1" stroke={stroke} />
      <circle className="sf-dot" cx="50" cy="50" r="3" fill={stroke} />
    </svg>
  )
}

// The card's frame: a fine double gold pointed arch over straight sides, with a star at the apex
function ArchFrame() {
  const id = useSvgId()
  return (
    <div className="sf-frame" aria-hidden="true">
      <div className="sf-frame-line outer">
        <svg className="sf-arch" viewBox="0 0 200 100" preserveAspectRatio="none">
          <defs>
            <FoilGradient id={id} />
          </defs>
          <path d="M0.5 100 C0.5 52 62 26 100 1.5 C138 26 199.5 52 199.5 100" vectorEffect="non-scaling-stroke" stroke={`url(#${id})`} />
        </svg>
        <span className="sf-sides" />
      </div>
      <div className="sf-frame-line inner">
        <svg className="sf-arch" viewBox="0 0 200 100" preserveAspectRatio="none">
          <path d="M0.5 100 C0.5 52 62 26 100 1.5 C138 26 199.5 52 199.5 100" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="sf-sides" />
      </div>
      <span className="sf-star sf-apex" />
      <span className="sf-star sf-corner l" />
      <span className="sf-star sf-corner r" />
    </div>
  )
}

export default function Safa({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
  const [phase, setPhase] = useState(startOpen ? 'open' : 'closed') // closed → opening → revealing → open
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
    const delay = prefersReducedMotion() ? 0 : 2400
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
      {/* ---------- Opening: the star draws itself, the words fade in ---------- */}
      {phase !== 'open' && (
        <div
          className={`sf-opening ${phase !== 'closed' ? 'is-opening' : ''} ${phase === 'revealing' ? 'is-leaving' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          <Lanterns set={OPENING_LANTERNS} />
          {!poster && <Sparkles />}
          <div className="sf-stage" lang={lang}>
            <StarMark />
            <p className={`sf-eyebrow ${local} sf-step s1`}>{t.youAreInvited}</p>
            <p className="sf-open-names is-foil sf-step s2">
              <span>{one}</span>
              <span className="sf-amp">{t.and}</span>
              <span>{two}</span>
            </p>
            {invitation.eventDate && (
              <p className={`sf-open-date ${local} sf-step s2`}>{formatDate(invitation.eventDate, lang, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
            )}
            {guestName && <p className="sf-for sf-step s3">{t.forGuest(guestName)}</p>}
            <button ref={openBtnRef} type="button" className="sf-open-btn sf-step s4" onClick={enter} disabled={phase !== 'closed'}>
              {t.openInvitation}
            </button>
          </div>
        </div>
      )}

      {/* ---------- The invitation ---------- */}
      {(phase === 'revealing' || phase === 'open') && (
        <main className={`sf-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang}>
          <section className="sf-section sf-hero">
            <Lanterns set={CARD_LANTERNS} className="on-card" />
            {!poster && <Sparkles className="on-card" />}
            <div className="sf-card">
              <span className="sf-shine" aria-hidden="true" />
              <ArchFrame />
              <div className="sf-card-body">
                <Reveal variant="fade">
                  {!guestNamedInLine(invitation) && <p className="sf-greeting">{guestName ? t.dear(guestName) : t.dearGuest}</p>}
                </Reveal>
                {invitation.blessing && (
                  <Reveal variant="fade" delay={80}>
                    <p className="sf-blessing">
                      <Blessing text={invitation.blessing} />
                    </p>
                  </Reveal>
                )}
                <Reveal delay={150}>
                  {/* the hosts' own line replaces "together with their families" */}
                  {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`sf-eyebrow ${local} mt-6`}>{t.together}</p>}
                  {invitation.hostLine && <p className="sf-hostline">{invitation.hostLine}</p>}
                </Reveal>
                <h1 ref={headingRef} tabIndex={-1} className="sf-names outline-none">
                  <span className="sf-name" style={{ animationDelay: '0.3s' }}>
                    <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>{one}</NameWithParents>
                  </span>
                  <span className="sf-amp" style={{ animationDelay: '0.6s' }}>
                    {t.and}
                  </span>
                  <span className="sf-name" style={{ animationDelay: '0.8s' }}>
                    <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>{two}</NameWithParents>
                  </span>
                </h1>
                <span className="sf-rule" aria-hidden="true">
                  <span className="sf-star" />
                </span>
                <Reveal delay={900}>
                  <p className="sf-message">{invitation.message || t.defaultInvite}</p>
                  <InviteLine invitation={invitation} guestName={guestName} />
                </Reveal>
              </div>
            </div>
          </section>

          <section className="sf-section">
            <div className="sf-details">
              <Reveal className="sf-panel">
                <CalendarDays className="sf-icon" size={20} aria-hidden="true" />
                <p className={`sf-eyebrow ${local}`}>{t.when}</p>
                <p className="sf-panel-title">{date || '—'}</p>
                {time && (
                  <p className="sf-sub inline-flex items-center gap-2">
                    <Clock size={15} aria-hidden="true" /> {time}
                  </p>
                )}
              </Reveal>
              <Reveal className="sf-panel" delay={120}>
                <MapPin className="sf-icon" size={20} aria-hidden="true" />
                <p className={`sf-eyebrow ${local}`}>{t.where}</p>
                <p className="sf-panel-title">{invitation.venueName || '—'}</p>
                {invitation.address && <p className="sf-sub">{invitation.address}</p>}
                {invitation.mapUrl && (
                  <a href={invitation.mapUrl} target="_blank" rel="noopener noreferrer" className="sf-link">
                    {t.viewMap}
                  </a>
                )}
              </Reveal>
            </div>
            {invitation.dressCode && (
              <Reveal className="mt-6 text-center">
                <p className="sf-sub inline-flex items-center gap-2">
                  <Shirt size={15} aria-hidden="true" /> {t.dressCode}: {invitation.dressCode}
                </p>
              </Reveal>
            )}
          </section>

          {/* Optional: Nikah ceremony, Walima, reception… */}
          {ceremonies.length > 0 && (
            <section className="sf-section" aria-labelledby="sf-cer-h">
              <Reveal className="sf-panel">
                <span className="sf-star big" aria-hidden="true" />
                <h2 id="sf-cer-h" className={`sf-eyebrow ${local}`}>
                  {t.programme}
                </h2>
                <ol className="sf-ceremonies">
                  {ceremonies.map((c, i) => (
                    <li key={`${c.name}-${i}`}>
                      <p className="sf-cer-name">{c.name}</p>
                      {(c.dateText || c.timeText) && (
                        <p className="sf-cer-when">
                          {c.dateText && <span className="whitespace-nowrap">{c.dateText}</span>}
                          {c.dateText && c.timeText && ' · '}
                          {c.timeText && <span className="whitespace-nowrap">{c.timeText}</span>}
                        </p>
                      )}
                      {c.venue && <p className="sf-sub">{c.venue}</p>}
                      {c.mapUrl && (
                        <a href={c.mapUrl} target="_blank" rel="noopener noreferrer" className="sf-link ei-cer-map">
                          {t.viewMap}
                        </a>
                      )}
                      {c.note && <p className="sf-sub italic">{c.note}</p>}
                    </li>
                  ))}
                </ol>
              </Reveal>
            </section>
          )}

          {photos.length > 0 && (
            <section className="sf-section" aria-label={t.ourMoments}>
              <Reveal>
                <h2 className={`sf-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
              </Reveal>
              <div className={`sf-photos ${galleryClass(photos.length, 6)}`}>
                {photos.map((p, i) => (
                  <Reveal key={p.id} variant="scale" delay={i * 100} className="sf-photo">
                    <img src={p.url} alt="" loading="lazy" />
                  </Reveal>
                ))}
              </div>
            </section>
          )}

          <section className="sf-section sf-last" aria-labelledby="sf-rsvp-h">
            <Reveal className="sf-panel sf-rsvp">
              <StarMark className="small is-drawn" />
              <p className={`sf-eyebrow ${local}`}>{t.kindlyReply}</p>
              <h2 id="sf-rsvp-h" className="sf-panel-title big">
                {t.rsvpPrompt}
              </h2>
              {invitation.rsvpDeadline && <p className="sf-sub">{t.rsvpBy(formatDate(invitation.rsvpDeadline, lang, { day: 'numeric', month: 'long', year: 'numeric' }))}</p>}
              <div className="mx-auto max-w-md">{rsvp}</div>
            </Reveal>
            <Reveal className="mt-12 text-center">
              <span className="sf-star big" aria-hidden="true" />
              <p className="sf-sign">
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
