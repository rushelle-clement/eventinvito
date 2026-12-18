// Kanjeevaram: a Tamil wedding in the colours of a Kanjeevaram silk saree: temple red, peacock
// green and zari gold, with a brass kuthuvilakku and jasmine (pictures in /public/kanjeevaram).
//
// Opening ("The loom"): gold warp threads are strung down the screen, then the silk is woven
// before your eyes, row by row, the shuttle flying back and forth, and the couple's names
// appear in gold in the weave. The saree's temple border rolls out along the top and bottom,
// a jasmine garland hangs across, and two brass lamps glow. Tapping starts the music (if chosen)
// and the screen fades into the invitation.
//
// The invitation: the silk opens out in pleats, one pleat for each part, each with the temple
// border along its top and an ivory panel for the words.

import { useEffect, useRef, useState } from 'react'
import { EventDetails, OpenReply } from './DetailLayouts'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { names, prefersReducedMotion, galleryClass } from './shared'
import { formatDate } from '../strings'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'
import './kanjeevaram.css'

const FOLDER = 'kanjeevaram'
const asset = (file) => `${import.meta.env.BASE_URL}${FOLDER}/${file}`

// After the tap (ms): the screen fades into the invitation
const REVEAL_AT = 700
const DONE_AT = 1500
// If the pictures are slow to load, start the opening anyway after this long (ms)
const START_ANYWAY = 2500
// The weaving (ms from when the loom appears): the warp is strung, then the rows are woven
const WARP_TIME = 700
const WEAVE_TIME = 2600

// The loom: warp threads, then the silk woven row by row on a canvas. The names (a layer above)
// are uncovered in step with the weaving, through the --woven custom property.
function useLoom(canvasRef, layerRef, run) {
  useEffect(() => {
    const canvas = canvasRef.current
    const layer = layerRef.current
    if (!run || !canvas || !layer) return undefined
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined
    let alive = true
    let raf = 0
    const img = new Image()
    img.src = asset('silk.webp')
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const box = canvas.parentElement.getBoundingClientRect()
    const w = box.width
    const h = box.height
    canvas.width = Math.round(w * dpr)
    canvas.height = Math.round(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    const band = Math.max(18, Math.round(h / 34)) // one pass of the shuttle
    const rows = Math.ceil(h / band)
    const start = performance.now()

    // the silk picture, covering the screen
    function silkRect() {
      const s = Math.max(w / (img.naturalWidth || 1), h / (img.naturalHeight || 1))
      const iw = (img.naturalWidth || 1) * s
      const ih = (img.naturalHeight || 1) * s
      return [(w - iw) / 2, (h - ih) / 2, iw, ih]
    }

    function frame(now) {
      if (!alive) return
      const t = now - start
      ctx.clearRect(0, 0, w, h)
      // the warp: fine gold threads strung top to bottom
      const strung = Math.min(1, t / WARP_TIME)
      ctx.strokeStyle = 'rgba(226, 182, 92, 0.38)'
      ctx.lineWidth = 1
      for (let x = 3; x < w; x += 6) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, h * strung)
        ctx.stroke()
      }
      // the weave: row by row, the shuttle running left to right, then right to left
      const k = Math.max(0, Math.min(1, (t - WARP_TIME) / WEAVE_TIME))
      const done = k * rows
      const full = Math.floor(done)
      const part = done - full
      const [ix, iy, iw, ih] = silkRect()
      if (img.naturalWidth) {
        ctx.save()
        ctx.beginPath()
        ctx.rect(0, 0, w, full * band)
        const ltr = full % 2 === 0
        const reach = part * w
        if (full < rows) ctx.rect(ltr ? 0 : w - reach, full * band, reach, band)
        ctx.clip()
        ctx.drawImage(img, ix, iy, iw, ih)
        ctx.restore()
        // the shuttle: a bright spot of gold at the edge of the weaving
        if (k > 0 && k < 1) {
          const sx = ltr ? reach : w - reach
          const sy = full * band + band / 2
          const g = ctx.createRadialGradient(sx, sy, 0, sx, sy, band * 1.4)
          g.addColorStop(0, 'rgba(255, 236, 170, 0.95)')
          g.addColorStop(1, 'rgba(255, 220, 140, 0)')
          ctx.fillStyle = g
          ctx.fillRect(sx - band * 1.5, sy - band * 1.5, band * 3, band * 3)
        }
      }
      layer.style.setProperty('--woven', `${((full + (part > 0.5 ? 1 : 0)) * band).toFixed(0)}px`)
      if (k < 1) raf = requestAnimationFrame(frame)
      else layer.style.setProperty('--woven', '100%')
    }
    const begin = () => alive && (raf = requestAnimationFrame(frame))
    if (img.complete) begin()
    else {
      img.onload = begin
      img.onerror = begin
    }
    return () => {
      alive = false
      cancelAnimationFrame(raf)
    }
  }, [canvasRef, layerRef, run])
}

export default function Kanjeevaram({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
  const [phase, setPhase] = useState(startOpen ? 'open' : 'closed') // closed → opening → revealing → open
  const [loaded, setLoaded] = useState(0)
  const [waited, setWaited] = useState(false)
  const timers = useRef([])
  const openBtnRef = useRef(null)
  const headingRef = useRef(null)
  const canvasRef = useRef(null)
  const layerRef = useRef(null)
  const latin = lang === 'en'
  const { one, two } = names(invitation)
  const ready = poster || loaded >= 3 || waited
  const local = latin ? '' : 'is-local'
  const weave = !poster && !prefersReducedMotion()

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  useEffect(() => {
    if (poster || startOpen) return undefined
    let live = true
    ;['silk.webp', 'border.webp', 'lamp.webp'].forEach((f) => {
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

  useLoom(canvasRef, layerRef, weave && ready && phase !== 'open')

  // Keyboard users land on the button once it appears; after opening, on the invitation
  useEffect(() => {
    if (poster) return undefined
    if (phase === 'open') {
      headingRef.current?.focus({ preventScroll: true })
      return undefined
    }
    if (phase !== 'closed' || !ready) return undefined
    const id = setTimeout(() => openBtnRef.current?.focus({ preventScroll: true }), prefersReducedMotion() ? 0 : 4600)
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
  const border = { backgroundImage: `url(${asset('border.webp')})` }

  return (
    <div className="kj-root">
      {/* ---------- Opening: the silk is woven, the names appear in gold ---------- */}
      {phase !== 'open' && (
        <div
          className={`kj-opening ${ready ? 'is-ready' : ''} ${weave ? 'is-weaving' : ''} ${phase !== 'closed' ? 'is-opening' : ''} ${phase === 'revealing' ? 'is-leaving' : ''}`}
          style={weave ? undefined : silk}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          {weave && <canvas ref={canvasRef} className="kj-loom" aria-hidden="true" />}
          <div ref={layerRef} className="kj-woven" lang={lang}>
            <div className="kj-plaque">
              <p className={`kj-eyebrow ${local}`}>{guestName ? t.forGuest(guestName) : t.youAreInvited}</p>
              <p className="kj-open-names">
                <span>{one}</span>
                <span className="kj-amp">{t.and}</span>
                <span>{two}</span>
              </p>
            </div>
          </div>
          <div className="kj-border top" style={border} aria-hidden="true" />
          <img src={asset('jasmine.webp')} alt="" aria-hidden="true" className="kj-jasmine" />
          <div className="kj-border bottom" style={border} aria-hidden="true" />
          <img src={asset('lamp.webp')} alt="" aria-hidden="true" className="kj-lamp left" />
          <img src={asset('lamp.webp')} alt="" aria-hidden="true" className="kj-lamp right" />
          <div className="kj-open-bar">
            {invitation.eventDate && <p className={`kj-open-date ${local}`}>{formatDate(invitation.eventDate, lang, { day: 'numeric', month: 'long', year: 'numeric' })}</p>}
            <button ref={openBtnRef} type="button" className="kj-open-btn" onClick={enter} disabled={phase !== 'closed'}>
              {t.openInvitation}
            </button>
          </div>
        </div>
      )}

      {/* ---------- The invitation: the silk in pleats ---------- */}
      {(phase === 'revealing' || phase === 'open') && (
        <main className={`kj-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang}>
          <section className="kj-pleat kj-hero" style={silk}>
            <div className="kj-pleat-border" style={border} aria-hidden="true" />
            <img src={asset('jasmine.webp')} alt="" aria-hidden="true" className="kj-jasmine" />
            <div className="kj-panel">
              <Reveal variant="fade">{!guestNamedInLine(invitation) && <p className="kj-greeting">{guestName ? t.dear(guestName) : t.dearGuest}</p>}</Reveal>
              {invitation.blessing && (
                <Reveal variant="fade" delay={80}>
                  <p className="kj-blessing">
                    <Blessing text={invitation.blessing} />
                  </p>
                </Reveal>
              )}
              <Reveal delay={150}>
                {/* the hosts' own line replaces "together with their families" */}
                {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`kj-eyebrow ${local} mt-5`}>{t.together}</p>}
                {invitation.hostLine && <p className="kj-hostline">{invitation.hostLine}</p>}
              </Reveal>
              <h1 ref={headingRef} tabIndex={-1} className="kj-names outline-none">
                <span className="kj-name" style={{ animationDelay: '0.3s' }}>
                  <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>
                    <span className="kj-gold">{one}</span>
                  </NameWithParents>
                </span>
                <span className="kj-amp kj-name" style={{ animationDelay: '0.6s' }}>
                  {t.and}
                </span>
                <span className="kj-name" style={{ animationDelay: '0.8s' }}>
                  <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>
                    <span className="kj-gold">{two}</span>
                  </NameWithParents>
                </span>
              </h1>
              <Reveal delay={600}>
                <p className="kj-message">{invitation.message || t.defaultInvite}</p>
                <InviteLine invitation={invitation} guestName={guestName} />
              </Reveal>
            </div>
          </section>

          <Reveal as="section" variant="fade" className="kj-pleat" style={silk}>
            <div className="kj-pleat-border" style={border} aria-hidden="true" />
            <div className="kj-panel">
              <EventDetails variant="timeline" invitation={invitation} t={t} lang={lang} />
            </div>
          </Reveal>

          {photos.length > 0 && (
            <Reveal as="section" variant="fade" className="kj-pleat" style={silk} aria-label={t.ourMoments}>
              <div className="kj-pleat-border" style={border} aria-hidden="true" />
              <div className="kj-panel">
                <h2 className={`kj-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
                <div className={`kj-photos ${galleryClass(photos.length, 6)}`}>
                  {photos.map((p, i) => (
                    <Reveal key={p.id} variant="fade" delay={i * 110} className="kj-photo">
                      <img src={p.url} alt="" loading="lazy" />
                    </Reveal>
                  ))}
                </div>
              </div>
            </Reveal>
          )}

          <Reveal as="section" variant="fade" className="kj-pleat kj-last" style={silk}>
            <div className="kj-pleat-border" style={border} aria-hidden="true" />
            <div className="kj-panel">
              <OpenReply invitation={invitation} t={t} lang={lang} rsvp={rsvp} id="kj-rsvp-h" />
              <Reveal className="kj-closing">
                <p className="kj-sign">
                  {one} <span className="kj-amp">{t.and}</span> {two}
                </p>
                {guestName && (
                  <p className="mx-auto mt-4 max-w-sm text-[12px]" style={{ color: 'var(--ei-muted)' }}>
                    {t.personalNote(guestName)}
                  </p>
                )}
              </Reveal>
            </div>
            <img src={asset('lamp.webp')} alt="" aria-hidden="true" className="kj-lamp end" loading="lazy" />
          </Reveal>
        </main>
      )}

      <MusicButton music={music} labels={t} />
    </div>
  )
}
