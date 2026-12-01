// Signing up: every account starts with its free card, whatever was chosen on the old sign-up form.
// Packages are bought per invitation (see onePackage.test.js).
const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { startDb, stopDb, api } = require("./helpers");

describe("Signing up", () => {
    before(async () => {
        await startDb();
        process.env.SIGNUP_CREDITS = "0"; // real sign-ups: nothing but the free card
    });
    after(async () => {
        process.env.SIGNUP_CREDITS = "50";
        await stopDb();
    });

    it("gives every new account its free card, and no package", async () => {
        let n = 0;
        for (const pkg of [undefined, "free", "premium", "printed"]) {
            n += 1;
            const res = await api().post("/api/auth/register").send({ name: `Couple ${n}`, email: `s${n}-${Date.now()}@test.local`, password: "Password123", ...(pkg && { package: pkg }) });
            assert.equal(res.status, 201);
            assert.equal(res.body.user.freeCredits, 1);
            assert.equal(res.body.user.publishCredits, 0);
            assert.equal(res.body.user.requestedPlan, null, "nothing waits for payment on the account");
        }
    });
});
