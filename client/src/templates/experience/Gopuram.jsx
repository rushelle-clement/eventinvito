// Gopuram (கோபுரம், temple tower): a Tamil wedding in watercolour, temple towers on both sides
// in terracotta and teal on cream paper (pictures in /public/gopuram).
//
// Opening ("Rise from mist"): the screen starts veiled in a soft morning mist; the temple towers rise
// on both sides and the lotus pond appears as the mist lifts and drifts away. Lord Ganesha's emblem
// appears in terracotta, then the guest's name, the couple's names, the date, the venue and "Open
// Invitation", together in the middle. Tapping starts the music (if chosen) and the screen fades
// into the invitation.
//
// The invitation: cream cards with fine terracotta frames on the watercolour paper; every detail
// together in one printed-style card, and the lotus pond at the sign-off.

import { useEffect, useRef, useState } from 'react'
import { OpenReply } from './DetailLayouts'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { names, prefersReducedMotion, galleryClass, ceremonyList } from './shared'
import { formatDate, formatTime } from '../strings'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'
import './gopuram.css'

const FOLDER = 'gopuram'
const asset = (file) => `${import.meta.env.BASE_URL}${FOLDER}/${file}`

// After the tap (ms): the screen fades into the invitation
const REVEAL_AT = 700
const DONE_AT = 1500
// If the pictures are slow to load, start the opening anyway after this long (ms)
const START_ANYWAY = 2500

// Lord Ganesha's emblem: the line drawing as a mask, filled with terracotta
function Emblem({ className = '' }) {
  return <span className={`gpr-emblem ${className}`} style={{ '--gpr-emblem': `url(${asset('ganesha.webp')})` }} aria-hidden="true" />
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
    <div className="gpr-dt">
      {iso ? (
        <Reveal className="gpr-dt-date" variant="scale">
          <p className={`gpr-dt-month ${local}`}>{opt({ month: 'long' })}</p>
          <div className="gpr-dt-row">
            <span className="gpr-dt-side">{opt({ weekday: 'long' })}</span>
            <span className="gpr-dt-day">{Number(iso[3])}</span>
            <span className="gpr-dt-side">
              {start || '—'}
              {start && end && <span className="gpr-dt-end">– {end}</span>}
            </span>
          </div>
          <p className="gpr-dt-year">{iso[1]}</p>
        </Reveal>
      ) : (
        <p className="gpr-dt-venue">—</p>
      )}
      <Reveal delay={150}>
        <span className="gpr-rule" aria-hidden="true" />
        <p className={`gpr-dt-label ${local}`}>{t.where}</p>
        <p className="gpr-dt-venue">{invitation.venueName || '—'}</p>
        {invitation.address && <p className="gpr-dt-sub">{invitation.address}</p>}
        {invitation.mapUrl && (
          <a href={invitation.mapUrl} target="_blank" rel="noopener noreferrer" className="gpr-dt-map">
            {t.viewMap}
          </a>
        )}
        {invitation.dressCode && (
          <p className="gpr-dt-dress">
            <span className={`gpr-dt-label ${local}`}>{t.dressCode}</span> {invitation.dressCode}
          </p>
        )}
      </Reveal>
      {ceremonies.length > 0 && (
        <Reveal className="gpr-dt-prog" delay={250}>
          <p className={`gpr-dt-progtitle ${local}`}>
            <span aria-hidden="true" />
            {t.programme}
            <span aria-hidden="true" />
          </p>
          <ol>
            {ceremonies.map((c, i) => (
              <li key={`${c.name}-${i}`}>
                <span className="gpr-dt-ctime">{[c.dateText, c.timeText].filter(Boolean).join(' · ') || '—'}</span>
                <span className="gpr-dt-cname">{c.name}</span>
                {c.venue && <span className="gpr-dt-sub">{c.venue}</span>}
                {c.note && <span className="gpr-dt-sub gpr-dt-note">{c.note}</span>}
                {c.mapUrl && (
                  <a href={c.mapUrl} target="_blank" rel="noopener noreferrer" className="gpr-dt-map">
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

// The lotus pond, a watercolour strip
const Pond = ({ className = '' }) => <img src={asset('pond.webp')} alt="" aria-hidden="true" className={`gpr-pond ${className}`} decoding="async" />

export default function Gopuram({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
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
    ;['bg-portrait.webp', 'tower.webp', 'tower-r.webp', 'pond.webp'].forEach((f) => {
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
  // cream watercolour paper (a tall picture on phones, a wide one on wider screens)
  const paper = { '--gpr-bg-p': `url(${asset('bg-portrait.webp')})`, '--gpr-bg-l': `url(${asset('bg-wide.webp')})` }

  return (
    <div className="gpr-root">
      {/* ---------- Opening: the temple towers rise from the mist ---------- */}
      {phase !== 'open' && (
        <div
          className={`gpr-opening ${ready ? 'is-ready' : ''} ${phase !== 'closed' ? 'is-opening' : ''} ${phase === 'revealing' ? 'is-leaving' : ''}`}
          style={paper}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          <img src={asset('tower.webp')} alt="" aria-hidden="true" className="gpr-tower left" decoding="async" />
          <img src={asset('tower-r.webp')} alt="" aria-hidden="true" className="gpr-tower right" decoding="async" />
          <Pond />
          {/* the morning mist: a veil that clears, and wisps that drift up and away */}
          <span className="gpr-veil" aria-hidden="true" />
          <img src={asset('mist.webp')} alt="" aria-hidden="true" className="gpr-mist m1" decoding="async" />
          <img src={asset('mist.webp')} alt="" aria-hidden="true" className="gpr-mist m2" decoding="async" />
          <div className="gpr-words" lang={lang}>
            <Emblem className="gpr-step s1" />
            <p className={`gpr-eyebrow ${local} gpr-step s2`}>{guestName ? t.forGuest(guestName) : t.youAreInvited}</p>
            <p className="gpr-open-names">
              <span className="gpr-step s3">{one}</span>
              <span className="gpr-and gpr-step s4">{t.and}</span>
              <span className="gpr-step s5">{two}</span>
            </p>
            {invitation.eventDate && (
              <p className={`gpr-open-date ${local} gpr-step s6`}>
                {formatDate(invitation.eventDate, lang, { day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            )}
            {invitation.venueName && <p className="gpr-open-venue gpr-step s6">{invitation.venueName}</p>}
            <button ref={openBtnRef} type="button" className="gpr-open-btn gpr-step s7" onClick={enter} disabled={phase !== 'closed'}>
              {t.openInvitation}
            </button>
          </div>
        </div>
      )}

      {/* ---------- The invitation: cream cards on watercolour paper ---------- */}
      {(phase === 'revealing' || phase === 'open') && (
        <main className={`gpr-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang}>
          {/* the parchment stays put behind the cards as they scroll */}
          <div className="gpr-invite-bg" style={paper} aria-hidden="true">
            {/* the temple towers and the lotus pond, blended into the paper behind the cards */}
            <img src={asset('tower.webp')} alt="" className="gpr-bg-tower left" loading="lazy" />
            <img src={asset('tower-r.webp')} alt="" className="gpr-bg-tower right" loading="lazy" />
            <img src={asset('pond.webp')} alt="" className="gpr-bg-pond" loading="lazy" />
          </div>
          <section className="gpr-section">
            <div className="gpr-card gpr-hero">
              <Reveal variant="fade">
                <Emblem className="in-card" />
                {invitation.blessing && (
                  <p className="gpr-blessing">
                    <Blessing text={invitation.blessing} />
                  </p>
                )}
                {!guestNamedInLine(invitation) && <p className={`gpr-greeting ${local}`}>{guestName ? t.dear(guestName) : t.dearGuest}</p>}
                {/* the hosts' own line replaces "together with their families" */}
                {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`gpr-eyebrow ${local} mt-4`}>{t.together}</p>}
                {invitation.hostLine && <p className="gpr-hostline">{invitation.hostLine}</p>}
              </Reveal>
              <h1 ref={headingRef} tabIndex={-1} className="gpr-names outline-none">
                <span className="gpr-name">
                  <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>
                    {one}
                  </NameWithParents>
                </span>
                <span className="gpr-and">{t.and}</span>
                <span className="gpr-name">
                  <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>
                    {two}
                  </NameWithParents>
                </span>
              </h1>
              <Reveal delay={500}>
                <span className="gpr-rule" aria-hidden="true" />
                <p className="gpr-message">{invitation.message || t.defaultInvite}</p>
                <InviteLine invitation={invitation} guestName={guestName} />
              </Reveal>
            </div>
          </section>

          {/* the date, time, venue, dress code and celebrations together, in one card, as on a printed invitation */}
          <section className="gpr-section">
            <div className="gpr-card gpr-details">
              <Details invitation={invitation} t={t} lang={lang} />
            </div>
          </section>

          {photos.length > 0 && (
            <section className="gpr-section" aria-label={t.ourMoments}>
              <div className="gpr-card">
                <Reveal>
                  <h2 className={`gpr-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
                  <span className="gpr-rule" aria-hidden="true" />
                </Reveal>
                <div className={`gpr-photos ${galleryClass(photos.length, 6)}`}>
                  {photos.map((p, i) => (
                    <Reveal key={p.id} variant="fade" delay={i * 110} className="gpr-photo">
                      <img src={p.url} alt="" loading="lazy" />
                    </Reveal>
                  ))}
                </div>
              </div>
            </section>
          )}

          <section className="gpr-section gpr-last">
            <div className="gpr-card">
              <OpenReply invitation={invitation} t={t} lang={lang} rsvp={rsvp} id="gpr-rsvp-h" />
              <Reveal className="gpr-closing">
                <span className="gpr-rule" aria-hidden="true" />
                <p className="gpr-sign">
                  {one} <span className="gpr-and">{t.and}</span> {two}
                </p>
                {guestName && (
                  <p className="mx-auto mt-4 max-w-sm text-[12px]" style={{ color: 'var(--ei-muted)' }}>
                    {t.personalNote(guestName)}
                  </p>
                )}
                <Pond className="is-small" />
              </Reveal>
            </div>
          </section>
        </main>
      )}

      <MusicButton music={music} labels={t} />
    </div>
  )
}
