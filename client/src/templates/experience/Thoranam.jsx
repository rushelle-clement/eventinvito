// Thoranam (தோரணம், garland arch): a Tamil wedding in watercolour; a carved temple archway hung
// with jasmine and marigold, and through it, the couple walking towards the temple (pictures in
// /public/thoranam).
//
// Opening ("Walk through the arch"): the view moves slowly forward through the garland arch (the
// arch grows faster than the view beyond it, so it feels like walking in), the brass lamps light up
// and flicker, then the guest's name, the couple's names, the date, the venue and "Open Invitation"
// appear in the sky above the temple. Tapping starts the music (if chosen) and the screen fades
// into the invitation.
//
// The invitation: cream cards on watercolour paper; the names card crowned with the carved arch top
// and Lord Ganesha, every detail together in one printed-style card, and the couple's view through
// the arch at the sign-off.

import { useEffect, useRef, useState } from 'react'
import { OpenReply } from './DetailLayouts'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { names, prefersReducedMotion, galleryClass, ceremonyList } from './shared'
import { formatDate, formatTime } from '../strings'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'
import './thoranam.css'

const FOLDER = 'thoranam'
const asset = (file) => `${import.meta.env.BASE_URL}${FOLDER}/${file}`

// After the tap (ms): the screen fades into the invitation
const REVEAL_AT = 700
const DONE_AT = 1500
// If the pictures are slow to load, start the opening anyway after this long (ms)
const START_ANYWAY = 2500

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
    <div className="thr-dt">
      {iso ? (
        <Reveal className="thr-dt-date" variant="scale">
          <p className={`thr-dt-month ${local}`}>{opt({ month: 'long' })}</p>
          <div className="thr-dt-row">
            <span className="thr-dt-side">{opt({ weekday: 'long' })}</span>
            <span className="thr-dt-day">{Number(iso[3])}</span>
            <span className="thr-dt-side">
              {start || '—'}
              {start && end && <span className="thr-dt-end">– {end}</span>}
            </span>
          </div>
          <p className="thr-dt-year">{iso[1]}</p>
        </Reveal>
      ) : (
        <p className="thr-dt-venue">—</p>
      )}
      <Reveal delay={150}>
        <span className="thr-rule" aria-hidden="true" />
        <p className={`thr-dt-label ${local}`}>{t.where}</p>
        <p className="thr-dt-venue">{invitation.venueName || '—'}</p>
        {invitation.address && <p className="thr-dt-sub">{invitation.address}</p>}
        {invitation.mapUrl && (
          <a href={invitation.mapUrl} target="_blank" rel="noopener noreferrer" className="thr-dt-map">
            {t.viewMap}
          </a>
        )}
        {invitation.dressCode && (
          <p className="thr-dt-dress">
            <span className={`thr-dt-label ${local}`}>{t.dressCode}</span> {invitation.dressCode}
          </p>
        )}
      </Reveal>
      {ceremonies.length > 0 && (
        <Reveal className="thr-dt-prog" delay={250}>
          <p className={`thr-dt-progtitle ${local}`}>
            <span aria-hidden="true" />
            {t.programme}
            <span aria-hidden="true" />
          </p>
          <ol>
            {ceremonies.map((c, i) => (
              <li key={`${c.name}-${i}`}>
                <span className="thr-dt-ctime">{[c.dateText, c.timeText].filter(Boolean).join(' · ') || '—'}</span>
                <span className="thr-dt-cname">{c.name}</span>
                {c.venue && <span className="thr-dt-sub">{c.venue}</span>}
                {c.note && <span className="thr-dt-sub thr-dt-note">{c.note}</span>}
                {c.mapUrl && (
                  <a href={c.mapUrl} target="_blank" rel="noopener noreferrer" className="thr-dt-map">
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

export default function Thoranam({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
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
    ;['arch.webp', 'arch-wide.webp', 'scene.webp', 'bg-portrait.webp'].forEach((f) => {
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
  const paper = { '--thr-bg-p': `url(${asset('bg-portrait.webp')})`, '--thr-bg-l': `url(${asset('bg-wide.webp')})` }

  return (
    <div className="thr-root">
      {/* ---------- Opening: walking through the garland arch ---------- */}
      {phase !== 'open' && (
        <div
          className={`thr-opening ${ready ? 'is-ready' : ''} ${phase !== 'closed' ? 'is-opening' : ''} ${phase === 'revealing' ? 'is-leaving' : ''}`}
          style={paper}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          {/* the scene: the view beyond (the temple and the couple) and the garland arch in front */}
          <div className="thr-scene" aria-hidden="true">
            <img src={asset('scene.webp')} alt="" className="thr-beyond" decoding="async" />
            <div className="thr-front">
              <picture>
                <source media="(min-aspect-ratio: 1/1)" srcSet={asset('arch-wide.webp')} />
                <img src={asset('arch.webp')} alt="" decoding="async" />
              </picture>
              <span className="thr-flame l" />
              <span className="thr-flame r" />
            </div>
          </div>
          <div className="thr-words" lang={lang}>
            <p className={`thr-eyebrow ${local} thr-step s2`}>{guestName ? t.forGuest(guestName) : t.youAreInvited}</p>
            <p className="thr-open-names">
              <span className="thr-step s3">{one}</span>
              <span className="thr-and thr-step s4">{t.and}</span>
              <span className="thr-step s5">{two}</span>
            </p>
            {invitation.eventDate && (
              <p className={`thr-open-date ${local} thr-step s6`}>
                {formatDate(invitation.eventDate, lang, { day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            )}
            {invitation.venueName && <p className="thr-open-venue thr-step s6">{invitation.venueName}</p>}
            <button ref={openBtnRef} type="button" className="thr-open-btn thr-step s7" onClick={enter} disabled={phase !== 'closed'}>
              {t.openInvitation}
            </button>
          </div>
        </div>
      )}

      {/* ---------- The invitation: cream cards on watercolour paper ---------- */}
      {(phase === 'revealing' || phase === 'open') && (
        <main className={`thr-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang}>
          {/* the parchment stays put behind the cards as they scroll */}
          <div className="thr-invite-bg" style={paper} aria-hidden="true" />
          <section className="thr-section">
            <div className="thr-card thr-hero">
              <img src={asset('crown.webp')} alt="" aria-hidden="true" className="thr-crown" loading="lazy" />
              <Reveal variant="fade">
                {invitation.blessing && (
                  <p className="thr-blessing">
                    <Blessing text={invitation.blessing} />
                  </p>
                )}
                {!guestNamedInLine(invitation) && <p className={`thr-greeting ${local}`}>{guestName ? t.dear(guestName) : t.dearGuest}</p>}
                {/* the hosts' own line replaces "together with their families" */}
                {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`thr-eyebrow ${local} mt-4`}>{t.together}</p>}
                {invitation.hostLine && <p className="thr-hostline">{invitation.hostLine}</p>}
              </Reveal>
              <h1 ref={headingRef} tabIndex={-1} className="thr-names outline-none">
                <span className="thr-name">
                  <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>
                    {one}
                  </NameWithParents>
                </span>
                <span className="thr-and">{t.and}</span>
                <span className="thr-name">
                  <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>
                    {two}
                  </NameWithParents>
                </span>
              </h1>
              <Reveal delay={500}>
                <span className="thr-rule" aria-hidden="true" />
                <p className="thr-message">{invitation.message || t.defaultInvite}</p>
                <InviteLine invitation={invitation} guestName={guestName} />
              </Reveal>
            </div>
          </section>

          {/* the date, time, venue, dress code and celebrations together, in one card, as on a printed invitation */}
          <section className="thr-section">
            <div className="thr-card thr-details">
              <Details invitation={invitation} t={t} lang={lang} />
            </div>
          </section>

          {photos.length > 0 && (
            <section className="thr-section" aria-label={t.ourMoments}>
              <div className="thr-card">
                <Reveal>
                  <h2 className={`thr-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
                  <span className="thr-rule" aria-hidden="true" />
                </Reveal>
                <div className={`thr-photos ${galleryClass(photos.length, 6)}`}>
                  {photos.map((p, i) => (
                    <Reveal key={p.id} variant="fade" delay={i * 110} className="thr-photo">
                      <img src={p.url} alt="" loading="lazy" />
                    </Reveal>
                  ))}
                </div>
              </div>
            </section>
          )}

          <section className="thr-section thr-last">
            <div className="thr-card">
              <OpenReply invitation={invitation} t={t} lang={lang} rsvp={rsvp} id="thr-rsvp-h" />
              <Reveal className="thr-closing">
                <span className="thr-rule" aria-hidden="true" />
                <p className="thr-sign">
                  {one} <span className="thr-and">{t.and}</span> {two}
                </p>
                {guestName && (
                  <p className="mx-auto mt-4 max-w-sm text-[12px]" style={{ color: 'var(--ei-muted)' }}>
                    {t.personalNote(guestName)}
                  </p>
                )}
                <img src={asset('window.webp')} alt="" aria-hidden="true" className="thr-window" loading="lazy" />
              </Reveal>
            </div>
          </section>
        </main>
      )}

      <MusicButton music={music} labels={t} />
    </div>
  )
}
