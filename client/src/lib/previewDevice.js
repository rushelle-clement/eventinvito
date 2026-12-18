// Which preview view to show (see components/PreviewDevice.jsx): 'mobile' in a phone frame, or
// 'desktop' full width. The choice is remembered in this browser.

import { useEffect, useState } from 'react'

const STORE_KEY = 'ei-preview-view'
const WIDE = '(min-width: 768px)'

// Is this page the one inside the phone?
export function isFramed(params) {
  return params.get('frame') === '1'
}

// The chosen view ('mobile' or 'desktop'), and whether this screen is big enough to choose
export function useDeviceView(framed) {
  const [wide, setWide] = useState(() => typeof window !== 'undefined' && window.matchMedia?.(WIDE).matches)
  const [view, setViewState] = useState(() => {
    try {
      return localStorage.getItem(STORE_KEY) === 'desktop' ? 'desktop' : 'mobile'
    } catch {
      return 'mobile'
    }
  })
  useEffect(() => {
    const mq = window.matchMedia?.(WIDE)
    if (!mq) return undefined
    const on = () => setWide(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  function setView(v) {
    setViewState(v)
    try {
      localStorage.setItem(STORE_KEY, v)
    } catch {
      /* private browsing: the choice just isn't remembered */
    }
  }
  const canChoose = wide && !framed
  return { view: canChoose ? view : 'desktop', setView, canChoose }
}
