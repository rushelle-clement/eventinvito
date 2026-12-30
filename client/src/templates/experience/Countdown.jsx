// A countdown to the event, shown just before the reply form (Premium Plus and Signature, when the
// couple switches it on). It counts to the event's date and start time in the event's time zone,
// says "Today's the day" on the day itself, and disappears once the day has passed. It takes its
// colours and fonts from the design around it.

import { useEffect, useState } from 'react'
import './countdown.css'

const WORDS = {
  en: { units: ['Days', 'Hours', 'Minutes', 'Seconds'], heading: { wedding: 'Counting down to our big day', birthday: 'Counting down to the party', corporate: 'Counting down to the event', christmas: 'Counting down to the party' }, fallback: 'Counting down to the day', today: 'Today’s the day!' },
  si: { units: ['දින', 'පැය', 'මිනිත්තු', 'තත්පර'], heading: {}, fallback: 'සුබ දිනයට තව', today: 'අද සුබ දිනයයි!' },
  ta: { units: ['நாட்கள்', 'மணி', 'நிமிடம்', 'விநாடி'], heading: {}, fallback: 'சுப நாளுக்கு இன்னும்', today: 'இன்று சுப நாள்!' },
}

// The moment a wall-clock date and time happen in a time zone (e.g. 2026-12-12 16:00 in Asia/Colombo)
function zonedTime(date, time, timeZone) {
  const [y, m, d] = date.split('-').map(Number)
  const [hh, mm] = (time || '00:00').split(':').map(Number)
  const guess = Date.UTC(y, m - 1, d, hh || 0, mm || 0)
  try {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-US', { timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' })
        .formatToParts(new Date(guess))
        .map((p) => [p.type, Number(p.value)]),
    )
    const asIfUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second)
    return guess - (asIfUtc - guess)
  } catch {
    return guess - 330 * 60000 // Sri Lanka time, if the browser doesn't know the zone
  }
}

// The end of the event's day, in its time zone (after that the countdown is gone)
const endOfDay = (date, timeZone) => zonedTime(date, '23:59', timeZone) + 60000

export default function Countdown({ invitation, lang = 'en' }) {
  const { eventTime, timeZone = 'Asia/Colombo', eventType } = invitation
  const eventDate = invitation.countdownDate || invitation.eventDate // countdownDate: design samples only
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [])
  if (!eventDate || !/^\d{4}-\d{2}-\d{2}$/.test(eventDate)) return null

  const w = WORDS[lang] || WORDS.en
  const target = zonedTime(eventDate, eventTime, timeZone)
  const left = target - now
  if (now >= endOfDay(eventDate, timeZone)) return null

  const heading = w.heading[eventType === 'engagement' || eventType === 'homecoming' ? 'wedding' : eventType] || w.fallback
  if (left <= 0) {
    return (
      <div className="ei-countdown is-today" lang={lang}>
        <p className="ei-countdown-today">{w.today}</p>
      </div>
    )
  }
  const s = Math.floor(left / 1000)
  const values = [Math.floor(s / 86400), Math.floor((s % 86400) / 3600), Math.floor((s % 3600) / 60), s % 60]
  return (
    <div className="ei-countdown" lang={lang} role="timer" aria-label={`${heading}: ${values[0]} ${w.units[0]}, ${values[1]} ${w.units[1]}`}>
      <p className="ei-countdown-heading">{heading}</p>
      <div className="ei-countdown-row" aria-hidden="true">
        {values.map((v, i) => (
          <div key={w.units[i]} className="ei-countdown-unit">
            <span className="ei-countdown-num">{i === 0 ? v : String(v).padStart(2, '0')}</span>
            <span className="ei-countdown-label">{w.units[i]}</span>
          </div>
        ))}
      </div>
    </div>
  )
}
