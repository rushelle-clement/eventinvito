// Guest limits changed (Premium 150 → 50, Premium Plus 300 → 100, Signature 500 → 200, Printed
// Cards 150 → 75 plus Rs. 20 per extra guest). Invitations already paid for under the old limits
// keep them: this marks each of them `oldLimits` (utils/packages.js limitsFor reads it). Runs once,
// when the server first starts with the new limits; a note in the `migrations` collection stops it
// from running again, so invitations paid for afterwards get the new limits.
const mongoose = require("mongoose");
const Invitation = require("../models/Invitation");

const MIGRATION = "guest-limits-50-100-200-75";

async function keepOldLimits() {
    const done = mongoose.connection.db.collection("migrations");
    if (await done.findOne({ _id: MIGRATION })) return 0;
    const res = await Invitation.updateMany(
        {
            oldLimits: { $ne: true },
            $or: [{ plan: { $in: ["premium", "plus", "signature", "printed"] } }, { creditUsed: true, creditKind: { $in: ["premium", "printed"] } }],
        },
        { $set: { oldLimits: true } }
    );
    await done.updateOne({ _id: MIGRATION }, { $set: { at: new Date(), marked: res.modifiedCount ?? 0 } }, { upsert: true });
    return res.modifiedCount ?? 0;
}

module.exports = { keepOldLimits, MIGRATION };
