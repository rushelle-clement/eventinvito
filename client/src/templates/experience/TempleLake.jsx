// Temple Lake: a Hindu wedding at dawn, in powder blue, lotus pink and warm stone (pictures in
// /public/temple-lake). Two designs share this file:
//  • Temple Lake (premium): an opening, then the invitation.
//  • Temple Lake Card (free, `still`): the same look as one still page, with no opening and no photos.
//
// Opening ("Mist clears"): morning mist covers the lake; it drifts apart and thins to a soft haze
// (a tall view on phones, a wide one on wider screens), revealing the temple and its reflection.
// Lord Ganesha's emblem appears in the sky, then the guest's name, the couple's names, the date,
// the venue and "Open Invitation". Tapping starts the music (if chosen) and the screen fades into
// the invitation.
//
// The invitation: the temple lake stays behind the cards as guests scroll (softened); ivory cards,
// the names card crowned with pink lotuses and the emblem, and every detail together in one card.

import { useEffect, useRef, useState } from 'react'
import { EventDetails, OpenReply } from './DetailLayouts'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { names, prefersReducedMotion, galleryClass } from './shared'
import { formatDate } from '../strings'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'
import './templeLake.css'

const FOLDER = 'temple-lake'
const asset = (file) => `${import.meta.env.BASE_URL}${FOLDER}/${file}`

// After the tap (ms): the screen fades into the invitation
const REVEAL_AT = 700
const DONE_AT = 1500
// If the pictures are slow to load, start the opening anyway after this long (ms)
const START_ANYWAY = 2500

// Lord Ganesha's emblem: the line drawing is a mask, so it takes the design's colour
function Emblem({ className = '' }) {
  return <span className={`tlk-emblem ${className}`} style={{ '--tlk-emblem': `url(${asset('ganesha.webp')})` }} aria-hidden="true" />
}

// The temple lake behind the invitation: one screen tall, staying in place as guests scroll
function LakeBackdrop() {
  return (
    <div className="tlk-backdrop" aria-hidden="true">
      <picture>
        <source media="(min-aspect-ratio: 1/1)" srcSet={asset('scene-wide.webp')} />
        <img src={asset('scene.webp')} alt="" decoding="async" />
      </picture>
    </div>
  )
}

export default function TempleLake({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false, still = false }) {
  const [phase, setPhase] = useState(startOpen || still ? 'open' : 'closed') // closed → opening → revealing → open
  const [loaded, setLoaded] = useState(0)
  const [waited, setWaited] = useState(false)
  const timers = useRef([])
  const openBtnRef = useRef(null)
  const headingRef = useRef(null)
  const latin = lang === 'en'
  const local = latin ? '' : 'is-local'
  const { one, two } = names(invitation)
  const ready = poster || loaded >= 2 || waited

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  useEffect(() => {
    if (poster || startOpen || still) return undefined
    let live = true
    const wide = window.matchMedia('(min-aspect-ratio: 1/1)').matches
    ;[wide ? 'scene-wide.webp' : 'scene.webp', 'mist.webp'].forEach((f) => {
      const img = new Image()
      img.onload = img.onerror = () => live && setLoaded((n) => n + 1)
      img.src = asset(f)
    })
    const id = setTimeout(() => live && setWaited(true), START_ANYWAY)
    return () => {
      live = false
      clearTimeout(id)
    }
  }, [poster, startOpen, still])

  // Keyboard users land on the button once it appears; after opening, on the invitation
  useEffect(() => {
    if (poster || still) return undefined
    if (phase === 'open') {
      headingRef.current?.focus({ preventScroll: true })
      return undefined
    }
    if (phase !== 'closed' || !ready) return undefined
    const id = setTimeout(() => openBtnRef.current?.focus({ preventScroll: true }), prefersReducedMotion() ? 0 : 4400)
    return () => clearTimeout(id)
  }, [phase, poster, still, ready])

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

  const photos = still ? [] : invitation.photos || []
  const scene = {
    '--tlk-scene': `url(${asset('scene.webp')})`,
    '--tlk-scene-wide': `url(${asset('scene-wide.webp')})`,
  }
  const mist = { backgroundImage: `url(${asset('mist.webp')})` }
  const lotus = <img src={asset('lotus.webp')} alt="" aria-hidden="true" className="tlk-lotus" loading="lazy" />

  // The names, as one heading (the parents' lines come before the name in Sinhala and Tamil)
  const namesHeading = (
    <h1 ref={still ? null : headingRef} tabIndex={still ? undefined : -1} className="tlk-names outline-none">
      <span className="tlk-name">
        <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>
          {one}
        </NameWithParents>
      </span>
      <span className="tlk-amp">{t.and}</span>
      <span className="tlk-name">
        <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>
          {two}
        </NameWithParents>
      </span>
    </h1>
  )

  // The opening words of the names card: greeting, blessing, hosts
  const intro = (
    <>
      {invitation.blessing && (
        <p className="tlk-blessing">
          <Blessing text={invitation.blessing} />
        </p>
      )}
      {!guestNamedInLine(invitation) && <p className={`tlk-greeting ${local}`}>{guestName ? t.dear(guestName) : t.dearGuest}</p>}
      {/* the hosts' own line replaces "together with their families" */}
      {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`tlk-eyebrow ${local} mt-4`}>{t.together}</p>}
      {invitation.hostLine && <p className="tlk-hostline">{invitation.hostLine}</p>}
    </>
  )

  // ---------- Temple Lake Card (free): one still page ----------
  if (still) {
    return (
      <main className="tlk-root tlk-invite is-still" lang={lang}>
        <LakeBackdrop />
        <article className="tlk-card tlk-hero">
          {lotus}
          <Emblem className="in-card" />
          {intro}
          {namesHeading}
          <span className="tlk-rule" aria-hidden="true" />
          <p className="tlk-message">{invitation.message || t.defaultInvite}</p>
          <InviteLine invitation={invitation} guestName={guestName} />
          <div className="tlk-details">
            <EventDetails variant="timeline" invitation={invitation} t={t} lang={lang} />
          </div>
          {rsvp && (
            <section className="tlk-still-rsvp" aria-labelledby="tlk-rsvp-h">
              <h2 id="tlk-rsvp-h" className={`tlk-eyebrow ${local}`}>
                {t.rsvpPrompt}
              </h2>
              {rsvp}
            </section>
          )}
          <span className="tlk-rule" aria-hidden="true" />
          <p className="tlk-sign">
            {one} <span className="tlk-amp">{t.and}</span> {two}
          </p>
        </article>
        {guestName && <p className="tlk-note">{t.personalNote(guestName)}</p>}
      </main>
    )
  }

  // ---------- Temple Lake (premium) ----------
  return (
    <div className="tlk-root">
      {phase !== 'open' && (
        <div
          className={`tlk-opening ${ready ? 'is-ready' : ''} ${phase !== 'closed' ? 'is-opening' : ''} ${phase === 'revealing' ? 'is-leaving' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          <div className="tlk-scene" style={scene} />
          {/* the morning mist: a white veil, then drifting banks that part and thin to a haze */}
          <span className="tlk-veil" aria-hidden="true" />
          <span className="tlk-mist a" style={mist} aria-hidden="true" />
          <span className="tlk-mist b" style={mist} aria-hidden="true" />
          <div className="tlk-words" lang={lang}>
            <Emblem className="tlk-step s1" />
            <p className={`tlk-eyebrow ${local} tlk-step s2`}>{guestName ? t.forGuest(guestName) : t.youAreInvited}</p>
            <p className="tlk-open-names">
              <span className="tlk-step s3">{one}</span>
              <span className="tlk-amp tlk-step s4">{t.and}</span>
              <span className="tlk-step s5">{two}</span>
            </p>
            {invitation.eventDate && (
              <p className={`tlk-open-date ${local} tlk-step s6`}>
                {formatDate(invitation.eventDate, lang, { day: 'numeric', month: 'long', year: 'numeric' })}
              </p>
            )}
            {invitation.venueName && <p className="tlk-open-venue tlk-step s6">{invitation.venueName}</p>}
            <button ref={openBtnRef} type="button" className="tlk-open-btn tlk-step s7" onClick={enter} disabled={phase !== 'closed'}>
              {t.openInvitation}
            </button>
          </div>
        </div>
      )}

      {(phase === 'revealing' || phase === 'open') && (
        <main className={`tlk-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang}>
          <LakeBackdrop />
          <section className="tlk-section">
            <div className="tlk-card tlk-hero">
              {lotus}
              <Reveal variant="fade">
                <Emblem className="in-card" />
                {intro}
              </Reveal>
              {namesHeading}
              <Reveal delay={500}>
                <span className="tlk-rule" aria-hidden="true" />
                <p className="tlk-message">{invitation.message || t.defaultInvite}</p>
                <InviteLine invitation={invitation} guestName={guestName} />
              </Reveal>
            </div>
          </section>

          {/* the date, time, venue, dress code and celebrations together, in one card */}
          <section className="tlk-section">
            <div className="tlk-card tlk-details-card">
              <EventDetails variant="timeline" invitation={invitation} t={t} lang={lang} />
            </div>
          </section>

          {photos.length > 0 && (
            <section className="tlk-section" aria-label={t.ourMoments}>
              <div className="tlk-card">
                <Reveal>
                  <h2 className={`tlk-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
                  <span className="tlk-rule" aria-hidden="true" />
                </Reveal>
                <div className={`tlk-photos ${galleryClass(photos.length, 6)}`}>
                  {photos.map((p, i) => (
                    <Reveal key={p.id} variant="fade" delay={i * 110} className="tlk-photo">
                      <img src={p.url} alt="" loading="lazy" />
                    </Reveal>
                  ))}
                </div>
              </div>
            </section>
          )}

          <section className="tlk-section tlk-last">
            <div className="tlk-card">
              <OpenReply invitation={invitation} t={t} lang={lang} rsvp={rsvp} id="tlk-rsvp-h" />
              <Reveal className="tlk-closing">
                <span className="tlk-rule" aria-hidden="true" />
                <p className="tlk-sign">
                  {one} <span className="tlk-amp">{t.and}</span> {two}
                </p>
                {guestName && (
                  <p className="mx-auto mt-4 max-w-sm text-[12px]" style={{ color: 'var(--ei-muted)' }}>
                    {t.personalNote(guestName)}
                  </p>
                )}
              </Reveal>
            </div>
          </section>
        </main>
      )}

      <MusicButton music={music} labels={t} />
    </div>
  )
}
