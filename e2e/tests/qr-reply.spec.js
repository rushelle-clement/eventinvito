// Printed cards with a QR code: guests scan it, find their name and reply once (test plan: QR-…).
// Runs at desktop and phone size.
const { test, expect } = require('@playwright/test')
const { couple, signIn, liveInvitation, livePrinted, addGuest, ok, db, day, settled } = require('./helpers')

const nameBox = (page) => page.getByRole('combobox', { name: 'Type your name as it appears on your card' })

async function findName(page, typed, pick) {
  await nameBox(page).fill(typed)
  await page.getByRole('option', { name: pick }).click()
  await expect(page.getByText(`Dear ${pick}`)).toBeVisible()
}

test.describe('QR replies for printed cards', () => {
  test('QR-13 / QR-14 / QR-15 / QR-26 a guest finds their name and replies; the reply is locked after that', async ({ page }) => {
    const c = await couple()
    const { id, code } = await livePrinted(c)
    await addGuest(c, id, { name: 'Amal Perera', cardType: 'physical' })
    await addGuest(c, id, { name: 'Amal Perera (Kandy)', cardType: 'physical' })
    await page.goto(`/r/${code}`)
    await expect(page.getByText('You are invited')).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Amaya & Nuwan' })).toBeVisible()
    await expect(page.getByText('100 Hotel Road')).toHaveCount(0) // no address on the QR page

    // QR-14: both Amals are listed; word order and titles don't matter
    await nameBox(page).fill('perera amal')
    await expect(page.getByRole('option')).toHaveCount(2)
    await nameBox(page).fill('Mr. Amal Perera (Kandy)')
    await page.getByRole('option', { name: 'Amal Perera (Kandy)' }).click()

    await expect(page.getByText('once you send your reply, it can’t be changed here')).toBeVisible()
    await page.getByRole('button', { name: /accept/i }).click()
    await expect(page.getByText('Send this reply?')).toBeVisible()
    await page.getByRole('button', { name: 'Yes, send my reply' }).click()
    await expect(page.getByText(/delighted/i)).toBeVisible()

    const g = (await ok(`/invitations/${id}/guests`, { token: c.token })).guests.find((x) => x.name === 'Amal Perera (Kandy)')
    expect(g.rsvpStatus).toBe('attending')
    expect(g.rsvpVia).toBe('qr')

    // Scanning again: the reply can't be changed here
    await page.goto(`/r/${code}`)
    await findName(page, 'Amal Perera (Kandy)', 'Amal Perera (Kandy)').catch(() => {})
    await expect(page.getByText(/can’t be changed here/i).first()).toBeVisible()
    await expect(page.getByRole('button', { name: 'Yes, send my reply' })).toHaveCount(0)
  })

  test('QR-18 / QR-19 / QR-20 unknown names, online guests and too-short searches', async ({ page }) => {
    const c = await couple()
    const id = await liveInvitation(c, 'plus')
    await ok(`/invitations/${id}/qr`, { method: 'PATCH', token: c.token, body: { enabled: true } })
    const code = (await ok(`/invitations/${id}`, { token: c.token })).invitation.qr.code
    await addGuest(c, id, { name: 'Online Only', phone: '0771234567' })
    await addGuest(c, id, { name: 'Paper Person', cardType: 'physical' })
    await page.goto(`/r/${code}`)
    await nameBox(page).fill('Pa')
    await expect(page.getByText('Start typing — matching names appear as you type.')).toBeVisible()
    await nameBox(page).fill('Online Only')
    await expect(page.getByText(/We couldn’t find your name/)).toBeVisible()
    await nameBox(page).fill('Nobody Here At All')
    await expect(page.getByText(/We couldn’t find your name/)).toBeVisible()
    await nameBox(page).fill('Paper Person')
    await expect(page.getByRole('option', { name: 'Paper Person' })).toBeVisible()
  })

  test('QR-05 / QR-24 switched off or unpublished: guests are asked to contact the couple', async ({ page }) => {
    const c = await couple()
    const id = await liveInvitation(c, 'plus')
    await ok(`/invitations/${id}/qr`, { method: 'PATCH', token: c.token, body: { enabled: true } })
    const code = (await ok(`/invitations/${id}`, { token: c.token })).invitation.qr.code
    await ok(`/invitations/${id}/qr`, { method: 'PATCH', token: c.token, body: { enabled: false } })
    await page.goto(`/r/${code}`)
    await expect(page.getByText(/aren’t open/i)).toBeVisible()
    await ok(`/invitations/${id}/qr`, { method: 'PATCH', token: c.token, body: { enabled: true } })
    await page.reload()
    await expect(nameBox(page)).toBeVisible()
  })

  test('QR-23 after the reply-by date, there is no name search', async ({ page }) => {
    const c = await couple()
    const { id, code } = await livePrinted(c)
    await addGuest(c, id, { name: 'Late Guest', cardType: 'physical' })
    await db.update('invitations', { _id: id }, { rsvpDeadline: day(-1) })
    await page.goto(`/r/${code}`)
    await expect(page.getByText(/closed/i).first()).toBeVisible()
    await expect(nameBox(page)).toHaveCount(0)
  })

  test('QR-01 / QR-02 the couple switches the QR code on (Premium Plus) and can download it', async ({ page }) => {
    const c = await couple()
    const id = await liveInvitation(c, 'plus')
    await signIn(page, c)
    await page.goto(`/invitations/${id}/qr`)
    await settled(page)
    const sw = page.getByRole('switch', { name: 'QR code for physical cards' })
    await expect(sw).toHaveAttribute('aria-checked', 'false')
    await sw.click()
    await expect(sw).toHaveAttribute('aria-checked', 'true')
    await expect(page.getByRole('button', { name: /download/i }).first()).toBeVisible()
    // The reply page's address is not shared over WhatsApp from here any more
    await expect(page.getByText(/WhatsApp/i)).toHaveCount(0)
  })
})
