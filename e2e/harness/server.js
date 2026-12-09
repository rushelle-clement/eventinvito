// Starts the EventInvito API for the browser tests, on a throwaway database.
//
// - Database: a temporary in-memory MongoDB (mongodb-memory-server, the same one `npm test` uses),
//   so the tests never touch your real Atlas data. Set E2E_MONGODB_URI to use another database
//   instead — it is emptied before every run, so never point it at real data.
// - server/.env is NOT read: everything the tests need is set here (no Cloudinary, no email).
// - A small helper service on E2E_CONTROL_PORT (127.0.0.1 only) lets the tests empty the database
//   and change things a browser can't, e.g. move an event into the past.
//
// Started by playwright.config.js; you don't run it yourself.

const path = require("node:path");
const http = require("node:http");

const SERVER = path.join(__dirname, "..", "..", "server");
const fromServer = (id) => require(require.resolve(id, { paths: [SERVER] }));

const { API_PORT, CONTROL_PORT, CLIENT_PORT, ADMIN } = require("./settings");

Object.assign(process.env, {
    NODE_ENV: "test", // no rate limits: the tests sign in and reply many times quickly
    PORT: String(API_PORT),
    CLIENT_URL: `http://localhost:${CLIENT_PORT}`,
    JWT_SECRET: "e2e-only-secret-0123456789-0123456789-0123456789",
    JWT_EXPIRES_IN: "7d",
    ALLOW_SIGNUP: "true",
    SIGNUP_CREDITS: "0",
    LOCK_AFTER_EVENT: "",
    ADMIN_LOGIN_CODE: ADMIN.code, // admins type it after their password
    // Most tests publish without adding guests first (E2E_GUEST_RULE=1 keeps the real rule)
    TEST_PUBLISH_WITHOUT_GUESTS: process.env.E2E_GUEST_RULE === "1" ? "" : "1",
    CONTACT_EMAIL: "hello@eventinvito.test",
    CONTACT_PHONE: "0771234567",
    CLOUDINARY_CLOUD_NAME: "e2ecloud", // photo links only (uploads stay off: no key or secret); tests answer them from fixtures/
    CLOUDINARY_API_KEY: "",
    CLOUDINARY_API_SECRET: "",
    BREVO_API_KEY: "",
    EMAIL_FROM: "",
});

const mongoose = fromServer("mongoose");
const bcrypt = fromServer("bcryptjs");
const app = require(path.join(SERVER, "src", "app"));
const User = require(path.join(SERVER, "src", "models", "User"));
const Guest = require(path.join(SERVER, "src", "models", "Guest"));
const Invitation = require(path.join(SERVER, "src", "models", "Invitation"));
const Template = require(path.join(SERVER, "src", "models", "Template"));
const templates = require(path.join(SERVER, "src", "data", "templates"));

let mongod;

async function connect() {
    let uri = process.env.E2E_MONGODB_URI;
    if (!uri) {
        const { MongoMemoryServer } = fromServer("mongodb-memory-server");
        mongod = await MongoMemoryServer.create();
        uri = mongod.getUri("eventinvito-e2e");
    }
    await mongoose.connect(uri);
}

// Empty the database: just the designs and the admin account again
async function reset() {
    const db = mongoose.connection.db;
    for (const c of await db.listCollections().toArray()) {
        if (!c.name.startsWith("system.")) await db.collection(c.name).deleteMany({});
    }
    await Promise.all([User.init(), Guest.init(), Invitation.init(), Template.init()]);
    for (const t of templates) await Template.updateOne({ key: t.key }, { $set: t }, { upsert: true });
    await User.create({ name: ADMIN.name, email: ADMIN.email, passwordHash: await bcrypt.hash(ADMIN.password, 10), role: "admin" });
}

const models = { users: User, invitations: Invitation, guests: Guest };

// The helper service: POST /reset, POST /update { model, filter, set }, POST /find { model, filter }
function control() {
    return http
        .createServer(async (req, res) => {
            let body = "";
            for await (const chunk of req) body += chunk;
            const send = (status, data) => {
                res.writeHead(status, { "Content-Type": "application/json" });
                res.end(JSON.stringify(data));
            };
            try {
                const input = body ? JSON.parse(body) : {};
                if (req.url === "/health") return send(200, { ok: true });
                if (req.url === "/reset") {
                    await reset();
                    return send(200, { ok: true });
                }
                const Model = models[input.model];
                if (!Model) return send(400, { error: `unknown model ${input.model}` });
                if (req.url === "/update") {
                    const r = await Model.updateMany(input.filter || {}, { $set: input.set || {}, ...(input.unset && { $unset: input.unset }) });
                    return send(200, { matched: r.matchedCount });
                }
                if (req.url === "/find") return send(200, { docs: await Model.find(input.filter || {}).lean() });
                send(404, { error: "not found" });
            } catch (err) {
                send(500, { error: err.message });
            }
        })
        .listen(CONTROL_PORT, "127.0.0.1");
}

async function main() {
    await connect();
    await reset();
    const server = app.listen(API_PORT, () => console.log(`[e2e] API on http://localhost:${API_PORT}`));
    const ctl = control();
    const stop = async () => {
        server.close();
        ctl.close();
        await mongoose.disconnect().catch(() => {});
        if (mongod) await mongod.stop().catch(() => {});
        process.exit(0);
    };
    process.on("SIGTERM", stop);
    process.on("SIGINT", stop);
}

main().catch((err) => {
    console.error("[e2e] could not start the API:", err);
    process.exit(1);
});
