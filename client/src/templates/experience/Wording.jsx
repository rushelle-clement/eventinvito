// Small pieces for the optional wording lines (see ../wording.js)
import { inviteLineText, isArabic, parentsBeforeName } from '../wording'

// The parents' line, shown above a partner's name (inside the names heading)
export function Parents({ text, below = false }) {
  const s = (text || '').trim()
  return s ? <span className={`ei-parents ${below ? 'is-below' : ''}`}>{s}</span> : null
}

// A partner's name with their parents' line ("Daughter of Mr. & Mrs. …"): under the name, except in
// Sinhala and Tamil, where the line is written to come before the name ("…ගේ ආදරණීය දියණිය අමායා",
// "… தம்பதியரின் அன்பு மகள் பிரியங்கா")
export function NameWithParents({ parents, lang, children }) {
  if (parentsBeforeName(lang)) {
    return (
      <>
        <Parents text={parents} />
        {children}
      </>
    )
  }
  return (
    <>
      {children}
      <Parents text={parents} below />
    </>
  )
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
