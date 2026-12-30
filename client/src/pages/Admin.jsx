// Admin page. Packages belong to invitations: every account has one free card, and a couple asks to
// upgrade an invitation (or pay for printed cards) from its card. When they've paid, find it under
// Waiting for payment and press "Paid · upgrade it". Also: turn accounts off, set new passwords,
// create accounts, and the Invitations tab with what to keep an eye on (free cards that look like the
// same couple, free-only accounts, invitations live for months). Only admins can open it (App.jsx, /api/admin).

import { useCallback, useEffect, useRef, useState } from 'react'
import { Check, ChevronLeft, ChevronRight, Copy, Eye, KeyRound, LayoutGrid, Minus, Plus, Power, Search, ShieldCheck, Sparkles, Trash2, UserPlus, Wand2 } from 'lucide-react'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import FormAlert from '../components/FormAlert'
import { formatDate } from '../templates/strings'
import { PLAN_NAMES, PRINTED, packageOf, printedPrice, rupees } from '../lib/packages'
import Loader from '../components/Loader'
import Modal from '../components/Modal'

const input = 'w-full rounded-lg border border-bone bg-white px-4 py-3 text-body-md text-espresso outline-none focus:border-gold'
const STATUS = {
  active: { label: 'Active', cls: 'bg-[#e3f4e8] text-[#1e6b3a]' },
  ended: { label: 'Ended', cls: 'bg-surface-container-high text-on-surface-variant' },
  disabled: { label: 'Turned off', cls: 'bg-error-container text-on-error-container' },
}

// The sign-in details to send to a couple
function detailsText(name, email, password) {
  return `Hi ${name}, your EventInvito account is ready.\nSign in: ${window.location.origin}/signin\nEmail: ${email}\nPassword: ${password}`
}

function CopyDetails({ text }) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }
  return (
    <div className="mt-3 rounded-lg border border-[#b7e0c4] bg-[#e3f4e8] p-4">
      <pre className="whitespace-pre-wrap break-words font-sans text-body-sm text-[#1e4d2e]">{text}</pre>
      <button type="button" className="btn-secondary mt-3 px-4 py-2 text-body-sm" onClick={copy}>
        {copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />} {copied ? 'Copied' : 'Copy sign-in details'}
      </button>
      <p className="mt-2 text-body-sm text-[#1e4d2e]">Send these to the couple now: the password isn’t shown again.</p>
    </div>
  )
}

async function suggestPassword() {
  const d = await api('/admin/password-suggestion')
  return d.password
}

function CreateAccount({ onCreated }) {
  const [form, setForm] = useState({ name: '', email: '', password: '' })
  const [errors, setErrors] = useState({})
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [created, setCreated] = useState(null)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  async function submit(e) {
    e.preventDefault()
    setBusy(true)
    setError('')
    setErrors({})
    try {
      const body = { name: form.name.trim(), email: form.email.trim(), password: form.password }
      const d = await api('/admin/users', { method: 'POST', body })
      setCreated(detailsText(body.name, d.user.email, body.password))
      setForm({ name: '', email: '', password: '' })
      onCreated(d.user)
    } catch (err) {
      setError(err.message)
      setErrors(err.fieldErrors || {})
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="card p-5 sm:p-6" aria-labelledby="create-h">
      <h2 id="create-h" className="flex items-center gap-2 font-serif text-headline-sm text-espresso">
        <UserPlus size={20} className="text-gold-text" aria-hidden="true" /> Create an account
      </h2>
      <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={submit} noValidate>
        <div className="sm:col-span-2">
          <FormAlert>{error}</FormAlert>
        </div>
        <label className="block">
          <span className="text-label-md text-espresso">Name</span>
          <input className={`${input} mt-1.5`} value={form.name} onChange={set('name')} maxLength={100} placeholder="e.g. Amaya Perera" required />
          {errors.name && <span className="mt-1 block text-body-sm text-error">{errors.name}</span>}
        </label>
        <label className="block">
          <span className="text-label-md text-espresso">Email</span>
          <input className={`${input} mt-1.5`} type="email" value={form.email} onChange={set('email')} maxLength={254} placeholder="name@example.com" required />
          {errors.email && <span className="mt-1 block text-body-sm text-error">{errors.email}</span>}
        </label>
        <label className="block">
          <span className="text-label-md text-espresso">Password</span>
          <span className="mt-1.5 flex gap-2">
            <input className={input} value={form.password} onChange={set('password')} maxLength={128} placeholder="At least 8 characters" autoComplete="new-password" required />
            <button type="button" className="btn-secondary shrink-0 px-3" onClick={() => suggestPassword().then((p) => setForm((f) => ({ ...f, password: p })))} title="Suggest a password">
              <Wand2 size={16} aria-hidden="true" /> <span className="hidden sm:inline">Suggest</span>
            </button>
          </span>
          {errors.password && <span className="mt-1 block text-body-sm text-error">{errors.password}</span>}
        </label>
        <p className="self-end text-body-sm text-on-surface-variant">
          Like every account, it starts with its free card: one free invitation (a free design, up to 25 guests). Anything more is chosen per invitation, from the couple’s dashboard.
        </p>
        <div className="sm:col-span-2">
          <button type="submit" className="btn-primary w-full sm:w-auto" disabled={busy}>
            <UserPlus size={17} aria-hidden="true" /> {busy ? 'Creating…' : 'Create account'}
          </button>
        </div>
      </form>
      {created && <CopyDetails text={created} />}
    </section>
  )
}

const short = (iso) => formatDate(iso, 'en', { day: 'numeric', month: 'short', year: 'numeric' })

// One account as a table row; "New password" opens a second row underneath
// Names for the fields in an invitation's change history
const CHANGE_LABELS = { partnerOne: 'First name', partnerTwo: 'Second name', celebrant: 'Birthday person', companyName: 'Company / host', eventTitle: 'Title', eventDate: 'Date', venueName: 'Venue' }

// An invitation's own package (each invitation keeps the package it was bought or upgraded with)
function PlanTag({ plan, className = '' }) {
  if (!plan) return null
  const cls = plan === 'free' ? 'bg-surface-container-high text-on-surface-variant' : plan === 'printed' ? 'bg-[#f1ebf8] text-[#5b3d86]' : 'bg-gold/20 text-gold-text'
  return <span className={`rounded-full px-1.5 py-px text-[11px] uppercase ${cls} ${className}`}>{PLAN_NAMES[plan] || 'Premium'}</span>
}

function AccountRow({ account, me, onChange, onRemove, lockAfterEvent, onShowInvitations }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [newPassword, setNewPassword] = useState(null) // null = closed
  // Deleting the account for good: null = closed, otherwise the email typed to confirm
  const [confirmDelete, setConfirmDelete] = useState(null)
  const [sent, setSent] = useState(null)
  const isMe = account.id === me?.id
  const isAdmin = account.role === 'admin'
  const st = STATUS[account.status] || STATUS.active

  async function patch(body) {
    setBusy(true)
    setError('')
    try {
      const d = await api(`/admin/users/${account.id}`, { method: 'PATCH', body })
      onChange(d.user)
      return true
    } catch (err) {
      setError(err.message)
      return false
    } finally {
      setBusy(false)
    }
  }

  // The couple paid to upgrade one invitation: it moves to that package straight away (also while live)
  async function activateUpgrade(inv) {
    setBusy(true)
    setError('')
    try {
      const d = await api(`/admin/invitations/${inv.id}/upgrade`, { method: 'POST' })
      // Upgrading the invitation that used the free card gives the card back
      const freeCardBack = inv.paidKind === 'free'
      onChange({
        ...account,
        ...(freeCardBack && { freeCredits: Math.max(1, account.freeCredits || 0) }),
        invitations: account.invitations.map((x) => (x.id === inv.id ? { ...x, ...d.invitation } : x)),
      })
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  // Credit counters change on the screen straight away; the new number is saved a moment after
  // the last click (several quick clicks send one save). On an error the saved number comes back.
  const [counts, setCounts] = useState({}) // numbers clicked but not saved yet
  const timers = useRef({})
  // key: an account field, or "credits.plus" (paid invitations per package)
  const saved = (key) => (key.startsWith('credits.') ? account.credits?.[key.slice(8)] : account[key])
  const shown = (key) => counts[key] ?? saved(key) ?? 0
  function bump(field, key, delta) {
    const next = Math.max(0, Math.min(50, shown(key) + delta))
    setCounts((c) => ({ ...c, [key]: next }))
    clearTimeout(timers.current[key])
    timers.current[key] = setTimeout(async () => {
      setError('')
      try {
        const body = field === 'levelCredits' ? { levelCredits: { [key.slice(8)]: next } } : { [field]: next }
        const d = await api(`/admin/users/${account.id}`, { method: 'PATCH', body })
        onChange(d.user)
      } catch (err) {
        setError(err.message)
      } finally {
        setCounts((c) => {
            const rest = { ...c }
            delete rest[key]
            return rest
          })
      }
    }, 500)
  }
  useEffect(() => () => Object.values(timers.current).forEach(clearTimeout), [])

  async function savePassword() {
    if (await patch({ password: newPassword })) {
      setSent(detailsText(account.name, account.email, newPassword))
      setNewPassword(null)
    }
  }

  async function deleteAccount() {
    setBusy(true)
    setError('')
    try {
      await api(`/admin/users/${account.id}/delete`, { method: 'POST', body: { confirmEmail: confirmDelete } })
      onRemove(account.id)
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  // stable, so the dialog doesn't take focus back from the typing box on every keystroke
  const closeDelete = useCallback(() => {
    if (!busy) {
      setConfirmDelete(null)
      setError('')
    }
  }, [busy])

  const expanded = newPassword !== null || sent || (error && confirmDelete === null)
  const cell = 'px-4 py-3 align-top'

  return (
    <>
      <tr className={`border-t border-bone ${expanded ? '' : 'hover:bg-surface-container-low/60'}`}>
        <td className={cell}>
          <p className="flex flex-wrap items-center gap-1.5 font-semibold text-espresso">
            {account.name}
            {isAdmin && (
              <span className="inline-flex items-center gap-1 rounded-full bg-espresso px-2 py-0.5 text-label-sm font-normal text-white uppercase">
                <ShieldCheck size={11} aria-hidden="true" /> Admin
              </span>
            )}
          </p>
          <p className="max-w-[16rem] truncate text-body-sm text-on-surface-variant">{account.email}</p>
          <p className="text-[12px] text-on-surface-variant">Joined {short(account.createdAt.slice(0, 10))}</p>
        </td>
        <td className={cell}>
          <span className={`inline-block rounded-full px-2.5 py-0.5 text-label-sm whitespace-nowrap uppercase ${st.cls}`}>{st.label}</span>
        </td>
        <td className={cell}>
          {isAdmin ? (
            <span className="text-body-sm text-on-surface-variant">—</span>
          ) : (
            <>
              <div className="space-y-1.5">
                {[
                  ['freeCredits', 'freeCredits', 'Free card'],
                  // From before packages were per invitation: shown only while an account still has some
                  ['levelCredits', 'credits.premium', 'Premium (old)'],
                  ['levelCredits', 'credits.plus', 'Premium Plus (old)'],
                  ['levelCredits', 'credits.signature', 'Signature (old)'],
                  ['printedCredits', 'printedCredits', 'Printed Cards (old)'],
                ]
                  .filter(([, key]) => key === 'freeCredits' || shown(key) > 0)
                  .map(([field, key, label]) => (
                    <div key={key} className="flex items-center gap-1.5" aria-label={`${label}: ${shown(key)} left for ${account.name}`}>
                      <button type="button" className="btn-secondary h-7 w-7 !p-0" onClick={() => bump(field, key, -1)} disabled={!(shown(key) > 0)} aria-label={`One fewer ${label}`}>
                        <Minus size={13} aria-hidden="true" />
                      </button>
                      <strong className={`w-5 text-center text-title-md ${key in counts ? 'text-gold-text' : 'text-espresso'}`}>{shown(key)}</strong>
                      <button type="button" className="btn-secondary h-7 w-7 !p-0" onClick={() => bump(field, key, 1)} disabled={shown(key) >= (key === 'freeCredits' ? 1 : 50)} aria-label={`One more ${label}`}>
                        <Plus size={13} aria-hidden="true" />
                      </button>
                      <span className="text-body-sm whitespace-nowrap text-on-surface-variant">{label}</span>
                    </div>
                  ))}
              </div>
              {account.customDesigns?.map((d) => (
                <span key={d.key} className="mt-1.5 flex max-w-[11rem] items-center gap-1 text-[12px] leading-snug font-semibold text-gold-text">
                  <Sparkles size={12} className="shrink-0" aria-hidden="true" /> {d.name}
                </span>
              ))}
            </>
          )}
        </td>
        <td className={`${cell} text-body-sm`}>
          {isAdmin ? (
            <span className="text-on-surface-variant">—</span>
          ) : account.invitations.length === 0 ? (
            <span className="text-on-surface-variant">None yet</span>
          ) : (
            <ul className="space-y-1">
              {account.invitations.map((i) => (
                <li key={i.id}>
                  <span className="font-semibold text-espresso">{i.names}</span>
                  <PlanTag plan={i.plan} className="ml-1.5" />
                  {i.status !== 'published' && <span className="ml-1.5 text-[12px] text-on-surface-variant">draft</span>}
                  {/* The couple asked to upgrade this invitation and is waiting for payment */}
                  {packageOf(i.requestedPlan) && (
                    <span className="mt-1 block max-w-[15rem] rounded-lg border border-gold/50 bg-blush-tint px-2.5 py-1.5">
                      <span className="block text-[12px] leading-snug text-on-surface-variant">
                        {i.requestedPlan === 'printed' ? (i.printedGuests ? 'More guests for printed cards:' : 'Printed cards:') : 'Upgrade asked for:'}
                      </span>
                      <span className="block font-semibold text-espresso">
                        {i.requestedPlan === 'printed'
                          ? `${i.printedGuests ? `${i.printedGuests} → ` : ''}${i.requestedPrintedGuests} guests · ${rupees(i.requestedPrintedPrice ?? printedPrice(i.requestedPrintedGuests))}`
                          : `${packageOf(i.requestedPlan).name} · ${packageOf(i.requestedPlan).price}`}
                      </span>
                      <span className="block text-[12px] leading-snug text-on-surface-variant">
                        {i.requestedPlan === 'printed'
                          ? i.printedGuests
                            ? `${i.requestedPrintedGuests - i.printedGuests} more × Rs. ${PRINTED.perExtra}`
                            : `One QR code · ${PRINTED.included} included${i.requestedPrintedGuests > PRINTED.included ? ` + ${i.requestedPrintedGuests - PRINTED.included} × Rs. ${PRINTED.perExtra}` : ''}`
                          : i.requestedDesign
                            ? `New design: ${i.requestedDesign.name}${i.requestedDesign.rsvpDeadline ? ` · reply by ${short(i.requestedDesign.rsvpDeadline)}` : ''}`
                            : 'Same design'}
                      </span>
                      <button type="button" className="btn-primary mt-1.5 w-full px-3 py-1 text-body-sm" onClick={() => activateUpgrade(i)} disabled={busy}>
                        <Check size={14} aria-hidden="true" /> {i.requestedPlan === 'printed' ? 'Paid · switch it on' : 'Paid · upgrade it'}
                      </button>
                    </span>
                  )}
                  <span className="block text-on-surface-variant">
                    {i.eventDate ? short(i.eventDate) : 'no date'} ·{' '}
                    {i.ended ? 'ended' : i.status === 'published' ? `online until ${formatDate(i.onlineUntil, 'en', { day: 'numeric', month: 'short' })}` : i.status}
                  </span>
                  {i.changes?.length > 0 && (
                    <button type="button" className="mt-0.5 block text-[12px] text-gold-text underline underline-offset-2" onClick={() => onShowInvitations(account.email)}>
                      {i.changes.length} change{i.changes.length === 1 ? '' : 's'} · view
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!isAdmin && account.drafts > 0 && (
            <span className="mt-1 block text-on-surface-variant">
              + {account.drafts} draft{account.drafts === 1 ? '' : 's'}
            </span>
          )}
        </td>
        <td className={cell}>
          <div className="flex flex-col items-start gap-1.5">
            <div className="flex flex-col items-start gap-1.5">
              {!isMe && (
                <button type="button" className="btn-secondary px-3 py-1.5 text-body-sm" onClick={() => patch({ disabled: !account.disabled })} disabled={busy}>
                  <Power size={14} aria-hidden="true" /> {account.disabled ? 'Turn on' : 'Turn off'}
                </button>
              )}
              <button
                type="button"
                className="btn-secondary px-3 py-1.5 text-body-sm"
                onClick={() => setNewPassword(newPassword === null ? '' : null)}
                disabled={busy}
                aria-expanded={newPassword !== null}
              >
                <KeyRound size={14} aria-hidden="true" /> Password
              </button>
              {!isAdmin && !isMe && (
                <button
                  type="button"
                  className="btn-secondary px-3 py-1.5 text-body-sm !text-error"
                  onClick={() => {
                    setConfirmDelete(confirmDelete === null ? '' : null)
                    setNewPassword(null)
                  }}
                  disabled={busy}
                  aria-expanded={confirmDelete !== null}
                >
                  <Trash2 size={14} aria-hidden="true" /> Delete
                </button>
              )}
              {/* deleting an account: in a dialog in the middle of the screen */}
              {confirmDelete !== null && (
                <Modal title={`Delete ${account.name}’s account?`} onClose={closeDelete}>
                  <div className="px-5 py-4">
                    <p className="text-body-sm text-espresso">
                      This removes the account, all {account.invitations.length + (account.drafts || 0)} of its invitation(s), their guests and uploaded photos and music.
                      Guest links stop working. <strong>It can’t be undone.</strong>
                    </p>
                    <label className="mt-4 block text-body-sm font-semibold text-espresso" htmlFor={`del-${account.id}`}>
                      Type <span className="font-mono">{account.email}</span> to confirm
                    </label>
                    <input
                      id={`del-${account.id}`}
                      className={`${input} mt-1.5`}
                      value={confirmDelete}
                      onChange={(e) => setConfirmDelete(e.target.value)}
                      placeholder={account.email}
                      autoComplete="off"
                      autoFocus
                    />
                    {error && (
                      <div className="mt-3">
                        <FormAlert>{error}</FormAlert>
                      </div>
                    )}
                    <div className="mt-4 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                      <button type="button" className="btn-secondary shrink-0" onClick={closeDelete} disabled={busy}>
                        Cancel
                      </button>
                      <button
                        type="button"
                        className="btn-primary shrink-0 !bg-error !text-white"
                        onClick={deleteAccount}
                        disabled={busy || confirmDelete.trim().toLowerCase() !== account.email.toLowerCase()}
                      >
                        <Trash2 size={15} aria-hidden="true" /> {busy ? 'Deleting…' : 'Delete for good'}
                      </button>
                    </div>
                  </div>
                </Modal>
              )}
            </div>
            {/* Only when accounts are set to close after their event (LOCK_AFTER_EVENT=true) */}
            {!isAdmin && lockAfterEvent && (
              <label className="inline-flex cursor-pointer items-center gap-2 text-body-sm whitespace-nowrap text-espresso">
                <input
                  type="checkbox"
                  className="h-4 w-4 accent-espresso"
                  checked={account.keepAccess}
                  onChange={(e) => {
                    const keepAccess = e.target.checked
                    onChange({ ...account, keepAccess }) // tick straight away; the server's answer follows
                    patch({ keepAccess })
                  }}
                  disabled={busy}
                />
                Keep open after event
              </label>
            )}
          </div>
        </td>
      </tr>
      {expanded && (
        <tr className="bg-surface-container-low/60">
          <td colSpan={7} className="px-4 pb-4">
            {newPassword !== null && (
              <div className="flex max-w-2xl flex-col gap-2 pt-1 sm:flex-row">
                <input
                  className={input}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder={`New password for ${account.name} (8+ characters)`}
                  maxLength={128}
                  autoComplete="new-password"
                />
                <button type="button" className="btn-secondary shrink-0" onClick={() => suggestPassword().then(setNewPassword)}>
                  <Wand2 size={15} aria-hidden="true" /> Suggest
                </button>
                <button type="button" className="btn-primary shrink-0" onClick={savePassword} disabled={busy || newPassword.length < 8}>
                  Save password
                </button>
              </div>
            )}
            {sent && <CopyDetails text={sent} />}
            {error && confirmDelete === null && (
              <div className="mt-3">
                <FormAlert>{error}</FormAlert>
              </div>
            )}
          </td>
        </tr>
      )}
    </>
  )
}

// "‹ 1 2 3 … 9 ›": the first and last page, and two either side of the current one
function pageList(page, pages) {
  const out = []
  for (let n = 1; n <= pages; n++) {
    if (n === 1 || n === pages || Math.abs(n - page) <= 1) out.push(n)
    else if (out[out.length - 1] !== '…') out.push('…')
  }
  return out
}

function Pagination({ page, pages, total, limit, onPage, onLimit }) {
  const from = total === 0 ? 0 : (page - 1) * limit + 1
  const to = Math.min(total, page * limit)
  const btn = 'grid h-9 min-w-9 place-items-center rounded-full border px-2.5 text-body-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40'
  return (
    <nav className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" aria-label="Account pages">
      <p className="text-body-sm text-on-surface-variant">
        Showing {from}–{to} of {total}
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        <button type="button" className={`${btn} border-bone bg-white text-espresso hover:border-gold`} onClick={() => onPage(page - 1)} disabled={page <= 1} aria-label="Previous page">
          <ChevronLeft size={16} aria-hidden="true" />
        </button>
        {pageList(page, pages).map((n, i) =>
          n === '…' ? (
            <span key={`gap-${i}`} className="px-1 text-on-surface-variant" aria-hidden="true">
              …
            </span>
          ) : (
            <button
              key={n}
              type="button"
              className={`${btn} ${n === page ? 'border-espresso bg-espresso font-semibold text-white' : 'border-bone bg-white text-espresso hover:border-gold'}`}
              onClick={() => onPage(n)}
              aria-current={n === page ? 'page' : undefined}
              aria-label={`Page ${n}`}
            >
              {n}
            </button>
          ),
        )}
        <button type="button" className={`${btn} border-bone bg-white text-espresso hover:border-gold`} onClick={() => onPage(page + 1)} disabled={page >= pages} aria-label="Next page">
          <ChevronRight size={16} aria-hidden="true" />
        </button>
        <label className="ml-2 inline-flex items-center gap-2 text-body-sm text-on-surface-variant">
          Per page
          <select className="rounded-full border border-bone bg-white py-1.5 pr-7 pl-3 text-body-sm text-espresso outline-none focus:border-gold" value={limit} onChange={(e) => onLimit(Number(e.target.value))}>
            {[10, 20, 50].map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
      </div>
    </nav>
  )
}

// ---- Signature custom designs ----
// A custom design is built in code (custom: true in server/src/data/templates.js and in the
// client's themes.js). It stays hidden until it's given to a couple's account here; then only
// they see it, marked "Made for you". It joins the collection by itself once their event is over,
// or straight away with "Add to collection".

const DESIGN_STATUS = {
  unassigned: { label: 'Not given yet', cls: 'bg-surface-container-high text-on-surface-variant' },
  private: { label: 'Private', cls: 'bg-gold/20 text-gold-text' },
  collection: { label: 'In collection', cls: 'bg-[#e3f4e8] text-[#1e6b3a]' },
}

function designUse(d) {
  if (d.status === 'collection') return `Added ${short(d.releasedAt)}`
  if (!d.invitation) return d.status === 'private' ? 'Not used yet' : ''
  if (d.invitation.ended) return 'Their event is over'
  if (d.invitation.status === 'published') return `Live until ${formatDate(d.invitation.onlineUntil, 'en', { day: 'numeric', month: 'short' })}`
  return `In a ${d.invitation.status === 'draft' ? 'draft' : d.invitation.status} invitation`
}

// The couple's account email, with matching accounts listed once 3 letters are typed
function AccountEmailInput({ value, onChange, label }) {
  const [matches, setMatches] = useState([])
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(-1)
  const q = value.trim()

  useEffect(() => {
    if (q.length < 3) return undefined
    const t = setTimeout(async () => {
      try {
        const d = await api(`/admin/users?${new URLSearchParams({ q, limit: '8' })}`)
        setMatches(d.users.filter((u) => u.role !== 'admin'))
        setActive(-1)
      } catch {
        setMatches([])
      }
    }, 250)
    return () => clearTimeout(t)
  }, [q])

  const shown = open && q.length >= 3 ? matches.filter((u) => u.email !== q.toLowerCase()) : []
  function pick(u) {
    onChange(u.email)
    setOpen(false)
  }
  return (
    <div className="relative w-full sm:w-72">
      <input
        className="w-full min-w-0 rounded-lg border border-bone bg-white px-3 py-1.5 text-body-sm text-espresso outline-none focus:border-gold"
        type="email"
        value={value}
        onChange={(e) => {
          onChange(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={(e) => {
          if (!shown.length) return
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setActive((a) => (a + 1) % shown.length)
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((a) => (a <= 0 ? shown.length - 1 : a - 1))
          } else if (e.key === 'Enter' && active >= 0) {
            e.preventDefault()
            pick(shown[active])
          } else if (e.key === 'Escape') {
            setOpen(false)
          }
        }}
        placeholder="Couple’s name or account email"
        aria-label={label}
        role="combobox"
        aria-expanded={shown.length > 0}
        aria-autocomplete="list"
        autoComplete="off"
        required
      />
      {shown.length > 0 && (
        <ul role="listbox" aria-label="Matching accounts" className="absolute top-full right-0 left-0 z-20 mt-1 max-h-64 overflow-auto rounded-lg border border-bone bg-white py-1 shadow-sheet">
          {shown.map((u, i) => (
            <li key={u.id} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(u)}
                className={`block w-full px-3 py-2 text-left ${i === active ? 'bg-blush-tint' : 'hover:bg-surface-container-low'}`}
              >
                <span className="block text-body-sm font-semibold text-espresso">{u.name}</span>
                <span className="block text-[12px] text-on-surface-variant">{u.email}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function CustomDesignRow({ design, onSaved }) {
  const [email, setEmail] = useState(design.reservedFor)
  const [editing, setEditing] = useState(design.status === 'unassigned')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  // Giving it to a couple also makes their draft with it (no package yet: watermarked)
  const [makeDraft, setMakeDraft] = useState(true)
  const [note, setNote] = useState('')
  const st = DESIGN_STATUS[design.status]

  async function save(body) {
    setBusy(true)
    setError('')
    setNote('')
    try {
      const d = await api(`/admin/custom-designs/${design.key}`, { method: 'PATCH', body })
      onSaved(d.design)
      if (d.draft)
        setNote(
          d.draft.created
            ? `Their draft with ${design.name} is on their dashboard (watermarked). After the final payment, upgrade it to Signature in Give a package.`
            : `They already have a draft with ${design.name}. After the final payment, upgrade it to Signature in Give a package.`,
        )
      setEditing(d.design.status === 'unassigned')
      setEmail(d.design.reservedFor)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <li className="flex flex-col gap-3 border-t border-bone px-4 py-4 first:border-t-0 md:flex-row md:items-start md:justify-between">
      {/* the design's details take the free width (the form beside it keeps its own) */}
      <div className="min-w-0 flex-1 md:min-w-[16rem]">
        <p className="flex flex-wrap items-center gap-2 font-semibold text-espresso">
          {design.name}
          <span className={`rounded-full px-2.5 py-0.5 text-label-sm font-normal uppercase ${st.cls}`}>{st.label}</span>
        </p>
        <p className="text-body-sm text-on-surface-variant">
          {design.status !== 'unassigned' && design.reservedFor ? (
            <>
              For <span className="text-espresso">{design.ownerName || design.reservedFor}</span>
              {design.ownerName && ` (${design.reservedFor})`}
            </>
          ) : (
            'Hidden from everyone until you give it to a couple'
          )}
          {designUse(design) && ` · ${designUse(design)}`}
        </p>
        {/* After the couple's event a custom design joins the collection, unless kept private */}
        {design.status !== 'collection' && (
          <label className="mt-2 flex cursor-pointer items-start gap-2 text-body-sm text-espresso">
            <input
              type="checkbox"
              className="mt-0.5 h-4 w-4 shrink-0 accent-espresso"
              checked={design.keepPrivate}
              onChange={(e) => save({ keepPrivate: e.target.checked })}
              disabled={busy}
            />
            <span>
              Keep private after the event{' '}
              <span className="text-on-surface-variant">{design.keepPrivate ? '· never added to the collection' : '· joins the collection after their event'}</span>
            </span>
          </label>
        )}
        {error && (
          <div className="mt-2">
            <FormAlert>{error}</FormAlert>
          </div>
        )}
        {note && (
          <p className="mt-2 rounded-lg bg-[#e7f3ea] px-3 py-2 text-body-sm text-[#1f5b33]" role="status">
            {note}
          </p>
        )}
      </div>

      <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">
        <a href={`/templates/${design.key}/preview`} target="_blank" rel="noreferrer" className="btn-secondary px-3 py-1.5 text-body-sm">
          <Eye size={14} aria-hidden="true" /> Preview
        </a>
        {design.status !== 'collection' &&
          (editing ? (
            <form
              className="flex flex-wrap gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                save({ reservedFor: email.trim(), createDraft: makeDraft })
              }}
            >
              <AccountEmailInput value={email} onChange={setEmail} label={`Account email for ${design.name}`} />
              <button type="submit" className="btn-primary shrink-0 px-3 py-1.5 text-body-sm" disabled={busy || !email.trim()}>
                {busy ? 'Saving…' : 'Give to couple'}
              </button>
              <label className="flex w-full cursor-pointer items-center gap-2 text-body-sm text-on-surface-variant">
                <input type="checkbox" className="h-4 w-4 accent-espresso" checked={makeDraft} onChange={(e) => setMakeDraft(e.target.checked)} />
                Also make their draft with it (watermarked until Signature is on)
              </label>
            </form>
          ) : (
            <button type="button" className="btn-secondary px-3 py-1.5 text-body-sm" onClick={() => setEditing(true)} disabled={busy}>
              Change couple
            </button>
          ))}
        {design.status === 'private' && !design.keepPrivate && (
          <button
            type="button"
            className="btn-secondary px-3 py-1.5 text-body-sm"
            onClick={() => window.confirm(`Add ${design.name} to the collection? Every couple will be able to use it.`) && save({ release: true })}
            disabled={busy}
          >
            <LayoutGrid size={14} aria-hidden="true" /> Add to collection
          </button>
        )}
      </div>
    </li>
  )
}

function CustomDesigns({ onChanged }) {
  const [designs, setDesigns] = useState(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/admin/custom-designs')
      .then((d) => setDesigns(d.designs))
      .catch((err) => setError(err.message))
  }, [])

  return (
    <section className="mt-8" aria-labelledby="custom-h">
      <h2 id="custom-h" className="sr-only">
        <Sparkles size={20} className="text-gold-text" aria-hidden="true" /> Custom designs
      </h2>
      <p className="mt-1 max-w-2xl text-body-sm text-on-surface-variant">
        Designs made for one Signature couple. Give each one to the couple’s account: only they see it, on their dashboard as “Made for you”, with their
        draft ready (watermarked until you upgrade it to Signature). It joins the collection for everyone once their event is over, unless kept private.
      </p>
      <FormAlert>{error}</FormAlert>
      {designs && designs.length === 0 && (
        <p className="card mt-4 px-5 py-6 text-body-md text-on-surface-variant">
          No custom designs yet. When one is built for a Signature couple, it appears here, ready to give to their account.
        </p>
      )}
      {designs && designs.length > 0 && (
        <ul className="card mt-4">
          {designs.map((d) => (
            <CustomDesignRow
              key={d.key}
              design={d}
              onSaved={(next) => {
                setDesigns((list) => list.map((x) => (x.key === next.key ? next : x)))
                onChanged()
              }}
            />
          ))}
        </ul>
      )}
    </section>
  )
}

// The Invitations tab: every published invitation, what changed after publishing, and the
// one-off permissions (a real name change, or moving an ended event's date)
// ---- Give a package: the couple paid before tapping "Upgrade" on their dashboard ----
// Find the account, pick the invitation they paid for and the package: it switches on at once,
// just like activating their own request (guests keep their links; a free card used comes back).
// A new card for an account that paid for one but hasn't started it (the package stays on that card)
const NEW_CARD_TYPES = [
  ['wedding', 'Wedding'],
  ['engagement', 'Engagement'],
  ['homecoming', 'Homecoming'],
  ['birthday', 'Birthday'],
  ['anniversary', 'Anniversary'],
  ['party', 'Party'],
  ['corporate', 'Corporate event'],
  ['christmas', 'Christmas'],
]
// "none": no package yet — the couple previews it with the watermark until the final payment
const NEW_CARD_PLANS = ['none', 'premium', 'plus', 'signature']
const newCardPlanLabel = (p) => (p === 'none' ? 'No package yet (preview with watermark)' : `${PLAN_NAMES[p]} · ${packageOf(p)?.price}`)

function GivePackageTab() {
  const [query, setQuery] = useState('')
  const [newCard, setNewCard] = useState({ plan: 'none', eventType: 'wedding', confirm: false })
  const [found, setFound] = useState(null) // accounts matching the search
  const [account, setAccount] = useState(null) // { account, invitations }
  const [choice, setChoice] = useState({}) // invitation id → package chosen
  const [confirm, setConfirm] = useState('') // invitation id waiting for "Yes, switch it on"
  const [guestsFor, setGuestsFor] = useState({}) // printed cards: invitation id → guests paid for
  const [done, setDone] = useState('') // message after switching on
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    const q = query.trim()
    if (q.length < 2) return undefined
    const t = setTimeout(async () => {
      try {
        const d = await api(`/admin/users?${new URLSearchParams({ q, limit: '10' })}`)
        setFound(d.users.filter((u) => u.role !== 'admin'))
        setError('')
      } catch (err) {
        setError(err.message)
      }
    }, 300)
    return () => clearTimeout(t)
  }, [query])

  async function open(id) {
    setError('')
    setDone('')
    setConfirm('')
    setNewCard((n) => ({ ...n, confirm: false }))
    try {
      const d = await api(`/admin/users/${id}/invitations`)
      setAccount(d)
      // A custom design is Signature: pre-chosen for its card
      setChoice(Object.fromEntries(d.invitations.map((i) => [i.id, i.madeForYou && i.canGive.includes('signature') ? 'signature' : i.canGive[0] || ''])))
    } catch (err) {
      setError(err.message)
    }
  }

  async function createCard() {
    setBusy(true)
    setError('')
    try {
      const d = await api(`/admin/users/${account.account.id}/invitations`, { method: 'POST', body: { plan: newCard.plan, eventType: newCard.eventType } })
      setAccount((a) => ({ ...a, invitations: [d.invitation, ...a.invitations] }))
      setChoice((c) => ({ ...c, [d.invitation.id]: d.invitation.canGive[0] || '' }))
      setDone(
        newCard.plan === 'none'
          ? `A new invitation is on ${account.account.name}’s dashboard, with their custom design if they have one. It shows the watermark and can’t be published until you upgrade it above after the final payment.`
          : `A new ${PLAN_NAMES[newCard.plan]} invitation is on ${account.account.name}’s dashboard. Let them know they can open it, choose their design and fill it in.`,
      )
      setNewCard((n) => ({ ...n, confirm: false }))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  // Printed cards: the guest count typed for this invitation (75 included, Rs. 20 for each one more)
  const guestCountOf = (inv) => Number(guestsFor[inv.id] ?? (inv.printedGuests || inv.requestedPrintedGuests || PRINTED.included))
  const guestCountOk = (n) => Number.isInteger(n) && n >= PRINTED.included && n <= PRINTED.max

  // The couple paid for a different number of printed-card guests (e.g. more, by bank transfer)
  async function setPrintedGuests(inv) {
    const printedGuests = guestCountOf(inv)
    setBusy(true)
    setError('')
    try {
      const d = await api(`/admin/invitations/${inv.id}`, { method: 'PATCH', body: { printedGuests } })
      setAccount((a) => ({ ...a, invitations: a.invitations.map((i) => (i.id === inv.id ? { ...i, ...d.invitation } : i)) }))
      setDone(`${inv.names || 'These printed cards'} can now have ${printedGuests} guests.`)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  async function give(inv) {
    const plan = choice[inv.id]
    setBusy(true)
    setError('')
    try {
      const d = await api(`/admin/invitations/${inv.id}/package`, { method: 'POST', body: { plan, ...(plan === 'printed' && { guests: guestCountOf(inv) }) } })
      setAccount((a) => ({ ...a, invitations: a.invitations.map((i) => (i.id === inv.id ? { ...i, ...d.invitation } : i)) }))
      setChoice((c) => ({ ...c, [inv.id]: d.invitation.canGive[0] || '' }))
      setDone(
        `${PLAN_NAMES[plan]}${plan === 'printed' ? ` (${guestCountOf(inv)} guests)` : ''} is switched on for ${inv.names || 'this invitation'}. Let the couple know they can publish (or that it’s already updated, if it’s live).`,
      )
      setConfirm('')
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mt-8" aria-labelledby="give-h">
      <h2 id="give-h" className="font-serif text-headline-sm text-espresso">
        Give a package
      </h2>
      <p className="mt-1 max-w-2xl text-body-sm text-on-surface-variant">
        For a couple who paid before tapping “Upgrade” on their dashboard. Check their receipt first, then find their account, choose the invitation they paid for and the package. It switches on
        straight away — the same as “Paid · upgrade it” on the Accounts tab.
      </p>

      <label className="relative mt-5 block max-w-md">
        <span className="sr-only">Find an account</span>
        <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-on-surface-variant" aria-hidden="true" />
        <input
          className={`${input} pl-10`}
          value={query}
          onChange={(e) => {
            setQuery(e.target.value)
            setAccount(null)
          }}
          placeholder="Name or email"
          type="search"
        />
      </label>

      <FormAlert>{error}</FormAlert>

      {!account && found && query.trim().length >= 2 && (
        <ul className="mt-3 max-w-md divide-y divide-bone rounded-xl border border-bone bg-white">
          {found.length === 0 && <li className="px-4 py-3 text-body-sm text-on-surface-variant">No accounts found.</li>}
          {found.map((u) => (
            <li key={u.id}>
              <button type="button" onClick={() => open(u.id)} className="block w-full px-4 py-3 text-left hover:bg-surface-container-low">
                <span className="block font-semibold text-espresso">{u.name}</span>
                <span className="block text-body-sm text-on-surface-variant">{u.email}</span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {account && (
        <div className="mt-5">
          <div className="flex flex-wrap items-baseline gap-x-3">
            <p className="text-title-md text-espresso">{account.account.name}</p>
            <p className="text-body-sm text-on-surface-variant">{account.account.email}</p>
            <button type="button" className="text-body-sm font-semibold text-gold-text underline underline-offset-4" onClick={() => setAccount(null)}>
              Another account
            </button>
          </div>
          {done && (
            <p className="mt-3 rounded-lg bg-[#e7f3ea] px-4 py-3 text-body-sm text-[#1f5b33]" role="status">
              <Check size={15} className="mr-1 inline" aria-hidden="true" /> {done}
            </p>
          )}
          {/* 1. Upgrade a card they already have */}
          <div className="mt-6">
            <div className="flex items-start gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-espresso text-label-sm text-white" aria-hidden="true">1</span>
              <div>
                <h3 className="text-title-md text-espresso">Upgrade an existing invitation</h3>
                <p className="text-body-sm text-on-surface-variant">A card they already have ({account.invitations.length}). The higher package switches on for that card; guests keep the same links.</p>
              </div>
            </div>
            {account.invitations.length === 0 ? (
              <p className="mt-3 rounded-xl border border-bone bg-white px-4 py-3 text-body-sm text-on-surface-variant">This account has no invitations yet. Use “Start a new invitation” below.</p>
            ) : (
              <ul className="mt-3 space-y-3">
                {account.invitations.map((i) => (
                  <li key={i.id} className="rounded-xl border border-bone bg-white p-4">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-semibold text-espresso">{i.names || 'Untitled'}</span>
                    {i.madeForYou && <span className="rounded-full bg-espresso px-2 py-0.5 text-[11px] text-gold uppercase">Custom design</span>}
                      {/* A Premium design with no package yet isn't a Simple Card: it can't be published as it is */}
                      {i.package === 'free' && !i.freeDesign ? <span className="text-[12px] text-on-surface-variant">no package yet</span> : <PlanTag plan={i.package} />}
                      <span className="text-[12px] text-on-surface-variant">{i.status === 'published' ? 'live' : i.status}</span>
                    </div>
                    <p className="mt-0.5 text-body-sm text-on-surface-variant">
                      {i.design}
                      {i.freeDesign ? ' (free design)' : ''} · {i.eventDate ? short(i.eventDate) : 'no date'}
                      {i.requestedPlan && ` · asked for ${PLAN_NAMES[i.requestedPlan]}`}
                    </p>
                    {i.printed && i.printedGuests && !i.ended ? (
                      // Paid printed cards: the guests they paid for (they can pay Rs. 20 for each one more)
                      <div className="mt-3 flex flex-wrap items-center gap-2 text-body-sm">
                        <label htmlFor={`pg-${i.id}`} className="text-on-surface-variant">
                          Guests paid for
                        </label>
                        <input
                          id={`pg-${i.id}`}
                          type="number"
                          min={PRINTED.included}
                          max={PRINTED.max}
                          value={guestsFor[i.id] ?? i.printedGuests}
                          onChange={(e) => setGuestsFor((g) => ({ ...g, [i.id]: e.target.value }))}
                          className="w-24 rounded-lg border border-bone bg-white px-3 py-2 text-espresso outline-none focus:border-gold"
                        />
                        {guestCountOf(i) > i.printedGuests && guestCountOk(guestCountOf(i)) && (
                          <span className="text-on-surface-variant">+{guestCountOf(i) - i.printedGuests} × Rs. {PRINTED.perExtra} = {rupees(PRINTED.perExtra * (guestCountOf(i) - i.printedGuests))}</span>
                        )}
                        <button
                          type="button"
                          className="btn-secondary px-4 py-1.5 text-body-sm"
                          onClick={() => setPrintedGuests(i)}
                          disabled={busy || !guestCountOk(guestCountOf(i)) || guestCountOf(i) === i.printedGuests}
                        >
                          Save
                        </button>
                      </div>
                    ) : i.canGive.length === 0 ? (
                      <p className="mt-2 text-body-sm text-on-surface-variant">{i.ended ? 'The event has taken place.' : 'Nothing higher to give.'}</p>
                    ) : confirm === i.id ? (
                      <div className="mt-3 rounded-lg border border-gold/50 bg-blush-tint px-3 py-2.5 text-body-sm">
                        <p className="text-espresso">
                          Switch on <strong>{PLAN_NAMES[choice[i.id]]}</strong>
                          {choice[i.id] === 'printed' ? ` for ${guestCountOf(i)} guests (${rupees(printedPrice(guestCountOf(i)))})` : ` (${packageOf(choice[i.id])?.price})`} for{' '}
                          <strong>{i.names || 'this invitation'}</strong>? Only after you’ve checked their payment.
                        </p>
                        <div className="mt-2 flex gap-2">
                          <button type="button" className="btn-primary px-4 py-1.5 text-body-sm" onClick={() => give(i)} disabled={busy}>
                            <Check size={14} aria-hidden="true" /> {busy ? 'Switching on…' : 'Yes, paid · switch it on'}
                          </button>
                          <button type="button" className="btn-secondary px-4 py-1.5 text-body-sm" onClick={() => setConfirm('')} disabled={busy}>
                            Cancel
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <label className="text-body-sm text-on-surface-variant" htmlFor={`pkg-${i.id}`}>
                          Upgrade to
                        </label>
                        <select
                          id={`pkg-${i.id}`}
                          className="rounded-lg border border-bone bg-white px-3 py-2 text-body-sm text-espresso outline-none focus:border-gold"
                          value={choice[i.id] || ''}
                          onChange={(e) => setChoice((c) => ({ ...c, [i.id]: e.target.value }))}
                        >
                          {i.canGive.map((p) => (
                            <option key={p} value={p}>
                              {PLAN_NAMES[p]} · {packageOf(p)?.price}
                            </option>
                          ))}
                        </select>
                        {choice[i.id] === 'printed' && (
                          <>
                            <input
                              type="number"
                              min={PRINTED.included}
                              max={PRINTED.max}
                              value={guestsFor[i.id] ?? (i.requestedPrintedGuests || PRINTED.included)}
                              onChange={(e) => setGuestsFor((g) => ({ ...g, [i.id]: e.target.value }))}
                              aria-label="Guests paid for"
                              className="w-24 rounded-lg border border-bone bg-white px-3 py-2 text-body-sm text-espresso outline-none focus:border-gold"
                            />
                            <span className="text-body-sm text-on-surface-variant">guests · {guestCountOk(guestCountOf(i)) ? rupees(printedPrice(guestCountOf(i))) : `${PRINTED.included}–${PRINTED.max}`}</span>
                          </>
                        )}
                        <button type="button" className="btn-primary px-4 py-2 text-body-sm" onClick={() => setConfirm(i.id)} disabled={choice[i.id] === 'printed' && !guestCountOk(guestCountOf(i))}>
                          Upgrade this invitation
                        </button>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* 2. Paid for another card they haven't started: make it for them with the package on */}
          <div className="mt-8 border-t border-bone pt-6">
            <div className="flex items-start gap-3">
              <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-espresso text-label-sm text-white" aria-hidden="true">2</span>
              <div>
                <h3 className="text-title-md text-espresso">Start a new invitation</h3>
                <p className="text-body-sm text-on-surface-variant">Another card they’ve paid for, or a custom design to preview before the final payment.</p>
              </div>
            </div>
            <div className="mt-3 rounded-xl border border-dashed border-gold/60 bg-blush-tint/40 p-4">
              <p className="text-body-sm text-on-surface-variant">
                Makes an <strong className="text-espresso">empty new card</strong> in their account (with their custom design, if they have one). With a package it’s ready to
                publish; with <strong className="text-espresso">no package yet</strong> it shows the watermark until you upgrade it above. Their existing cards don’t change.
              </p>
              {newCard.confirm ? (
                <div className="mt-3 rounded-lg border border-gold/50 bg-blush-tint px-3 py-2.5 text-body-sm">
                  <p className="text-espresso">
                    {newCard.plan === 'none' ? (
                      <>
                        Make a new {NEW_CARD_TYPES.find(([v]) => v === newCard.eventType)?.[1].toLowerCase()} invitation for <strong>{account.account.name}</strong> with{' '}
                        <strong>no package yet</strong>? They can preview it with the watermark; it can’t be published until you give it a package.
                      </>
                    ) : (
                      <>
                        Make a new <strong>{PLAN_NAMES[newCard.plan]}</strong> ({packageOf(newCard.plan)?.price}) {NEW_CARD_TYPES.find(([v]) => v === newCard.eventType)?.[1].toLowerCase()} invitation for{' '}
                        <strong>{account.account.name}</strong>? Only after you’ve checked their payment.
                      </>
                    )}
                  </p>
                  <div className="mt-2 flex gap-2">
                    <button type="button" className="btn-primary px-4 py-1.5 text-body-sm" onClick={createCard} disabled={busy}>
                      <Check size={14} aria-hidden="true" /> {busy ? 'Making it…' : newCard.plan === 'none' ? 'Yes, make it' : 'Yes, paid · make it'}
                    </button>
                    <button type="button" className="btn-secondary px-4 py-1.5 text-body-sm" onClick={() => setNewCard((n) => ({ ...n, confirm: false }))} disabled={busy}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <label className="sr-only" htmlFor="new-card-type">
                    Type of event
                  </label>
                  <select
                    id="new-card-type"
                    className="rounded-lg border border-bone bg-white px-3 py-2 text-body-sm text-espresso outline-none focus:border-gold"
                    value={newCard.eventType}
                    onChange={(e) => setNewCard((n) => ({ ...n, eventType: e.target.value }))}
                  >
                    {NEW_CARD_TYPES.map(([v, label]) => (
                      <option key={v} value={v}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <label className="sr-only" htmlFor="new-card-plan">
                    Package for the new invitation
                  </label>
                  <select
                    id="new-card-plan"
                    className="rounded-lg border border-bone bg-white px-3 py-2 text-body-sm text-espresso outline-none focus:border-gold"
                    value={newCard.plan}
                    onChange={(e) => setNewCard((n) => ({ ...n, plan: e.target.value }))}
                  >
                    {NEW_CARD_PLANS.map((p) => (
                      <option key={p} value={p}>
                        {newCardPlanLabel(p)}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="btn-secondary px-4 py-2 text-body-sm" onClick={() => setNewCard((n) => ({ ...n, confirm: true }))}>
                    <Plus size={15} aria-hidden="true" /> Make new invitation
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}

function InvitationsTab({ initialQuery = '' }) {
  const [query, setQuery] = useState(initialQuery)
  const [onlyChanged, setOnlyChanged] = useState(false)
  const [show, setShow] = useState('') // '' all, 'free' free cards only, 'long' live 2+ months
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)
  const [data, setData] = useState(null)
  const [error, setError] = useState('')
  const [busyId, setBusyId] = useState('')

  useEffect(() => {
    const t = setTimeout(async () => {
      try {
        const params = new URLSearchParams({ page: String(page), limit: String(limit) })
        if (query.trim()) params.set('q', query.trim())
        if (onlyChanged) params.set('changed', '1')
        if (show) params.set(show, '1')
        setData(await api(`/admin/invitations?${params}`))
        setError('')
      } catch (err) {
        setError(err.message)
      }
    }, query ? 300 : 0)
    return () => clearTimeout(t)
  }, [query, onlyChanged, show, page, limit])

  async function unlock(inv, body) {
    setBusyId(inv.id)
    setError('')
    try {
      const d = await api(`/admin/invitations/${inv.id}`, { method: 'PATCH', body })
      setData((x) => ({ ...x, invitations: x.invitations.map((i) => (i.id === inv.id ? { ...i, ...d.invitation } : i)) }))
    } catch (err) {
      setError(err.message)
    } finally {
      setBusyId('')
    }
  }

  const cell = 'px-4 py-3 align-top'
  return (
    <section className="mt-8" aria-labelledby="inv-h">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 id="inv-h" className="font-serif text-headline-sm text-espresso">
            Published invitations
          </h2>
          <p className="mt-1 max-w-2xl text-body-sm text-on-surface-variant">
            After publishing, the names can only get small spelling fixes and an ended event’s date can’t move. Changes are listed here. If a couple really needs a change, allow it once:
            it locks again after they save.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:items-end">
          <label className="relative block sm:w-72">
            <span className="sr-only">Search invitations</span>
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-on-surface-variant" aria-hidden="true" />
            <input
              className={`${input} pl-10`}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setPage(1)
              }}
              placeholder="Search names, account or email"
            />
          </label>
          <label className="inline-flex cursor-pointer items-center gap-2 text-body-sm text-espresso">
            <input
              type="checkbox"
              className="h-4 w-4 accent-espresso"
              checked={onlyChanged}
              onChange={(e) => {
                setOnlyChanged(e.target.checked)
                setPage(1)
              }}
            />
            Only with changes after publishing
          </label>
        </div>
      </div>

      {/* What to keep an eye on: the free card used by one couple from several accounts, many accounts that
          only ever publish free cards, and invitations live for months (one invitation reused for several events?) */}
      {data && (
        <div className={`mt-5 rounded-lg border px-4 py-3 text-body-sm ${data.freeOnly?.alert ? 'border-error/40 bg-error-container/40' : 'border-bone bg-surface-container-low'}`}>
          {data.freeOnly?.alert && (
            <p className="mb-1.5 font-semibold text-espresso">
              {data.freeOnly.newThisWeek} new accounts this week have published only a free card. That’s a lot (the warning starts at {data.freeOnly.alertAt}) — check for the same couple using several accounts.
            </p>
          )}
          <p className="text-on-surface-variant">
            <strong className="text-espresso">{data.freeOnly?.total ?? 0}</strong> account{data.freeOnly?.total === 1 ? '' : 's'} published only a free card ({data.freeOnly?.newThisWeek ?? 0} this week) ·{' '}
            <strong className={data.possibleDuplicates ? 'text-error' : 'text-espresso'}>{data.possibleDuplicates ?? 0}</strong> free card{data.possibleDuplicates === 1 ? '' : 's'} with the same names and date in another account ·{' '}
            <strong className={data.liveLong ? 'text-gold-text' : 'text-espresso'}>{data.liveLong ?? 0}</strong> live for 2 months or more
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2" role="group" aria-label="Show">
            {[
              ['', 'All'],
              ['free', 'Free cards'],
              ['long', 'Live 2+ months'],
            ].map(([v, label]) => (
              <button
                key={v || 'all'}
                type="button"
                aria-pressed={show === v}
                onClick={() => {
                  setShow(v)
                  setPage(1)
                }}
                className={`rounded-full border px-3.5 py-1.5 text-body-sm ${show === v ? 'border-espresso bg-espresso text-white' : 'border-bone bg-white text-espresso hover:border-gold'}`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="mt-4">
        <FormAlert>{error}</FormAlert>
      </div>
      {!data && !error && <Loader label="Loading invitations" />}
      {data && data.invitations.length === 0 && <p className="mt-6 text-body-md text-on-surface-variant">No invitations found.</p>}
      {data && data.invitations.length > 0 && (
        <>
          <div className="card mt-4 overflow-x-auto">
            <table className="w-full min-w-[960px] text-left">
              <thead className="bg-surface-container-low text-label-sm text-on-surface-variant uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">Invitation</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Account</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Event</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Changes after publishing</th>
                  <th scope="col" className="px-4 py-3 font-semibold">Allow once</th>
                </tr>
              </thead>
              <tbody>
                {data.invitations.map((i) => (
                  <tr key={i.id} className="border-t border-bone">
                    <td className={cell}>
                      <p className="font-semibold text-espresso">{i.names}</p>
                      <PlanTag plan={i.plan} className="mt-1 inline-block" />
                      {i.possibleDuplicate && (
                        <span className="mt-1 block max-w-[14rem] rounded-md bg-error-container px-2 py-1 text-[12px] leading-snug text-on-error-container">
                          Same names and date as a free card in {i.possibleDuplicate.accounts} other account{i.possibleDuplicate.accounts === 1 ? '' : 's'}
                        </span>
                      )}
                      {i.liveLong && (
                        <span className="mt-1 block max-w-[14rem] rounded-md bg-blush-tint px-2 py-1 text-[12px] leading-snug text-espresso">
                          Live since {short(String(i.publishedAt).slice(0, 10))} — 2 months or more
                        </span>
                      )}
                    </td>
                    <td className={`${cell} text-body-sm`}>
                      <p className="text-espresso">{i.owner?.name || '—'}</p>
                      <p className="max-w-[14rem] truncate text-on-surface-variant">{i.owner?.email}</p>
                    </td>
                    <td className={`${cell} text-body-sm text-on-surface-variant`}>
                      {i.eventDate ? short(i.eventDate) : 'no date'}
                      <span className="block">{i.ended ? 'ended' : i.status}</span>
                    </td>
                    <td className={`${cell} text-body-sm`}>
                      {i.changes.length === 0 ? (
                        <span className="text-on-surface-variant">None</span>
                      ) : (
                        <ul className="space-y-1">
                          {i.changes.map((c, k) => (
                            <li key={k}>
                              <span className="text-on-surface-variant">{short(String(c.at).slice(0, 10))} · {CHANGE_LABELS[c.field] || c.field}:</span> {c.from || '—'} →{' '}
                              <span className="font-semibold text-espresso">{c.to || '—'}</span>
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                    <td className={cell}>
                      <div className="flex flex-col items-start gap-1.5">
                        <button type="button" className="btn-secondary px-3 py-1.5 text-body-sm" onClick={() => unlock(i, { namesUnlocked: !i.namesUnlocked })} disabled={busyId === i.id}>
                          {i.namesUnlocked ? 'Name change allowed · undo' : 'Allow a name change'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <Pagination
            page={data.page}
            pages={data.pages}
            total={data.total}
            limit={data.limit}
            onPage={(p) => setPage(Math.max(1, Math.min(data.pages, p)))}
            onLimit={(l) => {
              setLimit(l)
              setPage(1)
            }}
          />
        </>
      )}
    </section>
  )
}

export default function Admin() {
  const { user } = useAuth()
  const [data, setData] = useState(null) // { users, page, pages, total, limit }
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [limit, setLimit] = useState(20)
  const [waiting, setWaiting] = useState(false) // only accounts waiting for payment
  const [error, setError] = useState('')

  const load = useCallback(async ({ q, page: p, limit: l, waiting: w }) => {
    try {
      const params = new URLSearchParams({ page: String(p), limit: String(l) })
      if (q) params.set('q', q)
      if (w) params.set('waiting', '1')
      const d = await api(`/admin/users?${params}`)
      setData(d)
      setError('')
    } catch (err) {
      setError(err.message)
    }
  }, [])

  // Typing waits a moment before searching; changing page or size loads straight away
  useEffect(() => {
    const t = setTimeout(() => load({ q: query.trim(), page, limit, waiting }), query ? 300 : 0)
    return () => clearTimeout(t)
  }, [query, page, limit, waiting, load])

  // Deleted for good: off the list (the counts refresh on the next load)
  const removeAccount = (id) => setData((d) => (d ? { ...d, users: d.users.filter((a) => a.id !== id), total: Math.max(0, (d.total || 1) - 1) } : d))
  const replace = (next) =>
    setData((d) => {
      if (!d) return d
      const before = d.users.find((a) => a.id === next.id)
      // Upgraded: one fewer waiting for payment once none of its invitations waits any more
      const waits = (a) => a?.invitations?.some((i) => i.requestedPlan)
      const settled = waits(before) && !waits(next) ? 1 : 0
      return { ...d, waiting: Math.max(0, (d.waiting || 0) - settled), users: d.users.map((a) => (a.id === next.id ? next : a)) }
    })
  const accounts = data?.users
  // Tabs: accounts (packages and credits), creating an account, published invitations
  // (changes, permissions) and custom designs. The address keeps the tab (#create etc.)
  const TABS = [
    ['accounts', 'Accounts'],
    ['create', 'Create account'],
    ['package', 'Give a package'],
    ['invitations', 'Invitations'],
    ['designs', 'Custom designs'],
  ]
  const [tab, setTab] = useState(() => {
    const h = window.location.hash.slice(1)
    return TABS.some(([v]) => v === h) ? h : 'accounts'
  })
  const [invQuery, setInvQuery] = useState('')
  const showTab = (t, q = '') => {
    setInvQuery(q)
    setTab(t)
    window.history.replaceState(null, '', t === 'accounts' ? '#' : `#${t}`)
  }
  const refresh = () => load({ q: query.trim(), page, limit, waiting })

  return (
    <div className="mx-auto max-w-[1200px] px-margin-mobile py-10 md:px-margin">
      <p className="text-label-sm text-on-surface-variant uppercase">Admin</p>
      <h1 className="mt-2 font-serif text-headline-lg-mobile text-espresso md:text-headline-lg">{TABS.find(([v]) => v === tab)[1]}</h1>
      <div className="mt-5 flex flex-wrap gap-x-1 border-b border-bone" role="tablist" aria-label="Admin sections">
        {TABS.map(([v, label]) => (
          <button
            key={v}
            type="button"
            role="tab"
            aria-selected={tab === v}
            onClick={() => showTab(v)}
            className={`-mb-px shrink-0 border-b-2 px-4 py-2.5 text-body-md whitespace-nowrap ${tab === v ? 'border-espresso font-semibold text-espresso' : 'border-transparent text-on-surface-variant hover:text-espresso'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'invitations' && <InvitationsTab key={invQuery} initialQuery={invQuery} />}

      {tab === 'package' && <GivePackageTab />}

      {tab === 'designs' && <CustomDesigns onChanged={refresh} />}

      {tab === 'create' && (
        <>
          <p className="mt-6 max-w-2xl text-body-md text-on-surface-variant">
            Couples usually sign up themselves. Use this for a couple who asked you to set things up: give them the sign-in details shown after creating.
          </p>
          <div className="mt-6 max-w-[960px]">
            <CreateAccount
              onCreated={() => {
                // Newest accounts are listed first: show page 1 again
                setQuery('')
                if (page === 1) load({ q: '', page: 1, limit, waiting })
                else setPage(1)
              }}
            />
          </div>
        </>
      )}

      {tab === 'accounts' && (
      <>
      <p className="mt-6 max-w-2xl text-body-md text-on-surface-variant">
        Packages belong to invitations. Every account has one free card; for anything more, a couple asks to upgrade an invitation (a draft or a live one) or to pay
        for printed cards, from its card on their dashboard. Press <strong className="text-espresso">Waiting for payment</strong>, and when they’ve paid, press{' '}
        <strong className="text-espresso">Paid · upgrade it</strong>: the invitation moves up straight away. Upgrading the invitation that used the free card gives the
        free card back.
      </p>

      <section className="mt-8" aria-labelledby="list-h">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 id="list-h" className="font-serif text-headline-sm text-espresso">
              All accounts
            </h2>
            {data && <p className="mt-1 text-body-sm text-on-surface-variant">{data.total} {query.trim() || waiting ? 'found' : 'in total'}</p>}
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          {/* Couples who chose a paid package and haven't been activated yet */}
          <button
            type="button"
            aria-pressed={waiting}
            onClick={() => {
              setWaiting((w) => !w)
              setPage(1)
            }}
            className={`inline-flex items-center justify-center gap-2 rounded-full border px-4 py-2.5 text-body-sm whitespace-nowrap ${waiting ? 'border-espresso bg-espresso text-white' : 'border-bone bg-white text-espresso hover:border-gold'}`}
          >
            Waiting for payment
            <span className={`rounded-full px-2 py-px text-label-sm ${data?.waiting ? 'bg-gold text-espresso' : waiting ? 'bg-white/20' : 'bg-surface-container-high text-on-surface-variant'}`}>{data?.waiting ?? 0}</span>
          </button>
          <label className="relative block sm:w-72">
            <span className="sr-only">Search accounts</span>
            <Search size={16} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-on-surface-variant" aria-hidden="true" />
            <input
              className={`${input} pl-10`}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setPage(1)
              }}
              placeholder="Search name or email"
            />
          </label>
          </div>
        </div>

        <div className="mt-4">
          <FormAlert>{error}</FormAlert>
        </div>
        {!data && !error && (
          <Loader label="Loading accounts" />
        )}
        {accounts && accounts.length === 0 && <p className="mt-6 text-body-md text-on-surface-variant">No accounts found.</p>}
        {accounts && accounts.length > 0 && (
          <>
            {/* On small screens the table scrolls sideways inside its own box */}
            <div className="card mt-4 overflow-x-auto">
              <table className="w-full min-w-[960px] text-left">
                <thead className="bg-surface-container-low text-label-sm text-on-surface-variant uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">Account</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Status</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Free card</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Invitations</th>
                    <th scope="col" className="px-4 py-3 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((a) => (
                    <AccountRow key={a.id} account={a} me={user} onChange={replace} onRemove={removeAccount} lockAfterEvent={data.lockAfterEvent} onShowInvitations={(email) => showTab('invitations', email)} />
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={data.page}
              pages={data.pages}
              total={data.total}
              limit={data.limit}
              onPage={(p) => setPage(Math.max(1, Math.min(data.pages, p)))}
              onLimit={(l) => {
                setLimit(l)
                setPage(1)
              }}
            />
          </>
        )}
      </section>
      </>
      )}
    </div>
  )
}
