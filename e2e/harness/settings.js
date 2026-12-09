// Ports and the admin account for the browser tests. Different ports from `npm run dev`
// (5000 / 5173), so the tests can run while your own dev servers are running.
module.exports = {
    API_PORT: Number(process.env.E2E_API_PORT || 5055),
    CONTROL_PORT: Number(process.env.E2E_CONTROL_PORT || 5056),
    CLIENT_PORT: Number(process.env.E2E_CLIENT_PORT || 5174),
    ADMIN: { name: "QA Admin", email: "admin@e2e.test", password: "Admin12345", code: "246810" },
    PASSWORD: "Password123", // every test account's password
};
