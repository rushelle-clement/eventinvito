// The packages (shown on the home page) and what each allows, per invitation.
//
// Packages belong to invitations, never to accounts. Every account has one free card: one
// invitation published free with a free design (Simple Card). Any invitation — draft or live — can
// be upgraded to Premium, Premium Plus or Signature: the couple asks, pays, and the admin activates
// it (`Invitation.plan`). Upgrading the free invitation gives the free card back. Printed Cards is a
// separate package, paid per printed-cards invitation (one QR code each).
// See invitationController.publishInvitation and requestUpgrade, adminController.activateUpgrade.

const PLANS = ["free", "premium", "plus", "signature"];

// What each package includes (shown on the home page, components/Packages.jsx):
//  guests / photos   – how many per invitation
//  ownMusic          – upload their own background song
//  export            – download the guest list and replies as Excel
//  agenda            – the wedding day agenda ("day plan")
//  rsvpDeadline      – a reply-by date (Simple Card replies stay open until the event)
//  openDetails       – each guest's opened / not opened status and first-opened date
//                      (Simple Card shows only the total opened count)
//  visitDetails      – each guest's last visit and number of visits
//  import            – bulk import from Excel or CSV
//  groups            – guest groups and filtering by group
//  groupStats        – the per-group counts panel (guests, replies, opens)
//  bulkGroups        – tick many guests and set their group at once
//  qrRsvp            – one QR code for printed cards; physical-card guests reply through it
//  onlineCards       – online invitations with personal links (all but Printed Cards)
//  countdown         – an optional countdown to the event, just before the reply form
//
// "printed" (Printed Cards) isn't an account package: it's an invitation published with a
// printed-cards credit — QR replies only, every guest has a physical card.
const LIMITS = {
    free: { guests: 25, photos: 0, ownMusic: false, export: false, agenda: false, rsvpDeadline: false, openDetails: false, visitDetails: false, import: false, groups: false, groupStats: false, bulkGroups: false, qrRsvp: false, onlineCards: true, countdown: false },
    premium: { guests: 50, photos: 3, ownMusic: false, export: true, agenda: false, rsvpDeadline: true, openDetails: true, visitDetails: false, import: true, groups: true, groupStats: true, bulkGroups: true, qrRsvp: false, onlineCards: true, countdown: false },
    plus: { guests: 100, photos: 6, ownMusic: true, export: true, agenda: true, rsvpDeadline: true, openDetails: true, visitDetails: true, import: true, groups: true, groupStats: true, bulkGroups: true, qrRsvp: true, onlineCards: true, countdown: true },
    printed: { guests: 75, photos: 0, ownMusic: false, export: true, agenda: false, rsvpDeadline: true, openDetails: false, visitDetails: false, import: true, groups: true, groupStats: true, bulkGroups: true, qrRsvp: true, onlineCards: false, countdown: false },
    signature: { guests: 200, photos: 6, ownMusic: true, export: true, agenda: true, rsvpDeadline: true, openDetails: true, visitDetails: true, import: true, groups: true, groupStats: true, bulkGroups: true, qrRsvp: true, onlineCards: true, countdown: true },
};

// Invitations paid for before the limits changed keep these (utils/keepOldLimits.js)
const OLD_GUESTS = { premium: 150, plus: 300, signature: 500, printed: 150 };

// Printed Cards: Rs. 1,000 includes 75 guest invitations; the couple chooses how many they need, and
// each one above 75 is Rs. 20 more. The count they paid for is the invitation's guest limit
// (`Invitation.printedGuests`); a count they asked for and haven't paid yet is `requestedPrintedGuests`.
const PRINTED = { included: 75, price: 1000, perExtra: 20, max: 1000 };
const printedPrice = (guests) => PRINTED.price + PRINTED.perExtra * Math.max(0, (Number(guests) || PRINTED.included) - PRINTED.included);
// A guest count from a request: a whole number from 75 to 1000 (anything else: null)
function printedGuestsFrom(value) {
    const n = Number(value);
    return Number.isInteger(n) && n >= PRINTED.included && n <= PRINTED.max ? n : null;
}
// The guests a printed-cards invitation may have: what it's paid for; before payment, the count
// they asked for (so they can build the list while they pay), never fewer than 75
function printedGuestsOf(invitation) {
    const paid = invitation.plan === "printed" || invitation.paidKind?.() === "printed";
    const count = paid ? invitation.printedGuests : Math.max(invitation.printedGuests || 0, invitation.requestedPrintedGuests || 0);
    return Math.max(PRINTED.included, Number(count) || 0);
}

const NAMES = { free: "Simple Card", premium: "Premium", plus: "Premium Plus", signature: "Signature", printed: "Printed Cards" };

const PAID = ["premium", "plus", "signature"];
const rank = (plan) => PLANS.indexOf(plan);
const atLeast = (plan, min) => (rank(plan) >= rank(min) ? plan : min);
const higher = (a, b) => (rank(a) >= rank(b) ? a : b);

// The account's package. Accounts from before packages existed: Premium if they have
// Premium credits to use, otherwise free.
function accountPlan(user) {
    if (user?.role === "admin") return "signature";
    if (PLANS.includes(user?.plan)) return user.plan;
    return (user?.publishCredits || 0) > 0 ? "premium" : "free";
}

// The paid invitations an account can still publish, per package. Accounts from before packages
// were per invitation have `publishCredits`: those count at the account's package.
function creditsOf(user) {
    const c = { premium: 0, plus: 0, signature: 0 };
    for (const p of PAID) c[p] = Math.max(0, Number(user?.credits?.[p]) || 0);
    const legacy = Math.max(0, Number(user?.publishCredits) || 0);
    if (legacy) c[atLeast(user?.plan && PLANS.includes(user.plan) ? user.plan : "free", "premium")] += legacy;
    return c;
}

// The best package the account can still publish an invitation with (null: none left)
function bestCredit(user) {
    const c = creditsOf(user);
    return [...PAID].reverse().find((p) => c[p] > 0) || null;
}

// The package an invitation works under: the package bought for it (`plan`); otherwise Simple Card.
// Invitations from before packages were per invitation follow their account (published with a
// Premium credit). Admins' own invitations are Signature.
function invitationPlan(invitation, user) {
    if (invitation.printed) return "printed";
    if (PAID.includes(invitation.plan)) return invitation.plan;
    const kind = invitation.paidKind();
    if (kind === "free") return "free";
    if (kind === "premium") return atLeast(accountPlan(user), "premium");
    if (user?.role === "admin") return "signature";
    // Accounts from before packages were per invitation (a package or Premium credits set on the
    // account itself): their drafts follow it, as they did then. New accounts never have one.
    const best = bestCredit(user);
    if (PAID.includes(user?.plan) || best) {
        if (invitation.isFreeDesign() && (user?.freeCredits || 0) > 0) return "free";
        return best || atLeast(accountPlan(user), "premium");
    }
    return "free";
}

function limitsFor(invitation, user) {
    const plan = invitationPlan(invitation, user);
    const limits = { plan, planName: NAMES[plan], ...LIMITS[plan] };
    if (plan === "printed") limits.guests = printedGuestsOf(invitation);
    if (invitation.oldLimits && OLD_GUESTS[plan]) limits.guests = Math.max(limits.guests, OLD_GUESTS[plan]);
    return limits;
}

// The packages a couple can choose when they sign up. Free works straight away; the others wait
// for payment, then the admin activates them (adminController.activateAccount).
const SIGNUP_PACKAGES = ["free", "premium", "plus", "signature", "printed"];

// Has the account been given a paid package yet? (a package, a Premium credit or Printed Cards)
function isActivated(user) {
    if (PLANS.includes(user?.plan) && user.plan !== "free") return true;
    const c = creditsOf(user);
    return Boolean(c.premium || c.plus || c.signature || (user?.printedCredits || 0) > 0 || user?.printedMember);
}

module.exports = { PLANS, PAID, LIMITS, NAMES, OLD_GUESTS, PRINTED, printedPrice, printedGuestsFrom, printedGuestsOf, SIGNUP_PACKAGES, rank, higher, accountPlan, creditsOf, bestCredit, invitationPlan, limitsFor, isActivated };
