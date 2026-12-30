import { useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Countdown from './Countdown'

// Reveal / scroll-animation states, which must not be copied (the copy would stay hidden)
const ANIMATION_CLASS = /^(ei-reveal.*|is-shown|is-in|is-visible|in-view|ei-rise|ei-draw|ei-pop)$/

/**
 * Puts the countdown in its own block just above the reply section, in every design.
 *
 * The designs only receive the reply form (`rsvp`), so this sits next to it as a hidden marker,
 * finds the reply section around it, and adds a copy of that section's frame (and of the card
 * that holds the reply heading, if there is one) before it. The countdown is drawn into that copy, so it
 * takes the design's own card look. If no section is found, it falls back to sitting above the form.
 */
export default function CountdownBlock({ invitation, lang }) {
  const markerRef = useRef(null)
  const [target, setTarget] = useState(null)
  const [inline, setInline] = useState(false)

  useLayoutEffect(() => {
    const marker = markerRef.current
    const section = marker && marker.closest('section')
    if (!section || !section.parentNode) {
      setInline(true)
      return undefined
    }
    // The reply card is the smallest box that holds both the reply heading and the form. Copy the
    // boxes from the section down to that card (classes and inline styles, without animation
    // states), so the countdown gets the same frame.
    const heading = section.querySelector('h1, h2, h3')
    let card = section
    if (heading) {
      for (let el = marker.parentElement; el && el !== section; el = el.parentElement) {
        if (el.contains(heading)) {
          card = el
          break
        }
      }
    }
    const chain = []
    for (let el = card; el && el !== section; el = el.parentElement) chain.unshift(el)

    const copy = (from, tag) => {
      const el = document.createElement(tag)
      el.className = [...from.classList].filter((c) => !ANIMATION_CLASS.test(c)).join(' ')
      el.style.cssText = from.style.cssText
      el.style.transitionDelay = ''
      el.removeAttribute('aria-labelledby')
      return el
    }
    const shell = copy(section, 'section')
    shell.classList.add('ei-countdown-block')
    let into = shell
    chain.forEach((el) => {
      const box = copy(el, 'div')
      into.appendChild(box)
      into = box
    })
    if (into !== shell) into.classList.add('ei-countdown-card')
    section.parentNode.insertBefore(shell, section)
    setTarget(into)
    return () => {
      shell.remove()
      setTarget(null)
    }
  }, [])

  if (inline) return <Countdown invitation={invitation} lang={lang} />
  return (
    <>
      <span ref={markerRef} hidden />
      {target && createPortal(<Countdown invitation={invitation} lang={lang} />, target)}
    </>
  )
}
