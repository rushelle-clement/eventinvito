// What publishing an invitation needs, and whether it can be published now. Packages belong to
// invitations: every account has one free card (one free invitation, a free design); any other
// invitation needs its own package (an upgrade, paid and activated); printed cards need theirs
// (Printed Cards, Rs. 1,000 per QR code with 75 guests, Rs. 20 for each one more). Shared by the editor, the dashboard and PublishStatus.
// The server makes the real decision when Publish is pressed (invitationController.publishInvitation).
//
// `blocked`: it can't be published as it is. `buy`: it needs its own package (the couple chooses one
// for it). `waiting`: its package is waiting for payment.

import { PLAN_NAMES } from './packages'

const PAID = ['premium', 'plus', 'signature']

export function publishCredit({ printed = false, paid = false, paidKind = null, freeDesign = false, plan = null, requestedPlan = null }, user) {
  if (user?.role === 'admin') return { note: null, blocked: false }
  const waitingFor = PLAN_NAMES[requestedPlan]
  const waiting = waitingFor && {
    note: `Its ${waitingFor} package is waiting for payment. You can publish it as soon as we’ve received it — see its card on your dashboard for how to pay.`,
    blocked: true,
    waiting: true,
    short: `Waiting for its ${waitingFor} payment`,
  }

  if (printed) {
    if (paid) return { note: null, blocked: false }
    if (plan === 'printed') return { note: 'These printed cards are paid for. Publishing opens your QR reply page.', blocked: false }
    if (requestedPlan === 'printed') return waiting
    if ((user?.printedCredits || 0) > 0) return { note: 'Publishing these printed cards uses your Printed Cards package.', blocked: false }
    return {
      note: 'Printed Cards is Rs. 1,000 for one QR code and 75 guests (Rs. 20 for each one more). Pay for it, and you can publish these cards.',
      blocked: true,
      buy: true,
      short: 'Pay for these printed cards to publish',
    }
  }
  if (paid) {
    // Published as a free card, now on a Premium design while unpublished: needs a package
    if (paidKind === 'free' && !freeDesign && !PAID.includes(plan)) {
      return {
        note: 'This invitation is a Simple Card, so it can only use free designs. Choose a package for it to use a Premium design.',
        blocked: true,
        buy: true,
        short: 'Simple Card — choose a package to use this design',
      }
    }
    return { note: null, blocked: false }
  }
  if (PAID.includes(plan)) return { note: `This invitation is ${PLAN_NAMES[plan]}. You can publish it any time.`, blocked: false }
  if (waiting) return waiting
  // Accounts from before packages were per invitation can still use their Premium credits
  if (!freeDesign && (user?.publishCredits || 0) > 0) return { note: 'Publishing this uses one of your Premium invitations.', blocked: false }
  if (freeDesign) {
    if ((user?.freeCredits || 0) > 0) return { note: 'This is a free design: publishing it uses your free card. After that you can still edit it, unpublish it and publish it again.', blocked: false }
    return {
      note: 'Your free card has already been used. Choose a package for this invitation — Premium starts at Rs. 2,000.',
      blocked: true,
      buy: true,
      short: 'Free card used — choose a package to publish',
    }
  }
  return {
    note:
      (user?.freeCredits || 0) > 0
        ? 'This invitation uses a Premium design. Choose a package for it (Premium starts at Rs. 2,000) — or switch to a free design to publish it with your free card.'
        : 'This invitation uses a Premium design. Choose a package for it — Premium starts at Rs. 2,000.',
    blocked: true,
    buy: true,
    short: 'Premium design — choose a package to publish',
  }
}
