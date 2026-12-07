// Small pieces for the optional wording lines (see ../wording.js)
import { inviteLineText, isArabic } from '../wording'

// The parents' line, shown above a partner's name (inside the names heading)
export function Parents({ text }) {
  const s = (text || '').trim()
  return s ? <span className="ei-parents">{s}</span> : null
}

// The opening blessing: one or more lines (e.g. the Bismillah in Arabic, then in English), each
// line set in its own direction
export function Blessing({ text }) {
  const lines = (text || '').split('\n').map((l) => l.trim()).filter(Boolean)
  return lines.map((line, i) => (
    <span key={i} className="ei-line" dir="auto" lang={isArabic(line) ? 'ar' : undefined}>
      {line}
    </span>
  ))
}

// The closing line addressed to the guest
export function InviteLine({ invitation, guestName, className = '' }) {
  const s = inviteLineText(invitation, guestName)
  return s ? <p className={`ei-invite-line ${className}`}>{s}</p> : null
}
