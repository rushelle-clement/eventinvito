// Ambekke: a Sinhala wedding inspired by the carved wooden pillars of the Ambekke Devalaya in
// Kandy: warm teak, carved panels of lotus, swans and dancers, and gold leaf
// (pictures in /public/ambekke).
//
// Opening ("The carving"): on a plain teak board, a woodcarver's chisel carves the couple's
// names into the wood, letter by letter, with shavings curling away. Then a sheet of gold leaf
// is laid over the letters and they turn to gold. Tapping starts the music (if chosen) and the
// screen fades into the invitation.
//
// The invitation: on teak, between two carved pillars at the top, then cream panels set into
// the wood, each crowned with one of the pillar's carved panels (lotus, swans, dancers, vine).

import { useEffect, useRef, useState } from 'react'
import { EventDetails, OpenReply } from './DetailLayouts'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { names, prefersReducedMotion, galleryClass } from './shared'
import { formatDate } from '../strings'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'
import './ambekke.css'

const FOLDER = 'ambekke'
const asset = (file) => `${import.meta.env.BASE_URL}${FOLDER}/${file}`

// After the tap (ms): the screen fades into the invitation
const REVEAL_AT = 700
const DONE_AT = 1500
// If the pictures are slow to load, start the opening anyway after this long (ms)
const START_ANYWAY = 2500

// One line of the names, carved: the letters appear behind a moving chisel, shavings curling off
function CarvedLine({ children, n }) {
  return (
    <span className={`ak-line l${n}`}>
      <span className="ak-carved">{children}</span>
      <span className="ak-gilt" aria-hidden="true">
        {children}
      </span>
      <span className="ak-chisel" aria-hidden="true">
        <img src={asset('chisel.webp')} alt="" />
        <i />
        <i />
        <i />
      </span>
    </span>
  )
}

// A carved panel from the pillar, crowning a section
function Panel({ name }) {
  return (
    <Reveal variant="scale" className="ak-panel">
      <img src={asset(`panel-${name}.webp`)} alt="" loading="lazy" />
    </Reveal>
  )
}

export default function Ambekke({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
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
    ;['teak.webp', 'chisel.webp', 'gold-leaf.webp'].forEach((f) => {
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
    const id = setTimeout(() => openBtnRef.current?.focus({ preventScroll: true }), prefersReducedMotion() ? 0 : 5400)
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
  const teak = { backgroundImage: `url(${asset('teak.webp')})` }

  return (
    <div className="ak-root">
      {/* ---------- Opening: the names are carved into teak, then gilded ---------- */}
      {phase !== 'open' && (
        <div
          className={`ak-opening ${ready ? 'is-ready' : ''} ${phase !== 'closed' ? 'is-opening' : ''} ${phase === 'revealing' ? 'is-leaving' : ''}`}
          style={teak}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          <div className="ak-stage" lang={lang}>
            <p className={`ak-eyebrow ${local} ak-step s1`}>{guestName ? t.forGuest(guestName) : t.youAreInvited}</p>
            <p className="ak-open-names">
              <CarvedLine n={1}>{one}</CarvedLine>
              <span className="ak-amp ak-step s2">{t.and}</span>
              <CarvedLine n={2}>{two}</CarvedLine>
              <img src={asset('gold-leaf.webp')} alt="" aria-hidden="true" className="ak-leaf" />
            </p>
            {invitation.eventDate && (
              <p className={`ak-open-date ${local} ak-step s3`}>{formatDate(invitation.eventDate, lang, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
            )}
            <button ref={openBtnRef} type="button" className="ak-open-btn ak-step s4" onClick={enter} disabled={phase !== 'closed'}>
              {t.openInvitation}
            </button>
          </div>
        </div>
      )}

      {/* ---------- The invitation ---------- */}
      {(phase === 'revealing' || phase === 'open') && (
        <main className={`ak-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang} style={{ backgroundImage: `url(${asset('teak-tile.webp')})` }}>
          {/* between two carved pillars */}
          <section className="ak-hero">
            <img src={asset('pillar.webp')} alt="" aria-hidden="true" className="ak-pillar left" />
            <img src={asset('pillar.webp')} alt="" aria-hidden="true" className="ak-pillar right" />
            <div className="ak-inset ak-hero-card">
              <Panel name="lotus" />
              <Reveal variant="fade">{!guestNamedInLine(invitation) && <p className="ak-greeting">{guestName ? t.dear(guestName) : t.dearGuest}</p>}</Reveal>
              {invitation.blessing && (
                <Reveal variant="fade" delay={80}>
                  <p className="ak-blessing">
                    <Blessing text={invitation.blessing} />
                  </p>
                </Reveal>
              )}
              <Reveal delay={150}>
                {/* the hosts' own line replaces "together with their families" */}
                {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`ak-eyebrow ${local} mt-5`}>{t.together}</p>}
                {invitation.hostLine && <p className="ak-hostline">{invitation.hostLine}</p>}
              </Reveal>
              <h1 ref={headingRef} tabIndex={-1} className="ak-names outline-none">
                <span className="ak-name" style={{ animationDelay: '0.3s' }}>
                  <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>
                    <span className="ak-gold-text">{one}</span>
                  </NameWithParents>
                </span>
                <span className="ak-amp ak-name" style={{ animationDelay: '0.6s' }}>
                  {t.and}
                </span>
                <span className="ak-name" style={{ animationDelay: '0.8s' }}>
                  <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>
                    <span className="ak-gold-text">{two}</span>
                  </NameWithParents>
                </span>
              </h1>
              <Reveal delay={600}>
                <p className="ak-message">{invitation.message || t.defaultInvite}</p>
                <InviteLine invitation={invitation} guestName={guestName} />
              </Reveal>
            </div>
          </section>

          <section className="ak-section">
            <div className="ak-inset">
              <Panel name="swans" />
              <EventDetails variant="printed" invitation={invitation} t={t} lang={lang} crest="lotus" />
            </div>
          </section>

          {photos.length > 0 && (
            <section className="ak-section" aria-label={t.ourMoments}>
              <div className="ak-inset">
                <Panel name="vine" />
                <h2 className={`ak-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
                <div className={`ak-photos ${galleryClass(photos.length, 6)}`}>
                  {photos.map((p, i) => (
                    <Reveal key={p.id} variant="fade" delay={i * 110} className="ak-photo">
                      <img src={p.url} alt="" loading="lazy" />
                    </Reveal>
                  ))}
                </div>
              </div>
            </section>
          )}

          <section className="ak-section ak-last">
            <div className="ak-inset">
              <Panel name="dancers" />
              <OpenReply invitation={invitation} t={t} lang={lang} rsvp={rsvp} id="ak-rsvp-h" />
              <Reveal className="ak-closing">
                <p className="ak-sign">
                  <span className="ak-gold-text">{one}</span> <span className="ak-amp">{t.and}</span> <span className="ak-gold-text">{two}</span>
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
