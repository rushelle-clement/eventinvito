// First Birthday (Pink) and First Birthday (Blue): the same hand-painted first-birthday design in
// two colours, with pictures in /public/first-birthday-pink and /public/first-birthday-blue
// (a baby with a teddy and a "1" cake, a bunch of balloons, bunting corners, starry paper).
//
// Opening ("Balloons float up"): a bunch of balloons floats up from below and bobs in the middle;
// then it lifts away to the sky and shows the painted baby, the bunting corners, the guest's name,
// the child's name, a big "1st" and the date. Tapping starts the music (if chosen), the words lift
// away and the screen fades into the invitation.
//
// The invitation uses the hand-painted designs' layout and styles (sketchWedding.css): the painting
// at the top, a cream paper card with bunting corners, panels with a fine double line, photos in
// white frames.

import { useEffect, useRef, useState } from 'react'
import { CalendarDays, Clock, MapPin, Shirt } from 'lucide-react'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { ceremonyList, prefersReducedMotion, timeRange, galleryClass } from './shared'
import { formatDate } from '../strings'
import './sketchWedding.css'
import './firstBirthday.css'
import { InviteLine } from './Wording'
import { guestNamedInLine } from '../wording'

const REVEAL_AT = 700
const DONE_AT = 1500
const START_ANYWAY = 2500

const asset = (colour, file) => `${import.meta.env.BASE_URL}first-birthday-${colour}/${file}`

// A small ink flourish with a star that draws itself when it scrolls into view
function Flourish({ className = '' }) {
  return (
    <svg className={`sk-flourish ${className}`} viewBox="0 0 240 24" aria-hidden="true">
      <path pathLength="1" d="M4 13 C40 13 62 7 96 12 C106 13.5 110 13 113 12" />
      <path pathLength="1" d="M236 13 C200 13 178 7 144 12 C134 13.5 130 13 127 12" />
      <path pathLength="1" className="leaf" d="M120 3 L122.6 9.4 L129.5 9.8 L124.2 14.2 L126 21 L120 17.2 L114 21 L115.8 14.2 L110.5 9.8 L117.4 9.4 Z" />
    </svg>
  )
}

// The age, big, with its "st" / "nd" and "Birthday" under it (or just "Birthday" with no age)
function Age({ age, t, latin, className = '' }) {
  if (age == null || age === '') return <p className={`fb-age-only ${className}`}>{t.bdayAge(null)}</p>
  const suffix = latin ? t.bdaySuffix(Number(age)) : ''
  return (
    <p className={`fb-age ${className}`}>
      <span className="fb-age-num">
        {age}
        {suffix && <sup>{suffix}</sup>}
      </span>
      <span className="fb-age-cap">{t.bdayNumCaption}</span>
    </p>
  )
}

function FirstBirthday({ colour, invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
  const [phase, setPhase] = useState(startOpen ? 'open' : 'closed')
  const [loaded, setLoaded] = useState(0)
  const [waited, setWaited] = useState(false)
  const timers = useRef([])
  const openBtnRef = useRef(null)
  const headingRef = useRef(null)
  const latin = lang === 'en'
  const local = latin ? '' : 'is-local'
  const name = invitation.celebrant || '…'
  const ready = poster || loaded >= 2 || waited

  useEffect(() => () => timers.current.forEach(clearTimeout), [])
  useEffect(() => {
    if (poster || phase !== 'closed') return undefined
    const id = setTimeout(() => setWaited(true), START_ANYWAY)
    return () => clearTimeout(id)
  }, [poster, phase])

  useEffect(() => {
    if (poster) return undefined
    if (phase === 'open') {
      headingRef.current?.focus({ preventScroll: true })
      return undefined
    }
    if (phase !== 'closed' || !ready) return undefined
    const id = setTimeout(() => openBtnRef.current?.focus({ preventScroll: true }), prefersReducedMotion() ? 0 : 3900)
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

  return (
    <div className={`sk-root fb-root fb-${colour}`}>
      {/* ---------- Opening: the balloons float up, then lift away ---------- */}
      {phase !== 'open' && (
        <div
          className={`sk-opening fb-opening ${ready ? 'is-ready' : ''} ${phase !== 'closed' ? 'is-opening' : ''} ${phase === 'revealing' ? 'is-leaving' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          <img src={asset(colour, 'corner.webp')} alt="" aria-hidden="true" className="sk-corner tl sk-bloom" />
          <img src={asset(colour, 'corner.webp')} alt="" aria-hidden="true" className="sk-corner tr sk-bloom" />
          <div className="sk-stage" lang={lang}>
            <div className="sk-art">
              <img src={asset(colour, 'baby.webp')} alt="" className="fb-baby" onLoad={onPicture} onError={onPicture} />
            </div>
            <div className="sk-words">
              <p className={`sk-eyebrow ${local} sk-step s1`}>{guestName ? t.forGuest(guestName) : t.youAreInvited}</p>
              <p className="fb-open-name sk-step s2">{name}</p>
              <Age age={invitation.age} t={t} latin={latin} className="sk-step s3" />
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
          {/* the balloons: in front of everything, they float up, bob, then fly away */}
          <div className="fb-lift" aria-hidden="true">
            <img src={asset(colour, 'balloons.webp')} alt="" className="fb-balloons" onLoad={onPicture} onError={onPicture} />
          </div>
        </div>
      )}

      {/* ---------- The invitation ---------- */}
      {(phase === 'revealing' || phase === 'open') && (
        <main className={`sk-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang}>
          <section className="sk-section sk-hero">
            <div className="sk-hero-art">
              <img src={asset(colour, 'baby.webp')} alt="" />
            </div>
            <div className="sk-card" style={{ backgroundImage: `url(${asset(colour, 'paper.webp')})` }}>
              <img src={asset(colour, 'corner.webp')} alt="" aria-hidden="true" className="sk-corner tl" />
              <img src={asset(colour, 'corner.webp')} alt="" aria-hidden="true" className="sk-corner tr" />
              <div className="sk-card-body">
                <Reveal variant="fade">
                  {!guestNamedInLine(invitation) && <p className="sk-greeting">{guestName ? t.dear(guestName) : t.dearGuest}</p>}
                </Reveal>
                <Reveal delay={120}>
                  {invitation.hostLine && <p className="sk-hostline">{invitation.hostLine}</p>}
                  <p className={`sk-eyebrow ${local} mt-6`}>{t.bdayJoin}</p>
                </Reveal>
                <h1 ref={headingRef} tabIndex={-1} className="fb-name outline-none">
                  {name}
                </h1>
                <Reveal delay={350} variant="scale">
                  <Age age={invitation.age} t={t} latin={latin} />
                </Reveal>
                <Reveal delay={600}>
                  <Flourish />
                </Reveal>
                <Reveal delay={750}>
                  <p className="sk-message">{invitation.message || t.defaultInvite}</p>
                  <InviteLine invitation={invitation} guestName={guestName} />
                </Reveal>
              </div>
            </div>
          </section>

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

          {ceremonies.length > 0 && (
            <section className="sk-section" aria-labelledby="fb-cer-h">
              <Reveal className="sk-panel">
                <h2 id="fb-cer-h" className={`sk-eyebrow ${local}`}>
                  {t.programme}
                </h2>
                <Flourish className="small" />
                <ol className="sk-ceremonies">
                  {ceremonies.map((c, i) => (
                    <li key={`${c.name}-${i}`}>
                      <p className="sk-cer-name">{c.name}</p>
                      {(c.dateText || c.timeText) && <p className="sk-cer-when">{[c.dateText, c.timeText].filter(Boolean).join(' · ')}</p>}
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

          <section className="sk-section sk-last" aria-labelledby="fb-rsvp-h">
            <Reveal className="sk-panel sk-rsvp">
              <p className={`sk-eyebrow ${local}`}>{t.kindlyReply}</p>
              <h2 id="fb-rsvp-h" className="sk-panel-title big">
                {t.rsvpPrompt}
              </h2>
              {invitation.rsvpDeadline && <p className="sk-sub">{t.rsvpBy(formatDate(invitation.rsvpDeadline, lang, { day: 'numeric', month: 'long', year: 'numeric' }))}</p>}
              <div className="mx-auto max-w-md">{rsvp}</div>
            </Reveal>
            <Reveal className="sk-closing">
              <Flourish className="small" />
              <p className="sk-sub">{t.bdaySignoff}</p>
              <p className="sk-sign">{name}</p>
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

export function FirstBirthdayPink(props) {
  return <FirstBirthday colour="pink" {...props} />
}

export function FirstBirthdayBlue(props) {
  return <FirstBirthday colour="blue" {...props} />
}
