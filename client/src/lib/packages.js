// The packages a couple can choose when they sign up (the server's SIGNUP_PACKAGES).
// Free works straight away; the others wait for payment and the admin activates them.
// Prices and the full feature lists are on the home page (components/Packages.jsx).
// "Invitations": each guest on the list is one invitation, for a family or one person.

import { toWhatsAppNumber } from './share'

export const INVITATION_NOTE = 'One invitation is for a family or one person, e.g. “Mr & Mrs Perera and family”.'

export const SIGNUP_PACKAGES = [
  { key: 'free', name: 'Simple Card', price: 'Free', line: 'Your first invitation · a free design · up to 25 invitations' },
  { key: 'premium', name: 'Premium', price: 'Rs. 2,000', line: 'Online invitation · up to 50 invitations · photos · Excel' },
  { key: 'plus', name: 'Premium Plus', price: 'Rs. 4,000', line: 'Online invitation + QR code for paper cards · countdown · up to 100 invitations' },
  { key: 'signature', name: 'Signature', price: 'Rs. 6,000+', line: 'A custom design made for you · up to 200 invitations' },
  { key: 'printed', name: 'Printed Cards', price: 'Rs. 1,000', line: 'Paper cards only: one QR code for replies · 75 invitations included, Rs. 20 for each one more' },
]

// Guest invitations per package (the server's utils/packages.js LIMITS)
export const GUESTS = { free: 25, premium: 50, plus: 100, signature: 200, printed: 75 }

// Printed Cards: Rs. 1,000 includes 75 guest invitations; each one more is Rs. 20 (the server's PRINTED)
export const PRINTED = { included: 75, price: 1000, perExtra: 20, max: 1000 }
export const printedPrice = (guests) => PRINTED.price + PRINTED.perExtra * Math.max(0, (Number(guests) || PRINTED.included) - PRINTED.included)
export const rupees = (n) => `Rs. ${Number(n).toLocaleString('en-US')}`
// The Printed Cards package for a guest count, as a package (name, price, line) for the payment steps
export const printedPackage = (guests, extraOnly = 0) => {
  const base = packageOf('printed')
  const n = Math.max(PRINTED.included, Number(guests) || PRINTED.included)
  return extraOnly
    ? { ...base, name: `Printed Cards: ${n - extraOnly} more guests`, price: rupees(PRINTED.perExtra * (n - extraOnly)) }
    : { ...base, name: `Printed Cards for ${n} guests`, price: rupees(printedPrice(n)) }
}

export function packageOf(key) {
  return SIGNUP_PACKAGES.find((p) => p.key === key) || null
}

// One payment = one invitation at one package. An invitation can be upgraded to a higher online
// package (full price); Printed Cards is separate and isn't upgraded.
export const ONLINE_ORDER = ['free', 'premium', 'plus', 'signature']
export const PLAN_NAMES = { free: 'Simple Card', premium: 'Premium', plus: 'Premium Plus', signature: 'Signature', printed: 'Printed Cards' }
export const upgradesFor = (plan) => (ONLINE_ORDER.includes(plan) ? SIGNUP_PACKAGES.filter((p) => ONLINE_ORDER.indexOf(p.key) > ONLINE_ORDER.indexOf(plan) && p.key !== 'free') : [])

// The account's unpublished paid invitations, as words: "1 Premium Plus", "1 Premium and 1 Signature"
export function creditsText(credits) {
  const parts = ['signature', 'plus', 'premium'].filter((p) => credits?.[p] > 0).map((p) => `${credits[p]} ${PLAN_NAMES[p]}`)
  return parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0] || ''
}

// WhatsApp (or email) message to pay for upgrading one invitation
export function upgradeHref(contact, pkg, invitationName, user) {
  if (!pkg) return ''
  const text = `Hi EventInvito, I'd like to upgrade ${invitationName || 'my invitation'} to ${pkg.name} (${pkg.price}).${user?.email ? ` My account email: ${user.email}` : ''}`
  const phone = toWhatsAppNumber(contact?.phone)
  if (phone) return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
  if (contact?.email) return `mailto:${contact.email}?subject=${encodeURIComponent(`Upgrade to ${pkg.name}`)}&body=${encodeURIComponent(text)}`
  return ''
}

// WhatsApp message asking for EventInvito's bank details, to pay for a package
export function bankDetailsHref(contact, pkg, invitationName, user) {
  if (!pkg) return ''
  const text = `Hi EventInvito, please send me your bank details to pay for ${invitationName || 'my invitation'}: ${pkg.name} (${pkg.price}).${user?.email ? ` My account email: ${user.email}` : ''}`
  const phone = toWhatsAppNumber(contact?.phone)
  if (phone) return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
  if (contact?.email) return `mailto:${contact.email}?subject=${encodeURIComponent(`Bank details: ${pkg.name}`)}&body=${encodeURIComponent(text)}`
  return ''
}

// WhatsApp message that goes with the payment receipt (the couple attaches the photo)
export function receiptHref(contact, pkg, invitationName, user) {
  if (!pkg) return ''
  const text = `Hi EventInvito, here is my payment receipt for ${invitationName || 'my invitation'}: ${pkg.name} (${pkg.price}).${user?.email ? ` My account email: ${user.email}` : ''}`
  const phone = toWhatsAppNumber(contact?.phone)
  if (phone) return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
  if (contact?.email) return `mailto:${contact.email}?subject=${encodeURIComponent(`Payment receipt: ${pkg.name}`)}&body=${encodeURIComponent(text)}`
  return ''
}

// A WhatsApp (or email) message to EventInvito about paying for a package
export function paymentHref(contact, pkg, user) {
  if (!pkg) return ''
  const text = `Hi EventInvito, I'd like to pay for the ${pkg.name} package (${pkg.price}).${user?.email ? ` My account email: ${user.email}` : ''}`
  const phone = toWhatsAppNumber(contact?.phone)
  if (phone) return `https://wa.me/${phone}?text=${encodeURIComponent(text)}`
  if (contact?.email) return `mailto:${contact.email}?subject=${encodeURIComponent(`${pkg.name} package`)}&body=${encodeURIComponent(text)}`
  return ''
}
