# EventInvito browser tests (QA suite)

These tests open the real site in a browser (Chrome, via Playwright) and click through it the
way a couple, a guest and the admin would: signing up, making and publishing invitations,
packages and upgrades, guest lists, importing, guest replies, QR replies for printed cards and the
admin page.

They are the automatic half of the QA suite. The other half is the manual test plan
(`test-plan/EventInvito-test-plan.xlsx`), for what a machine can't judge: how things look on real
phones, WhatsApp, printing and scanning QR codes, photos and music uploads. Each automatic test is
named after its row in the test plan (e.g. `UPG-02`), and the plan's "Automated" column says which
rows these tests cover.

## Safe to run

The tests start **their own** API and website on other ports (5055 and 5174) with a **throwaway
database** (an in-memory MongoDB, the same one `npm test` uses). They never read `server/.env` and
never touch your Atlas database. Your own `npm run dev` servers can keep running.

## First time

```bash
npm install --prefix e2e
npx --prefix e2e playwright install chromium
```

(The server and client need their own `npm install` too, as for development.)

## Run

From the project folder:

```bash
npm run e2e                 # all tests, at desktop and phone size (~6–8 minutes)
npm run e2e -- -g UPG       # only the tests whose name has "UPG" (packages)
npm run e2e -- --headed     # watch the browser while it runs
npm run e2e:report          # open the last run's report (screenshots, video and a trace of each failure)
```

The first run downloads MongoDB for the throwaway database (~100 MB), once.

## When a test fails

`npm run e2e:report` shows which step failed, a screenshot, a video and a step-by-step trace. A
failure means either the site changed on purpose (update the test) or something broke (fix the
site). Tests that need dates in the past (finished events, closed replies, invitations live for
months) change the throwaway database directly — that's the only thing they do that a person
couldn't.

## Files

- `playwright.config.js` — browsers, sizes, and starting the API and website
- `harness/server.js` — the API on the throwaway database, plus a small helper the tests use to
  empty it and move dates into the past
- `tests/helpers.js` — making accounts, invitations, guests and packages quickly through the API
- `tests/*.spec.js` — the tests, one file per area of the test plan
- `fixtures/` — guest lists for the import tests
