// Editor: the picture sent with the invitation link (WhatsApp, Facebook, Messenger…).
// The couple picks one of their photos, then drags it inside the wide preview frame to choose which
// part shows. The preview is drawn the same way the server crops it (object-fit: cover with
// object-position x% y% → server/src/utils/cloudinary.js shareImageUrl), so what they see is what
// guests get. Without a choice, the first photo is used and cropped automatically.

import { useEffect, useRef, useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Check, RotateCcw } from 'lucide-react'
import { api } from '../../lib/api'

const FRAME = 1200 / 630 // the preview's shape
const STEP = 5 // % per arrow press

// Which way the photo can move inside the frame: a tall photo up and down, a very wide one sideways
const axisOf = (p) => (p?.width && p?.height ? (p.width / p.height > FRAME ? 'x' : 'y') : 'y')
// A sensible first position: faces are usually in the upper part of a tall photo
const startFor = (p) => (axisOf(p) === 'y' ? { x: 50, y: 35 } : { x: 50, y: 50 })
const clamp = (v) => Math.round(Math.min(100, Math.max(0, v)) * 10) / 10

export default function SharePicture({ invitationId, photos, sharePhoto, onChange, title, text }) {
  const chosen = sharePhoto && photos.find((p) => p.id === sharePhoto.id) ? sharePhoto : null
  const photo = chosen ? photos.find((p) => p.id === chosen.id) : photos[0]
  // the position on screen: while dragging or saving, the new one; otherwise the saved one
  const [moving, setPos] = useState(null)
  const pos = moving || (chosen ? { x: chosen.x, y: chosen.y } : { x: 50, y: 50 })
  const [state, setState] = useState('') // '', 'saving', 'saved', or an error message
  const frameRef = useRef(null)
  const drag = useRef(null)
  const savedTimer = useRef(null)

  useEffect(() => () => clearTimeout(savedTimer.current), [])

  async function save(body) {
    setState('saving')
    try {
      const data = await api(`/invitations/${invitationId}/photos/share`, { method: 'PUT', body })
      onChange(data.sharePhoto)
      setPos(null)
      setState('saved')
      clearTimeout(savedTimer.current)
      savedTimer.current = setTimeout(() => setState(''), 2000)
    } catch (err) {
      setPos(null)
      setState(err.message)
    }
  }

  const choose = (p) => {
    const start = startFor(p)
    setPos(start)
    save({ id: p.id, ...start })
  }

  const axis = axisOf(photo)

  // Dragging: how far the photo moved, as a share of the part that doesn't fit in the frame
  function overflow() {
    const box = frameRef.current?.getBoundingClientRect()
    if (!box || !photo?.width || !photo?.height) return null
    const scale = Math.max(box.width / photo.width, box.height / photo.height)
    return { x: photo.width * scale - box.width, y: photo.height * scale - box.height }
  }
  function onPointerDown(e) {
    if (!chosen) return
    e.preventDefault()
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { sx: e.clientX, sy: e.clientY, start: pos, over: overflow() }
  }
  function onPointerMove(e) {
    const d = drag.current
    if (!d?.over) return
    // moving the photo down shows more of its top, so the position goes the other way
    setPos({
      x: d.over.x > 1 ? clamp(d.start.x - ((e.clientX - d.sx) / d.over.x) * 100) : d.start.x,
      y: d.over.y > 1 ? clamp(d.start.y - ((e.clientY - d.sy) / d.over.y) * 100) : d.start.y,
    })
  }
  function onPointerUp() {
    if (!drag.current) return
    drag.current = null
    if (chosen && moving && (moving.x !== chosen.x || moving.y !== chosen.y)) save({ id: chosen.id, ...moving })
    else setPos(null)
  }
  function nudge(dx, dy) {
    const next = { x: clamp(pos.x + dx), y: clamp(pos.y + dy) }
    setPos(next)
    save({ id: chosen.id, ...next })
  }

  if (!photo) return null
  const host = typeof window !== 'undefined' ? window.location.host : 'eventinvito.lk'

  return (
    <div className="mt-8 rounded-xl border border-bone bg-ivory p-4 sm:p-5">
      <h3 className="text-title-md text-espresso">Picture sent with your link</h3>
      <p className="mt-1 text-body-sm text-on-surface-variant">
        When you send the invitation on WhatsApp (or Facebook, Messenger…), this picture shows above the link. Choose a photo, then drag it to show the best part.
      </p>

      {/* which photo */}
      <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label="Photo to send with the link">
        {photos.map((p, i) => {
          const on = chosen?.id === p.id
          return (
            <button
              key={p.id}
              type="button"
              role="radio"
              aria-checked={on}
              aria-label={`Photo ${i + 1}`}
              onClick={() => !on && choose(p)}
              disabled={state === 'saving'}
              className={`relative h-16 w-16 overflow-hidden rounded-lg border-2 transition ${on ? 'border-gold ring-2 ring-gold/40' : 'border-transparent opacity-80 hover:opacity-100'}`}
            >
              {p.thumb && <img src={p.thumb} alt="" className="h-full w-full object-cover" />}
              {on && (
                <span className="absolute right-1 bottom-1 grid h-5 w-5 place-items-center rounded-full bg-gold text-white">
                  <Check size={12} aria-hidden="true" />
                </span>
              )}
            </button>
          )
        })}
      </div>

      {/* how it looks in a WhatsApp chat */}
      <div className="mt-4 rounded-xl bg-[#efeae2] p-3 sm:p-4">
        <div className="ml-auto max-w-[360px] rounded-lg rounded-tr-none bg-[#d9fdd3] p-1 shadow-sm">
          <div className="overflow-hidden rounded-md bg-[#cfeec8]">
            <div
              ref={frameRef}
              className={`relative aspect-[1200/630] touch-none select-none overflow-hidden bg-surface-container ${chosen ? (axis === 'y' ? 'cursor-ns-resize' : 'cursor-ew-resize') : ''}`}
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
            >
              <img
                src={photo.url || photo.thumb}
                alt="The picture guests will see with the link"
                draggable={false}
                className="pointer-events-none h-full w-full object-cover"
                style={{ objectPosition: `${pos.x}% ${pos.y}%` }}
              />
              {chosen && (
                <span className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 rounded-full bg-black/55 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                  Drag to move
                </span>
              )}
            </div>
            <div className="px-2.5 py-2">
              <p className="line-clamp-2 text-[13px] leading-snug font-semibold text-[#111b21]">{title}</p>
              {text && <p className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-[#667781]">{text}</p>}
              <p className="mt-0.5 text-[11px] text-[#667781]">{host}</p>
            </div>
          </div>
          <p className="px-1.5 pt-1 text-[13px] break-all text-[#027eb5]">https://{host}/i/…</p>
          <p className="px-1.5 pb-0.5 text-right text-[11px] text-[#667781]">10:30</p>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {chosen ? (
          <>
            <span className="text-body-sm text-on-surface-variant">Move:</span>
            {axis === 'y' ? (
              <>
                <button type="button" onClick={() => nudge(0, -STEP)} disabled={pos.y <= 0} className="grid h-8 w-8 place-items-center rounded-full border border-bone bg-white hover:bg-surface-container disabled:opacity-30" aria-label="Show more of the top">
                  <ArrowUp size={15} />
                </button>
                <button type="button" onClick={() => nudge(0, STEP)} disabled={pos.y >= 100} className="grid h-8 w-8 place-items-center rounded-full border border-bone bg-white hover:bg-surface-container disabled:opacity-30" aria-label="Show more of the bottom">
                  <ArrowDown size={15} />
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => nudge(-STEP, 0)} disabled={pos.x <= 0} className="grid h-8 w-8 place-items-center rounded-full border border-bone bg-white hover:bg-surface-container disabled:opacity-30" aria-label="Show more of the left side">
                  <ArrowLeft size={15} />
                </button>
                <button type="button" onClick={() => nudge(STEP, 0)} disabled={pos.x >= 100} className="grid h-8 w-8 place-items-center rounded-full border border-bone bg-white hover:bg-surface-container disabled:opacity-30" aria-label="Show more of the right side">
                  <ArrowRight size={15} />
                </button>
              </>
            )}
            <button type="button" onClick={() => save({ id: null })} className="ml-auto inline-flex items-center gap-1.5 text-body-sm font-semibold text-gold-text hover:underline">
              <RotateCcw size={14} aria-hidden="true" /> Choose automatically
            </button>
          </>
        ) : (
          <p className="text-body-sm text-on-surface-variant">Now: your first photo, cropped automatically. Tap a photo above to choose it yourself.</p>
        )}
      </div>

      <p className="mt-2 min-h-5 text-body-sm" role="status">
        {state === 'saving' && <span className="text-on-surface-variant">Saving…</span>}
        {state === 'saved' && <span className="text-emerald-700">Saved</span>}
        {state && state !== 'saving' && state !== 'saved' && <span className="text-error">{state}</span>}
      </p>
      <p className="text-body-sm text-on-surface-variant">
        Tip: choose the picture before you start sending. WhatsApp remembers the picture of a link it has already shown, so a change can take a while to appear for people you’ve already sent it to.
      </p>
    </div>
  )
}
