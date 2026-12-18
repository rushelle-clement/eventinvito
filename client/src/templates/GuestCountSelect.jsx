// "Number of guests attending": the dropdown a guest fills in before accepting, from 1 to the
// number the couple set for them. A guest invited alone doesn't choose: it just says "1 guest".
// Used on the guest's invitation (RsvpForm, in the design's colours), the previews and the
// printed-card QR page.
//
// Drawn by us rather than the browser's own <select>, so its list matches each design (the
// browser's list is a plain blue-and-white box that can't be styled). It behaves like a select
// for keyboards and screen readers: a button that opens a listbox; arrows, Home/End, a digit,
// Enter/Space to choose, Esc to close.

import { forwardRef, useEffect, useId, useImperativeHandle, useRef, useState } from 'react'
import { Check, ChevronDown } from 'lucide-react'

const LIST_HEIGHT = 248

const GuestCountSelect = forwardRef(function GuestCountSelect(
  { id, max, value, onChange, t, invalid = false, className = '', labelStyle, buttonClassName = '', buttonStyle, palette = {} },
  ref,
) {
  const n = Math.max(1, Number(max) || 1)
  const labelId = useId()
  const listId = useId()
  const buttonRef = useRef(null)
  const listRef = useRef(null)
  const wrapRef = useRef(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0) // the highlighted option (0-based)
  const [upwards, setUpwards] = useState(false)
  useImperativeHandle(ref, () => buttonRef.current)

  const colours = {
    bg: palette.bg || '#ffffff',
    text: palette.text || '#2b2625',
    accent: palette.accent || '#8a6a2f',
    hover: palette.hover || 'rgba(0,0,0,0.05)',
    border: palette.border || 'rgba(0,0,0,0.12)',
  }

  // Close on a tap outside
  useEffect(() => {
    if (!open) return undefined
    const close = (e) => wrapRef.current && !wrapRef.current.contains(e.target) && setOpen(false)
    document.addEventListener('mousedown', close)
    document.addEventListener('touchstart', close)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('touchstart', close)
    }
  }, [open])

  // When it opens: the list takes the keyboard, and keeps the highlighted option in view
  useEffect(() => {
    if (!open) return
    listRef.current?.focus({ preventScroll: true })
  }, [open])
  useEffect(() => {
    if (!open) return
    listRef.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [open, active])

  if (n === 1) {
    return (
      <p className={className} style={labelStyle}>
        <span className="font-semibold">{t.guestsAttending}:</span> {t.guestsN(1)}
      </p>
    )
  }

  function openList() {
    const r = buttonRef.current?.getBoundingClientRect()
    // Opens upwards when there isn't room below (near the bottom of a phone screen)
    setUpwards(Boolean(r) && window.innerHeight - r.bottom < LIST_HEIGHT + 12 && r.top > window.innerHeight - r.bottom)
    setActive(value ? Number(value) - 1 : 0)
    setOpen(true)
  }
  function choose(k) {
    onChange(k)
    setOpen(false)
    buttonRef.current?.focus()
  }

  function onButtonKey(e) {
    if (['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) {
      e.preventDefault()
      openList()
    } else if (/^[1-9]$/.test(e.key) && Number(e.key) <= n) {
      onChange(Number(e.key))
    }
  }
  function onListKey(e) {
    if (e.key === 'ArrowDown') setActive((a) => Math.min(n - 1, a + 1))
    else if (e.key === 'ArrowUp') setActive((a) => Math.max(0, a - 1))
    else if (e.key === 'Home') setActive(0)
    else if (e.key === 'End') setActive(n - 1)
    else if (e.key === 'Enter' || e.key === ' ') choose(active + 1)
    else if (e.key === 'Escape') {
      setOpen(false)
      buttonRef.current?.focus()
    } else if (e.key === 'Tab') {
      setOpen(false)
      return
    } else if (/^[1-9]$/.test(e.key) && Number(e.key) <= n) choose(Number(e.key))
    else return
    e.preventDefault()
  }

  return (
    <div className={className}>
      <span id={labelId} className="block text-[14px] font-semibold" style={labelStyle}>
        {t.guestsAttending}
      </span>
      <div ref={wrapRef} className="relative">
        <button
          ref={buttonRef}
          id={id}
          type="button"
          aria-haspopup="listbox"
          aria-expanded={open}
          aria-controls={open ? listId : undefined}
          aria-labelledby={`${labelId} ${id}`}
          aria-invalid={invalid || undefined}
          data-value={value || ''}
          onClick={() => (open ? setOpen(false) : openList())}
          onKeyDown={onButtonKey}
          className={`flex w-full items-center justify-between gap-2 text-left ${buttonClassName}`}
          style={buttonStyle}
        >
          <span style={{ opacity: value ? 1 : 0.7 }}>{value ? t.guestsN(Number(value)) : t.chooseGuests}</span>
          <ChevronDown size={18} aria-hidden="true" className="shrink-0 transition-transform" style={{ transform: open ? 'rotate(180deg)' : undefined }} />
        </button>
        {open && (
          <ul
            ref={listRef}
            id={listId}
            role="listbox"
            tabIndex={-1}
            aria-labelledby={labelId}
            aria-activedescendant={`${listId}-${active}`}
            onKeyDown={onListKey}
            className={`absolute right-0 left-0 z-30 overflow-y-auto rounded-xl p-1.5 text-left outline-none ${upwards ? 'bottom-full mb-1.5' : 'top-full mt-1.5'}`}
            style={{ maxHeight: LIST_HEIGHT, background: colours.bg, color: colours.text, border: `1px solid ${colours.border}`, boxShadow: '0 18px 40px -18px rgba(0,0,0,0.45)' }}
          >
            {Array.from({ length: n }, (_, i) => i + 1).map((k, i) => {
              const selected = Number(value) === k
              return (
                <li
                  key={k}
                  id={`${listId}-${i}`}
                  data-i={i}
                  role="option"
                  aria-selected={selected}
                  onMouseEnter={() => setActive(i)}
                  onMouseDown={(e) => e.preventDefault()} // keeps the list focused until the click picks
                  onClick={() => choose(k)}
                  className="flex cursor-pointer items-center justify-between rounded-lg px-3.5 py-2.5 text-[15px]"
                  style={{ background: active === i ? colours.hover : 'transparent', fontWeight: selected ? 700 : 500, color: selected ? colours.accent : colours.text }}
                >
                  {t.guestsN(k)}
                  {selected && <Check size={16} aria-hidden="true" style={{ color: colours.accent }} />}
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
})

export default GuestCountSelect
