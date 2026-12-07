// Marks the database you're connected to as PRODUCTION (real couples), once, after setting it up.
// After this, clean-users, reset-account and seed-demo refuse to run on it unless you add
// --production and type the database's name.
//
//   node src/scripts/markProduction.js          – shows which database it would mark
//   node src/scripts/markProduction.js --yes    – marks it
require("dotenv").config();
const mongoose = require("mongoose");
const { isProduction, markProduction, where } = require("../utils/scriptSafety");

async function main() {
    await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
    console.log(`Database: ${where()}`);
    if (await isProduction()) {
        console.log("Already marked as production. Nothing to do.");
        return;
    }
    if (!process.argv.includes("--yes")) {
        console.log("\nNothing was changed. To mark this database as production, run: node src/scripts/markProduction.js --yes");
        return;
    }
    await markProduction();
    console.log("Marked as PRODUCTION. Clean-up and demo scripts will now refuse to run here without --production.");
}

main()
    .catch((err) => {
        console.error(err.message);
        process.exitCode = 1;
    })
    .finally(() => mongoose.disconnect());
