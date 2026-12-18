// Laser-Cut Gate-Fold: a luxury stationery wedding in ivory and gold (pictures in /public/gate-fold).
//
// Opening ("The gates"): a pair of carved ivory gates with rose vines fills the whole screen
// (a tall pair on phones, a wide pair on wider screens). Light runs across them, then they
// swing open onto ivory silk damask woven with the same roses, where a card holds the couple's names in gold foil.
// Tapping starts the music (if chosen) and the screen fades into the invitation.
//
// The invitation: thick ivory cards on the silk damask, each trimmed top and bottom with a band of
// laser-cut gold lace in the doors' pattern, with fine gold frames and the names in gold foil.

import { useEffect, useRef, useState } from 'react'
import { EventDetails, OpenReply } from './DetailLayouts'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { names, prefersReducedMotion, galleryClass } from './shared'
import { formatDate } from '../strings'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'
import './gateFold.css'

const FOLDER = 'gate-fold'
const asset = (file) => `${import.meta.env.BASE_URL}${FOLDER}/${file}`

// After the tap (ms): the screen fades into the invitation
const REVEAL_AT = 700
const DONE_AT = 1500
// If the pictures are slow to load, start the opening anyway after this long (ms)
const START_ANYWAY = 2500

export default function GateFold({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
  const [phase, setPhase] = useState(startOpen ? 'open' : 'closed') // closed → opening → revealing → open
  const [loaded, setLoaded] = useState(0)
  const [waited, setWaited] = useState(false)
  const timers = useRef([])
  const openBtnRef = useRef(null)
  const headingRef = useRef(null)
  const latin = lang === 'en'
  const { one, two } = names(invitation)
  const ready = poster || loaded >= 4 || waited
  const local = latin ? '' : 'is-local'

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  useEffect(() => {
    if (poster || startOpen) return undefined
    let live = true
    const wide = window.matchMedia('(min-aspect-ratio: 1/1)').matches
    const doors = wide ? ['gate-left-wide.webp', 'gate-right-wide.webp'] : ['gate-left.webp', 'gate-right.webp']
    ;['silk.webp', 'paper.webp', ...doors].forEach((f) => {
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
    const id = setTimeout(() => openBtnRef.current?.focus({ preventScroll: true }), prefersReducedMotion() ? 0 : 4000)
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
  const silk = { backgroundImage: `url(${asset('silk.webp')})` }
  const paper = { backgroundImage: `url(${asset('paper.webp')})` }
  // a laser-cut gold lace trim along the top and bottom of each card
  const lace = { backgroundImage: `url(${asset('lace.webp')})` }
  const gate = {
    '--gf-left': `url(${asset('gate-left.webp')})`,
    '--gf-right': `url(${asset('gate-right.webp')})`,
    '--gf-left-wide': `url(${asset('gate-left-wide.webp')})`,
    '--gf-right-wide': `url(${asset('gate-right-wide.webp')})`,
  }
  const band = (
    <>
      <span className="gf-lace top" style={lace} aria-hidden="true" />
      <span className="gf-lace bottom" style={lace} aria-hidden="true" />
    </>
  )

  return (
    <div className="gf-root">
      {/* ---------- Opening: the gold gates swing open on the names ---------- */}
      {phase !== 'open' && (
        <div
          className={`gf-opening ${ready ? 'is-ready' : ''} ${phase !== 'closed' ? 'is-opening' : ''} ${phase === 'revealing' ? 'is-leaving' : ''}`}
          style={silk}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          <div className="gf-stage" lang={lang}>
            <div className="gf-invite-card">
              {/* the card inside */}
              <div className="gf-inner" style={paper}>
                <p className={`gf-eyebrow ${local} gf-step s1`}>{guestName ? t.forGuest(guestName) : t.youAreInvited}</p>
                <p className="gf-open-names gf-step s2">
                  <span className="gf-foil">{one}</span>
                  <span className="gf-amp">{t.and}</span>
                  <span className="gf-foil">{two}</span>
                </p>
                <span className="gf-rule gf-step s3" aria-hidden="true" />
                {invitation.eventDate && (
                  <p className={`gf-open-date ${local} gf-step s3`}>{formatDate(invitation.eventDate, lang, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                )}
              </div>
            </div>
            <button ref={openBtnRef} type="button" className="gf-open-btn gf-step s4" onClick={enter} disabled={phase !== 'closed'}>
              {t.openInvitation}
            </button>
          </div>
          {/* the carved gates over the whole screen */}
          <div className="gf-gate" style={gate} aria-hidden="true">
            <span className="gf-door left" />
            <span className="gf-door right" />
            <span className="gf-sheen" />
          </div>
        </div>
      )}

      {/* ---------- The invitation: ivory cards on the silk ---------- */}
      {(phase === 'revealing' || phase === 'open') && (
        <main className={`gf-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang} style={silk}>
          <section className="gf-card gf-hero" style={paper}>
            {band}
            <Reveal variant="fade">{!guestNamedInLine(invitation) && <p className="gf-greeting">{guestName ? t.dear(guestName) : t.dearGuest}</p>}</Reveal>
            {invitation.blessing && (
              <Reveal variant="fade" delay={80}>
                <p className="gf-blessing">
                  <Blessing text={invitation.blessing} />
                </p>
              </Reveal>
            )}
            <Reveal delay={150}>
              {/* the hosts' own line replaces "together with their families" */}
              {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`gf-eyebrow ${local} mt-5`}>{t.together}</p>}
              {invitation.hostLine && <p className="gf-hostline">{invitation.hostLine}</p>}
            </Reveal>
            <h1 ref={headingRef} tabIndex={-1} className="gf-names outline-none">
              <span className="gf-name" style={{ animationDelay: '0.3s' }}>
                <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>
                  <span className="gf-foil">{one}</span>
                </NameWithParents>
              </span>
              <span className="gf-amp gf-name" style={{ animationDelay: '0.6s' }}>
                {t.and}
              </span>
              <span className="gf-name" style={{ animationDelay: '0.8s' }}>
                <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>
                  <span className="gf-foil">{two}</span>
                </NameWithParents>
              </span>
            </h1>
            <Reveal delay={700}>
              <span className="gf-rule" aria-hidden="true" />
              <p className="gf-message">{invitation.message || t.defaultInvite}</p>
              <InviteLine invitation={invitation} guestName={guestName} />
            </Reveal>
          </section>

          <section className="gf-card" style={paper}>
            {band}
            <EventDetails variant="printed" invitation={invitation} t={t} lang={lang} />
          </section>

          {photos.length > 0 && (
            <section className="gf-card" style={paper} aria-label={t.ourMoments}>
              {band}
              <Reveal>
                <h2 className={`gf-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
                <span className="gf-rule" aria-hidden="true" />
              </Reveal>
              <div className={`gf-photos ${galleryClass(photos.length, 6)}`}>
                {photos.map((p, i) => (
                  <Reveal key={p.id} variant="fade" delay={i * 110} className="gf-photo">
                    <img src={p.url} alt="" loading="lazy" />
                  </Reveal>
                ))}
              </div>
            </section>
          )}

          <section className="gf-card gf-last" style={paper}>
            {band}
            <OpenReply invitation={invitation} t={t} lang={lang} rsvp={rsvp} id="gf-rsvp-h" />
            <Reveal className="gf-closing">
              <span className="gf-rule" aria-hidden="true" />
              <p className="gf-sign">
                <span className="gf-foil">{one}</span> <span className="gf-amp">{t.and}</span> <span className="gf-foil">{two}</span>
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
