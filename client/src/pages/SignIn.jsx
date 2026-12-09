// Sign In page — based on the Stitch "Sign In" screen.

import { useState } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, KeyRound, LockKeyhole, Mail } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import AuthLayout from '../components/AuthLayout'
import FormField from '../components/FormField'
import FormAlert from '../components/FormAlert'
import InvitationShowcase from '../components/InvitationShowcase'
import ContactLine from '../components/ContactLine'
import { useSiteConfig } from '../lib/siteConfig'

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// Checked before anything is sent; the server checks again
function validate({ email, password }) {
  const errs = {}
  if (!email) errs.email = 'Enter your email address.'
  else if (email.length > 254 || !EMAIL_RE.test(email)) errs.email = 'Enter a valid email address, e.g. amal@example.com.'
  if (!password) errs.password = 'Enter your password.'
  else if (password.length > 128) errs.password = 'Password must be 128 characters or fewer.'
  return errs
}

export default function SignIn() {
  const { user, signIn, notice } = useAuth()
  const { signupOpen, passwordReset } = useSiteConfig()
  const navigate = useNavigate()
  const location = useLocation()
  const redirectTo = location.state?.from || '/dashboard'

  const [form, setForm] = useState({ email: '', password: '', code: '', remember: true })
  // Admin accounts: after the right password the server asks for the admin sign-in code
  const [needCode, setNeedCode] = useState(false)
  const [errors, setErrors] = useState({})
  const [formError, setFormError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  if (user) return <Navigate to={redirectTo} replace />

  const update = (field) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value
    setForm((f) => ({ ...f, [field]: value }))
    setErrors((errs) => ({ ...errs, [field]: undefined }))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setFormError('')

    // Read what is actually in the boxes. When the browser autofills a saved email/password,
    // React isn't told until the page is first clicked, so the state can still be empty on
    // the first press of "Sign In" even though the boxes look filled in.
    const fields = new FormData(e.currentTarget)
    const values = {
      email: String(fields.get('email') ?? form.email).trim(),
      password: String(fields.get('password') ?? form.password),
      code: String(fields.get('code') ?? form.code).trim(),
      remember: form.remember,
    }
    setForm(values)

    const errs = validate(values)
    if (needCode && !values.code) errs.code = 'Enter your admin sign-in code.'
    setErrors(errs)
    if (Object.keys(errs).length) {
      // Put the cursor in the first box that needs fixing
      e.currentTarget.querySelector(`[name="${Object.keys(errs)[0]}"]`)?.focus()
      return
    }

    setSubmitting(true)
    try {
      await signIn(values)
      navigate(redirectTo, { replace: true })
    } catch (err) {
      if (err.code === 'admin_code_needed' || err.code === 'admin_code_wrong') {
        setNeedCode(true)
        setFormError('') // the code box shows what's wrong
        setErrors(err.code === 'admin_code_wrong' ? err.fieldErrors || {} : {})
        setTimeout(() => document.querySelector('input[name="code"]')?.focus(), 0)
        return
      }
      setFormError(err.message)
      setErrors(err.fieldErrors || {})
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout aside={<InvitationShowcase quote="Where every celebration begins with a beautiful invitation." />}>
      <section className="card px-6 py-10 sm:px-10 sm:py-12">
        <p className="eyebrow">
          <span className="h-2 w-2 rounded-full bg-gold" aria-hidden="true" /> Host sign in
        </p>
        <h1 className="mt-4 font-serif text-display-mobile text-espresso sm:text-display">Welcome Back</h1>
        <p className="mt-3 text-body-lg text-on-surface-variant">
          Sign in to manage your invitations, guest lists, and RSVPs.
        </p>

        <form className="mt-8 space-y-6" onSubmit={handleSubmit} noValidate>
          <FormAlert>{formError || notice}</FormAlert>

          <FormField
            label="Email address"
            icon={Mail}
            type="email"
            name="email"
            autoComplete="email"
            placeholder="e.g. amal@example.com"
            value={form.email}
            onChange={update('email')}
            error={errors.email}
            maxLength={254}
            required
          />

          <FormField
            label="Password"
            icon={LockKeyhole}
            type="password"
            name="password"
            autoComplete="current-password"
            placeholder="Enter your password"
            value={form.password}
            onChange={update('password')}
            error={errors.password}
            maxLength={128}
            required
          />

          {needCode && (
            <FormField
              label="Admin sign-in code"
              icon={KeyRound}
              type="password"
              name="code"
              autoComplete="one-time-code"
              placeholder="Enter your admin code"
              value={form.code}
              onChange={update('code')}
              error={errors.code}
              maxLength={64}
              required
            />
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="flex cursor-pointer items-center gap-3 text-body-md text-on-surface-variant">
            <input
              type="checkbox"
              checked={form.remember}
              onChange={update('remember')}
              className="h-5 w-5 rounded border-bone accent-espresso"
            />
            Keep me signed in on this device
          </label>
            {/* Only once reset emails can be sent (Brevo set up on the server) */}
            {passwordReset && (
              <Link to="/forgot-password" state={{ email: form.email }} className="text-body-md font-semibold text-gold-text underline-offset-4 hover:text-primary hover:underline">
                Forgot password?
              </Link>
            )}
          </div>
          {!passwordReset && (
            <div className="text-body-sm text-on-surface-variant">
              <p>Forgot your password? Contact us and we’ll reset it for you.</p>
              <ContactLine className="mt-1" />
            </div>
          )}

          <button type="submit" className="btn-primary w-full py-4 text-title-md" disabled={submitting}>
            {submitting ? 'Signing in…' : 'Sign In'}
            {!submitting && <ArrowRight size={18} aria-hidden="true" />}
          </button>
        </form>

        {signupOpen ? (
          <p className="mt-8 text-center text-body-md text-on-surface-variant">
            Don&apos;t have an EventInvito account?{' '}
            <Link to="/signup" className="font-semibold text-gold-text underline underline-offset-4 hover:text-primary">
              Create an Account
            </Link>
          </p>
        ) : (
          <div className="mt-8 text-center text-body-md text-on-surface-variant">
            <p>New to EventInvito? Accounts are set up by our team — contact us to get started.</p>
            <ContactLine className="mt-2 justify-center" />
          </div>
        )}
      </section>
    </AuthLayout>
  )
}
