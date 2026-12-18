// Old Ceylon Romance: a 1920s Ceylon love letter in ivory and dull gold, with an engraved
// tea-estate stamp and pressed frangipani (pictures in /public/old-ceylon).
//
// Opening ("The letter"): an old envelope arrives on a pale linen writing desk with its stamp; the
// postmark comes down, the flap lifts and the letter rises out. The letter then unfolds in
// three folds like real paper, and a fountain pen writes the couple's names in ink. Tapping
// starts the music (if chosen) and the screen fades into the invitation.
//
// The invitation: the letter's pages laid on the desk one after another, each set down at a
// slight angle, with the stamp, a pressed frangipani and a signed farewell.

import { useEffect, useRef, useState } from 'react'
import { EventDetails, OpenReply } from './DetailLayouts'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { names, prefersReducedMotion, galleryClass } from './shared'
import { formatDate } from '../strings'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'
import './oldCeylon.css'

const FOLDER = 'old-ceylon'
const asset = (file) => `${import.meta.env.BASE_URL}${FOLDER}/${file}`

// After the tap (ms): the screen fades into the invitation
const REVEAL_AT = 700
const DONE_AT = 1500
// If the pictures are slow to load, start the opening anyway after this long (ms)
const START_ANYWAY = 2500

// The postmark: rings and wavy lines, with the wedding date in numbers
function Postmark({ date, className = '' }) {
  const d = date ? String(date).slice(0, 10).split('-') : null
  const label = d && d.length === 3 ? `${Number(d[2])} · ${Number(d[1])} · ${d[0]}` : ''
  return (
    <svg className={`oc-postmark ${className}`} viewBox="0 0 200 90" aria-hidden="true" focusable="false">
      <circle cx="45" cy="45" r="38" />
      <circle cx="45" cy="45" r="30" />
      {label && (
        <text x="45" y="49" textAnchor="middle">
          {label}
        </text>
      )}
      {[22, 36, 50, 64].map((y) => (
        <path key={y} d={`M88 ${y} q12 -7 24 0 t24 0 t24 0 t24 0`} />
      ))}
    </svg>
  )
}

// A name written in ink, with the fountain pen moving along as it writes
function InkLine({ children, n }) {
  return (
    <span className={`oc-ink-line l${n}`}>
      <span className="oc-ink">{children}</span>
      <img src={asset('pen.webp')} alt="" aria-hidden="true" className="oc-pen" />
    </span>
  )
}

export default function OldCeylon({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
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
    ;['envelope.webp', 'paper.webp', 'stamp.webp'].forEach((f) => {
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
    const id = setTimeout(() => openBtnRef.current?.focus({ preventScroll: true }), prefersReducedMotion() ? 0 : 6400)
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
  const envelope = { backgroundImage: `url(${asset('envelope.webp')})` }

  return (
    <div className="oc-root">
      {/* ---------- Opening: the envelope, the letter unfolding, the pen ---------- */}
      {phase !== 'open' && (
        <div
          className={`oc-opening ${ready ? 'is-ready' : ''} ${phase !== 'closed' ? 'is-opening' : ''} ${phase === 'revealing' ? 'is-leaving' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          {/* the envelope: inside, the letter, the front, then the flap */}
          <div className="oc-env" aria-hidden="true">
            <span className="oc-env-inside" />
            <span className="oc-env-letter" style={paper} />
            <span className="oc-env-body" style={envelope} />
            <span className="oc-env-flap" style={envelope} />
            <img src={asset('stamp.webp')} alt="" className="oc-env-stamp" />
            <Postmark date={invitation.eventDate} className="oc-env-mark" />
          </div>

          <div className="oc-stage" lang={lang}>
            {/* the letter, folded in three, then opened out */}
            <div className="oc-letter">
              <span className="oc-fold top" style={paper} aria-hidden="true" />
              <span className="oc-fold mid" style={paper} aria-hidden="true" />
              <span className="oc-fold bottom" style={paper} aria-hidden="true" />
              {/* once open, the letter lies flat: one sheet with a gold frame and the faintest creases */}
              <span className="oc-flat" style={paper} aria-hidden="true" />
              <img src={asset('stamp.webp')} alt="" aria-hidden="true" className="oc-letter-stamp" />
              <Postmark date={invitation.eventDate} className="oc-letter-mark" />
              <div className="oc-letter-words">
                <p className={`oc-eyebrow ${local} oc-step s1`}>{guestName ? t.forGuest(guestName) : t.youAreInvited}</p>
                <p className="oc-open-names">
                  <InkLine n={1}>{one}</InkLine>
                  <span className="oc-amp oc-step s2">{t.and}</span>
                  <InkLine n={2}>{two}</InkLine>
                </p>
                <span className="oc-rule oc-step s3" aria-hidden="true" />
                {invitation.eventDate && (
                  <p className={`oc-open-date ${local} oc-step s3`}>{formatDate(invitation.eventDate, lang, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                )}
              </div>
              <img src={asset('frangipani.webp')} alt="" aria-hidden="true" className="oc-letter-flowers" />
            </div>
            <button ref={openBtnRef} type="button" className="oc-open-btn oc-step s4" onClick={enter} disabled={phase !== 'closed'}>
              {t.openInvitation}
            </button>
          </div>
        </div>
      )}

      {/* ---------- The invitation: the letter's pages on the desk ---------- */}
      {(phase === 'revealing' || phase === 'open') && (
        <main className={`oc-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang}>
          <Reveal variant="fade" className="oc-sheet oc-hero" style={paper}>
            <img src={asset('stamp.webp')} alt="" aria-hidden="true" className="oc-stamp" />
            <Postmark date={invitation.eventDate} className="oc-mark" />
            {!guestNamedInLine(invitation) && <p className="oc-greeting">{guestName ? t.dear(guestName) : t.dearGuest}</p>}
            {invitation.blessing && (
              <p className="oc-blessing">
                <Blessing text={invitation.blessing} />
              </p>
            )}
            {/* the hosts' own line replaces "together with their families" */}
            {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`oc-eyebrow ${local} mt-5`}>{t.together}</p>}
            {invitation.hostLine && <p className="oc-hostline">{invitation.hostLine}</p>}
            <h1 ref={headingRef} tabIndex={-1} className="oc-names outline-none">
              <span className="oc-name oc-write" style={{ animationDelay: '0.5s' }}>
                <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>{one}</NameWithParents>
              </span>
              <span className="oc-amp oc-fadein" style={{ animationDelay: '1.3s' }}>
                {t.and}
              </span>
              <span className="oc-name oc-write" style={{ animationDelay: '1.5s' }}>
                <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>{two}</NameWithParents>
              </span>
            </h1>
            <span className="oc-rule" aria-hidden="true" />
            <p className="oc-message">{invitation.message || t.defaultInvite}</p>
            <InviteLine invitation={invitation} guestName={guestName} />
          </Reveal>

          <Reveal variant="fade" className="oc-sheet tilt-r" style={paper}>
            <EventDetails variant="printed" invitation={invitation} t={t} lang={lang} />
          </Reveal>

          {photos.length > 0 && (
            <section className="oc-photos-wrap" aria-label={t.ourMoments}>
              <div className={`oc-photos ${galleryClass(photos.length, 6)}`}>
                {photos.map((p, i) => (
                  <Reveal key={p.id} variant="fade" delay={i * 110} className="oc-photo">
                    <img src={p.url} alt="" loading="lazy" />
                  </Reveal>
                ))}
              </div>
            </section>
          )}

          <Reveal variant="fade" className="oc-sheet tilt-l oc-last" style={paper}>
            <OpenReply invitation={invitation} t={t} lang={lang} rsvp={rsvp} id="oc-rsvp-h" />
            <div className="oc-closing">
              <span className="oc-rule" aria-hidden="true" />
              <p className="oc-sign">
                {one} <span className="oc-amp">{t.and}</span> {two}
              </p>
              {guestName && (
                <p className="mx-auto mt-4 max-w-sm text-[12px]" style={{ color: 'var(--ei-muted)' }}>
                  {t.personalNote(guestName)}
                </p>
              )}
            </div>
            <img src={asset('frangipani.webp')} alt="" aria-hidden="true" className="oc-flowers" loading="lazy" />
          </Reveal>
        </main>
      )}

      <MusicButton music={music} labels={t} />
    </div>
  )
}
