// What guests see when they open their personal link (test plan: INV-…). Runs at desktop and phone size.
const { test, expect } = require('@playwright/test')
const { couple, signIn, draft, publish, liveInvitation, addGuest, ok, db, day, settled } = require('./helpers')

// Premium designs open with an animated cover ("Open Invitation"); free designs open straight away
async function openInvite(page, guest) {
  await page.goto(guest.path)
  const cover = page.getByRole('button', { name: 'Open Invitation' })
  await expect(cover.or(page.getByRole('heading', { name: 'Will you be attending?' }))).toBeVisible({ timeout: 20_000 })
  if (await cover.isVisible()) await cover.click()
  await expect(page.getByRole('heading', { name: 'Will you be attending?' })).toBeVisible({ timeout: 20_000 })
}
async function reply(page, answer) {
  await page.getByRole('radio', { name: answer }).check({ force: true }) // the radio is drawn as a button
  await page.getByRole('button', { name: /^(Send|Update) my reply$/ }).click()
}

test.describe('Guest invitation page', () => {
  test('INV-20 a family chooses how many are coming before accepting; declining needs no number', async ({ page }) => {
    const c = await couple()
    const id = await liveInvitation(c)
    const guest = await addGuest(c, id, { name: 'Perera Family', guestCount: 4 })
    await openInvite(page, guest)
    await page.getByRole('radio', { name: 'Joyfully accept' }).check({ force: true })
    await page.getByRole('button', { name: 'Send my reply' }).click()
    await expect(page.getByText('Please choose the number of guests attending.')).toBeVisible()
    // Our own dropdown (styled for each design): 1 to 4
    await page.locator('#rsvp-guest-count').click()
    await expect(page.getByRole('option')).toHaveCount(4)
    await page.getByRole('option', { name: '3 guests' }).click()
    await page.getByRole('button', { name: 'Send my reply' }).click()
    await expect(page.getByText('Your reply: Joyfully accept · 3 guests').first()).toBeVisible()
    let g = (await ok(`/invitations/${id}/guests`, { token: c.token })).guests[0]
    expect(g.attendingCount).toBe(3)

    await page.getByRole('button', { name: 'Change my answer' }).click()
    await expect(page.locator('#rsvp-guest-count')).toHaveAttribute('data-value', '3')
    await reply(page, 'Regretfully decline')
    g = (await ok(`/invitations/${id}/guests`, { token: c.token })).guests[0]
    expect(g.rsvpStatus).toBe('not_attending')
    expect(g.attendingCount).toBe(0)
  })

  test('INV-21 a guest invited alone sees “1 guest” and just accepts', async ({ page }) => {
    const c = await couple()
    const id = await liveInvitation(c)
    const guest = await addGuest(c, id, { name: 'Solo Guest' })
    await openInvite(page, guest)
    await expect(page.getByText('1 guest', { exact: false }).first()).toBeVisible()
    await reply(page, 'Joyfully accept')
    await expect(page.getByText('Thank you! We’re delighted you’ll be joining us.')).toBeVisible()
  })

  test('INV-01 / INV-02 / INV-03 a guest opens their link, replies, and changes their reply', async ({ page }) => {
    const c = await couple()
    const id = await liveInvitation(c)
    const guest = await addGuest(c, id, { name: 'Lakmini Jay', displayName: 'Mr. & Mrs. Jay' })
    await page.goto(guest.path)
    await expect(page.getByText('To Mr. & Mrs. Jay')).toBeVisible()
    await openInvite(page, guest)
    await expect(page.getByText('Dear Mr. & Mrs. Jay')).toBeVisible()
    await expect(page.getByText('Mount Lavinia Hotel').first()).toBeVisible()
    await expect(page.getByText(`Kindly respond by`)).toBeVisible()

    await reply(page, 'Joyfully accept')
    await expect(page.getByText('Thank you! We’re delighted you’ll be joining us.')).toBeVisible()
    let g = (await ok(`/invitations/${id}/guests`, { token: c.token })).guests[0]
    expect(g.rsvpStatus).toBe('attending')
    expect(g.rsvpVia).toBe('link')

    await page.getByRole('button', { name: 'Change my answer' }).click()
    await reply(page, 'Regretfully decline')
    await expect(page.getByText('Thank you for letting us know. You’ll be missed.')).toBeVisible()
    const list = (await ok(`/invitations/${id}/guests`, { token: c.token })).guests
    expect(list).toHaveLength(1)
    expect(list[0].rsvpStatus).toBe('not_attending')
  })

  test('INV-04 a free card has no reply-by date: guests can change their answer until the event', async ({ page }) => {
    const c = await couple()
    const id = await draft(c)
    await publish(c, id)
    const guest = await addGuest(c, id)
    await openInvite(page, guest)
    await expect(page.getByText('Kindly respond by')).toHaveCount(0)
    await reply(page, 'Joyfully accept')
    await expect(page.getByText('You can change your answer any time before the event.')).toBeVisible()
  })

  test('INV-05 after the reply-by date, replies are closed', async ({ page }) => {
    const c = await couple()
    const id = await liveInvitation(c)
    const guest = await addGuest(c, id)
    await db.update('invitations', { _id: id }, { rsvpDeadline: day(-1) })
    await page.goto(guest.path)
    await page.getByRole('button', { name: 'Open Invitation' }).click()
    await expect(page.getByText(/Replies have closed/)).toBeVisible({ timeout: 20_000 })
    await expect(page.getByRole('button', { name: 'Send my reply' })).toHaveCount(0)
  })

  test('INV-06 / INV-07 opening is tracked for guests, not for the couple’s own visits', async ({ page, browser }) => {
    const c = await couple()
    const id = await liveInvitation(c)
    const guest = await addGuest(c, id)
    // The couple opens the link while signed in: not counted
    await signIn(page, c)
    await page.goto(guest.path)
    await expect(page.getByRole('button', { name: 'Open Invitation' })).toBeVisible()
    let g = (await ok(`/invitations/${id}/guests`, { token: c.token })).guests[0]
    expect(g.openedAt || null).toBeNull()
    // The guest opens it: counted
    const ctx = await browser.newContext()
    const gp = await ctx.newPage()
    await gp.goto(guest.path)
    await expect(gp.getByRole('button', { name: 'Open Invitation' })).toBeVisible()
    await expect.poll(async () => (await ok(`/invitations/${id}/guests`, { token: c.token })).guests[0].openedAt || null).not.toBeNull()
    await ctx.close()
  })

  test('INV-08 / INV-09 / INV-10 unpublished, invalid and ended invitations show a clear note', async ({ page }) => {
    const c = await couple()
    const id = await liveInvitation(c)
    const guest = await addGuest(c, id)

    await page.goto('/i/not-a-real-link-0000000000')
    await expect(page.getByText('This link isn’t valid')).toBeVisible()

    await ok(`/invitations/${id}/unpublish`, { method: 'POST', token: c.token })
    await page.goto(guest.path)
    await expect(page.getByText('Not available right now')).toBeVisible()

    await ok(`/invitations/${id}/publish`, { method: 'POST', token: c.token })
    await db.update('invitations', { _id: id }, { eventDate: day(-3), rsvpDeadline: day(-10), ceremonies: [] })
    await page.goto(guest.path)
    await expect(page.getByText('Thank you for celebrating with Amaya & Nuwan.', { exact: false })).toBeVisible()
  })

  test('INV-12 the day plan opens from a Premium Plus invitation and goes back', async ({ page }) => {
    const c = await couple()
    const id = await liveInvitation(c, 'plus')
    await ok(`/invitations/${id}`, { method: 'PATCH', token: c.token, body: { agendaVisible: true, agenda: [{ time: '16:00', title: 'Poruwa ceremony' }, { time: '18:00', title: 'Dinner' }] } })
    const guest = await addGuest(c, id)
    await openInvite(page, guest)
    await page.getByRole('button', { name: /day plan/i }).click()
    const plan = page.getByRole('dialog', { name: 'The plan for the day' })
    await expect(plan).toContainText('Poruwa ceremony')
    await expect(plan).toContainText('Dinner')
    await page.goBack() // the phone's Back button closes it
    await expect(plan).toHaveCount(0)
    await expect(page.getByRole('heading', { name: 'Will you be attending?' })).toBeVisible()
  })

  test('MOB-01 guest pages fit a phone screen: no sideways scrolling', async ({ page }) => {
    const c = await couple()
    const id = await liveInvitation(c)
    const guest = await addGuest(c, id)
    await openInvite(page, guest)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(1)
  })
})

// Signed-in pages at phone size too
test.describe('Couple pages on a phone', () => {
  test('MOB-01 dashboard and guest list have no sideways scrolling', async ({ page }) => {
    const c = await couple()
    const id = await liveInvitation(c)
    await addGuest(c, id, { phone: '0771234567' })
    await signIn(page, c)
    for (const path of ['/dashboard', `/invitations/${id}/guests`, `/invitations/${id}/edit`]) {
      await page.goto(path)
      await settled(page)
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      expect(overflow, path).toBeLessThanOrEqual(1)
    }
  })

  test('MOB-05 someone else’s invitation can’t be opened', async ({ page }) => {
    const owner = await couple()
    const id = await liveInvitation(owner)
    const other = await couple('Nosy Neighbour')
    await signIn(page, other)
    await page.goto(`/invitations/${id}/guests`)
    await expect(page.getByText(/could not be found|not found/i).first()).toBeVisible()
    await page.goto(`/invitations/${id}/edit`)
    await expect(page.getByText(/could not be found|not found/i).first()).toBeVisible()
  })
})
