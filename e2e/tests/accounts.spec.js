// Accounts and sign-in (test plan: ACC-…)
const { test, expect } = require('@playwright/test')
const { couple, uid, signIn, admin, ok, PASSWORD, ADMIN } = require('./helpers')

test.describe('Accounts & sign-in', () => {
  test('ACC-01 sign up lands on the dashboard with the free card (first click works)', async ({ page }) => {
    const email = `new-${uid()}@e2e.test`
    await page.goto('/signup')
    await page.getByLabel('Full name').fill('Dilini Fernando')
    await page.getByLabel('Email address').fill(email)
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
    await page.getByLabel('Confirm password').fill(PASSWORD)
    // No package choice at sign-up any more
    await expect(page.getByText(/your first invitation is free/i)).toBeVisible()
    await page.getByRole('button', { name: /create account/i }).click() // once
    await expect(page).toHaveURL(/\/dashboard$/)
    await expect(page.getByText('Free card: 1 left')).toBeVisible()
  })

  test('ACC-02 the same email can’t sign up twice', async ({ page }) => {
    const c = await couple()
    await page.goto('/signup')
    await page.getByLabel('Full name').fill('Someone Else')
    await page.getByLabel('Email address').fill(c.email)
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
    await page.getByLabel('Confirm password').fill(PASSWORD)
    await page.getByRole('button', { name: /create account/i }).click()
    await expect(page.getByText(/already/i).first()).toBeVisible()
    await expect(page).toHaveURL(/\/signup$/)
  })

  test('ACC-03 a short password is refused', async ({ page }) => {
    await page.goto('/signup')
    await page.getByLabel('Full name').fill('Short Pass')
    await page.getByLabel('Email address').fill(`short-${uid()}@e2e.test`)
    await page.getByLabel('Password', { exact: true }).fill('Ab1')
    await page.getByLabel('Confirm password').fill('Ab1')
    await page.getByRole('button', { name: /create account/i }).click()
    await expect(page.getByText(/at least 8/i).first()).toBeVisible()
    await expect(page).toHaveURL(/\/signup$/)
  })

  test('ACC-04 wrong password is refused, the right one signs in', async ({ page }) => {
    const c = await couple()
    await page.goto('/signin')
    await page.getByLabel('Email address').fill(c.email)
    await page.getByLabel('Password', { exact: true }).fill('WrongPassword1')
    await page.getByRole('button', { name: /sign in/i }).click()
    await expect(page.getByRole('alert').first()).toBeVisible()
    await expect(page).toHaveURL(/\/signin/)
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
    await page.getByRole('button', { name: /sign in/i }).click()
    await expect(page).toHaveURL(/\/dashboard$/)
  })

  test('ACC-05 “Keep me signed in” decides where the sign-in is kept', async ({ page }) => {
    const c = await couple()
    const signInWith = async (remember) => {
      await page.goto('/signin')
      await page.getByLabel('Email address').fill(c.email)
      await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
      await page.getByLabel(/keep me signed in/i).setChecked(remember)
      await page.getByRole('button', { name: /sign in/i }).click()
      await expect(page).toHaveURL(/\/dashboard$/)
      return page.evaluate(() => ({ local: !!localStorage.getItem('eventinvito.token'), session: !!sessionStorage.getItem('eventinvito.token') }))
    }
    expect(await signInWith(false)).toEqual({ local: false, session: true }) // gone when the browser closes
    await page.evaluate(() => sessionStorage.clear())
    expect(await signInWith(true)).toEqual({ local: true, session: false }) // stays after closing
  })

  test('ACC-06 signed-out visitors are sent to sign in, then back to the page they wanted', async ({ page }) => {
    const c = await couple()
    await page.goto('/guests')
    await expect(page).toHaveURL(/\/signin/)
    await page.getByLabel('Email address').fill(c.email)
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
    await page.getByRole('button', { name: /sign in/i }).click()
    await expect(page).toHaveURL(/\/guests$/)
  })

  test('ACC-08 a turned-off account can’t sign in', async ({ page }) => {
    const c = await couple()
    await ok(`/admin/users/${c.id}`, { method: 'PATCH', token: (await admin()).token, body: { disabled: true } })
    await page.goto('/signin')
    await page.getByLabel('Email address').fill(c.email)
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
    await page.getByRole('button', { name: /sign in/i }).click()
    await expect(page.getByText(/turned off/i)).toBeVisible()
  })

  test('ACC-09 a new password from the admin signs the couple out', async ({ page }) => {
    const c = await couple()
    await signIn(page, c)
    await page.goto('/dashboard')
    await expect(page.getByText('Free card: 1 left')).toBeVisible()
    await ok(`/admin/users/${c.id}`, { method: 'PATCH', token: (await admin()).token, body: { password: 'BrandNew123' } })
    await page.reload()
    await expect(page).toHaveURL(/\/signin/)
    const r = await ok('/auth/login', { method: 'POST', body: { email: c.email, password: 'BrandNew123' } })
    expect(r.token).toBeTruthy()
  })

  test('ACC-10 an admin types the admin sign-in code after the password; a wrong code is refused', async ({ page }) => {
    await page.goto('/signin')
    await page.getByLabel('Email address').fill(ADMIN.email)
    await page.getByLabel('Password', { exact: true }).fill(ADMIN.password)
    await page.getByRole('button', { name: /sign in/i }).click()
    const code = page.getByLabel('Admin sign-in code')
    await expect(code).toBeVisible()
    await expect(page).toHaveURL(/\/signin/)
    await code.fill('111111')
    await page.getByRole('button', { name: /sign in/i }).click()
    await expect(page.getByText("That sign-in code isn't right.").first()).toBeVisible()
    await expect(page).toHaveURL(/\/signin/)
    await code.fill(ADMIN.code)
    await page.getByRole('button', { name: /sign in/i }).click()
    await expect(page).not.toHaveURL(/\/signin/)
  })

  test('ACC-11 couples never see the admin code box', async ({ page }) => {
    const c = await couple()
    await page.goto('/signin')
    await page.getByLabel('Email address').fill(c.email)
    await page.getByLabel('Password', { exact: true }).fill(PASSWORD)
    await page.getByRole('button', { name: /sign in/i }).click()
    await expect(page).toHaveURL(/\/dashboard$/)
    await expect(page.getByLabel('Admin sign-in code')).toHaveCount(0)
  })
})
