// The page a guest sees when they open their personal link: /i/<token>
// Shows the animated invitation with their name on it (FR-043). Public — no sign-in, no site menu.

import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { LinkIcon, Clock, Heart } from 'lucide-react'
import { api } from '../lib/api'
import InvitationExperience from '../templates/experience/InvitationExperience'
import { preloadDesign } from '../templates/experience/designRegistry'
import { takeEarlyInvite } from '../lib/earlyInvite'
import RsvpForm from '../templates/RsvpForm'
import { invitationTitle, isBirthday, isChristmas, isCorporate, stringsFor } from '../templates/strings'
import Loader from '../components/Loader'

function StatePage({ icon: Icon, title, message, lang }) {
  return (
    <main className="ei-reveal grid min-h-screen place-items-center bg-ivory px-margin-mobile py-16 text-center" lang={lang}>
      <div className="card max-w-md px-8 py-12">
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-blush-tint text-gold-text" aria-hidden="true">
          <Icon size={24} />
        </span>
        <h1 className="mt-5 font-serif text-headline-sm text-espresso">{title}</h1>
        <p className="mt-3 text-body-md text-on-surface-variant">{message}</p>
        <p className="mt-8 font-serif text-body-md text-espresso">
          EventInvito<span className="text-gold">.</span>
        </p>
      </div>
    </main>
  )
}

export default function GuestInvite() {
  const { token } = useParams()
  const [state, setState] = useState({ status: 'loading' })

  // Keep personal invitation pages out of search engines
  useEffect(() => {
    const meta = document.createElement('meta')
    meta.name = 'robots'
    meta.content = 'noindex, nofollow'
    document.head.appendChild(meta)
    return () => meta.remove()
  }, [])

  useEffect(() => {
    // Sent with the couple's sign-in when they open a guest's link themselves, so it isn't counted
    // as the guest opening it (guests have no sign-in, so nothing is sent for them)
    // The envelope shows for at least a moment, so a fast answer doesn't just flash
    // (usually already on its way: see lib/earlyInvite.js)
    const early = takeEarlyInvite(token)
    const started = early?.started ?? Date.now()
    const settle = (next) => setTimeout(() => setState(next), Math.max(0, 900 - (Date.now() - started)))
    const request = early
      ? early.outcome.then(({ data, error }) => {
          if (error) throw error
          return data
        })
      : api(`/invite/${encodeURIComponent(token)}`)
    request
      .then((data) => {
        // Fetch the design's own code while the envelope is still showing
        preloadDesign(data.invitation.templateKey)
        settle({ status: 'ready', ...data })
        document.title = `${invitationTitle(data.invitation, data.invitation.language)} — Invitation`
      })
      .catch((err) =>
        settle({
          status: 'error',
          code: err.code === 'ended' ? 'ended' : err.status === 403 ? 'not_published' : err.status === 404 ? 'invalid' : 'other',
          message: err.message,
          ended: err.data?.ended,
        }),
      )
    return () => {
      document.title = 'EventInvito'
    }
  }, [token])

  if (state.status === 'loading') {
    return (
      <Loader label="Opening your invitation" full />
    )
  }

  if (state.status === 'error') {
    if (state.code === 'ended') {
      // The day after the last event has passed: a short thank-you in the invitation's language
      const e = state.ended || {}
      const t = stringsFor(e.language, e.eventType)
      // "Thank you for celebrating with Amaya & Nuwan" / "… with Kavindi"
      const couple = isBirthday(e) ? e.celebrant || '' : isCorporate(e) || isChristmas(e) ? e.eventTitle || e.companyName || '' : [e.partnerOne, e.partnerTwo].filter(Boolean).join(` ${t.and} `)
      return <StatePage icon={Heart} title={t.endedTitle} message={couple ? t.endedMessage(couple) : state.message} lang={e.language || 'en'} />
    }
    if (state.code === 'invalid') return <StatePage icon={LinkIcon} title="This link isn’t valid" message={state.message} />
    if (state.code === 'not_published') return <StatePage icon={Clock} title="Not available right now" message={state.message} />
    return <StatePage icon={Clock} title="Something went wrong" message={state.message} />
  }

  const { invitation, guest, rsvp } = state
  const setRsvp = (next) => setState((s) => ({ ...s, rsvp: next }))

  return (
    <div className="ei-reveal">
      <InvitationExperience
        invitation={invitation}
        guestName={guest.name}
        agendaHref={invitation.agenda?.length ? `/i/${encodeURIComponent(token)}/agenda` : ''}
        rsvp={<RsvpForm token={token} invitation={invitation} rsvp={rsvp} onChange={setRsvp} />}
      />
    </div>
  )
}
