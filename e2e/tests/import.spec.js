// Importing guests from Excel / CSV (test plan: IMP-…). The files are in e2e/fixtures.
const path = require('node:path')
const { test, expect } = require('@playwright/test')
const { couple, signIn, draft, publish, liveInvitation, addGuest, ok, settled } = require('./helpers')

const fixture = (name) => path.join(__dirname, '..', 'fixtures', name)

async function upload(page, account, id, file) {
  await signIn(page, account)
  await page.goto(`/invitations/${id}/guests/import`)
  await settled(page)
  await page.locator('input[type=file]').setInputFiles(fixture(file))
}
// Upload → Match columns → Review
async function toReview(page) {
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByRole('heading', { name: 'Match your columns' })).toBeVisible()
  await page.getByRole('button', { name: 'Check my guests' }).click()
  await expect(page.getByRole('heading', { name: 'Review your guests' })).toBeVisible()
}
async function finish(page) {
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: /^Import \d+ guests?$/ }).click()
  await expect(page.getByRole('heading', { name: 'Import complete' })).toBeVisible()
}
const guests = async (account, id) => (await ok(`/invitations/${id}/guests`, { token: account.token })).guests

test.describe('Import guests', () => {
  test('IMP-02 a clean list: all added, phones tidied, “office” and “Office” one group', async ({ page }) => {
    const c = await couple()
    const id = await liveInvitation(c)
    await upload(page, c, id, 'guests-clean.csv')
    await expect(page.getByText('10 guest rows found')).toBeVisible()
    await toReview(page)
    await finish(page)
    const list = await guests(c, id)
    expect(list).toHaveLength(10)
    const phone = (name) => list.find((g) => g.name === name).phone
    expect(phone('Nadeesha Silva')).toBe('0771234568')
    expect(phone('Tharushi Fernando')).toBe('0771234570')
    expect(phone('Ruwan Jayasinghe')).toBe('+94771234569')
    expect(new Set(list.map((g) => g.group.toLowerCase())).size).toBe(2)
    expect(list.find((g) => g.name === 'Kasun Perera').displayName).toBe('Mr. & Mrs. Kasun Perera')
  })

  test('IMP-06 messy headers in another order are matched by themselves', async ({ page }) => {
    const c = await couple()
    const id = await liveInvitation(c)
    await upload(page, c, id, 'guests-messy-headers.csv')
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page.getByRole('combobox', { name: 'Guest name Required' })).toHaveValue(/.+/)
    await expect(page.getByRole('combobox', { name: 'Guest name Required' }).locator('option:checked')).toHaveText('Full Name')
    await expect(page.getByRole('combobox', { name: 'Phone number' }).locator('option:checked')).toHaveText('Mobile')
    await page.getByRole('button', { name: 'Check my guests' }).click()
    await finish(page)
    const list = await guests(c, id)
    expect(list).toHaveLength(5)
    expect(list.find((g) => g.name === 'Anjali Peris').notes).toBe('vegetarian')
  })

  test('IMP-03 problem rows: left out with a reason, the rest added', async ({ page }) => {
    const c = await couple()
    const id = await liveInvitation(c)
    await upload(page, c, id, 'guests-problems.csv')
    await toReview(page)
    await expect(page.getByText('Needs your attention', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Continue' }).click()
    // Rows that will be left out must be acknowledged first
    const ack = page.getByRole('checkbox').last()
    if (await ack.isVisible()) await ack.check()
    await page.getByRole('button', { name: /^Import \d+ guests?$/ }).click()
    await expect(page.getByRole('heading', { name: 'Import complete' })).toBeVisible()
    const names = (await guests(c, id)).map((g) => g.name).sort()
    expect(names).toContain('Good Guest')
    expect(names).toContain('Another Good')
    expect(names.filter((n) => n === 'Good Guest')).toHaveLength(1) // the repeat in the file isn't added twice
    expect(names.some((n) => n.startsWith('XXXX'))).toBe(false) // name over 100 characters
  })

  test('IMP-08 importing the same file again finds everyone already on the list', async ({ page }) => {
    const c = await couple()
    const id = await liveInvitation(c)
    await upload(page, c, id, 'guests-messy-headers.csv')
    await toReview(page)
    await finish(page)
    await upload(page, c, id, 'guests-messy-headers.csv')
    await toReview(page)
    await expect(page.getByRole('tab', { name: /Already on your list\s*5/ })).toBeVisible()
    expect(await guests(c, id)).toHaveLength(5)
  })

  test('IMP-12 / IMP-13 wrong file type and a file with no guests are refused', async ({ page }) => {
    const c = await couple()
    const id = await liveInvitation(c)
    await upload(page, c, id, 'not-a-spreadsheet.txt')
    await expect(page.getByRole('alert')).toContainText('This file type isn’t supported.')
    await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled()
    await page.locator('input[type=file]').setInputFiles(fixture('headers-only.csv'))
    await expect(page.getByRole('alert')).toContainText('The file only has a header row.')
  })

  test('IMP-10 a list bigger than the package is refused', async ({ page }) => {
    const c = await couple()
    const id = await liveInvitation(c) // Premium: 150 guests
    for (let i = 0; i < 130; i += 1) await addGuest(c, id, { name: `Already ${i}` })
    await upload(page, c, id, 'guests-26.csv')
    // Refused as soon as the file is chosen
    await expect(page.getByRole('alert')).toContainText('26 are new, but there’s only room for 20 more (130 of 150 guests on Premium).')
    await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled()
    // …with a way to upgrade this invitation right here
    await page.getByRole('alert').getByRole('button', { name: 'upgrade this invitation' }).click()
    const dlg = page.getByRole('dialog', { name: /^Upgrade/ })
    await expect(dlg.getByText('Premium Plus', { exact: true }).first()).toBeVisible() // the next package up
    await dlg.getByRole('button', { name: 'Continue to payment' }).click()
    await expect(dlg).toHaveCount(0)
    await expect(page.getByRole('alert').getByRole('button', { name: 'upgrade this invitation' })).toHaveCount(0)
    expect((await ok(`/invitations/${id}`, { token: c.token })).invitation.requestedPlan).toBe('plus')
    expect(await guests(c, id)).toHaveLength(130)
  })

  test('IMP-15 the free card can’t import: it shows the upgrade message', async ({ page }) => {
    const c = await couple()
    const id = await draft(c)
    await publish(c, id)
    await signIn(page, c)
    await page.goto(`/invitations/${id}/guests/import`)
    await settled(page)
    await expect(page.locator('input[type=file]')).toHaveCount(0)
    await expect(page.getByText(/part of Premium and above/)).toBeVisible()
    await page.getByRole('button', { name: 'Upgrade this invitation' }).click()
    await page.getByRole('dialog', { name: /^Upgrade/ }).getByText('Keep my current design').click()
    await page.getByRole('dialog', { name: /^Upgrade/ }).getByRole('button', { name: 'Continue to payment' }).click()
    await expect(page.getByText(/Its upgrade works only after payment/)).toBeVisible()
  })
})
