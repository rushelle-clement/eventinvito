// Number of guests: set per guest (by hand or from the Excel file), chosen by the guest when
// accepting (1 … their number), checked on the server, and counted as people on the lists.
const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startDb, stopDb, api, auth, registerUser, createPublishedInvitation: publishViaApi, createInvitation, addGuest, COMPLETE, models } = require("./helpers");

// See qr.test.js: with FerretDB the invitation is marked published directly
async function createPublishedInvitation(token, fields = {}) {
    if (!process.env.QR_TEST_DIRECT_PUBLISH) return publishViaApi(token, fields);
    const invId = await createInvitation(token, { ...COMPLETE(), ...fields });
    await models.Invitation.updateOne({ _id: invId }, { $set: { status: "published", publishedAt: new Date(), creditUsed: true, creditKind: "premium" } });
    return invId;
}

describe("Number of guests", () => {
    let owner;
    let id;

    before(async () => {
        await startDb();
        owner = await registerUser("Count couple", { plan: "plus" });
        id = await createPublishedInvitation(owner.token);
    });
    after(stopDb);

    const guestsPath = () => `/api/invitations/${id}/guests`;
    const add = (body) => api().post(guestsPath()).set(auth(owner.token)).send(body);
    const edit = (guestId, body) => api().patch(`${guestsPath()}/${guestId}`).set(auth(owner.token)).send(body);
    const rsvp = (token, response, count) => api().post(`/api/invite/${token}/rsvp`).send({ response, ...(count !== undefined && { count }) });
    const hostReply = (guestId, response, count) => api().post(`${guestsPath()}/${guestId}/reply`).set(auth(owner.token)).send({ response, ...(count !== undefined && { count }) });
    const list = async () => (await api().get(guestsPath()).set(auth(owner.token))).body;

    it("is 1 unless the couple sets it, and must be a whole number of 1 or more", async () => {
        const one = await addGuest(owner.token, id, { name: "Single Guest" });
        assert.equal(one.guestCount, 1);
        const family = await addGuest(owner.token, id, { name: "Perera Family", guestCount: 4 });
        assert.equal(family.guestCount, 4);
        assert.equal((await addGuest(owner.token, id, { name: "Text Count", guestCount: "3" })).guestCount, 3);
        // No upper limit for the couple (above 10 is only a warning in the page)
        assert.equal((await addGuest(owner.token, id, { name: "Big Family", guestCount: 15 })).guestCount, 15);
        for (const bad of [0, -2, 2.5, "four", "4 people"]) {
            const res = await add({ name: `Bad ${bad}`, guestCount: bad });
            assert.equal(res.status, 400, `guestCount ${bad}`);
            assert.ok(res.body.errors.guestCount);
        }
    });

    it("shows the guest their number, and needs a choice from 1 to it when accepting", async () => {
        const g = await addGuest(owner.token, id, { name: "Silva Family", guestCount: 4 });
        const view = await api().get(`/api/invite/${g.token}`);
        assert.equal(view.body.rsvp.guestCount, 4);
        assert.equal(view.body.rsvp.count, 0);

        for (const bad of [undefined, 0, 5, 2.5, "x"]) {
            const res = await rsvp(g.token, "attending", bad);
            assert.equal(res.status, 400, `count ${bad}`);
            assert.equal(res.body.code, "count_needed");
        }
        const ok = await rsvp(g.token, "attending", 3);
        assert.equal(ok.status, 200);
        assert.equal(ok.body.rsvp.status, "attending");
        assert.equal(ok.body.rsvp.count, 3);

        // Changing the reply: a new number, then declining (no number needed; saved as 0)
        assert.equal((await rsvp(g.token, "attending", "2")).body.rsvp.count, 2);
        const no = await rsvp(g.token, "not_attending");
        assert.equal(no.status, 200);
        assert.equal(no.body.rsvp.count, 0);
    });

    it("doesn't ask a guest invited alone", async () => {
        const g = await addGuest(owner.token, id, { name: "Just Me" });
        const res = await rsvp(g.token, "attending");
        assert.equal(res.status, 200);
        assert.equal(res.body.rsvp.count, 1);
    });

    it("needs a number when the couple enters an attending reply", async () => {
        const g = await addGuest(owner.token, id, { name: "Phoned Family", guestCount: 3 });
        assert.equal((await hostReply(g.id, "attending")).status, 400);
        assert.equal((await hostReply(g.id, "attending", 4)).status, 400);
        const res = await hostReply(g.id, "attending", 2);
        assert.equal(res.status, 200);
        assert.equal(res.body.guest.attendingCount, 2);
        assert.equal((await hostReply(g.id, "not_attending")).body.guest.attendingCount, 0);
    });

    it("brings the reply down when the couple lowers the number, and notes it", async () => {
        const g = await addGuest(owner.token, id, { name: "Fernando Family", guestCount: 5 });
        await rsvp(g.token, "attending", 4);
        const lowered = await edit(g.id, { guestCount: 2 });
        assert.equal(lowered.status, 200);
        assert.equal(lowered.body.guest.guestCount, 2);
        assert.equal(lowered.body.guest.attendingCount, 2);
        assert.equal(lowered.body.guest.attendingReducedFrom, 4);
        // Raising it again doesn't change the reply
        const raised = await edit(g.id, { guestCount: 6 });
        assert.equal(raised.body.guest.attendingCount, 2);
        // A new reply clears the note
        const again = await rsvp(g.token, "attending", 6);
        assert.equal(again.body.rsvp.count, 6);
        const row = (await list()).guests.find((x) => x.id === g.id);
        assert.equal(row.attendingReducedFrom, 0);
    });

    it("keeps the phone number once the guest has replied; other details stay editable", async () => {
        const g = await addGuest(owner.token, id, { name: "Locked Phone", phone: "0771239999", guestCount: 2 });
        assert.equal((await edit(g.id, { phone: "0779998888" })).status, 200); // not replied yet
        await rsvp(g.token, "not_attending");
        const res = await edit(g.id, { phone: "0771110000" });
        assert.equal(res.status, 400);
        assert.ok(res.body.errors.phone);
        // Sending the same number (the edit form sends every field) is fine, and so are other fields
        const same = await edit(g.id, { phone: "0779998888", notes: "Called", guestCount: 3, name: "Locked Phone Family" });
        assert.equal(same.status, 200);
        assert.equal(same.body.guest.notes, "Called");
        assert.equal(same.body.guest.guestCount, 3);
    });

    it("counts people as well as invitations", async () => {
        const body = await list();
        const attending = body.guests.filter((g) => g.rsvpStatus === "attending");
        assert.equal(body.summary.attending, attending.length);
        assert.equal(body.summary.people.attending, attending.reduce((n, g) => n + g.attendingCount, 0));
        assert.equal(body.summary.people.invited, body.guests.reduce((n, g) => n + g.guestCount, 0));

        const invs = (await api().get("/api/invitations").set(auth(owner.token))).body.invitations;
        const inv = invs.find((i) => i.id === id);
        assert.equal(inv.guestCounts.attending, attending.length);
        assert.equal(inv.guestCounts.peopleAttending, body.summary.people.attending);
    });

    it("imports the Number of guests: blank is 1, above 10 is a warning, anything else not a number is an error", async () => {
        const rows = [
            { row: 2, name: "Import One" },
            { row: 3, name: "Import Four", guestCount: 4 },
            { row: 4, name: "Import Forty", guestCount: "40" },
            { row: 5, name: "Import Bad", guestCount: "four" },
            { row: 6, name: "Import Zero", guestCount: 0 },
        ];
        const dry = await api().post(`${guestsPath()}/import`).set(auth(owner.token)).send({ rows, dryRun: true });
        assert.equal(dry.status, 200);
        const [one, four, forty, bad, zero] = dry.body.rows;
        assert.equal(one.values.guestCount, 1);
        assert.equal(four.values.guestCount, 4);
        assert.equal(forty.values.guestCount, 40);
        assert.ok(forty.warnings.guestCount);
        assert.equal(forty.status, "new"); // a warning, not an error
        assert.equal(bad.status, "error");
        assert.ok(bad.errors.guestCount);
        assert.equal(zero.status, "error");

        const done = await api().post(`${guestsPath()}/import`).set(auth(owner.token)).send({ rows, dryRun: false });
        assert.equal(done.status, 200);
        const after = (await list()).guests;
        assert.equal(after.find((g) => g.name === "Import One").guestCount, 1);
        assert.equal(after.find((g) => g.name === "Import Forty").guestCount, 40);
        assert.equal(after.find((g) => g.name === "Import Bad"), undefined);
    });

    it("updates the number from the file only when the cell has one", async () => {
        const g = (await list()).guests.find((x) => x.name === "Import Four");
        const blank = await api().post(`${guestsPath()}/import`).set(auth(owner.token)).send({ rows: [{ row: 2, name: "Import Four" }], dryRun: true });
        assert.equal(blank.body.rows[0].status, "same");
        const changed = await api().post(`${guestsPath()}/import`).set(auth(owner.token)).send({ rows: [{ row: 2, name: "Import Four", guestCount: 6, action: "update" }], dryRun: false });
        assert.equal(changed.status, 200);
        assert.equal((await list()).guests.find((x) => x.id === g.id).guestCount, 6);
    });

    it("asks printed-card guests on the QR page too", async () => {
        const qr = await api().patch(`/api/invitations/${id}/qr`).set(auth(owner.token)).send({ enabled: true });
        const code = qr.body.qr.code;
        const g = await addGuest(owner.token, id, { name: "Paper Family", displayName: "Paper Family", cardType: "physical", guestCount: 3 });
        const found = await api().post(`/api/qr/${code}/find`).send({ name: "Paper Family" });
        assert.equal(found.body.matches[0].guestCount, 3);
        const reply = (body) => api().post(`/api/qr/${code}/rsvp`).send({ guestId: g.id, ...body });
        assert.equal((await reply({ response: "attending" })).status, 400);
        assert.equal((await reply({ response: "attending", count: 4 })).status, 400);
        const ok = await reply({ response: "attending", count: 3 });
        assert.equal(ok.status, 200);
        const row = (await list()).guests.find((x) => x.id === g.id);
        assert.equal(row.attendingCount, 3);
    });
});
