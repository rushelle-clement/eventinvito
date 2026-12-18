// Midnight Garden: a romantic garden at night in deep navy, with white roses, jasmine and
// fireflies (pictures in /public/midnight-garden).
//
// Opening ("Fireflies"): a dark garden under the stars. Hundreds of fireflies drift over the
// flowers, then gather in the air and spell the couple's names, which begin to glow. The moon
// in the sky shows its real phase on the wedding night. Tapping starts the music (if chosen),
// the fireflies scatter into the sky and the screen fades into the invitation.
//
// The invitation: the names under the moon at the top, then when and where on a line of stars
// like a constellation, photos, the reply and a blossom branch at the end. A few fireflies float
// over the page the whole time.

import { useEffect, useRef, useState } from 'react'
import { EventDetails, OpenReply } from './DetailLayouts'
import Reveal from './Reveal'
import MusicButton from './MusicButton'
import { names, prefersReducedMotion, galleryClass } from './shared'
import { formatDate } from '../strings'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'
import './midnightGarden.css'

const FOLDER = 'midnight-garden'
const asset = (file) => `${import.meta.env.BASE_URL}${FOLDER}/${file}`

// After the tap (ms): the fireflies scatter, then the screen fades into the invitation
const REVEAL_AT = 1000
const DONE_AT = 1800
// If the pictures are slow to load, start the opening anyway after this long (ms)
const START_ANYWAY = 2500
// The fireflies (ms from when the garden appears): they wander, then gather into the names
const GATHER_AT = 1500
const GATHER_SPREAD = 1000
const GATHER_TIME = 1500
const MAX_FIREFLIES = 560

function seeded(i, k) {
  const x = Math.sin(i * 12.9898 + k * 78.233) * 43758.5453
  return x - Math.floor(x)
}

// How much of the moon is lit on a date: 0 = new moon, 0.5 = full moon, back to 1
function moonPhase(iso) {
  const day = iso ? new Date(`${String(iso).slice(0, 10)}T20:00:00Z`) : new Date()
  if (Number.isNaN(day.getTime())) return 0.5
  const known = Date.UTC(2000, 0, 6, 18, 14) // a new moon
  const days = (day.getTime() - known) / 86400000
  const p = (days / 29.530588853) % 1
  return p < 0 ? p + 1 : p
}

// The moon as it looks on the wedding night
function Moon({ date, className = '' }) {
  const f = moonPhase(date)
  const R = 40
  const rx = Math.abs(Math.cos(2 * Math.PI * f)) * R
  const waxing = f < 0.5
  const crescent = f < 0.25 || f > 0.75
  const outer = waxing ? 1 : 0
  const inner = waxing ? (crescent ? 0 : 1) : crescent ? 1 : 0
  const lit = `M50 ${50 - R} A${R} ${R} 0 0 ${outer} 50 ${50 + R} A${rx.toFixed(2)} ${R} 0 0 ${inner} 50 ${50 - R} Z`
  return (
    <svg className={`mg-moon ${className}`} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <circle cx="50" cy="50" r={R} className="mg-moon-dark" />
      <path d={lit} className="mg-moon-lit" />
    </svg>
  )
}

// A few fireflies floating over the page (CSS only)
function Fireflies({ count = 16, className = '' }) {
  return (
    <div className={`mg-flies ${className}`} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => (
        <span
          key={i}
          style={{
            left: `${(seeded(i, 1) * 96 + 2).toFixed(1)}%`,
            top: `${(seeded(i, 2) * 92 + 4).toFixed(1)}%`,
            '--d': `${(7 + seeded(i, 3) * 8).toFixed(1)}s`,
            '--b': `${(1.8 + seeded(i, 4) * 2.6).toFixed(1)}s`,
            '--x': `${(seeded(i, 5) * 60 - 30).toFixed(0)}px`,
            '--y': `${(seeded(i, 6) * -70 - 10).toFixed(0)}px`,
            animationDelay: `${(-seeded(i, 7) * 10).toFixed(1)}s, ${(-seeded(i, 8) * 4).toFixed(1)}s`,
          }}
        />
      ))}
    </div>
  )
}

// A small constellation that draws itself, above a section's heading
function Constellation({ className = '' }) {
  return (
    <svg className={`mg-stars ${className}`} viewBox="0 0 200 40" aria-hidden="true" focusable="false">
      <path pathLength="1" d="M10 28 L48 14 L84 22 L100 8 L116 22 L152 14 L190 28" />
      {[
        [10, 28],
        [48, 14],
        [84, 22],
        [100, 8],
        [116, 22],
        [152, 14],
        [190, 28],
      ].map(([x, y], i) => (
        <circle key={i} cx={x} cy={y} r={i === 3 ? 2.6 : 1.7} style={{ '--i': i }} />
      ))}
    </svg>
  )
}

// The fireflies that gather into the names, drawn on a canvas over the garden
function useFireflyNames(rootRef, canvasRef, namesRef, run, scatter) {
  const scatterRef = useRef(0)
  useEffect(() => {
    if (scatter) scatterRef.current = performance.now()
  }, [scatter])

  useEffect(() => {
    const root = rootRef.current
    const canvas = canvasRef.current
    const namesEl = namesRef.current
    if (!run || !root || !canvas || !namesEl) return undefined
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined
    let raf = 0
    let alive = true
    let flies = []
    let w = 0
    let h = 0
    const dpr = Math.min(window.devicePixelRatio || 1, 2)
    const start = performance.now()

    // one soft glow, drawn many times
    const sprite = document.createElement('canvas')
    sprite.width = sprite.height = 48
    const s = sprite.getContext('2d')
    const g = s.createRadialGradient(24, 24, 0, 24, 24, 24)
    g.addColorStop(0, 'rgba(255, 250, 215, 1)')
    g.addColorStop(0.12, 'rgba(250, 236, 160, 0.95)')
    g.addColorStop(0.35, 'rgba(232, 212, 120, 0.35)')
    g.addColorStop(1, 'rgba(232, 212, 120, 0)')
    s.fillStyle = g
    s.fillRect(0, 0, 48, 48)

    // Where each firefly lands: points inside the letters of the names, as the page draws them
    function targets() {
      const box = root.getBoundingClientRect()
      const off = document.createElement('canvas')
      off.width = Math.ceil(w)
      off.height = Math.ceil(h)
      const o = off.getContext('2d')
      let step = 4
      namesEl.querySelectorAll('[data-fly]').forEach((el) => {
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        const size = parseFloat(cs.fontSize) || 40
        step = Math.max(3, Math.round(size / 12))
        o.font = `${cs.fontStyle} ${cs.fontWeight} ${size}px ${cs.fontFamily}`
        o.textAlign = 'center'
        o.textBaseline = 'middle'
        o.fillStyle = '#fff'
        o.fillText(el.textContent || '', r.left - box.left + r.width / 2, r.top - box.top + r.height / 2)
      })
      const data = o.getImageData(0, 0, off.width, off.height).data
      const pts = []
      for (let y = 0; y < off.height; y += step) {
        for (let x = (y / step) % 2 ? step / 2 : 0; x < off.width; x += step) {
          if (data[(Math.floor(y) * off.width + Math.floor(x)) * 4 + 3] > 110) pts.push([x, y])
        }
      }
      // keep an even spread if there are too many
      if (pts.length > MAX_FIREFLIES) {
        const keep = []
        const every = pts.length / MAX_FIREFLIES
        for (let i = 0; i < MAX_FIREFLIES; i++) keep.push(pts[Math.floor(i * every)])
        return keep
      }
      return pts
    }

    function setup() {
      const box = root.getBoundingClientRect()
      w = box.width
      h = box.height
      canvas.width = Math.round(w * dpr)
      canvas.height = Math.round(h * dpr)
      canvas.style.width = `${w}px`
      canvas.style.height = `${h}px`
      const pts = targets()
      const wanderers = 26
      flies = Array.from({ length: pts.length + wanderers }, (_, i) => {
        const tgt = pts[i] || null
        return {
          x: seeded(i, 1) * w,
          y: h * 0.45 + seeded(i, 2) * h * 0.55,
          vx: (seeded(i, 3) - 0.5) * 0.5,
          vy: (seeded(i, 4) - 0.5) * 0.4,
          tx: tgt ? tgt[0] : 0,
          ty: tgt ? tgt[1] : 0,
          target: !!tgt,
          delay: seeded(i, 5) * GATHER_SPREAD,
          blink: seeded(i, 6) * Math.PI * 2,
          size: 7 + seeded(i, 7) * 7,
          sx: 0,
          sy: 0,
          up: 0.6 + seeded(i, 8) * 1.6,
        }
      })
    }

    const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2)

    function frame(now) {
      if (!alive) return
      const t = now - start
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      ctx.clearRect(0, 0, w, h)
      ctx.globalCompositeOperation = 'lighter'
      const sc = scatterRef.current ? now - scatterRef.current : -1
      for (let i = 0; i < flies.length; i++) {
        const f = flies[i]
        let x
        let y
        let a = 0.55 + 0.45 * Math.sin(now / 420 + f.blink)
        const g0 = GATHER_AT + f.delay
        if (f.target && t > g0) {
          if (!f.sx) {
            f.sx = f.x
            f.sy = f.y
          }
          const k = ease(Math.min(1, (t - g0) / GATHER_TIME))
          // a gentle curve on the way, then a tiny hover once there
          const lift = Math.sin(k * Math.PI) * 40 * (seeded(i, 9) - 0.5)
          x = f.sx + (f.tx - f.sx) * k + lift + (k === 1 ? Math.sin(now / 700 + f.blink) * 0.7 : 0)
          y = f.sy + (f.ty - f.sy) * k + (k === 1 ? Math.cos(now / 800 + f.blink) * 0.7 : 0)
          if (k === 1) a = 0.5 + 0.25 * Math.sin(now / 520 + f.blink)
        } else {
          f.vx += (seeded(i + Math.floor(now / 900), 10) - 0.5) * 0.04
          f.vy += (seeded(i + Math.floor(now / 1100), 11) - 0.5) * 0.04
          f.vx = Math.max(-0.7, Math.min(0.7, f.vx))
          f.vy = Math.max(-0.5, Math.min(0.5, f.vy))
          f.x += f.vx
          f.y += f.vy
          if (f.x < -10) f.x = w + 10
          if (f.x > w + 10) f.x = -10
          if (f.y < h * 0.2) f.vy = Math.abs(f.vy)
          if (f.y > h + 10) f.vy = -Math.abs(f.vy)
          x = f.x
          y = f.y
        }
        if (sc >= 0) {
          // tapped: they rise and scatter into the sky
          const k = sc / 1000
          y -= k * k * 260 * f.up
          x += (seeded(i, 12) - 0.5) * k * 220
          a *= Math.max(0, 1 - k)
        }
        const size = f.target && t > g0 + GATHER_TIME ? f.size * 0.75 : f.size
        ctx.globalAlpha = Math.max(0, Math.min(1, a))
        ctx.drawImage(sprite, x - size, y - size, size * 2, size * 2)
      }
      ctx.globalAlpha = 1
      if (sc < 0 || sc < 1300) raf = requestAnimationFrame(frame)
    }

    let resizeTimer = 0
    function onResize() {
      clearTimeout(resizeTimer)
      resizeTimer = setTimeout(() => alive && setup(), 200)
    }

    // the names' font has to be ready before the letters are measured
    const fontReady = document.fonts?.ready || Promise.resolve()
    fontReady.then(() => {
      if (!alive) return
      setup()
      raf = requestAnimationFrame(frame)
    })
    window.addEventListener('resize', onResize)
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      clearTimeout(resizeTimer)
      window.removeEventListener('resize', onResize)
    }
  }, [rootRef, canvasRef, namesRef, run])
}

export default function MidnightGarden({ invitation, guestName, rsvp, music, t, lang, startOpen = false, poster = false }) {
  const [phase, setPhase] = useState(startOpen ? 'open' : 'closed') // closed → opening → revealing → open
  const [loaded, setLoaded] = useState(0)
  const [waited, setWaited] = useState(false)
  const timers = useRef([])
  const openBtnRef = useRef(null)
  const headingRef = useRef(null)
  const openingRef = useRef(null)
  const canvasRef = useRef(null)
  const namesRef = useRef(null)
  const latin = lang === 'en'
  const { one, two } = names(invitation)
  const ready = poster || loaded >= 3 || waited
  const local = latin ? '' : 'is-local'
  const animate = !poster && !prefersReducedMotion()

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  // Load the garden first, so the fireflies never fly over nothing
  useEffect(() => {
    if (poster || startOpen) return undefined
    let live = true
    ;['sky-garden.webp', 'foreground.webp', 'branch.webp'].forEach((f) => {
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

  useFireflyNames(openingRef, canvasRef, namesRef, animate && ready && phase !== 'open', phase !== 'closed')

  // Keyboard users land on the button once it appears; after opening, on the invitation
  useEffect(() => {
    if (poster) return undefined
    if (phase === 'open') {
      headingRef.current?.focus({ preventScroll: true })
      return undefined
    }
    if (phase !== 'closed' || !ready) return undefined
    const id = setTimeout(() => openBtnRef.current?.focus({ preventScroll: true }), prefersReducedMotion() ? 0 : 4800)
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
  const garden = { backgroundImage: `url(${asset('sky-garden.webp')})` }
  // wide screens: the flowers repeat along the bottom (the picture and its mirror image, so there's no seam)
  const wideFlowers = { backgroundImage: `url(${asset('foreground-wide.webp')})` }

  return (
    <div className="mg-root">
      {/* ---------- Opening: fireflies gather into the names ---------- */}
      {phase !== 'open' && (
        <div
          ref={openingRef}
          className={`mg-opening ${ready ? 'is-ready' : ''} ${animate ? 'is-animated' : ''} ${phase !== 'closed' ? 'is-opening' : ''} ${phase === 'revealing' ? 'is-leaving' : ''}`}
          style={garden}
          role="dialog"
          aria-modal="true"
          aria-label={t.openInvitation}
        >
          <Moon date={invitation.eventDate} className="mg-step s0" />
          <img src={asset('branch.webp')} alt="" aria-hidden="true" className="mg-branch" />
          <img src={asset('foreground.webp')} alt="" aria-hidden="true" className="mg-fore" />
          <div className="mg-fore-wide" style={wideFlowers} aria-hidden="true" />
          {!animate && <Fireflies count={14} />}
          <canvas ref={canvasRef} className="mg-canvas" aria-hidden="true" />
          <div className="mg-stage" lang={lang}>
            <p className={`mg-eyebrow ${local} mg-step s1`}>{guestName ? t.forGuest(guestName) : t.youAreInvited}</p>
            <p ref={namesRef} className="mg-open-names">
              <span data-fly="">{one}</span>
              <span className="mg-amp" data-fly="">
                {t.and}
              </span>
              <span data-fly="">{two}</span>
            </p>
            {invitation.eventDate && (
              <p className={`mg-open-date ${local} mg-step s3`}>{formatDate(invitation.eventDate, lang, { day: 'numeric', month: 'long', year: 'numeric' })}</p>
            )}
            <button ref={openBtnRef} type="button" className="mg-open-btn mg-step s4" onClick={enter} disabled={phase !== 'closed'}>
              {t.openInvitation}
            </button>
          </div>
        </div>
      )}

      {/* ---------- The invitation ---------- */}
      {(phase === 'revealing' || phase === 'open') && (
        <main className={`mg-invite ${phase === 'revealing' ? 'is-entering' : ''}`} lang={lang}>
          <Fireflies count={18} className="is-page" />
          <section className="mg-hero" style={garden}>
            <Moon date={invitation.eventDate} />
            <img src={asset('branch.webp')} alt="" aria-hidden="true" className="mg-branch" />
            <Fireflies count={12} />
            <div className="mg-hero-body">
              <Reveal variant="fade">{!guestNamedInLine(invitation) && <p className="mg-greeting">{guestName ? t.dear(guestName) : t.dearGuest}</p>}</Reveal>
              {invitation.blessing && (
                <Reveal variant="fade" delay={80}>
                  <p className="mg-blessing">
                    <Blessing text={invitation.blessing} />
                  </p>
                </Reveal>
              )}
              <Reveal delay={150}>
                {/* the hosts' own line replaces "together with their families" */}
                {!hasParentsLines(invitation) && !invitation.hostLine && <p className={`mg-eyebrow ${local} mt-6`}>{t.together}</p>}
                {invitation.hostLine && <p className="mg-hostline">{invitation.hostLine}</p>}
              </Reveal>
              <h1 ref={headingRef} tabIndex={-1} className="mg-names outline-none">
                <span className="mg-name" style={{ animationDelay: '0.3s' }}>
                  <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>{one}</NameWithParents>
                </span>
                <span className="mg-amp mg-name" style={{ animationDelay: '0.7s' }}>
                  {t.and}
                </span>
                <span className="mg-name" style={{ animationDelay: '0.9s' }}>
                  <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>{two}</NameWithParents>
                </span>
              </h1>
              <Reveal delay={700}>
                <p className="mg-message">{invitation.message || t.defaultInvite}</p>
                <InviteLine invitation={invitation} guestName={guestName} />
              </Reveal>
            </div>
            <img src={asset('foreground.webp')} alt="" aria-hidden="true" className="mg-fore" />
            <div className="mg-fore-wide" style={wideFlowers} aria-hidden="true" />
          </section>

          <section className="mg-section">
            <Reveal>
              <Constellation />
            </Reveal>
            <EventDetails variant="timeline" invitation={invitation} t={t} lang={lang} />
          </section>

          {photos.length > 0 && (
            <section className="mg-section" aria-label={t.ourMoments}>
              <Reveal>
                <Constellation className="small" />
                <h2 className={`mg-eyebrow ${local} text-center`}>{t.ourMoments}</h2>
              </Reveal>
              <div className={`mg-photos ${galleryClass(photos.length, 6)}`}>
                {photos.map((p, i) => (
                  <Reveal key={p.id} variant="fade" delay={i * 110} className="mg-photo">
                    <img src={p.url} alt="" loading="lazy" />
                  </Reveal>
                ))}
              </div>
            </section>
          )}

          <section className="mg-section mg-last">
            <Reveal>
              <Constellation className="small" />
            </Reveal>
            <OpenReply invitation={invitation} t={t} lang={lang} rsvp={rsvp} id="mg-rsvp-h" />
            <Reveal className="mg-closing">
              <p className="mg-sign">
                {one} <span className="mg-amp">{t.and}</span> {two}
              </p>
              {guestName && (
                <p className="mx-auto mt-4 max-w-sm text-[12px]" style={{ color: 'var(--ei-muted)' }}>
                  {t.personalNote(guestName)}
                </p>
              )}
            </Reveal>
            <img src={asset('branch.webp')} alt="" aria-hidden="true" className="mg-branch is-end" loading="lazy" />
          </section>
        </main>
      )}

      <MusicButton music={music} labels={t} />
    </div>
  )
}
