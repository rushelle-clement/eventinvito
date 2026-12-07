// Guests' phone numbers, email addresses and notes are stored encrypted (AES-256-GCM), so a copy
// of the database alone doesn't reveal them. The server encrypts them when they're saved and
// decrypts them only when the couple opens their own guest list (see models/Guest.js).
//
// The key: CONTACT_KEY (any long random text; set it on the live server and keep a safe copy —
// without it the stored numbers can't be read back). Without CONTACT_KEY it's derived from
// JWT_SECRET, so changing JWT_SECRET would make existing numbers unreadable: set CONTACT_KEY in
// production. Values saved before encryption was added are plain text and still read fine;
// src/scripts/encryptContacts.js encrypts them.
const crypto = require("node:crypto");

const PREFIX = "enc1:";
let cached = null;
let warned = false;

function key() {
    const own = process.env.CONTACT_KEY;
    const source = own || process.env.JWT_SECRET;
    if (!source) throw new Error("CONTACT_KEY (or JWT_SECRET) is not set in .env");
    if (cached?.source === source) return cached.key;
    if (!own && !warned && process.env.NODE_ENV !== "test") {
        warned = true;
        console.warn("CONTACT_KEY isn't set: guest contact details are encrypted with a key made from JWT_SECRET. Set CONTACT_KEY on the live server.");
    }
    cached = { source, key: Buffer.from(crypto.hkdfSync("sha256", source, "eventinvito", "guest-contact-encryption", 32)) };
    return cached.key;
}

const isSealed = (v) => typeof v === "string" && v.startsWith(PREFIX);

// Text → what's stored. Empty stays empty (nothing to hide); already-sealed values are kept.
function seal(value) {
    if (value === undefined || value === null) return value;
    const text = String(value);
    if (!text || isSealed(text)) return text;
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", key(), iv);
    const data = Buffer.concat([cipher.update(text, "utf8"), cipher.final()]);
    return PREFIX + [iv, cipher.getAuthTag(), data].map((b) => b.toString("base64url")).join(".");
}

// What's stored → text. Plain (older) values come back as they are; a value that can't be
// decrypted (wrong key) comes back empty rather than as scrambled text.
function open(stored) {
    if (!isSealed(stored)) return stored;
    try {
        const [iv, tag, data] = stored.slice(PREFIX.length).split(".").map((p) => Buffer.from(p, "base64url"));
        const decipher = crypto.createDecipheriv("aes-256-gcm", key(), iv);
        decipher.setAuthTag(tag);
        return Buffer.concat([decipher.update(data), decipher.final()]).toString("utf8");
    } catch {
        return "";
    }
}

module.exports = { seal, open, isSealed };
