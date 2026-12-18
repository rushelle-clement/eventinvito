// Watercolour Botanical Journal: a painter's flower journal in blush, ivory, sage and soft plum
// (pictures in /public/botanical-journal).
//
// Opening ("The journal"): a closed sage linen journal with a silk ribbon. A paper label on its
// cover holds "You are invited", the couple's names (written in by hand) and the date. Tapping
// starts the music (if chosen) and the cover swings open on the first page, where a rose
// study washes in.
//
// The invitation: the journal's pages, one under another. Each page turns into place as you
// reach it, and its watercolour flower study washes in: a rose with the names, a peony with
// when and where, photos taped onto a page, and sweet peas with the reply.

import { useEffect, useRef, useState } from 'react'
import { EventDetails, OpenReply } from './DetailLayouts'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { names, prefersReducedMotion, galleryClass } from './shared'
import { formatDate } from '../strings'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'
import './botanicalJournal.css'

const FOLDER = 'botanical-journal'
const asset = (file) => `${import.meta.env.BASE_URL}${FOLDER}/${file}`

// After the tap (ms): the cover swings open, the rose washes in, then the screen fades into the invitation
const REVEAL_AT = 1500
const DONE_AT = 2300
// If the pictures are slow to load, start the opening anyway after this long (ms)
const START_ANYWAY = 2500

// A journal page: it turns into place when you reach it, then its flower study washes in
function Page({ study, latin, className = '', children }) {
  const ref = useRef(null)
  const [turned, setTurned] = useState(() => typeof IntersectionObserver === 'undefined' || prefersReducedMotion())
  useEffect(() => {
    if (turned) return undefined
    const el = ref.current
    if (!el) return undefined
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) {
        setTurned(true)
        io.disconnect()
      }
    }, { rootMargin: '0px 0px -12% 0px', threshold: 0.04 })
    io.observe(el)
    return () => io.disconnect()
  }, [turned])
  return (
    <div ref={ref} className={`bj-turn ${turned ? 'is-turned' : ''}`}>
      <article className={`bj-page ${className}`} style={{ backgroundImage: `url(${asset('page.webp')})` }}>
        {study && (
          <figure className="bj-study">
            <img src={asset(`study-${study}.webp`)} alt="" loading="lazy" />
            {latin && <figcaption>{latin}</figcaption>}
          </figure>
        )}
        <div className="bj-page-body">{children}</div>
      </article>
    </div>
  )
}

export default function BotanicalJournal({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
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

  // Load the cover and the first page before the journal appears
  useEffect(() => {
    if (poster || startOpen) return undefined
    let live = true
    ;['cover.webp', 'page.webp', 'study-rose.webp'].forEach((f) => {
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
    const id = setTimeout(() => openBtnRef.current?.focus({ preventScroll: true }), prefersReducedMotion() ? 0 : 3400)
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

  return (
    <div className="bj-root">
      {/* ---------- Opening: the closed journal, then the cover swings open ---------- */}
      {phase !== 'open' && (
        <div
          className={`bj-opening ${ready ? 'is-ready' : ''} ${phase !== 'closed' ? 'is-opening' : ''} ${phase === 'revealing' ? 'is-leaving' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          <div className="bj-stage" lang={lang}>
            <div className="bj-book">
              {/* the first page, under the cover */}
              <div className="bj-first" style={{ backgroundImage: `url(${asset('page.webp')})` }} aria-hidden="true">
                <img src={asset('study-rose.webp')} alt="" />
              </div>
              <div className="bj-cover">
                <div className="bj-cover-front" style={{ backgroundImage: `url(${asset('cover.webp')})` }}>
                  <div className="bj-label">
                    <p className={`bj-eyebrow ${local} bj-step s1`}>{guestName ? t.forGuest(guestName) : t.youAreInvited}</p>
                    <p className="bj-label-names">
                      <span className="bj-write w1">{one}</span>
                      <span className="bj-amp bj-step s2">{t.and}</span>
                      <span className="bj-write w2">{two}</span>
                    </p>
                    {invitation.eventDate && (
                      <p className={`bj-label-date ${local} bj-step s3`}>{formatDate(invitation.eventDate, lang, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
                    )}
                  </div>
                </div>
                <span className="bj-cover-back" aria-hidden="true" />
              </div>
            </div>
            <button ref={openBtnRef} type="button" className="bj-open-btn bj-step s4" onClick={enter} disabled={phase !== 'closed'}>
              {t.openInvitation}
            </button>
          </div>
        </div>
      )}

      {/* ---------- The invitation: the journal's pages ---------- */}
      {(phase === 'revealing' || phase === 'open') && (
        <main className={`bj-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang}>
          <div className="bj-pages">
            <Page study="rose" latin="Rosa centifolia" className="bj-hero">
              <Reveal variant="fade">{!guestNamedInLine(invitation) && <p className="bj-greeting">{guestName ? t.dear(guestName) : t.dearGuest}</p>}</Reveal>
              {invitation.blessing && (
                <Reveal variant="fade" delay={80}>
                  <p className="bj-blessing">
                    <Blessing text={invitation.blessing} />
                  </p>
                </Reveal>
              )}
              <Reveal delay={150}>
                {/* the hosts' own line replaces "together with their families" */}
                {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`bj-eyebrow ${local} mt-5`}>{t.together}</p>}
                {invitation.hostLine && <p className="bj-hostline">{invitation.hostLine}</p>}
              </Reveal>
              <h1 ref={headingRef} tabIndex={-1} className="bj-names outline-none">
                <span className="bj-name bj-write" style={{ animationDelay: '0.9s' }}>
                  <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>{one}</NameWithParents>
                </span>
                <span className="bj-amp bj-fadein" style={{ animationDelay: '1.7s' }}>
                  {t.and}
                </span>
                <span className="bj-name bj-write" style={{ animationDelay: '1.9s' }}>
                  <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>{two}</NameWithParents>
                </span>
              </h1>
              <Reveal delay={500}>
                <p className="bj-message">{invitation.message || t.defaultInvite}</p>
                <InviteLine invitation={invitation} guestName={guestName} />
              </Reveal>
            </Page>

            <Page study="peony" latin="Paeonia lactiflora">
              <EventDetails variant="printed" invitation={invitation} t={t} lang={lang} />
            </Page>

            {photos.length > 0 && (
              <Page className="bj-photo-page">
                <h2 className={`bj-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
                <div className={`bj-photos ${galleryClass(photos.length, 6)}`}>
                  {photos.map((p, i) => (
                    <Reveal key={p.id} variant="fade" delay={i * 110} className="bj-photo">
                      <img src={p.url} alt="" loading="lazy" />
                      <span className="bj-tape" aria-hidden="true" />
                    </Reveal>
                  ))}
                </div>
              </Page>
            )}

            <Page study="sweetpea" latin="Lathyrus odoratus" className="bj-last-page">
              <OpenReply invitation={invitation} t={t} lang={lang} rsvp={rsvp} id="bj-rsvp-h" />
              <Reveal className="bj-closing">
                <p className="bj-sign">
                  {one} <span className="bj-amp">{t.and}</span> {two}
                </p>
                {guestName && (
                  <p className="mx-auto mt-4 max-w-sm text-[12px]" style={{ color: 'var(--ei-muted)' }}>
                    {t.personalNote(guestName)}
                  </p>
                )}
              </Reveal>
            </Page>
          </div>
        </main>
      )}

      <MusicButton music={music} labels={t} />
    </div>
  )
}
