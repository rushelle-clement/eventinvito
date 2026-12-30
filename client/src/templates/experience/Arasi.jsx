// Arasi (அரசி, queen): a Tamil wedding in maroon and dull gold; a maroon arch with a fine gold
// border on ivory paisley damask, and a gold mandala behind the names (pictures in /public/arasi).
//
// Opening ("The arch draws in"): on the damask paper, a dull gold line traces the arch from its
// peak down both sides, the inner line follows, the patterned maroon fills in, and the gold mandala
// appears and turns slowly behind the words. Then the guest's name, the couple's names, the date,
// the venue and "Open Invitation" appear inside the arch. Tapping starts the music (if chosen) and
// the screen fades into the invitation.
//
// The invitation: maroon cards with fine gold borders on the damask; the names card is topped with
// the arch, every detail together in one printed-style card, and the mandala at the sign-off.

import { useEffect, useRef, useState } from 'react'
import { OpenReply } from './DetailLayouts'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { names, prefersReducedMotion, galleryClass, ceremonyList } from './shared'
import { formatDate, formatTime } from '../strings'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'
import './arasi.css'

const FOLDER = 'arasi'
const asset = (file) => `${import.meta.env.BASE_URL}${FOLDER}/${file}`

// After the tap (ms): the screen fades into the invitation
const REVEAL_AT = 700
const DONE_AT = 1500
// If the pictures are slow to load, start the opening anyway after this long (ms)
const START_ANYWAY = 2500

const ARCH = 'M8 632 L8 252.4 A50.2 50.2 0 0 1 17 197.4 A50.8 50.8 0 0 1 46.6 149.3 A50.3 50.3 0 0 1 88.1 111.8 A50.3 50.3 0 0 1 133.6 79.4 C170.1 74.1 196 55.3 200 35.6 C204 55.3 229.9 74.1 266.4 79.4 A50.3 50.3 0 0 1 311.9 111.8 A50.3 50.3 0 0 1 353.4 149.3 A50.8 50.8 0 0 1 383 197.4 A50.2 50.2 0 0 1 392 252.4 L392 632 Z'
const ARCH_IN = 'M20 620 L20 256 A46.8 46.8 0 0 1 28.6 204.7 A46.6 46.6 0 0 1 56.2 160.9 A47.5 47.5 0 0 1 95.6 125.9 A47.1 47.1 0 0 1 138.5 95.9 C172.3 91.1 196.3 74 200 56 C203.7 74 227.7 91.1 261.5 95.9 A47.1 47.1 0 0 1 304.4 125.9 A47.5 47.5 0 0 1 343.8 160.9 A46.6 46.6 0 0 1 371.4 204.7 A46.8 46.8 0 0 1 380 256 L380 620 Z'
const CAP = 'M1.5 262 L1.5 250.4 A52.2 52.2 0 0 1 10.8 193.2 A52.2 52.2 0 0 1 41 143.6 A52.8 52.8 0 0 1 84.3 104 A52.2 52.2 0 0 1 131.4 70.2 C169.1 64.7 195.9 45.1 200 24.6 C204.1 45.1 230.9 64.7 268.6 70.2 A52.2 52.2 0 0 1 315.7 104 A52.8 52.8 0 0 1 359 143.6 A52.2 52.2 0 0 1 389.2 193.2 A52.2 52.2 0 0 1 398.5 250.4 L398.5 262'
const CAP_IN = 'M16 262 L16 254.8 A48.1 48.1 0 0 1 24.8 202.1 A47.8 47.8 0 0 1 53 157.1 A48 48 0 0 1 92.7 121.5 A48.9 48.9 0 0 1 137.1 90.2 C171.7 85.3 196.2 67.7 200 49.2 C203.8 67.7 228.3 85.3 262.9 90.2 A48.9 48.9 0 0 1 307.3 121.5 A48 48 0 0 1 347 157.1 A47.8 47.8 0 0 1 375.2 202.1 A48.1 48.1 0 0 1 384 254.8 L384 262'

// The maroon arch with its gold border; the patterned maroon and the mandala are clipped to it.
// "id" keeps the pattern and clip names apart when there is more than one arch on the page.
function Arch({ id, className = '' }) {
  return (
    <svg className={`ars-arch-svg ${className}`} viewBox="0 0 400 640" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
      <defs>
        <pattern id={`${id}-silk`} patternUnits="userSpaceOnUse" width="170" height="170">
          <image href={asset('maroon.webp')} width="170" height="170" />
        </pattern>
        <clipPath id={`${id}-clip`}>
          <path d={ARCH} />
        </clipPath>
      </defs>
      <path d={ARCH} className="ars-fill" fill={`url(#${id}-silk)`} />
      <g clipPath={`url(#${id}-clip)`}>
        <image href={asset('mandala.webp')} x="40" y="250" width="320" height="320" className="ars-mandala" />
      </g>
      <path d={ARCH} pathLength="1" className="ars-line outer" />
      <path d={ARCH_IN} pathLength="1" className="ars-line inner" />
    </svg>
  )
}

// The top of the arch, crowning the names card
function Cap() {
  return (
    <svg className="ars-cap" viewBox="0 0 400 262" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <pattern id="ars-cap-silk" patternUnits="userSpaceOnUse" width="170" height="170">
          <image href={asset('maroon.webp')} width="170" height="170" />
        </pattern>
      </defs>
      <path d={CAP + ' Z'} fill="url(#ars-cap-silk)" />
      <path d={CAP} className="ars-capline" vectorEffect="non-scaling-stroke" />
      <path d={CAP_IN} className="ars-capline inner" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

// The details as on a printed card: the month, the day large between the weekday and the time,
// the year; then the venue, the dress code and the programme, all centred
function Details({ invitation, t, lang }) {
  const local = lang === 'en' ? '' : 'is-local'
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(invitation.eventDate || '')
  const opt = (o) => formatDate(invitation.eventDate, lang, o)
  const start = formatTime(invitation.eventTime, lang)
  const end = formatTime(invitation.endTime, lang)
  const ceremonies = ceremonyList(invitation, lang)
  return (
    <div className="ars-dt">
      {iso ? (
        <Reveal className="ars-dt-date" variant="scale">
          <p className={`ars-dt-month ${local}`}>{opt({ month: 'long' })}</p>
          <div className="ars-dt-row">
            <span className="ars-dt-side">{opt({ weekday: 'long' })}</span>
            <span className="ars-dt-day">{Number(iso[3])}</span>
            <span className="ars-dt-side">
              {start || '—'}
              {start && end && <span className="ars-dt-end">– {end}</span>}
            </span>
          </div>
          <p className="ars-dt-year">{iso[1]}</p>
        </Reveal>
      ) : (
        <p className="ars-dt-venue">—</p>
      )}
      <Reveal delay={150}>
        <span className="ars-rule" aria-hidden="true" />
        <p className={`ars-dt-label ${local}`}>{t.where}</p>
        <p className="ars-dt-venue">{invitation.venueName || '—'}</p>
        {invitation.address && <p className="ars-dt-sub">{invitation.address}</p>}
        {invitation.mapUrl && (
          <a href={invitation.mapUrl} target="_blank" rel="noopener noreferrer" className="ars-dt-map">
            {t.viewMap}
          </a>
        )}
        {invitation.dressCode && (
          <p className="ars-dt-dress">
            <span className={`ars-dt-label ${local}`}>{t.dressCode}</span> {invitation.dressCode}
          </p>
        )}
      </Reveal>
      {ceremonies.length > 0 && (
        <Reveal className="ars-dt-prog" delay={250}>
          <p className={`ars-dt-progtitle ${local}`}>
            <span aria-hidden="true" />
            {t.programme}
            <span aria-hidden="true" />
          </p>
          <ol>
            {ceremonies.map((c, i) => (
              <li key={`${c.name}-${i}`}>
                <span className="ars-dt-ctime">{[c.dateText, c.timeText].filter(Boolean).join(' · ') || '—'}</span>
                <span className="ars-dt-cname">{c.name}</span>
                {c.venue && <span className="ars-dt-sub">{c.venue}</span>}
                {c.note && <span className="ars-dt-sub ars-dt-note">{c.note}</span>}
                {c.mapUrl && (
                  <a href={c.mapUrl} target="_blank" rel="noopener noreferrer" className="ars-dt-map">
                    {t.viewMap}
                  </a>
                )}
              </li>
            ))}
          </ol>
        </Reveal>
      )}
    </div>
  )
}

export default function Arasi({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
  const [phase, setPhase] = useState(startOpen ? 'open' : 'closed') // closed → opening → revealing → open
  const [loaded, setLoaded] = useState(0)
  const [waited, setWaited] = useState(false)
  const timers = useRef([])
  const openBtnRef = useRef(null)
  const headingRef = useRef(null)
  const latin = lang === 'en'
  const local = latin ? '' : 'is-local'
  const { one, two } = names(invitation)
  const ready = poster || loaded >= 4 || waited

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  useEffect(() => {
    if (poster || startOpen) return undefined
    let live = true
    ;['bg-portrait.webp', 'maroon.webp', 'mandala.webp', 'bg-wide.webp'].forEach((f) => {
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
    const id = setTimeout(() => openBtnRef.current?.focus({ preventScroll: true }), prefersReducedMotion() ? 0 : 4300)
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
  // ivory paisley damask (a tall picture on phones, a wide one on wider screens)
  const paper = { '--ars-bg-p': `url(${asset('bg-portrait.webp')})`, '--ars-bg-l': `url(${asset('bg-wide.webp')})` }
  const maroon = { '--ars-maroon': `url(${asset('maroon.webp')})` }

  return (
    <div className="ars-root">
      {/* ---------- Opening: the arch draws in ---------- */}
      {phase !== 'open' && (
        <div
          className={`ars-opening ${ready ? 'is-ready' : ''} ${phase !== 'closed' ? 'is-opening' : ''} ${phase === 'revealing' ? 'is-leaving' : ''}`}
          style={paper}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          <div className="ars-frame">
            <Arch id="ars-open" />
          <div className="ars-words" lang={lang}>
            <p className={`ars-eyebrow ${local} ars-step s2`}>{guestName ? t.forGuest(guestName) : t.youAreInvited}</p>
            <p className="ars-open-names">
              <span className="ars-step s3">{one}</span>
              <span className="ars-and ars-step s4">{t.and}</span>
              <span className="ars-step s5">{two}</span>
            </p>
            {invitation.eventDate && (
              <p className={`ars-open-date ${local} ars-step s6`}>
                {formatDate(invitation.eventDate, lang, { day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            )}
            {invitation.venueName && <p className="ars-open-venue ars-step s6">{invitation.venueName}</p>}
            <button ref={openBtnRef} type="button" className="ars-open-btn ars-step s7" onClick={enter} disabled={phase !== 'closed'}>
              {t.openInvitation}
            </button>
          </div>
          </div>
        </div>
      )}

      {/* ---------- The invitation: maroon cards on ivory damask ---------- */}
      {(phase === 'revealing' || phase === 'open') && (
        <main className={`ars-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang}>
          {/* the damask stays put behind the cards as they scroll */}
          <div className="ars-invite-bg" style={paper} aria-hidden="true" />
          <section className="ars-section">
            <div style={maroon} className="ars-card ars-hero">
              <Cap />
              <Reveal variant="fade">
                {invitation.blessing && (
                  <p className="ars-blessing">
                    <Blessing text={invitation.blessing} />
                  </p>
                )}
                {!guestNamedInLine(invitation) && <p className={`ars-greeting ${local}`}>{guestName ? t.dear(guestName) : t.dearGuest}</p>}
                {/* the hosts' own line replaces "together with their families" */}
                {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`ars-eyebrow ${local} mt-4`}>{t.together}</p>}
                {invitation.hostLine && <p className="ars-hostline">{invitation.hostLine}</p>}
              </Reveal>
              <h1 ref={headingRef} tabIndex={-1} className="ars-names outline-none">
                <span className="ars-name">
                  <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>
                    {one}
                  </NameWithParents>
                </span>
                <span className="ars-and">{t.and}</span>
                <span className="ars-name">
                  <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>
                    {two}
                  </NameWithParents>
                </span>
              </h1>
              <Reveal delay={500}>
                <span className="ars-rule" aria-hidden="true" />
                <p className="ars-message">{invitation.message || t.defaultInvite}</p>
                <InviteLine invitation={invitation} guestName={guestName} />
              </Reveal>
            </div>
          </section>

          {/* the date, time, venue, dress code and celebrations together, in one card, as on a printed invitation */}
          <section className="ars-section">
            <div style={maroon} className="ars-card ars-details">
              <Details invitation={invitation} t={t} lang={lang} />
            </div>
          </section>

          {photos.length > 0 && (
            <section className="ars-section" aria-label={t.ourMoments}>
              <div style={maroon} className="ars-card">
                <Reveal>
                  <h2 className={`ars-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
                  <span className="ars-rule" aria-hidden="true" />
                </Reveal>
                <div className={`ars-photos ${galleryClass(photos.length, 6)}`}>
                  {photos.map((p, i) => (
                    <Reveal key={p.id} variant="fade" delay={i * 110} className="ars-photo">
                      <img src={p.url} alt="" loading="lazy" />
                    </Reveal>
                  ))}
                </div>
              </div>
            </section>
          )}

          <section className="ars-section ars-last">
            <div style={maroon} className="ars-card">
              <OpenReply invitation={invitation} t={t} lang={lang} rsvp={rsvp} id="ars-rsvp-h" />
              <Reveal className="ars-closing">
                <span className="ars-rule" aria-hidden="true" />
                <p className="ars-sign">
                  {one} <span className="ars-and">{t.and}</span> {two}
                </p>
                {guestName && (
                  <p className="mx-auto mt-4 max-w-sm text-[12px]" style={{ color: 'var(--ei-muted)' }}>
                    {t.personalNote(guestName)}
                  </p>
                )}
                <img src={asset('mandala.webp')} alt="" aria-hidden="true" className="ars-sign-mandala" loading="lazy" />
              </Reveal>
            </div>
          </section>
        </main>
      )}

      <MusicButton music={music} labels={t} />
    </div>
  )
}
