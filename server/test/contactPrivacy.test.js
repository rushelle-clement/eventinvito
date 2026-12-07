// Guests' phone numbers, emails and notes are encrypted in the database (utils/contactSeal.js):
// the couple sees them as usual, a copy of the database doesn't.
const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const { startDb, stopDb, api, auth, registerUser, createInvitation, addGuest, models } = require("./helpers");
const { seal, open, isSealed } = require("../src/utils/contactSeal");

describe("Guest contact details are encrypted", () => {
    before(startDb);
    after(stopDb);

    const raw = (id) => mongoose.connection.db.collection("guests").findOne({ _id: new mongoose.Types.ObjectId(id) });

    it("stores phone, email and notes scrambled, and shows them to the couple as typed", async () => {
        const owner = await registerUser("Private couple");
        const id = await createInvitation(owner.token);
        const g = await addGuest(owner.token, id, { name: "Nimal", phone: "077 123 4567", email: "Nimal@Example.com", notes: "Vegetarian" });
        const stored = await raw(g.id);
        for (const f of ["phone", "email", "notes"]) {
            assert.ok(isSealed(stored[f]), `${f} is encrypted`);
            assert.ok(!/4567|nimal|vegetarian/i.test(stored[f]), `${f} doesn't show the text`);
        }
        const list = (await api().get(`/api/invitations/${id}/guests`).set(auth(owner.token))).body.guests;
        assert.equal(list[0].email, "nimal@example.com");
        assert.match(list[0].phone, /4567/);
        assert.equal(list[0].notes, "Vegetarian");
    });

    it("encrypts on edits and imports too, and keeps empty values empty", async () => {
        const owner = await registerUser("Editing couple");
        const id = await createInvitation(owner.token);
        const g = await addGuest(owner.token, id, { name: "Kamal" });
        assert.equal((await raw(g.id)).phone, "");
        await api().patch(`/api/invitations/${id}/guests/${g.id}`).set(auth(owner.token)).send({ phone: "0711234567" });
        assert.ok(isSealed((await raw(g.id)).phone));
        // an import that updates the same guest's email
        await api()
            .post(`/api/invitations/${id}/guests/import`)
            .set(auth(owner.token))
            .send({ rows: [{ row: 2, name: "Kamal", phone: "0711234567", email: "kamal@example.com" }], dryRun: false, decisions: {} });
        const after = await raw(g.id);
        assert.ok(isSealed(after.phone));
        if (after.email) assert.ok(isSealed(after.email));
        const list = (await api().get(`/api/invitations/${id}/guests`).set(auth(owner.token))).body.guests;
        assert.match(list.find((x) => x.name === "Kamal").phone, /1234567/);
    });

    it("still reads details saved before encryption, and never shows scrambled text", async () => {
        const owner = await registerUser("Older couple");
        const id = await createInvitation(owner.token);
        const g = await addGuest(owner.token, id, { name: "Old", phone: "0779999999" });
        await mongoose.connection.db.collection("guests").updateOne({ _id: new mongoose.Types.ObjectId(g.id) }, { $set: { phone: "0778888888" } });
        let list = (await api().get(`/api/invitations/${id}/guests`).set(auth(owner.token))).body.guests;
        assert.match(list[0].phone, /8888888/);
        // a value sealed with another key reads back empty, not as scrambled text
        await mongoose.connection.db.collection("guests").updateOne({ _id: new mongoose.Types.ObjectId(g.id) }, { $set: { phone: "enc1:AAAA.BBBB.CCCC" } });
        list = (await api().get(`/api/invitations/${id}/guests`).set(auth(owner.token))).body.guests;
        assert.equal(list[0].phone, "");
    });

    it("never gives guests anyone's contact details", async () => {
        const owner = await registerUser("Guest view couple");
        const id = await createInvitation(owner.token);
        await api().post(`/api/invitations/${id}/publish`).set(auth(owner.token));
        const g = await addGuest(owner.token, id, { name: "Sunil", phone: "0761231234", email: "sunil@example.com" });
        const page = JSON.stringify((await api().get(`/api/invite/${g.token}`)).body);
        assert.ok(!/1231234|sunil@example|enc1:/.test(page));
    });

    it("seals and opens text, leaving empty and already-sealed values alone", () => {
        const s = seal("0771234567");
        assert.ok(isSealed(s));
        assert.notEqual(seal("0771234567"), s, "a new random IV each time");
        assert.equal(open(s), "0771234567");
        assert.equal(seal(""), "");
        assert.equal(seal(s), s);
        assert.equal(open("plain"), "plain");
        assert.ok(models.Guest);
    });
});

describe("Guests' phone numbers and emails are deleted 60 days after the event", () => {
    before(startDb);
    after(stopDb);
    const { clearOldContacts } = require("../src/utils/contactRetention");

    it("tells the couple the day, and deletes them on it — names, notes and replies stay", async () => {
        const owner = await registerUser("Retention couple");
        const id = await createInvitation(owner.token);
        await models.Invitation.updateOne({ _id: id }, { $set: { eventDate: "2027-01-10", ceremonies: [{ name: "Homecoming", date: "2027-01-12", time: "", venue: "", note: "" }] } });
        const inv = (await api().get(`/api/invitations/${id}`).set(auth(owner.token))).body.invitation;
        assert.equal(inv.contactsClearOn, "2027-03-13", "60 days after the last date (the homecoming)");
        assert.equal(inv.contactsCleared, false);

        const g = await addGuest(owner.token, id, { name: "Ruwan", phone: "0771112222", email: "ruwan@example.com", notes: "Table 4" });
        await models.Guest.updateOne({ _id: g.id }, { $set: { rsvpStatus: "attending" } });

        assert.equal(await clearOldContacts("2027-03-12"), 0, "not the day before");
        assert.match((await models.Guest.findById(g.id)).phone, /2222/);

        assert.equal(await clearOldContacts("2027-03-13"), 1);
        const after = await models.Guest.findById(g.id);
        assert.equal(after.phone, "");
        assert.equal(after.email, "");
        assert.equal(after.name, "Ruwan");
        assert.equal(after.notes, "Table 4");
        assert.equal(after.rsvpStatus, "attending");
        assert.equal((await api().get(`/api/invitations/${id}`).set(auth(owner.token))).body.invitation.contactsCleared, true);
        assert.equal(await clearOldContacts("2027-04-01"), 0, "only once");
    });

    it("leaves invitations without a date, and other invitations' guests, alone", async () => {
        const owner = await registerUser("Undated couple");
        const undated = await createInvitation(owner.token);
        await models.Invitation.updateOne({ _id: undated }, { $set: { eventDate: "" } });
        const later = await createInvitation(owner.token);
        await models.Invitation.updateOne({ _id: later }, { $set: { eventDate: "2099-01-01" } });
        const a = await addGuest(owner.token, undated, { name: "A", phone: "0773334444" });
        const b = await addGuest(owner.token, later, { name: "B", phone: "0775556666" });
        await clearOldContacts("2030-01-01");
        assert.match((await models.Guest.findById(a.id)).phone, /4444/);
        assert.match((await models.Guest.findById(b.id)).phone, /6666/);
    });
});
