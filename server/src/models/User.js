const mongoose = require("mongoose");

const ROLES = ["customer", "admin"];

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100,
        },
        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            maxlength: 254,
        },
        passwordHash: {
            type: String,
            required: true,
            select: false, // never returned unless explicitly requested
        },
        role: {
            type: String,
            enum: ROLES,
            default: "customer",
        },
        // How many more invitations this account may publish. Publishing a new invitation uses
        // one; that invitation can then be unpublished and published again for free. Accounts
        // get credits from the admin page now, and from payments later.
        publishCredits: { type: Number, default: 0, min: 0 },
        // Paid invitations it may still publish, per package (one per package bought). Publishing
        // uses one, and that invitation keeps that package. See utils/packages.js
        credits: {
            premium: { type: Number, default: 0, min: 0 },
            plus: { type: Number, default: 0, min: 0 },
            signature: { type: Number, default: 0, min: 0 },
        },
        // Free cards: invitations it may publish with a free (static) design. Every new account
        // gets one; animated designs always need a (paid) publish credit.
        freeCredits: { type: Number, default: 0, min: 0 },
        // Printed Cards package: invitations it may publish as printed cards with a QR code only
        // (no online design). A separate allowance from the Premium credits.
        printedCredits: { type: Number, default: 0, min: 0 },
        // Has (had) the Printed Cards package: stays true after its credit is used, so the account
        // keeps its Printed Cards badge and can start more printed-card drafts
        printedMember: { type: Boolean, default: false },
        // Turned off by an admin: can't sign in
        disabled: { type: Boolean, default: false },
        // Set by an admin: keep the account open after its invitation has ended
        keepAccess: { type: Boolean, default: false },
        // The package the couple paid for (free, premium, plus, signature): sets each
        // invitation's guest limit, photos, own song and Excel download. See utils/packages.js
        plan: { type: String, enum: ["free", "premium", "plus", "signature"] },
        // The package chosen at sign-up, waiting for payment. The admin activates it (which sets
        // the package and adds its credit) and this is cleared. Empty for free accounts.
        requestedPlan: { type: String, enum: ["premium", "plus", "signature", "printed"] },

        // Forgot password: a hash of the one-time link's secret and when it stops working.
        // Only the hash is kept, so a database leak can't be used to reset passwords.
        resetTokenHash: { type: String, select: false },
        resetTokenExpires: { type: Date, select: false },
        // When the password last changed: sign-ins from before then are signed out
        passwordChangedAt: { type: Date },
    },
    { timestamps: true }
);

// A sign-in token issued before the password last changed is no longer valid
userSchema.methods.tokenStillValid = function (issuedAtSeconds) {
    if (!this.passwordChangedAt) return true;
    return issuedAtSeconds * 1000 >= this.passwordChangedAt.getTime();
};

// Shape sent to the client — no password hash, no internal fields
userSchema.methods.toPublicJSON = function () {
    return {
        id: this._id.toString(),
        name: this.name,
        email: this.email,
        role: this.role,
        // Paid invitations still to publish: in total, and per package
        ...(() => {
            const credits = require("../utils/packages").creditsOf(this);
            return { publishCredits: credits.premium + credits.plus + credits.signature, credits };
        })(),
        freeCredits: this.freeCredits || 0,
        printedCredits: this.printedCredits || 0,
        printedMember: Boolean(this.printedMember || this.printedCredits > 0),
        plan: require("../utils/packages").accountPlan(this),
        requestedPlan: this.requestedPlan || null,
        createdAt: this.createdAt,
    };
};

module.exports = mongoose.model("User", userSchema);
module.exports.ROLES = ROLES;
