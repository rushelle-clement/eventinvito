import { Link } from 'react-router-dom'
import { useSiteConfig } from '../lib/siteConfig'
import { useAuth } from '../context/AuthContext'

const COLUMNS = [
  {
    title: 'Explore',
    links: [
      { to: '/templates', label: 'Invitation designs' },
      { to: '/#how-it-works', label: 'How it works' },
      { to: '/#pricing', label: 'Pricing' },
      { to: '/custom-design', label: 'Custom design' },
      { to: '/wedding-services', label: 'Wedding services' },
      { to: '/help', label: 'Help' },
    ],
  },
  {
    title: 'Account',
    links: [
      // Signed out: sign in or sign up; signed in: their own pages
      { to: '/signin', label: 'Sign in', when: 'out' },
      { to: '/signup', label: 'Create account', signup: true, when: 'out' },
      { to: '/dashboard', label: 'Dashboard', when: 'in' },
      { to: '/guests', label: 'My guests', when: 'in' },
      { to: '/admin', label: 'Admin', when: 'admin' },
    ],
  },
]

export default function SiteFooter() {
  const { signupOpen } = useSiteConfig()
  const { user } = useAuth()
  const shown = (l) => {
    if (l.signup && !signupOpen) return false
    if (l.when === 'out') return !user
    if (l.when === 'in') return Boolean(user)
    if (l.when === 'admin') return user?.role === 'admin'
    return true
  }
  return (
    <footer className="border-t border-bone bg-surface-container-low">
      <div className="mx-auto grid max-w-[1200px] gap-10 px-margin-mobile py-12 md:grid-cols-[1.4fr_1fr_1fr] md:px-margin">
        <div>
          <Link to="/" className="inline-block" aria-label="EventInvito home">
            <img src="/brand/eventinvito-badge.png" alt="EventInvito — Create · Invite · Celebrate" width="112" height="112" className="h-28 w-28" />
          </Link>
          <p className="mt-3 max-w-sm text-body-sm text-on-surface-variant">
            Beautiful digital invitations for every occasion, with personal guest links and RSVPs in one place.
          </p>
        </div>
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <p className="text-label-md text-espresso uppercase">{col.title}</p>
            <ul className="mt-3 space-y-2">
              {col.links.filter(shown).map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="text-body-sm text-on-surface-variant hover:text-gold-text">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-bone">
        <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-x-6 gap-y-2 px-margin-mobile py-5 md:px-margin">
          <p className="text-label-sm text-on-surface-variant uppercase">© {new Date().getFullYear()} EventInvito. All rights reserved.</p>
          <p className="flex gap-5 text-body-sm">
            <Link to="/privacy" className="text-on-surface-variant hover:text-gold-text">
              Privacy Policy
            </Link>
            <Link to="/terms" className="text-on-surface-variant hover:text-gold-text">
              Terms of Use
            </Link>
          </p>
        </div>
      </div>
    </footer>
  )
}
