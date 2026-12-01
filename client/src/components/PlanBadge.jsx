// Shown in the header beside the account menu (and inside the menu): "Admin" for admins, and a
// package the couple chose that's waiting for payment (it links to how to pay). Packages belong to
// each invitation (shown on its dashboard card), so there's no account-wide "member" badge.

import { Link } from 'react-router-dom'
import { PLANS, planOf } from '../lib/accountPlan'

export default function PlanBadge({ user, className = '', onClick }) {
  const key = planOf(user)
  if (!key) return null
  const { label, Icon, className: look } = PLANS[key]
  // The package chosen at sign-up, still waiting for payment
  const pending = key !== 'admin' && Boolean(user?.requestedPlan)
  const content = (
    <>
      {Icon && <Icon size={13} aria-hidden="true" />}
      {pending ? `${label.replace(/ member$/, '')} · pending` : label}
    </>
  )
  if (pending) {
    return (
      <Link
        to="/dashboard"
        onClick={onClick}
        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border border-dashed border-gold px-3 py-1 text-label-sm text-gold-text uppercase transition-shadow hover:shadow-sheet ${className}`}
        title={`${label.replace(/ member$/, '')} package — waiting for payment`}
      >
        {content}
      </Link>
    )
  }
  if (key !== 'admin') return null
  return <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1 text-label-sm uppercase ${look} ${className}`}>{content}</span>
}
