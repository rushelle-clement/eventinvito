// The invitation editor and publishing (test plan: EDT-…)
const { test, expect } = require('@playwright/test')
const { couple, signIn, draft, publish, buyPackage, addGuest, day, ok, settled, FREE_DESIGN, FREE_DESIGN_2, PREMIUM_DESIGN } = require('./helpers')

// Open one of the editor's numbered sections
async function openSection(page, name) {
  const btn = page.getByRole('button', { name: new RegExp(`^\\d+\\. ${name}`) })
  if ((await btn.getAttribute('aria-expanded')) !== 'true') await btn.click()
}
const preview = (page) => page.locator('article').first()

test.describe('Invitation editor', () => {
  test('EDT-02 / EDT-06 / EDT-08 / EDT-09 fill in a new free card, save it and publish it', async ({ page }) => {
    const c = await couple()
    const r = await ok('/invitations', { method: 'POST', token: c.token, body: { templateKey: FREE_DESIGN } })
    await signIn(page, c)
    await page.goto(`/invitations/${r.invitation.id}/edit`)
    await settled(page)

    // EDT-08: the checklist lists what's missing, and Publish waits for it
    await expect(page.getByRole('heading', { name: 'Before you can publish' })).toBeVisible()

    // EDT-02: the preview follows what's typed
    await openSection(page, 'Event Details')
    await page.getByLabel('First partner').fill('Sachini')
    await page.getByLabel('Second partner').fill('Pasan')
    await expect(preview(page)).toContainText('Sachini')
    await page.getByLabel('Event date').fill(day(40))
    await page.getByLabel('Start time').fill('10:30')
    await openSection(page, 'Venue')
    await page.getByLabel('Venue name').fill('Galle Face Hotel')
    await page.getByLabel('Address').fill('2 Galle Road, Colombo 3')
    await expect(preview(page)).toContainText('Galle Face Hotel')

    // EDT-06: unsaved changes, then Ctrl+S saves
    await expect(page.getByText('Unsaved changes')).toBeVisible()
    await page.keyboard.press('Control+s')
    await expect(page.getByText('All changes saved')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Ready to publish' })).toBeVisible()

    // EDT-09: a free design publishes with the free card
    await expect(page.getByText(/publishing it uses your free card/i)).toBeVisible()
    await page.getByRole('button', { name: 'Publish', exact: true }).click()
    await expect(page.getByText('Your invitation is live.')).toBeVisible()
    await page.goto('/dashboard')
    await expect(page.getByText('Free card: used')).toBeVisible()
  })

  test('EDT-10 a second free design needs its own package once the free card is used', async ({ page }) => {
    const c = await couple()
    await publish(c, await draft(c))
    const second = await draft(c, { template: FREE_DESIGN_2 })
    await signIn(page, c)
    await page.goto(`/invitations/${second}/edit`)
    await settled(page)
    await expect(page.getByText('Your free card has already been used.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Publish', exact: true })).toBeDisabled()
    await page.getByRole('button', { name: 'Choose a package' }).click()
    await expect(page.getByRole('dialog', { name: /^Upgrade/ })).toBeVisible()
  })

  test('EDT-11 a Premium design needs a package, and its preview carries the Sample mark', async ({ page }) => {
    const c = await couple()
    const id = await draft(c, { template: PREMIUM_DESIGN })
    await signIn(page, c)
    await page.goto(`/invitations/${id}/edit`)
    await settled(page)
    await expect(page.getByText(/This invitation uses a Premium design\. Choose a package/)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Publish', exact: true })).toBeDisabled()
    // The checklist doesn't say "Ready to publish" while it still needs its package
    await expect(page.getByRole('heading', { name: 'Details complete' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Ready to publish' })).toHaveCount(0)
    await expect(page.locator('[style*="Sample"]')).toHaveCount(1) // the Sample mark, on the preview only
    await page.goto(`/invitations/${id}/preview`)
    // on a computer the preview starts in a phone; the mark is on the invitation inside it
    await expect(page.frameLocator('iframe[title="Invitation preview on a phone"]').locator('[style*="Sample"]')).toHaveCount(1)
    await page.getByRole('button', { name: 'Desktop', exact: true }).click()
    await expect(page.locator('[style*="Sample"]')).toHaveCount(1)
  })

  test('EDT-13 unpublish and publish again: links pause, and publishing again needs nothing new', async ({ page, browser }) => {
    const c = await couple()
    const id = await draft(c)
    await publish(c, id)
    const guest = await addGuest(c, id)
    await signIn(page, c)
    await page.goto(`/invitations/${id}/edit`)
    await settled(page)
    await page.getByRole('button', { name: 'Unpublish', exact: true }).click()
    await page.getByRole('dialog', { name: 'Unpublish this invitation?' }).getByRole('button', { name: 'Unpublish', exact: true }).click()
    await expect(page.getByRole('button', { name: 'Publish', exact: true })).toBeEnabled()

    const g = await browser.newPage()
    await g.goto(guest.path)
    await expect(g.getByText('Not available right now')).toBeVisible()

    await page.getByRole('button', { name: 'Publish', exact: true }).click()
    await expect(page.getByText('Your invitation is live.')).toBeVisible()
    await g.reload()
    await expect(g.getByText('Dear Kamal Silva')).toBeVisible() // a free design opens straight away
  })

  test('EDT-14 a live invitation can’t lose its required details', async ({ page }) => {
    const c = await couple()
    const id = await draft(c)
    await publish(c, id)
    await signIn(page, c)
    await page.goto(`/invitations/${id}/edit`)
    await settled(page)
    await openSection(page, 'Venue')
    await page.getByLabel('Venue name').fill('')
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.locator('[role="status"]').filter({ hasText: /venue/i }).or(page.getByText(/can’t be left empty|required|fill in/i).first())).toBeVisible()
    const saved = (await ok(`/invitations/${id}`, { token: c.token })).invitation
    expect(saved.venueName).toBe('Mount Lavinia Hotel')
  })

  test('EDT-15 a past reply-by date or event date can’t be published', async ({ page }) => {
    const c = await couple()
    const id = await draft(c, { template: PREMIUM_DESIGN })
    await buyPackage(c, id, 'premium')
    await signIn(page, c)
    await page.goto(`/invitations/${id}/edit`)
    await settled(page)
    await openSection(page, 'RSVP Settings')
    await page.getByLabel('RSVP deadline').fill(day(-1))
    await page.getByRole('button', { name: 'Publish', exact: true }).click()
    await expect(page.getByText(/today or later|deadline has already passed/i).first()).toBeVisible()
    expect((await ok(`/invitations/${id}`, { token: c.token })).invitation.status).toBe('draft')

    // A free card whose event date is in the past
    const free = await draft(c)
    await page.goto(`/invitations/${free}/edit`)
    await settled(page)
    await openSection(page, 'Event Details')
    await page.getByLabel('Event date').fill(day(-3))
    await page.getByRole('button', { name: 'Publish', exact: true }).click()
    await expect(page.getByText('This event date has already passed.', { exact: false }).first()).toBeVisible()
    expect((await ok(`/invitations/${free}`, { token: c.token })).invitation.status).toBe('draft')
  })

  test('EDT-16 archive asks first, then the invitation leaves the dashboard', async ({ page }) => {
    const c = await couple()
    await draft(c, { fields: { partnerOne: 'Archie', partnerTwo: 'Vee' } })
    await signIn(page, c)
    await page.goto('/dashboard')
    await settled(page)
    await expect(page.getByRole('heading', { name: 'Archie & Vee' })).toBeVisible()
    await page.getByRole('button', { name: 'Archive' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.getByRole('button', { name: /archive/i }).click()
    await expect(page.getByRole('heading', { name: 'Archie & Vee' })).toHaveCount(0)
  })

  test('EDT-17 a birthday invitation is titled after the birthday person', async ({ page }) => {
    const c = await couple()
    const r = await ok('/invitations', { method: 'POST', token: c.token, body: { templateKey: 'ocean-adventure' } })
    await ok(`/invitations/${r.invitation.id}`, { method: 'PATCH', token: c.token, body: { eventType: 'birthday', celebrant: 'Kavindi', age: 5, eventDate: day(30), eventTime: '15:00', venueName: 'Home' } })
    await signIn(page, c)
    await page.goto(`/invitations/${r.invitation.id}/edit`)
    await settled(page)
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Kavindi')
    await expect(page.getByRole('button', { name: /day agenda/i })).toHaveCount(0)
  })

  test('EDT-05 switching design only offers designs of the same kind', async ({ page }) => {
    const c = await couple()
    const id = await draft(c)
    await signIn(page, c)
    await page.goto(`/invitations/${id}/edit`)
    await settled(page)
    await openSection(page, 'Design')
    const designs = page.getByRole('radiogroup', { name: 'Template' })
    await expect(designs).toBeVisible()
    await expect(designs).not.toContainText('Ocean Adventure') // a birthday design
  })
})
