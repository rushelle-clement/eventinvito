// Bulk guest import (PRD section 6.10).
//
// The browser reads the spreadsheet and sends the rows as JSON. Everything is checked
// again here, because the browser can't be trusted (NFR-003):
//
//   POST /api/invitations/:id/guests/import
//   { rows: [{ row, name, email, phone, notes, guestCount?, cardType?, action? }], dryRun: true|false, cardType?: "online"|"physical" }
//
// Number of guests (guestCount): a whole number of 1 or more; a blank cell is 1. More than 10 is
// imported as it is with a warning, in case it's a typing mistake (40 instead of 4).
//
// Card type, per guest: online (a personal link) or physical (a printed card; they reply with the
// QR code). Each row's `cardType` is the file's Card type cell ("Online", "Physical", "Paper"…);
// an empty cell uses the request's `cardType` — the package's usual type, or what the couple chose
// for a file without that column. Packages without QR are all online; Printed Cards alone all
// physical. Physical-card guests get no phone number, and two of them can't have the same name,
// because they find themselves by name.
//
// dryRun: true  → nothing is saved; returns each row's problems, duplicates and the action
//                 that would be taken. Used for the preview/review screens.
// dryRun: false → applies the import and returns a summary.
//
// Actions per row:
//   add      – create a new guest (default for clean rows)
//   update   – fill in contact details/notes on the matching existing guest
//   skip     – leave this row out (default for duplicates)
//   exclude  – leave this row out (forced for rows with errors)
// Importing never sends invitations or messages.

const mongoose = require("mongoose");
const Guest = require("../models/Guest");
const AppError = require("../utils/AppError");
const { findOwned } = require("./invitationController");
const { readGuest, canonicalGroup, requireFeature, MAX_GUESTS_PER_INVITATION, guestLimitMessage } = require("./guestController");
const { limitsFor } = require("../utils/packages");
const { withInvitationLock } = require("../utils/invitationLock");
const { newGuestToken } = require("../utils/guestToken");
const qrNames = require("../utils/qrNames");
const { parseGuestCount, applyGuestCount, guestCountOf, WARN_ABOVE } = require("../utils/guestCount");

const MAX_ROWS = 1000;
const ACTIONS = ["add", "update", "skip", "exclude"];

const nameKey = (s) => (s || "").toLowerCase().replace(/\s+/g, " ").trim();
// Compare phones by their last 9 digits so 0771234567 and +94771234567 match
const phoneKey = (s) => (s || "").replace(/\D/g, "").slice(-9);

// What an "update" would change on a guest already on the list: only details the file has and
// the list doesn't (or has differently). Blank cells never clear anything.
const CHANGE_FIELDS = [
    ["displayName", "Name on invitation"],
    ["phone", "Phone"],
    ["email", "Email"],
    ["group", "Group"],
    ["notes", "Notes"],
    ["guestCount", "Number of guests"],
];
const same = (field, a, b) => (field === "phone" ? phoneKey(a) === phoneKey(b) : field === "group" ? nameKey(a) === nameKey(b) : (a || "").trim() === (b || "").trim());

function changesFor(guest, values, cardType) {
    const changes = [];
    for (const [field, label] of CHANGE_FIELDS) {
        const to = values[field];
        // A blank Number of guests cell isn't a change (it only means 1 for a new guest)
        if (field === "guestCount") {
            if (values.guestCountGiven && to !== guestCountOf(guest)) changes.push({ field, label, from: guestCountOf(guest), to });
            continue;
        }
        // The phone number stays as it is once the guest has replied
        if (field === "phone" && guest.rsvpStatus && guest.rsvpStatus !== "pending") continue;
        if (to && !same(field, guest[field], to)) changes.push({ field, label, from: guest[field] || "", to });
    }
    if ((guest.cardType || "online") !== cardType) changes.push({ field: "cardType", label: "Card", from: guest.cardType || "online", to: cardType });
    return changes;
}

// Two names on the same phone number or email: the same person, or someone sharing it (families
// often share one phone)? Same person when the first names match, one is an initial of the other
// ("A. Perera" / "Amal Perera"), or one is just the first name ("Amal" / "Amal Perera"). Titles
// (Mr, Mrs, Dr…) are ignored.
const TITLES = new Set(["mr", "mrs", "ms", "miss", "dr", "rev", "prof", "sir", "madam", "hon"]);
function firstName(name) {
    const words = nameKey(name).replace(/[.,]/g, " ").split(/\s+/).filter(Boolean);
    return words.find((w) => !TITLES.has(w)) || "";
}
function samePerson(a, b) {
    if (nameKey(a) === nameKey(b)) return true;
    const fa = firstName(a);
    const fb = firstName(b);
    if (!fa || !fb) return true;
    if (fa === fb) return true;
    // an initial: "a" and "amal"
    return (fa.length === 1 && fb.startsWith(fa)) || (fb.length === 1 && fa.startsWith(fb));
}

// Guests (or rows) sharing one phone number or email, in order
function addTo(map, key, item) {
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(item);
}
// Of those, the one that is this person: the same name, then a likely match (e.g. an initial), else the first
function pick(list, name) {
    if (!list?.length) return null;
    return list.find((x) => nameKey(x.name) === nameKey(name)) || list.find((x) => samePerson(x.name, name)) || list[0];
}
const rowOf = (x) => ({ row: x.row, rowName: x.name });

// The Card type column: "Online" / "Physical" in the couple's words. "" = left empty, null = not understood.
const ONLINE_WORDS = ["online", "online card", "link", "whatsapp", "e-card", "ecard", "digital", "ඔන්ලයින්", "ஆன்லைன்"];
const PHYSICAL_WORDS = ["physical", "physical card", "paper", "paper card", "printed", "printed card", "print", "card", "qr", "කාඩ්පත", "අච්චු", "அட்டை"];
function readCardType(value) {
    const v = String(value ?? "").toLowerCase().replace(/\s+/g, " ").trim();
    if (!v) return "";
    if (ONLINE_WORDS.includes(v)) return "online";
    if (PHYSICAL_WORDS.includes(v)) return "physical";
    return null;
}
const CARD_NAME = { online: "an online card", physical: "a physical card" };

// cards: which card types the package allows ("both", "online" or "physical");
// defaultCard: what an empty Card type cell (or a file without the column) means
function analyse(rows, existing, { cards = "both", defaultCard = "online" } = {}) {
    // Physical-card guests already on the list, by the name they'd type on the QR page
    const physicalByName = new Map();
    // keyed by the name on their card (Name on invitation, or the guest name when there isn't one)
    for (const g of existing) if (g.cardType === "physical") physicalByName.set(qrNames.nameKey((g.displayName || "").trim() || g.name), g);
    const physicalSeen = new Map();
    // Groups already used on the list, then new ones from this file, so "office" and "Office" become one
    const groupNames = [...new Set(existing.map((g) => g.group).filter(Boolean))];
    const byPhone = new Map();
    const byEmail = new Map();
    const byName = new Map();
    const byDisplay = new Map(); // the Name on Invitation
    for (const g of existing) {
        if (g.phone) addTo(byPhone, phoneKey(g.phone), g);
        if (g.email) addTo(byEmail, g.email, g);
        if (!byName.has(nameKey(g.name))) byName.set(nameKey(g.name), g);
        if (g.displayName && !byDisplay.has(nameKey(g.displayName))) byDisplay.set(nameKey(g.displayName), g);
    }

    const seen = { phone: new Map(), email: new Map(), name: new Map(), display: new Map() };
    // Guests on the list already matched by an earlier row of this file: a second row for the same
    // guest is a repeat within the file (e.g. Kamala three times), not another "already on your list"
    const claimed = new Map();
    const byId = new Map(existing.map((g) => [g._id.toString(), g]));

    return rows.map((input, index) => {
        const rowNumber = Number.isInteger(input?.row) ? input.row : index + 2;

        // This row's card type: the Card type cell, or the file's default when it's empty
        const typed = readCardType(input?.cardType);
        const cardWarning =
            cards === "online" && typed === "physical"
                ? "Physical cards with a QR code are part of Premium Plus. This guest will get an online card."
                : cards === "both" && typed === null
                  ? `Card type “${String(input.cardType).slice(0, 30)}” isn’t Online or Physical — this guest will get ${CARD_NAME[defaultCard]}.`
                  : "";
        const cardType = cards === "physical" ? "physical" : cards === "online" ? "online" : typed || defaultCard;
        const physical = cardType === "physical";

        const raw = {
            name: typeof input?.name === "string" ? input.name.replace(/\s+/g, " ") : input?.name,
            displayName: typeof input?.displayName === "string" ? input.displayName.replace(/\s+/g, " ") : input?.displayName ?? "",
            email: input?.email ?? "",
            phone: physical || input?.phone == null ? "" : String(input.phone),
            notes: input?.notes ?? "",
            group: typeof input?.group === "string" ? input.group : input?.group == null ? "" : String(input.group),
        };
        const { values, errors: fieldErrors } = readGuest(raw);
        const count = parseGuestCount(input?.guestCount);

        // A missing/invalid name blocks the row. A bad email or phone is dropped with a warning.
        const errors = {};
        const warnings = {};
        if (fieldErrors.name) errors.name = fieldErrors.name;
        if (fieldErrors.notes) errors.notes = fieldErrors.notes;
        if (fieldErrors.group) warnings.group = "Group is too long (40 characters at most) — the guest will be imported without it.";
        if (fieldErrors.displayName) errors.displayName = fieldErrors.displayName;
        // A printed card's guest finds themselves on the QR page by the name written on their card
        else if (physical && !values.displayName) errors.displayName = "Add the name written on their card. Guests type it on the QR page to find themselves.";
        if (fieldErrors.email) warnings.email = `Email: ${fieldErrors.email} The guest will be imported without it.`;
        if (fieldErrors.phone) warnings.phone = `Phone: ${fieldErrors.phone} The guest will be imported without it.`;
        if (cardWarning) warnings.cardType = cardWarning;
        if (count.error) errors.guestCount = count.error;
        else if (count.value > WARN_ABOVE) warnings.guestCount = `Number of guests is ${count.value}. Please check it isn't a typing mistake — it will be imported as ${count.value} if you keep it.`;

        const clean = {
            name: values.name || (typeof raw.name === "string" ? raw.name.trim() : ""),
            displayName: values.displayName || "",
            email: fieldErrors.email ? "" : values.email || "",
            phone: fieldErrors.phone ? "" : values.phone || "",
            notes: values.notes || "",
            group: fieldErrors.group ? "" : canonicalGroup(values.group || "", groupNames),
            guestCount: count.error ? 1 : count.value,
            guestCountGiven: !count.error && !count.blank, // the cell had a number (an update only changes it then)
            cardType,
        };

        if (clean.group && !groupNames.includes(clean.group)) groupNames.push(clean.group);

        // Duplicates: against the existing list first, then earlier rows in this file
        let duplicate = null;
        if (!errors.name) {
            const pk = phoneKey(clean.phone);
            // A phone or email can be shared (a family): match the guest with this row's name first
            const phoneGuest = pk && pick(byPhone.get(pk), clean.name);
            const emailGuest = clean.email && pick(byEmail.get(clean.email), clean.name);
            const match =
                (phoneGuest && { guest: phoneGuest, on: "phone" }) ||
                (emailGuest && { guest: emailGuest, on: "email" }) ||
                (byName.get(nameKey(clean.name)) && { guest: byName.get(nameKey(clean.name)), on: "name" }) ||
                (clean.displayName && byDisplay.get(nameKey(clean.displayName)) && { guest: byDisplay.get(nameKey(clean.displayName)), on: "displayName" });
            if (match) {
                duplicate = {
                    type: "existing",
                    on: match.on,
                    guestId: match.guest._id.toString(),
                    guestName: match.guest.name,
                    guestPhone: match.guest.phone,
                    guestEmail: match.guest.email,
                    // the same phone or email but someone else's name: probably a different person sharing it
                    differentName: match.on !== "name" && !samePerson(match.guest.name, clean.name),
                };
            } else {
                const inFile =
                    (pk && seen.phone.has(pk) && { ...rowOf(pick(seen.phone.get(pk), clean.name)), on: "phone" }) ||
                    (clean.email && seen.email.has(clean.email) && { ...rowOf(pick(seen.email.get(clean.email), clean.name)), on: "email" }) ||
                    (seen.name.get(nameKey(clean.name)) && { row: seen.name.get(nameKey(clean.name)), on: "name" }) ||
                    (clean.displayName && seen.display.get(nameKey(clean.displayName)) && { row: seen.display.get(nameKey(clean.displayName)).row, rowName: seen.display.get(nameKey(clean.displayName)).name, on: "displayName" });
                if (inFile) duplicate = { type: "file", on: inFile.on, row: inFile.row, ...(inFile.rowName && { guestName: inFile.rowName }), differentName: inFile.on !== "name" && !samePerson(inFile.rowName, clean.name) };
            }
            if (pk) addTo(seen.phone, pk, { row: rowNumber, name: clean.name });
            if (clean.email) addTo(seen.email, clean.email, { row: rowNumber, name: clean.name });
            if (!seen.name.has(nameKey(clean.name))) seen.name.set(nameKey(clean.name), rowNumber);
            if (clean.displayName && !seen.display.has(nameKey(clean.displayName))) seen.display.set(nameKey(clean.displayName), { row: rowNumber, name: clean.name });
        }

        // Physical cards: the same name on the card as another physical-card guest can't be added
        // (guests find themselves on the QR page by it)
        if (physical && !errors.name && !errors.displayName) {
            const key = qrNames.nameKey(clean.displayName || clean.name);
            const clash = physicalByName.get(key);
            if (clash) {
                duplicate = { type: "existing", on: "displayName", physical: true, guestId: clash._id.toString(), guestName: clash.name, guestPhone: "", guestEmail: clash.email };
            } else if (key && physicalSeen.has(key)) {
                duplicate = { type: "file", on: "displayName", physical: true, row: physicalSeen.get(key) };
            }
            if (key && !physicalSeen.has(key)) physicalSeen.set(key, rowNumber);
        }

        // The same guest as an earlier row: a repeat within the file
        if (duplicate?.type === "existing" && !duplicate.differentName) {
            if (claimed.has(duplicate.guestId)) {
                duplicate = { type: "file", on: duplicate.on, row: claimed.get(duplicate.guestId), physical: duplicate.physical, guestName: duplicate.guestName };
            } else {
                claimed.set(duplicate.guestId, rowNumber);
            }
        }
        if (duplicate?.type === "file" && !duplicate.differentName) duplicate.repeat = true;

        if (duplicate?.type === "existing") {
            const guest = byId.get(duplicate.guestId);
            duplicate.changes = guest ? changesFor(guest, clean, cardType) : [];
        }

        // Each row's status, in the couple's terms, and only the choices that make sense for it:
        //  error   – needs fixing (can't be imported as it is)
        //  shared  – a different person sharing a phone, email or name on invitation with someone: add or skip (they choose)
        //  repeat  – the same guest as an earlier row of this file: skipped
        //  changed – already on the list, with different details: keep the list as it is, or use the file's details
        //  same    – already on the list, nothing different: nothing to do
        //  new     – a new guest: add, or leave out
        const hasErrors = Object.keys(errors).length > 0;
        const status = hasErrors
            ? "error"
            : duplicate?.differentName
              ? "shared"
              : duplicate?.type === "file"
                ? "repeat"
                : duplicate?.type === "existing"
                  ? duplicate.changes.length ? "changed" : "same"
                  : "new";
        const allowed = { error: ["exclude"], shared: ["add", "skip"], repeat: ["skip"], changed: ["skip", "update"], same: ["skip"], new: ["add", "exclude"] }[status];
        const requested = ACTIONS.includes(input?.action) ? input.action : null;
        // A different person sharing a phone or email: no default, "choose" until the couple decides
        const action = requested && allowed.includes(requested) ? requested : status === "shared" ? "choose" : allowed[0];

        return { row: rowNumber, status, values: clean, errors, warnings, duplicate, allowedActions: allowed, action };
    });
}

function summarise(analysed) {
    const s = { total: analysed.length, valid: 0, invalid: 0, duplicates: 0, warnings: 0, add: 0, update: 0, skip: 0, choose: 0, addOnline: 0, addPhysical: 0 };
    for (const r of analysed) {
        if (Object.keys(r.errors).length) s.invalid += 1;
        else s.valid += 1;
        if (r.duplicate) s.duplicates += 1;
        if (Object.keys(r.warnings).length) s.warnings += 1;
        if (r.action === "add") {
            s.add += 1;
            if (r.values.cardType === "physical") s.addPhysical += 1;
            else s.addOnline += 1;
        } else if (r.action === "update") s.update += 1;
        else if (r.action === "choose") s.choose += 1; // still waiting for the couple's choice
        else s.skip += 1; // skip + exclude
    }
    return s;
}

// One import (or added guest) at a time per invitation, so two at once can't go over the limit
function importGuests(req, res) {
    return withInvitationLock(req.params.id, () => importGuestsNow(req, res));
}
async function importGuestsNow(req, res) {
    const invitation = await findOwned(req);
    requireFeature(limitsFor(invitation, req.user), "import", "Importing guests from Excel or CSV is part of Premium and above.");
    const { rows, dryRun } = req.body || {};
    // Card types: each row's Card type cell, or `cardType` (the file's default: the package's usual
    // type, or what the couple chose for a file without the column). Printed Cards alone: all physical.
    const limits = limitsFor(invitation, req.user);
    const cards = limits.onlineCards === false ? "physical" : limits.qrRsvp ? "both" : "online";
    const usual = limits.plan === "printed" ? "physical" : "online";
    let cardType = req.body?.cardType ?? usual;
    if (!["online", "physical"].includes(cardType)) throw new AppError(400, "Choose online or physical cards.");
    if (cardType === "physical" && cards === "online") requireFeature(limits, "qrRsvp", "Physical cards with a QR code are part of Premium Plus and Signature.");
    if (cards !== "both") cardType = cards;

    if (!Array.isArray(rows) || rows.length === 0) throw new AppError(400, "The file has no guest rows to import.");
    if (rows.length > MAX_ROWS) throw new AppError(400, `Please import up to ${MAX_ROWS} rows at a time. Split larger lists into several files.`);

    const existing = await Guest.find({ invitation: invitation._id, owner: req.user._id }).select("name displayName email phone notes group cardType guestCount attendingCount attendingReducedFrom rsvpStatus");
    const analysed = analyse(rows, existing, { cards, defaultCard: cardType });
    const summary = summarise(analysed);

    const { guests: planLimit, planName } = limitsFor(invitation, req.user);
    const limit = Math.min(planLimit, MAX_GUESTS_PER_INVITATION);
    // How the file fits the package. A check (dryRun) can ask to see this instead of an error,
    // so the couple sees how many guests are new and can leave some out; a real import never goes over.
    const room = Math.max(0, limit - existing.length);
    const fit = { limit, planName, existing: existing.length, adding: summary.add, room, over: existing.length + summary.add > limit };
    if (fit.over && !(dryRun !== false && req.body?.showLimit === true)) {
        throw new AppError(
            403,
            `This would bring your list to ${existing.length + summary.add} guests. ${guestLimitMessage(planName, limit)}`,
            undefined,
            "guest_limit"
        );
    }

    if (dryRun !== false) {
        return res.json({ success: true, dryRun: true, cardType, summary, fit, rows: analysed });
    }
    // Every shared phone/email row needs the couple's choice before importing
    if (summary.choose > 0) {
        throw new AppError(
            400,
            `Choose Import, Update or Skip for the ${summary.choose} row${summary.choose === 1 ? "" : "s"} that share a phone number or email with another guest.`,
            undefined,
            "choose_rows"
        );
    }
    // ---- Apply ----
    const toAdd = analysed.filter((r) => r.action === "add");
    const toUpdate = analysed.filter((r) => r.action === "update");
    const existingById = new Map(existing.map((g) => [g._id.toString(), g]));

    // IDs are chosen up front so that, if saving fails halfway, we know exactly what to remove
    const newDocs = toAdd.map((r) => {
        const { tokenHash, tokenEncrypted } = newGuestToken();
        const { guestCountGiven, ...values } = r.values; // eslint-disable-line no-unused-vars
        return {
            _id: new mongoose.Types.ObjectId(),
            ...values,
            invitation: invitation._id,
            owner: req.user._id,
            tokenHash,
            tokenEncrypted,
        };
    });
    const originals = toUpdate
        .map((r) => existingById.get(r.duplicate.guestId))
        .filter(Boolean)
        .map((g) => ({ _id: g._id, displayName: g.displayName, phone: g.phone, email: g.email, notes: g.notes, group: g.group, cardType: g.cardType || "online", guestCount: guestCountOf(g), attendingCount: g.attendingCount || 0, attendingReducedFrom: g.attendingReducedFrom || 0 }));

    let added = 0;
    try {
        if (newDocs.length) added = (await Guest.insertMany(newDocs, { ordered: true })).length;

        for (const r of toUpdate) {
            const guest = existingById.get(r.duplicate.guestId);
            if (!guest) continue;
            // Only fill in what the file adds — never blank out details the couple already has.
            // The phone number stays as it is once the guest has replied.
            if (r.values.phone && guest.rsvpStatus === "pending") guest.phone = r.values.phone;
            // Lowering the Number of guests below what the guest said is coming brings the reply down too
            if (r.values.guestCountGiven) applyGuestCount(guest, r.values.guestCount);
            if (r.values.email) guest.email = r.values.email;
            if (r.values.notes) guest.notes = r.values.notes;
            if (r.values.displayName) guest.displayName = r.values.displayName;
            if (r.values.group) guest.group = r.values.group;
            // The guest moves to this row's card type (physical cards have no phone)
            guest.cardType = r.values.cardType;
            if (r.values.cardType === "physical") guest.phone = "";
            await guest.save();
        }
    } catch (err) {
        // Undo everything so the list isn't left half-imported
        await Guest.deleteMany({ _id: { $in: newDocs.map((d) => d._id) } }).catch(() => {});
        for (const o of originals) {
            await Guest.updateOne(
                { _id: o._id },
                { $set: { displayName: o.displayName || "", phone: o.phone, email: o.email, notes: o.notes, group: o.group || "", cardType: o.cardType, guestCount: o.guestCount, attendingCount: o.attendingCount, attendingReducedFrom: o.attendingReducedFrom } }
            ).catch(() => {});
        }
        console.error("[guest import] failed:", err.message);
        throw new AppError(
            500,
            "We couldn't finish the import, so nothing new was added. Please try again.",
            undefined,
            "import_failed"
        );
    }

    res.json({
        success: true,
        dryRun: false,
        summary: { ...summary, added, updated: originals.length },
        cardType,
        rows: analysed,
    });
}

module.exports = { importGuests, MAX_ROWS, analyse };
