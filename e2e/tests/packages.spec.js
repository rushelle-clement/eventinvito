// Packages belong to invitations (test plan: UPG-… and PRT-…)
// Every account has one free card. Any invitation, draft or live, can be upgraded: the couple asks
// on its card, pays, and the admin presses "Paid · upgrade it".
const { test, expect } = require('@playwright/test')
const { couple, admin, signIn, draft, publish, buyPackage, addGuest, day, ok, api, db, settled, FREE_DESIGN, PREMIUM_DESIGN } = require('./helpers')

const card = (page, title) => page.locator('li').filter({ has: page.getByRole('heading', { name: title, level: 2 }) })
const upgradeDialog = (page) => page.getByRole('dialog', { name: /^(Upgrade|Printed cards)/ })

// The admin marks it paid on the admin page (Waiting for payment → Paid · upgrade it)
async function adminActivates(browser, email) {
  const a = await admin()
  const ctx = await browser.newContext()
  await ctx.addInitScript((t) => window.localStorage.setItem('eventinvito.token', t), a.token)
  const page = await ctx.newPage()
  await page.goto('/admin')
  await settled(page)
  await page.getByRole('button', { name: /Waiting for payment/ }).click()
  await page.getByPlaceholder('Search name or email').fill(email)
  const row = page.locator('tr').filter({ hasText: email })
  await expect(row).toHaveCount(1)
  await row.getByRole('button', { name: 'Paid · upgrade it' }).first().click()
  await expect(row.getByRole('button', { name: 'Paid · upgrade it' })).toHaveCount(0)
  await ctx.close()
}

test.describe('Packages per invitation', () => {
  test('UPG-01 a Premium draft: choose a package, pay, publish — the free card stays unused', async ({ page, browser }) => {
    const c = await couple()
    await draft(c, { template: PREMIUM_DESIGN, fields: { partnerOne: 'Upeka', partnerTwo: 'Gayan' } })
    await signIn(page, c)
    await page.goto('/dashboard')
    await settled(page)
    const inv = card(page, 'Upeka & Gayan')
    await expect(inv.getByText('To publish this invitation, choose a package.')).toBeVisible()
    await inv.getByRole('button', { name: 'Choose a package' }).click()
    const dlg = upgradeDialog(page)
    await dlg.getByText('Premium Plus', { exact: true }).click()
    await expect(dlg.getByText('Your free card stays unused.')).toBeVisible()
    await dlg.getByRole('button', { name: 'Continue to payment' }).click()
    await expect(dlg).toHaveCount(0)
    await expect(inv.getByText('Waiting for its Premium Plus payment.')).toBeVisible()

    await adminActivates(browser, c.email)
    await page.reload()
    await settled(page)
    await inv.getByRole('link', { name: 'Edit' }).click()
    await settled(page)
    await page.getByRole('button', { name: 'Publish', exact: true }).click()
    await expect(page.getByText('Your invitation is live.')).toBeVisible()
    await page.goto('/dashboard')
    await expect(page.getByText('Free card: 1 left')).toBeVisible()
  })

  test('UPG-02 upgrading the published free card gives the free card back', async ({ page, browser }) => {
    const c = await couple()
    const id = await draft(c, { fields: { partnerOne: 'Free', partnerTwo: 'Card' } })
    await publish(c, id)
    await signIn(page, c)
    await page.goto('/dashboard')
    await settled(page)
    await expect(page.getByText('Free card: used')).toBeVisible()
    await card(page, 'Free & Card').getByRole('button', { name: 'Upgrade from Simple Card' }).click()
    const dlg = upgradeDialog(page)
    await dlg.getByText('Keep my current design').click()
    await dlg.getByRole('button', { name: 'Continue to payment' }).click()
    await expect(dlg).toHaveCount(0)
    await adminActivates(browser, c.email)
    await page.reload()
    await expect(page.getByText('Free card: 1 left')).toBeVisible()
    const inv = (await ok(`/invitations/${id}`, { token: c.token })).invitation
    expect(inv.limits.plan).toBe('premium')
    expect(inv.limits.guests).toBe(50)
    expect(inv.templateKey).toBe(FREE_DESIGN) // kept its design
  })

  test('UPG-03 upgrading a free card with a new Premium design and reply-by date: nothing changes until it’s paid', async ({ page, browser }) => {
    const c = await couple()
    const id = await draft(c, { fields: { partnerOne: 'Nethmi', partnerTwo: 'Isuru' } })
    await publish(c, id)
    const guest = await addGuest(c, id)
    await signIn(page, c)
    await page.goto('/dashboard')
    await settled(page)
    await card(page, 'Nethmi & Isuru').getByRole('button', { name: 'Upgrade from Simple Card' }).click()
    const dlg = upgradeDialog(page)
    await dlg.getByText('Choose a Premium design').click()
    await dlg.getByRole('radiogroup', { name: 'Premium design' }).getByRole('radio', { name: 'Noir Rouge' }).click()
    await expect(dlg.getByRole('button', { name: 'Continue to payment' })).toBeDisabled() // a reply-by date is needed
    await dlg.locator('input[type=date]').fill(day(20))
    await dlg.getByRole('button', { name: 'Continue to payment' }).click()
    await expect(dlg).toHaveCount(0)
    await expect(card(page, 'Nethmi & Isuru').getByText(/Noir Rouge/)).toBeVisible()
    expect((await ok(`/invitations/${id}`, { token: c.token })).invitation.templateKey).toBe(FREE_DESIGN)

    await adminActivates(browser, c.email)
    const inv = (await ok(`/invitations/${id}`, { token: c.token })).invitation
    expect(inv.templateKey).toBe(PREMIUM_DESIGN)
    expect(inv.rsvpDeadline).toBe(day(20))
    expect(inv.status).toBe('published')
    const g = await browser.newPage()
    await g.goto(guest.path)
    await g.getByRole('button', { name: 'Open Invitation' }).click()
    await expect(g.getByText('Kindly respond by')).toBeVisible() // same link, new design with a reply-by date
  })

  test('UPG-04 the couple can change their mind before paying', async ({ page }) => {
    const c = await couple()
    await draft(c, { template: PREMIUM_DESIGN, fields: { partnerOne: 'Maybe', partnerTwo: 'Later' } })
    await signIn(page, c)
    await page.goto('/dashboard')
    await settled(page)
    const inv = card(page, 'Maybe & Later')
    await inv.getByRole('button', { name: 'Choose a package' }).click()
    await upgradeDialog(page).getByRole('button', { name: 'Continue to payment' }).click()
    await inv.getByRole('button', { name: 'Cancel' }).click()
    await expect(inv.getByRole('button', { name: 'Choose a package' })).toBeVisible()
  })

  test('UPG-05 a paid Premium design loses the Sample mark', async ({ page }) => {
    const c = await couple()
    const id = await draft(c, { template: PREMIUM_DESIGN })
    await buyPackage(c, id, 'premium')
    await signIn(page, c)
    await page.goto(`/invitations/${id}/edit`)
    await settled(page)
    await expect(page.getByText(/This invitation is Premium\. You can publish it any time\./)).toBeVisible()
    await expect(page.locator('[style*="Sample"]')).toHaveCount(0)
  })

  test('UPG-06 once its event has taken place, an invitation can’t be published again', async ({ page }) => {
    const c = await couple()
    const id = await draft(c)
    await publish(c, id)
    await db.update('invitations', { _id: id }, { eventDate: day(-3), ceremonies: [] })
    await ok(`/invitations/${id}/unpublish`, { method: 'POST', token: c.token })
    await signIn(page, c)
    await page.goto(`/invitations/${id}/edit`)
    await settled(page)
    await page.getByRole('button', { name: 'Publish', exact: true }).click()
    await expect(page.getByText(/already taken place|has ended|finished/i).first()).toBeVisible()
    expect((await api(`/invitations/${id}/publish`, { method: 'POST', token: c.token })).code).toBe('finished')
  })

  test('UPG-07 the Signature and Plus limits switch on at once on a live invitation', async () => {
    const c = await couple()
    const id = await draft(c, { template: PREMIUM_DESIGN })
    await buyPackage(c, id, 'premium')
    await publish(c, id)
    await buyPackage(c, id, 'plus')
    const inv = (await ok(`/invitations/${id}`, { token: c.token })).invitation
    expect(inv.limits.plan).toBe('plus')
    expect(inv.limits.agenda).toBe(true)
    expect(inv.status).toBe('published')
    expect((await api(`/invitations/${id}/upgrade`, { method: 'POST', token: c.token, body: { plan: 'premium' } })).status).toBe(400) // never down
  })
})

test.describe('Printed Cards', () => {
  test('PRT-02 / PRT-03 / PRT-04 start printed cards, choose 100 guests (Rs. 1,500), pay, then publish', async ({ page, browser }) => {
    const c = await couple()
    await signIn(page, c)
    await page.goto('/dashboard')
    await settled(page)
    await page.getByRole('button', { name: 'New printed cards (QR)' }).click()
    const start = page.getByRole('dialog')
    await expect(start).toContainText('Rs. 1,000')
    await start.getByRole('button', { name: /start|create|continue/i }).last().click()
    await expect(page).toHaveURL(/\/edit/)
    const id = page.url().match(/invitations\/([a-f0-9]+)/)[1]
    await ok(`/invitations/${id}`, { method: 'PATCH', token: c.token, body: { partnerOne: 'Paper', partnerTwo: 'Cards', eventDate: day(50), eventTime: '17:00', venueName: 'Cinnamon Grand', rsvpDeadline: day(40) } })
    await page.reload()
    await settled(page)
    await expect(page.getByText('Printed Cards is Rs. 1,000 for one QR code and 75 guests')).toBeVisible()
    await page.getByRole('button', { name: 'Pay for printed cards · from Rs. 1,000' }).click()
    // PRT-05: they choose how many guests: 75 included, Rs. 20 for each one more
    const pay = upgradeDialog(page)
    await pay.getByLabel('Number of guests').fill('100')
    await expect(pay).toContainText('Rs. 1,500')
    await pay.getByRole('button', { name: 'Continue to payment' }).click()
    await adminActivates(browser, c.email)
    expect((await ok(`/invitations/${id}`, { token: c.token })).invitation.limits.guests).toBe(100)
    await page.reload()
    await settled(page)
    await page.getByRole('button', { name: 'Publish', exact: true }).click()
    await expect(page.getByText('Your QR reply page is live.')).toBeVisible()
    await page.goto('/dashboard')
    await expect(page.getByText('Free card: 1 left')).toBeVisible() // printed cards don't use the free card
  })

  test('PRT-13 printed cards and online invitations can sit side by side; printed cards can’t become Premium Plus', async () => {
    const c = await couple()
    const r = await ok('/invitations', { method: 'POST', token: c.token, body: { printed: true, eventType: 'wedding' } })
    await ok(`/invitations/${r.invitation.id}`, { method: 'PATCH', token: c.token, body: { partnerOne: 'A', partnerTwo: 'B', eventDate: day(50), eventTime: '17:00', venueName: 'Hall', rsvpDeadline: day(40) } })
    await buyPackage(c, r.invitation.id, 'printed')
    await publish(c, r.invitation.id)
    const online = await draft(c)
    await publish(c, online) // the free card next to printed cards: fine
    expect((await api(`/invitations/${r.invitation.id}/upgrade`, { method: 'POST', token: c.token, body: { plan: 'plus' } })).status).toBeGreaterThanOrEqual(400) // printed cards can't become Plus
  })
})
