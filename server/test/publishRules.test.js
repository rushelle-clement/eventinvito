// The first publish needs at least one guest, and admins sign in with an extra code.
const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startDb, stopDb, api, auth, registerUser, createInvitation, addGuest, COMPLETE, models } = require("./helpers");

describe("Publishing needs at least one guest", () => {
    before(async () => {
        await startDb();
        delete process.env.TEST_PUBLISH_WITHOUT_GUESTS; // the real rule
    });
    after(async () => {
        process.env.TEST_PUBLISH_WITHOUT_GUESTS = "1";
        await stopDb();
    });

    it("refuses the first publish with no guests, then publishes once one is added", async () => {
        const owner = await registerUser("No guests yet");
        const id = await createInvitation(owner.token, COMPLETE());
        const first = await api().post(`/api/invitations/${id}/publish`).set(auth(owner.token));
        assert.equal(first.status, 400);
        assert.equal(first.body.code, "no_guests");
        assert.equal((await models.Invitation.findById(id)).status, "draft");

        await addGuest(owner.token, id, { name: "Mr & Mrs Silva" });
        const second = await api().post(`/api/invitations/${id}/publish`).set(auth(owner.token));
        assert.equal(second.status, 200, JSON.stringify(second.body));
        assert.equal(second.body.invitation.status, "published");
    });

    it("lets a once-live invitation go live again even after every guest was removed", async () => {
        const owner = await registerUser("Removed everyone");
        const id = await createInvitation(owner.token, COMPLETE());
        await addGuest(owner.token, id, { name: "Only guest" });
        assert.equal((await api().post(`/api/invitations/${id}/publish`).set(auth(owner.token))).status, 200);
        assert.equal((await api().post(`/api/invitations/${id}/unpublish`).set(auth(owner.token))).status, 200);
        await models.Guest.deleteMany({ invitation: id });
        const again = await api().post(`/api/invitations/${id}/publish`).set(auth(owner.token));
        assert.equal(again.status, 200, JSON.stringify(again.body));
    });

    it("doesn't count another invitation's guests", async () => {
        const owner = await registerUser("Two drafts");
        const a = await createInvitation(owner.token, COMPLETE());
        const b = await createInvitation(owner.token, COMPLETE());
        await addGuest(owner.token, a, { name: "Guest of A" });
        const res = await api().post(`/api/invitations/${b}/publish`).set(auth(owner.token));
        assert.equal(res.body.code, "no_guests");
    });
});

describe("Admin sign-in code", () => {
    let admin;
    before(async () => {
        await startDb();
        admin = await registerUser("Site admin");
        await models.User.updateOne({ email: admin.email }, { $set: { role: "admin" } });
    });
    after(async () => {
        delete process.env.ADMIN_LOGIN_CODE;
        await stopDb();
    });
    const login = (body) => api().post("/api/auth/login").send({ email: admin.email, password: admin.password, ...body });

    it("asks admins for the code after the right password, and only signs in with the right one", async () => {
        process.env.ADMIN_LOGIN_CODE = "482913";
        const noCode = await login({});
        assert.equal(noCode.status, 401);
        assert.equal(noCode.body.code, "admin_code_needed");
        assert.equal(noCode.body.token, undefined);

        const wrong = await login({ code: "000000" });
        assert.equal(wrong.status, 401);
        assert.equal(wrong.body.code, "admin_code_wrong");
        assert.equal(wrong.body.token, undefined);

        const right = await login({ code: " 482913 " });
        assert.equal(right.status, 200);
        assert.ok(right.body.token);
    });

    it("doesn't reveal the code step for a wrong password", async () => {
        process.env.ADMIN_LOGIN_CODE = "482913";
        const res = await api().post("/api/auth/login").send({ email: admin.email, password: "WrongPass999" });
        assert.equal(res.status, 401);
        assert.notEqual(res.body.code, "admin_code_needed");
    });

    it("never asks couples for it", async () => {
        process.env.ADMIN_LOGIN_CODE = "482913";
        const couple = await registerUser("Ordinary couple");
        const res = await api().post("/api/auth/login").send({ email: couple.email, password: couple.password });
        assert.equal(res.status, 200);
    });

    it("isn't asked when no code is set on the server", async () => {
        delete process.env.ADMIN_LOGIN_CODE;
        assert.equal((await login({})).status, 200);
    });
});
