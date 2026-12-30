// Host dashboard — layout from the Stitch "Host Dashboard" screen.
// Lists the signed-in user's invitations. Guest and RSVP numbers arrive with Phases 3–4.

import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Archive, ArrowUpCircle, CalendarDays, CalendarHeart, CircleCheck, Eye, MailOpen, MapPin, PencilLine, Plus, Printer, QrCode, Send, Sparkles, Users } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import FormAlert from '../components/FormAlert'
import Modal from '../components/Modal'
import { invitationTitle, occasionLabel } from '../templates/strings'
import TemplateThumbnail from '../templates/TemplateThumbnail'
import { formatDate } from '../templates/strings'
import Loader from '../components/Loader'
import { publishCredit } from '../lib/publishCredit'
import { qrLockNote } from '../lib/accountPlan'
import PublishStatus from '../components/PublishStatus'
import { siteUrl } from '../lib/siteUrl'
import { qrInitials } from '../lib/qrStrings'
import { drawQr } from '../lib/qrImage'
import { PLAN_NAMES, PRINTED, packageOf, printedPackage, upgradeHref, upgradesFor } from '../lib/packages'
import UpgradeModal from '../components/UpgradeModal'
import { useSiteConfig } from '../lib/siteConfig'
import ContactLine from '../components/ContactLine'
import PaymentSteps from '../components/PaymentSteps'

// One invitation's package: its name, a request waiting for payment, or a way to upgrade it (drafts
// too). A draft that can't be published yet (the free card is used, or it has a Premium design) says
// so and offers its package right here. Printed cards pay for their own package (Rs. 1,000 for 75
// guests, Rs. 20 for each one more).
function InvitationPackage({ inv, user, onChange }) {
  const { contact } = useSiteConfig()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const plan = inv.limits?.plan
  if (!plan || inv.finished || inv.ended) return null
  const printedPaid = inv.printed && (inv.paid || inv.plan === 'printed')
  const options = inv.printed ? (printedPaid ? [] : [packageOf('printed')]) : upgradesFor(plan)
  // Printed cards: the package for the guests they asked for (more guests on paid cards: only the extra ones)
  const waiting =
    inv.printed && inv.requestedPlan === 'printed'
      ? printedPackage(inv.requestedPrintedGuests, printedPaid ? inv.printedGuests || PRINTED.included : 0)
      : packageOf(inv.requestedPlan)
  const asked = inv.requestedDesign
  const name = inv.partnerOne || inv.partnerTwo || inv.celebrant ? invitationTitle(inv) : 'my invitation'
  const payHref = waiting && upgradeHref(contact, waiting, asked ? `${name} (with the ${asked.name} design)` : name, user)
  const credit = publishCredit({ printed: inv.printed, paid: inv.paid, paidKind: inv.paidKind, freeDesign: inv.tier === 'free', plan: inv.plan, requestedPlan: inv.requestedPlan }, user)

  async function cancel() {
    setBusy(true)
    setError('')
    try {
      const d = await api(`/invitations/${inv.id}/upgrade`, { method: 'DELETE' })
      onChange(d.invitation)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  // A Premium design but no reply-by date yet (the date chosen had passed when it was activated):
  // replies stay open until the event meanwhile
  const needsDate = inv.paid && plan !== 'free' && !inv.printed && inv.tier !== 'free' && inv.missingForPublish?.includes('rsvpDeadline')
  // Upgraded and kept its free design: photos and music are one step away, at no extra cost
  const canAddDesign = plan !== 'free' && !inv.printed && inv.tier === 'free' && !waiting
  // The upgrade link: the package's name when there's just one above, otherwise in general
  const upgradeLabel = options.length === 1 ? (inv.printed ? 'Pay for these printed cards' : `Upgrade to ${options[0].name}`) : `Upgrade from ${PLAN_NAMES[plan]}`

  return (
    <div className="mt-3 text-body-sm">
      {needsDate && (
        <div className="mb-2 rounded-lg border border-gold/40 bg-blush-tint px-3 py-2.5">
          <p className="flex items-center gap-2 font-semibold text-espresso">
            <Sparkles size={15} className="shrink-0 text-gold-text" aria-hidden="true" /> Choose a reply-by date
          </p>
          <p className="mt-0.5 text-on-surface-variant">Until you do, guests can reply up to the day of the event.</p>
          <Link to={`/invitations/${inv.id}/edit?fill=1`} className="btn-primary mt-2 px-4 py-1.5 text-body-sm">
            Choose a date
          </Link>
        </div>
      )}
      {waiting ? (
        <div className="flex gap-3 rounded-lg border border-gold/40 bg-blush-tint px-3 py-2.5">
          {/* The new design they chose, with their own names: what guests will see after the upgrade */}
          {asked && (
            <div className="w-[72px] shrink-0 self-start overflow-hidden rounded-md border border-gold/40 bg-white" title={`${asked.name}: your invitation after the upgrade`}>
              <TemplateThumbnail templateKey={asked.key} invitation={{ ...inv, templateKey: asked.key }} height={100} />
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-espresso">
              <strong>{inv.printed ? waiting.name : `Upgrade to ${waiting.name}`}</strong> · {waiting.price} · waiting for payment
            </p>
            <p className="mt-0.5 text-on-surface-variant">
              {asked
                ? `New design: ${asked.name}${asked.rsvpDeadline ? ` · reply by ${formatDate(asked.rsvpDeadline, 'en', { day: 'numeric', month: 'short' })}` : ''}. `
                : !inv.printed && inv.tier === 'free'
                  ? 'Keeps its current design. '
                  : ''}
              {inv.status === 'published' ? 'Your invitation stays as it is until we’ve received your payment; then everything switches on at once.' : 'Once we’ve received your payment, you can publish it.'}
            </p>
            <PaymentSteps className="mt-2" pkg={waiting} invitationName={asked ? `${name} (with the ${asked.name} design)` : name} printed={inv.printed} />
            {!payHref && <ContactLine className="mt-2 text-body-sm" />}
            <div className="mt-2 flex flex-wrap items-center gap-3">
              <button type="button" className="font-semibold text-gold-text underline underline-offset-4" onClick={() => setOpen(true)} disabled={busy}>
                {inv.printed ? 'Change the number of guests' : 'Change'}
              </button>
              <button type="button" className="font-semibold text-gold-text underline underline-offset-4" onClick={cancel} disabled={busy}>
                Cancel
              </button>
            </div>
          </div>
        </div>
      ) : credit.buy && !inv.paid ? (
        // Can't be published as it is: it needs its own package
        <div className="rounded-lg border border-gold/40 bg-blush-tint px-3 py-2.5">
          <p className="font-semibold text-espresso">{inv.printed ? 'To publish these printed cards, pay for them.' : 'To publish this invitation, choose a package.'}</p>
          <p className="mt-0.5 text-on-surface-variant">{credit.note}</p>
          <button type="button" className="btn-primary mt-2 px-4 py-1.5 text-body-sm" onClick={() => setOpen(true)}>
            {inv.printed ? 'Pay for printed cards · from Rs. 1,000' : 'Choose a package'}
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
          {options.length > 0 && (
            <button type="button" className="inline-flex items-center gap-1.5 text-left font-semibold text-gold-text underline-offset-4 hover:underline" onClick={() => setOpen(true)}>
              <ArrowUpCircle size={15} aria-hidden="true" /> {upgradeLabel}
            </button>
          )}
          {/* Paid printed cards: more guests at Rs. 20 each */}
          {printedPaid && (
            <button type="button" className="inline-flex items-center gap-1.5 text-left font-semibold text-gold-text underline-offset-4 hover:underline" onClick={() => setOpen(true)}>
              <ArrowUpCircle size={15} aria-hidden="true" /> {inv.printedGuests || PRINTED.included} guests · add more (Rs. 20 each)
            </button>
          )}
          {canAddDesign && (
            <Link to={`/invitations/${inv.id}/edit?open=design`} className="inline-flex items-center gap-1.5 text-gold-text underline-offset-4 hover:underline">
              <Sparkles size={14} aria-hidden="true" /> Want photos and music? Choose a Premium design
            </Link>
          )}
        </div>
      )}
      {error && <p className="mt-1 text-error">{error}</p>}
      {open && (
        <UpgradeModal
          inv={inv}
          onClose={() => setOpen(false)}
          onDone={(next) => {
            onChange(next)
            setOpen(false)
          }}
        />
      )}
    </div>
  )
}

// A small picture of an invitation's QR code, for its card
function QrThumb({ invitation }) {
  const ref = useRef(null)
  const code = invitation.qr?.code
  useEffect(() => {
    if (code && ref.current) drawQr(ref.current, `${siteUrl()}/r/${code}`, qrInitials(invitation), 160)
  }, [code, invitation])
  return <canvas ref={ref} className="h-14 w-14 shrink-0 rounded border border-bone bg-white" aria-hidden="true" />
}

// Printed Cards: what the event is (it decides which names the invitation asks for)
const PRINTED_TYPES = [
  { value: 'wedding', label: 'Wedding' },
  { value: 'engagement', label: 'Engagement' },
  { value: 'homecoming', label: 'Homecoming' },
  { value: 'birthday', label: 'Birthday' },
  { value: 'corporate', label: 'Corporate event' },
  { value: 'christmas', label: 'Christmas party' },
]

// Start a Printed Cards invitation: paper cards with one QR code, no online design
function PrintedModal({ onClose }) {
  const navigate = useNavigate()
  const [eventType, setEventType] = useState('wedding')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function create() {
    setBusy(true)
    setError('')
    try {
      const d = await api('/invitations', { method: 'POST', body: { printed: true, eventType } })
      navigate(`/invitations/${d.invitation.id}/edit`)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal
      title="Printed cards with a QR code"
      onClose={() => !busy && onClose()}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn-primary" onClick={create} disabled={busy}>
            {busy ? 'Starting…' : 'Continue'}
          </button>
        </>
      }
    >
      <div className="space-y-4 px-5 py-5">
        <FormAlert>{error}</FormAlert>
        <p className="text-body-md text-on-surface-variant">
          For invitations you print yourself. You get one QR code to put on every card; guests scan it, find their name and reply. Printed Cards is Rs. 1,000 per QR code with 75 guests included (Rs. 20 for each one more), paid before you publish; drafts are free.
        </p>
        <fieldset>
          <legend className="mb-2 text-label-md text-espresso uppercase">What are you celebrating?</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {PRINTED_TYPES.map((t) => (
              <label
                key={t.value}
                className={`cursor-pointer rounded-lg border px-3 py-2.5 text-center text-body-md has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-gold ${eventType === t.value ? 'border-gold bg-gold/10 text-espresso' : 'border-bone bg-white text-on-surface-variant hover:border-gold'}`}
              >
                <input type="radio" name="printed-type" value={t.value} checked={eventType === t.value} onChange={() => setEventType(t.value)} className="sr-only" />
                {t.label}
              </label>
            ))}
          </div>
        </fieldset>
        <p className="rounded-lg bg-surface-container-low px-4 py-3 text-body-sm text-on-surface-variant">
          Drafts are free. Before publishing, you choose how many guests and pay for these printed cards (Rs. 1,000 for one QR code and 75 guests, Rs. 20 for each one more). Sending online invitations too? Premium Plus keeps paper-card and online guests on one guest list, with a QR code for the paper cards.
        </p>
      </div>
    </Modal>
  )
}

// Printed Cards: the four steps, each with where it stands and where to do it
function PrintedSteps({ inv, user, onPublished }) {
  const missing = inv.missingForPublish?.length || 0
  const total = inv.guestCounts?.total || 0
  const live = inv.status === 'published' && !inv.ended
  const steps = [
    {
      done: !missing,
      title: 'Event details',
      note: missing ? `${missing} to fill in` : 'Done',
      to: `/invitations/${inv.id}/edit${missing ? '?fill=1' : ''}`, // straight to what's missing
    },
    {
      done: total > 0,
      title: 'Guest list',
      note: total ? `${total} guest${total === 1 ? '' : 's'}` : 'Add or import your guests',
      to: `/invitations/${inv.id}/guests`,
    },
    {
      done: !inv.qr?.locked,
      title: 'QR code',
      note: inv.qr?.locked ? qrLockNote(user).short : 'Ready to download and print',
      to: `/invitations/${inv.id}/qr`,
    },
    {
      done: live,
      title: 'Replies',
      note: live
        ? `${inv.guestCounts?.viaQr || 0} by QR · open until ${formatDate(inv.rsvpDeadline, 'en')}`
        : inv.ended
          ? 'Closed'
          : 'Publish to open the QR reply page',
      to: `/invitations/${inv.id}/edit`,
      action: !live && !inv.ended && <PublishStatus invitation={inv} onPublished={onPublished} compact />,
    },
  ]
  return (
    <ol className="mt-3 divide-y divide-bone rounded-lg border border-bone bg-white">
      {steps.map((st, i) => (
        <li key={st.title}>
          <div className="flex items-center gap-2 pr-3 hover:bg-surface-container-low">
          <Link to={st.to} className="flex min-w-0 flex-1 items-center gap-3 px-3 py-2.5">
            <span
              className={`grid h-6 w-6 shrink-0 place-items-center rounded-full text-label-sm ${st.done ? 'bg-[#e3f4e8] text-[#1e6b3a]' : 'bg-surface-container text-on-surface-variant'}`}
              aria-hidden="true"
            >
              {st.done ? <CircleCheck size={15} /> : i + 1}
            </span>
            <span className="min-w-0 flex-1 text-body-sm">
              <span className="block font-semibold text-espresso">{st.title}</span>
              <span className="block text-on-surface-variant">{st.note}</span>
            </span>
            <span className="sr-only">{st.done ? 'done' : 'to do'}</span>
          </Link>
          {st.action}
          </div>
        </li>
      ))}
    </ol>
  )
}

const STATUS_STYLES = {
  draft: 'bg-surface-container text-on-surface-variant',
  published: 'bg-[#e3f4e8] text-[#1e6b3a]',
  unpublished: 'bg-blush-tint text-on-tertiary-fixed-variant',
  ended: 'bg-surface-container-high text-on-surface-variant',
}

export default function Dashboard() {
  const { user } = useAuth()
  const firstName = user?.name?.split(' ')[0] || ''
  const [invitations, setInvitations] = useState(null)
  const [error, setError] = useState('')
  const [archiving, setArchiving] = useState(null)
  const [busy, setBusy] = useState(false)
  const [printedOpen, setPrintedOpen] = useState(false)
  // Printed cards (paper cards with a QR code) can be started by anyone: they're paid per invitation
  const canPrint = true
  const printedOnly = false
  // Just reset their password (ResetPassword sends them here)
  const passwordChanged = Boolean(useLocation().state?.passwordChanged)

  useEffect(() => {
    api('/invitations')
      .then((d) => setInvitations(d.invitations))
      .catch((err) => setError(err.message))
  }, [])

  // Custom designs made for this couple (the admin gave them one): shown here, not in the gallery.
  // Normally their draft is made with it; if they archived it, they can start it again here.
  const [myDesigns, setMyDesigns] = useState([])
  const [starting, setStarting] = useState('')
  const startPage = useNavigate()
  // (Admins see every custom design, to preview them — none of those is "made for" the admin)
  const isAdmin = user?.role === 'admin'
  useEffect(() => {
    if (isAdmin) return
    api('/templates')
      .then((d) => setMyDesigns(d.templates.filter((t) => t.custom)))
      .catch(() => setMyDesigns([]))
  }, [isAdmin])
  async function startCustom(t) {
    setStarting(t.key)
    try {
      const d = await api('/invitations', { method: 'POST', body: { templateKey: t.key } })
      startPage(`/invitations/${d.invitation.id}/edit`)
    } catch (err) {
      setError(err.message)
      setStarting('')
    }
  }


  async function confirmArchive() {
    setBusy(true)
    try {
      await api(`/invitations/${archiving.id}`, { method: 'DELETE' })
      setInvitations((list) => list.filter((i) => i.id !== archiving.id))
      setArchiving(null)
    } catch (err) {
      setError(err.message)
      setArchiving(null)
    } finally {
      setBusy(false)
    }
  }

  const list = invitations || []
  const sum = (k) => list.reduce((n, i) => n + (i.guestCounts?.[k] || 0), 0)
  const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`
  const unusedDesigns = invitations ? myDesigns.filter((t) => !list.some((i) => i.templateKey === t.key)) : []
  const stats = [
    { label: 'Total invitations', value: list.length, icon: MailOpen },
    { label: 'Published', value: list.filter((i) => i.status === 'published').length, icon: Send },
    { label: 'Total guests', value: list.reduce((n, i) => n + (i.guestCounts?.total || 0), 0), icon: Users, note: plural(sum('peopleInvited'), 'person', 'people') },
    // Invitations that accepted, and the people coming (each guest's Number of guests attending)
    { label: 'Attending', value: sum('attending'), icon: CircleCheck, note: `${plural(sum('attending'), 'invitation')} · ${plural(sum('peopleAttending'), 'person', 'people')}` },
  ]

  return (
    <div className="mx-auto max-w-[1200px] px-margin-mobile py-10 md:px-margin">
      {passwordChanged && (
        <p className="mb-6 flex items-center gap-2 rounded-lg border border-gold/40 bg-blush-tint px-4 py-3 text-body-md text-espresso" role="status">
          <CircleCheck size={18} className="shrink-0 text-gold-text" aria-hidden="true" /> Your password has been changed, and you’re signed in.
        </p>
      )}
      <nav aria-label="Breadcrumb" className="text-label-sm text-on-surface-variant uppercase">
        Home <span className="mx-1">/</span> <span className="text-gold-text">Host dashboard</span>
      </nav>

      <div className="mt-3 flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-serif text-headline-lg-mobile text-espresso md:text-headline-lg">Your Invitations</h1>
          <p className="mt-2 max-w-xl text-body-md text-on-surface-variant">
            Welcome back{firstName && `, ${firstName}`}. Create invitations, manage your guests, and follow RSVPs in one place.
          </p>
          {/* Every account's first invitation is free; anything more is a package for that invitation */}
          {user?.role !== 'admin' && (
            <p className="mt-2 text-body-sm text-gold-text">
              {user?.freeCredits > 0 ? 'Free card: 1 left — your first invitation is free' : 'Free card: used'} · Upgrade any invitation from its card · Drafts are free
            </p>
          )}
        </div>
        <div className="flex flex-wrap gap-3 self-start md:self-auto">
          {canPrint && (
            <button type="button" className={printedOnly ? 'btn-primary' : 'btn-secondary'} onClick={() => setPrintedOpen(true)}>
              <Printer size={17} aria-hidden="true" /> New printed cards (QR)
            </button>
          )}
          {!printedOnly && (
            <Link to="/templates" className="btn-primary">
              <Plus size={18} aria-hidden="true" /> Create New Invitation
            </Link>
          )}
        </div>
      </div>

      <ul className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {stats.map(({ label, value, icon: Icon, note }) => (
          <li key={label} className="card p-5">
            <div className="flex items-start justify-between">
              <p className="text-label-sm text-on-surface-variant uppercase">{label}</p>
              <span className="grid h-8 w-8 place-items-center rounded-full bg-blush-tint text-gold-text" aria-hidden="true">
                <Icon size={16} />
              </span>
            </div>
            <p className="mt-3 font-serif text-headline-md text-espresso">{invitations ? value : '–'}</p>
            {note && <p className="mt-1 text-body-sm text-on-surface-variant">{note}</p>}
          </li>
        ))}
      </ul>

      <div className="mt-6">
        <FormAlert>{error}</FormAlert>
      </div>

      {!invitations && !error && (
        <Loader label="Loading your invitations" />
      )}

      {/* Their custom design with no invitation yet (e.g. the draft was archived) */}
      {unusedDesigns.map((t) => (
        <section key={t.key} className="mt-8 flex flex-col gap-4 rounded-xl border border-gold/50 bg-[linear-gradient(100deg,#fbf3e2,#fffaf0_45%,#f6e8c8)] p-5 sm:flex-row sm:items-center">
          <div className="w-24 shrink-0 overflow-hidden rounded-md border border-bone">
            <TemplateThumbnail templateKey={t.key} height={130} />
          </div>
          <div className="min-w-0 flex-1">
            <p className="inline-flex items-center gap-1.5 text-label-sm text-gold-text uppercase">
              <Sparkles size={13} aria-hidden="true" /> Made for you
            </p>
            <h2 className="mt-1 font-serif text-headline-sm text-espresso">Your custom design: {t.name}</h2>
            <p className="mt-1 text-body-sm text-on-surface-variant">Start your invitation with it. You can preview it with a watermark and publish after the final payment.</p>
          </div>
          <button type="button" className="btn-primary shrink-0" onClick={() => startCustom(t)} disabled={!!starting}>
            {starting === t.key ? 'Starting…' : 'Start your invitation'}
          </button>
        </section>
      ))}

      {invitations && list.length === 0 && (
        <section className="card mt-8 flex flex-col items-center px-6 py-16 text-center">
          <span className="grid h-16 w-16 place-items-center rounded-full bg-blush-tint text-gold-text" aria-hidden="true">
            <CalendarHeart size={28} />
          </span>
          <h2 className="mt-5 font-serif text-headline-md-mobile text-espresso md:text-headline-md">No invitations yet</h2>
          <p className="mt-2 max-w-md text-body-md text-on-surface-variant">
            {printedOnly
              ? 'Start your printed cards: add your event details and your guest list, then print the QR code on every card.'
              : 'Choose one of our templates, add your event details, and preview it before you share it with guests.'}
          </p>
          {printedOnly ? (
            <button type="button" className="btn-primary mt-6" onClick={() => setPrintedOpen(true)}>
              <Printer size={18} aria-hidden="true" /> Start your printed cards
            </button>
          ) : (
            <Link to="/templates" className="btn-primary mt-6">
              <Plus size={18} aria-hidden="true" /> Create your first invitation
            </Link>
          )}
          {canPrint && !printedOnly && (
            <button type="button" className="mt-3 text-body-sm text-gold-text underline underline-offset-4" onClick={() => setPrintedOpen(true)}>
              Printing your cards? Start your printed cards with a QR code
            </button>
          )}
        </section>
      )}

      {list.length > 0 && (
        <ul className="mt-8 grid items-start gap-6 md:grid-cols-2" /* each card keeps its own height: no empty block in a short card */>
          {list.map((inv) => {
            const status = inv.status === 'published' && inv.ended ? 'ended' : inv.status
            const names = inv.partnerOne || inv.partnerTwo || inv.celebrant ? invitationTitle(inv) : 'Untitled invitation'
            return (
              <li key={inv.id} className="card flex flex-col overflow-hidden">
                <div className="flex gap-4 p-5">
                  {inv.printed ? (
                    <div className="grid h-[130px] w-24 shrink-0 place-items-center self-start rounded-md border border-bone bg-ivory text-gold-text" aria-hidden="true">
                      <QrCode size={40} strokeWidth={1.5} />
                    </div>
                  ) : (
                    <div className="w-24 shrink-0 self-start overflow-hidden rounded-md border border-bone">
                      <TemplateThumbnail templateKey={inv.templateKey} invitation={inv} height={130} />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2">
                      <span className={`rounded-full px-2.5 py-0.5 text-label-sm uppercase ${STATUS_STYLES[status] || ''}`}>{status}</span>
                      {inv.madeForYou && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-espresso px-2.5 py-0.5 text-label-sm text-gold uppercase">
                          <Sparkles size={12} aria-hidden="true" /> Made for you
                        </span>
                      )}
                      <span className="text-body-sm text-on-surface-variant">{occasionLabel(inv.eventType)} · {inv.printed ? 'Printed cards with QR' : inv.templateName}</span>
                      {!inv.printed && inv.limits?.plan && (inv.paid || inv.plan) && (
                        <span className="rounded-full border border-bone px-2 py-0.5 text-label-sm text-on-surface-variant uppercase">{PLAN_NAMES[inv.limits.plan]}</span>
                      )}
                    </p>
                    <h2 className="mt-1.5 truncate font-serif text-headline-sm text-espresso">{names}</h2>
                    {inv.madeForYou && !inv.paid && !inv.plan && (
                      <p className="mt-1 text-body-sm text-gold-text">Your custom design — preview it with the watermark; you can publish after the final payment.</p>
                    )}
                    <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-body-sm text-on-surface-variant">
                      <span className="inline-flex items-center gap-1">
                        <CalendarDays size={14} aria-hidden="true" /> {inv.eventDate ? formatDate(inv.eventDate, 'en') : 'Date not set'}
                      </span>
                      {inv.venueName && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin size={14} aria-hidden="true" /> {inv.venueName}
                        </span>
                      )}
                    </p>
                    {inv.guestCounts?.total > 0 && (
                      <div className="mt-3">
                        <div className="flex flex-wrap justify-between gap-x-3 text-body-sm text-on-surface-variant">
                          <span>
                            {/* "Attending: 12 invitations · 37 people" */}
                            <strong className="font-semibold text-espresso">
                              Attending: {inv.guestCounts.attending} {inv.guestCounts.attending === 1 ? 'invitation' : 'invitations'} · {inv.guestCounts.peopleAttending ?? inv.guestCounts.attending}{' '}
                              {(inv.guestCounts.peopleAttending ?? inv.guestCounts.attending) === 1 ? 'person' : 'people'}
                            </strong>{' '}
                            · {inv.guestCounts.not_attending} declined · {inv.guestCounts.pending} awaiting
                          </span>
                          <span>
                            {inv.guestCounts.total} invited{inv.guestCounts.peopleInvited ? ` (${inv.guestCounts.peopleInvited} people)` : ''}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-container-high" aria-hidden="true">
                          <div className="h-full bg-gold" style={{ width: `${(inv.guestCounts.attending / inv.guestCounts.total) * 100}%` }} />
                        </div>
                        {inv.status === 'published' && !inv.printed && (
                          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-body-sm text-on-surface-variant">
                            <span className="inline-flex items-center gap-1.5">
                              <Eye size={14} aria-hidden="true" /> {inv.guestCounts.opened || 0} of {inv.guestCounts.total} opened
                            </span>
                            {/* "Opened, no reply" is a Premium filter */}
                            {inv.limits?.openDetails && inv.guestCounts.openedNoReply > 0 && (
                              <Link to={`/invitations/${inv.id}/guests?filter=opened_no_reply`} className="font-semibold text-gold-text underline-offset-2 hover:underline">
                                {inv.guestCounts.openedNoReply} opened but haven’t replied
                              </Link>
                            )}
                          </p>
                        )}
                      </div>
                    )}
                    {/* A custom design waiting for its final payment: EventInvito switches Signature on (the note above says so) */}
                    {!(inv.madeForYou && !inv.paid && !inv.plan) && <InvitationPackage
                      inv={inv}
                      user={user}
                      onChange={(next) => setInvitations((list) => list.map((i) => (i.id === next.id ? { ...i, ...next, guestCounts: i.guestCounts } : i)))}
                    />}
                    {/* Its QR code for physical cards, once there is one */}
                    {inv.printed && (
                      <PrintedSteps
                        inv={inv}
                        user={user}
                        onPublished={(next) => setInvitations((list) => list.map((i) => (i.id === next.id ? { ...i, ...next, guestCounts: i.guestCounts } : i)))}
                      />
                    )}
                    {!inv.printed && inv.limits?.qrRsvp && inv.qr?.enabled && (
                      <Link to={`/invitations/${inv.id}/qr`} className="mt-3 flex items-center gap-3 rounded-lg border border-bone bg-white p-2 pr-3 hover:border-gold">
                        {inv.qr.locked ? (
                          <span className="grid h-14 w-14 shrink-0 place-items-center rounded border border-bone bg-blush-tint text-gold-text" aria-hidden="true">
                            <QrCode size={22} />
                          </span>
                        ) : (
                          <QrThumb invitation={inv} />
                        )}
                        <span className="min-w-0 flex-1 text-body-sm">
                          <span className="block font-semibold text-espresso">QR code for physical cards</span>
                          <span className="block text-on-surface-variant">
                            {inv.qr.locked ? qrLockNote(user).short : `${inv.guestCounts?.viaQr || 0} replied by QR`}
                          </span>
                        </span>
                        <span className="shrink-0 text-body-sm font-semibold text-gold-text">Open</span>
                      </Link>
                    )}
                    {!inv.printed && inv.status === 'published' && inv.onlineUntil && (
                      <p className="mt-2 text-body-sm text-on-surface-variant">
                        {inv.ended
                          ? `Ended on ${formatDate(inv.onlineUntil, 'en')}`
                          : inv.printed
                            ? `QR replies open until ${formatDate(inv.rsvpDeadline, 'en')}`
                            : `Online until ${formatDate(inv.onlineUntil, 'en')}`}
                      </p>
                    )}
                    {!inv.printed && inv.status !== 'published' && (() => {
                      // Not live: what's left before it can be published — details, or a package
                      const credit = publishCredit({ printed: inv.printed, paid: inv.paid, paidKind: inv.paidKind, freeDesign: inv.tier === 'free', plan: inv.plan, requestedPlan: inv.requestedPlan }, user)
                      const missing = inv.missingForPublish.length
                      if (inv.status === 'unpublished' && !credit.blocked && !missing) return null
                      // Needs its own package: the box under it says so (InvitationPackage)
                      if (credit.buy && !inv.paid) return missing ? <p className="mt-2 text-body-sm text-gold-text">{missing} detail{missing === 1 ? '' : 's'} left before publishing</p> : null
                      return (
                        <p className="mt-2 text-body-sm text-gold-text">
                          {missing
                            ? `${missing} detail${missing === 1 ? '' : 's'} left before publishing`
                            : !credit.blocked && (!inv.publishedAt && !inv.guestCounts?.total ? 'Add a guest, then publish' : 'Ready to publish')}
                          {credit.blocked && (
                            <>
                              {missing ? ' · ' : ''}
                              {credit.short}.{' '}
                              {!credit.waiting && (
                                <a href="/#pricing" className="font-semibold underline underline-offset-2">
                                  See the packages
                                </a>
                              )}
                            </>
                          )}
                        </p>
                      )
                    })()}
                  </div>
                </div>
                <div className="mt-auto flex flex-wrap items-center gap-2 border-t border-bone bg-surface-container-low px-5 py-3">
                  <Link to={`/invitations/${inv.id}/edit`} className="btn-secondary px-4 py-2 text-body-sm">
                    <PencilLine size={15} aria-hidden="true" /> {inv.printed ? 'Event details' : 'Edit'}
                  </Link>
                  {!inv.printed && (
                    <Link to={`/invitations/${inv.id}/preview`} className="btn-secondary px-4 py-2 text-body-sm">
                      <Eye size={15} aria-hidden="true" /> Preview
                    </Link>
                  )}
                  <Link to={`/invitations/${inv.id}/guests`} className="btn-secondary px-4 py-2 text-body-sm">
                    <Users size={15} aria-hidden="true" /> Guests
                  </Link>
                  {inv.printed && (
                    <Link to={`/invitations/${inv.id}/qr`} className="btn-secondary px-4 py-2 text-body-sm">
                      <QrCode size={15} aria-hidden="true" /> QR code
                    </Link>
                  )}
                  <button
                    type="button"
                    onClick={() => setArchiving(inv)}
                    className="ml-auto inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-body-sm text-on-surface-variant hover:bg-blush-tint hover:text-espresso"
                  >
                    <Archive size={15} aria-hidden="true" /> Archive
                  </button>
                </div>
              </li>
            )
          })}
        </ul>
      )}

      {printedOpen && <PrintedModal onClose={() => setPrintedOpen(false)} />}

      {archiving && (
        <Modal
          title="Archive this invitation?"
          onClose={() => !busy && setArchiving(null)}
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => setArchiving(null)} disabled={busy}>
                Cancel
              </button>
              <button type="button" className="btn-primary" onClick={confirmArchive} disabled={busy}>
                {busy ? 'Archiving…' : 'Archive'}
              </button>
            </>
          }
        >
          <p className="px-5 py-5 text-body-md text-on-surface-variant">
            It will be removed from your dashboard and can no longer be edited. Nothing is permanently deleted.
          </p>
        </Modal>
      )}
    </div>
  )
}
