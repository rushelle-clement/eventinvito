// The admin page (test plan: ADM-…)
const { test, expect } = require('@playwright/test')
const { couple, admin, uid, draft, publish, ok, db, day, settled, PREMIUM_DESIGN, PASSWORD } = require('./helpers')

async function openAdmin(page) {
  const a = await admin()
  await page.addInitScript((t) => window.localStorage.setItem('eventinvito.token', t), a.token)
  await page.goto('/admin')
  await settled(page)
}
const accountRow = (page, email) => page.locator('tr').filter({ hasText: email })

test.describe('Admin page', () => {
  test('ADM-09 only admins can open it', async ({ page }) => {
    const c = await couple()
    await page.addInitScript((t) => window.localStorage.setItem('eventinvito.token', t), c.token)
    await page.goto('/admin')
    await expect(page.getByRole('heading', { name: 'Accounts', level: 1 })).toHaveCount(0)
    expect((await fetch('http://localhost:5055/api/admin/users', { headers: { Authorization: `Bearer ${c.token}` } })).status).toBe(403)
  })

  test('ADM-01 create an account: name, email and password only; it starts with its free card', async ({ page }) => {
    await openAdmin(page)
    await page.getByRole('tab', { name: 'Create account' }).click()
    const email = `made-${uid()}@e2e.test`
    await page.getByLabel('Name').fill('Made By Admin')
    await page.getByLabel('Email').fill(email)
    await page.getByLabel('Password').fill(PASSWORD)
    await expect(page.getByLabel('Package')).toHaveCount(0)
    await page.getByRole('button', { name: 'Create account' }).click()
    await expect(page.getByRole('button', { name: 'Copy sign-in details' })).toBeVisible()
    await page.getByRole('tab', { name: 'Accounts' }).click()
    await page.getByPlaceholder('Search name or email').fill(email)
    await expect(accountRow(page, email)).toContainText('Free card')
    const r = await ok('/auth/login', { method: 'POST', body: { email, password: PASSWORD } })
    expect(r.user.freeCredits).toBe(1)
  })

  test('ADM-02 Waiting for payment lists invitation upgrades; Paid · upgrade it switches the package on', async ({ page }) => {
    const c = await couple()
    const id = await draft(c, { template: PREMIUM_DESIGN, fields: { partnerOne: 'Waiting', partnerTwo: 'Couple' } })
    await ok(`/invitations/${id}/upgrade`, { method: 'POST', token: c.token, body: { plan: 'signature' } })
    await openAdmin(page)
    await page.getByRole('button', { name: /Waiting for payment/ }).click()
    await page.getByPlaceholder('Search name or email').fill(c.email)
    const row = accountRow(page, c.email)
    await expect(row).toContainText('Waiting & Couple')
    await expect(row).toContainText('Signature')
    await row.getByRole('button', { name: 'Paid · upgrade it' }).click()
    await expect(row.getByRole('button', { name: 'Paid · upgrade it' })).toHaveCount(0)
    expect((await ok(`/invitations/${id}`, { token: c.token })).invitation.limits.plan).toBe('signature')
  })

  test('ADM-13 Give a package: a couple who paid before asking gets the package switched on', async ({ page }) => {
    const c = await couple()
    const id = await draft(c, { template: PREMIUM_DESIGN, fields: { partnerOne: 'Paid', partnerTwo: 'Early' } })
    expect((await fetch(`http://localhost:5055/api/invitations/${id}/publish`, { method: 'POST', headers: { Authorization: `Bearer ${c.token}` } })).status).toBeGreaterThanOrEqual(400)
    await openAdmin(page)
    await page.getByRole('tab', { name: 'Give a package' }).click()
    await page.getByPlaceholder('Name or email').fill(c.email)
    await page.getByRole('button', { name: new RegExp(c.email) }).click()
    const card = page.locator('li').filter({ hasText: 'Paid & Early' })
    await card.getByLabel('Package').selectOption('plus')
    await card.getByRole('button', { name: 'Give this package' }).click()
    await expect(card).toContainText('Switch on Premium Plus')
    await card.getByRole('button', { name: /Yes, paid/ }).click()
    await expect(page.getByRole('status')).toContainText('Premium Plus is switched on for Paid & Early')
    await expect(card.getByLabel('Package')).toHaveValue('signature')
    expect((await ok(`/invitations/${id}`, { token: c.token })).invitation.limits.plan).toBe('plus')
    await publish(c, id)
  })

  test('ADM-04 the free card can be given back by hand (0 or 1)', async ({ page }) => {
    const c = await couple()
    await publish(c, await draft(c))
    await openAdmin(page)
    await page.getByPlaceholder('Search name or email').fill(c.email)
    const row = accountRow(page, c.email)
    await row.getByRole('button', { name: 'One more Free card' }).click()
    await expect.poll(async () => (await ok('/auth/me', { token: c.token })).user.freeCredits).toBe(1)
    await expect(row.getByRole('button', { name: 'One more Free card' })).toBeDisabled()
  })

  test('ADM-10 free cards that look like the same couple are flagged; free-only accounts are counted', async ({ page }) => {
    const names = { partnerOne: `Dup${uid()}`, partnerTwo: 'Twin', eventDate: day(33) }
    for (let i = 0; i < 2; i += 1) {
      const c = await couple()
      await publish(c, await draft(c, { fields: names }))
    }
    await openAdmin(page)
    await page.getByRole('tab', { name: 'Invitations' }).click()
    await settled(page)
    await expect(page.getByText(/accounts? published only a free card/)).toBeVisible()
    await page.getByRole('button', { name: 'Free cards', exact: true }).click()
    await page.getByPlaceholder('Search names, account or email').fill(names.partnerOne)
    const flagged = page.getByText('Same names and date as a free card in 1 other account')
    await expect(flagged).toHaveCount(2)
  })

  test('ADM-11 invitations live for 2 months or more are flagged', async ({ page }) => {
    const c = await couple()
    const id = await draft(c, { fields: { partnerOne: `Long${uid()}`, partnerTwo: 'Live' } })
    await publish(c, id)
    await db.update('invitations', { _id: id }, { publishedAt: new Date(Date.now() - 70 * 86400000).toISOString() })
    await openAdmin(page)
    await page.getByRole('tab', { name: 'Invitations' }).click()
    await settled(page)
    await page.getByRole('button', { name: 'Live 2+ months' }).click()
    await expect(page.getByText(/— 2 months or more/).first()).toBeVisible()
  })

  test('ADM-07 search finds accounts by name or email', async ({ page }) => {
    const c = await couple(`Searchable ${uid()}`)
    await openAdmin(page)
    await page.getByPlaceholder('Search name or email').fill(c.name)
    await expect(accountRow(page, c.email)).toHaveCount(1)
    await expect(page.getByText(/^1 found$/)).toBeVisible()
  })
})
