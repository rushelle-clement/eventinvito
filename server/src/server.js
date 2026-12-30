require("dotenv").config({ quiet: true });

const { checkEnv } = require("./config/env");
checkEnv();

const app = require("./app");
const connectDB = require("./config/db");
const mongoose = require("mongoose");

const PORT = process.env.PORT || 5000;

async function startServer() {
    await connectDB();
    // One-off tidy-up for accounts from before the Printed Cards badge was kept (never stops the server)
    require("./utils/printedMembers")
        .markPrintedMembers()
        .then((n) => n && console.log(`Marked ${n} Printed Cards account(s)`))
        .catch((err) => console.error("Printed Cards tidy-up failed:", err.message));
    // Invitations paid for before the guest limits changed keep their old limits (runs once)
    require("./utils/keepOldLimits")
        .keepOldLimits()
        .then((n) => n && console.log(`Kept the old guest limits for ${n} paid invitation(s)`))
        .catch((err) => console.error("Keeping old guest limits failed:", err.message));

    if (!(process.env.ADMIN_LOGIN_CODE || "").trim()) {
        console.warn("ADMIN_LOGIN_CODE is not set: admins sign in with their password only.");
    }

    // Guests' phone numbers and emails are deleted 60 days after their event
    require("./utils/contactRetention").startContactRetention();

    const server = app.listen(PORT, () => {
        console.log(`EventInvito API running on port ${PORT}`);
    });

    // Keep idle connections open longer than whatever sits in front of us (Vite's dev proxy,
    // Render's load balancer). Node's default 5 seconds closes a connection just as the proxy
    // reuses it, and that request fails with ECONNRESET ("first click doesn't work").
    server.keepAliveTimeout = 65 * 1000;
    server.headersTimeout = 66 * 1000;

    // Finish in-flight requests and close the database cleanly when the host stops the app
    const shutdown = (signal) => {
        console.log(`${signal} received, shutting down…`);
        server.close(() => mongoose.disconnect().finally(() => process.exit(0)));
        setTimeout(() => process.exit(1), 10000).unref();
    };
    process.on("SIGTERM", () => shutdown("SIGTERM"));
    process.on("SIGINT", () => shutdown("SIGINT"));
}

startServer();
