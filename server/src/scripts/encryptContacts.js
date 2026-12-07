// Encrypts guests' phone numbers, emails and notes saved before encryption was added (see
// utils/contactSeal.js). Safe to run more than once: already-encrypted values are left alone.
//
//   node src/scripts/encryptContacts.js          – counts what would be encrypted
//   node src/scripts/encryptContacts.js --yes    – encrypts it
//
// Run it with the same CONTACT_KEY (or JWT_SECRET) the server uses.
require("dotenv").config();
const mongoose = require("mongoose");
const { seal, isSealed } = require("../utils/contactSeal");
const { where } = require("../utils/scriptSafety");

const FIELDS = ["phone", "email", "notes"];

async function main() {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
    console.log(`Database: ${where()}`);
    const guests = mongoose.connection.db.collection("guests");
    const plain = { $or: FIELDS.map((f) => ({ [f]: { $type: "string", $nin: ["", null], $not: /^enc1:/ } })) };
    const total = await guests.countDocuments(plain);
    console.log(`Guests with contact details not yet encrypted: ${total}`);
    if (!total || !process.argv.includes("--yes")) {
        if (total) console.log("\nNothing was changed. To encrypt them, run: node src/scripts/encryptContacts.js --yes");
        return;
    }
    let done = 0;
    for await (const g of guests.find(plain).project({ phone: 1, email: 1, notes: 1 })) {
        const set = {};
        for (const f of FIELDS) if (typeof g[f] === "string" && g[f] && !isSealed(g[f])) set[f] = seal(g[f]);
        await guests.updateOne({ _id: g._id }, { $set: set });
        done += 1;
    }
    console.log(`Encrypted the contact details of ${done} guest(s).`);
}

main()
    .catch((err) => {
        console.error(err.message);
        process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
