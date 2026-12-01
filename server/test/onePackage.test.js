// Packages belong to invitations: every account has one free card (a free design, 25 guests);
// any invitation — draft or live — can be upgraded (asked, paid, activated by the admin). Upgrading
// the free invitation gives the free card back. A finished event can't go live again.
const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startDb, stopDb, api, auth, registerUser, addGuest, COMPLETE, colomboDay, models } = require("./helpers");

describe("Packages per invitation", () => {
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
        const email = `one${n}-${Date.now()}@test.local`;
        const res = await api().post("/api/auth/register").send({ name: `Couple ${n}`, email, password: "Password123" });
        return { token: res.body.token, id: res.body.user.id, email };
    }
    async function draft(token, templateKey = "pure-elegance", body = COMPLETE()) {
        const res = await api().post("/api/invitations").set(auth(token)).send({ templateKey });
        await api().patch(`/api/invitations/${res.body.invitation.id}`).set(auth(token)).send(body);
        return res.body.invitation.id;
    }
    const { rsvpDeadline: _unused, ...NO_DEADLINE } = COMPLETE();
    const publish = (token, id) => api().post(`/api/invitations/${id}/publish`).set(auth(token));
    const get = async (token, id) => (await api().get(`/api/invitations/${id}`).set(auth(token))).body.invitation;
    const me = async (token) => (await api().get("/api/auth/me").set(auth(token))).body.user;
    const ask = (token, id, body) => api().post(`/api/invitations/${id}/upgrade`).set(auth(token)).send(body);
    const activate = (id) => api().post(`/api/admin/invitations/${id}/upgrade`).set(auth(admin.token));

    it("publishes one free design with the free card (25 guests); anything more needs a package", async () => {
        const c = await couple();
        const card = await draft(c.token, "ivory-classic", NO_DEADLINE);
        assert.equal((await get(c.token, card)).limits.guests, 25);
        const pub = await publish(c.token, card);
        assert.equal(pub.status, 200);
        assert.equal(pub.body.invitation.paidKind, "free");
        assert.equal(pub.body.user.freeCredits, 0);

        const second = await draft(c.token, "simple-lotus", NO_DEADLINE);
        assert.equal((await publish(c.token, second)).body.code, "no_credit");
        const premium = await draft(c.token);
        assert.equal((await publish(c.token, premium)).body.code, "needs_premium");
    });

    it("upgrades a draft: it publishes as that package, and the free card stays unused", async () => {
        const c = await couple();
        const id = await draft(c.token);
        assert.equal((await publish(c.token, id)).body.code, "needs_premium", "a Premium design needs its package");
        const asked = await ask(c.token, id, { plan: "plus" });
        assert.equal(asked.status, 200);
        assert.equal(asked.body.invitation.requestedPlan, "plus");
        const waiting = await api().get(`/api/admin/users?waiting=1&q=${encodeURIComponent(c.email)}`).set(auth(admin.token));
        assert.equal(waiting.body.users[0].invitations[0].requestedPlan, "plus", "the admin sees the draft waiting");
        await activate(id);
        assert.equal((await get(c.token, id)).limits.plan, "plus");
        const pub = await publish(c.token, id);
        assert.equal(pub.status, 200);
        assert.equal(pub.body.user.freeCredits, 1, "the free card is still there");
    });

    it("upgrading the published free card gives the free card back (same result, whatever the order)", async () => {
        const c = await couple();
        const id = await draft(c.token, "ivory-classic", NO_DEADLINE);
        await publish(c.token, id);
        assert.equal((await me(c.token)).freeCredits, 0);
        await ask(c.token, id, { plan: "premium" });
        await activate(id);
        const inv = await get(c.token, id);
        assert.equal(inv.limits.plan, "premium");
        assert.equal(inv.status, "published");
        assert.equal((await me(c.token)).freeCredits, 1, "the free card is back");
        const another = await draft(c.token, "simple-lotus", NO_DEADLINE);
        assert.equal((await publish(c.token, another)).status, 200, "so another free card can go live");
    });

    it("upgrades a live invitation in place: same links, new features at once, nothing else changes", async () => {
        const c = await couple();
        const id = await draft(c.token);
        await ask(c.token, id, { plan: "premium" });
        await activate(id);
        await publish(c.token, id);
        const guest = await addGuest(c.token, id);
        const asked = await ask(c.token, id, { plan: "plus" });
        assert.equal(asked.body.invitation.limits.plan, "premium", "nothing changes before payment");
        await activate(id);
        const inv = await get(c.token, id);
        assert.equal(inv.limits.plan, "plus");
        assert.equal(inv.limits.agenda, true);
        assert.equal(inv.status, "published");
        assert.equal((await api().get(`/api/invite/${guest.token}`)).status, 200);
    });

    it("never gives the free card back for archiving or unpublishing, nor for another draft", async () => {
        const c = await couple();
        const first = await draft(c.token, "ivory-classic", NO_DEADLINE);
        const other = await draft(c.token, "simple-lotus", NO_DEADLINE);
        await publish(c.token, first);
        await api().post(`/api/invitations/${first}/unpublish`).set(auth(c.token));
        assert.equal((await publish(c.token, other)).body.code, "no_credit");
        assert.equal((await publish(c.token, first)).status, 200, "the same one publishes again");
        await api().delete(`/api/invitations/${first}`).set(auth(c.token));
        assert.equal((await me(c.token)).freeCredits, 0);
        assert.equal((await publish(c.token, other)).body.code, "no_credit");
    });

    it("upgrades to a higher package only, and the couple can change their mind", async () => {
        const c = await couple();
        const id = await draft(c.token);
        await ask(c.token, id, { plan: "premium" });
        await activate(id);
        assert.equal((await ask(c.token, id, { plan: "premium" })).status, 400, "the same package");
        await ask(c.token, id, { plan: "signature" });
        const cancelled = await api().delete(`/api/invitations/${id}/upgrade`).set(auth(c.token));
        assert.equal(cancelled.body.invitation.requestedPlan, null);
    });

    it("upgrades a Simple Card with the Premium design and reply-by date chosen, all at once", async () => {
        const c = await couple();
        const id = await draft(c.token, "ivory-classic", NO_DEADLINE);
        await publish(c.token, id);
        const guest = await addGuest(c.token, id);
        const req = (body) => ask(c.token, id, { plan: "premium", ...body });
        assert.ok((await req({ templateKey: "modern-monochrome", rsvpDeadline: colomboDay(3) })).body.errors.templateKey, "a free design");
        assert.ok((await req({ templateKey: "ocean-adventure", rsvpDeadline: colomboDay(3) })).body.errors.templateKey, "a birthday design");
        assert.ok((await req({ templateKey: "noir-rouge" })).body.errors.rsvpDeadline);
        const asked = await req({ templateKey: "noir-rouge", rsvpDeadline: colomboDay(3) });
        assert.equal(asked.body.invitation.requestedDesign.name, "Noir Rouge");
        assert.equal(asked.body.invitation.templateKey, "ivory-classic", "nothing changes before payment");
        await activate(id);
        const inv = await get(c.token, id);
        assert.equal(inv.templateKey, "noir-rouge");
        assert.equal(inv.rsvpDeadline, colomboDay(3));
        assert.deepEqual(inv.missingForPublish, []);
        assert.equal((await api().get(`/api/invite/${guest.token}`)).body.invitation.templateKey, "noir-rouge");
    });

    it("can keep the current design (e.g. just for a bigger guest list)", async () => {
        const c = await couple();
        const id = await draft(c.token, "ivory-classic", NO_DEADLINE);
        await publish(c.token, id);
        await ask(c.token, id, { plan: "premium" });
        await activate(id);
        const inv = await get(c.token, id);
        assert.equal(inv.templateKey, "ivory-classic");
        assert.equal(inv.limits.guests, 150);
    });

    it("once its event has taken place, it can't go live again — even with a new date", async () => {
        const c = await couple();
        const id = await draft(c.token, "ivory-classic", NO_DEADLINE);
        await publish(c.token, id);
        await models.Invitation.updateOne({ _id: id }, { $set: { eventDate: colomboDay(-3), ceremonies: [] } });
        const moved = await api().patch(`/api/invitations/${id}`).set(auth(c.token)).send({ eventDate: colomboDay(30) });
        assert.equal(moved.status, 200, "the date can be changed");
        assert.equal(moved.body.invitation.finished, true);
        assert.equal(moved.body.invitation.ended, true, "guests still see it has ended");
        await api().post(`/api/invitations/${id}/unpublish`).set(auth(c.token));
        const again = await publish(c.token, id);
        assert.equal(again.status, 400);
        assert.equal(again.body.code, "finished");
        assert.equal((await ask(c.token, id, { plan: "premium" })).body.code, "finished");
    });

    it("shows the admin free cards that look like the same couple, free-only accounts, and long-live invitations", async () => {
        const make = async () => {
            const c = await couple();
            const id = await draft(c.token, "ivory-classic", { ...NO_DEADLINE, partnerOne: "Dilini", partnerTwo: "Kasun", eventDate: colomboDay(20) });
            await publish(c.token, id);
            return id;
        };
        const a = await make();
        await make();
        const list = await api().get("/api/admin/invitations?free=1").set(auth(admin.token));
        assert.equal(list.status, 200);
        const mine = list.body.invitations.find((i) => i.id === a);
        assert.equal(mine.possibleDuplicate.accounts, 1, "one other account has the same free card");
        assert.ok(list.body.freeOnly.total >= 2);
        assert.ok(list.body.freeOnly.newThisWeek >= 2);
        assert.ok(list.body.possibleDuplicates >= 2);

        await models.Invitation.updateOne({ _id: a }, { $set: { publishedAt: new Date(Date.now() - 70 * 86400000) } });
        const long = await api().get("/api/admin/invitations?long=1").set(auth(admin.token));
        assert.ok(long.body.invitations.some((i) => i.id === a && i.liveLong));
        assert.ok(long.body.liveLong >= 1);
    });
});
