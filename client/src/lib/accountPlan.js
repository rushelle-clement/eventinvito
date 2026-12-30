// The account's package as shown to the couple (PlanBadge in the header and account menu)

import { Crown, Gem, Printer, ShieldCheck, Sparkles } from 'lucide-react'

export const PLANS = {
  free: { label: 'Free member', Icon: null, className: 'border border-bone bg-white text-on-surface-variant' },
  premium: { label: 'Premium member', Icon: Sparkles, className: 'bg-gold/15 text-gold-text' },
  plus: { label: 'Premium Plus member', Icon: Gem, className: 'bg-gold/25 text-espresso' },
  signature: { label: 'Signature member', Icon: Crown, className: 'bg-espresso text-gold' },
  printed: { label: 'Printed Cards member', Icon: Printer, className: 'bg-[#f1ebf8] text-[#5b3d86]' },
  admin: { label: 'Admin', Icon: ShieldCheck, className: 'bg-espresso text-white' },
}

// Which package to show: admins as Admin; a free account with Printed Cards credits as Printed Cards
export function planOf(user) {
  if (!user) return null
  if (user.role === 'admin') return 'admin'
  // Chose a package at sign-up that's waiting for payment: show that package (PlanBadge marks it pending)
  if (PLANS[user.requestedPlan]) return user.requestedPlan
  if ((user.plan || 'free') === 'free' && (user.printedMember || (user.printedCredits || 0) > 0)) return 'printed'
  return PLANS[user.plan] ? user.plan : 'free'
}

// Why a Printed Cards invitation's QR code is still locked, in words that fit the account.
// Printed Cards is its own package (Rs. 1,000 for 75 guests, Rs. 20 for each one more): Premium doesn't include a QR code at all, and
// Premium Plus / Signature include one on their online invitations, not on a separate printed one.
export function qrLockNote(user) {
  const plan = user?.plan || 'free'
  if (plan === 'plus' || plan === 'signature') {
    const name = plan === 'plus' ? 'Premium Plus' : 'Signature'
    return {
      short: `Printed Cards is a separate package. Your ${name} invitations already have a QR code`,
      long: `This is a Printed Cards invitation, a separate package (from Rs. 1,000). Your ${name} package already includes a QR code on your online invitations: open one, mark paper-card guests as “Physical card”, and use its QR code page.`,
    }
  }
  if (plan === 'premium') {
    return {
      short: 'Printed cards need the Printed Cards package',
      long: 'This is a Printed Cards invitation, a separate package (from Rs. 1,000). On Premium Plus, the QR code comes with the online invitation itself: upgrade your online invitation to Premium Plus to use one there. You can add or import your guests now.',
    }
  }
  return {
    short: 'Ready once the Printed Cards package is paid for',
    long: 'Your QR code is ready. You can download and print it once the Printed Cards package (from Rs. 1,000) is paid for. You can add or import your guests now.',
  }
}

// A Printed Cards account (chosen at sign-up, or given by the admin): paper cards only, with no free
// online card, so "Create Invitation" (online designs) isn't offered to it
export function isPrintedOnly(user) {
  if (!user || user.role === 'admin') return false
  if (user.requestedPlan === 'printed') return true
  if (user.requestedPlan) return false
  return planOf(user) === 'printed' && !(user.freeCredits > 0) && !(user.publishCredits > 0)
}
