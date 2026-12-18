// The event details (date, time, venue, dress code, programme) and the reply, laid out without
// boxes. Several designs use one of these in place of the When / Where boxes and the boxed reply,
// so the designs don't all look alike. Everything takes the design's own colours and fonts (the
// --ei-* variables), so each layout matches the design it's in.
//
//   timeline – a thin line down the side with a dot at each detail (modern, clean)
//   printed  – centred lines like a printed card, between small ornaments (classic)
//   bigdate  – the day of the month in very large numerals, the rest beside it (bold)
//   arch     – the details inside one arch shape, with a crest at its top (traditional, Nikah)
//   icons    – a fine line icon in a double ring beside each detail (stationery)
//
// <EventDetails variant invitation t lang /> and <OpenReply t lang invitation rsvp />.

import Reveal from './Reveal'
import { ceremonyList, timeRange } from './shared'
import { formatDate, formatTime } from '../strings'
import './detailLayouts.css'

function parseDate(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || '')
  return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : null
}

// ---------- small fine-line icons (icons layout) ----------
function Seal({ children }) {
  return (
    <svg className="dl-seal" viewBox="0 0 48 48" aria-hidden="true">
      <circle cx="24" cy="24" r="23" className="ring" />
      <circle cx="24" cy="24" r="20" className="disc" />
      <g className="ink">{children}</g>
    </svg>
  )
}
const ICONS = {
  date: (
    <Seal>
      <rect x="14.5" y="16" width="19" height="17" rx="1.5" />
      <path d="M14.5 21h19M19 13.5v5M29 13.5v5" />
      <path className="gold" d="M21.5 27.3c0-1 .8-1.6 1.6-1.6.5 0 .9.3.9.3s.4-.3.9-.3c.8 0 1.6.6 1.6 1.6 0 1.7-2.5 3-2.5 3s-2.5-1.3-2.5-3z" />
    </Seal>
  ),
  time: (
    <Seal>
      <circle cx="24" cy="24" r="9.5" />
      <path d="M24 18.5V24l3.6 2.4" />
      <path className="gold" d="M24 13.2v1.4M24 33.4v1.4M13.2 24h1.4M33.4 24h1.4" />
    </Seal>
  ),
  venue: (
    <Seal>
      <path d="M24 34.5s-7.5-7.3-7.5-12.6a7.5 7.5 0 0 1 15 0c0 5.3-7.5 12.6-7.5 12.6z" />
      <circle className="gold" cx="24" cy="21.8" r="2.6" />
    </Seal>
  ),
  dress: (
    <Seal>
      <path d="M20.5 13.5c1 1.6 2.1 2.3 3.5 2.3s2.5-.7 3.5-2.3" />
      <path d="M20.5 13.5 19 19l2.6 2.2L17 34.5h14l-4.6-13.3L29 19l-1.5-5.5" />
      <path className="gold" d="M21.6 21.2h4.8" />
    </Seal>
  ),
}

// The crest at the top of the arch: a star, or a lotus for the Sri Lankan designs
function Crest({ kind }) {
  if (kind === 'lotus') {
    return (
      <svg className="dl-crest" viewBox="0 0 40 24" aria-hidden="true">
        <path d="M20 3c3 4 3 10 0 15-3-5-3-11 0-15z" />
        <path d="M20 18c-4-1-8-4-10-9 5 0 8 3 10 9zM20 18c4-1 8-4 10-9-5 0-8 3-10 9z" />
        <path d="M20 18c-6 1-12 0-16-3 5-2 11-1 16 3zM20 18c6 1 12 0 16-3-5-2-11-1-16 3z" opacity=".7" />
      </svg>
    )
  }
  return (
    <svg className="dl-crest" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 2l2.2 7.8L22 12l-7.8 2.2L12 22l-2.2-7.8L2 12l7.8-2.2z" />
    </svg>
  )
}

const Label = ({ local, children }) => <p className={`dl-label ${local}`}>{children}</p>

const MapLink = ({ href, t }) =>
  href ? (
    <a href={href} target="_blank" rel="noopener noreferrer" className="dl-map">
      {t.viewMap}
    </a>
  ) : null

// "9:42 am" → { big: "9:42", small: "am" } (the time large, the am/pm small)
function splitTime(text) {
  const m = /^(.*?)\s*(am|pm|a\.m\.|p\.m\.)$/i.exec(text || '')
  return m ? { big: m[1], small: m[2] } : { big: text || '', small: '' }
}

// The celebrations (Poruwa ceremony, Nikah, reception, the corporate agenda…), in one of three styles:
//   schedule – the time large on the left, a short line, the name and place on the right
//   columns  – side by side, divided by thin lines (stacked on phones)
//   centred  – one under another, centred, with a small ornament between
function Celebrations({ ceremonies, t, lang, look }) {
  if (!ceremonies.length) return null
  const local = lang === 'en' ? '' : 'is-local'
  return (
    <Reveal className={`dl-cel dl-cel-${look}`}>
      <p className={`dl-label dl-cel-label ${local}`}>
        <span aria-hidden="true" />
        {t.programme}
        <span aria-hidden="true" />
      </p>
      <ol>
        {ceremonies.map((c, i) => {
          const tm = splitTime(c.timeText)
          const place = (
            <>
              {c.venue && <span className="dl-cel-sub">{c.venue}</span>}
              {c.note && <span className="dl-cel-sub dl-cel-note">{c.note}</span>}
              {c.mapUrl && <MapLink href={c.mapUrl} t={t} />}
            </>
          )
          if (look === 'schedule') {
            return (
              <li key={`${c.name}-${i}`}>
                <span className="dl-cel-time">
                  {tm.big || '—'}
                  {tm.small && <small>{tm.small}</small>}
                </span>
                <span className="dl-cel-dash" aria-hidden="true" />
                <span className="dl-cel-body">
                  {c.dateText && <span className="dl-cel-date">{c.dateText}</span>}
                  <span className="dl-cel-name">{c.name}</span>
                  {place}
                </span>
              </li>
            )
          }
          return (
            <li key={`${c.name}-${i}`}>
              {look === 'centred' && i > 0 && (
                <span className="dl-cel-orn" aria-hidden="true">
                  ✦
                </span>
              )}
              <span className="dl-cel-name">{c.name}</span>
              <span className="dl-cel-when">{[c.dateText, c.timeText].filter(Boolean).join(' · ')}</span>
              {place}
            </li>
          )
        })}
      </ol>
    </Reveal>
  )
}

export function EventDetails({ variant, invitation, t, lang, crest = 'star' }) {
  const latin = lang === 'en'
  const local = latin ? '' : 'is-local'
  const date = formatDate(invitation.eventDate, lang)
  const time = timeRange(invitation.eventTime, invitation.endTime, lang)
  const ceremonies = ceremonyList(invitation, lang)
  const venue = invitation.venueName || '—'

  if (variant === 'timeline') {
    const items = [
      { key: 'when', label: t.when, value: date || '—', sub: time },
      { key: 'where', label: t.where, value: venue, sub: invitation.address, map: invitation.mapUrl },
      ...(invitation.dressCode ? [{ key: 'dress', label: t.dressCode, value: invitation.dressCode }] : []),
    ]
    return (
      <div className="dl dl-timeline">
        <ol>
          {items.map((it, i) => (
            <Reveal as="li" key={it.key} delay={i * 110} className={i === 0 ? 'is-first' : ''}>
              <Label local={local}>{it.label}</Label>
              <p className="dl-value">{it.value}</p>
              {it.sub && <p className="dl-sub">{it.sub}</p>}
              <MapLink href={it.map} t={t} />
            </Reveal>
          ))}
        </ol>
        <Celebrations ceremonies={ceremonies} t={t} lang={lang} look="schedule" />
      </div>
    )
  }

  if (variant === 'printed') {
    return (
      <Reveal className="dl dl-printed">
        <p className="dl-orn" aria-hidden="true">❦</p>
        <p className="dl-date">{date || '—'}</p>
        {time && <p className="dl-small">{time}</p>}
        <span className="dl-rule" aria-hidden="true" />
        <p className="dl-venue">{venue}</p>
        {invitation.address && <p className="dl-sub">{invitation.address}</p>}
        <MapLink href={invitation.mapUrl} t={t} />
        {invitation.dressCode && (
          <p className="dl-small dl-gap">
            {t.dressCode}: {invitation.dressCode}
          </p>
        )}
        <Celebrations ceremonies={ceremonies} t={t} lang={lang} look="centred" />
      </Reveal>
    )
  }

  if (variant === 'bigdate') {
    const d = parseDate(invitation.eventDate)
    const month = d ? formatDate(invitation.eventDate, lang, { month: 'long', year: 'numeric' }) : ''
    const weekday = d ? formatDate(invitation.eventDate, lang, { weekday: 'long' }) : ''
    const start = formatTime(invitation.eventTime, lang)
    return (
      <div className="dl dl-bigdate">
        <Reveal className="dl-bd-date" variant="scale">
          <p className="dl-bd-day">{d ? d.getUTCDate() : '—'}</p>
          <p className={`dl-bd-month ${local}`}>{month}</p>
          <p className="dl-bd-weekday">{[weekday, time || start].filter(Boolean).join(' · ')}</p>
        </Reveal>
        <Reveal className="dl-bd-rest" delay={150}>
          <Label local={local}>{t.where}</Label>
          <p className="dl-value">{venue}</p>
          {invitation.address && <p className="dl-sub">{invitation.address}</p>}
          <MapLink href={invitation.mapUrl} t={t} />
          {invitation.dressCode && (
            <>
              <Label local={local}>{t.dressCode}</Label>
              <p className="dl-value small">{invitation.dressCode}</p>
            </>
          )}
        </Reveal>
        <div className="dl-bd-programme">
          <Celebrations ceremonies={ceremonies} t={t} lang={lang} look="columns" />
        </div>
      </div>
    )
  }

  if (variant === 'arch') {
    return (
      <Reveal className="dl dl-arch">
        <div className="dl-arch-frame">
          <Crest kind={crest} />
          <Label local={local}>{t.when}</Label>
          <p className="dl-value">{date || '—'}</p>
          {time && <p className="dl-sub">{time}</p>}
          <span className="dl-rule" aria-hidden="true" />
          <Label local={local}>{t.where}</Label>
          <p className="dl-value">{venue}</p>
          {invitation.address && <p className="dl-sub">{invitation.address}</p>}
          <MapLink href={invitation.mapUrl} t={t} />
          {invitation.dressCode && (
            <>
              <span className="dl-rule" aria-hidden="true" />
              <Label local={local}>{t.dressCode}</Label>
              <p className="dl-value small">{invitation.dressCode}</p>
            </>
          )}
        </div>
        <Celebrations ceremonies={ceremonies} t={t} lang={lang} look="centred" />
      </Reveal>
    )
  }

  // icons
  const rows = [
    { key: 'date', label: t.when, value: date || '—', sub: time },
    { key: 'venue', label: t.where, value: venue, sub: invitation.address, map: invitation.mapUrl },
    ...(invitation.dressCode ? [{ key: 'dress', label: t.dressCode, value: invitation.dressCode }] : []),
  ]
  return (
    <div className="dl dl-icons-wrap">
    <ul className="dl-icons">
      {rows.map((r, i) => (
        <Reveal as="li" key={r.key} delay={i * 110}>
          {ICONS[r.key]}
          <div>
            <Label local={local}>{r.label}</Label>
            <p className="dl-value">{r.value}</p>
            {r.sub && <p className="dl-sub">{r.sub}</p>}
            <MapLink href={r.map} t={t} />
          </div>
        </Reveal>
      ))}
    </ul>
    <Celebrations ceremonies={ceremonies} t={t} lang={lang} look="schedule" />
    </div>
  )
}

// The reply without a box: a small flourish, "Kindly reply", the question, the reply-by date, the form
export function OpenReply({ invitation, t, lang, rsvp, id = 'dl-rsvp-h' }) {
  const local = lang === 'en' ? '' : 'is-local'
  return (
    <Reveal className="dl-reply">
      <span className="dl-reply-orn" aria-hidden="true">
        <span />✦<span />
      </span>
      <p className={`dl-label ${local}`}>{t.kindlyReply}</p>
      <h2 id={id} className="dl-reply-title">
        {t.rsvpPrompt}
      </h2>
      {invitation.rsvpDeadline && <p className="dl-sub">{t.rsvpBy(formatDate(invitation.rsvpDeadline, lang, { day: 'numeric', month: 'long', year: 'numeric' }))}</p>}
      <div className="dl-reply-form">{rsvp}</div>
    </Reveal>
  )
}
