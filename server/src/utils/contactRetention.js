// Deletes guests' phone numbers and email addresses 60 days after their event (the last date of
// the invitation, including its ceremonies). Names, groups, notes and replies stay, so the couple
// can still look back at who came. Runs when the server starts and every few hours after.
const Invitation = require("../models/Invitation");
const Guest = require("../models/Guest");

const EVERY_MS = 6 * 3600000;

function today() {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

// Clears the contact details of every invitation whose day has come. Returns how many invitations.
async function clearOldContacts(on = today()) {
    // The main date is on or before the last date, so it narrows the search; the exact day uses
    // the last date (a ceremony can be after the main date)
    const due = await Invitation.find({ contactsClearedAt: null, eventDate: { $type: "string", $ne: "", $lte: on } }).select("eventDate ceremonies");
    let cleared = 0;
    for (const inv of due) {
        const when = inv.contactsClearOn();
        if (!when || when > on) continue;
        await Guest.updateMany({ invitation: inv._id }, { $set: { phone: "", email: "" } });
        await Invitation.updateOne({ _id: inv._id }, { $set: { contactsClearedAt: new Date() } });
        cleared += 1;
    }
    return cleared;
}

function startContactRetention() {
    const run = () =>
        clearOldContacts()
            .then((n) => n && console.log(`Deleted guests' phone numbers and emails for ${n} invitation(s) 60 days after their event`))
            .catch((err) => console.error("Contact clean-up failed:", err.message));
    setTimeout(run, 60000).unref();
    setInterval(run, EVERY_MS).unref();
}

module.exports = { clearOldContacts, startContactRetention };
