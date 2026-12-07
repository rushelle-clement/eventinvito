// Wedding Services: trusted wedding businesses couples can contact for the rest of their day.
// Open to everyone (linked from the top menu and the footer). To add a business, add an entry to
// SERVICES below and put its logo and photos in public/services/<id>/.
// A business links to its website (url) or, without one, to a WhatsApp chat (whatsapp, in
// international form without "+"). Their number opens in the chat; it isn't printed on the page.

import { useEffect } from 'react'
import { ExternalLink, MapPin, MessageCircle } from 'lucide-react'

const SERVICES = [
  {
    id: 'rush-flower-creations',
    name: 'Rush Flower Creations',
    kind: 'Floral decorations & event styling',
    place: 'Moratuwa, Sri Lanka',
    url: 'https://rushflowercreations.netlify.app/',
    logo: '/services/rush-flower-creations/logo.png',
    about:
      'Elegant floral decorations for weddings, churches, garden weddings, engagements, homecomings and celebrations — from the settee backdrop and aisle to the bridal bouquet.',
    offers: ['Wedding decorations', 'Church decorations', 'Garden weddings', 'Engagements & homecomings', 'Bridal bouquets'],
    photos: [
      { src: '/services/rush-flower-creations/wedding-settee.webp', alt: 'Floral settee backdrop at a wedding' },
      { src: '/services/rush-flower-creations/wedding-03.webp', alt: 'Church decorated with flowers' },
      { src: '/services/rush-flower-creations/garden-01.webp', alt: 'Garden wedding styling' },
      { src: '/services/rush-flower-creations/bouquet-02.webp', alt: 'Bridal bouquet' },
    ],
  },
  {
    id: 'drone',
    name: 'Drone Photography & Videography',
    kind: 'By Praveen Manukulasooriya',
    whatsapp: '94719954214',
    about:
      'Aerial photos and video of your wedding day — the venue, the arrival, the whole celebration from above — captured with a DJI drone. Also available for events and properties.',
    offers: ['Aerial views', 'Events', 'Properties', 'Special moments'],
    photos: [{ src: '/services/drone/flyer.webp', alt: 'Drone Photography & Videography flyer by Praveen Manukulasooriya' }],
  },
]

function ServiceCard({ s }) {
  const [main, ...rest] = s.photos
  const chat = s.whatsapp && `https://wa.me/${s.whatsapp}?text=${encodeURIComponent(`Hi, I found you on EventInvito. I'd like to ask about ${s.name.toLowerCase()} for my wedding.`)}`
  return (
    <article id={s.id} className="scroll-mt-24 overflow-hidden rounded-xl border border-bone bg-white shadow-sheet">
      <div className="grid md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        {/* Photos */}
        <div className="grid grid-cols-3 grid-rows-[auto_auto] gap-1.5 bg-surface-container-low p-1.5">
          <img src={main.src} alt={main.alt} loading="lazy" className={`col-span-3 w-full rounded-lg object-cover ${rest.length ? 'aspect-[4/3]' : 'aspect-square'}`} />
          {rest.map((p) => (
            <img key={p.src} src={p.src} alt={p.alt} loading="lazy" className="aspect-square w-full rounded-lg object-cover" />
          ))}
        </div>

        {/* About */}
        <div className="flex flex-col p-6 md:p-8">
          <div className="flex items-center gap-4">
            {s.logo && <img src={s.logo} alt="" className="h-20 w-20 shrink-0 object-contain" />}
            <div className="min-w-0">
              <h2 className="font-serif text-headline-sm text-espresso">{s.name}</h2>
              <p className="text-body-sm text-gold-text">{s.kind}</p>
              {s.place && (
                <p className="mt-1 flex items-center gap-1 text-body-sm text-on-surface-variant">
                  <MapPin size={14} aria-hidden="true" /> {s.place}
                </p>
              )}
            </div>
          </div>
          <p className="mt-5 text-body-md text-on-surface-variant">{s.about}</p>
          <ul className="mt-5 flex flex-wrap gap-2" aria-label={`What ${s.name} offers`}>
            {s.offers.map((o) => (
              <li key={o} className="rounded-full bg-blush-tint px-3 py-1 text-body-sm text-espresso">
                {o}
              </li>
            ))}
          </ul>
          <div className="mt-auto pt-7">
            {s.url ? (
              <a href={s.url} target="_blank" rel="noopener noreferrer" className="btn-primary inline-flex px-6 py-2.5 text-body-sm">
                Visit website <ExternalLink size={15} aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            ) : (
              chat && (
                <a href={chat} target="_blank" rel="noopener noreferrer" className="btn-primary inline-flex px-6 py-2.5 text-body-sm">
                  <MessageCircle size={15} aria-hidden="true" /> Contact on WhatsApp
                  <span className="sr-only">(opens in a new tab)</span>
                </a>
              )
            )}
          </div>
        </div>
      </div>
    </article>
  )
}

export default function WeddingServices() {
  useEffect(() => {
    document.title = 'Wedding Services · EventInvito'
  }, [])

  return (
    <div className="mx-auto max-w-[1100px] px-margin-mobile py-12 md:px-margin md:py-16">
      <header className="text-center">
        <p className="text-label-md text-gold-text uppercase">Wedding Services</p>
        <h1 className="mt-2 font-serif text-display-mobile text-espresso md:text-[48px] md:leading-[56px]">Everything else for your day</h1>
        <p className="mx-auto mt-4 max-w-2xl text-body-lg text-on-surface-variant">
          Wedding businesses we know and trust. See their work and get in touch with them directly.
        </p>
      </header>

      <div className="mt-10 space-y-8">
        {SERVICES.map((s) => (
          <ServiceCard key={s.id} s={s} />
        ))}
      </div>
    </div>
  )
}
