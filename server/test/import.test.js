// Bulk guest import: PRD section 6.10
const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startDb, stopDb, api, auth, registerUser, createInvitation, addGuest, models } = require("./helpers");

describe("Guest import", () => {
    let owner;
    let other;
    let id;

    before(async () => {
        await startDb();
        owner = await registerUser("Owner");
        other = await registerUser("Someone Else");
        id = await createInvitation(owner.token);
        await addGuest(owner.token, id, { name: "Amal Perera", phone: "0771234567" });
        await addGuest(owner.token, id, { name: "Kamala Silva", email: "kamala@example.com" });
    });
    after(stopDb);

    const send = (rows, dryRun, token = owner.token, invitationId = id) =>
        api().post(`/api/invitations/${invitationId}/guests/import`).set(auth(token)).send({ rows, dryRun });

    const ROWS = [
        { row: 2, name: "  Nimal   Fernando ", phone: "771112222", email: "NIMAL@example.com", notes: "Groom's side" },
        { row: 3, name: "", email: "noname@example.com" },
        { row: 4, name: "Julian", email: "julian@bad", phone: "abc" },
        { row: 5, name: "A. Perera", phone: "+94 77 123 4567", notes: "New number" },
        { row: 6, name: "kamala   silva" },
        { row: 7, name: "Nimal Fernando", phone: "0771112222" },
    ];

    it("is only available to the invitation's owner", async () => {
        assert.equal((await send(ROWS, true, other.token)).status, 404);
    });

    it("rejects empty and oversized imports", async () => {
        assert.equal((await send([], true)).status, 400);
        assert.equal((await send(Array.from({ length: 1001 }, (_, i) => ({ name: `G${i}` })), true)).status, 400);
    });

    it("previews without saving anything, flagging problems and duplicates", async () => {
        const before = await models.Guest.countDocuments({ invitation: id });
        const res = await send(ROWS, true);
        assert.equal(res.status, 200);
        assert.equal(await models.Guest.countDocuments({ invitation: id }), before);

        const r = Object.fromEntries(res.body.rows.map((x) => [x.row, x]));
        // tidied: spaces, lower-case email, Excel-stripped leading 0 restored
        assert.deepEqual(r[2].values, { name: "Nimal Fernando", displayName: "", phone: "0771112222", email: "nimal@example.com", notes: "Groom's side", group: "", guestCount: 1, guestCountGiven: false, cardType: "online" });
        assert.equal(r[2].action, "add");
        assert.ok(r[3].errors.name);
        assert.equal(r[3].action, "exclude");
        assert.ok(r[4].warnings.email && r[4].warnings.phone);
        assert.equal(r[4].action, "add");
        assert.equal(r[5].duplicate.type, "existing");
        assert.equal(r[5].duplicate.on, "phone");
        assert.equal(r[5].action, "skip");
        assert.equal(r[6].duplicate.on, "name");
        assert.equal(r[7].duplicate.type, "file");
        assert.equal(r[7].duplicate.row, 2);
        assert.deepEqual(
            { total: res.body.summary.total, invalid: res.body.summary.invalid, duplicates: res.body.summary.duplicates, add: res.body.summary.add },
            { total: 6, invalid: 1, duplicates: 3, add: 2 }
        );
    });

    it("applies the couple's choices, but never forces in a row with errors", async () => {
        const rows = ROWS.map((r) => ({ ...r }));
        rows[1].action = "add"; // has no name — must stay out
        rows[3].action = "update"; // update Amal with the new number
        rows[0].action = "update"; // not a duplicate — update isn't allowed, falls back to add
        const res = await send(rows, false);
        assert.equal(res.status, 200);
        assert.equal(res.body.summary.added, 2);
        assert.equal(res.body.summary.updated, 1);

        assert.equal(await models.Guest.countDocuments({ invitation: id, email: "noname@example.com" }), 0);
        const amal = await models.Guest.findOne({ invitation: id, name: "Amal Perera" });
        assert.equal(amal.phone, "+94771234567");
        assert.equal(amal.notes, "New number");
        const kamala = await models.Guest.findOne({ invitation: id, name: "Kamala Silva" });
        assert.equal(kamala.email, "kamala@example.com", "skipped duplicate left untouched");
    });

    it("gives every imported guest a working personal link", async () => {
        const list = await api().get(`/api/invitations/${id}/guests`).set(auth(owner.token));
        assert.ok(list.body.guests.every((g) => /\/i\/[A-Za-z0-9_-]{32}$/.test(g.link)));
        assert.equal(new Set(list.body.guests.map((g) => g.link)).size, list.body.guests.length);
    });

    it("imports the name on the invitation, and fills it in on an existing guest", async () => {
        const post = (rows) => api().post(`/api/invitations/${id}/guests/import`).set(auth(owner.token)).send({ rows, dryRun: false });
        const res = await post([{ row: 2, name: "Sunethra Bandara", displayName: "සුනේත්‍රා  බණ්ඩාර මහත්මිය", phone: "0779998887" }]);
        assert.equal(res.status, 200);
        const list = await api().get(`/api/invitations/${id}/guests`).set(auth(owner.token));
        const g = list.body.guests.find((x) => x.name === "Sunethra Bandara");
        assert.equal(g.displayName, "සුනේත්‍රා බණ්ඩාර මහත්මිය");
        await post([{ row: 2, name: "Sunethra Bandara", displayName: "සුනේත්‍රා බණ්ඩාර", action: "update" }]);
        const again = await api().get(`/api/invitations/${id}/guests`).set(auth(owner.token));
        assert.equal(again.body.guests.find((x) => x.id === g.id).displayName, "සුනේත්‍රා බණ්ඩාර");
    });

    it("shows what an update would change for a guest already on the list", async () => {
        const dry = (rows) => api().post(`/api/invitations/${id}/guests/import`).set(auth(owner.token)).send({ rows, dryRun: true });
        await api().post(`/api/invitations/${id}/guests/import`).set(auth(owner.token)).send({ rows: [{ row: 2, name: "Change Check", phone: "0775550001", group: "Office" }], dryRun: false });
        // (one row each: a second row for the same guest in one file is a repeat)
        const [same] = (await dry([{ row: 2, name: "Change Check", phone: "+94775550001", group: "office" }])).body.rows; // same (phone and group written differently)
        const [changed] = (await dry([{ row: 3, name: "Change Check", phone: "0775550001", displayName: "Mr & Mrs Check", email: "check@example.com" }])).body.rows;
        assert.equal(same.status, "same");
        assert.equal(changed.status, "changed");
        assert.equal(same.duplicate.type, "existing");
        assert.deepEqual(same.duplicate.changes, []);
        assert.deepEqual(
            changed.duplicate.changes.map((c) => [c.field, c.from, c.to]),
            [["displayName", "", "Mr & Mrs Check"], ["email", "", "check@example.com"]]
        );
        assert.equal(changed.action, "skip"); // still the user's choice
    });

    it("tells a check how a file fits the guest limit, but never imports over it", async () => {
        const list = await api().get(`/api/invitations/${id}/guests`).set(auth(owner.token));
        const have = list.body.guests.length;
        const send = (rows, body) => api().post(`/api/invitations/${id}/guests/import`).set(auth(owner.token)).send({ rows, ...body });
        // A file that fits: the check says how many are new and how much room is left
        const fits = await send([{ row: 2, name: "Amal Perera", phone: "0771234567" }, { row: 3, name: "Brand New Guest" }], { dryRun: true });
        assert.equal(fits.body.fit.adding, 1);
        assert.equal(fits.body.fit.over, false);
        const { limit } = fits.body.fit;
        assert.equal(fits.body.fit.room, limit - have);

        const rows = Array.from({ length: limit - have + 10 }, (_, i) => ({ row: i + 2, name: `Limit Check ${i + 1}` }));
        assert.equal((await send(rows, { dryRun: true })).body.code, "guest_limit");
        const check = await send(rows, { dryRun: true, showLimit: true });
        assert.equal(check.status, 200);
        assert.equal(check.body.fit.over, true);
        assert.equal(check.body.fit.adding, rows.length);
        assert.equal((await send(rows, { dryRun: false, showLimit: true })).status, 403);
    });

    it("asks the couple about a different name on the same phone (families share phones)", async () => {
        const res = await send(
            [
                { row: 2, name: "Rushelle", phone: "0771234567" }, // Amal Perera's phone, someone else's name
                { row: 3, name: "Mr A. Perera", phone: "0771234567" }, // Amal again (initial + title)
                { row: 4, name: "Kasun Silva", phone: "0779998888" },
                { row: 5, name: "Dev Silva", phone: "0779998888" }, // shares row 4's phone
            ],
            true
        );
        assert.equal(res.status, 200);
        const r = Object.fromEntries(res.body.rows.map((x) => [x.row, x]));
        assert.equal(r[2].duplicate.differentName, true);
        assert.equal(r[2].action, "choose", "no default: the couple decides");
        assert.deepEqual(r[2].allowedActions, ["add", "skip"], "a different person: add or skip, never overwrite");
        assert.equal(r[2].status, "shared");
        assert.equal(r[3].duplicate.differentName, false);
        assert.equal(r[3].action, "skip");
        assert.equal(r[5].duplicate.type, "file");
        assert.equal(r[5].duplicate.differentName, true);
        assert.equal(r[5].action, "choose");
        assert.equal(res.body.summary.choose, 2);

        // Importing needs a choice for each of them
        const rows = [
            { row: 2, name: "Rushelle", phone: "0771234567" },
            { row: 3, name: "Zara Fonseka", phone: "0711111111" },
        ];
        const refused = await send(rows, false);
        assert.equal(refused.status, 400);
        assert.equal(refused.body.code, "choose_rows");
        const done = await send([{ ...rows[0], action: "add" }, rows[1]], false);
        assert.equal(done.status, 200);
        assert.equal(done.body.summary.added, 2);
    });

    it("also spots a repeated Name on Invitation, and a fixed row is checked again", async () => {
        await addGuest(owner.token, id, { name: "Saman Jayasinghe", displayName: "Mr & Mrs Jayasinghe" });
        const first = await send([{ row: 2, name: "Nadeesha Jayasinghe", displayName: "mr & mrs  jayasinghe" }], true);
        const d = first.body.rows[0].duplicate;
        assert.equal(d.on, "displayName");
        assert.equal(d.guestName, "Saman Jayasinghe");
        assert.equal(first.body.rows[0].action, "choose");
        // fixed: a different name on the invitation → a normal new guest
        const fixed = await send([{ row: 2, name: "Nadeesha Jayasinghe", displayName: "Ms Nadeesha Jayasinghe" }], true);
        assert.equal(fixed.body.rows[0].duplicate, null);
        assert.equal(fixed.body.rows[0].action, "add");
    });

    it("tells a repeat within the file apart from a guest already on the list", async () => {
        const res = await send(
            [
                { row: 2, name: "Kamala Silva", email: "kamala@example.com" }, // on the list, nothing different
                { row: 3, name: "Kamala Silva", email: "kamala@example.com" }, // the same again
                { row: 4, name: "kamala silva", notes: "Aunt" }, // and again, with a note
                { row: 5, name: "Brand New Person" },
            ],
            true
        );
        const r = Object.fromEntries(res.body.rows.map((x) => [x.row, x]));
        assert.equal(r[2].status, "same");
        assert.deepEqual(r[2].allowedActions, ["skip"]);
        assert.equal(r[3].status, "repeat");
        assert.equal(r[3].duplicate.row, 2);
        assert.equal(r[4].status, "repeat");
        assert.deepEqual(r[4].allowedActions, ["skip"]);
        assert.equal(r[5].status, "new");
        assert.equal(r[5].action, "add");
    });

    it("uploading again: a guest who shares a phone is matched to themselves, not asked about again", async () => {
        // Rushelle was added earlier with Amal Perera's phone (the shared-phone test)
        const res = await send(
            [
                { row: 2, name: "Amal Perera", phone: "0771234567" },
                { row: 3, name: "Rushelle", phone: "0771234567" },
                { row: 4, name: "Kasun Silva", phone: "0779998888" },
                { row: 5, name: "Dev Silva", phone: "0779998888" },
                { row: 6, name: "Dev Silva", phone: "0779998888" }, // Dev again, not "shares Kasun's phone"
            ],
            true
        );
        const r = Object.fromEntries(res.body.rows.map((x) => [x.row, x]));
        assert.equal(r[2].status, "same");
        assert.equal(r[2].duplicate.guestName, "Amal Perera");
        assert.equal(r[3].status, "same", "Rushelle is already on the list");
        assert.equal(r[3].duplicate.guestName, "Rushelle");
        assert.equal(r[5].status, "shared");
        assert.equal(r[6].status, "repeat");
        assert.equal(r[6].duplicate.row, 5);
        assert.equal(res.body.summary.choose, 1);
    });
});
