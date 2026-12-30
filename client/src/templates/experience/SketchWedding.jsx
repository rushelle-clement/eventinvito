// Three hand-painted wedding designs that share one layout, each with its own pictures
// (in /public/poruwa-sketch, /public/chapel-sketch and /public/garden-nikah):
//   Poruwa Sketch: a traditional Sinhala couple at a jasmine-draped poruwa; teak-brown and gold ink,
//                  jasmine and a brass lamp in the corners.
//   Chapel Sketch: a modern couple in front of a white church; navy and blush ink, roses and
//                  eucalyptus in the corners.
//   Garden Nikah:  a Muslim couple in a garden courtyard under a Moorish arch; sage green and
//                  gold, white roses and a brass lantern in the corners. Its opening is different
//                  ("Through the arch"): a lattice arch with doves appears on the paper, then it
//                  grows and fades as if you walk through it, and the painted couple appears.
//   Manavarai Sketch: a Tamil couple with rose garlands under a manavarai hung with jasmine and
//                  marigold; temple red and gold, a jasmine-marigold garland with a brass bell in the corners.
//   Ring Ceremony: an engagement design; the couple's hands as he slips the ring on her finger,
//                  with white roses and a ring box; champagne gold and sage, roses, eucalyptus
//                  and a gold ribbon in the corners.
//
// Opening ("Sketch draws itself"): on cream paper the pencil drawing of the couple draws itself
// from corner to corner, then the watercolour washes in over the lines from the middle out, the
// corner flowers bloom in, and "You are invited", the names, the date, the guest's name and
// "Open Invitation" appear. Tapping starts the music (if chosen) and the screen fades into the
// invitation.
//
// The invitation: the painting at the top, then a cream paper card with flowers in its corners,
// panels with a fine hand-drawn double ink line, ink flourishes that draw themselves, and photos
// in white paper frames.

import { useEffect, useRef, useState } from 'react'
import { CalendarDays, Clock, MapPin, Shirt } from 'lucide-react'
import { EventDetails, OpenReply } from './DetailLayouts'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { ceremonyList, names, prefersReducedMotion, timeRange, galleryClass } from './shared'
import { formatDate } from '../strings'
import './sketchWedding.css'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'

// After the tap (ms): the painting settles, then the screen fades into the invitation
const REVEAL_AT = 700
const DONE_AT = 1500
// If the pictures are slow to load, start the opening anyway after this long (ms)
const START_ANYWAY = 2500

const VARIANTS = {
  // details: how the When / Where and the reply are laid out (DetailLayouts.jsx); none = boxes
  poruwa: { folder: 'poruwa-sketch', mirrorCorners: true, opening: 'sketch', details: 'icons' },
  chapel: { folder: 'chapel-sketch', mirrorCorners: false, opening: 'sketch', details: 'icons' },
  garden: { folder: 'garden-nikah', mirrorCorners: true, opening: 'arch', details: 'arch' },
  rings: { folder: 'ring-ceremony', mirrorCorners: false, opening: 'sketch' },
  manavarai: { folder: 'manavarai-sketch', mirrorCorners: true, opening: 'sketch', details: 'icons' },
}

const asset = (folder, file) => `${import.meta.env.BASE_URL}${folder}/${file}`

// A small ink flourish (a line with a loop and a leaf) that draws itself when it scrolls into view
function Flourish({ className = '' }) {
  return (
    <svg className={`sk-flourish ${className}`} viewBox="0 0 240 24" aria-hidden="true">
      <path pathLength="1" d="M4 13 C40 13 62 6 92 12 C104 14 110 20 118 17 C126 14 124 5 117 6 C110 7 112 17 120 17 C128 17 134 14 148 12 C178 6 200 13 236 13" />
      <path pathLength="1" className="leaf" d="M120 6 C116 1 121 -1 124 2 C126 4 124 7 120 6 Z" />
    </svg>
  )
}

// Flowers in two corners of a box: top-left and top-right (mirrored) for Poruwa, so the brass
// lamp always hangs the right way up; top-left and bottom-right (turned) for Chapel
function Corners({ v, className = '' }) {
  const src = asset(v.folder, 'corner.webp')
  return (
    <>
      <img src={src} alt="" aria-hidden="true" className={`sk-corner tl ${className}`} />
      <img src={src} alt="" aria-hidden="true" className={`sk-corner ${v.mirrorCorners ? 'tr' : 'br'} ${className}`} />
    </>
  )
}

function SketchWedding({ variant, invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
  const v = VARIANTS[variant]
  const [phase, setPhase] = useState(startOpen ? 'open' : 'closed') // closed → opening → revealing → open
  const [loaded, setLoaded] = useState(0) // how many of the opening's two pictures have loaded
  const [waited, setWaited] = useState(false)
  const timers = useRef([])
  const openBtnRef = useRef(null)
  const headingRef = useRef(null)
  const latin = lang === 'en'
  const { one, two } = names(invitation)
  const ready = poster || loaded >= 2 || waited

  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  useEffect(() => {
    if (poster || phase !== 'closed') return undefined
    const id = setTimeout(() => setWaited(true), START_ANYWAY)
    return () => clearTimeout(id)
  }, [poster, phase])

  // Keyboard users land on the button once it appears; after opening, on the invitation
  useEffect(() => {
    if (poster) return undefined
    if (phase === 'open') {
      headingRef.current?.focus({ preventScroll: true })
      return undefined
    }
    if (phase !== 'closed' || !ready) return undefined
    const delay = prefersReducedMotion() ? 0 : 3900
    const id = setTimeout(() => openBtnRef.current?.focus({ preventScroll: true }), delay)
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

  const onPicture = () => setLoaded((n) => n + 1)
  const date = formatDate(invitation.eventDate, lang)
  const time = timeRange(invitation.eventTime, invitation.endTime, lang)
  const ceremonies = ceremonyList(invitation, lang)
  const photos = invitation.photos || []
  const local = latin ? '' : 'is-local'

  return (
    <div className={`sk-root sk-${variant}`}>
      {/* ---------- Opening: the sketch draws itself, then the colour washes in ---------- */}
      {phase !== 'open' && (
        <div
          className={`sk-opening sk-open-${v.opening} ${ready ? 'is-ready' : ''} ${phase !== 'closed' ? 'is-opening' : ''} ${phase === 'revealing' ? 'is-leaving' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          <Corners v={v} className="sk-bloom" />
          <div className="sk-stage" lang={lang}>
            <div className="sk-art">
              {v.opening === 'arch' ? (
                <img src={asset(v.folder, 'arch.webp')} alt="" className="sk-gate" onLoad={onPicture} onError={onPicture} />
              ) : (
                <img src={asset(v.folder, 'couple-sketch.webp')} alt="" className="sk-pencil" onLoad={onPicture} onError={onPicture} />
              )}
              <img src={asset(v.folder, 'couple.webp')} alt="" className="sk-colour" onLoad={onPicture} onError={onPicture} />
            </div>
            <div className="sk-words">
              <p className={`sk-eyebrow ${local} sk-step s1`}>{guestName ? t.forGuest(guestName) : t.youAreInvited}</p>
              <p className="sk-open-names sk-step s2">
                <span>{one}</span>
                <span className="sk-amp">{t.and}</span>
                <span>{two}</span>
              </p>
              {invitation.eventDate && (
                <p className={`sk-open-date ${local} sk-step s3`}>
                  <span className="sk-hair" aria-hidden="true" />
                  {formatDate(invitation.eventDate, lang, { day: 'numeric', month: 'long', year: 'numeric' })}
                  <span className="sk-hair" aria-hidden="true" />
                </p>
              )}
              <button ref={openBtnRef} type="button" className="sk-open-btn sk-step s4" onClick={enter} disabled={phase !== 'closed'}>
                {t.openInvitation}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- The invitation ---------- */}
      {(phase === 'revealing' || phase === 'open') && (
        <main className={`sk-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang}>
          <section className="sk-section sk-hero">
            <div className="sk-hero-art">
              <img src={asset(v.folder, 'couple.webp')} alt="" />
            </div>
            <div
              className="sk-card"
              style={{
                backgroundImage: `url(${asset(v.folder, 'paper.webp')})`,
              }}
            >
              <Corners v={v} />
              <div className="sk-card-body">
                <Reveal variant="fade">{!guestNamedInLine(invitation) && <p className="sk-greeting">{guestName ? t.dear(guestName) : t.dearGuest}</p>}</Reveal>
                {invitation.blessing && (
                  <Reveal variant="fade" delay={80}>
                    <p className="sk-blessing">
                      <Blessing text={invitation.blessing} />
                    </p>
                  </Reveal>
                )}
                <Reveal delay={150}>
                  {/* the hosts' own line replaces "together with their families" */}
                  {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`sk-eyebrow ${local} mt-6`}>{t.together}</p>}
                  {invitation.hostLine && <p className="sk-hostline">{invitation.hostLine}</p>}
                </Reveal>
                <h1 ref={headingRef} tabIndex={-1} className="sk-names outline-none">
                  <span className="sk-name" style={{ animationDelay: '0.3s' }}>
                    <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>{one}</NameWithParents>
                  </span>
                  <span className="sk-amp" style={{ animationDelay: '0.6s' }}>
                    {t.and}
                  </span>
                  <span className="sk-name" style={{ animationDelay: '0.8s' }}>
                    <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>{two}</NameWithParents>
                  </span>
                </h1>
                <Reveal delay={700}>
                  <Flourish />
                </Reveal>
                <Reveal delay={900}>
                  <p className="sk-message">{invitation.message || t.defaultInvite}</p>
                  <InviteLine invitation={invitation} guestName={guestName} />
                </Reveal>
              </div>
            </div>
          </section>

          {v.details ? (
            <section className="sk-section">
              <EventDetails variant={v.details} invitation={invitation} t={t} lang={lang} />
            </section>
          ) : (
            <>
              <section className="sk-section">
                <div className="sk-details">
                  <Reveal className="sk-panel">
                    <CalendarDays className="sk-icon" size={20} aria-hidden="true" />
                    <p className={`sk-eyebrow ${local}`}>{t.when}</p>
                    <p className="sk-panel-title">{date || '—'}</p>
                    {time && (
                      <p className="sk-sub inline-flex items-center gap-2">
                        <Clock size={15} aria-hidden="true" /> {time}
                      </p>
                    )}
                  </Reveal>
                  <Reveal className="sk-panel" delay={120}>
                    <MapPin className="sk-icon" size={20} aria-hidden="true" />
                    <p className={`sk-eyebrow ${local}`}>{t.where}</p>
                    <p className="sk-panel-title">{invitation.venueName || '—'}</p>
                    {invitation.address && <p className="sk-sub">{invitation.address}</p>}
                    {invitation.mapUrl && (
                      <a href={invitation.mapUrl} target="_blank" rel="noopener noreferrer" className="sk-link">
                        {t.viewMap}
                      </a>
                    )}
                  </Reveal>
                </div>
                {invitation.dressCode && (
                  <Reveal className="mt-6 text-center">
                    <p className="sk-sub inline-flex items-center gap-2">
                      <Shirt size={15} aria-hidden="true" /> {t.dressCode}: {invitation.dressCode}
                    </p>
                  </Reveal>
                )}
              </section>

              {/* Optional: Poruwa ceremony, church service, Nikah, Walima, ring ceremony, reception… */}
              {ceremonies.length > 0 && (
                <section className="sk-section" aria-labelledby="sk-cer-h">
                  <Reveal className="sk-panel">
                    <h2 id="sk-cer-h" className={`sk-eyebrow ${local}`}>
                      {t.programme}
                    </h2>
                    <Flourish className="small" />
                    <ol className="sk-ceremonies">
                      {ceremonies.map((c, i) => (
                        <li key={`${c.name}-${i}`}>
                          <p className="sk-cer-name">{c.name}</p>
                          {(c.dateText || c.timeText) && (
                            <p className="sk-cer-when">
                              {c.dateText && <span className="whitespace-nowrap">{c.dateText}</span>}
                              {c.dateText && c.timeText && ' · '}
                              {c.timeText && <span className="whitespace-nowrap">{c.timeText}</span>}
                            </p>
                          )}
                          {c.venue && <p className="sk-sub">{c.venue}</p>}
                          {c.mapUrl && (
                            <a href={c.mapUrl} target="_blank" rel="noopener noreferrer" className="sk-link ei-cer-map">
                              {t.viewMap}
                            </a>
                          )}
                          {c.note && <p className="sk-sub italic">{c.note}</p>}
                        </li>
                      ))}
                    </ol>
                  </Reveal>
                </section>
              )}
            </>
          )}

          {photos.length > 0 && (
            <section className="sk-section" aria-label={t.ourMoments}>
              <Reveal>
                <h2 className={`sk-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
                <Flourish className="small" />
              </Reveal>
              <div className={`sk-photos ${galleryClass(photos.length, 6)}`}>
                {photos.map((p, i) => (
                  <Reveal key={p.id} variant="scale" delay={i * 100} className="sk-photo">
                    <img src={p.url} alt="" loading="lazy" />
                  </Reveal>
                ))}
              </div>
            </section>
          )}

          <section className="sk-section sk-last" aria-labelledby="sk-rsvp-h">
            {v.details ? (
              <OpenReply invitation={invitation} t={t} lang={lang} rsvp={rsvp} id="sk-rsvp-h" />
            ) : (
              <Reveal className="sk-panel sk-rsvp">
                <p className={`sk-eyebrow ${local}`}>{t.kindlyReply}</p>
                <h2 id="sk-rsvp-h" className="sk-panel-title big">
                  {t.rsvpPrompt}
                </h2>
                {invitation.rsvpDeadline && (
                  <p className="sk-sub">
                    {t.rsvpBy(
                      formatDate(invitation.rsvpDeadline, lang, {
                        day: 'numeric',
                        month: 'long',
                        year: 'numeric',
                      }),
                    )}
                  </p>
                )}
                <div className="mx-auto max-w-md">{rsvp}</div>
              </Reveal>
            )}
            <Reveal className="sk-closing">
              <Flourish className="small" />
              <p className="sk-sign">
                {one} <span className="sk-amp">{t.and}</span> {two}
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

export function PoruwaSketch(props) {
  return <SketchWedding variant="poruwa" {...props} />
}

export function ChapelSketch(props) {
  return <SketchWedding variant="chapel" {...props} />
}

export function GardenNikah(props) {
  return <SketchWedding variant="garden" {...props} />
}

export function ManavaraiSketch(props) {
  return <SketchWedding variant="manavarai" {...props} />
}

export function RingCeremony(props) {
  return <SketchWedding variant="rings" {...props} />
}
