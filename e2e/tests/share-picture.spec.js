// The picture sent with the invitation link (WhatsApp, Facebook…): the couple picks one of their
// photos and drags it to choose the part that shows (test plan: SHR-…)
const path = require('path')
const { test, expect } = require('@playwright/test')
const { couple, signIn, liveInvitation, addGuest, db, api, settled } = require('./helpers')

const FIXTURES = path.join(__dirname, '..', 'fixtures')

// Photo links point at Cloudinary; the tests answer them with local pictures
async function fakePhotos(page) {
  await page.route('https://res.cloudinary.com/**', (route) =>
    route.fulfill({ path: path.join(FIXTURES, route.request().url().includes('/wide') ? 'photo-wide.jpg' : 'photo-tall.jpg'), contentType: 'image/jpeg' })
  )
}

async function openSection(page, name) {
  const btn = page.getByRole('button', { name: new RegExp(`^\\d+\\. ${name}`) })
  if ((await btn.getAttribute('aria-expanded')) !== 'true') await btn.click()
}

const ogImage = async (token) => {
  const res = await fetch(`http://localhost:${require('../harness/settings').API_PORT}/api/invite/${token}/share`)
  const html = await res.text()
  return html.match(/property="og:image" content="([^"]+)"/)[1]
}

test.describe('Picture sent with the link', () => {
  test('SHR-01 / SHR-02 / SHR-03 choose a photo, move it, and guests get that picture', async ({ page }) => {
    const c = await couple()
    const id = await liveInvitation(c, 'premium')
    // two photos, as if uploaded: a tall one first, then a wide one
    await db.update('invitations', { _id: id }, {
      photos: [
        { publicId: `eventinvito/${c.id}/${id}/tall`, version: 1, width: 600, height: 900, format: 'jpg', bytes: 1000 },
        { publicId: `eventinvito/${c.id}/${id}/wide`, version: 1, width: 1200, height: 500, format: 'jpg', bytes: 1000 },
      ],
    })
    const guest = await addGuest(c, id)
    expect(await ogImage(guest.token)).toContain('c_fill,g_auto') // SHR-01: automatic until they choose

    await fakePhotos(page)
    await signIn(page, c)
    await page.goto(`/invitations/${id}/edit`)
    await settled(page)
    await openSection(page, 'Photos')
    const box = page.locator('div', { has: page.getByRole('heading', { name: 'Picture sent with your link' }) }).last()
    await expect(box).toContainText('your first photo, cropped automatically')
    await expect(box).toContainText('Amaya & Nuwan · Invitation')

    // SHR-02: pick the second photo (wide: it moves sideways)
    await box.getByRole('radio', { name: 'Photo 2' }).click()
    await expect(box.getByRole('status')).toHaveText('Saved')
    await expect(box.getByRole('radio', { name: 'Photo 2' })).toHaveAttribute('aria-checked', 'true')
    await expect(box.getByRole('button', { name: 'Show more of the left side' })).toBeVisible()
    let saved = (await db.find('invitations', { _id: id }))[0].sharePhoto
    expect([saved.x, saved.y]).toEqual([50, 50])

    // SHR-02: the tall photo moves up and down, by dragging or with the buttons
    await box.getByRole('radio', { name: 'Photo 1' }).click()
    await expect(box.getByRole('status')).toHaveText('Saved')
    const frame = box.locator('.aspect-\\[1200\\/630\\]')
    await frame.scrollIntoViewIfNeeded()
    const f = await frame.boundingBox()
    await page.mouse.move(f.x + f.width / 2, f.y + f.height / 2)
    await page.mouse.down()
    await page.mouse.move(f.x + f.width / 2, f.y + f.height / 2 + 60, { steps: 6 }) // drag down: more of the top
    await page.mouse.up()
    const savedY = async () => (await db.find('invitations', { _id: id }))[0].sharePhoto.y
    await expect.poll(savedY).toBeLessThan(35)
    const dragged = await savedY()
    await box.getByRole('button', { name: 'Show more of the bottom' }).click()
    await expect.poll(savedY).toBeCloseTo(dragged + 5, 1)
    const y = await savedY()

    // SHR-03: guests' link preview uses that photo, cropped there
    const img = await ogImage(guest.token)
    expect(img).toContain('/c_scale,w_1200,h_1800/c_crop,w_1200,h_630,x_0,y_')
    expect(img).toContain(`/${id}/tall`)
    expect(Number(img.match(/y_(\d+)/)[1])).toBe(Math.round(1170 * (y / 100)))

    // and back to automatic
    await box.getByRole('button', { name: 'Choose automatically' }).click()
    await expect(box).toContainText('your first photo, cropped automatically')
    expect(await ogImage(guest.token)).toContain('c_fill,g_auto')
  })

  test('SHR-04 only the owner can choose, and only their own photos', async () => {
    const c = await couple()
    const other = await couple('Someone Else')
    const id = await liveInvitation(c, 'premium')
    await db.update('invitations', { _id: id }, { photos: [{ publicId: `eventinvito/${c.id}/${id}/tall`, version: 1, width: 600, height: 900 }] })
    const [inv] = await db.find('invitations', { _id: id })
    const photoId = inv.photos[0]._id
    expect((await api(`/invitations/${id}/photos/share`, { method: 'PUT', token: other.token, body: { id: photoId } })).status).toBe(404)
    expect((await api(`/invitations/${id}/photos/share`, { method: 'PUT', token: c.token, body: { id: '64b000000000000000000000' } })).status).toBe(404)
    expect((await api(`/invitations/${id}/photos/share`, { method: 'PUT', token: c.token, body: { id: photoId, x: 50, y: 10 } })).sharePhoto).toEqual({ id: photoId, x: 50, y: 10 })
  })
})
