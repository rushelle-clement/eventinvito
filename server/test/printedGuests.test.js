// Guest counts: Premium 50, Premium Plus 100, Signature 200. Printed Cards include 75 guests and the
// couple chooses how many they need (Rs. 20 for each one more); the admin switches on the count they
// paid for. Invitations paid for before the limits changed keep their old limits.
const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startDb, stopDb, api, auth, registerUser, models } = require("./helpers");
const { keepOldLimits } = require("../src/utils/keepOldLimits");
const { printedPrice } = require("../src/utils/packages");

describe("Guest counts and Printed Cards guests", () => {
    let admin;
    before(async () => {
        await startDb();
        admin = await registerUser("Admin");
        await models.User.updateOne({ email: admin.email }, { $set: { role: "admin" } });
    });
    after(stopDb);

    let n = 0;
    const couple = async () => {
        n += 1;
        const email = `pg${n}-${Date.now()}@test.local`;
        const res = await api().post("/api/auth/register").send({ name: `Couple ${n}`, email, password: "Password123" });
        return { token: res.body.token, id: res.body.user.id };
    };
    const printedDraft = async (token) => (await api().post("/api/invitations").set(auth(token)).send({ printed: true, eventType: "wedding" })).body.invitation.id;
    const get = async (token, id) => (await api().get(`/api/invitations/${id}`).set(auth(token))).body.invitation;
    const ask = (token, id, body) => api().post(`/api/invitations/${id}/upgrade`).set(auth(token)).send(body);
    const activate = (id) => api().post(`/api/admin/invitations/${id}/upgrade`).set(auth(admin.token));
    const accountList = async (userId) => (await api().get(`/api/admin/users/${userId}/invitations`).set(auth(admin.token))).body.invitations;

    it("prices printed cards at Rs. 1,000 for 75 guests and Rs. 20 for each one more", () => {
        assert.equal(printedPrice(75), 1000);
        assert.equal(printedPrice(76), 1020);
        assert.equal(printedPrice(120), 1900);
        assert.equal(printedPrice(), 1000);
    });

    it("lets the couple choose how many guests when they ask to pay, and the admin sees the count and price", async () => {
        const c = await couple();
        const id = await printedDraft(c.token);
        assert.equal((await get(c.token, id)).limits.guests, 75);

        assert.equal((await ask(c.token, id, { plan: "printed", guests: 74 })).status, 400, "fewer than 75");
        assert.equal((await ask(c.token, id, { plan: "printed", guests: 75.5 })).status, 400, "not a whole number");
        assert.equal((await ask(c.token, id, { plan: "printed", guests: 1001 })).status, 400, "more than 1000");

        const asked = await ask(c.token, id, { plan: "printed", guests: 120 });
        assert.equal(asked.status, 200);
        assert.equal(asked.body.invitation.requestedPrintedGuests, 120);
        // the list can be built while they pay
        assert.equal((await get(c.token, id)).limits.guests, 120);

        const [inv] = await accountList(c.id);
        assert.equal(inv.requestedPrintedGuests, 120);
        assert.equal(inv.requestedPrintedPrice, 1900);

        const on = await activate(id);
        assert.equal(on.status, 200);
        assert.match(on.body.message, /120 guests/);
        const after = await get(c.token, id);
        assert.equal(after.plan, "printed");
        assert.equal(after.printedGuests, 120);
        assert.equal(after.requestedPlan, null);
        assert.equal(after.limits.guests, 120);
    });

    it("asking without a count is the 75 included", async () => {
        const c = await couple();
        const id = await printedDraft(c.token);
        assert.equal((await ask(c.token, id, { plan: "printed" })).status, 200);
        await activate(id);
        assert.equal((await get(c.token, id)).limits.guests, 75);
    });

    it("lets paid printed cards ask for more guests, paying only for the extra ones", async () => {
        const c = await couple();
        const id = await printedDraft(c.token);
        await ask(c.token, id, { plan: "printed", guests: 80 });
        await activate(id);

        const same = await ask(c.token, id, { plan: "printed", guests: 80 });
        assert.equal(same.status, 400);
        assert.equal(same.body.code, "already_paid");
        assert.equal((await ask(c.token, id, { plan: "printed", guests: 100 })).status, 200);
        assert.equal((await get(c.token, id)).limits.guests, 80, "still 80 until they pay for more");

        const [inv] = await accountList(c.id);
        assert.equal(inv.requestedPrintedGuests, 100);
        assert.equal(inv.requestedPrintedPrice, 400, "20 more guests at Rs. 20");

        await activate(id);
        assert.equal((await get(c.token, id)).limits.guests, 100);

        // changing their mind before paying
        await ask(c.token, id, { plan: "printed", guests: 130 });
        await api().delete(`/api/invitations/${id}/upgrade`).set(auth(c.token));
        const back = await get(c.token, id);
        assert.equal(back.requestedPlan, null);
        assert.equal(back.limits.guests, 100);
    });

    it("lets the admin give printed cards with a guest count, and change the count later", async () => {
        const c = await couple();
        const id = await printedDraft(c.token);
        const given = await api().post(`/api/admin/invitations/${id}/package`).set(auth(admin.token)).send({ plan: "printed", guests: 90 });
        assert.equal(given.status, 200);
        assert.equal((await get(c.token, id)).limits.guests, 90);

        const set = (body) => api().patch(`/api/admin/invitations/${id}`).set(auth(admin.token)).send(body);
        assert.equal((await set({ printedGuests: 60 })).status, 400);
        const changed = await set({ printedGuests: 140 });
        assert.equal(changed.status, 200);
        assert.equal(changed.body.invitation.printedGuests, 140);
        assert.equal((await get(c.token, id)).limits.guests, 140);

        // only printed cards have a guest count
        const online = (await api().post("/api/invitations").set(auth(c.token)).send({ templateKey: "pure-elegance" })).body.invitation.id;
        assert.equal((await api().patch(`/api/admin/invitations/${online}`).set(auth(admin.token)).send({ printedGuests: 100 })).status, 400);
    });

    it("keeps the old limits for invitations paid before the change, once", async () => {
        const c = await couple();
        const make = async (fields) => {
            const id = (await api().post("/api/invitations").set(auth(c.token)).send({ templateKey: "pure-elegance" })).body.invitation.id;
            await models.Invitation.updateOne({ _id: id }, { $set: fields });
            return id;
        };
        const oldPremium = await make({ plan: "premium" });
        const oldSignature = await make({ plan: "signature" });
        const oldPrinted = await printedDraft(c.token);
        await models.Invitation.updateOne({ _id: oldPrinted }, { $set: { plan: "printed", creditUsed: true, creditKind: "printed" } });
        const draftOnly = await make({});

        await models.Invitation.db.collection("migrations").deleteMany({});
        const marked = await keepOldLimits();
        assert.ok(marked >= 3);
        assert.equal((await get(c.token, oldPremium)).limits.guests, 150);
        assert.equal((await get(c.token, oldSignature)).limits.guests, 500);
        assert.equal((await get(c.token, oldPrinted)).limits.guests, 150);
        assert.equal((await get(c.token, draftOnly)).limits.plan, "free", "an unpaid draft isn't marked");

        // paid for afterwards: the new limits, even if the server restarts
        const newPremium = await make({ plan: "premium" });
        assert.equal(await keepOldLimits(), 0, "runs only once");
        assert.equal((await get(c.token, newPremium)).limits.guests, 50);
    });
});
