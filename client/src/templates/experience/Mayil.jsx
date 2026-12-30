// Mayil (மயில், peacock): a Tamil wedding in peacock teal and gold on champagne parchment
// (pictures in /public/mayil).
//
// Opening ("The peacocks"): on champagne parchment, a gold filigree arch settles in from the top and
// light runs across it; at the bottom two peacocks turn in from the centre and spread their tails.
// Lord Ganesha's emblem appears in gold, then the guest's name, the couple's names, the date, the
// venue and "Open Invitation", together in the middle of the screen. Tapping starts the music (if
// chosen) and the screen fades into the invitation.
//
// The invitation: ivory cards with fine gold frames on the champagne parchment; the names card crowned with
// the gold arch, every detail together in one card, and the peacocks at the sign-off.

import { useEffect, useRef, useState } from 'react'
import { OpenReply } from './DetailLayouts'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { names, prefersReducedMotion, galleryClass, ceremonyList } from './shared'
import { formatDate, formatTime } from '../strings'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'
import './mayil.css'

const FOLDER = 'mayil'
const asset = (file) => `${import.meta.env.BASE_URL}${FOLDER}/${file}`

// After the tap (ms): the screen fades into the invitation
const REVEAL_AT = 700
const DONE_AT = 1500
// If the pictures are slow to load, start the opening anyway after this long (ms)
const START_ANYWAY = 2500

// Lord Ganesha's emblem: the line drawing as a mask, filled with gold
function Emblem({ className = '' }) {
  return <img src={asset('ganesha2.webp')} alt="" aria-hidden="true" className={`myl-emblem ${className}`} decoding="async" />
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
    <div className="myl-dt">
      {iso ? (
        <Reveal className="myl-dt-date" variant="scale">
          <p className={`myl-dt-month ${local}`}>{opt({ month: 'long' })}</p>
          <div className="myl-dt-row">
            <span className="myl-dt-side">{opt({ weekday: 'long' })}</span>
            <span className="myl-dt-day">{Number(iso[3])}</span>
            <span className="myl-dt-side">
              {start || '—'}
              {start && end && <span className="myl-dt-end">– {end}</span>}
            </span>
          </div>
          <p className="myl-dt-year">{iso[1]}</p>
        </Reveal>
      ) : (
        <p className="myl-dt-venue">—</p>
      )}
      <Reveal delay={150}>
        <span className="myl-rule" aria-hidden="true" />
        <p className={`myl-dt-label ${local}`}>{t.where}</p>
        <p className="myl-dt-venue">{invitation.venueName || '—'}</p>
        {invitation.address && <p className="myl-dt-sub">{invitation.address}</p>}
        {invitation.mapUrl && (
          <a href={invitation.mapUrl} target="_blank" rel="noopener noreferrer" className="myl-dt-map">
            {t.viewMap}
          </a>
        )}
        {invitation.dressCode && (
          <p className="myl-dt-dress">
            <span className={`myl-dt-label ${local}`}>{t.dressCode}</span> {invitation.dressCode}
          </p>
        )}
      </Reveal>
      {ceremonies.length > 0 && (
        <Reveal className="myl-dt-prog" delay={250}>
          <p className={`myl-dt-progtitle ${local}`}>
            <span aria-hidden="true" />
            {t.programme}
            <span aria-hidden="true" />
          </p>
          <ol>
            {ceremonies.map((c, i) => (
              <li key={`${c.name}-${i}`}>
                <span className="myl-dt-ctime">{[c.dateText, c.timeText].filter(Boolean).join(' · ') || '—'}</span>
                <span className="myl-dt-cname">{c.name}</span>
                {c.venue && <span className="myl-dt-sub">{c.venue}</span>}
                {c.note && <span className="myl-dt-sub myl-dt-note">{c.note}</span>}
                {c.mapUrl && (
                  <a href={c.mapUrl} target="_blank" rel="noopener noreferrer" className="myl-dt-map">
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

// The two peacocks, each turning in from the centre
function Peacocks({ className = '' }) {
  return (
    <div className={`myl-peacocks ${className}`} aria-hidden="true">
      <img src={asset('peacock.webp')} alt="" className="left" decoding="async" />
      <img src={asset('peacock-r.webp')} alt="" className="right" decoding="async" />
    </div>
  )
}

export default function Mayil({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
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
    ;['bg-portrait.webp', 'arch2.webp', 'peacock.webp', 'peacock-r.webp'].forEach((f) => {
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
  // champagne parchment, glowing in the middle (a tall picture on phones, a wide one on wider screens)
  const silk = { '--myl-bg-p': `url(${asset('bg-portrait.webp')})`, '--myl-bg-l': `url(${asset('bg-wide.webp')})` }
  const archMask = { '--myl-arch': `url(${asset('arch2.webp')})` }
  const arch = <img src={asset('arch2.webp')} alt="" aria-hidden="true" className="myl-card-arch" loading="lazy" />

  return (
    <div className="myl-root">
      {/* ---------- Opening: the gold arch and the peacocks ---------- */}
      {phase !== 'open' && (
        <div
          className={`myl-opening ${ready ? 'is-ready' : ''} ${phase !== 'closed' ? 'is-opening' : ''} ${phase === 'revealing' ? 'is-leaving' : ''}`}
          style={silk}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          <div className="myl-arch" style={archMask} aria-hidden="true">
            <img src={asset('arch2.webp')} alt="" decoding="async" />
            <span className="myl-sheen" />
          </div>
          <Peacocks />
          <div className="myl-words" lang={lang}>
            <Emblem className="myl-step s1" />
            <p className={`myl-eyebrow ${local} myl-step s2`}>{guestName ? t.forGuest(guestName) : t.youAreInvited}</p>
            <p className="myl-open-names">
              <span className="myl-step s3">{one}</span>
              <span className="myl-and myl-step s4">{t.and}</span>
              <span className="myl-step s5">{two}</span>
            </p>
            {invitation.eventDate && (
              <p className={`myl-open-date ${local} myl-step s6`}>
                {formatDate(invitation.eventDate, lang, { day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            )}
            {invitation.venueName && <p className="myl-open-venue myl-step s6">{invitation.venueName}</p>}
            <button ref={openBtnRef} type="button" className="myl-open-btn myl-step s7" onClick={enter} disabled={phase !== 'closed'}>
              {t.openInvitation}
            </button>
          </div>
        </div>
      )}

      {/* ---------- The invitation: ivory cards on champagne parchment ---------- */}
      {(phase === 'revealing' || phase === 'open') && (
        <main className={`myl-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang}>
          {/* the parchment stays put behind the cards as they scroll */}
          <div className="myl-invite-bg" style={silk} aria-hidden="true" />
          <section className="myl-section">
            <div className="myl-card myl-hero">
              {arch}
              <Reveal variant="fade">
                <Emblem className="in-card" />
                {invitation.blessing && (
                  <p className="myl-blessing">
                    <Blessing text={invitation.blessing} />
                  </p>
                )}
                {!guestNamedInLine(invitation) && <p className={`myl-greeting ${local}`}>{guestName ? t.dear(guestName) : t.dearGuest}</p>}
                {/* the hosts' own line replaces "together with their families" */}
                {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`myl-eyebrow ${local} mt-4`}>{t.together}</p>}
                {invitation.hostLine && <p className="myl-hostline">{invitation.hostLine}</p>}
              </Reveal>
              <h1 ref={headingRef} tabIndex={-1} className="myl-names outline-none">
                <span className="myl-name">
                  <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>
                    {one}
                  </NameWithParents>
                </span>
                <span className="myl-and">{t.and}</span>
                <span className="myl-name">
                  <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>
                    {two}
                  </NameWithParents>
                </span>
              </h1>
              <Reveal delay={500}>
                <span className="myl-rule" aria-hidden="true" />
                <p className="myl-message">{invitation.message || t.defaultInvite}</p>
                <InviteLine invitation={invitation} guestName={guestName} />
              </Reveal>
            </div>
          </section>

          {/* the date, time, venue, dress code and celebrations together, in one card, as on a printed invitation */}
          <section className="myl-section">
            <div className="myl-card myl-details">
              <Details invitation={invitation} t={t} lang={lang} />
            </div>
          </section>

          {photos.length > 0 && (
            <section className="myl-section" aria-label={t.ourMoments}>
              <div className="myl-card">
                <Reveal>
                  <h2 className={`myl-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
                  <span className="myl-rule" aria-hidden="true" />
                </Reveal>
                <div className={`myl-photos ${galleryClass(photos.length, 6)}`}>
                  {photos.map((p, i) => (
                    <Reveal key={p.id} variant="fade" delay={i * 110} className="myl-photo">
                      <img src={p.url} alt="" loading="lazy" />
                    </Reveal>
                  ))}
                </div>
              </div>
            </section>
          )}

          <section className="myl-section myl-last">
            <div className="myl-card">
              <OpenReply invitation={invitation} t={t} lang={lang} rsvp={rsvp} id="myl-rsvp-h" />
              <Reveal className="myl-closing">
                <span className="myl-rule" aria-hidden="true" />
                <p className="myl-sign">
                  {one} <span className="myl-and">{t.and}</span> {two}
                </p>
                {guestName && (
                  <p className="mx-auto mt-4 max-w-sm text-[12px]" style={{ color: 'var(--ei-muted)' }}>
                    {t.personalNote(guestName)}
                  </p>
                )}
                <Peacocks className="is-small" />
              </Reveal>
            </div>
          </section>
        </main>
      )}

      <MusicButton music={music} labels={t} />
    </div>
  )
}
