// Scroll animations for every design's invitation page, added from one place:
//   · each section and card rises and settles as it comes into view
//   · decorative lines (any empty "…-rule" / "…-divider") draw out from the centre
//   · the big date pops in
//   · programme items appear one after another
// The classes are only ever added by this script, so if it doesn't run nothing is hidden. Anything
// already animated by its design (an animation running, or the design's own <Reveal>) is left alone,
// as is anything inside the opening screen or the day-plan panel. Once an animation has played its
// class is removed again, so the page ends exactly as the design wrote it.

const RISE = [
  'main > section',
  'main > div > section',
  'main article > section',
  'main [class$="-body"] > *',
  'main [class$="-details"] > *',
].join(',')
const LIST = ['main [class$="-programme"] li', 'main [class*="-prog"] li', 'main .dl-cel li', 'main [class$="-dt"] ol > li'].join(',')
const DRAW = ['main [class$="-rule"]', 'main [class*="-rule "]', 'main [class$="-divider"]'].join(',')
const POP = ['main .dl-date', 'main [class$="-dt-day"]', 'main [class$="-date"]'].join(',')

const SKIP_INSIDE = '[role="dialog"], .ei-plan-overlay, .is-poster, .ei-reveal:not(.is-shown)'

function usable(el) {
  if (el.dataset.eiAnim) return false
  if (el.classList.contains('ei-reveal')) return false
  if (el.closest(SKIP_INSIDE)) return false
  if (!el.offsetParent && getComputedStyle(el).position !== 'fixed') return false // hidden
  const cs = getComputedStyle(el)
  if (cs.position === 'fixed' || cs.position === 'sticky') return false
  if (cs.animationName && cs.animationName !== 'none') return false // the design animates it already
  return true
}

export function startRiseOnScroll(root) {
  if (!root || typeof IntersectionObserver === 'undefined' || typeof MutationObserver === 'undefined') return () => {}
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return () => {}

  const finish = (el) => {
    el.classList.remove('ei-rise', 'ei-draw', 'ei-pop', 'is-in')
    el.style.removeProperty('--ei-delay')
  }

  const io = new IntersectionObserver(
    (entries) => {
      let n = 0
      for (const e of entries) {
        if (!e.isIntersecting) continue
        const el = e.target
        io.unobserve(el)
        // things that come into view together follow one another a moment apart
        const own = Number(el.dataset.eiStep || 0)
        el.style.setProperty('--ei-delay', `${Math.min(own || n * 90, 720)}ms`)
        n += 1
        requestAnimationFrame(() => el.classList.add('is-in'))
        const done = () => finish(el)
        el.addEventListener('transitionend', done, { once: true })
        setTimeout(done, 2600) // in case the transition never reports back
      }
    },
    { rootMargin: '0px 0px -6% 0px', threshold: 0.06 },
  )

  const take = (el, cls, step = 0) => {
    if (!usable(el)) return
    el.dataset.eiAnim = '1'
    // already scrolled past (above the screen): leave it as it is
    if (el.getBoundingClientRect().bottom < 0) return
    if (step) el.dataset.eiStep = String(step)
    el.classList.add(cls)
    io.observe(el)
  }

  const scan = () => {
    root.querySelectorAll(RISE).forEach((el) => take(el, 'ei-rise'))
    root.querySelectorAll(LIST).forEach((el) => {
      const i = Array.prototype.indexOf.call(el.parentElement?.children || [], el)
      take(el, 'ei-rise', 120 + i * 130)
    })
    root.querySelectorAll(DRAW).forEach((el) => {
      if (!el.textContent.trim() && el.offsetWidth > 8) take(el, 'ei-draw', 250)
    })
    root.querySelectorAll(POP).forEach((el) => {
      const text = el.textContent.trim()
      if (text && text.length <= 40) take(el, 'ei-pop', 200)
    })
  }

  // the invitation page appears after the opening, so watch for it
  let queued = false
  const mo = new MutationObserver(() => {
    if (queued) return
    queued = true
    requestAnimationFrame(() => {
      queued = false
      scan()
    })
  })
  mo.observe(root, { childList: true, subtree: true })
  scan()

  return () => {
    mo.disconnect()
    io.disconnect()
  }
}
