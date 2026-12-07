// Package rules, checked from the edges: things a couple could try (on purpose or by accident) to get
// more than their package allows — two taps at once, fields the editor never sends, changing the
// design after publishing — and the limits right at their boundary.
const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startDb, stopDb, api, auth, registerUser, addGuest, COMPLETE, models } = require("./helpers");

describe("Package rules (edge cases)", () => {
    let admin;
    before(async () => {
        await startDb();
        process.env.SIGNUP_CREDITS = "0"; // real sign-ups: just the free card
        admin = await registerUser("Admin");
        await models.User.updateOne({ email: admin.email }, { $set: { role: "admin" } });
    });
    after(async () => {
        process.env.SIGNUP_CREDITS = "50";
        await stopDb();
    });

    let n = 0;
    async function couple() {
        n += 1;
        const email = `rules${n}-${Date.now()}@test.local`;
        const res = await api().post("/api/auth/register").send({ name: `Couple ${n}`, email, password: "Password123" });
        return { token: res.body.token, id: res.body.user.id, email };
    }
    const { rsvpDeadline: _unused, ...NO_DEADLINE } = COMPLETE();
    async function draft(token, templateKey = "pure-elegance", body = COMPLETE()) {
        const res = await api().post("/api/invitations").set(auth(token)).send({ templateKey });
        await api().patch(`/api/invitations/${res.body.invitation.id}`).set(auth(token)).send(body);
        return res.body.invitation.id;
    }
    const publish = (token, id) => api().post(`/api/invitations/${id}/publish`).set(auth(token));
    const get = async (token, id) => (await api().get(`/api/invitations/${id}`).set(auth(token))).body.invitation;
    const me = async (token) => (await api().get("/api/auth/me").set(auth(token))).body.user;
    const ask = (token, id, body) => api().post(`/api/invitations/${id}/upgrade`).set(auth(token)).send(body);
    const activate = (id) => api().post(`/api/admin/invitations/${id}/upgrade`).set(auth(admin.token));
    const guests = async (id) => models.Guest.countDocuments({ invitation: id });
    const rows = (k, from = 0) => Array.from({ length: k }, (_, i) => ({ row: i + 2, name: `Guest ${from + i + 1}` }));
    const importRows = (token, id, list) => api().post(`/api/invitations/${id}/guests/import`).set(auth(token)).send({ rows: list, dryRun: false });

    // ---- guest limits ----

    it("never goes over the guest limit, even when many guests are added at the same moment", async () => {
        const c = await couple();
        const id = await draft(c.token, "ivory-classic", NO_DEADLINE);
        await Promise.all(Array.from({ length: 40 }, (_, i) => api().post(`/api/invitations/${id}/guests`).set(auth(c.token)).send({ name: `Rush ${i}` })));
        const count = await guests(id);
        assert.ok(count <= 25, `free card has ${count} guests (limit 25)`);
    });

    it("never goes over the guest limit when two imports run at the same moment", async () => {
        const c = await couple();
        const id = await draft(c.token);
        await ask(c.token, id, { plan: "premium" });
        await activate(id);
        await Promise.all([importRows(c.token, id, rows(100)), importRows(c.token, id, rows(100, 100))]);
        const count = await guests(id);
        assert.ok(count <= 150, `Premium has ${count} guests (limit 150)`);
    });

    it("counts the limit exactly: the last place can be filled, one more can't, and a removed guest frees a place", async () => {
        const c = await couple();
        const id = await draft(c.token, "ivory-classic", NO_DEADLINE);
        let last;
        for (let i = 1; i <= 25; i++) last = await addGuest(c.token, id, { name: `G${i}` });
        assert.equal(await guests(id), 25);
        assert.equal((await api().post(`/api/invitations/${id}/guests`).set(auth(c.token)).send({ name: "G26" })).status, 403);
        await api().delete(`/api/invitations/${id}/guests/${last.id}`).set(auth(c.token));
        assert.equal((await api().post(`/api/invitations/${id}/guests`).set(auth(c.token)).send({ name: "G26" })).status, 201);
    });

    it("raises the guest limit as soon as an upgrade is activated (live invitation, same links)", async () => {
        const c = await couple();
        const id = await draft(c.token, "ivory-classic", NO_DEADLINE);
        assert.equal((await publish(c.token, id)).status, 200);
        for (let i = 1; i <= 25; i++) await addGuest(c.token, id, { name: `G${i}` });
        assert.equal((await api().post(`/api/invitations/${id}/guests`).set(auth(c.token)).send({ name: "G26" })).status, 403);
        await ask(c.token, id, { plan: "premium" });
        assert.equal((await api().post(`/api/invitations/${id}/guests`).set(auth(c.token)).send({ name: "G26" })).status, 403, "asking isn't paying");
        await activate(id);
        assert.equal((await api().post(`/api/invitations/${id}/guests`).set(auth(c.token)).send({ name: "G26" })).status, 201);
        assert.equal((await get(c.token, id)).limits.guests, 150);
    });

    // ---- fields the editor never sends ----

    it("ignores a package, payment or printed flag sent by the couple", async () => {
        const c = await couple();
        const other = await couple();
        const id = await draft(c.token);
        const sneaky = { plan: "signature", creditKind: "premium", paidKind: "premium", printed: true, requestedPlan: "signature", status: "published", owner: other.id };
        await api().patch(`/api/invitations/${id}`).set(auth(c.token)).send(sneaky);
        const created = await api().post("/api/invitations").set(auth(c.token)).send({ templateKey: "pure-elegance", ...sneaky, printed: undefined }); // (printed cards are started on purpose, and paid per invitation: printed.test.js)
        assert.equal(created.status, 201, JSON.stringify(created.body));
        for (const inv of [await models.Invitation.findById(id), await models.Invitation.findById(created.body.invitation.id)]) {
            assert.equal(inv.plan, undefined, "no package");
            assert.notEqual(inv.creditKind, "premium");
            assert.notEqual(inv.printed, true);
            assert.equal(inv.status, "draft");
            assert.equal(inv.owner.toString(), c.id);
        }
        assert.equal((await get(c.token, id)).limits.plan, "free");
        assert.equal((await publish(c.token, id)).body.code, "needs_premium");
    });

    it("ignores credits, a package or the admin role sent to the account", async () => {
        const c = await couple();
        await api().patch("/api/auth/me/package").set(auth(c.token)).send({ package: "signature", credits: { signature: 5 }, freeCredits: 9, role: "admin", plan: "signature" });
        const user = await models.User.findById(c.id);
        assert.notEqual(user.role, "admin");
        assert.equal(user.freeCredits, 0, "choosing a paid package before paying leaves no free card to spend twice");
        assert.equal(Number(user.credits?.signature || 0), 0);
        assert.notEqual(user.plan, "signature");
        assert.equal((await api().get("/api/admin/users").set(auth(c.token))).status, 403);
    });

    it("can't take back the free card by choosing the free package again after using it", async () => {
        const c = await couple();
        const card = await draft(c.token, "ivory-classic", NO_DEADLINE);
        assert.equal((await publish(c.token, card)).status, 200);
        await api().patch("/api/auth/me/package").set(auth(c.token)).send({ package: "premium" });
        await api().patch("/api/auth/me/package").set(auth(c.token)).send({ package: "free" });
        assert.equal((await me(c.token)).freeCredits, 0);
        const second = await draft(c.token, "simple-lotus", NO_DEADLINE);
        assert.equal((await publish(c.token, second)).body.code, "no_credit");
    });

    // ---- designs after publishing ----

    it("keeps a published free card on free designs: a Premium design needs the upgrade", async () => {
        const c = await couple();
        const id = await draft(c.token, "ivory-classic", NO_DEADLINE);
        assert.equal((await publish(c.token, id)).status, 200);
        const sw = await api().patch(`/api/invitations/${id}`).set(auth(c.token)).send({ templateKey: "pure-elegance" });
        const inv = await models.Invitation.findById(id);
        assert.ok(sw.status >= 400 || inv.templateKey === "ivory-classic", `a live free card switched to ${inv.templateKey} (status ${sw.status})`);
        // another free design is fine
        const free = await api().patch(`/api/invitations/${id}`).set(auth(c.token)).send({ templateKey: "simple-lotus" });
        assert.equal(free.status, 200);
    });

    it("doesn't let a free card's guests reach Premium features through a design switch", async () => {
        const c = await couple();
        const id = await draft(c.token, "ivory-classic", NO_DEADLINE);
        await publish(c.token, id);
        await api().patch(`/api/invitations/${id}`).set(auth(c.token)).send({ templateKey: "pure-elegance" });
        const limits = (await get(c.token, id)).limits;
        assert.equal(limits.plan, "free");
        assert.equal(limits.guests, 25);
        assert.equal(limits.photos, 0);
    });

    it("ignores a reply-by date on a free card: replies stay open until the event", async () => {
        const c = await couple();
        const id = await draft(c.token, "ivory-classic", NO_DEADLINE);
        assert.equal((await publish(c.token, id)).status, 200);
        const g = await addGuest(c.token, id, { name: "A" });
        // a date in the past, as if one had been saved: guests can still reply
        await models.Invitation.updateOne({ _id: id }, { $set: { rsvpDeadline: "2020-01-01" } });
        const reply = await api().post(`/api/invite/${g.token}/rsvp`).send({ response: "attending" });
        assert.equal(reply.status, 200);
    });

    // ---- upgrades ----

    it("lets only the owner ask for an upgrade, and only the admin activate it", async () => {
        const c = await couple();
        const other = await couple();
        const id = await draft(c.token);
        assert.equal((await ask(other.token, id, { plan: "premium" })).status, 404);
        await ask(c.token, id, { plan: "premium" });
        assert.equal((await api().post(`/api/admin/invitations/${id}/upgrade`).set(auth(c.token))).status, 403, "a couple can't activate their own upgrade");
        assert.equal((await get(c.token, id)).limits.plan, "free");
    });

    it("activates only what was asked for, once", async () => {
        const c = await couple();
        const id = await draft(c.token);
        assert.equal((await activate(id)).body.code, "not_waiting", "nothing asked, nothing to activate");
        await ask(c.token, id, { plan: "plus" });
        assert.equal((await activate(id)).status, 200);
        assert.equal((await activate(id)).body.code, "not_waiting", "a second activation does nothing");
        assert.equal((await get(c.token, id)).limits.plan, "plus");
    });

    it("cancelling an upgrade request leaves the invitation as it was", async () => {
        const c = await couple();
        const id = await draft(c.token);
        await ask(c.token, id, { plan: "signature" });
        await api().delete(`/api/invitations/${id}/upgrade`).set(auth(c.token));
        assert.equal((await activate(id)).body.code, "not_waiting");
        assert.equal((await get(c.token, id)).limits.plan, "free");
    });

    it("a paid invitation keeps its package when it's unpublished and published again (no second payment)", async () => {
        const c = await couple();
        const id = await draft(c.token);
        await ask(c.token, id, { plan: "premium" });
        await activate(id);
        assert.equal((await publish(c.token, id)).status, 200);
        assert.equal((await api().post(`/api/invitations/${id}/unpublish`).set(auth(c.token))).status, 200);
        assert.equal((await publish(c.token, id)).status, 200);
        assert.equal((await get(c.token, id)).limits.plan, "premium");
    });

    it("a paid package stays with its invitation: another draft is still on the free card", async () => {
        const c = await couple();
        const paid = await draft(c.token);
        await ask(c.token, paid, { plan: "signature" });
        await activate(paid);
        const other = await draft(c.token);
        assert.equal((await get(c.token, other)).limits.plan, "free");
        assert.equal((await publish(c.token, other)).body.code, "needs_premium");
    });

    // ---- features by package (server side, not just hidden buttons) ----

    it("refuses package features on the server for a free card", async () => {
        process.env.CLOUDINARY_CLOUD_NAME = "testcloud";
        process.env.CLOUDINARY_API_KEY = "123456";
        process.env.CLOUDINARY_API_SECRET = "test-secret";
        const c = await couple();
        const id = await draft(c.token, "ivory-classic", NO_DEADLINE);
        const g = await addGuest(c.token, id, { name: "A" });
        const tries = {
            import: await importRows(c.token, id, rows(2)),
            groups: await api().post(`/api/invitations/${id}/guests/group`).set(auth(c.token)).send({ guestIds: [g.id], group: "Office" }),
            photos: await api().post(`/api/invitations/${id}/photos/signature`).set(auth(c.token)),
            music: await api().post(`/api/invitations/${id}/music/signature`).set(auth(c.token)).send({ confirmRights: true }),
            qr: await api().patch(`/api/invitations/${id}/qr`).set(auth(c.token)).send({ enabled: true }),
            agenda: await api().patch(`/api/invitations/${id}`).set(auth(c.token)).send({ agenda: [{ time: "10:00", title: "Arrive" }], agendaVisible: true }),
        };
        for (const [feature, res] of Object.entries(tries)) {
            assert.ok(res.status >= 400, `${feature} worked on a free card (status ${res.status})`);
        }
    });
});
