# EventInvito

Digital wedding invitations with a personal link for every guest and RSVPs in one dashboard.
Built with MongoDB, Express, React and Node.js (MERN).

*Create. Invite. Celebrate.*

## What it does

- **Hosts** sign up, pick one of four designs (Pure Elegance, Modern Romance, Royal Red, Crimson Love), fill in their details with a live preview, and publish.
- **Guests** are added one by one or imported from Excel/CSV. Each gets a private link that greets them by name ("Dear Amal Perera").
- **Sharing**: copy a link, or open WhatsApp with the message ready. The host always presses Send.
- **RSVP**: guests answer Attending / Not attending and can change their answer until the deadline (Sri Lanka time). The server refuses late replies and replies through reset or removed links.
- **Languages**: English, Sinhala and Tamil, one per invitation.

## Project layout

```
EventInvito/
├── client/                 React app (Vite + Tailwind)
│   └── src/
│       ├── pages/          one file per screen
│       ├── components/     shared pieces (layout, forms, modal…)
│       ├── templates/      the invitation designs, wording in 3 languages, RSVP form
│       ├── context/        signed-in user
│       └── lib/            API calls, sharing, spreadsheet import
├── server/                 Express API
│   ├── src/
│   │   ├── routes/         URL → controller
│   │   ├── controllers/    the logic for each feature
│   │   ├── models/         MongoDB data (User, Template, Invitation, Guest)
│   │   ├── middleware/     sign-in checks, error responses
│   │   ├── utils/          guest-link tokens, errors, JWT
│   │   ├── config/         database connection, settings check
│   │   ├── data/           the built-in templates
│   │   └── scripts/        seed templates / demo data
│   └── test/               automated tests (npm test)
├── e2e/                    browser tests that click through the site (npm run e2e)
└── package.json            build / start scripts for deployment
```

## Run it on your computer

Needs **Node.js 20 or newer** and a **MongoDB Atlas** cluster (the free tier is fine).

1. **Settings**: copy `server/.env.example` to `server/.env` and fill in `MONGODB_URI` and `JWT_SECRET`.
2. **Atlas access**: in Atlas → *Network Access*, add your IP address.
3. **Install**:
   ```
   npm run install:all
   ```
4. **Load the templates** (once):
   ```
   cd server
   npm run seed:templates
   ```
5. **Start** the API and the website in two terminals:
   ```
   cd server && npm run dev        # http://localhost:5000
   cd client && npm run dev        # http://localhost:5173  ← open this
   ```

### Demo data

```
cd server
npm run seed:demo
```

Creates `demo@eventinvito.test` / `Demo1234` with five invitations in different states (live, Sinhala, draft, deadline passed, unpublished) and 22 guests, and prints every guest link. A second account, `other@eventinvito.test`, is for checking that users can't see each other's data. Re-running it resets only these two accounts. It refuses to run when `NODE_ENV=production`.

## Tests

There are two kinds of automatic tests, plus a manual test plan.

**Server tests** check the rules behind every feature: sign-up and sign-in, packages and upgrades,
ownership (users can't reach each other's invitations or guests), personal links, RSVP and QR
replies, the spreadsheet import, and API safety.

```
cd server
npm test
```

**Browser tests** (`e2e/`) open the site in Chrome and click through it as a couple, a guest and
the admin would — at desktop and phone size. See [e2e/README.md](e2e/README.md).

```
npm install --prefix e2e
npx --prefix e2e playwright install chromium   # once
npm run e2e
```

Both run against a temporary in-memory MongoDB, never your Atlas data. The first run downloads a
MongoDB binary (about 100 MB), so it needs internet once.

**Test plan** (`test-plan/EventInvito-test-plan.xlsx`): step-by-step checks for a person, for what
needs real eyes and devices (phones, WhatsApp, printing and scanning QR codes, photos and music).
Its "Automated" column shows which rows the browser tests already cover.

## Screens

| Address | Screen |
|---|---|
| `/` | Home |
| `/templates` | Explore invitations (public) |
| `/signin`, `/signup` | Sign in, create account |
| `/dashboard` | Host dashboard |
| `/invitations/:id/edit` | Editor with live preview, publish |
| `/invitations/:id/preview` | Full-page preview (`?guest=Name`) |
| `/invitations/:id/guests` | Manage guests, copy link, WhatsApp |
| `/invitations/:id/guests/import` | Import guests from Excel/CSV |
| `/guests` | Choose an invitation's guest list |
| `/i/:code` | A guest's personal invitation and RSVP |

## Deploying

### Vercel (site) + Render (API)

The React app goes on **Vercel** and the API on **Render**. Both deploy from this GitHub repository and redeploy on every push.

**1. Render: the API**

Render → *New* → *Blueprint* → pick this repository. It reads `render.yaml` and creates the `eventinvito-api` web service (root folder `server`, health check `/api/health`). Fill in what it asks for:

| Variable | Value |
|---|---|
| `CLIENT_URL` | your Vercel address, e.g. `https://eventinvito.vercel.app` (guest links are built from it) |
| `MONGODB_URI` | Atlas connection string |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | from Cloudinary → API Keys (leave empty to switch photo and music uploads off) |

`JWT_SECRET` is generated by Render; `NODE_ENV=production` and `TRUST_PROXY=1` are already set. If you set it up by hand instead: root directory `server`, build `npm ci --omit=dev`, start `npm start`, and the same variables. Note the service's address, e.g. `https://eventinvito-api.onrender.com`.

**2. Vercel: the site**

Vercel → *Add New Project* → import this repository → set **Root Directory** to `client` (Vite is detected). Add one environment variable:

| Variable | Value |
|---|---|
| `VITE_API_URL` | the Render address from step 1, e.g. `https://eventinvito-api.onrender.com` |

`client/vercel.json` makes every page address load the app (so `/i/…` guest links work on refresh) and adds the security headers. Its content policy allows API calls to `*.onrender.com`; if you give the API its own domain, add that domain to `connect-src` there.

**3. Finish**

- If the Vercel address differs from what you put in `CLIENT_URL`, update `CLIENT_URL` on Render. For a custom domain, set `CLIENT_URL` to it and list other addresses (e.g. the `www.` one) in `ALLOWED_ORIGINS`, comma-separated.
- Atlas → *Network Access*: Render's free plan has no fixed IP addresses, so allow `0.0.0.0/0` and keep the database password strong.
- Run `npm run seed:templates` once against the production database (from your computer, with that `MONGODB_URI` in `server/.env`).
- Render's free plan sleeps after 15 minutes without visits; the first request after that takes up to a minute while it wakes.

The server refuses to start in production if `CLIENT_URL` isn't https or `JWT_SECRET` is missing or short.

### One server instead

The server can also serve the built React app itself, so the whole site runs as **one Node.js web service** at one address (leave `VITE_API_URL` unset).

| Setting | Value |
|---|---|
| Build command | `npm run build` |
| Start command | `npm start` |
| Node version | 20 or newer |

Use the same environment variables as above, with `CLIENT_URL` set to that service's own address.

## Accounts and publishing

- **Couples sign up themselves.** Every account gets **one free card**: one invitation published with a free design. Drafts are always free.
- **Packages:** when a couple pays, choose their package on the admin page (Premium, Premium Plus or Signature). It sets each invitation's limits (guests, photos, own song, Excel download) and adds the Premium credits: 1 for Premium, 2 for Premium Plus and Signature. A published free card can be switched to an animated design by using a Premium credit.
- **Signature custom designs:** build the design like any other (a component in `client/src/templates`, a theme with `custom: true` in `themes.js`, and an entry with `custom: true` in `server/src/data/templates.js`), then run `npm run seed:templates`. It stays hidden until you give it to the couple under **Custom designs** on the admin page; then only they see it, marked "Made for you". Their last Premium credit is kept for it, so Signature gives exactly: the custom design, one other Premium design and the free card. It joins the collection for everyone once their event is over, or when you press **Add to collection**.
- Publishing uses one free card or credit; that invitation can then be edited, unpublished and published again without using another.
- **Your first admin account:** from the `server` folder run
  `npm run create-admin -- you@example.com "Your Name" "a-strong-password"` (12+ characters). Sign in, then open **Admin: accounts** from the account menu.
- **Accounts stay open** after their event (the invitation itself goes offline the day after the last event). `LOCK_AFTER_EVENT=true` closes paid accounts instead; `ALLOW_SIGNUP=false` closes sign-up.
- **Later, with payments:** add a Premium credit to the account when a payment succeeds — nothing else changes.

## Security notes

- Passwords are hashed with bcrypt; sign-in uses JWTs that expire after 7 days.
- Every invitation and guest request checks that the invitation belongs to the signed-in user. Other users get "not found".
- Guest links are 192-bit random codes. The database stores only a SHA-256 hash (for lookup) and an AES-256-GCM encrypted copy (so the host can copy the link again).
- The guest page receives only the invitation content and that guest's name, with no other guests, contact details or counts. It is marked `noindex` and not cached.
- Rate limits: sign-up/sign-in 20 per 15 minutes, guest-link views 100 and RSVPs 30 per 15 minutes, per IP.
- Security headers via Helmet, including a content security policy and `Referrer-Policy: no-referrer`.
- Exported CSV reports are protected against spreadsheet formula injection.

## Troubleshooting

| Message | Fix |
|---|---|
| `querySrv ECONNREFUSED` / `ENOTFOUND` | Your network's DNS can't look up the Atlas address. The server already uses Google/Cloudflare DNS; if it persists, restart the router, change network, or set Windows DNS to 8.8.8.8. |
| `IP that isn't whitelisted` | Add your current IP in Atlas → Network Access. Home IPs change. |
| `bad auth` | The password in `MONGODB_URI` doesn't match the Atlas database user. |
| `JWT_SECRET is missing` | Add it to `server/.env` (see `.env.example`). |
| Client shows `Failed to resolve import …` | Run `npm install` in `client/`. |

## Not built yet

From the PRD: custom design packages and requests, the admin area (Phase 5), password reset (needs an email provider), photo uploads (needs a storage choice), and a fluent-speaker review of the Sinhala and Tamil wording.
