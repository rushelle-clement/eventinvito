// Guest limits when importing a file with mistakes: only the rows that really add a guest count
// toward the package's limit (errors, repeats in the file and guests already on the list don't),
// a real import never goes over it, and an upgrade makes room.
const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startDb, stopDb, api, auth, registerUser, createInvitation, models } = require("./helpers");

describe("Guest limits with error and duplicate rows", () => {
    let admin;
    before(async () => {
        await startDb();
        admin = await registerUser("Limits admin");
        await models.User.updateOne({ email: admin.email }, { $set: { role: "admin" } });
    });
    after(stopDb);

    const imp = (token, id, rows, extra = {}) => api().post(`/api/invitations/${id}/guests/import`).set(auth(token)).send({ rows, ...extra });
    const count = (id) => models.Guest.countDocuments({ invitation: id });

    // A Premium invitation (150 guests) with `n` guests already on it
    async function premiumWith(n) {
        const c = await registerUser(`Limit couple ${Date.now()}`, { plan: null });
        const id = await createInvitation(c.token);
        await models.Invitation.updateOne({ _id: id }, { $set: { plan: "premium" } });
        const rows = Array.from({ length: n }, (_, i) => ({ row: i + 2, name: `Existing Guest ${i + 1}`, phone: `0770${String(100000 + i)}` }));
        const done = await imp(c.token, id, rows, { dryRun: false });
        assert.equal(done.status, 200, JSON.stringify(done.body).slice(0, 300));
        assert.equal(await count(id), n);
        return { c, id };
    }

    // 2 new guests + rows that add nobody: 2 with errors, a repeat in the file, a guest already on the list
    const mixed = (extraNew = 0) => [
        { row: 2, name: "New One", phone: "0711000001" },
        { row: 3, name: "New Two", phone: "0711000002" },
        { row: 4, name: "", phone: "0711000003" }, // error: no name
        { row: 5, name: "x".repeat(150) }, // error: name too long
        { row: 6, name: "New One", phone: "0711000001" }, // repeat of row 2
        { row: 7, name: "Existing Guest 1", phone: "0770100000" }, // already on the list
        ...Array.from({ length: extraNew }, (_, i) => ({ row: 8 + i, name: `Extra ${i + 1}`, phone: `07120000${10 + i}` })),
    ];

    it("counts only the new guests: errors, repeats and guests already on the list don't use up places", async () => {
        const { c, id } = await premiumWith(148);
        const dry = await imp(c.token, id, mixed(), { dryRun: true });
        assert.equal(dry.status, 200);
        const byStatus = dry.body.rows.map((r) => r.status);
        assert.deepEqual(byStatus, ["new", "new", "error", "error", "repeat", "same"]);
        assert.equal(dry.body.summary.add, 2);
        assert.equal(dry.body.summary.invalid, 2);

        const done = await imp(c.token, id, mixed(), { dryRun: false });
        assert.equal(done.status, 200, JSON.stringify(done.body).slice(0, 300));
        assert.equal(done.body.summary.added, 2);
        assert.equal(await count(id), 150, "exactly at the limit");
        // nothing from the error rows was saved
        assert.equal(await models.Guest.countDocuments({ invitation: id, phone: "0711000003" }), 0);
    });

    it("refuses a file that would go over, saves nothing, and shows how much room is left", async () => {
        const { c, id } = await premiumWith(148);
        const over = await imp(c.token, id, mixed(1), { dryRun: false });
        assert.equal(over.status, 403);
        assert.equal(over.body.code, "guest_limit");
        assert.match(over.body.message, /151 guests/);
        assert.equal(await count(id), 148, "nothing saved");

        // the check can show the fit instead of an error
        const fit = await imp(c.token, id, mixed(1), { dryRun: true, showLimit: true });
        assert.equal(fit.status, 200);
        assert.deepEqual({ over: fit.body.fit.over, room: fit.body.fit.room, adding: fit.body.fit.adding }, { over: true, room: 2, adding: 3 });

        // leaving one new guest out brings it back within the limit
        const rows = mixed(1).map((r) => (r.name === "Extra 1" ? { ...r, action: "exclude" } : r));
        const ok = await imp(c.token, id, rows, { dryRun: false });
        assert.equal(ok.status, 200);
        assert.equal(await count(id), 150);
        // a client can't sneak an error row in by asking to add it
        const sneaky = await imp(c.token, id, [{ row: 2, name: "", phone: "0711999999", action: "add" }], { dryRun: true });
        assert.equal(sneaky.body.rows[0].action, "exclude");
    });

    it("a guest who shares a phone with another needs a choice first; skipping it doesn't count", async () => {
        const { c, id } = await premiumWith(149);
        const rows = [{ row: 2, name: "Different Person", phone: "0770100000" }]; // Existing Guest 1's phone
        const unchosen = await imp(c.token, id, rows, { dryRun: false });
        assert.equal(unchosen.status, 400);
        assert.equal(unchosen.body.code, "choose_rows");
        assert.equal(await count(id), 149);
        const skipped = await imp(c.token, id, [{ ...rows[0], action: "skip" }], { dryRun: false });
        assert.equal(skipped.status, 200);
        assert.equal(await count(id), 149);
        const added = await imp(c.token, id, [{ ...rows[0], action: "add" }], { dryRun: false });
        assert.equal(added.status, 200);
        assert.equal(await count(id), 150);
        // full now: one more by hand is refused too
        const more = await api().post(`/api/invitations/${id}/guests`).set(auth(c.token)).send({ name: "One Too Many", phone: "0719999999" });
        assert.equal(more.status, 403);
        assert.equal(more.body.code, "guest_limit");
    });

    it("an upgrade to Premium Plus makes room for the same file", async () => {
        const { c, id } = await premiumWith(148);
        assert.equal((await imp(c.token, id, mixed(5), { dryRun: false })).status, 403);
        // the couple asks for Premium Plus; the admin switches it on after payment
        assert.equal((await api().post(`/api/invitations/${id}/upgrade`).set(auth(c.token)).send({ plan: "plus" })).status, 200);
        assert.equal((await imp(c.token, id, mixed(5), { dryRun: false })).status, 403, "asking isn't enough: only payment switches it on");
        const on = await api().post(`/api/admin/invitations/${id}/upgrade`).set(auth(admin.token));
        assert.equal(on.status, 200, JSON.stringify(on.body).slice(0, 300));
        const done = await imp(c.token, id, mixed(5), { dryRun: false });
        assert.equal(done.status, 200);
        assert.equal(await count(id), 155);
    });

    it("the free card: 25 guests by hand, no import; Premium lifts both", async () => {
        const c = await registerUser(`Free couple ${Date.now()}`, { plan: null });
        const id = await createInvitation(c.token);
        await models.User.updateOne({ email: c.email }, { $set: { publishCredits: 0, credits: {} } });
        assert.equal((await imp(c.token, id, [{ row: 2, name: "Try Import" }], { dryRun: true })).status, 403);
        for (let i = 0; i < 25; i++) {
            const r = await api().post(`/api/invitations/${id}/guests`).set(auth(c.token)).send({ name: `Free Guest ${i + 1}` });
            assert.equal(r.status, 201, `guest ${i + 1}`);
        }
        const over = await api().post(`/api/invitations/${id}/guests`).set(auth(c.token)).send({ name: "Guest 26" });
        assert.equal(over.status, 403);
        assert.equal(over.body.code, "guest_limit");
        await api().post(`/api/admin/invitations/${id}/package`).set(auth(admin.token)).send({ plan: "premium" });
        assert.equal((await api().post(`/api/invitations/${id}/guests`).set(auth(c.token)).send({ name: "Guest 26" })).status, 201);
        assert.equal((await imp(c.token, id, [{ row: 2, name: "Now Imported" }], { dryRun: false })).status, 200);
        assert.equal(await count(id), 27);
    });
});
