// Full-page preview of an invitation exactly as a guest will see it, including the
// opening animation and music (FR-024). Only the owner can open this.

import { useEffect, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { ArrowLeft, RotateCcw } from 'lucide-react'
import { api } from '../lib/api'
import FormAlert from '../components/FormAlert'
import InvitationExperience from '../templates/experience/InvitationExperience'
import { sampleGuestName } from '../templates/strings'
import Loader from '../components/Loader'
import SampleWatermark from '../components/SampleWatermark'
import { useAuth } from '../context/AuthContext'
import { DeviceSwitch, PhoneFrame } from '../components/PreviewDevice'
import { isFramed, useDeviceView } from '../lib/previewDevice'

const BAR_HEIGHT = 56

export default function InvitationPreview() {
  const { id } = useParams()
  const { user } = useAuth()
  const [params, setParams] = useSearchParams()
  const [invitation, setInvitation] = useState(null)
  const [error, setError] = useState('')
  const [run, setRun] = useState(0) // changing this replays the opening
  // On a computer it starts in a phone (most guests open it on one); "Desktop" shows it full width
  const framed = isFramed(params)
  const { view, setView, canChoose } = useDeviceView(framed)
  // the phone reloads with the new guest name once typing pauses, not on every letter
  const typed = params.get('guest')
  const [phoneGuest, setPhoneGuest] = useState(typed)
  useEffect(() => {
    const id = setTimeout(() => setPhoneGuest(typed), 600)
    return () => clearTimeout(id)
  }, [typed])

  useEffect(() => {
    api(`/invitations/${id}`)
      .then((d) => setInvitation(d.invitation))
      .catch((err) => setError(err.status === 404 ? 'This invitation could not be found.' : err.message))
  }, [id])

  if (error) {
    return (
      <div className="mx-auto max-w-xl px-margin-mobile py-16 text-center">
        <FormAlert>{error}</FormAlert>
        <Link to="/dashboard" className="btn-secondary mt-6">
          Back to dashboard
        </Link>
      </div>
    )
  }

  if (!invitation) {
    return (
      <Loader label="Loading preview" full />
    )
  }

  const guest = params.get('guest') ?? sampleGuestName(invitation.language)
  // The editor's "try the countdown" (before buying Premium Plus): shown here only, never to guests
  const shown = params.get('countdown') === 'try' ? { ...invitation, countdown: true, limits: { ...invitation.limits, countdown: true } } : invitation
  const agendaHref = invitation.agendaVisible && invitation.limits?.agenda && invitation.agenda?.length ? `/invitations/${id}/preview/agenda` : ''
  // A Premium design without its package yet: marked as a sample until it's paid for
  const watermark = invitation.tier !== 'free' && !invitation.printed && !invitation.paid && !invitation.plan && user?.role !== 'admin'

  // The page inside the phone: just the invitation, as a guest's phone shows it
  if (framed) {
    return (
      <>
        <InvitationExperience invitation={shown} guestName={guest.trim()} agendaHref={agendaHref} />
        {watermark && <SampleWatermark fixed />}
      </>
    )
  }

  return (
    <>
      <div className="fixed inset-x-0 top-0 z-[80] border-b border-bone bg-ivory/95 backdrop-blur" style={{ height: BAR_HEIGHT }}>
        <div className="mx-auto flex h-full max-w-5xl items-center gap-2 px-3 sm:gap-3">
          <Link to={`/invitations/${id}/edit`} className="btn-secondary shrink-0 px-3 py-1.5 text-body-sm">
            <ArrowLeft size={15} aria-hidden="true" /> <span className="hidden sm:inline">Editor</span>
          </Link>
          <button type="button" onClick={() => setRun((n) => n + 1)} className="btn-secondary shrink-0 px-3 py-1.5 text-body-sm">
            <RotateCcw size={15} aria-hidden="true" /> <span className="hidden sm:inline">Replay opening</span>
          </button>
          {canChoose && <DeviceSwitch view={view} onChange={setView} />}
          <p className="hidden flex-1 truncate text-center text-body-sm text-on-surface-variant lg:block">
            Preview — {invitation.status === 'published' ? 'guests see this through their personal links' : 'guests can’t see this until it’s published'}
          </p>
          <label className="ml-auto flex min-w-0 items-center gap-2 text-body-sm text-on-surface-variant">
            <span className="hidden sm:inline">As</span>
            <input
              value={guest}
              onChange={(e) => setParams({ guest: e.target.value }, { replace: true })}
              maxLength={60}
              className="w-32 min-w-0 rounded-full border border-bone bg-white px-3 py-1.5 text-body-sm outline-none focus:border-gold sm:w-40"
              aria-label="Guest name for preview"
            />
          </label>
        </div>
      </div>

      {view === 'mobile' ? (
        <PhoneFrame
          key={run}
          src={`/invitations/${id}/preview?frame=1&guest=${encodeURIComponent(phoneGuest ?? guest)}`}
          topOffset={BAR_HEIGHT}
          title="Invitation preview on a phone"
        />
      ) : (
        <>
          <InvitationExperience
            key={run}
            invitation={invitation}
            guestName={guest.trim()}
            topOffset={BAR_HEIGHT}
            // the "Day plan" button, as guests will see it (only when it's switched on and in the package)
            agendaHref={agendaHref}
          />
          {watermark && <SampleWatermark fixed topOffset={BAR_HEIGHT} />}
        </>
      )}
    </>
  )
}
