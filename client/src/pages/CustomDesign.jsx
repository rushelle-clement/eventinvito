// Custom design: a Signature invitation designed for one couple. Requests come in on WhatsApp
// (the number is never shown, only "Contact us"); the admin makes the design, gives it to the
// couple's account (Admin → Custom designs) and switches Signature on after the final payment.
// Keep the terms here in step with the Terms of Use (Legal.jsx) and the terms document sent on WhatsApp.

import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Check, MessageCircle, Sparkles } from 'lucide-react'
import { useSiteConfig } from '../lib/siteConfig'
import { toWhatsAppNumber } from '../lib/share'

const INCLUDED = [
  'An invitation design made only for you: your theme, colours, typography and style',
  'Everything in Signature: up to 500 guests, personal guest links and replies',
  'Your own music, photos and the wedding day plan',
  'A QR code for printed cards, if you’re sending paper invitations too',
  'Two rounds of design changes',
  'First preview in about 3–5 working days',
]

const STEPS = [
  ['Send us your ideas', 'Contact us on WhatsApp with your theme, colours, style, photos and wording. We reply with a summary of your brief and a quote.'],
  ['Confirm and pay the advance', 'Reply “confirmed” to the brief and pay 50% of the price. We start designing once it’s paid.'],
  ['We design it', 'Your first preview is ready in about 3–5 working days.'],
  ['Preview it in your account', 'Your design appears in your EventInvito account with a “Sample” watermark. Fill in your details and see it exactly as guests will. Two rounds of changes are included.'],
  ['Pay the balance', 'When you’re happy, pay the remaining 50% and send us the receipt on WhatsApp.'],
  ['Publish', 'We remove the watermark. Add your guests and publish — each guest gets their own link.'],
]

const CUSTOM_TERMS = [
  ['Your brief is final once the advance is paid.', 'We design exactly the confirmed brief. A new theme or a different concept is a new design with a new quote.'],
  ['The price depends on the design.', 'We quote each request, and it includes the Signature package for one invitation. The price we confirm on WhatsApp before starting is the price you pay.'],
  ['50% advance before we start.', 'Work starts after the advance is paid. The advance payment is non-refundable.'],
  ['Your package can’t be changed after the advance is paid.', 'A custom design is made on the Signature package.'],
  ['Two rounds of changes are included.', 'Send all the changes for a round in one message. More rounds are charged extra, quoted first.'],
  ['Only the design is custom.', 'Features stay as in Signature; we don’t build new features or change how the invitation works.'],
  ['Your details aren’t a round.', 'You change your names, date, venue, wording, photos and music yourself, as often as you like.'],
  ['Timing starts with your material.', 'The 3–5 working days count from when we have the advance and all your photos, wording and ideas.'],
  ['Only send what you’re allowed to use.', 'No cartoon characters, brand logos or other people’s artwork.'],
  ['After your event,', 'we may add the design to our public gallery for other couples. Your names, photos and details are never included.'],
  ['You publish after the final payment.', 'Until then your invitation shows the watermark and can’t be published.'],
]

// The WhatsApp message the Contact buttons start with: the couple fills in the blanks
const REQUEST_MESSAGE = [
  'Hi EventInvito, I’d like a custom invitation design.',
  '',
  'Names: ',
  'Event: ',
  'Language: ',
  '',
  'Theme or style: ',
  'Colours: ',
  'Ideas or designs I like: (I’ll send pictures)',
  '',
  'When do you need to send the invitations? ',
  '',
  'My EventInvito account email: ',
].join('\n')

export default function CustomDesign() {
  const { contact } = useSiteConfig()
  const phone = toWhatsAppNumber(contact?.phone)
  const chat = phone ? `https://wa.me/${phone}?text=${encodeURIComponent(REQUEST_MESSAGE)}` : ''

  useEffect(() => {
    document.title = 'Custom design · EventInvito'
  }, [])

  const contactButton = (className = '') =>
    chat ? (
      <a href={chat} target="_blank" rel="noopener noreferrer" className={`btn-primary px-6 py-3 ${className}`}>
        <MessageCircle size={17} aria-hidden="true" /> Contact us on WhatsApp
        <span className="sr-only">(opens in a new tab)</span>
      </a>
    ) : null

  const card = 'rounded-xl border border-bone bg-white p-6 shadow-sheet md:p-8'

  return (
    <div className="mx-auto max-w-[1000px] px-margin-mobile py-12 md:px-margin md:py-16">
      <header className="text-center">
        <p className="inline-flex items-center gap-1.5 text-label-md text-gold-text uppercase">
          <Sparkles size={14} aria-hidden="true" /> Custom design · Signature
        </p>
        <h1 className="mt-2 font-serif text-display-mobile text-espresso md:text-[48px] md:leading-[56px]">An invitation designed only for you</h1>
        <p className="mx-auto mt-4 max-w-2xl text-body-lg text-on-surface-variant">
          Tell us your ideas and we’ll design an invitation no one else has. You preview it in your account, and publish it when you’re happy.
        </p>
        <p className="mt-3 text-body-md text-espresso">
          From <strong>Rs. 6,000</strong> · the price depends on the design, and we quote you first
        </p>
        <div className="mt-6 flex justify-center">{contactButton()}</div>
      </header>

      <div className="mt-12 grid gap-6 md:grid-cols-2">
        <section className={card} aria-labelledby="inc-h">
          <h2 id="inc-h" className="font-serif text-headline-sm text-espresso">
            What you get
          </h2>
          <ul className="mt-4 space-y-2.5">
            {INCLUDED.map((t) => (
              <li key={t} className="flex gap-2.5 text-body-md text-on-surface-variant">
                <Check size={18} className="mt-0.5 shrink-0 text-gold-text" aria-hidden="true" />
                {t}
              </li>
            ))}
          </ul>
        </section>

        <section className={card} aria-labelledby="steps-h">
          <h2 id="steps-h" className="font-serif text-headline-sm text-espresso">
            How it works
          </h2>
          <ol className="mt-4 space-y-4">
            {STEPS.map(([title, text], i) => (
              <li key={title} className="flex gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-espresso text-label-sm text-white" aria-hidden="true">
                  {i + 1}
                </span>
                <div>
                  <p className="font-semibold text-espresso">{title}</p>
                  <p className="text-body-sm text-on-surface-variant">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <section className={`mt-6 ${card}`} aria-labelledby="terms-h">
        <h2 id="terms-h" className="font-serif text-headline-sm text-espresso">
          Terms for custom designs
        </h2>
        <p className="mt-2 text-body-md text-on-surface-variant">Please read these before paying the advance — paying it means you agree to them.</p>
        <ol className="mt-4 grid gap-x-8 gap-y-3 md:grid-cols-2">
          {CUSTOM_TERMS.map(([lead, rest], i) => (
            <li key={lead} className="flex gap-2.5 text-body-sm text-on-surface-variant">
              <span className="shrink-0 font-semibold text-gold-text">{i + 1}.</span>
              <span>
                <strong className="text-espresso">{lead}</strong> {rest}
              </span>
            </li>
          ))}
        </ol>
        <p className="mt-5 text-body-sm text-on-surface-variant">
          See also our{' '}
          <Link to="/terms#custom-designs" className="font-semibold text-gold-text underline-offset-4 hover:underline">
            Terms of Use
          </Link>
          .
        </p>
      </section>

      <div className="mt-10 rounded-xl bg-blush-tint px-6 py-8 text-center">
        <p className="font-serif text-headline-sm text-espresso">Ready to start?</p>
        <p className="mt-2 text-body-md text-on-surface-variant">Send us your ideas and we’ll reply with your brief and a quote.</p>
        <div className="mt-5 flex justify-center">{contactButton()}</div>
      </div>
    </div>
  )
}
