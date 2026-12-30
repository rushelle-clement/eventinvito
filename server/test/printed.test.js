// The Printed Cards package: paper cards only, guests reply with the QR code (no online invitation).
const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startDb, stopDb, api, auth, registerUser, colomboDay, models } = require("./helpers");

describe("Printed Cards package", () => {
    let couple;
    let id;
    let code;

    before(async () => {
        await startDb();
        couple = await registerUser("Printed couple", { plan: "free" });
        await models.User.updateOne({ email: couple.email }, { $set: { printedCredits: 1, publishCredits: 0 } });
    });
    after(stopDb);

    const details = { partnerOne: "Amaya", partnerTwo: "Nuwan", eventDate: colomboDay(60), eventTime: "16:00", venueName: "Cinnamon Grand", rsvpDeadline: colomboDay(40) };
    const create = (token, body) => api().post("/api/invitations").set(auth(token)).send(body);

    it("starts a printed-cards invitation with its QR code already on", async () => {
        const res = await create(couple.token, { printed: true, eventType: "wedding" });
        assert.equal(res.status, 201);
        const inv = res.body.invitation;
        assert.equal(inv.printed, true);
        assert.equal(inv.qr.enabled, true);
        assert.ok(inv.qr.code);
        assert.equal(inv.limits.plan, "printed");
        assert.equal(inv.limits.planName, "Printed Cards");
        assert.equal(inv.limits.guests, 75); // 75 included; more at Rs. 20 each
        assert.equal(inv.limits.onlineCards, false);
        assert.equal(inv.limits.qrRsvp, true);
        id = inv.id;
        code = inv.qr.code;
        assert.equal((await create(couple.token, { printed: true, eventType: "party" })).status, 400);
    });

    it("can be started by anyone, and is paid per invitation (one QR code each)", async () => {
        const free = await registerUser("No package", { plan: "free" });
        const started = await create(free.token, { printed: true, eventType: "wedding" });
        assert.equal(started.status, 201, "drafts are free");
        const pid = started.body.invitation.id;
        await api().patch(`/api/invitations/${pid}`).set(auth(free.token)).send(details);
        const unpaid = await api().post(`/api/invitations/${pid}/publish`).set(auth(free.token));
        assert.equal(unpaid.status, 403);
        assert.equal(unpaid.body.code, "needs_printed");
        // Asking for an online package is refused: Printed Cards isn't upgraded
        assert.equal((await api().post(`/api/invitations/${pid}/upgrade`).set(auth(free.token)).send({ plan: "plus" })).body.code, "printed_only");
        // Paying for these printed cards: asked, then activated by the admin
        const asked = await api().post(`/api/invitations/${pid}/upgrade`).set(auth(free.token)).send({ plan: "printed" });
        assert.equal(asked.body.invitation.requestedPlan, "printed");
        const admin = await registerUser("Admin", { plan: null });
        await models.User.updateOne({ email: admin.email }, { $set: { role: "admin" } });
        assert.equal((await api().post(`/api/admin/invitations/${pid}/upgrade`).set(auth(admin.token))).status, 200);
        const pub = await api().post(`/api/invitations/${pid}/publish`).set(auth(free.token));
        assert.equal(pub.status, 200);
        assert.equal(pub.body.invitation.paidKind, "printed");
        assert.equal(pub.body.user.freeCredits, 1, "the free card isn't touched");
    });

    it("printed cards can sit next to any other invitations (free card or Premium)", async () => {
        const c = await registerUser("Both", { plan: null });
        const admin = await registerUser("Admin2", { plan: null });
        await models.User.updateOne({ email: admin.email }, { $set: { role: "admin" } });
        const printed = (await create(c.token, { printed: true, eventType: "wedding" })).body.invitation.id;
        await api().patch(`/api/invitations/${printed}`).set(auth(c.token)).send(details);
        await api().post(`/api/invitations/${printed}/upgrade`).set(auth(c.token)).send({ plan: "printed" });
        await api().post(`/api/admin/invitations/${printed}/upgrade`).set(auth(admin.token));
        assert.equal((await api().post(`/api/invitations/${printed}/publish`).set(auth(c.token))).status, 200);

        // The free card (online) next to printed cards: fine
        const online = (await create(c.token, { templateKey: "ivory-classic" })).body.invitation.id;
        await api().patch(`/api/invitations/${online}`).set(auth(c.token)).send({ ...details, address: "77 Galle Road" });
        const free = await api().post(`/api/invitations/${online}/publish`).set(auth(c.token));
        assert.equal(free.status, 200, JSON.stringify(free.body));

        // …and a second printed card after the online one: fine too
        const printed2 = (await create(c.token, { printed: true, eventType: "wedding" })).body.invitation.id;
        await api().patch(`/api/invitations/${printed2}`).set(auth(c.token)).send(details);
        await api().post(`/api/invitations/${printed2}/upgrade`).set(auth(c.token)).send({ plan: "printed" });
        await api().post(`/api/admin/invitations/${printed2}/upgrade`).set(auth(admin.token));
        // paid for: the QR code can be downloaded before publishing
        const before = (await api().get(`/api/invitations/${printed2}`).set(auth(c.token))).body.invitation;
        assert.equal(before.qr.locked, false);
        assert.ok(before.qr.code);
        const second = await api().post(`/api/invitations/${printed2}/publish`).set(auth(c.token));
        assert.equal(second.status, 200, JSON.stringify(second.body));
    });

    it("needs a reply-by date and publishes with a printed-cards credit, not a Premium one", async () => {
        await api().patch(`/api/invitations/${id}`).set(auth(couple.token)).send({ ...details, rsvpDeadline: "" });
        const missing = await api().post(`/api/invitations/${id}/publish`).set(auth(couple.token));
        assert.equal(missing.status, 400);
        assert.ok(missing.body.errors.rsvpDeadline);

        await api().patch(`/api/invitations/${id}`).set(auth(couple.token)).send(details);
        const pub = await api().post(`/api/invitations/${id}/publish`).set(auth(couple.token));
        assert.equal(pub.status, 200);
        assert.equal(pub.body.user.printedCredits, 0);
        assert.equal(pub.body.invitation.paidKind, "printed");

        // A second one has no credit left
        const second = (await create(couple.token, { printed: true, eventType: "birthday" })).body.invitation.id;
        await api().patch(`/api/invitations/${second}`).set(auth(couple.token)).send({ celebrant: "Kavindi", age: 5, eventDate: colomboDay(30), eventTime: "10:00", venueName: "Home", rsvpDeadline: colomboDay(20) });
        const none = await api().post(`/api/invitations/${second}/publish`).set(auth(couple.token));
        assert.equal(none.status, 403);
        assert.equal(none.body.code, "needs_printed");

        // Unpublishing and publishing again is free
        await api().post(`/api/invitations/${id}/unpublish`).set(auth(couple.token));
        assert.equal((await api().post(`/api/invitations/${id}/publish`).set(auth(couple.token))).status, 200);
    });

    it("gives every guest a physical card, with no phone, and replies come by QR", async () => {
        const add = await api().post(`/api/invitations/${id}/guests`).set(auth(couple.token)).send({ name: "Amal Perera", displayName: "Amal Perera", phone: "0771234567", cardType: "online" });
        assert.equal(add.status, 201);
        assert.equal(add.body.guest.cardType, "physical");
        assert.equal(add.body.guest.phone, "");

        const edit = await api().patch(`/api/invitations/${id}/guests/${add.body.guest.id}`).set(auth(couple.token)).send({ cardType: "online", phone: "0771234567" });
        assert.equal(edit.body.guest.cardType, "physical");
        assert.equal(edit.body.guest.phone, "");

        const imp = await api().post(`/api/invitations/${id}/guests/import`).set(auth(couple.token)).send({ rows: [{ row: 2, name: "Kamala Fernando", displayName: "Kamala Fernando", phone: "0712345678" }], dryRun: false, cardType: "online" });
        assert.equal(imp.status, 200);
        assert.equal(imp.body.cardType, "physical");
        const saved = await models.Guest.findOne({ invitation: id, name: "Kamala Fernando" });
        assert.equal(saved.cardType, "physical");
        assert.equal(saved.phone, "");

        // The personal link doesn't open anything for printed cards
        const token = add.body.guest.link.split("/i/")[1];
        assert.equal((await api().get(`/api/invite/${token}`)).status, 404);

        const [m] = (await api().post(`/api/qr/${code}/find`).send({ name: "amal" })).body.matches;
        assert.equal((await api().post(`/api/qr/${code}/rsvp`).send({ guestId: m.id, response: "attending" })).status, 200);
    });

    it("allows 75 guests", async () => {
        const rows = Array.from({ length: 74 }, (_, i) => ({ row: i + 2, name: `Guest ${i + 1}`, displayName: `Guest ${i + 1}` }));
        const over = await api().post(`/api/invitations/${id}/guests/import`).set(auth(couple.token)).send({ rows, dryRun: true });
        assert.equal(over.status, 403);
        assert.equal(over.body.code, "guest_limit");
        assert.equal((await api().post(`/api/invitations/${id}/guests/import`).set(auth(couple.token)).send({ rows: rows.slice(0, 73), dryRun: true })).status, 200);
    });

    it("has paper cards only: no free online card, every guest gets a physical card", async () => {
        const patch = (body) => api().patch(`/api/invitations/${id}`).set(auth(couple.token)).send(body);
        const on = await patch({ onlineCard: true });
        assert.equal(on.status, 400);
        assert.equal(on.body.code, "no_online_card");
        assert.match(on.body.message, /Premium Plus/);

        const add = (body) => api().post(`/api/invitations/${id}/guests`).set(auth(couple.token)).send(body);
        const asked = (await add({ name: "Wants A Link", displayName: "Wants A Link", phone: "0771112233", cardType: "online" })).body.guest;
        assert.equal(asked.cardType, "physical");
        assert.equal(asked.phone, "");

        // Import: "Online" rows become physical too
        const imp = await api().post(`/api/invitations/${id}/guests/import`).set(auth(couple.token)).send({ rows: [{ row: 2, name: "Row Paper" }, { row: 3, name: "Row Link", phone: "0779990001", cardType: "online" }], dryRun: true });
        assert.equal(imp.status, 200);
        assert.deepEqual(imp.body.rows.map((r) => r.values.cardType), ["physical", "physical"]);

        // Printed guests have no personal link that opens, even if one was made before
        const { newGuestToken } = require("../src/utils/guestToken");
        const fresh = newGuestToken();
        await models.Guest.updateOne({ _id: asked.id }, { $set: { cardType: "online", tokenHash: fresh.tokenHash, tokenEncrypted: fresh.tokenEncrypted } });
        assert.equal((await api().get(`/api/invite/${fresh.token}`)).status, 404);
        await models.Guest.deleteOne({ _id: asked.id });
    });

    it("stays a separate package: printed cards can't move to an online design or be upgraded", async () => {
        await models.User.updateOne({ email: couple.email }, { $set: { plan: "plus", publishCredits: 1 } });
        const choose = await api().patch(`/api/invitations/${id}`).set(auth(couple.token)).send({ templateKey: "pure-elegance", address: "77 Galle Road, Colombo 3" });
        assert.equal(choose.status, 400);
        assert.equal(choose.body.code, "printed_only");
        const upgrade = await api().post(`/api/invitations/${id}/upgrade`).set(auth(couple.token)).send({ plan: "plus" });
        assert.equal(upgrade.status, 400);
        assert.equal(upgrade.body.code, "printed_only");
        assert.equal((await api().get(`/api/qr/${code}`)).status, 200);
    });

    it("lets the admin give printed-cards credits", async () => {
        const admin = await registerUser("Admin");
        await models.User.updateOne({ email: admin.email }, { $set: { role: "admin" } });
        const target = await registerUser("Someone", { plan: "free" });
        const res = await api().patch(`/api/admin/users/${target.user.id}`).set(auth(admin.token)).send({ printedCredits: 2 });
        assert.equal(res.status, 200);
        assert.equal(res.body.user.printedCredits, 2);
    });
});
