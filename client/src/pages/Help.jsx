// Help: how EventInvito works, from choosing a design to replies, with packages, payment and
// common questions. Open to everyone (linked from the top menu and the footer).
// Keep the facts here in step with the packages (components/Packages.jsx, server utils/packages.js).

import { useEffect } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { CreditCard, HelpCircle, LayoutTemplate, MessageCircle, PenLine, QrCode, Send, Users } from 'lucide-react'
import { useSiteConfig } from '../lib/siteConfig'
import { toWhatsAppNumber } from '../lib/share'

const SECTIONS = [
  { id: 'start', label: 'How it works', Icon: LayoutTemplate },
  { id: 'details', label: 'Your invitation', Icon: PenLine },
  { id: 'guests', label: 'Adding guests', Icon: Users },
  { id: 'sending', label: 'Sending and replies', Icon: Send },
  { id: 'packages', label: 'Packages and payment', Icon: CreditCard },
  { id: 'printed', label: 'Printed cards with a QR code', Icon: QrCode },
  { id: 'faq', label: 'Common questions', Icon: HelpCircle },
]

const STEPS = [
  ['Create your account', 'Tap “Create Account” at the top and sign up with your email. It’s free, and every account’s first invitation is free.'],
  ['Choose a design', 'Open Explore Invitations, tap a design to see it play, then “Use this design”. Free designs work on the free Simple Card; Premium designs need a package.'],
  ['Fill in your details', 'Names, date, time, venue and the words on your invitation. The preview shows exactly what guests will see.'],
  ['Add your guests', 'One invitation per family or person, e.g. “Mr & Mrs Perera and family”. Add them one by one, or import an Excel file on Premium and above. You need at least one guest before you can publish.'],
  ['Pay, if you chose a package', 'A Premium design (or more than 25 guests) needs a package, paid before you can publish: ask to upgrade, WhatsApp us for our bank details, pay, and send us the receipt. We switch it on once we’ve checked it. The free Simple Card skips this step.'],
  ['Publish', 'When everything is filled in, you’ve added at least one guest (and paid, if needed), press Publish. Your guests’ personal links start working.'],
  ['Send and track', 'Send each guest their own link on WhatsApp, then watch replies come in on your guest list.'],
]

const FAQ = [
  ['Can I change details after publishing?', 'Yes — the date, time, venue, wording, photos and music can all be changed, and guests see the change straight away on the same link. Names can only get small spelling fixes once published, so a link can’t be reused for a different couple; if a name really needs to change, contact us.'],
  ['Can guests see each other or the replies?', 'No. Each guest sees only the invitation, with their own name on it. The guest list and the replies are only for you.'],
  ['What if a guest loses their link or it’s sent to the wrong person?', 'Open the guest on your list and reset their link. The old link stops working at once; send them the new one.'],
  ['A guest replied by phone. Can I add their answer?', 'Yes — open the guest on your list and enter their reply yourself. You can change it later.'],
  ['Can guests change their reply?', 'Yes, until the reply-by date. Their latest answer counts. (On the free Simple Card there’s no reply-by date: replies stay open until the event. Replies sent with the QR code on a printed card can only be changed by you.)'],
  ['Does a family count as one or many?', 'One. Each guest on your list is one invitation, for a family or one person, e.g. “Mr & Mrs Silva and family”. The package limits (25, 50, 100, 200, and 75 or more on Printed Cards) count invitations, not people.'],
  ['What happens after the event?', 'The invitation stays online until the day after your event (or your last ceremony), then guests see a short thank-you note instead. 60 days after the event, your guests’ phone numbers and email addresses are deleted for their privacy; names and replies stay.'],
  ['Are my guests’ phone numbers safe?', 'Only you can see your guest list. Phone numbers, email addresses and notes are stored encrypted, guests never see anyone else’s details, and they’re deleted automatically 60 days after your event.'],
  ['Can I use Sinhala?', 'Yes — choose Sinhala in the editor and the invitation’s standard wording switches to Sinhala. You can also type Arabic in any box (for Nikah invitations).'],
  ['Can I unpublish?', 'Yes. Unpublishing pauses all guest links until you publish again; nothing is lost.'],
  ['I forgot my password.', 'Use “Forgot password?” on the sign-in page, or contact us and we’ll help.'],
]

function SectionTitle({ id, children }) {
  const s = SECTIONS.find((x) => x.id === id)
  return (
    <h2 className="flex items-center gap-3 font-serif text-headline-sm text-espresso">
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-blush-tint text-gold-text">
        <s.Icon size={19} aria-hidden="true" />
      </span>
      {children}
    </h2>
  )
}

const P = ({ children }) => <p className="mt-3 text-body-md text-on-surface-variant">{children}</p>
const Li = ({ children }) => <li className="text-body-md text-on-surface-variant">{children}</li>

export default function Help() {
  const location = useLocation()
  const { contact } = useSiteConfig()
  const phone = toWhatsAppNumber(contact?.phone)
  const wa = (text) => (phone ? `https://wa.me/${phone}?text=${encodeURIComponent(text)}` : '')

  // Links like /help#packages
  useEffect(() => {
    if (!location.hash) return
    document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }, [location.hash])

  useEffect(() => {
    document.title = 'Help · EventInvito'
  }, [])

  const card = 'scroll-mt-24 rounded-xl border border-bone bg-white p-6 shadow-sheet md:p-8'

  return (
    <div className="mx-auto max-w-[1100px] px-margin-mobile py-12 md:px-margin md:py-16">
      <header className="text-center">
        <p className="text-label-md text-gold-text uppercase">Help</p>
        <h1 className="mt-2 font-serif text-display-mobile text-espresso md:text-[48px] md:leading-[56px]">How EventInvito works</h1>
        <p className="mx-auto mt-4 max-w-2xl text-body-lg text-on-surface-variant">
          Everything you need to create your invitation, send it to your guests and collect their replies.
        </p>
      </header>

      <div className="mt-10 grid gap-8 lg:grid-cols-[230px_minmax(0,1fr)]">
        {/* Contents */}
        <nav aria-label="Help topics" className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <ul className="flex flex-wrap gap-2 lg:flex-col lg:gap-1">
            {SECTIONS.map(({ id, label }) => (
              <li key={id}>
                <a href={`#${id}`} className="block rounded-full border border-bone bg-white px-3.5 py-1.5 text-body-sm text-espresso hover:border-gold hover:text-gold-text lg:rounded-lg lg:border-0 lg:bg-transparent lg:px-3">
                  {label}
                </a>
              </li>
            ))}
          </ul>
          {phone && (
            <a href={wa('Hi EventInvito, I need some help.')} target="_blank" rel="noopener noreferrer" className="btn-secondary mt-4 hidden w-full justify-center text-body-sm lg:inline-flex">
              <MessageCircle size={15} aria-hidden="true" /> Ask us on WhatsApp
            </a>
          )}
        </nav>

        <div className="min-w-0 space-y-6">
          <section id="start" className={card}>
            <SectionTitle id="start">How it works</SectionTitle>
            <ol className="mt-5 space-y-4">
              {STEPS.map(([title, text], i) => (
                <li key={title} className="flex gap-4">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-espresso text-label-md text-ivory">{i + 1}</span>
                  <div>
                    <p className="text-title-md text-espresso">{title}</p>
                    <p className="mt-0.5 text-body-md text-on-surface-variant">{text}</p>
                  </div>
                </li>
              ))}
            </ol>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/templates" className="btn-primary">
                Explore designs
              </Link>
              <Link to="/dashboard" className="btn-secondary">
                Go to my dashboard
              </Link>
            </div>
          </section>

          <section id="details" className={card}>
            <SectionTitle id="details">Your invitation</SectionTitle>
            <P>The editor has a few short sections. Open one, fill it in, and the preview updates as you type.</P>
            <ul className="mt-3 list-disc space-y-1.5 pl-5">
              <Li><strong className="text-espresso">Language and occasion</strong> — English or Sinhala; wedding, engagement or homecoming (birthdays and company events have their own designs).</Li>
              <Li><strong className="text-espresso">Details and venue</strong> — date, time, venue and an optional Google Maps link.</Li>
              <Li><strong className="text-espresso">Wording</strong> — a blessing, your parents’ lines, the message and a closing line. Ready-made wording is there to start from, including Sinhala and Nikah wording.</Li>
              <Li><strong className="text-espresso">Celebrations</strong> — add each ceremony (e.g. Church ceremony, Poruwa ceremony, Nikah, Walima) with its own time, place and map link.</Li>
              <Li><strong className="text-espresso">Photos and music</strong> — on Premium and above: a photo gallery and background music. You can also choose which photo shows with your link on WhatsApp.</Li>
              <Li><strong className="text-espresso">Reply-by date</strong> — the last day guests can reply (Premium and above).</Li>
            </ul>
            <P>Use <strong className="text-espresso">Preview</strong> any time to see the invitation exactly as a guest will, opening animation and all.</P>
          </section>

          <section id="guests" className={card}>
            <SectionTitle id="guests">Adding guests</SectionTitle>
            <P>
              Each guest on your list is <strong className="text-espresso">one invitation</strong> — for a family or one person, written the way you’d address the envelope, e.g. “Mr &amp; Mrs Perera and family”.
            </P>
            <ul className="mt-3 list-disc space-y-1.5 pl-5">
              <Li><strong className="text-espresso">One at a time</strong> — name, and a phone number so you can send it on WhatsApp.</Li>
              <Li><strong className="text-espresso">From Excel or CSV</strong> (Premium and above) — upload your list; you’ll see what will be added and fix anything flagged before it’s saved.</Li>
              <Li><strong className="text-espresso">Groups</strong> (Premium and above) — e.g. Bride’s side, Groom’s side, Office; filter your list and see counts and replies per group.</Li>
            </ul>
            <P>How many invitations you can add depends on the package: Simple Card 25, Premium 50, Premium Plus 100, Signature 200. Printed Cards include 75, and you choose how many more you need (Rs. 20 each).</P>
          </section>

          <section id="sending" className={card}>
            <SectionTitle id="sending">Sending and replies</SectionTitle>
            <ul className="mt-3 list-disc space-y-1.5 pl-5">
              <Li>Every guest gets their <strong className="text-espresso">own link</strong>, with their name on the invitation. Don’t forward one guest’s link to another.</Li>
              <Li>On your guest list, tap a guest’s WhatsApp button: WhatsApp opens with a message and their link filled in — check it and press Send. “Send to all” goes through your list one by one.</Li>
              <Li>You can also copy a link and send it any other way. Mark a guest as shared so you know who’s done.</Li>
              <Li>Guests reply Attending or Not attending on the invitation. Their replies appear on your guest list at once, with counts at the top.</Li>
              <Li>On Premium and above you also see who opened their invitation and who hasn’t replied yet — handy for a gentle reminder.</Li>
            </ul>
          </section>

          <section id="packages" className={card}>
            <SectionTitle id="packages">Packages and payment</SectionTitle>
            <P>
              Packages are <strong className="text-espresso">per invitation</strong>. Every account’s first invitation is free (Simple Card, with a free design and up to 25 invitations). Any invitation — a draft or one already sent — can be upgraded; your guests keep the same links.
            </P>
            <ul className="mt-4 divide-y divide-bone border-y border-bone">
              {[
                ['Simple Card', 'Free', '25 invitations · free designs, online replies'],
                ['Premium', 'Rs. 2,000', '50 invitations · all Premium designs, 3 photos, music, reply-by date, groups, Excel import and download'],
                ['Premium Plus', 'Rs. 4,000', '100 invitations · 6 photos, your own song, countdown, day plan, QR code for printed cards, visit details'],
                ['Signature', 'Rs. 6,000+', '200 invitations · a custom design made for you, ready in 3–5 working days'],
                ['Printed Cards', 'Rs. 1,000', '75 invitations (Rs. 20 for each one more) · paper cards only: one QR code for replies'],
              ].map(([n, p, h]) => (
                <li key={n} className="py-2.5 text-body-sm sm:grid sm:grid-cols-[130px_90px_minmax(0,1fr)] sm:gap-3">
                  <span className="font-semibold text-espresso">{n}</span>
                  <span className="ml-2 text-gold-text sm:ml-0 sm:text-on-surface-variant">{p}</span>
                  <span className="mt-0.5 block text-on-surface-variant sm:mt-0">{h}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-body-sm">
              <a href="/#pricing" className="font-semibold text-gold-text underline underline-offset-4">
                See everything in each package
              </a>
              {' · '}
              <Link to="/custom-design" className="font-semibold text-gold-text underline underline-offset-4">
                How custom designs work
              </Link>
            </p>

            <h3 className="mt-6 text-title-md text-espresso">How to upgrade and pay</h3>
            <ol className="mt-2 list-decimal space-y-1.5 pl-5">
              <Li>On your dashboard (or in the editor), tap <strong className="text-espresso">Upgrade</strong> (or <strong className="text-espresso">Choose a package</strong>) on the invitation, choose the package — and a new design if you like — then <strong className="text-espresso">Continue to payment</strong>.</Li>
              <Li>Contact us on WhatsApp — we’ll send you our bank details.</Li>
              <Li>Pay the amount to that account.</Li>
              <Li>WhatsApp us a photo of your payment receipt.</Li>
              <Li>We switch the upgrade on once we’ve checked it. Everything included switches on at once — you’ll see it on your dashboard.</Li>
            </ol>
            <p className="mt-3 rounded-lg bg-blush-tint px-4 py-3 text-body-sm text-espresso">
              <strong>Pay before you publish.</strong> An invitation with a Premium design can’t be published until its package is paid for and switched on. If it’s already live (e.g. a Simple Card you’re upgrading), it stays as it is until then — guests keep the same link.
            </p>
          </section>

          <section id="printed" className={card}>
            <SectionTitle id="printed">Printed cards with a QR code</SectionTitle>
            <P>Printing your invitations? Put one QR code on every card. Guests scan it, find their name and reply — the replies come to the same guest list.</P>
            <ul className="mt-3 list-disc space-y-1.5 pl-5">
              <Li><strong className="text-espresso">Printed Cards</strong> (Rs. 1,000) — paper cards only, with 75 invitations included. Need more? Choose how many when you pay: Rs. 20 for each one above 75, and you can add more later. One QR code per package.</Li>
              <Li><strong className="text-espresso">Paper and online together?</strong> That’s Premium Plus: some guests get a personal online link, others a printed card with the QR code — all on one list.</Li>
              <Li>Download the QR code from your invitation’s QR page and send it to your printer.</Li>
            </ul>
          </section>

          <section id="faq" className={card}>
            <SectionTitle id="faq">Common questions</SectionTitle>
            <div className="mt-4 divide-y divide-bone">
              {FAQ.map(([q, a]) => (
                <details key={q} className="group py-3">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-title-md text-espresso">
                    {q}
                    <span className="text-gold-text transition-transform group-open:rotate-45" aria-hidden="true">
                      +
                    </span>
                  </summary>
                  <p className="mt-2 text-body-md text-on-surface-variant">{a}</p>
                </details>
              ))}
            </div>
          </section>

          <section className="rounded-xl bg-espresso p-6 text-center text-ivory md:p-8">
            <h2 className="font-serif text-headline-sm">Still need help?</h2>
            <p className="mx-auto mt-2 max-w-md text-body-md text-ivory/80">Message us on WhatsApp — we’re happy to help you set up your invitation.</p>
            {phone ? (
              <a href={wa('Hi EventInvito, I need some help.')} target="_blank" rel="noopener noreferrer" className="btn-primary mt-5 inline-flex">
                <MessageCircle size={16} aria-hidden="true" /> Contact us
              </a>
            ) : (
              contact?.email && (
                <a href={`mailto:${contact.email}`} className="btn-primary mt-5 inline-flex">
                  {contact.email}
                </a>
              )
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
