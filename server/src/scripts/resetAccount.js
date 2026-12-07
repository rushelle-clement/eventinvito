// Starts one account over as a new Simple Card (free) account: removes its invitations, guests and
// uploaded files, and sets it back to the free card with no packages or upgrades waiting. The
// account itself (name, email, password) stays. Handy for testing the packages again.
//
//   npm run reset-account -- --email=test@example.com          – shows what would change, changes nothing
//   npm run reset-account -- --email=test@example.com --yes    – does it (can't be undone)
//
// Uses MONGODB_URI from server/.env, so check that it points at the database you mean.

require("dotenv").config({ quiet: true });
const mongoose = require("mongoose");
const connectDB = require("../config/db");
const { confirmChange } = require("../utils/scriptSafety");
const User = require("../models/User");
const Invitation = require("../models/Invitation");
const Guest = require("../models/Guest");
const cloudinary = require("../utils/cloudinary");

// The files an invitation has on Cloudinary: [publicId, resourceType]
function filesOf(inv) {
    const files = (inv.photos || []).map((p) => [p.publicId, "image"]);
    if (inv.logo?.publicId) files.push([inv.logo.publicId, "image"]);
    if (inv.customMusic?.publicId) files.push([inv.customMusic.publicId, "video"]); // Cloudinary keeps audio as "video"
    return files.filter(([id]) => id);
}

async function main() {
    const apply = process.argv.includes("--yes");
    const email = (process.argv.find((a) => a.startsWith("--email=")) || "").slice("--email=".length).trim().toLowerCase();
    if (!email) {
        console.error("Say which account: npm run reset-account -- --email=test@example.com");
        process.exit(1);
    }
    await connectDB();
    const user = await User.findOne({ email });
    if (!user) {
        console.error(`No account with the email ${email}, so nothing was changed.`);
        return mongoose.disconnect();
    }
    if (user.role === "admin") {
        console.error(`${email} is an admin account, so nothing was changed.`);
        return mongoose.disconnect();
    }
    const invitations = await Invitation.find({ owner: user._id }).select("partnerOne partnerTwo celebrant companyName status photos logo customMusic");
    const guests = await Guest.countDocuments({ owner: user._id });
    const files = invitations.flatMap(filesOf);

    console.log(`Database: ${mongoose.connection.name}`);
    console.log(`Account: ${user.name} <${email}> (keeps its name, email and password)`);
    console.log(`To remove: ${invitations.length} invitation(s), ${guests} guest(s), ${files.length} uploaded file(s)`);
    for (const inv of invitations) console.log(`  - ${[inv.partnerOne, inv.partnerTwo].filter(Boolean).join(" & ") || inv.celebrant || inv.companyName || "Untitled"} · ${inv.status}`);
    console.log("Then: Simple Card with its free card, no packages, nothing waiting for payment");

    if (!apply) {
        console.log(`\nNothing was changed. To do it, run: npm run reset-account -- --email=${email} --yes`);
        return mongoose.disconnect();
    }
    if (!(await confirmChange(`Resetting ${email}: removing ${invitations.length} invitation(s) and ${guests} guest(s). This can't be undone.`))) return mongoose.disconnect();

    let filesRemoved = 0;
    for (const [publicId, type] of files) {
        await cloudinary
            .deleteResource(publicId, type)
            .then(() => (filesRemoved += 1))
            .catch((err) => console.warn(`  Couldn't remove file ${publicId}: ${err.message}`));
    }
    const g = await Guest.deleteMany({ owner: user._id });
    const i = await Invitation.deleteMany({ owner: user._id });
    await User.updateOne(
        { _id: user._id },
        {
            $set: { plan: "free", freeCredits: 1, publishCredits: 0, printedCredits: 0, printedMember: false, credits: { premium: 0, plus: 0, signature: 0 } },
            $unset: { requestedPlan: "" },
        }
    );
    console.log(`\nDone: removed ${i.deletedCount} invitation(s), ${g.deletedCount} guest(s), ${filesRemoved} file(s). ${email} is a Simple Card account again.`);
    await mongoose.disconnect();
}

main().catch(async (err) => {
    console.error(err);
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
});
