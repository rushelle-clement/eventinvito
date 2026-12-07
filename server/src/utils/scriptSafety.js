// Safety for the scripts that delete or replace data (clean-users, reset-account, seed-demo).
//
// Before changing anything they show which database they're connected to and ask you to confirm
// in the terminal. The production database is marked once (npm run mark-production); on it these
// scripts refuse to run unless you add --production and type the database's name, so a test
// command run with the wrong connection string can't touch real couples' data.
const readline = require("node:readline/promises");
const mongoose = require("mongoose");

const META = "eventinvito_meta";

async function isProduction() {
    return Boolean(await mongoose.connection.db.collection(META).findOne({ _id: "production" }));
}

// e.g. "eventinvito" on cluster0.ab1cd.mongodb.net
function where() {
    const c = mongoose.connection;
    return `"${c.name}" on ${c.host}`;
}

async function markProduction() {
    await mongoose.connection.db.collection(META).updateOne({ _id: "production" }, { $set: { markedAt: new Date() } }, { upsert: true });
}

// Asks before a script changes data. Returns true to go ahead.
async function confirmChange(action) {
    const prod = await isProduction();
    console.log(`\n${action}`);
    console.log(`Database: ${where()}${prod ? "   <-- PRODUCTION (real couples)" : ""}`);
    if (prod && !process.argv.includes("--production")) {
        console.error("\nThis is the production database, so nothing was changed.");
        console.error("If you really mean it, run the command again with --production added.");
        return false;
    }
    if (!process.stdin.isTTY) {
        console.error("\nRun this in a terminal window so you can confirm. Nothing was changed.");
        return false;
    }
    const want = prod ? mongoose.connection.name : "yes";
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    const answer = (await rl.question(prod ? `Type the database name (${want}) to continue: ` : 'Type "yes" to continue: ')).trim();
    rl.close();
    if (answer !== want) {
        console.log("Cancelled. Nothing was changed.");
        return false;
    }
    return true;
}

module.exports = { confirmChange, isProduction, markProduction, where };
