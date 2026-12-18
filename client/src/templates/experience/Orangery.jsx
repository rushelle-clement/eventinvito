// The Orangery: a wedding in a Victorian glasshouse, in white, sage and soft gold
// (pictures in /public/orangery).
//
// Opening ("Misted glass"): you look into the glasshouse through misted glass, beaded with
// drops. A fingertip wipes the glass clear across the middle and there are the couple's names;
// guests can wipe more of the glass themselves. Tapping "Open Invitation" starts the music
// (if chosen), the rest of the mist clears and the screen fades into the invitation.
//
// The invitation: on sage linen, with the shadows of palm fronds and fern leaves falling across
// the page and drifting as you scroll, as if sunlight were coming through the glass roof.

import { useEffect, useRef, useState } from 'react'
import { EventDetails, OpenReply } from './DetailLayouts'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { names, prefersReducedMotion, galleryClass } from './shared'
import { formatDate } from '../strings'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'
import './orangery.css'

const FOLDER = 'orangery'
const asset = (file) => `${import.meta.env.BASE_URL}${FOLDER}/${file}`

// After the tap (ms): the mist clears, then the screen fades into the invitation
const REVEAL_AT = 1000
const DONE_AT = 1800
// If the picture is slow to load, start the opening anyway after this long (ms)
const START_ANYWAY = 2500
// The fingertip starts wiping this long after the glass appears, and takes this long (ms)
const WIPE_AT = 900
const WIPE_TIME = 2300

function seeded(i, k) {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}

// The misted glass: a soft, blurred view of the glasshouse with drops on it, drawn on a canvas.
// Wiping (the opening's own fingertip, or the guest's finger or mouse) clears it.
function useMistedGlass(canvasRef, wordsRef, run, clearAll) {
  useEffect(() => {
    const canvas = canvasRef.current
    if (!run || !canvas) return undefined
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined
    let alive = true
    let raf = 0
    let w = 0
    let h = 0
    let last = null
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const img = new Image()
    img.src = asset('glasshouse.webp')

    function paint() {
      const box = canvas.parentElement.getBoundingClientRect()
      w = box.width
      h = box.height
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.globalCompositeOperation = 'source-over'
      // the glasshouse, very blurred: drawn tiny, then stretched back up
      const small = document.createElement('canvas')
      small.width = 48
      small.height = Math.max(1, Math.round((48 * h) / w))
      const s = small.getContext('2d')
      const scale = Math.max(small.width / (img.naturalWidth || 1), small.height / (img.naturalHeight || 1))
      const iw = (img.naturalWidth || 1) * scale
      const ih = (img.naturalHeight || 1) * scale
      if (img.naturalWidth) s.drawImage(img, (small.width - iw) / 2, (small.height - ih) / 2, iw, ih)
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(small, 0, 0, w, h)
      // the mist itself
      ctx.fillStyle = 'rgba(246, 248, 242, 0.62)'
      ctx.fillRect(0, 0, w, h)
      // drops on the glass: a dark edge below, a bright spot above
      const drops = Math.round((w * h) / 2600)
      for (let i = 0; i < drops; i++) {
        const x = seeded(i, 1) * w
        const y = seeded(i, 2) * h
        const r = 0.8 + seeded(i, 3) ** 3 * 4.5
        ctx.fillStyle = 'rgba(120, 135, 115, 0.22)'
        ctx.beginPath()
        ctx.arc(x, y + r * 0.25, r, 0, Math.PI * 2)
        ctx.fill()
        ctx.fillStyle = 'rgba(255, 255, 255, 0.85)'
        ctx.beginPath()
        ctx.arc(x - r * 0.25, y - r * 0.3, r * 0.45, 0, Math.PI * 2)
        ctx.fill()
      }
    }

    // a soft fingertip: clears the mist along a line
    function wipe(x0, y0, x1, y1, r) {
      ctx.globalCompositeOperation = 'destination-out'
      const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / (r / 4)))
      for (let i = 0; i <= steps; i++) {
        const x = x0 + ((x1 - x0) * i) / steps
        const y = y0 + ((y1 - y0) * i) / steps
        const g = ctx.createRadialGradient(x, y, 0, x, y, r)
        g.addColorStop(0, 'rgba(0,0,0,0.9)')
        g.addColorStop(0.55, 'rgba(0,0,0,0.6)')
        g.addColorStop(1, 'rgba(0,0,0,0)')
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.globalCompositeOperation = 'source-over'
    }

    // The opening's own fingertip: three strokes back and forth across the names
    function autoWipe() {
      const box = canvas.getBoundingClientRect()
      const words = wordsRef.current?.getBoundingClientRect()
      const cx = words ? words.left - box.left + words.width / 2 : w / 2
      const cy = words ? words.top - box.top + words.height / 2 : h / 2
      const half = Math.min(w * 0.44, Math.max(140, (words?.width || 260) / 2 + 40))
      const tall = Math.max(120, (words?.height || 200) * 0.42)
      const pts = [
        [cx - half, cy - tall],
        [cx + half, cy - tall * 0.8],
        [cx - half * 0.95, cy],
        [cx + half * 0.95, cy + tall * 0.15],
        [cx - half, cy + tall * 0.9],
        [cx + half, cy + tall],
      ]
      const r = Math.max(46, Math.min(80, w * 0.12))
      const start = performance.now()
      let prev = pts[0]
      function step(now) {
        if (!alive) return
        const k = Math.max(0, Math.min(1, (now - start) / WIPE_TIME))
        const pos = k * (pts.length - 1)
        const i = Math.min(pts.length - 2, Math.floor(pos))
        const f = pos - i
        const e = f < 0.5 ? 2 * f * f : 1 - (-2 * f + 2) ** 2 / 2
        const p = [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * e, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * e]
        wipe(prev[0], prev[1], p[0], p[1], r)
        prev = p
        if (k < 1) raf = requestAnimationFrame(step)
      }
      raf = requestAnimationFrame(step)
    }

    // The guest's own finger or mouse
    function point(e) {
      const box = canvas.getBoundingClientRect()
      return [e.clientX - box.left, e.clientY - box.top]
    }
    const down = (e) => {
      last = point(e)
    }
    const move = (e) => {
      if (!last) return
      const p = point(e)
      wipe(last[0], last[1], p[0], p[1], Math.max(34, Math.min(56, w * 0.09)))
      last = p
    }
    const up = () => {
      last = null
    }

    let timer = 0
    const begin = () => {
      if (!alive) return
      paint()
      timer = setTimeout(autoWipe, WIPE_AT)
    }
    if (img.complete) begin()
    else {
      img.onload = begin
      img.onerror = begin
    }
    canvas.addEventListener('pointerdown', down)
    canvas.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    return () => {
      alive = false
      clearTimeout(timer)
      cancelAnimationFrame(raf)
      canvas.removeEventListener('pointerdown', down)
      canvas.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
    }
  }, [canvasRef, wordsRef, run])

  // Tapped: whatever mist is left fades away (CSS), nothing more to draw
  useEffect(() => {
    if (clearAll && canvasRef.current) canvasRef.current.style.pointerEvents = 'none'
  }, [clearAll, canvasRef])
}

// Leaf shadows across the page, drifting a little as you scroll
function useDriftingShadows(ref, on) {
  useEffect(() => {
    const el = ref.current
    if (!on || !el || prefersReducedMotion()) return undefined
    let frame = 0
    const update = () => {
      frame = 0
      const root = el.parentElement
      const y = root ? -root.getBoundingClientRect().top : window.scrollY
      el.style.setProperty('--s', String(Math.round(y)))
    }
    const ask = () => {
      if (!frame) frame = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', ask, { capture: true, passive: true })
    return () => {
      window.removeEventListener('scroll', ask, { capture: true })
      if (frame) cancelAnimationFrame(frame)
    }
  }, [ref, on])
}

export default function Orangery({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
  const [phase, setPhase] = useState(startOpen ? 'open' : 'closed') // closed → opening → revealing → open
  const [loaded, setLoaded] = useState(false)
  const [waited, setWaited] = useState(false)
  const timers = useRef([])
  const openBtnRef = useRef(null)
  const headingRef = useRef(null)
  const canvasRef = useRef(null)
  const wordsRef = useRef(null)
  const shadowsRef = useRef(null)
  const latin = lang === 'en'
  const { one, two } = names(invitation)
  const ready = poster || loaded || waited
  const local = latin ? '' : 'is-local'
  const misted = !poster && !prefersReducedMotion()

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  useEffect(() => {
    if (poster || startOpen) return undefined
    let live = true
    const img = new Image()
    img.onload = img.onerror = () => live && setLoaded(true)
    img.src = asset('glasshouse.webp')
    const id = setTimeout(() => live && setWaited(true), START_ANYWAY)
    return () => {
      live = false
      clearTimeout(id)
    }
  }, [poster, startOpen])

  useMistedGlass(canvasRef, wordsRef, misted && ready && phase !== 'open', phase !== 'closed')
  useDriftingShadows(shadowsRef, phase === 'revealing' || phase === 'open')

  // Keyboard users land on the button once it appears; after opening, on the invitation
  useEffect(() => {
    if (poster) return undefined
    if (phase === 'open') {
      headingRef.current?.focus({ preventScroll: true })
      return undefined
    }
    if (phase !== 'closed' || !ready) return undefined
    const id = setTimeout(() => openBtnRef.current?.focus({ preventScroll: true }), prefersReducedMotion() ? 0 : 3600)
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
  const glasshouse = { backgroundImage: `url(${asset('glasshouse.webp')})` }

  return (
    <div className="or-root">
      {/* ---------- Opening: the glasshouse through misted glass ---------- */}
      {phase !== 'open' && (
        <div
          className={`or-opening ${ready ? 'is-ready' : ''} ${misted ? 'is-misted' : ''} ${phase !== 'closed' ? 'is-opening' : ''} ${phase === 'revealing' ? 'is-leaving' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          <div className="or-view" style={glasshouse} />
          <div ref={wordsRef} className="or-words" lang={lang}>
            <p className={`or-eyebrow ${local}`}>{guestName ? t.forGuest(guestName) : t.youAreInvited}</p>
            <p className="or-open-names">
              <span>{one}</span>
              <span className="or-amp">{t.and}</span>
              <span>{two}</span>
            </p>
            {invitation.eventDate && <p className={`or-open-date ${local}`}>{formatDate(invitation.eventDate, lang, { day: 'numeric', month: 'long', year: 'numeric' })}</p>}
          </div>
          {misted && <canvas ref={canvasRef} className="or-mist" aria-hidden="true" />}
          {/* the window's iron frame, over the glass */}
          <div className="or-panes" aria-hidden="true" />
          <div className="or-open-bar">
            <button ref={openBtnRef} type="button" className="or-open-btn" onClick={enter} disabled={phase !== 'closed'}>
              {t.openInvitation}
            </button>
          </div>
        </div>
      )}

      {/* ---------- The invitation ---------- */}
      {(phase === 'revealing' || phase === 'open') && (
        <main className={`or-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang} style={{ backgroundImage: `url(${asset('paper.webp')})` }}>
          <div ref={shadowsRef} className="or-shadows" style={{ backgroundImage: `url(${asset('leaf-shadows.webp')})` }} aria-hidden="true" />
          <section className="or-hero">
            <div className="or-window" style={glasshouse} aria-hidden="true">
              <span className="or-panes" />
            </div>
            <div className="or-card">
              <Reveal variant="fade">{!guestNamedInLine(invitation) && <p className="or-greeting">{guestName ? t.dear(guestName) : t.dearGuest}</p>}</Reveal>
              {invitation.blessing && (
                <Reveal variant="fade" delay={80}>
                  <p className="or-blessing">
                    <Blessing text={invitation.blessing} />
                  </p>
                </Reveal>
              )}
              <Reveal delay={150}>
                {/* the hosts' own line replaces "together with their families" */}
                {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`or-eyebrow ${local} mt-6`}>{t.together}</p>}
                {invitation.hostLine && <p className="or-hostline">{invitation.hostLine}</p>}
              </Reveal>
              <h1 ref={headingRef} tabIndex={-1} className="or-names outline-none">
                <span className="or-name" style={{ animationDelay: '0.3s' }}>
                  <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>{one}</NameWithParents>
                </span>
                <span className="or-amp or-name" style={{ animationDelay: '0.6s' }}>
                  {t.and}
                </span>
                <span className="or-name" style={{ animationDelay: '0.8s' }}>
                  <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>{two}</NameWithParents>
                </span>
              </h1>
              <Reveal delay={700}>
                <span className="or-rule" aria-hidden="true" />
                <p className="or-message">{invitation.message || t.defaultInvite}</p>
                <InviteLine invitation={invitation} guestName={guestName} />
              </Reveal>
            </div>
          </section>

          <section className="or-section">
            <EventDetails variant="bigdate" invitation={invitation} t={t} lang={lang} />
          </section>

          {photos.length > 0 && (
            <section className="or-section" aria-label={t.ourMoments}>
              <Reveal>
                <h2 className={`or-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
                <span className="or-rule" aria-hidden="true" />
              </Reveal>
              <div className={`or-photos ${galleryClass(photos.length, 6)}`}>
                {photos.map((p, i) => (
                  <Reveal key={p.id} variant="fade" delay={i * 110} className="or-photo">
                    <img src={p.url} alt="" loading="lazy" />
                  </Reveal>
                ))}
              </div>
            </section>
          )}

          <section className="or-section or-last">
            <OpenReply invitation={invitation} t={t} lang={lang} rsvp={rsvp} id="or-rsvp-h" />
            <Reveal className="or-closing">
              <span className="or-rule" aria-hidden="true" />
              <p className="or-sign">
                {one} <span className="or-amp">{t.and}</span> {two}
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
