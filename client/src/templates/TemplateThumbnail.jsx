// A still of a design's opening screen (envelope, palace gateway, photo title card, roses), or for
// a few designs of its names card,
// drawn by the real invitation code on a 440 × 620 "phone" and scaled to fill its box like a
// photo crop. Used by the gallery, home page, dashboard and the editor's design picker.
// A still is only drawn once it's near the screen (and its design's code is fetched then), so a
// page of 24 designs draws the few you can see first instead of all of them at once.

import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import InvitationExperience from './experience/InvitationExperience'
import { getTheme, sampleInvitation } from './themes'
import { sampleGuestName } from './strings'
import SampleWatermark from '../components/SampleWatermark'

const W = 440
const H = 620
// Designs whose picture shows the invitation itself (its names card) instead of the opening
const SHOW_INVITATION = new Set(['ambekke'])

// watermark: the public previews (gallery, home page) show "EventInvito · Sample" across the still
export default function TemplateThumbnail({ templateKey, invitation, height = 300, guestName, occasion, watermark = false }) {
  const ref = useRef(null)
  const [width, setWidth] = useState(0)
  const [near, setNear] = useState(typeof IntersectionObserver === 'undefined')

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return undefined
    setWidth(el.clientWidth)
    if (typeof ResizeObserver === 'undefined') return undefined
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Draw it when it comes within about a screen of view; once drawn it stays
  useEffect(() => {
    const el = ref.current
    if (near || !el) return undefined
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setNear(true)
          io.disconnect()
        }
      },
      { rootMargin: '600px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [near])

  // Real invitations show their own content; the gallery uses the sample (plus sample photos)
  const data = invitation ? { ...invitation, templateKey } : sampleInvitation(templateKey, occasion)
  const scale = width ? Math.max(width / W, height / H) : 0

  return (
    <div ref={ref} aria-hidden="true" inert className="relative w-full overflow-hidden" style={{ height, background: getTheme(templateKey).page }}>
      {near && scale > 0 && (
        <div className="absolute top-1/2 left-1/2" style={{ width: W, height: H, transform: `translate(-50%, -50%) scale(${scale})` }}>
          <InvitationExperience
            invitation={data}
            guestName={guestName ?? sampleGuestName(data.language)}
            startOpen={SHOW_INVITATION.has(templateKey)}
            poster
          />
        </div>
      )}
      {watermark && <SampleWatermark single />}
    </div>
  )
}
