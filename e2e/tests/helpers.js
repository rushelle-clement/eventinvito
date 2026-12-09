// Shared helpers for the browser tests. Setting up (accounts, invitations, guests) goes straight
// to the API, so each test only clicks through the part it is checking.
const { expect } = require('@playwright/test')
const { API_PORT, CONTROL_PORT, ADMIN, PASSWORD } = require('../harness/settings')

const API = `http://localhost:${API_PORT}/api`

let n = 0
const uid = () => `${Date.now().toString(36)}${(n += 1)}`

// Date N days from today in Sri Lanka (YYYY-MM-DD), as the forms use
function day(offset = 0) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Colombo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date(Date.now() + offset * 86400000))
}

async function api(path, { method = 'GET', body, token } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  return { status: res.status, ...data }
}

// The same call, failing the test with the server's message if it doesn't work
async function ok(path, opts) {
  const r = await api(path, opts)
  if (r.status >= 400) throw new Error(`${opts?.method || 'GET'} ${path} → ${r.status} ${r.message || ''} ${JSON.stringify(r.errors || '')}`)
  return r
}

// The test-only helper service (see harness/server.js)
async function control(path, body) {
  const res = await fetch(`http://127.0.0.1:${CONTROL_PORT}${path}`, { method: 'POST', body: JSON.stringify(body || {}) })
  const data = await res.json()
  if (!res.ok) throw new Error(data.error)
  return data
}
const db = {
  update: (model, filter, set, unset) => control('/update', { model, filter, set, unset }),
  find: async (model, filter) => (await control('/find', { model, filter })).docs,
}

// A new couple account (signed up like a real couple: just the free card)
async function couple(name = 'Amaya Perera') {
  const email = `couple-${uid()}@e2e.test`
  const r = await ok('/auth/register', { method: 'POST', body: { name, email, password: PASSWORD } })
  return { email, token: r.token, id: r.user.id, name }
}

let adminToken
async function admin() {
  if (!adminToken) adminToken = (await ok('/auth/login', { method: 'POST', body: { email: ADMIN.email, password: ADMIN.password, code: ADMIN.code } })).token
  return { email: ADMIN.email, token: adminToken }
}

// Open the site already signed in as this account
async function signIn(page, account) {
  await page.addInitScript((t) => window.localStorage.setItem('eventinvito.token', t), account.token)
}

// Everything a wedding invitation needs to be published
const WEDDING = (extra = {}) => ({
  eventType: 'wedding',
  partnerOne: 'Amaya',
  partnerTwo: 'Nuwan',
  eventDate: day(60),
  eventTime: '16:00',
  venueName: 'Mount Lavinia Hotel',
  address: '100 Hotel Road, Mount Lavinia',
  ...extra,
})
// Free designs have no reply-by date; Premium designs need one
const FREE_DESIGN = 'ivory-classic'
const FREE_DESIGN_2 = 'simple-lotus'
const PREMIUM_DESIGN = 'noir-rouge'

async function draft(account, { template = FREE_DESIGN, fields = {} } = {}) {
  const r = await ok('/invitations', { method: 'POST', token: account.token, body: { templateKey: template } })
  const id = r.invitation.id
  const premium = template !== FREE_DESIGN && template !== FREE_DESIGN_2
  await ok(`/invitations/${id}`, { method: 'PATCH', token: account.token, body: WEDDING({ ...(premium && { rsvpDeadline: day(45) }), ...fields }) })
  return id
}

const publish = (account, id) => ok(`/invitations/${id}/publish`, { method: 'POST', token: account.token })

// A package for one invitation: the couple asks, the admin marks it paid
async function buyPackage(account, id, plan = 'premium', extra = {}) {
  await ok(`/invitations/${id}/upgrade`, { method: 'POST', token: account.token, body: { plan, ...extra } })
  await ok(`/admin/invitations/${id}/upgrade`, { method: 'POST', token: (await admin()).token })
}

// A published invitation on a package (Premium design, reply-by date)
async function liveInvitation(account, plan = 'premium', fields = {}) {
  const id = await draft(account, { template: PREMIUM_DESIGN, fields })
  await buyPackage(account, id, plan)
  await publish(account, id)
  return id
}

async function addGuest(account, id, guest = {}) {
  const body = { name: 'Kamal Silva', ...guest }
  // a printed-card guest needs the name written on their card: the guest name unless the test gives one
  if (body.cardType === 'physical' && body.displayName === undefined) body.displayName = body.name
  const r = await ok(`/invitations/${id}/guests`, { method: 'POST', token: account.token, body })
  const g = r.guest
  return { ...g, token: g.link ? g.link.split('/i/')[1] : null, path: g.link ? `/i/${g.link.split('/i/')[1]}` : null }
}

// Printed cards (paper cards with a QR code), paid for and published; returns its QR reply code
async function livePrinted(account, fields = {}) {
  const r = await ok('/invitations', { method: 'POST', token: account.token, body: { printed: true, eventType: 'wedding' } })
  const id = r.invitation.id
  await ok(`/invitations/${id}`, { method: 'PATCH', token: account.token, body: { ...WEDDING({ rsvpDeadline: day(45) }), address: '', ...fields } })
  await buyPackage(account, id, 'printed')
  const pub = await publish(account, id)
  return { id, code: pub.invitation.qr?.code }
}

// Wait for the app to finish loading (no "Loading…" spinner left)
async function settled(page) {
  await page.waitForLoadState('networkidle')
  await expect(page.locator('.ldr-wrap')).toHaveCount(0, { timeout: 20_000 })
}

module.exports = { uid, day, api, ok, db, couple, admin, signIn, WEDDING, FREE_DESIGN, FREE_DESIGN_2, PREMIUM_DESIGN, draft, publish, buyPackage, liveInvitation, addGuest, livePrinted, settled, PASSWORD, ADMIN }
