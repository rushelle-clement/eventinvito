// The admin page: create accounts, give publish credits, turn accounts off or keep them open.
// Every route here needs an admin account (see routes/adminRoutes.js).

const crypto = require("node:crypto");
const bcrypt = require("bcryptjs");
const mongoose = require("mongoose");
const User = require("../models/User");
const Invitation = require("../models/Invitation");
const Template = require("../models/Template");
const Guest = require("../models/Guest");
const cloudinary = require("../utils/cloudinary");
const { releaseFinishedDesigns } = require("../utils/customDesigns");
const AppError = require("../utils/AppError");
const { accountStatus } = require("../utils/accountAccess");
const { checkNewAccount, createAccount, str } = require("./authController");
const { PLANS, PAID, NAMES, higher, creditsOf, invitationPlan, rank, PRINTED, printedPrice, printedGuestsFrom, printedGuestsOf } = require("../utils/packages");

// Premium credits that come with each package: one invitation each (Signature's is its custom design)
const PLAN_CREDITS = { free: 0, premium: 1, plus: 1, signature: 1 };

function planFrom(value) {
    if (!PLANS.includes(value)) throw new AppError(400, "Choose a package: free, premium, plus or signature.", { plan: "Choose a package." });
    return value;
}

const MAX_CREDITS = 50;
const LONG_LIVE_MS = 60 * 86400000; // about two months
const FREE_ALERT_WEEK = () => Math.max(1, Number(process.env.FREE_ALERT_WEEK) || 20); // new free-only accounts a week before the admin is warned

function creditsFrom(value) {
    const n = Number(value);
    if (!Number.isInteger(n) || n < 0 || n > MAX_CREDITS) {
        throw new AppError(400, `Credits must be a whole number from 0 to ${MAX_CREDITS}.`, { credits: `0 to ${MAX_CREDITS}.` });
    }
    return n;
}

function invitationSummary(i) {
    return {
        id: i._id.toString(),
        names: i.title(),
        status: i.status,
        paid: i.isPaid(),
        paidKind: i.paidKind(),
        // Its own package (Simple Card, Premium…), and an upgrade waiting for payment
        plan: i.plan || (!i.isPaid() ? null : i.printed ? "printed" : i.paidKind() === "premium" ? "premium" : "free"), // a draft with no package: none yet
        publishedAt: i.publishedAt || null,
        // Live for 2 months or more: worth a look (one paid invitation reused for several events?)
        liveLong: i.status === "published" && Boolean(i.publishedAt) && Date.now() - new Date(i.publishedAt).getTime() >= LONG_LIVE_MS,
        requestedPlan: i.requestedPlan || null,
        requestedDesign: i.requestedPlan && i.requestedDesign?.key ? { name: i.requestedDesign.name, rsvpDeadline: i.requestedDesign.rsvpDeadline || "" } : null,
        printed: Boolean(i.printed),
        // Printed Cards: the guests paid for, and a count asked for with its price (an unpaid
        // request is the whole package; more guests on paid cards are Rs. 20 each)
        ...(i.printed && (() => {
            const paid = i.plan === "printed" || i.isPaid();
            const guests = paid ? printedGuestsOf(i) : null;
            const asked = i.requestedPlan === "printed" ? i.requestedPrintedGuests || PRINTED.included : null;
            return {
                printedGuests: guests,
                requestedPrintedGuests: asked,
                requestedPrintedPrice: asked ? (paid ? PRINTED.perExtra * Math.max(0, asked - guests) : printedPrice(asked)) : null,
            };
        })()),
        eventDate: i.eventDate,
        onlineUntil: i.onlineUntil(),
        ended: i.hasEnded(),
        // After publishing: what changed (newest first), and the one-off unlocks
        changes: (i.changeLog || []).slice(-20).reverse().map((c) => ({ at: c.at, field: c.field, from: c.from, to: c.to })),
        namesUnlocked: Boolean(i.namesUnlocked),
        datesUnlocked: Boolean(i.datesUnlocked),
    };
}

// GET /api/admin/invitations?q=&page=&limit=&changed=1 — published (paid) invitations, newest
// first, with what changed after publishing. q matches the names or the owner's name / email.
async function listInvitations(req, res) {
    const q = str(req.query?.q).slice(0, 100);
    const limit = PAGE_SIZES.includes(Number(req.query?.limit)) ? Number(req.query.limit) : 20;
    const filter = { status: { $ne: "archived" }, $or: [{ creditUsed: true }, { publishedAt: { $ne: null } }] };
    if (req.query?.changed === "1") filter["changeLog.0"] = { $exists: true };
    // Published free cards (not upgraded), and invitations live for 2 months or more
    if (req.query?.free === "1") Object.assign(filter, { creditKind: "free", plan: { $exists: false } });
    if (req.query?.long === "1") Object.assign(filter, { status: "published", publishedAt: { $lte: new Date(Date.now() - LONG_LIVE_MS) } });
    if (q) {
        const rx = { $regex: escapeRegex(q), $options: "i" };
        const owners = await User.find({ $or: [{ name: rx }, { email: rx }] }).select("_id");
        filter.$and = [{ $or: [{ owner: { $in: owners.map((u) => u._id) } }, ...["partnerOne", "partnerTwo", "celebrant", "companyName", "eventTitle"].map((f) => ({ [f]: rx }))] }];
    }
    const total = await Invitation.countDocuments(filter);
    const pages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(pages, Math.max(1, parseInt(req.query?.page, 10) || 1));
    const list = await Invitation.find(filter)
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit);
    const owners = new Map((await User.find({ _id: { $in: list.map((i) => i.owner) } }).select("name email")).map((u) => [String(u._id), u]));
    const dupes = await freeCardDuplicates();
    res.json({
        success: true,
        invitations: list.map((i) => {
            const o = owners.get(String(i.owner));
            const others = i.creditKind === "free" && !i.plan ? (dupes.get(dupKey(i)) || []).filter((x) => String(x.owner) !== String(i.owner)) : [];
            return {
                ...invitationSummary(i),
                changeCount: (i.changeLog || []).length,
                owner: o ? { name: o.name, email: o.email } : null,
                // The same names and date as a free card in another account: maybe one couple with several accounts
                possibleDuplicate: others.length ? { accounts: new Set(others.map((x) => String(x.owner))).size } : null,
            };
        }),
        page,
        pages,
        total,
        limit,
        ...(await freeCardStats()),
    });
}

// ---- free cards: spotting one couple using several accounts ----

const normName = (s) => String(s || "").normalize("NFC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
// Names (in any order) and date: "amaya|nuwan|2026-12-20"
const dupKey = (i) => [...[i.partnerOne, i.partnerTwo, i.celebrant, i.companyName, i.eventTitle].map(normName).filter(Boolean).sort(), i.eventDate || ""].join("|");

// Published free cards grouped by names and date (only groups from more than one account)
async function freeCardDuplicates() {
    const cards = await Invitation.find({ creditKind: "free", plan: { $exists: false }, status: { $ne: "archived" } }).select("owner partnerOne partnerTwo celebrant companyName eventTitle eventDate");
    const groups = new Map();
    for (const c of cards) {
        const key = dupKey(c);
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(c);
    }
    for (const [key, list] of groups) if (new Set(list.map((c) => String(c.owner))).size < 2) groups.delete(key);
    return groups;
}

// Accounts that have only ever published free cards (nothing paid): in total and new this week.
// Many new ones in a week can mean someone is making accounts to get free cards.
async function freeCardStats() {
    const paidOwners = new Set((await Invitation.distinct("owner", { $or: [{ plan: { $exists: true, $ne: null } }, { creditKind: { $in: ["premium", "printed"] } }] })).map(String));
    const freeOwners = (await Invitation.distinct("owner", { creditKind: "free" })).map(String).filter((id) => !paidOwners.has(id));
    const weekAgo = new Date(Date.now() - 7 * 86400000);
    const newThisWeek = await User.countDocuments({ _id: { $in: freeOwners }, createdAt: { $gte: weekAgo } });
    const dupes = await freeCardDuplicates();
    return {
        freeOnly: { total: freeOwners.length, newThisWeek, alert: newThisWeek >= FREE_ALERT_WEEK(), alertAt: FREE_ALERT_WEEK() },
        possibleDuplicates: [...dupes.values()].reduce((n, list) => n + list.length, 0),
        liveLong: await Invitation.countDocuments({ status: "published", publishedAt: { $lte: new Date(Date.now() - LONG_LIVE_MS) } }),
    };
}

// PATCH /api/admin/invitations/:id  { namesUnlocked?, datesUnlocked?, printedGuests? }
// Lets a couple make one real name change, or move an ended event's date (it locks again after)
async function updateInvitationLocks(req, res) {
    if (!mongoose.isValidObjectId(req.params.id)) throw new AppError(404, "Invitation not found.");
    const invitation = await Invitation.findById(req.params.id);
    if (!invitation) throw new AppError(404, "Invitation not found.");
    for (const key of ["namesUnlocked", "datesUnlocked"]) {
        if (key in (req.body || {})) {
            if (typeof req.body[key] !== "boolean") throw new AppError(400, `${key} must be true or false.`);
            invitation[key] = req.body[key];
        }
    }
    // Printed Cards: the guests paid for (e.g. they paid for more by bank transfer)
    if ("printedGuests" in (req.body || {})) {
        if (!invitation.printed) throw new AppError(400, "Only printed cards have a guest count.", undefined, "not_printed");
        const guests = printedGuestsFrom(req.body.printedGuests);
        if (!guests) throw new AppError(400, `Choose from ${PRINTED.included} to ${PRINTED.max} guests.`, { printedGuests: `${PRINTED.included} to ${PRINTED.max}.` });
        invitation.printedGuests = guests;
        // A request for this many (or fewer) is settled by it
        if (invitation.requestedPlan === "printed" && (invitation.requestedPrintedGuests || 0) <= guests && (invitation.plan === "printed" || invitation.isPaid())) {
            invitation.requestedPlan = undefined;
            invitation.requestedPrintedGuests = undefined;
        }
    }
    await invitation.save();
    res.json({ success: true, invitation: invitationSummary(invitation) });
}

async function accountJSON(user, invitations, customs = []) {
    const mine = invitations.filter((i) => String(i.owner) === String(user._id));
    const email = String(user.email).toLowerCase();
    const paid = mine.filter((i) => i.isPaid());
    return {
        ...user.toPublicJSON(),
        disabled: user.disabled,
        freeCredits: user.freeCredits || 0,
        credits: creditsOf(user), // paid invitations still to publish, per package
        keepAccess: user.keepAccess,
        status: await accountStatus(user, paid),
        drafts: mine.filter((i) => !i.isPaid()).length,
        customDesigns: customs.filter((t) => t.reservedFor === email && !t.releasedAt).map((t) => ({ key: t.key, name: t.name })),
        // Published ones, and drafts with a package bought or asked for
        invitations: mine.filter((i) => i.isPaid() || i.plan || i.requestedPlan).map(invitationSummary),
    };
}

const PAGE_SIZES = [10, 20, 50];

// GET /api/admin/users?q=amaya&page=2&limit=20&waiting=1 — newest first, one page at a time.
// waiting=1: only accounts whose chosen package is waiting for payment
async function listAccounts(req, res) {
    const q = str(req.query?.q).slice(0, 100);
    const filter = q ? { $or: [{ name: { $regex: escapeRegex(q), $options: "i" } }, { email: { $regex: escapeRegex(q), $options: "i" } }] } : {};
    if (req.query?.waiting === "1") {
        const upgrading = await Invitation.distinct("owner", { requestedPlan: { $in: [...PAID, "printed"] }, status: { $ne: "archived" } });
        Object.assign(filter, { $and: [...(filter.$or ? [{ $or: filter.$or }] : []), { _id: { $in: upgrading } }] });
        delete filter.$or;
    }
    const limit = PAGE_SIZES.includes(Number(req.query?.limit)) ? Number(req.query.limit) : 20;
    const total = await User.countDocuments(filter);
    const pages = Math.max(1, Math.ceil(total / limit));
    const page = Math.min(pages, Math.max(1, parseInt(req.query?.page, 10) || 1));
    const users = await User.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit);
    const invitations = await Invitation.find({ owner: { $in: users.map((u) => u._id) }, status: { $ne: "archived" } }).select(
        "owner partnerOne partnerTwo celebrant age companyName eventTitle eventType status eventDate ceremonies timeZone creditUsed creditKind plan requestedPlan requestedDesign publishedAt printed printedGuests requestedPrintedGuests oldLimits changeLog namesUnlocked datesUnlocked"
    );
    const customs = await Template.find({ reservedFor: { $in: users.map((u) => String(u.email).toLowerCase()) } });
    res.json({
        success: true,
        users: await Promise.all(users.map((u) => accountJSON(u, invitations, customs))),
        page,
        pages,
        total,
        limit,
        waiting: (await Invitation.distinct("owner", { requestedPlan: { $in: [...PAID, "printed"] }, status: { $ne: "archived" } })).length,
        lockAfterEvent: process.env.LOCK_AFTER_EVENT === "true", // accounts close after their event
    });
}

function escapeRegex(s) {
    return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// POST /api/admin/users  { name, email, password, plan, credits? }
// Credits default to the package's: Premium 1, Premium Plus and Signature 2.
async function createUserAccount(req, res) {
    const name = str(req.body?.name);
    const email = str(req.body?.email).toLowerCase();
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    checkNewAccount({ name, email, password });
    const plan = planFrom(req.body?.plan ?? "free");
    const credits = creditsFrom(req.body?.credits ?? 0);
    const printedCredits = "printedCredits" in (req.body || {}) ? creditsFrom(req.body.printedCredits) : 0;
    // Only Simple Card comes with the free card: a paid package has its own invitation (free designs
    // use it too), and Printed Cards are paper only
    // Every account has its free card (packages are bought per invitation)
    const freeCredits = "freeCredits" in (req.body || {}) ? creditsFrom(req.body.freeCredits) : 1;
    // A paid package's invitations are at that package; a Simple Card account given credits by
    // hand gets Premium ones
    const user = await createAccount({ name, email, password, publishCredits: 0, freeCredits, printedCredits, plan, credits: { [PAID.includes(plan) ? plan : "premium"]: credits } });
    res.status(201).json({ success: true, user: await accountJSON(user, []) });
}

// PATCH /api/admin/users/:id  { plan?, credits?, freeCredits?, printedCredits?, disabled?, keepAccess?, password?, name? }
async function updateUserAccount(req, res) {
    if (!mongoose.isValidObjectId(req.params.id)) throw new AppError(404, "Account not found.");
    const user = await User.findById(req.params.id);
    if (!user) throw new AppError(404, "Account not found.");
    const self = String(user._id) === String(req.user._id);
    const body = req.body || {};

    const wasPaid = PLANS.includes(user.plan) && user.plan !== "free";
    if ("plan" in body) user.plan = planFrom(body.plan);
    // From free to a paid package: the package's invitation replaces the free card (unless the
    // free card is set in the same request)
    if (!wasPaid && user.plan && user.plan !== "free" && !("freeCredits" in body)) user.freeCredits = 0;
    // Giving a paid package or Printed Cards by hand also settles the package they asked for
    if ((user.plan && user.plan !== "free") || ("printedCredits" in body && Number(body.printedCredits) > 0)) user.requestedPlan = undefined;
    // `credits`: paid invitations at the account's package (as before); `levelCredits`: per package
    if ("credits" in body) {
        const at = PAID.includes(user.plan) ? user.plan : "premium";
        user.publishCredits = 0;
        user.credits = { ...creditsOf({ credits: user.credits }), [at]: creditsFrom(body.credits) };
    }
    if (body.levelCredits && typeof body.levelCredits === "object") {
        const next = creditsOf({ credits: user.credits, publishCredits: user.publishCredits, plan: user.plan });
        for (const p of PAID) if (p in body.levelCredits) next[p] = creditsFrom(body.levelCredits[p]);
        user.publishCredits = 0;
        user.credits = next;
    }
    if ("freeCredits" in body) user.freeCredits = creditsFrom(body.freeCredits);
    if ("printedCredits" in body) {
        const firstPrinted = !user.printedMember && !(user.printedCredits > 0);
        user.printedCredits = creditsFrom(body.printedCredits);
        if (user.printedCredits > 0) {
            // Becoming a Printed Cards account: paper cards only, so the unused free card goes
            // (unless the free card is set in the same request)
            if (firstPrinted && !("freeCredits" in body)) user.freeCredits = 0;
            user.printedMember = true;
        }
    }
    if ("disabled" in body) {
        if (typeof body.disabled !== "boolean") throw new AppError(400, "disabled must be true or false.");
        if (self && body.disabled) throw new AppError(400, "You can't turn off your own account.");
        user.disabled = body.disabled;
    }
    if ("keepAccess" in body) {
        if (typeof body.keepAccess !== "boolean") throw new AppError(400, "keepAccess must be true or false.");
        user.keepAccess = body.keepAccess;
    }
    if ("name" in body) {
        const name = str(body.name);
        if (!name || name.length > 100) throw new AppError(400, "Name must be 1 to 100 characters.", { name: "1 to 100 characters." });
        user.name = name;
    }
    if ("password" in body) {
        const password = typeof body.password === "string" ? body.password : "";
        if (password.length < 8 || password.length > 128) throw new AppError(400, "Password must be 8 to 128 characters.", { password: "8 to 128 characters." });
        user.passwordHash = await bcrypt.hash(password, 12);
        user.passwordChangedAt = new Date(Date.now() - 1000); // signs out the account's other sessions
    }
    await user.save();

    const invitations = await Invitation.find({ owner: user._id, status: { $ne: "archived" } }).select(
        "owner partnerOne partnerTwo celebrant age companyName eventTitle eventType status eventDate ceremonies timeZone creditUsed creditKind plan requestedPlan requestedDesign publishedAt printed printedGuests requestedPrintedGuests oldLimits changeLog namesUnlocked datesUnlocked"
    );
    const customs = await Template.find({ reservedFor: String(user.email).toLowerCase() });
    res.json({ success: true, user: await accountJSON(user, invitations, customs) });
}

// POST /api/admin/users/:id/activate — the couple paid for the package they chose at sign-up:
// set it and add its credit (Premium / Premium Plus / Signature: 1 Premium invitation; Printed
// Cards: 1 printed-cards invitation, and no free online card)
async function activateAccount(req, res) {
    if (!mongoose.isValidObjectId(req.params.id)) throw new AppError(404, "Account not found.");
    const user = await User.findById(req.params.id);
    if (!user) throw new AppError(404, "Account not found.");
    const wanted = user.requestedPlan;
    if (!wanted) throw new AppError(400, "This account isn't waiting for a package.", undefined, "not_waiting");
    if (wanted === "printed") {
        user.printedCredits = (user.printedCredits || 0) + 1;
        user.printedMember = true;
        user.freeCredits = 0;
    } else {
        // One more invitation at that package. The account's badge shows its best package; each
        // invitation keeps its own (an earlier Premium invitation stays Premium)
        user.plan = higher(PLANS.includes(user.plan) ? user.plan : "free", wanted);
        user.credits = { ...creditsOf({ credits: user.credits }), [wanted]: (creditsOf({ credits: user.credits })[wanted] || 0) + PLAN_CREDITS[wanted] };
        user.freeCredits = 0; // one invitation with the package: free designs use it too
    }
    user.requestedPlan = undefined;
    await user.save();
    const invitations = await Invitation.find({ owner: user._id, status: { $ne: "archived" } }).select(
        "owner partnerOne partnerTwo celebrant age companyName eventTitle eventType status eventDate ceremonies timeZone creditUsed creditKind plan requestedPlan requestedDesign publishedAt printed printedGuests requestedPrintedGuests oldLimits changeLog namesUnlocked datesUnlocked"
    );
    const customs = await Template.find({ reservedFor: String(user.email).toLowerCase() });
    res.json({ success: true, user: await accountJSON(user, invitations, customs) });
}

// POST /api/admin/invitations/:id/upgrade — the couple paid to upgrade this invitation: it moves
// to the package they asked for straight away (also while live). Only this invitation changes.
async function activateUpgrade(req, res) {
    const invitation = await findInvitation(req.params.id);
    const wanted = invitation.requestedPlan;
    if (![...PAID, "printed"].includes(wanted)) throw new AppError(400, "This invitation isn't waiting for an upgrade.", undefined, "not_waiting");
    await switchOnPackage(invitation, wanted);
    res.json({ success: true, invitation: invitationSummary(invitation), message: wanted === "printed" ? `${NAMES.printed} activated for ${invitation.printedGuests} guests.` : `${NAMES[wanted]} activated.` });
}

async function findInvitation(id) {
    if (!mongoose.isValidObjectId(id)) throw new AppError(404, "Invitation not found.");
    const invitation = await Invitation.findById(id);
    if (!invitation || invitation.status === "archived") throw new AppError(404, "Invitation not found.");
    return invitation;
}

// Switches a paid package on for one invitation (the couple has paid): its package, and the
// Premium design they asked for, if any. Upgrading the free invitation (published with the free
// card) gives the account's free card back.
async function switchOnPackage(invitation, wanted, printedGuests) {
    const wasFreeCard = invitation.paidKind() === "free";
    if (wanted === "printed") {
        // The guests they asked for (or the admin chose), never fewer than they already had
        const asked = printedGuests || (invitation.requestedPlan === "printed" ? invitation.requestedPrintedGuests : null) || PRINTED.included;
        const had = invitation.plan === "printed" || invitation.isPaid() ? printedGuestsOf(invitation) : PRINTED.included;
        invitation.printedGuests = Math.max(asked, had);
        invitation.requestedPrintedGuests = undefined;
    }
    invitation.plan = wanted;
    if (invitation.isPaid()) invitation.creditKind = wanted === "printed" ? "printed" : "premium";
    // The Premium design they chose switches in now, with its reply-by date (a date that has passed
    // meanwhile is left empty: replies stay open until the event, and the couple is asked for a new one).
    // Only when this is the package they asked for.
    const design = invitation.requestedPlan === wanted ? invitation.requestedDesign : null;
    if (design?.key) {
        const template = await Template.findOne({ key: design.key, status: "published" });
        if (template) {
            invitation.template = template;
            invitation.templateKey = template.key;
            invitation.templateVersion = template.version;
            const today = new Date().toISOString().slice(0, 10);
            if (design.rsvpDeadline && design.rsvpDeadline >= today) invitation.rsvpDeadline = design.rsvpDeadline;
        }
    }
    invitation.requestedPlan = undefined;
    invitation.requestedDesign = undefined;
    await invitation.save();
    if (wasFreeCard) await User.updateOne({ _id: invitation.owner }, { $max: { freeCredits: 1 } });
}

// ---- Giving a package (the couple paid before asking for it) ----

// The packages an invitation can be given: higher online packages, or Printed Cards for unpaid printed cards
function packagesFor(invitation, owner) {
    if (invitation.hasEnded()) return [];
    if (invitation.printed) return invitation.plan === "printed" || invitation.isPaid() ? [] : ["printed"];
    const current = invitationPlan(invitation, owner);
    return PAID.filter((p) => rank(p) > rank(current));
}

// GET /api/admin/users/:id/invitations — every invitation of one account (drafts too), with its
// package and the packages it can be given
async function accountInvitations(req, res) {
    if (!mongoose.isValidObjectId(req.params.id)) throw new AppError(404, "Account not found.");
    const owner = await User.findById(req.params.id);
    if (!owner) throw new AppError(404, "Account not found.");
    const invitations = await Invitation.find({ owner: owner._id, status: { $ne: "archived" } })
        .populate("template", "name tier custom reservedFor releasedAt")
        .sort({ createdAt: -1 });
    res.json({
        success: true,
        account: { id: owner._id.toString(), name: owner.name, email: owner.email },
        invitations: invitations.map((i) => ({
            ...invitationSummary(i),
            design: i.template?.name || i.templateKey,
            madeForYou: Boolean(i.template?.isReserved?.()), // their custom design: Signature
            freeDesign: i.template?.tier === "free",
            package: invitationPlan(i, owner),
            canGive: packagesFor(i, owner),
        })),
    });
}

// POST /api/admin/users/:id/delete  { confirmEmail } — deletes a couple's account for good: the
// account, its invitations, guests and uploaded files (photos, logos, own songs). For a couple who
// asks to be removed, or test accounts. Admin accounts (and your own) can't be deleted here, and the
// admin types the account's email to confirm. Can't be undone.
async function deleteUserAccount(req, res) {
    if (!mongoose.isValidObjectId(req.params.id)) throw new AppError(404, "Account not found.");
    const user = await User.findById(req.params.id);
    if (!user) throw new AppError(404, "Account not found.");
    if (user.role === "admin" || user._id.equals(req.user._id)) throw new AppError(400, "Admin accounts can't be deleted here.", undefined, "admin_account");
    const typed = String(req.body?.confirmEmail || "").trim().toLowerCase();
    if (typed !== user.email) throw new AppError(400, "Type the account's email exactly to confirm.", { confirmEmail: "Doesn't match this account's email." }, "confirm_email");

    const invitations = await Invitation.find({ owner: user._id }).select("photos logo customMusic");
    const files = invitations.flatMap((inv) => [
        ...(inv.photos || []).map((p) => [p.publicId, "image"]),
        ...(inv.logo?.publicId ? [[inv.logo.publicId, "image"]] : []),
        ...(inv.customMusic?.publicId ? [[inv.customMusic.publicId, "video"]] : []), // Cloudinary keeps audio as "video"
    ]).filter(([id]) => id);
    let filesRemoved = 0;
    for (const [publicId, type] of files) {
        await cloudinary
            .deleteResource(publicId, type)
            .then(() => (filesRemoved += 1))
            .catch((err) => console.warn(`Couldn't remove file ${publicId}: ${err.message}`));
    }
    const guests = await Guest.deleteMany({ owner: user._id });
    const invs = await Invitation.deleteMany({ owner: user._id });
    // A custom design given to them goes back to waiting for a couple
    await Template.updateMany({ reservedFor: user.email, releasedAt: null }, { $unset: { reservedFor: 1 } });
    await User.deleteOne({ _id: user._id });
    res.json({
        success: true,
        removed: { email: user.email, invitations: invs.deletedCount, guests: guests.deletedCount, files: filesRemoved },
        message: `Deleted ${user.email}: ${invs.deletedCount} invitation(s), ${guests.deletedCount} guest(s), ${filesRemoved} file(s).`,
    });
}

// POST /api/admin/users/:id/invitations  { plan, eventType } — the couple paid for another card
// and hasn't started it yet: make a new, empty draft in their account with that package already on.
// The package still belongs to this one invitation (no loose credit on the account).
// plan "none": no package yet — the draft shows the "Sample" watermark and can't be published
// until a package is given (a custom design waiting for its final payment).
// It starts with the couple's own custom design if they have one, otherwise the first Premium
// design for the occasion; the couple can switch design in the editor.
const ONLINE_EVENT_FIXED = ["birthday", "corporate", "christmas"]; // designs made for one occasion
async function newInvitationWithPackage(req, res) {
    if (!mongoose.isValidObjectId(req.params.id)) throw new AppError(404, "Account not found.");
    const owner = await User.findById(req.params.id);
    if (!owner) throw new AppError(404, "Account not found.");
    if (owner.role === "admin") throw new AppError(400, "Admins don't need a package.", undefined, "admin_account");
    const plan = req.body?.plan;
    if (plan !== "none" && !PAID.includes(plan)) throw new AppError(400, `Choose ${PAID.map((p) => NAMES[p]).join(", ")}, or no package yet.`, { plan: "Choose a package." }, "bad_plan");
    const eventType = req.body?.eventType || "wedding";
    if (!Template.EVENT_TYPES.includes(eventType)) throw new AppError(400, "Choose the type of event.", { eventType: "Choose the type of event." });

    const designTypes = ONLINE_EVENT_FIXED.includes(eventType) ? [eventType] : Template.COUPLE_OCCASIONS;
    const candidates = await Template.find({ status: "published", eventType: { $in: designTypes } }).sort({ createdAt: 1 });
    const visible = candidates.filter((t) => t.isVisibleTo(owner));
    const theirOwn = visible.find((t) => t.isReserved() && t.reservedFor === String(owner.email).toLowerCase());
    const template = theirOwn || visible.find((t) => t.tier !== "free" && !t.isReserved()) || visible.find((t) => !t.isReserved()) || visible[0];
    if (!template) throw new AppError(400, "There's no design for this type of event yet.", { eventType: "No design yet." });

    const invitation = await Invitation.create({
        owner: owner._id,
        template: template._id,
        templateKey: template.key,
        templateVersion: template.version,
        eventType,
        ...(plan !== "none" && { plan }),
        status: "draft",
    });
    invitation.template = template;
    res.status(201).json({
        success: true,
        invitation: { ...invitationSummary(invitation), design: template.name, freeDesign: template.tier === "free", package: invitationPlan(invitation, owner), canGive: packagesFor(invitation, owner) },
        message: plan === "none" ? `New invitation (no package yet) added to ${owner.name}'s dashboard.` : `New ${NAMES[plan]} invitation added to ${owner.name}'s dashboard.`,
    });
}

// POST /api/admin/invitations/:id/package  { plan } — the couple paid for a package without asking
// for it on their dashboard: switch it on for this invitation now (same as activating their request)
async function givePackage(req, res) {
    const invitation = await findInvitation(req.params.id);
    const owner = await User.findById(invitation.owner);
    const plan = req.body?.plan;
    const allowed = packagesFor(invitation, owner);
    if (invitation.hasEnded()) throw new AppError(400, "This event has already taken place.", undefined, "finished");
    let guests;
    if (plan === "printed" && req.body?.guests !== undefined) {
        guests = printedGuestsFrom(req.body.guests);
        if (!guests) throw new AppError(400, `Choose from ${PRINTED.included} to ${PRINTED.max} guests.`, { guests: `${PRINTED.included} to ${PRINTED.max}.` });
    }
    if (!allowed.includes(plan)) {
        throw new AppError(400, allowed.length ? `Choose ${allowed.map((p) => NAMES[p]).join(" or ")}.` : "This invitation already has its package.", { plan: "Choose a higher package." }, "bad_plan");
    }
    await switchOnPackage(invitation, plan, guests);
    res.json({ success: true, invitation: { ...invitationSummary(invitation), package: plan, canGive: packagesFor(invitation, owner) }, message: `${NAMES[plan]} switched on.` });
}

// ---- Signature custom designs ----

async function customDesignJSON(t) {
    const owner = t.reservedFor ? await User.findOne({ email: t.reservedFor }) : null;
    const used = owner ? await Invitation.find({ owner: owner._id, templateKey: t.key, status: { $ne: "archived" } }) : [];
    const live = used.find((i) => i.isPaid());
    return {
        key: t.key,
        name: t.name,
        tier: t.tier,
        status: t.releasedAt ? "collection" : t.reservedFor ? "private" : "unassigned",
        reservedFor: t.reservedFor || "",
        ownerName: owner?.name || "",
        releasedAt: t.releasedAt || null,
        keepPrivate: Boolean(t.keepPrivate),
        // how the couple is using it
        invitation: live ? { status: live.status, ended: live.hasEnded(), onlineUntil: live.onlineUntil() } : used.length ? { status: "draft" } : null,
    };
}

// GET /api/admin/custom-designs — designs made for one couple (custom: true), newest first
async function listCustomDesigns(req, res) {
    await releaseFinishedDesigns({ force: true });
    const templates = await Template.find({ $or: [{ custom: true }, { reservedFor: { $exists: true, $nin: [null, ""] } }] }).sort({ createdAt: -1 });
    res.json({ success: true, designs: await Promise.all(templates.map(customDesignJSON)) });
}

// PATCH /api/admin/custom-designs/:key  { reservedFor: "email" | "" } or { release: true }
//  • reservedFor: give the design to that couple's account (only they can see and use it)
//  • release: add it to the collection for everyone now (it also happens by itself once the
//    couple's event is over)
async function updateCustomDesign(req, res) {
    const template = await Template.findOne({ key: String(req.params.key) });
    if (!template || !(template.custom || template.reservedFor)) throw new AppError(404, "Custom design not found.");
    const body = req.body || {};

    let draft = null;
    if ("reservedFor" in body) {
        if (template.releasedAt) throw new AppError(400, "This design is already in the collection.");
        const email = str(body.reservedFor).toLowerCase();
        let owner = null;
        if (email) {
            owner = await User.findOne({ email });
            if (!owner) throw new AppError(400, "No account uses this email. Ask the couple to sign up first, or create their account above.", { reservedFor: "No account with this email." });
            if (owner.role === "admin") throw new AppError(400, "Choose a couple's account, not an admin account.", { reservedFor: "This is an admin account." });
        }
        const before = template.reservedFor;
        template.reservedFor = email || undefined;
        // Taken away from a couple: their unpublished drafts with it move to a regular design
        if (before && before !== email) await moveDraftsOffDesign(before, template);
        // Given to a couple: their draft with it, ready on their dashboard (no package yet: it shows
        // the watermark until the admin gives it Signature after the final payment)
        if (owner && body.createDraft !== false) {
            await template.save();
            draft = await draftWithDesign(owner, template);
        }
    }
    if ("keepPrivate" in body) template.keepPrivate = body.keepPrivate === true;
    if (body.release === true) {
        if (template.keepPrivate) throw new AppError(400, "This design is kept private. Turn off “Keep private” first.", undefined, "kept_private");
        template.releasedAt = new Date();
    }
    await template.save();
    res.json({ success: true, design: await customDesignJSON(template), ...(draft && { draft: { id: draft.invitation._id.toString(), created: draft.created } }) });
}

// The couple's draft with their custom design: their existing one (not archived), or a new empty one
async function draftWithDesign(owner, template) {
    const existing = await Invitation.findOne({ owner: owner._id, templateKey: template.key, status: { $ne: "archived" } });
    if (existing) return { invitation: existing, created: false };
    const draft = await Invitation.create({
        owner: owner._id,
        template: template._id,
        templateKey: template.key,
        templateVersion: template.version,
        eventType: template.eventType || "wedding",
        status: "draft",
    });
    return { invitation: draft, created: true };
}

// Drafts (never published) of the couple a design was taken from, switched to the first regular
// Premium design for the occasion; their details stay. Published invitations keep their design.
async function moveDraftsOffDesign(email, template) {
    const owner = await User.findOne({ email });
    if (!owner) return;
    const drafts = await Invitation.find({ owner: owner._id, templateKey: template.key, publishedAt: null, status: { $in: ["draft", "unpublished"] } });
    if (!drafts.length) return;
    const types = ["birthday", "corporate", "christmas"].includes(template.eventType) ? [template.eventType] : Template.COUPLE_OCCASIONS;
    const regular = (await Template.find({ status: "published", eventType: { $in: types } }).sort({ createdAt: 1 })).filter((t) => !t.isReserved());
    const next = regular.find((t) => t.tier !== "free") || regular[0];
    if (!next) return;
    for (const d of drafts) {
        d.template = next._id;
        d.templateKey = next.key;
        d.templateVersion = next.version;
        await d.save();
    }
}

// A readable random password for new accounts: 3 groups of letters/digits, e.g. "k7dp-qm4x-2hwa"
function suggestPassword() {
    const alphabet = "abcdefghjkmnpqrstuvwxyz23456789";
    const bytes = crypto.randomBytes(12);
    let out = "";
    for (let i = 0; i < 12; i++) out += alphabet[bytes[i] % alphabet.length] + (i % 4 === 3 && i < 11 ? "-" : "");
    return out;
}

// GET /api/admin/password-suggestion
function passwordSuggestion(req, res) {
    res.json({ success: true, password: suggestPassword() });
}

module.exports = {
    activateUpgrade,
    accountInvitations,
    givePackage,
    newInvitationWithPackage,
    deleteUserAccount,
    activateAccount, listInvitations, updateInvitationLocks, PLAN_CREDITS, listCustomDesigns, updateCustomDesign, listAccounts, createUserAccount, updateUserAccount, passwordSuggestion };
