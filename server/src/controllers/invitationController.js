const crypto = require("node:crypto");
const mongoose = require("mongoose");
const Invitation = require("../models/Invitation");
const Template = require("../models/Template");
const { guestCountOf, peopleAttending } = require("../utils/guestCount");
const Guest = require("../models/Guest");
const { LOGGED_FIELDS, checkPublishedLocks, recordPublishedChanges, rememberPublishedNames } = require("../utils/publishedLocks");
const User = require("../models/User");
const AppError = require("../utils/AppError");
const { customDesignWaiting, KEPT_FOR_CUSTOM } = require("../utils/customDesigns");
const { PAID, rank, bestCredit, limitsFor, invitationPlan, NAMES, PRINTED, printedGuestsFrom, printedGuestsOf } = require("../utils/packages");
const { MAX_AGENDA } = require("../models/Invitation");

// Fields a couple may change through the API. Anything else in the request body is ignored,
// so nobody can change `owner`, `status`, etc. by sending extra fields.
const EDITABLE = {
    partnerOne: { max: 60 },
    partnerTwo: { max: 60 },
    celebrant: { max: 60 }, // birthdays
    companyName: { max: 80 }, // corporate events
    eventTitle: { max: 100 },
    logoStyle: { oneOf: ["original", "mono"] },
    hostLine: { max: 200 },
    partnerOneParents: { max: 200 },
    partnerTwoParents: { max: 200 },
    inviteLine: { max: 200 },
    message: { max: 600 },
    eventDate: { pattern: /^\d{4}-\d{2}-\d{2}$/, label: "a date" },
    eventTime: { pattern: /^\d{2}:\d{2}$/, label: "a time" },
    endTime: { pattern: /^\d{2}:\d{2}$/, label: "a time" },
    venueName: { max: 120 },
    address: { max: 250 },
    mapUrl: { max: 500, url: true },
    dressCode: { max: 200 },
    rsvpDeadline: { pattern: /^\d{4}-\d{2}-\d{2}$/, label: "a date" },
    language: { oneOf: Template.LANGUAGES },
    // Wedding, engagement or homecoming: decides the standard wording
    eventType: { oneOf: [...Template.COUPLE_OCCASIONS, "birthday", "corporate", "christmas"] },
    shareMessage: { max: 500 },
    blessing: { max: 200 },
    musicTrack: { max: 60, pattern: /^[a-z0-9-]+$/, label: "a track id" },
};

// Event types set by the design, which the couple can't switch
const FIXED_TYPES = ["birthday", "corporate", "christmas"];
// Designs keep to their own kind of event: couples, birthdays, corporate events or Christmas parties
const familyOf = (eventType) => (FIXED_TYPES.includes(eventType) ? eventType : "couple");

function isValidDate(s) {
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
}

// Uses one of the account's credits ("freeCredits" or "publishCredits"); false if none are left
// The last Premium invitation of a Signature couple is kept for their custom design
async function keepForCustom(user, templateKey) {
    const waiting = await customDesignWaiting(user, templateKey);
    if (waiting) throw KEPT_FOR_CUSTOM(AppError, waiting);
}

async function takeCredit(userId, field) {
    const updated = await User.findOneAndUpdate({ _id: userId, [field]: { $gte: 1 } }, { $inc: { [field]: -1 } }, { returnDocument: "after" });
    // Accounts from before packages: using a Premium credit makes them Premium (so their package
    // stays Premium once the credit is used up)
    if (updated && field === "publishCredits" && !updated.plan) await User.updateOne({ _id: userId, plan: { $exists: false } }, { $set: { plan: "premium" } });
    return Boolean(updated);
}
// One paid invitation at `plan` (premium / plus / signature). Packages bought per invitation
// (`credits`) first; accounts from before that use their `publishCredits` at the account's package.
async function takePaidCredit(user, plan) {
    const field = `credits.${plan}`;
    const updated = await User.findOneAndUpdate({ _id: user._id, [field]: { $gte: 1 } }, { $inc: { [field]: -1 } });
    if (updated) return true;
    const fresh = await User.findById(user._id);
    if (!fresh || (fresh.publishCredits || 0) < 1) return false;
    const legacyPlan = PAID.includes(fresh.plan) ? fresh.plan : "premium";
    if (legacyPlan !== plan) return false;
    return takeCredit(user._id, "publishCredits");
}
const giveBackPaidCredit = (userId, plan) => User.updateOne({ _id: userId }, { $inc: { [`credits.${plan}`]: 1 } });

const NO_CREDIT = () =>
    new AppError(
        403,
        "Your free card has already been used. Choose a package for this invitation to publish it.",
        undefined,
        "no_credit"
    );
const NEEDS_UPGRADE = () =>
    new AppError(
        403,
        "This invitation is on Simple Card, so it can only use free designs. Upgrade this invitation to Premium to use an animated design.",
        undefined,
        "needs_upgrade"
    );
const NEEDS_PREMIUM = () =>
    new AppError(
        403,
        "This invitation uses a Premium design. Choose a package for it to publish — or switch to a free design to publish it with your free card.",
        undefined,
        "needs_premium"
    );

// Pick and check the editable fields from a request body.
function readChanges(body = {}, current = {}) {
    const changes = {};
    const errors = {};
    const changesOrCurrent = (field) => changes[field] ?? body[field] ?? current[field];

    for (const [field, rule] of Object.entries(EDITABLE)) {
        if (!(field in body)) continue;
        const raw = body[field];
        if (raw !== null && typeof raw !== "string") {
            errors[field] = "Must be text.";
            continue;
        }
        const value = (raw ?? "").trim();

        if (rule.max && value.length > rule.max) errors[field] = `Must be ${rule.max} characters or fewer.`;
        else if (value && rule.pattern && !rule.pattern.test(value)) errors[field] = `Must be ${rule.label}.`;
        else if (value && rule.pattern && rule.label === "a date" && !isValidDate(value)) errors[field] = "Not a real date.";
        else if (value && rule.url && !/^https?:\/\/\S+$/i.test(value)) errors[field] = "Must be a link starting with http:// or https://";
        else if (rule.oneOf && !rule.oneOf.includes(value)) errors[field] = `Must be one of: ${rule.oneOf.join(", ")}.`;
        else changes[field] = value;
    }

    // Birthdays: the age they're turning (optional), a whole number from 0 to 120
    if ("age" in body) {
        const raw = body.age;
        if (raw === null || raw === "") changes.age = null;
        else {
            const n = typeof raw === "number" ? raw : typeof raw === "string" && /^\d{1,3}$/.test(raw.trim()) ? Number(raw) : NaN;
            if (!Number.isInteger(n) || n < 0 || n > 120) errors.age = "Must be a whole number from 0 to 120.";
            else changes.age = n;
        }
    }

    // Corporate anniversaries: how many years (optional), a whole number from 1 to 500
    if ("milestone" in body) {
        const raw = body.milestone;
        if (raw === null || raw === "") changes.milestone = null;
        else {
            const n = typeof raw === "number" ? raw : typeof raw === "string" && /^\d{1,3}$/.test(raw.trim()) ? Number(raw) : NaN;
            if (!Number.isInteger(n) || n < 1 || n > 500) errors.milestone = "Must be a whole number from 1 to 500.";
            else changes.milestone = n;
        }
    }

    // A birthday stays a birthday and a corporate event stays corporate (the design decides);
    // couple designs choose between wedding, engagement and homecoming
    if (FIXED_TYPES.includes(current.eventType) && "eventType" in changes) delete changes.eventType;
    else if (changes.eventType === "birthday") errors.eventType = "Choose a birthday design to make a birthday invitation.";
    else if (changes.eventType === "corporate") errors.eventType = "Choose a corporate design to make a corporate invitation.";
    else if (changes.eventType === "christmas") errors.eventType = "Choose a Christmas design to make a Christmas invitation.";

    // Ceremonies: a list of { name, date, time, venue, mapUrl, note }
    if ("ceremonies" in body) {
        const list = body.ceremonies;
        if (!Array.isArray(list)) errors.ceremonies = "Must be a list.";
        else if (list.length > 8) errors.ceremonies = "Up to 8 ceremonies.";
        else {
            const cleaned = [];
            list.forEach((c, i) => {
                const txt = (v) => (typeof v === "string" ? v.trim() : v == null ? "" : null);
                const item = { name: txt(c?.name), date: txt(c?.date), time: txt(c?.time), venue: txt(c?.venue), mapUrl: txt(c?.mapUrl), note: txt(c?.note) };
                const label = `Ceremony ${i + 1}`;
                if (Object.values(item).some((v) => v === null)) errors.ceremonies = `${label}: must be text.`;
                else if (!item.name) errors.ceremonies = `${label}: give it a name, or remove it.`;
                else if (item.name.length > 60) errors.ceremonies = `${label}: name must be 60 characters or fewer.`;
                else if (item.date && (!/^\d{4}-\d{2}-\d{2}$/.test(item.date) || !isValidDate(item.date))) errors.ceremonies = `${label}: not a real date.`;
                else if (item.time && !/^\d{2}:\d{2}$/.test(item.time)) errors.ceremonies = `${label}: must be a time.`;
                else if (item.venue.length > 120) errors.ceremonies = `${label}: venue must be 120 characters or fewer.`;
                else if (item.mapUrl.length > 500) errors.ceremonies = `${label}: map link must be 500 characters or fewer.`;
                else if (item.mapUrl && !/^https?:\/\/\S+$/i.test(item.mapUrl)) errors.ceremonies = `${label}: the map link must start with http:// or https://`;
                else if (item.note.length > 200) errors.ceremonies = `${label}: note must be 200 characters or fewer.`;
                else cleaned.push(item);
            });
            if (!errors.ceremonies) changes.ceremonies = cleaned;
        }
    }

    // The day plan: a list of { date, time, endTime, title, place, note }, kept in time order
    if ("agenda" in body) {
        const list = body.agenda;
        if (!Array.isArray(list)) errors.agenda = "Must be a list.";
        else if (list.length > MAX_AGENDA) errors.agenda = `Up to ${MAX_AGENDA} items.`;
        else {
            const cleaned = [];
            list.forEach((a, i) => {
                if (errors.agenda) return;
                const txt = (v) => (typeof v === "string" ? v.trim() : v == null ? "" : null);
                const item = { date: txt(a?.date), time: txt(a?.time), endTime: txt(a?.endTime), title: txt(a?.title), place: txt(a?.place), note: txt(a?.note) };
                const label = `Item ${i + 1}`;
                if (Object.values(item).some((v) => v === null)) errors.agenda = `${label}: must be text.`;
                else if (!item.title) errors.agenda = `${label}: say what happens, or remove it.`;
                else if (item.title.length > 80) errors.agenda = `${label}: must be 80 characters or fewer.`;
                else if (!/^\d{2}:\d{2}$/.test(item.time)) errors.agenda = `${label}: add a start time.`;
                else if (item.endTime && !/^\d{2}:\d{2}$/.test(item.endTime)) errors.agenda = `${label}: the end must be a time.`;
                else if (item.date && (!/^\d{4}-\d{2}-\d{2}$/.test(item.date) || !isValidDate(item.date))) errors.agenda = `${label}: not a real date.`;
                else if (item.place.length > 120) errors.agenda = `${label}: the place must be 120 characters or fewer.`;
                else if (item.note.length > 200) errors.agenda = `${label}: the note must be 200 characters or fewer.`;
                else cleaned.push(item);
            });
            // In time order (items without a date are on the event day)
            const day = (a) => a.date || changesOrCurrent("eventDate") || "";
            if (!errors.agenda) changes.agenda = cleaned.sort((a, b) => `${day(a)} ${a.time}`.localeCompare(`${day(b)} ${b.time}`));
        }
    }
    if ("agendaVisible" in body) {
        if (typeof body.agendaVisible !== "boolean") errors.agendaVisible = "Must be true or false.";
        else changes.agendaVisible = body.agendaVisible;
    }
    if ("countdown" in body) {
        if (typeof body.countdown !== "boolean") errors.countdown = "Must be true or false.";
        else changes.countdown = body.countdown;
    }

    // The RSVP deadline can't be after the event
    const eventDate = changes.eventDate ?? current.eventDate;
    const deadline = changes.rsvpDeadline ?? current.rsvpDeadline;
    if (eventDate && deadline && deadline > eventDate && !errors.rsvpDeadline) {
        errors.rsvpDeadline = "The RSVP deadline must be on or before the event date.";
    }

    return { changes, errors };
}

// Loads an invitation only if it belongs to the signed-in user (FR-003).
// Someone else's ID gives the same 404 as a missing one, so IDs can't be probed.
async function findOwned(req) {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) throw new AppError(404, "Invitation not found.");
    const invitation = await Invitation.findOne({ _id: id, owner: req.user._id, status: { $ne: "archived" } }).populate(
        "template",
        "name tier custom reservedFor releasedAt" // the last three: is it their custom design ("Made for you")
    );
    if (!invitation) throw new AppError(404, "Invitation not found.");
    return invitation;
}

// GET /api/invitations — the signed-in user's invitations, with guest/RSVP counts
async function listInvitations(req, res) {
    const [invitations, guests] = await Promise.all([
        Invitation.find({ owner: req.user._id, status: { $ne: "archived" } })
            .populate("template", "name tier custom reservedFor releasedAt")
            .sort({ updatedAt: -1 }),
        Guest.find({ owner: req.user._id }).select("invitation rsvpStatus openedAt rsvpVia guestCount attendingCount"),
    ]);

    const counts = {};
    for (const g of guests) {
        const c = (counts[String(g.invitation)] ??= { total: 0, attending: 0, not_attending: 0, pending: 0, opened: 0, openedNoReply: 0, viaQr: 0, peopleAttending: 0, peopleInvited: 0 });
        c.total += 1;
        // People, by each guest's Number of guests: invited, and coming
        c.peopleInvited += guestCountOf(g);
        c.peopleAttending += peopleAttending(g);
        c[g.rsvpStatus] += 1;
        if (g.rsvpVia === "qr" && g.rsvpStatus !== "pending") c.viaQr += 1;
        if (g.openedAt) {
            c.opened += 1;
            if (g.rsvpStatus === "pending") c.openedNoReply += 1;
        }
    }

    res.json({
        success: true,
        invitations: invitations.map((i) => ({
            ...i.toOwnerJSON(req.user),
            guestCounts: counts[String(i._id)] || { total: 0, attending: 0, not_attending: 0, pending: 0, opened: 0, openedNoReply: 0, viaQr: 0, peopleAttending: 0, peopleInvited: 0 },
        })),
    });
}

// POST /api/invitations  { templateKey, language? } — start a draft from a published template (FR-020)
// POST /api/invitations  { printed: true, eventType } — a Printed Cards invitation: no online design,
// guests reply with the QR code on their paper card
async function createInvitation(req, res) {
    if (req.body?.printed === true) return createPrintedInvitation(req, res);
    const templateKey = typeof req.body?.templateKey === "string" ? req.body.templateKey : "";
    const template = await Template.findOne({ key: templateKey, status: "published" });
    if (!template || !template.isVisibleTo(req.user)) throw new AppError(400, "Please choose an available template.");

    const { changes, errors } = readChanges(req.body, { eventType: FIXED_TYPES.includes(template.eventType) ? template.eventType : "" });
    if (Object.keys(errors).length) throw new AppError(400, "Please fix the highlighted fields.", errors);
    if (changes.language && !template.languageSupport.includes(changes.language)) {
        throw new AppError(400, "This template does not support that language.");
    }

    const invitation = await Invitation.create({
        ...changes,
        owner: req.user._id,
        template: template._id,
        templateKey: template.key,
        templateVersion: template.version,
        // Birthday designs make birthday invitations; a couple design uses the chosen occasion
        // (wedding by default)
        eventType: FIXED_TYPES.includes(template.eventType)
            ? template.eventType
            : changes.eventType || (Template.COUPLE_OCCASIONS.includes(template.eventType) ? template.eventType : "wedding"),
        status: "draft",
    });
    invitation.template = template;

    res.status(201).json({ success: true, invitation: invitation.toOwnerJSON(req.user) });
}

// Printed cards still keep a design (a free one for the event type) so the invitation can be
// moved to online cards later; guests never see it. The QR code is switched on from the start.
async function createPrintedInvitation(req, res) {
    // Anyone can start printed cards: they're paid per invitation (Printed Cards, one QR code each)
    // before publishing, and can sit next to any other invitations (Premium Plus is the package that
    // keeps paper and online guests on one list).
    const eventType = req.body?.eventType;
    if (!Template.EVENT_TYPES.includes(eventType)) throw new AppError(400, "Choose the type of event.", { eventType: "Choose the type of event." });
    const designTypes = FIXED_TYPES.includes(eventType) ? [eventType] : Template.COUPLE_OCCASIONS;
    const candidates = await Template.find({ status: "published", eventType: { $in: designTypes } }).sort({ tier: 1, createdAt: 1 });
    const template = candidates.find((t) => t.tier === "free" && t.isVisibleTo(req.user)) || candidates.find((t) => t.isVisibleTo(req.user));
    if (!template) throw new AppError(400, "Printed cards aren't available for this type of event yet.");

    const { changes, errors } = readChanges({ ...req.body, eventType }, { eventType: FIXED_TYPES.includes(eventType) ? eventType : "" });
    if (Object.keys(errors).length) throw new AppError(400, "Please fix the highlighted fields.", errors);
    delete changes.printed;

    const invitation = await Invitation.create({
        ...changes,
        eventType,
        owner: req.user._id,
        template: template._id,
        templateKey: template.key,
        templateVersion: template.version,
        printed: true,
        qrEnabled: true,
        qrCode: crypto.randomBytes(8).toString("base64url"),
        status: "draft",
    });
    invitation.template = template;
    res.status(201).json({ success: true, invitation: invitation.toOwnerJSON(req.user) });
}

// GET /api/invitations/:id
async function getInvitation(req, res) {
    const invitation = await findOwned(req);
    res.json({ success: true, invitation: invitation.toOwnerJSON(req.user) });
}

// PATCH /api/invitations/:id — save draft changes (FR-021, FR-025, FR-027)
// Also accepts { templateKey } to switch to another published design.
async function updateInvitation(req, res) {
    const invitation = await findOwned(req);
    // Its event took place while live: it stays finished, whatever the date is changed to
    invitation.markFinished();

    const { changes, errors } = readChanges(req.body, invitation);

    let newTemplate = null;
    // (printed cards may also "choose" the design they were given, to move to online cards)
    if (typeof req.body?.templateKey === "string" && (req.body.templateKey !== invitation.templateKey || invitation.printed)) {
        newTemplate = await Template.findOne({ key: req.body.templateKey, status: "published" });
        if (!newTemplate || !newTemplate.isVisibleTo(req.user)) errors.templateKey = "That template is not available.";
        // Couple, birthday and corporate invitations have different details, so they keep to their own designs
        else if (familyOf(newTemplate.eventType) !== familyOf(invitation.eventType)) {
            errors.templateKey = invitation.isBirthday()
                ? "Choose another birthday design."
                : invitation.isCorporate()
                  ? "Choose another corporate design."
                  : invitation.isChristmas()
                    ? "Choose another Christmas design."
                    : "Choose a wedding, engagement or homecoming design.";
        }
    }

    // Printed Cards are paper cards only: there's no free online card with them (Premium Plus has both)
    if (req.body?.onlineCard === true) {
        throw new AppError(400, "Printed Cards are paper cards with a QR code only. For online invitations too, choose Premium Plus.", undefined, "no_online_card");
    }

    if (Object.keys(errors).length) throw new AppError(400, "Please fix the highlighted fields.", errors);

    // The countdown is part of Premium Plus and Signature. Switching it off is always allowed.
    if (changes.countdown === true && !limitsFor(invitation, req.user).countdown) {
        throw new AppError(403, "The countdown is part of Premium Plus and Signature. Upgrade this invitation to add it.", { countdown: "Part of Premium Plus and Signature." }, "needs_plus");
    }

    // The day plan is part of Premium Plus and Signature. Clearing it or switching it off is always allowed.
    const addsAgenda = (changes.agenda && changes.agenda.length > 0) || changes.agendaVisible === true;
    // The day plan is for weddings (and engagements and homecomings) and corporate events, not birthdays
    if (addsAgenda && (invitation.isBirthday() || invitation.isChristmas())) {
        throw new AppError(400, "The day plan is available for wedding and corporate invitations.", { agenda: "Not available for birthday invitations." });
    }
    if (addsAgenda && !limitsFor(invitation, req.user).agenda) {
        throw new AppError(
            403,
            "The day plan is part of Premium Plus and Signature. Contact EventInvito to upgrade your package.",
            undefined,
            "needs_plus"
        );
    }

    // Printed Cards is a separate package: paper cards only, it can't move to an online design
    if (newTemplate && invitation.printed && newTemplate.tier !== "free") {
        throw new AppError(400, "Printed Cards are paper cards with a QR code only, so they can't change to an online design.", { templateKey: "Printed Cards can't use an online design." }, "printed_only");
    }
    // Published already: it stays the same occasion (a paid wedding can't become a birthday)
    if (invitation.isPaid() && req.user.role !== "admin" && "eventType" in changes && changes.eventType !== invitation.eventType) {
        throw new AppError(
            403,
            "This invitation has been published, so its occasion can't be changed. Contact us if you need to change it.",
            { eventType: "Can't be changed after publishing." },
            "occasion_locked"
        );
    }
    // A live Simple Card switching to an animated design: a paid invitation the account has upgrades it
    const upgrade = Boolean(newTemplate && newTemplate.tier !== "free" && invitation.status === "published" && invitation.paidKind() === "free");
    const upgradePlan = upgrade ? bestCredit(req.user) : null;
    if (upgrade && !upgradePlan) throw NEEDS_UPGRADE(); // checked before anything changes
    if (upgrade) await keepForCustom(req.user, newTemplate.key);

    // Published already: it stays the same event (names)
    checkPublishedLocks(invitation, changes, req.user);
    const before = Object.fromEntries(LOGGED_FIELDS.map((f) => [f, invitation[f]]));

    Object.assign(invitation, changes);
    recordPublishedChanges(invitation, before);
    if (newTemplate) {
        invitation.template = newTemplate;
        invitation.templateKey = newTemplate.key;
        invitation.templateVersion = newTemplate.version;
    }

    // A published invitation must stay complete — don't let edits remove required details.
    // (Not the reply-by date: an upgraded Simple Card has none yet, and replies stay open until
    // the event until the couple sets one.)
    if (invitation.status === "published") {
        const missing = invitation.missingForPublish().filter((f) => f !== "rsvpDeadline");
        if (missing.length) {
            throw new AppError(
                400,
                "This invitation is live, so these details can't be left empty.",
                Object.fromEntries(missing.map((f) => [f, "Required while the invitation is published."]))
            );
        }
    }

    if (upgrade) {
        if (!(await takePaidCredit(req.user, upgradePlan))) throw NEEDS_UPGRADE();
        invitation.creditKind = "premium";
        invitation.plan = upgradePlan;
    }
    try {
        await invitation.save();
    } catch (err) {
        if (upgrade) await giveBackPaidCredit(req.user._id, upgradePlan);
        throw err;
    }
    const owner = upgrade ? await User.findById(req.user._id) : null;
    res.json({ success: true, invitation: invitation.toOwnerJSON(owner || req.user), ...(owner && { user: owner.toPublicJSON() }) });
}

// POST /api/invitations/:id/publish (FR-026, BR-002)
async function publishInvitation(req, res) {
    const invitation = await findOwned(req);
    const missing = invitation.missingForPublish();
    if (missing.length) {
        throw new AppError(
            400,
            "Please complete the required details before publishing.",
            Object.fromEntries(missing.map((f) => [f, "Required to publish."]))
        );
    }
    // Its event took place while it was live: it can't go live again (not even with a new date)
    if (invitation.markFinished()) await invitation.save();
    if (invitation.hasEnded()) {
        throw new AppError(
            400,
            invitation.finished
                ? "This event has already taken place, so this invitation can't be published again. Start a new invitation for a new event."
                : "This event date has already passed. Change the event date if it has moved.",
            { eventDate: "The event is over." },
            invitation.finished ? "finished" : undefined
        );
    }
    const today = new Date().toISOString().slice(0, 10);
    if (!invitation.isFreeDesign() && invitation.rsvpDeadline && invitation.rsvpDeadline < today) {
        throw new AppError(400, "The RSVP deadline has already passed. Choose a later date before publishing.", {
            rsvpDeadline: "Must be today or later.",
        });
    }

    // Guests open it through their personal links or the QR code, so the first publish needs at
    // least one guest. (Once it has been live, it can go live again without any.)
    // (Most automated tests publish without guests: TEST_PUBLISH_WITHOUT_GUESTS, test runs only.)
    const skipGuestRule = process.env.NODE_ENV === "test" && process.env.TEST_PUBLISH_WITHOUT_GUESTS === "1";
    if (!skipGuestRule && !invitation.publishedAt && !(await Guest.exists({ invitation: invitation._id }))) {
        throw new AppError(400, "Add at least one guest before publishing.", undefined, "no_guests");
    }

    // What publishing needs (packages belong to invitations):
    //  • a package bought for this invitation (`plan`): publish, it's paid for;
    //  • otherwise a free design uses the account's free card (once per account);
    //  • a Premium design needs a package for this invitation (the couple upgrades it first).
    // A published invitation can be unpublished and published again freely.
    // Printed Cards are their own package, paid per printed-cards invitation.
    if (invitation.printed) return publishPrinted(req, res, invitation);

    const kind = invitation.paidKind();
    const bought = PAID.includes(invitation.plan);
    if (!bought && !invitation.isFreeDesign()) await keepForCustom(req.user, invitation.templateKey);
    let charged = null;
    let plan = null;
    if (!kind) {
        if (bought) charged = "premium";
        else if (invitation.isFreeDesign()) {
            charged = (req.user.freeCredits || 0) > 0 && (await takeCredit(req.user._id, "freeCredits")) ? "free" : null;
            if (!charged) throw NO_CREDIT();
        } else {
            // Accounts from before packages were per invitation can still use their Premium credits
            plan = bestCredit(req.user);
            if (plan && (await takePaidCredit(req.user, plan))) charged = "premium";
            else throw NEEDS_PREMIUM();
        }
    } else if (kind === "free" && !invitation.isFreeDesign() && !bought) {
        // Published as a free card and switched to a Premium design while unpublished: needs a package
        plan = bestCredit(req.user);
        if (!plan || !(await takePaidCredit(req.user, plan))) throw NEEDS_UPGRADE();
        charged = "premium";
    }
    if (charged) {
        invitation.creditUsed = true;
        invitation.creditKind = charged;
        if (plan) invitation.plan = plan;
    }
    invitation.status = "published";
    invitation.publishedAt ??= new Date();
    rememberPublishedNames(invitation);
    try {
        await invitation.save();
    } catch (err) {
        // Give the credit back if the invitation couldn't be saved
        if (charged === "free") await User.updateOne({ _id: req.user._id }, { $inc: { freeCredits: 1 } });
        else if (charged) await giveBackPaidCredit(req.user._id, plan);
        throw err;
    }
    const owner = await User.findById(req.user._id);
    res.json({ success: true, invitation: invitation.toOwnerJSON(owner || req.user), user: owner?.toPublicJSON() });
}

const NEEDS_PRINTED = () =>
    new AppError(
        403,
        "Printed cards with a QR code are the Printed Cards package (Rs. 1,000 for up to 75 guests, Rs. 20 for each one more). Pay for it for these cards to publish them.",
        undefined,
        "needs_printed"
    );

async function publishPrinted(req, res, invitation) {
    // Paid for this invitation (or, for accounts from before, a Printed Cards credit)
    let charged = null;
    if (!invitation.paidKind()) {
        if (invitation.plan === "printed") charged = "printed";
        else if (await takeCredit(req.user._id, "printedCredits")) charged = "printed-credit";
        else throw NEEDS_PRINTED();
    }
    if (charged) {
        invitation.creditUsed = true;
        invitation.creditKind = "printed";
        invitation.plan = "printed";
        // A Printed Cards credit from before guest counts: the 75 it includes
        if (charged === "printed-credit") invitation.printedGuests = Math.max(PRINTED.included, invitation.printedGuests || 0);
    }
    invitation.status = "published";
    invitation.publishedAt ??= new Date();
    rememberPublishedNames(invitation);
    try {
        await invitation.save();
    } catch (err) {
        if (charged === "printed-credit") await User.updateOne({ _id: req.user._id }, { $inc: { printedCredits: 1 } });
        throw err;
    }
    const owner = await User.findById(req.user._id);
    res.json({ success: true, invitation: invitation.toOwnerJSON(owner || req.user), user: owner?.toPublicJSON() });
}

// POST /api/invitations/:id/upgrade  { plan, templateKey?, rsvpDeadline? } — ask to upgrade this one
// invitation (it can be live). It waits for payment; the admin activates it
// (adminController.activateUpgrade). Only this invitation changes; the account's other invitations
// keep their packages. On a free design the couple may choose the Premium design to switch to then
// (with its reply-by date), so it becomes a full Premium invitation at once — or keep their design
// (e.g. they only need a bigger guest list).
// DELETE /api/invitations/:id/upgrade — changed their mind before paying
async function requestUpgrade(req, res) {
    const invitation = await findOwned(req);
    const plan = req.body?.plan;
    if (invitation.printed) {
        // Printed cards: their package is paid per invitation, and can't be upgraded to online cards.
        // The couple chooses how many guests: 75 included, Rs. 20 for each one more. Once paid, they
        // can ask for more guests the same way (they pay only for the extra ones).
        if (plan !== "printed") {
            throw new AppError(400, "Printed Cards is a separate package for paper cards only, so it can't be upgraded. For paper and online together, choose Premium Plus for an online invitation.", undefined, "printed_only");
        }
        const guests = req.body?.guests === undefined ? PRINTED.included : printedGuestsFrom(req.body.guests);
        if (!guests) {
            throw new AppError(400, `Choose from ${PRINTED.included} to ${PRINTED.max} guests.`, { guests: `A whole number from ${PRINTED.included} to ${PRINTED.max}.` });
        }
        const paid = invitation.plan === "printed" || invitation.isPaid();
        if (paid) {
            const current = printedGuestsOf(invitation);
            if (guests <= current) {
                throw new AppError(400, `These printed cards are already paid for ${current} guests. To add more, choose a number above ${current}.`, { guests: `More than ${current}.` }, "already_paid");
            }
        }
        invitation.requestedPlan = "printed";
        invitation.requestedPrintedGuests = guests;
        invitation.requestedDesign = undefined;
        await invitation.save();
        return res.json({ success: true, invitation: invitation.toOwnerJSON(req.user) });
    }
    if (invitation.hasEnded()) throw new AppError(400, "This event has already taken place, so it can't be upgraded.", undefined, "finished");
    const current = invitationPlan(invitation, req.user);
    if (!PAID.includes(plan) || rank(plan) <= rank(current)) {
        throw new AppError(400, `Choose a package above ${NAMES[current]}.`, { plan: "Choose a higher package." });
    }

    let design;
    const key = req.body?.templateKey;
    if (key && invitation.isFreeDesign()) {
        const errors = {};
        const template = typeof key === "string" ? await Template.findOne({ key, status: "published" }) : null;
        if (!template || !template.isVisibleTo(req.user) || template.tier === "free") errors.templateKey = "Choose one of the Premium designs.";
        else if (familyOf(template.eventType) !== familyOf(invitation.eventType)) errors.templateKey = "Choose a design for this kind of event.";
        const deadline = typeof req.body?.rsvpDeadline === "string" ? req.body.rsvpDeadline : "";
        const today = new Date().toISOString().slice(0, 10);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(deadline)) errors.rsvpDeadline = "Choose the date guests should reply by.";
        else if (deadline < today) errors.rsvpDeadline = "Must be today or later.";
        else if (invitation.eventDate && deadline > invitation.eventDate) errors.rsvpDeadline = "Must be on or before the event date.";
        if (Object.keys(errors).length) throw new AppError(400, "Please fix the highlighted fields.", errors);
        await keepForCustom(req.user, template.key);
        design = { key: template.key, name: template.name, rsvpDeadline: deadline };
    }
    invitation.requestedPlan = plan;
    invitation.requestedDesign = design;
    await invitation.save();
    res.json({ success: true, invitation: invitation.toOwnerJSON(req.user) });
}

async function cancelUpgrade(req, res) {
    const invitation = await findOwned(req);
    invitation.requestedPlan = undefined;
    invitation.requestedDesign = undefined;
    invitation.requestedPrintedGuests = undefined;
    await invitation.save();
    res.json({ success: true, invitation: invitation.toOwnerJSON(req.user) });
}

// POST /api/invitations/:id/unpublish — guest links stop working until it's published again
async function unpublishInvitation(req, res) {
    const invitation = await findOwned(req);
    if (invitation.status === "published") {
        invitation.status = "unpublished";
        await invitation.save();
    }
    res.json({ success: true, invitation: invitation.toOwnerJSON(req.user) });
}

// DELETE /api/invitations/:id — archives rather than erasing, so it can be recovered
async function archiveInvitation(req, res) {
    const invitation = await findOwned(req);
    invitation.status = "archived";
    await invitation.save();
    res.json({ success: true, message: "Invitation archived." });
}

module.exports = {
    findOwned,
    listInvitations,
    createInvitation,
    getInvitation,
    updateInvitation,
    publishInvitation,
    unpublishInvitation,
    requestUpgrade,
    cancelUpgrade,
    archiveInvitation,
};
