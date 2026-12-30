// Upgrading one invitation (a draft or live) — packages belong to invitations. The package, and —
// from a free design — the Premium design it switches to (with a reply-by date), or keeping the
// current design (e.g. only a bigger guest list is needed). Printed cards pay for their own package
// (Printed Cards, one QR code): the couple chooses how many guests (75 included, Rs. 20 for each one
// more), and paid printed cards can ask for more guests the same way. Everything switches at once when the payment is in (the admin
// activates it); until then the invitation stays as it is. Used by the dashboard and the editor.

import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import FormAlert from './FormAlert'
import Modal from './Modal'
import UpgradeContact from './UpgradeContact'
import PaymentSteps from './PaymentSteps'
import Loader from './Loader'
import TemplateThumbnail from '../templates/TemplateThumbnail'
import { formatDate, invitationTitle } from '../templates/strings'
import { GUESTS, PRINTED, packageOf, printedPackage, printedPrice, rupees, upgradesFor } from '../lib/packages'

// The kind of designs an invitation can switch to: weddings, engagements and homecomings share theirs
const familyOf = (eventType) => (['birthday', 'corporate', 'christmas'].includes(eventType) ? eventType : 'couple')

export default function UpgradeModal({ inv, onClose, onDone }) {
  const plan = inv.limits?.plan
  const options = inv.printed ? [packageOf('printed')] : upgradesFor(plan)
  const freeDesign = !inv.printed && inv.tier === 'free'
  const asked = inv.requestedDesign
  const [choice, setChoice] = useState(inv.requestedPlan && options.some((o) => o.key === inv.requestedPlan) ? inv.requestedPlan : options[0]?.key)
  const [mode, setMode] = useState(inv.requestedPlan && !asked ? 'keep' : 'new')
  const [templateKey, setTemplateKey] = useState(asked?.key || '')
  const [deadline, setDeadline] = useState(asked?.rsvpDeadline || '')
  const [templates, setTemplates] = useState(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const today = new Date().toISOString().slice(0, 10)
  const newDesign = freeDesign && mode === 'new'
  // Printed cards: how many guests (paid cards: more than they have now)
  const printedPaid = inv.printed && (inv.paid || inv.plan === 'printed')
  const hasGuests = printedPaid ? inv.printedGuests || PRINTED.included : 0
  const fewest = printedPaid ? hasGuests + 1 : PRINTED.included
  const [guests, setGuests] = useState(String(inv.requestedPrintedGuests || (printedPaid ? hasGuests + 25 : PRINTED.included)))
  const guestCount = Number(guests)
  const guestsOk = Number.isInteger(guestCount) && guestCount >= fewest && guestCount <= PRINTED.max

  useEffect(() => {
    if (!freeDesign) return
    api('/templates')
      .then((d) => setTemplates(d.templates.filter((t) => t.tier !== 'free' && familyOf(t.eventType) === familyOf(inv.eventType))))
      .catch(() => setTemplates([]))
  }, [freeDesign, inv.eventType])

  const pkg = inv.printed ? printedPackage(guestsOk ? guestCount : fewest, hasGuests) : packageOf(choice)
  const design = templates?.find((t) => t.key === templateKey)

  async function submit() {
    setBusy(true)
    setError('')
    setFieldErrors({})
    try {
      const d = await api(`/invitations/${inv.id}/upgrade`, { method: 'POST', body: { plan: choice, ...(newDesign && { templateKey, rsvpDeadline: deadline }), ...(inv.printed && { guests: guestCount }) } })
      onDone(d.invitation)
    } catch (err) {
      setError(err.message)
      setFieldErrors(err.fieldErrors || {})
      setBusy(false)
    }
  }

  const ready = choice && (!newDesign || (templateKey && deadline)) && (!inv.printed || guestsOk)
  const heading = 'text-label-md text-espresso uppercase'
  const option = (on) => `flex cursor-pointer items-start gap-3 rounded-xl border p-3 text-left ${on ? 'border-gold bg-blush-tint' : 'border-bone bg-white hover:border-gold'}`

  return (
    <Modal
      title={(() => {
        // no names yet: not "Upgrade … & …"
        const named = inv.partnerOne || inv.partnerTwo || inv.celebrant || inv.eventTitle || inv.companyName ? invitationTitle(inv) : ''
        if (printedPaid) return `More guests for ${named || 'your printed cards'}`
        return inv.printed ? `Printed cards for ${named || 'your event'}` : `Upgrade ${named || 'this invitation'}`
      })()}
      onClose={() => !busy && onClose()}
      wide
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button type="button" className="btn-primary" onClick={submit} disabled={busy || !ready}>
            {/* Nothing switches on here: it records the choice, then the payment steps follow */}
            {busy ? 'Saving…' : 'Continue to payment'}
          </button>
        </>
      }
    >
      <div className="space-y-6 px-5 py-5">
        <FormAlert>{error}</FormAlert>

        {inv.printed && (
          <fieldset>
            <legend className={heading}>{printedPaid ? 'How many guests in total?' : 'How many guests?'}</legend>
            <p className="mt-1 text-body-sm text-on-surface-variant">
              {printedPaid
                ? `Your printed cards are paid for ${hasGuests} guests. Choose the new total: each guest above ${hasGuests} is Rs. ${PRINTED.perExtra}.`
                : `Rs. ${PRINTED.price.toLocaleString('en-US')} includes ${PRINTED.included} guests, and one QR code for every card. Each guest above ${PRINTED.included} is Rs. ${PRINTED.perExtra}. Each guest is one invitation, for a family or one person.`}
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <input
                type="number"
                inputMode="numeric"
                min={fewest}
                max={PRINTED.max}
                step={1}
                value={guests}
                onChange={(e) => setGuests(e.target.value)}
                aria-label="Number of guests"
                aria-invalid={!guestsOk || undefined}
                className={`w-28 rounded-lg border bg-white px-3 py-2.5 text-body-md outline-none focus:border-gold ${guestsOk ? 'border-bone' : 'border-error'}`}
              />
              <span className="text-body-sm text-on-surface-variant">guests</span>
              {[fewest, ...[100, 150, 200, 300].filter((n) => n > fewest)].slice(0, 5).map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setGuests(String(n))}
                  className={`rounded-full border px-3 py-1 text-body-sm ${guestCount === n ? 'border-gold bg-blush-tint font-semibold text-espresso' : 'border-bone bg-white text-on-surface-variant hover:border-gold'}`}
                >
                  {n}
                </button>
              ))}
            </div>
            {guestsOk ? (
              <p className="mt-2 text-body-md text-espresso">
                <strong>{printedPaid ? rupees(PRINTED.perExtra * (guestCount - hasGuests)) : rupees(printedPrice(guestCount))}</strong>
                <span className="text-body-sm text-on-surface-variant">
                  {printedPaid
                    ? ` for ${guestCount - hasGuests} more guest${guestCount - hasGuests === 1 ? '' : 's'}`
                    : guestCount > PRINTED.included
                      ? ` = Rs. ${PRINTED.price.toLocaleString('en-US')} + ${guestCount - PRINTED.included} × Rs. ${PRINTED.perExtra}`
                      : ' for up to 75 guests'}
                </span>
              </p>
            ) : (
              <p className="mt-2 text-body-sm text-error" role="alert">
                Choose a whole number from {fewest} to {PRINTED.max}.
              </p>
            )}
            {fieldErrors.guests && <p className="mt-1 text-body-sm text-error">{fieldErrors.guests}</p>}
          </fieldset>
        )}

        {!inv.printed && (
        <fieldset>
          <legend className={heading}>1. Package</legend>
          <div className="mt-2 grid gap-2 sm:grid-cols-3">
            {options.map((o) => (
              <label key={o.key} className={option(choice === o.key)}>
                <input type="radio" name="upgrade-plan" className="mt-1 accent-espresso" checked={choice === o.key} onChange={() => setChoice(o.key)} />
                <span>
                  <span className="block font-semibold text-espresso">{o.name}</span>
                  <span className="block text-body-sm text-gold-text">{o.price}</span>
                  <span className="mt-0.5 block text-body-sm text-on-surface-variant">{o.line}</span>
                </span>
              </label>
            ))}
          </div>
        </fieldset>
        )}

        {freeDesign && (
          <fieldset>
            <legend className={heading}>2. Design</legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              <label className={option(mode === 'new')}>
                <input type="radio" name="upgrade-design" className="mt-1 accent-espresso" checked={mode === 'new'} onChange={() => setMode('new')} />
                <span>
                  <span className="block font-semibold text-espresso">Choose a Premium design</span>
                  <span className="block text-body-sm text-on-surface-variant">Everything at once: the animated design, your photos, music and a reply-by date.</span>
                </span>
              </label>
              <label className={option(mode === 'keep')}>
                <input type="radio" name="upgrade-design" className="mt-1 accent-espresso" checked={mode === 'keep'} onChange={() => setMode('keep')} />
                <span>
                  <span className="block font-semibold text-espresso">Keep my current design</span>
                  <span className="block text-body-sm text-on-surface-variant">
                    Your card stays as it is, with {GUESTS[pkg?.key] || GUESTS.signature} guests, Excel import, groups and opened tracking. Photos, music and the animated opening need a Premium design — you can switch to one any time later, at no extra cost.
                  </span>
                </span>
              </label>
            </div>

            {newDesign && (
              <>
                {choice === 'signature' && <p className="mt-3 rounded-lg bg-surface-container-low px-3 py-2 text-body-sm text-on-surface-variant">Choose a design for now — we’ll replace it with your own custom design when it’s ready.</p>}
                {!templates ? (
                  <Loader label="Loading the designs" />
                ) : (
                  <div className="mt-3 grid max-h-[46vh] grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3" role="radiogroup" aria-label="Premium design">
                    {templates.map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        role="radio"
                        aria-checked={templateKey === t.key}
                        onClick={() => setTemplateKey(t.key)}
                        className={`overflow-hidden rounded-lg border-2 bg-white text-left transition-colors ${templateKey === t.key ? 'border-gold' : 'border-bone hover:border-gold/50'}`}
                      >
                        <TemplateThumbnail templateKey={t.key} invitation={{ ...inv, templateKey: t.key }} height={150} />
                        <span className="block px-3 py-2 text-body-sm font-semibold text-espresso">{t.name}</span>
                      </button>
                    ))}
                  </div>
                )}
                {fieldErrors.templateKey && <p className="mt-2 text-body-sm text-error">{fieldErrors.templateKey}</p>}
              </>
            )}
          </fieldset>
        )}

        {newDesign && (
          <label className="block">
            <span className={heading}>3. Reply-by date</span>
            <input
              type="date"
              name="rsvpDeadline"
              className="mt-2 block w-full max-w-xs rounded-lg border border-bone bg-white px-3 py-2.5 text-body-md outline-none focus:border-gold"
              value={deadline}
              min={today}
              max={inv.eventDate || undefined}
              onChange={(e) => setDeadline(e.target.value)}
            />
            <span className="mt-1 block text-body-sm text-on-surface-variant">Guests can reply until the end of this day.</span>
            {fieldErrors.rsvpDeadline && <span className="mt-1 block text-body-sm text-error">{fieldErrors.rsvpDeadline}</span>}
          </label>
        )}

        {pkg && (
          <p className="rounded-lg bg-surface-container-low px-4 py-3 text-body-md text-espresso">
            <strong>{pkg.name}</strong> · {pkg.price}
            {freeDesign && (newDesign ? (design ? ` · ${design.name}` : ' · choose a design') : ' · keeps its current design')}
            {newDesign && deadline && ` · reply by ${formatDate(deadline, 'en', { day: 'numeric', month: 'short' })}`}
            <span className="mt-1 block text-body-sm text-on-surface-variant">
              {printedPaid
                ? 'Your cards and QR code stay as they are. Once we’ve received your payment, you can add the extra guests.'
                : inv.printed
                ? 'Once we’ve received your payment, you can publish these cards and your QR reply page opens.'
                : inv.status === 'published'
                  ? 'Your invitation stays as it is until we’ve received your payment; then everything switches on at once. Guests keep the same links and replies.'
                  : 'Once we’ve received your payment, everything switches on and you can publish it. Your free card stays unused.'}
            </span>
          </p>
        )}
        <PaymentSteps pkg={pkg} invitationName={invitationTitle(inv)} printed={inv.printed} button={false} />
        <UpgradeContact text={inv.printed ? 'Questions about paying?' : 'Questions about upgrading?'} />
      </div>
    </Modal>
  )
}

