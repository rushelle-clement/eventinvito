// The packages, shown on the home page (#pricing): the four online packages and Printed Cards (for
// couples who only print their invitations), side by side.
//  · "How many guests?" points to the smallest package that fits, and prices printed cards for that many
//  · each card shows its guest count large, and its main features; the full list is in the table below
//  · on phones the cards swipe sideways, with dots underneath
// Prices and limits are set here and in lib/packages.js (the server's utils/packages.js has the limits).

import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Check, Minus, QrCode, Users } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import { useSiteConfig } from '../lib/siteConfig'
import { GUESTS, INVITATION_NOTE, PRINTED as PRINTED_PRICE, printedPrice, rupees } from '../lib/packages'

const PACKAGES = [
  {
    key: 'free',
    name: 'Simple Card',
    badge: 'Free',
    price: 'Free',
    priceNote: 'Your first invitation',
    tagline: 'Every account’s first invitation is free, with a free design.',
    features: ['Free invitation designs', 'Personal guest links, shared on WhatsApp', 'Online RSVP (attending / not attending)', 'Total guests, shared and opened counts'],
    missing: 'No photos, choice of music or reply-by date',
  },
  {
    key: 'premium',
    name: 'Premium',
    badge: 'Most popular',
    popular: true,
    price: 'Rs. 2,000',
    priceNote: 'One-time payment',
    tagline: 'Make your invitation more personal and interactive.',
    intro: 'Everything in Simple Card, plus:',
    features: ['All Premium invitation designs', 'Up to 3 photos', 'Music from our song collection', 'Reply-by date, and who opened their invitation', 'Guest groups, Excel import and download'],
  },
  {
    key: 'plus',
    name: 'Premium Plus',
    badge: 'Best value',
    price: 'Rs. 4,000',
    priceNote: 'One-time payment',
    tagline: 'Everything you need to manage your wedding guests.',
    intro: 'Everything in Premium, plus:',
    features: ['Up to 6 photos', 'Upload your own song', 'Countdown to your event', 'Day plan with a live timeline', 'QR code for printed cards too', 'Who visited, when, and how often'],
  },
  {
    key: 'signature',
    name: 'Signature',
    badge: 'Custom service',
    price: 'Rs. 6,000+',
    priceNote: 'One-time payment · starting price',
    tagline: 'A one-of-a-kind invitation designed just for you.',
    intro: 'Everything in Premium Plus, plus:',
    features: ['A custom design made for you', 'Your colours, fonts and layout', 'Custom animations', 'Two rounds of revisions', 'Ready in 3–5 working days'],
  },
]

// For couples who print every card: no online invitation, guests reply with a QR code
const PRINTED = {
  key: 'printed',
  name: 'Printed Cards',
  badge: 'Paper cards only',
  printed: true,
  price: 'Rs. 1,000',
  priceNote: `One-time payment · Rs. ${PRINTED_PRICE.perExtra} per extra guest`,
  tagline: 'Printing your invitations? One QR code on every card collects the replies.',
  intro: 'For invitations you print yourself:',
  features: ['One QR code for every card', 'Guests scan it, find their name and reply', `More guests? Rs. ${PRINTED_PRICE.perExtra} for each one above ${PRINTED_PRICE.included}`, 'Guest groups, Excel import and download'],
  missing: 'No online invitation or personal links',
}

const ALL = [...PACKAGES, PRINTED]

// The smallest online package for a guest list (null: more than Signature's)
const fitsOnline = (n) => ['free', 'premium', 'plus', 'signature'].find((k) => n <= GUESTS[k]) || null

// Every package button: create an account (signed out) or go to the dashboard (signed in);
// Signature's "Talk to us" opens the Custom design page. Upgrading happens there, per invitation.
function PackageButton({ pkg, highlight }) {
  const { user } = useAuth()
  const { signupOpen } = useSiteConfig()
  const cls = `w-full whitespace-nowrap ${pkg.popular || highlight ? 'btn-primary' : 'btn-secondary'}`
  const to = pkg.key === 'signature' ? '/custom-design' : user ? '/dashboard' : signupOpen ? '/signup' : '/signin'
  return (
    <Link to={to} className={cls}>
      {pkg.key === 'signature' ? 'Talk to us' : 'Get started'} <ArrowRight size={16} aria-hidden="true" />
    </Link>
  )
}

// "How many guests are you inviting?": the package that fits, and what printed cards would cost
function GuestHelper({ guests, setGuests }) {
  const n = Number(guests)
  const valid = Number.isInteger(n) && n > 0
  const online = valid ? fitsOnline(n) : null
  const name = (k) => ALL.find((p) => p.key === k)?.name
  const printedFor = Math.max(n, PRINTED_PRICE.included)
  return (
    <div className="mx-auto mt-10 max-w-3xl rounded-xl border border-bone bg-white px-5 py-4 shadow-sheet sm:flex sm:items-center sm:gap-5">
      <label className="flex shrink-0 items-center gap-3">
        <span className="grid h-10 w-10 place-items-center rounded-full bg-blush-tint text-gold-text" aria-hidden="true">
          <Users size={18} />
        </span>
        <span className="text-title-md text-espresso">How many guests?</span>
        <input
          type="number"
          inputMode="numeric"
          min={1}
          max={2000}
          value={guests}
          onChange={(e) => setGuests(e.target.value)}
          placeholder="e.g. 80"
          aria-label="How many guest invitations you need"
          className="w-24 rounded-lg border border-bone bg-ivory px-3 py-2 text-body-md text-espresso outline-none focus:border-gold"
        />
      </label>
      <p className="mt-3 text-body-sm text-on-surface-variant sm:mt-0" aria-live="polite">
        {!valid ? (
          'Type how many invitations you’ll send (a family counts as one), and we’ll show the package that fits.'
        ) : (
          <>
            {online ? (
              <>
                Online: <strong className="text-espresso">{name(online)}</strong> fits {n} invitation{n === 1 ? '' : 's'}.{' '}
              </>
            ) : (
              <>
                More than {GUESTS.signature} online invitations?{' '}
                <Link to="/custom-design" className="font-semibold text-gold-text underline underline-offset-2">
                  Talk to us
                </Link>
                .{' '}
              </>
            )}
            {n <= PRINTED_PRICE.max && (
              <>
                Printing paper cards instead?{' '}
                <strong className="text-espresso">
                  Printed Cards for {printedFor}: {rupees(printedPrice(printedFor))}
                </strong>
                .
              </>
            )}
          </>
        )}
      </p>
    </div>
  )
}

function PackageCard({ pkg, highlight }) {
  const guests = pkg.printed ? `${GUESTS.printed}+` : GUESTS[pkg.key]
  const border = highlight ? 'border-gold ring-2 ring-gold' : pkg.popular ? 'border-gold ring-1 ring-gold' : pkg.printed ? 'border-dashed border-gold/60' : 'border-bone'
  return (
    <article
      className={`relative flex w-[82vw] max-w-[340px] shrink-0 snap-center flex-col rounded-xl border p-6 shadow-sheet transition-shadow sm:w-auto sm:max-w-none ${
        pkg.printed ? 'bg-[#fbf8f2]' : 'bg-white'
      } ${border}`}
      aria-labelledby={`pkg-${pkg.key}`}
    >
      <span
        className={`absolute -top-3 left-6 inline-flex items-center gap-1 rounded-full px-3 py-1 text-label-sm uppercase ${
          highlight ? 'bg-espresso text-white' : pkg.popular ? 'bg-gold text-espresso' : 'border border-bone bg-white text-gold-text'
        }`}
      >
        {highlight ? (
          <>
            <Check size={12} aria-hidden="true" /> Fits your guests
          </>
        ) : (
          <>
            {pkg.printed && <QrCode size={12} aria-hidden="true" />} {pkg.badge}
          </>
        )}
      </span>
      <h3 id={`pkg-${pkg.key}`} className="font-serif text-headline-sm text-espresso">
        {pkg.name}
      </h3>
      {/* the same height in every card, so the prices line up */}
      <p className="mt-2 text-body-sm text-on-surface-variant xl:min-h-[60px]">{pkg.tagline}</p>
      <p className="mt-4 font-serif text-[34px] leading-none whitespace-nowrap text-espresso">{pkg.price}</p>
      <p className="mt-1.5 text-body-sm text-on-surface-variant xl:min-h-[40px]">{pkg.priceNote}</p>

      {/* the guest count: the main difference between the packages */}
      <div className="mt-4 rounded-lg bg-blush-tint px-4 py-3">
        <p className="font-serif text-[28px] leading-none text-espresso">{guests}</p>
        <p className="mt-1 text-body-sm text-gold-text">{pkg.printed ? `then Rs. ${PRINTED_PRICE.perExtra} each` : 'guest invitations'}</p>
      </div>

      <div className="mt-5 flex-1">
        {pkg.intro && <p className="mb-3 text-body-sm font-semibold text-gold-text">{pkg.intro}</p>}
        <ul className="space-y-2.5">
          {pkg.features.map((f) => (
            <li key={f} className="flex gap-2.5 text-body-sm text-espresso">
              <Check size={16} className="mt-0.5 shrink-0 text-gold-text" aria-hidden="true" />
              <span>{f}</span>
            </li>
          ))}
          {pkg.missing && (
            <li className="flex gap-2.5 text-body-sm text-on-surface-variant">
              <Minus size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              <span>{pkg.missing}</span>
            </li>
          )}
        </ul>
        <a href="#compare" className="mt-3 inline-block text-body-sm font-semibold text-gold-text underline underline-offset-4">
          See everything
        </a>
      </div>

      <div className="mt-6">
        <PackageButton pkg={pkg} highlight={highlight} />
      </div>
    </article>
  )
}

// The full comparison: one row per feature, one column per package (true: included, false: not)
const COMPARE = [
  ['Price', ['Free', 'Rs. 2,000', 'Rs. 4,000', 'Rs. 6,000+', 'Rs. 1,000']],
  ['Guest invitations', ['25', '50', '100', '200', `75, then Rs. ${PRINTED_PRICE.perExtra} each`]],
  ['Designs', ['Free designs', 'All Premium designs', 'All Premium designs', 'Made for you', 'No design: a QR code for your cards']],
  ['Online invitation with personal links', [true, true, true, true, false]],
  ['Photo gallery', [false, 'Up to 3', 'Up to 6', 'Up to 6', false]],
  ['Background music', ['Chosen for your design', 'From our collection', 'Collection or your own song', 'Collection or your own song', false]],
  ['Reply-by date', [false, true, true, true, true]],
  ['Who opened, and when', ['Total count', true, true, true, false]],
  ['Who visited, and how often', [false, false, true, true, false]],
  ['Guest groups with counts', [false, true, true, true, true]],
  ['Import guests from Excel or CSV', [false, true, true, true, true]],
  ['Download replies in Excel', [false, true, true, true, true]],
  ['Countdown to your event', [false, false, true, true, false]],
  ['Day plan with a live timeline', [false, false, true, true, false]],
  ['QR code for printed cards', [false, false, true, true, true]],
  ['Custom design, colours and animations', [false, false, false, true, false]],
]

function Cell({ value }) {
  if (value === true) return <Check size={18} className="mx-auto text-gold-text" aria-label="Included" />
  if (value === false) return <Minus size={16} className="mx-auto text-on-surface-variant/50" aria-label="Not included" />
  return <span>{value}</span>
}

function CompareTable() {
  return (
    <section id="compare" className="mt-12 scroll-mt-24" aria-labelledby="compare-h">
      <h3 id="compare-h" className="text-center font-serif text-headline-sm text-espresso">
        Compare packages
      </h3>
      <div className="mt-5 overflow-x-auto rounded-xl border border-bone bg-white shadow-sheet">
        <table className="w-full min-w-[760px] border-collapse text-body-sm">
          <thead>
            <tr className="border-b border-bone">
              <th scope="col" className="sticky left-0 bg-white px-4 py-3 text-left text-label-md text-on-surface-variant uppercase">
                Feature
              </th>
              {ALL.map((p) => (
                <th key={p.key} scope="col" className={`px-3 py-3 text-center font-serif text-title-md text-espresso ${p.printed ? 'border-l border-dashed border-gold/50 bg-[#fbf8f2]' : ''}`}>
                  {p.name}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {COMPARE.map(([label, values], r) => (
              <tr key={label} className={r % 2 ? 'bg-[#fbf9f5]' : ''}>
                <th scope="row" className={`sticky left-0 px-4 py-2.5 text-left font-normal text-espresso ${r % 2 ? 'bg-[#fbf9f5]' : 'bg-white'}`}>
                  {label}
                </th>
                {values.map((v, i) => (
                  <td key={ALL[i].key} className={`px-3 py-2.5 text-center text-espresso ${ALL[i].printed ? 'border-l border-dashed border-gold/50 bg-[#fbf8f2]/70' : ''}`}>
                    <Cell value={v} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}

// What every online package includes (Simple Card, Premium, Premium Plus and Signature)
const EVERY_PACKAGE = [
  'Weddings, engagements, homecomings, birthdays, corporate events (with your logo) and Christmas parties',
  'Invitations in English or Sinhala, with guest names in Sinhala',
  'Up to 8 ceremonies on one invitation',
  'Your own WhatsApp message, and Send to all with each guest’s personal link',
  'WhatsApp link preview with your names, date and picture',
  'Your first invitation is free; upgrade any invitation any time, even after it’s live (guests, links and replies stay)',
  'Guests can change their reply until your reply-by date (or until the event on Simple Card)',
  'Your invitation stays online until the day after your event',
  'Reset a guest’s link if it went to the wrong person',
]

function EveryPackage() {
  return (
    <section className="mt-6 rounded-xl border border-bone bg-ivory p-6" aria-labelledby="pkg-every">
      <h3 id="pkg-every" className="text-label-md text-espresso uppercase">
        Included in every online package
      </h3>
      <ul className="mt-4 grid gap-x-6 gap-y-2.5 sm:grid-cols-2">
        {EVERY_PACKAGE.map((f) => (
          <li key={f} className="flex gap-2.5 text-body-sm text-espresso">
            <Check size={16} className="mt-0.5 shrink-0 text-gold-text" aria-hidden="true" />
            <span>{f}</span>
          </li>
        ))}
      </ul>
    </section>
  )
}

export default function Packages() {
  const [guests, setGuests] = useState('')
  const [slide, setSlide] = useState(0)
  const rowRef = useRef(null)
  const n = Number(guests)
  const pick = Number.isInteger(n) && n > 0 ? fitsOnline(n) : null

  // Phones: which card is in view, for the dots
  const onScroll = (e) => {
    const el = e.currentTarget
    const card = el.firstElementChild?.getBoundingClientRect().width || 1
    setSlide(Math.min(ALL.length - 1, Math.round(el.scrollLeft / (card + 16))))
  }
  const goTo = (i) => {
    const el = rowRef.current
    const card = el?.children[i]
    if (card) el.scrollTo({ left: card.offsetLeft - el.offsetLeft - 16, behavior: 'smooth' })
  }
  // Phones: bring the package that fits into view once they stop typing
  useEffect(() => {
    const el = rowRef.current
    const i = ALL.findIndex((p) => p.key === pick)
    if (i < 0 || !el || el.scrollWidth <= el.clientWidth) return undefined
    const t = setTimeout(() => goTo(i), 500)
    return () => clearTimeout(t)
  }, [pick])

  return (
    <>
      <GuestHelper guests={guests} setGuests={setGuests} />

      {/* Online packages and paper cards: labelled, so Printed Cards doesn't read as a fifth step up */}
      <div className="mt-10 hidden xl:grid xl:grid-cols-5 xl:gap-5" aria-hidden="true">
        <p className="col-span-4 border-b border-bone pb-2 text-center text-label-md text-on-surface-variant uppercase">Online invitations</p>
        <p className="border-b border-dashed border-gold/60 pb-2 text-center text-label-md text-gold-text uppercase">Paper cards</p>
      </div>

      {/* Phones: one card at a time, swiped sideways. Tablets: a grid. Computers: all five in a row. */}
      <div
        ref={rowRef}
        onScroll={onScroll}
        className="-mx-4 mt-8 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pt-3 pb-4 [scrollbar-width:none] sm:mx-0 sm:grid sm:grid-cols-2 sm:gap-5 sm:overflow-visible sm:px-0 sm:pb-0 lg:grid-cols-3 xl:mt-6 xl:grid-cols-5"
      >
        {ALL.map((pkg) => (
          <PackageCard key={pkg.key} pkg={pkg} highlight={pick === pkg.key} />
        ))}
      </div>
      <div className="mt-2 flex justify-center gap-2 sm:hidden" role="tablist" aria-label="Packages">
        {ALL.map((p, i) => (
          <button
            key={p.key}
            type="button"
            role="tab"
            aria-selected={slide === i}
            aria-label={p.name}
            onClick={() => goTo(i)}
            className={`h-2 rounded-full transition-all ${slide === i ? 'w-6 bg-gold' : 'w-2 bg-bone'}`}
          />
        ))}
      </div>

      {/* What "invitations" means in the guest limits */}
      <p className="mt-4 text-center text-body-sm text-on-surface-variant">{INVITATION_NOTE}</p>
      <CompareTable />
      <EveryPackage />
    </>
  )
}
