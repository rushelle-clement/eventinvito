// Public demo of a template: the real animated invitation with sample details and music,
// opened from "Preview" in the Explore Invitations gallery.

import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, RotateCcw, Tag } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import InvitationExperience from '../templates/experience/InvitationExperience'
import { THEMES, sampleInvitation, withSampleCountdown } from '../templates/themes'
import { OCCASIONS, sampleGuestName } from '../templates/strings'
import { SUGGESTED_TRACK } from '../templates/music'
import SampleWatermark from '../components/SampleWatermark'
import { sampleAgenda } from '../lib/agenda'
import { DeviceSwitch, PhoneFrame } from '../components/PreviewDevice'
import { isFramed, useDeviceView } from '../lib/previewDevice'

const BAR_HEIGHT = 56

export default function TemplateDemo() {
  const { key } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [params, setParams] = useSearchParams()
  // A design made for one occasion (an engagement design, say) opens on that occasion
  const occasion = OCCASIONS.some((o) => o.value === params.get('occasion')) ? params.get('occasion') : THEMES[key]?.occasion || 'wedding'
  const [run, setRun] = useState(0)
  const [creating, setCreating] = useState(false)
  const [error, setError] = useState('')
  // Custom designs (custom: true in themes.js) stay private to their couple until they join the
  // collection, so the server decides whether this visitor may see one
  const [allowed, setAllowed] = useState(!THEMES[key]?.custom)
  // On a computer it starts in a phone (most guests open it on one); "Desktop" shows it full width
  const framed = isFramed(params)
  const { view, setView, canChoose } = useDeviceView(framed)
  useEffect(() => {
    if (!THEMES[key]?.custom) return
    let alive = true
    api(`/templates/${key}`)
      .then(() => alive && setAllowed(true))
      .catch(() => alive && setAllowed(false))
    return () => {
      alive = false
    }
  }, [key, user?.id])

  // The sample day plan (timings around now, shown as at a moment on the day), for the "Day plan" button
  const samplePlan = useMemo(() => {
    if (!THEMES[key]) return null
    const sample = sampleInvitation(key, occasion)
    const plan = sampleAgenda(sample.language)
    return { invitation: { ...sample, ...plan }, demoNow: plan.at }
  }, [key, occasion])

  if (!THEMES[key] || !allowed) {
    return (
      <div className="mx-auto max-w-xl px-margin-mobile py-16 text-center">
        <p className="text-body-md text-on-surface-variant">This design doesn’t exist.</p>
        <Link to="/templates" className="btn-secondary mt-6">
          Back to designs
        </Link>
      </div>
    )
  }

  const invitation = withSampleCountdown({ ...sampleInvitation(key, occasion), musicTrack: SUGGESTED_TRACK[key] || '' })
  // Birthday, corporate and Christmas designs make only their own kind of invitation, so there's no occasion to choose
  const birthday = Boolean(THEMES[key].birthday || THEMES[key].corporate || THEMES[key].christmas)

  async function useDesign() {
    if (!user) {
      navigate('/signin', { state: { from: '/templates' } })
      return
    }
    setCreating(true)
    try {
      const data = await api('/invitations', { method: 'POST', body: { templateKey: key, ...(!birthday && { eventType: occasion }) } })
      navigate(`/invitations/${data.invitation.id}/edit`)
    } catch (err) {
      setError(err.message)
      setCreating(false)
    }
  }

  const agendaHref = THEMES[key].free || birthday ? '' : `/templates/${key}/preview/agenda?occasion=${occasion}`

  // The page inside the phone: just the invitation, as a guest's phone shows it
  if (framed) {
    return (
      <>
        <InvitationExperience
          invitation={invitation}
          guestName={sampleGuestName(invitation.language)}
          agendaHref={agendaHref}
          samplePlan={samplePlan}
        />
        <SampleWatermark fixed />
      </>
    )
  }

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-[80] border-b border-bone bg-ivory/95 backdrop-blur" style={{ height: BAR_HEIGHT }}>
        <div className="mx-auto flex h-full max-w-5xl items-center gap-2 px-3 sm:gap-3">
          {/* From the gallery: go back to it, with its filters and scroll as they were */}
          <Link
            to="/templates"
            onClick={(e) => {
              if (location.state?.fromGallery) {
                e.preventDefault()
                navigate(-1)
              }
            }}
            className="btn-secondary shrink-0 px-3 py-1.5 text-body-sm"
          >
            <ArrowLeft size={15} aria-hidden="true" /> <span className="hidden sm:inline">All designs</span>
          </Link>
          <button type="button" onClick={() => setRun((n) => n + 1)} className="btn-secondary shrink-0 px-3 py-1.5 text-body-sm">
            <RotateCcw size={15} aria-hidden="true" /> <span className="hidden sm:inline">Replay</span>
          </button>
          {birthday ? (
            <span className="flex-1 sm:flex-none" />
          ) : (
          <select
            aria-label="Occasion"
            value={occasion}
            onChange={(e) => setParams({ occasion: e.target.value }, { replace: true })}
            className="w-0 min-w-0 flex-1 rounded-full border border-bone bg-white py-1.5 pr-7 pl-3 text-body-sm text-espresso outline-none focus:border-gold sm:w-auto sm:max-w-[170px] sm:flex-none"
          >
            {OCCASIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          )}
          {canChoose && <DeviceSwitch view={view} onChange={setView} />}
          <p className="hidden flex-1 truncate text-center text-body-sm text-on-surface-variant lg:block">{error || 'Sample invitation — your own names, photos and details go here'}</p>
          {/* the packages and their prices, on the home page */}
          <Link to="/#pricing" className="btn-secondary ml-auto shrink-0 px-3 py-1.5 text-body-sm" aria-label="View packages">
            <Tag size={15} aria-hidden="true" /> <span className="hidden sm:inline">Packages</span>
          </Link>
          <button type="button" onClick={useDesign} disabled={creating} className="btn-primary shrink-0 px-3 py-1.5 text-body-sm sm:px-4">
            {creating ? 'Creating…' : 'Use this design'}
          </button>
        </div>
      </div>
      {view === 'mobile' ? (
        <PhoneFrame
          key={`${key}-${occasion}-${run}`}
          src={`/templates/${key}/preview?occasion=${occasion}&frame=1`}
          topOffset={BAR_HEIGHT}
          title="Invitation preview on a phone"
        />
      ) : (
        <>
          <InvitationExperience
            key={`${key}-${occasion}-${run}`}
            invitation={invitation}
            guestName={sampleGuestName(invitation.language)}
            topOffset={BAR_HEIGHT}
            // the animated wedding designs show the "Day plan" button with a sample plan
            // (free cards and birthdays have none)
            agendaHref={agendaHref}
            // the sample plan opens over the invitation, so the music keeps playing
            samplePlan={samplePlan}
          />
          <SampleWatermark fixed topOffset={BAR_HEIGHT} />
        </>
      )}
    </>
  )
}
