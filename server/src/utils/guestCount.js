// "Number of guests": how many people one guest's invitation is for (a family of 4, a couple, one
// person), and how many of them are coming when the guest accepts.
//
// - The couple sets it per guest (added by hand or from the Excel file). There is no upper limit,
//   but more than WARN_ABOVE is shown as a warning, to catch typing mistakes (40 instead of 4).
// - When accepting, the guest picks 1 … their number from a dropdown ("1 guest" with no dropdown
//   when it's 1). The server checks the number too, since a request can be sent by hand.
// - Declining saves 0.

const AppError = require("./AppError");

const WARN_ABOVE = 10;
// Not a business limit: just keeps a dropdown (and the numbers) sane if something odd is sent
const MAX_GUEST_COUNT = 500;

const blank = (v) => v === undefined || v === null || (typeof v === "string" && v.trim() === "");

// Reads a "Number of guests" value: a whole number of 1 or more. Blank → 1.
// Returns { value } or { error }.
function parseGuestCount(v) {
    if (blank(v)) return { value: 1, blank: true };
    let n = NaN;
    if (typeof v === "number") n = v;
    else if (typeof v === "string" && /^\s*\d+(\.0+)?\s*$/.test(v)) n = Number(v);
    if (!Number.isInteger(n) || n < 1) return { error: "Number of guests must be a whole number of 1 or more." };
    if (n > MAX_GUEST_COUNT) return { error: `Number of guests can't be more than ${MAX_GUEST_COUNT}.` };
    return { value: n };
}

const guestCountOf = (guest) => (Number.isInteger(guest?.guestCount) && guest.guestCount > 0 ? guest.guestCount : 1);

// The number coming with an "attending" reply: 1 … the guest's number. A guest invited alone
// doesn't choose (it's 1). Throws a 400 the reply forms show next to the dropdown.
function attendingCountFor(guest, sent) {
    const max = guestCountOf(guest);
    if (max === 1) return 1;
    const n = typeof sent === "string" && /^\d+$/.test(sent.trim()) ? Number(sent) : sent;
    if (!Number.isInteger(n) || n < 1 || n > max) {
        throw new AppError(400, "Please choose the number of guests attending.", { count: `Choose a number from 1 to ${max}.` }, "count_needed");
    }
    return n;
}

// The couple lowered a guest's number below what the guest already said is coming:
// the reply comes down with it, and the guest list notes the change.
function applyGuestCount(guest, newCount) {
    guest.guestCount = newCount;
    if (guest.rsvpStatus === "attending" && (guest.attendingCount || 0) > newCount) {
        guest.attendingReducedFrom = guest.attendingCount;
        guest.attendingCount = newCount;
    }
}

// People coming for an attending guest (replies from before this feature have no number: 1)
const peopleAttending = (guest) => (guest.rsvpStatus === "attending" ? guest.attendingCount || 1 : 0);

module.exports = { WARN_ABOVE, MAX_GUEST_COUNT, parseGuestCount, guestCountOf, attendingCountFor, applyGuestCount, peopleAttending };
