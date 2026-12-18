// Gold Mirror & Pampas: a modern luxury wedding in gold, ivory and champagne (pictures in
// /public/mirror-pampas).
//
// Opening ("The wrap"): against a softly lit plaster wall, a gold mirror card arrives wrapped in a
// band of champagne linen, tied with twine, with a bundle of dried pampas tucked in and a gold wax
// seal. Light glides across the mirror. Tapping starts the music (if chosen): the seal lifts
// away, the twine and pampas fall aside, the linen slides off, and the screen fades into the
// invitation.
//
// The invitation: the gold mirror card with the names, then ivory cards with a strip of gold
// mirror along the top, a sprig of pampas and the seal at the end.

import { useEffect, useRef, useState } from 'react'
import { EventDetails, OpenReply } from './DetailLayouts'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { names, prefersReducedMotion, galleryClass } from './shared'
import { formatDate } from '../strings'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'
import './mirrorPampas.css'

const FOLDER = 'mirror-pampas'
const asset = (file) => `${import.meta.env.BASE_URL}${FOLDER}/${file}`

// After the tap (ms): the wrap comes off, then the screen fades into the invitation
const REVEAL_AT = 1300
const DONE_AT = 2100
// If the pictures are slow to load, start the opening anyway after this long (ms)
const START_ANYWAY = 2500

export default function MirrorPampas({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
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
    ;['wall.webp', 'linen.webp', 'pampas.webp', 'seal.webp'].forEach((f) => {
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
    const id = setTimeout(() => openBtnRef.current?.focus({ preventScroll: true }), prefersReducedMotion() ? 0 : 2600)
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
  const wall = { backgroundImage: `url(${asset('wall.webp')})` }
  const linen = { backgroundImage: `url(${asset('linen.webp')})` }

  return (
    <div className="mp-root">
      {/* ---------- Opening: the wrapped mirror card ---------- */}
      {phase !== 'open' && (
        <div
          className={`mp-opening ${ready ? 'is-ready' : ''} ${phase !== 'closed' ? 'is-opening' : ''} ${phase === 'revealing' ? 'is-leaving' : ''}`}
          style={wall}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          <div className="mp-stage" lang={lang}>
            <div className="mp-wrapped">
              <div className="mp-mirror">
                <span className="mp-glint" aria-hidden="true" />
                <div className="mp-mirror-words">
                  <p className={`mp-eyebrow ${local}`}>{guestName ? t.forGuest(guestName) : t.youAreInvited}</p>
                  <p className="mp-open-names">
                    <span>{one}</span>
                    <span className="mp-amp">{t.and}</span>
                    <span>{two}</span>
                  </p>
                  {invitation.eventDate && (
                    <p className={`mp-open-date ${local}`}>{formatDate(invitation.eventDate, lang, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                  )}
                </div>
              </div>
              {/* the linen band, the twine, the pampas and the seal */}
              <span className="mp-band" style={linen} aria-hidden="true" />
              <span className="mp-twine" aria-hidden="true" />
              <img src={asset('pampas.webp')} alt="" aria-hidden="true" className="mp-pampas" />
              <img src={asset('seal.webp')} alt="" aria-hidden="true" className="mp-seal" />
            </div>
            <button ref={openBtnRef} type="button" className="mp-open-btn mp-step" onClick={enter} disabled={phase !== 'closed'}>
              {t.openInvitation}
            </button>
          </div>
        </div>
      )}

      {/* ---------- The invitation ---------- */}
      {(phase === 'revealing' || phase === 'open') && (
        <main className={`mp-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang} style={wall}>
          <section className="mp-mirror mp-hero">
            <span className="mp-glint" aria-hidden="true" />
            <div className="mp-hero-words">
              <Reveal variant="fade">{!guestNamedInLine(invitation) && <p className="mp-greeting">{guestName ? t.dear(guestName) : t.dearGuest}</p>}</Reveal>
              {invitation.blessing && (
                <Reveal variant="fade" delay={80}>
                  <p className="mp-blessing">
                    <Blessing text={invitation.blessing} />
                  </p>
                </Reveal>
              )}
              <Reveal delay={150}>
                {/* the hosts' own line replaces "together with their families" */}
                {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`mp-eyebrow ${local} mt-5`}>{t.together}</p>}
                {invitation.hostLine && <p className="mp-hostline">{invitation.hostLine}</p>}
              </Reveal>
              <h1 ref={headingRef} tabIndex={-1} className="mp-names outline-none">
                <span className="mp-name" style={{ animationDelay: '0.3s' }}>
                  <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>{one}</NameWithParents>
                </span>
                <span className="mp-amp mp-name" style={{ animationDelay: '0.6s' }}>
                  {t.and}
                </span>
                <span className="mp-name" style={{ animationDelay: '0.8s' }}>
                  <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>{two}</NameWithParents>
                </span>
              </h1>
              <Reveal delay={700}>
                <span className="mp-rule" aria-hidden="true" />
                <p className="mp-message">{invitation.message || t.defaultInvite}</p>
                <InviteLine invitation={invitation} guestName={guestName} />
              </Reveal>
            </div>
          </section>

          <section className="mp-card mp-with-pampas">
            <img src={asset('pampas.webp')} alt="" aria-hidden="true" className="mp-card-pampas" loading="lazy" />
            <EventDetails variant="timeline" invitation={invitation} t={t} lang={lang} />
          </section>

          {photos.length > 0 && (
            <section className="mp-card" aria-label={t.ourMoments}>
              <Reveal>
                <h2 className={`mp-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
                <span className="mp-rule" aria-hidden="true" />
              </Reveal>
              <div className={`mp-photos ${galleryClass(photos.length, 6)}`}>
                {photos.map((p, i) => (
                  <Reveal key={p.id} variant="fade" delay={i * 110} className="mp-photo">
                    <img src={p.url} alt="" loading="lazy" />
                  </Reveal>
                ))}
              </div>
            </section>
          )}

          <section className="mp-card mp-last">
            <OpenReply invitation={invitation} t={t} lang={lang} rsvp={rsvp} id="mp-rsvp-h" />
            <Reveal className="mp-closing">
              <img src={asset('seal.webp')} alt="" aria-hidden="true" className="mp-closing-seal" loading="lazy" />
              <p className="mp-sign">
                {one} <span className="mp-amp">{t.and}</span> {two}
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
