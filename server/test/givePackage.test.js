// Giving a package from the admin page: for a couple who paid before asking for the upgrade on
// their dashboard. It switches on at once, like activating their request.
const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startDb, stopDb, api, auth, registerUser, addGuest, COMPLETE, models } = require("./helpers");

describe("Giving a package (admin)", () => {
    let admin;
    before(async () => {
        await startDb();
        process.env.SIGNUP_CREDITS = "0";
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
        const email = `give${n}-${Date.now()}@test.local`;
        const res = await api().post("/api/auth/register").send({ name: `Couple ${n}`, email, password: "Password123" });
        return { token: res.body.token, id: res.body.user.id, email };
    }
    const { rsvpDeadline: _unused, ...NO_DEADLINE } = COMPLETE();
    async function draft(token, templateKey = "pure-elegance", body = COMPLETE()) {
        const res = await api().post("/api/invitations").set(auth(token)).send({ templateKey });
        await api().patch(`/api/invitations/${res.body.invitation.id}`).set(auth(token)).send(body);
        return res.body.invitation.id;
    }
    const list = (userId, token = admin.token) => api().get(`/api/admin/users/${userId}/invitations`).set(auth(token));
    const give = (id, plan, token = admin.token) => api().post(`/api/admin/invitations/${id}/package`).set(auth(token)).send({ plan });
    const publish = (token, id) => api().post(`/api/invitations/${id}/publish`).set(auth(token));
    const limits = async (token, id) => (await api().get(`/api/invitations/${id}`).set(auth(token))).body.invitation.limits;

    it("lists every invitation of the account, drafts too, with what it can be given", async () => {
        const c = await couple();
        const premiumDraft = await draft(c.token);
        const card = await draft(c.token, "ivory-classic", NO_DEADLINE);
        const res = await list(c.id);
        assert.equal(res.status, 200);
        assert.equal(res.body.account.email, c.email);
        const byId = Object.fromEntries(res.body.invitations.map((i) => [i.id, i]));
        assert.equal(byId[premiumDraft].package, "free");
        assert.deepEqual(byId[premiumDraft].canGive, ["premium", "plus", "signature"]);
        assert.equal(byId[card].freeDesign, true);
        assert.ok(byId[card].design);
    });

    it("switches a paid package on without the couple asking: a Premium draft can then be published", async () => {
        const c = await couple();
        const id = await draft(c.token);
        assert.equal((await publish(c.token, id)).body.code, "needs_premium");
        const res = await give(id, "premium");
        assert.equal(res.status, 200);
        assert.equal(res.body.invitation.package, "premium");
        assert.deepEqual(res.body.invitation.canGive, ["plus", "signature"]);
        assert.equal((await limits(c.token, id)).guests, 150);
        assert.equal((await publish(c.token, id)).status, 200);
    });

    it("upgrades a live free card in place and gives the free card back", async () => {
        const c = await couple();
        const id = await draft(c.token, "ivory-classic", NO_DEADLINE);
        assert.equal((await publish(c.token, id)).status, 200);
        const g = await addGuest(c.token, id, { name: "A" });
        assert.equal((await give(id, "plus")).status, 200);
        assert.equal((await limits(c.token, id)).plan, "plus");
        const user = await models.User.findById(c.id);
        assert.equal(user.freeCredits, 1, "the free card comes back");
        assert.equal((await api().get(`/api/invite/${g.token}`)).status, 200, "same guest links");
    });

    it("gives only higher packages, and clears a request for a different one", async () => {
        const c = await couple();
        const id = await draft(c.token);
        await api().post(`/api/invitations/${id}/upgrade`).set(auth(c.token)).send({ plan: "premium" });
        assert.equal((await give(id, "signature")).status, 200, "they paid for more than they asked for");
        const inv = await models.Invitation.findById(id);
        assert.equal(inv.requestedPlan, undefined);
        assert.equal((await give(id, "premium")).body.code, "bad_plan", "no going down");
        assert.equal((await give(id, "signature")).body.code, "bad_plan", "already has it");
        assert.equal((await give(id, "printed")).body.code, "bad_plan");
        assert.equal((await give(id, "everything")).status, 400);
    });

    it("is for admins only", async () => {
        const c = await couple();
        const id = await draft(c.token);
        assert.equal((await give(id, "premium", c.token)).status, 403);
        assert.equal((await list(c.id, c.token)).status, 403);
        assert.equal((await limits(c.token, id)).plan, "free");
        assert.equal((await give("64b000000000000000000000", "premium")).status, 404);
        assert.equal((await list("64b000000000000000000000")).status, 404);
    });

    it("makes a new empty invitation with a package already on, for a couple who paid for another card", async () => {
        const c = await couple();
        const make = (body, token = admin.token) => api().post(`/api/admin/users/${c.id}/invitations`).set(auth(token)).send(body);

        // only admins, only paid online packages
        assert.equal((await make({ plan: "premium" }, c.token)).status, 403);
        assert.equal((await make({ plan: "free" })).status, 400);
        assert.equal((await make({ plan: "printed" })).status, 400);

        const res = await make({ plan: "premium", eventType: "wedding" });
        assert.equal(res.status, 201, JSON.stringify(res.body));
        const id = res.body.invitation.id;
        assert.equal(res.body.invitation.package, "premium");
        assert.equal(res.body.invitation.status, "draft");

        // the couple sees it, fills it in, adds a guest and publishes: the package is already paid
        const mine = (await api().get(`/api/invitations/${id}`).set(auth(c.token))).body.invitation;
        assert.equal(mine.status, "draft");
        assert.equal((await limits(c.token, id)).plan, "premium");
        await api().patch(`/api/invitations/${id}`).set(auth(c.token)).send(COMPLETE());
        await addGuest(c.token, id, { name: "First guest" });
        const pub = await publish(c.token, id);
        assert.equal(pub.status, 200, JSON.stringify(pub.body));

        // a birthday one gets a birthday design
        const bday = await make({ plan: "plus", eventType: "birthday" });
        assert.equal(bday.status, 201, JSON.stringify(bday.body));
        assert.equal((await models.Invitation.findById(bday.body.invitation.id)).eventType, "birthday");
        assert.equal(bday.body.invitation.package, "plus");
    });
});

describe("Admin: delete an account for good", () => {
    const { startDb, stopDb, api, auth, registerUser, createInvitation, addGuest, models } = require("./helpers");
    let admin;
    before(async () => {
        await startDb();
        admin = await registerUser("Delete admin");
        await models.User.updateOne({ email: admin.email }, { $set: { role: "admin" } });
    });
    after(stopDb);
    const del = (id, confirmEmail, token = admin.token) => api().post(`/api/admin/users/${id}/delete`).set(auth(token)).send({ confirmEmail });

    it("removes the account, its invitations and guests, after typing its email; other accounts stay", async () => {
        const c = await registerUser("Test couple to delete");
        const other = await registerUser("Couple to keep");
        const id = await createInvitation(c.token);
        await addGuest(c.token, id, { name: "Guest One" });
        const keepId = await createInvitation(other.token);
        await addGuest(other.token, keepId, { name: "Kept Guest" });
        await models.Template.create({ key: "made-del", name: "Del Pair", status: "published", tier: "premium", custom: true, reservedFor: c.email });

        assert.equal((await del(c.user.id, "wrong@example.com")).status, 400, "the email must match");
        assert.equal((await del(c.user.id, c.email, c.token)).status, 403, "admins only");
        assert.ok(await models.User.findById(c.user.id), "nothing deleted yet");

        const res = await del(c.user.id, ` ${c.email.toUpperCase()} `);
        assert.equal(res.status, 200, JSON.stringify(res.body));
        assert.equal(res.body.removed.invitations, 1);
        assert.equal(res.body.removed.guests, 1);
        assert.equal(await models.User.findById(c.user.id), null);
        assert.equal(await models.Invitation.countDocuments({ owner: c.user.id }), 0);
        assert.equal(await models.Guest.countDocuments({ owner: c.user.id }), 0);
        assert.equal((await models.Template.findOne({ key: "made-del" })).reservedFor, undefined, "their custom design is free again");
        // they can't sign in any more
        assert.equal((await api().post("/api/auth/login").send({ email: c.email, password: c.password })).status, 401);
        // the other couple is untouched
        assert.equal(await models.Guest.countDocuments({ owner: other.user.id }), 1);
    });

    it("won't delete an admin account", async () => {
        const a2 = await registerUser("Second admin");
        await models.User.updateOne({ email: a2.email }, { $set: { role: "admin" } });
        assert.equal((await del(a2.user.id, a2.email)).status, 400);
        assert.equal((await del(admin.user.id, admin.email)).status, 400);
        assert.ok(await models.User.findById(a2.user.id));
    });
});
