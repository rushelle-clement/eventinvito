// "Mobile" and "Desktop" views for the full-page previews (a design's Preview in Explore, and a
// couple's own preview). Most guests open their invitation on a phone, so on a computer the
// preview starts in a phone; the switch in the top bar shows it full width instead.
//
// The phone is the same preview page in a frame (?frame=1) the size of a phone, so the design
// sees a phone-sized screen: its layout, animations, scrolling and music work exactly as on a
// real phone. On a phone or a small tablet there's no switch; the page is simply shown.

import { useLayoutEffect, useState } from 'react'
import { Monitor, Smartphone } from 'lucide-react'

const PHONE_W = 390
const PHONE_H = 844
const BEZEL = 12 // the phone's frame, each side
// The Mobile / Desktop switch for the top bar
export function DeviceSwitch({ view, onChange }) {
  const btn = (value, Icon, label) => (
    <button
      type="button"
      onClick={() => onChange(value)}
      aria-pressed={view === value}
      className={`flex items-center gap-1.5 rounded-full px-3 py-1 text-body-sm transition-colors ${view === value ? 'bg-espresso text-ivory' : 'text-on-surface-variant hover:text-espresso'}`}
    >
      <Icon size={15} aria-hidden="true" />
      {label}
    </button>
  )
  return (
    <div role="group" aria-label="Preview size" className="flex shrink-0 items-center gap-0.5 rounded-full border border-bone bg-white p-0.5">
      {btn('mobile', Smartphone, 'Mobile')}
      {btn('desktop', Monitor, 'Desktop')}
    </div>
  )
}

// The page in a phone, scaled down if the window is too short for a full-size phone
export function PhoneFrame({ src, topOffset, title }) {
  const [scale, setScale] = useState(1)
  useLayoutEffect(() => {
    const fit = () => {
      const room = window.innerHeight - topOffset - 40
      setScale(Math.min(1, room / (PHONE_H + BEZEL * 2)))
    }
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [topOffset])
  const outerW = (PHONE_W + BEZEL * 2) * scale
  const outerH = (PHONE_H + BEZEL * 2) * scale
  return (
    <div className="fixed inset-x-0 bottom-0 flex items-center justify-center bg-[radial-gradient(ellipse_at_50%_30%,#fbf8f2,#ece5d8)]" style={{ top: topOffset }}>
      <div style={{ width: outerW, height: outerH }}>
        <div
          className="rounded-[46px] bg-[#1c1a18] shadow-[0_40px_80px_-30px_rgba(40,28,16,0.55)]"
          style={{ width: PHONE_W + BEZEL * 2, height: PHONE_H + BEZEL * 2, padding: BEZEL, transform: `scale(${scale})`, transformOrigin: '0 0' }}
        >
          <iframe src={src} title={title} className="block h-full w-full overflow-hidden rounded-[34px] border-0 bg-white" allow="autoplay" />
        </div>
      </div>
    </div>
  )
}
