// One change at a time per invitation, for the steps that count before they add (the guest limit,
// the photo limit, a physical-card name that must be unique). Without it, two taps or two imports
// at the same moment would both see room and both add — going over the package's limit.
//
// The queue lives in this server process, which is how EventInvito runs (one server). If it ever
// runs as several copies at once, this needs a shared lock (e.g. in the database) instead.
const queues = new Map();

async function withInvitationLock(id, fn) {
    const key = String(id);
    const before = queues.get(key) || Promise.resolve();
    let release;
    const mine = new Promise((resolve) => (release = resolve));
    const tail = before.then(() => mine);
    queues.set(key, tail);
    await before;
    try {
        return await fn();
    } finally {
        release();
        if (queues.get(key) === tail) queues.delete(key);
    }
}

module.exports = { withInvitationLock };
