// The free designs: a single, beautifully typeset invitation card.
// Guests reply on the card (no deadline: replies stay open until the event).
// No opening animation and no photos — those come with the Premium designs. Its default music
// (templates/music.js defaultTrackFor) is played by InvitationExperience.
// Each design is a variant (its template key) with its own colours, type and ornament
// (watercolour / line-art images in /public/free; borders and rules are drawn in code).
// Noor (a Nikah card) is drawn entirely in code: Islamic geometric stars in gold on ivory.

import { CalendarDays, Clock, MapPin, Shirt } from 'lucide-react'
import { ceremonyList, names, timeRange } from './shared'
import { formatDate } from '../strings'
import { Blessing, InviteLine, NameWithParents } from './Wording'
import { guestNamedInLine, hasParentsLines } from '../wording'
import './staticCard.css'

const ART = `${import.meta.env.BASE_URL}free/`
const img = (name) => `${ART}${name}.webp`

// What each design draws around its card
const VARIANTS = {
  'ivory-classic': { corners: 'ivory-corner', at: ['tl', 'tr', 'bl', 'br'] },
  'modern-monochrome': { sprig: 'mono-sprig' },
  'pastel-blossom': { top: 'blossom-garland' },
  'sinhala-swarna': { corners: 'sinhala-corner', at: ['tl', 'tr', 'bl', 'br'] },
  'simple-lotus': { top: 'lotus' },
  'midnight-rose': { corners: 'noir-rose-corner', at: ['tl', 'br'] },
  'rathu-liyawela': { corners: 'liyawel-corner', at: ['tl', 'tr', 'bl', 'br'], top: 'gold-lotus' },
  noor: { drawn: true },
}

// ---- Noor: the geometric ornament (drawn here, no pictures) ----

// An eight-pointed star (two squares, one turned 45°) centred on cx, cy
function star8(cx, cy, r) {
  const pts = []
  for (let i = 0; i < 16; i += 1) {
    const a = (Math.PI / 8) * i - Math.PI / 2
    const rr = i % 2 === 0 ? r : r * 0.76
    pts.push(`${(cx + Math.cos(a) * rr).toFixed(2)},${(cy + Math.sin(a) * rr).toFixed(2)}`)
  }
  return pts.join(' ')
}
const square = (cx, cy, r, turn) => {
  const pts = []
  for (let i = 0; i < 4; i += 1) {
    const a = turn + (Math.PI / 2) * i
    pts.push(`${(cx + Math.cos(a) * r).toFixed(2)},${(cy + Math.sin(a) * r).toFixed(2)}`)
  }
  return pts.join(' ')
}

// The medallion at the top: an interlaced star (two squares) in a ring of eight small stars,
// with a crescent above it
function NoorMedallion() {
  const ring = Array.from({ length: 8 }, (_, i) => {
    const a = (Math.PI / 4) * i - Math.PI / 2
    return [60 + Math.cos(a) * 44, 70 + Math.sin(a) * 44]
  })
  return (
    <svg className="noor-medallion" viewBox="0 0 120 130" aria-hidden="true">
      <path d="M60 2 a9 9 0 1 0 6.5 15.5 a7 7 0 1 1 -6.5 -15.5z" className="noor-fill" />
      <circle cx="60" cy="70" r="52" className="noor-line thin" />
      <circle cx="60" cy="70" r="36" className="noor-line thin" />
      <polygon points={square(60, 70, 30, 0)} className="noor-line" />
      <polygon points={square(60, 70, 30, Math.PI / 4)} className="noor-line" />
      <polygon points={star8(60, 70, 13)} className="noor-fill soft" />
      <circle cx="60" cy="70" r="4" className="noor-fill" />
      {ring.map(([x, y], i) => (
        <polygon key={i} points={star8(x, y, 5)} className="noor-fill" />
      ))}
    </svg>
  )
}

// A corner: a quarter of the same star pattern, with two fine lines running along the edges
function NoorCorner({ at }) {
  return (
    <svg className={`noor-corner ${at}`} viewBox="0 0 110 110" aria-hidden="true">
      <path d="M4 108 V4 H108" className="noor-line" />
      <path d="M12 108 V12 H108" className="noor-line thin" />
      <polygon points={square(34, 34, 18, 0)} className="noor-line" />
      <polygon points={square(34, 34, 18, Math.PI / 4)} className="noor-line" />
      <polygon points={star8(34, 34, 7)} className="noor-fill" />
      <polygon points={star8(74, 12, 3.6)} className="noor-fill" />
      <polygon points={star8(12, 74, 3.6)} className="noor-fill" />
    </svg>
  )
}

function Rule({ className = '' }) {
  return (
    <span className={`sc-rule ${className}`} aria-hidden="true">
      <span />
    </span>
  )
}

export default function StaticCard({ invitation, guestName, rsvp, t, lang, embedded = false }) {
  const variant = VARIANTS[invitation.templateKey] ? invitation.templateKey : 'ivory-classic'
  const art = VARIANTS[variant]
  const latin = lang === 'en'
  const local = latin ? '' : 'is-local'
  const { one, two } = names(invitation)
  const date = formatDate(invitation.eventDate, lang)
  const time = timeRange(invitation.eventTime, invitation.endTime, lang)
  const ceremonies = ceremonyList(invitation, lang)

  return (
    <main className={`sc-page sc-${variant} ${embedded ? 'is-embedded' : ''}`} lang={lang}>
      <article className="sc-card">
        <span className="sc-frame" aria-hidden="true" />
        {art.corners &&
          art.at.map((at) => <img key={at} className={`sc-corner ${at}`} src={img(art.corners)} alt="" aria-hidden="true" decoding="async" />)}
        {art.top && <img className="sc-top" src={img(art.top)} alt="" aria-hidden="true" decoding="async" />}
        {art.sprig && <img className="sc-sprig" src={img(art.sprig)} alt="" aria-hidden="true" decoding="async" />}
        {art.drawn && (
          <>
            {['tl', 'tr', 'bl', 'br'].map((at) => (
              <NoorCorner key={at} at={at} />
            ))}
            <NoorMedallion />
            <span className="noor-band top" aria-hidden="true" />
            <span className="noor-band bottom" aria-hidden="true" />
          </>
        )}

        <div className="sc-body">
          {invitation.blessing && <p className="sc-blessing"><Blessing text={invitation.blessing} /></p>}
          {!guestNamedInLine(invitation) && <p className={`sc-greeting ${local}`}>{guestName ? t.dear(guestName) : t.dearGuest}</p>}
          {/* the hosts' own line replaces "together with their families" */}{!hasParentsLines(invitation) && !invitation.hostLine && <p className={`sc-eyebrow ${local}`}>{t.together}</p>}
          {invitation.hostLine && <p className="sc-hostline">{invitation.hostLine}</p>}

          <h1 className="sc-names">
            <span className="sc-name">
              <NameWithParents parents={invitation.partnerOneParents} lang={invitation.language}>{one}</NameWithParents>
            </span>
            <span className="sc-amp">{t.and}</span>
            <span className="sc-name">
              <NameWithParents parents={invitation.partnerTwoParents} lang={invitation.language}>{two}</NameWithParents>
            </span>
          </h1>

          <Rule />
          <p className="sc-message">{invitation.message || t.defaultInvite}</p>
          <InviteLine invitation={invitation} guestName={guestName} />

          <div className="sc-details">
            <div className="sc-detail">
              <CalendarDays className="sc-icon" size={18} aria-hidden="true" />
              <p className={`sc-label ${local}`}>{t.when}</p>
              <p className="sc-value">{date || '—'}</p>
              {time && (
                <p className="sc-sub">
                  <Clock size={14} aria-hidden="true" /> {time}
                </p>
              )}
            </div>
            <div className="sc-detail">
              <MapPin className="sc-icon" size={18} aria-hidden="true" />
              <p className={`sc-label ${local}`}>{t.where}</p>
              <p className="sc-value">{invitation.venueName || '—'}</p>
              {invitation.address && <p className="sc-sub">{invitation.address}</p>}
              {invitation.mapUrl && (
                <a href={invitation.mapUrl} target="_blank" rel="noopener noreferrer" className="sc-link">
                  {t.viewMap}
                </a>
              )}
            </div>
          </div>

          {invitation.dressCode && (
            <p className="sc-dress">
              <Shirt size={14} aria-hidden="true" /> {t.dressCode}: {invitation.dressCode}
            </p>
          )}

          {ceremonies.length > 0 && (
            <section className="sc-programme" aria-labelledby="sc-cer-h">
              <h2 id="sc-cer-h" className={`sc-label ${local}`}>
                {t.programme}
              </h2>
              <ol>
                {ceremonies.map((c, i) => (
                  <li key={`${c.name}-${i}`}>
                    <p className="sc-cer-name">{c.name}</p>
                    {(c.dateText || c.timeText) && (
                      <p className="sc-sub">
                        {c.dateText}
                        {c.dateText && c.timeText && ' · '}
                        {c.timeText}
                      </p>
                    )}
                    {c.venue && <p className="sc-sub">{c.venue}</p>}
                    {c.mapUrl && (
                      <a href={c.mapUrl} target="_blank" rel="noopener noreferrer" className="sc-link ei-cer-map">
                        {t.viewMap}
                      </a>
                    )}
                    {c.note && <p className="sc-sub italic">{c.note}</p>}
                  </li>
                ))}
              </ol>
            </section>
          )}

          {rsvp && !embedded && (
            <section className="sc-rsvp" aria-labelledby="sc-rsvp-h">
              <h2 id="sc-rsvp-h" className={`sc-label ${local}`}>
                {t.rsvpPrompt}
              </h2>
              {/* Free cards have no reply-by date */}
              {invitation.rsvpDeadline && <p className="sc-sub">{t.rsvpBy(formatDate(invitation.rsvpDeadline, lang, { day: 'numeric', month: 'long', year: 'numeric' }))}</p>}
              {rsvp}
            </section>
          )}

          <Rule className="end" />
          <p className="sc-sign">
            {one} <span className="sc-amp">{t.and}</span> {two}
          </p>
        </div>
      </article>
      {guestName && !embedded && <p className="sc-note">{t.personalNote(guestName)}</p>}
    </main>
  )
}
