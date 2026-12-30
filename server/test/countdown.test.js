// The countdown before the reply form: optional, part of Premium Plus and Signature.
const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startDb, stopDb, api, auth, registerUser, createPublishedInvitation, addGuest, models } = require("./helpers");

describe("Countdown", () => {
    before(startDb);
    after(stopDb);

    const patch = (token, id, body) => api().patch(`/api/invitations/${id}`).set(auth(token)).send(body);
    const guestSees = async (guestToken) => (await api().get(`/api/invite/${guestToken}`)).body.invitation.countdown;

    it("is only for Premium Plus and Signature, and can always be switched off", async () => {
        const premium = await registerUser("Premium couple", { plan: "premium" });
        const pid = await createPublishedInvitation(premium.token);
        const refused = await patch(premium.token, pid, { countdown: true });
        assert.equal(refused.status, 403);
        assert.equal(refused.body.code, "needs_plus");
        assert.equal((await patch(premium.token, pid, { countdown: false })).status, 200);
        assert.equal((await patch(premium.token, pid, { countdown: "yes" })).status, 400);

        const plus = await registerUser("Plus couple", { plan: "plus" });
        const id = await createPublishedInvitation(plus.token);
        const on = await patch(plus.token, id, { countdown: true });
        assert.equal(on.status, 200);
        assert.equal(on.body.invitation.countdown, true);
        assert.equal(on.body.invitation.limits.countdown, true);
    });

    it("shows guests the countdown only when it's on and the package includes it", async () => {
        const plus = await registerUser("Plus couple 2", { plan: "plus" });
        const id = await createPublishedInvitation(plus.token);
        const guest = await addGuest(plus.token, id, { name: "Countdown Guest" });
        assert.equal(await guestSees(guest.token), false, "off by default");

        await patch(plus.token, id, { countdown: true });
        assert.equal(await guestSees(guest.token), true);

        // the package no longer includes it (e.g. changed by hand): guests don't see it
        await models.Invitation.updateOne({ _id: id }, { $set: { plan: "premium" } });
        await models.User.updateOne({ email: plus.email }, { $set: { plan: "premium" } });
        assert.equal(await guestSees(guest.token), false);
    });
});
