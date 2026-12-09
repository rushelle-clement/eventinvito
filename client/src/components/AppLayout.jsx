// The shared page frame: top navigation, page content, footer.
// Signed-out visitors see Home / Explore / Pricing; signed-in users see their workspace links.
// Based on the Stitch "Host Dashboard" header.

import { Suspense, useState } from 'react'
import { NavLink, Outlet, Link } from 'react-router-dom'
import { Menu, Plus, X } from 'lucide-react'
import Logo from './Logo'
import Loader from './Loader'
import UserMenu from './UserMenu'
import PlanBadge from './PlanBadge'
import { useSiteConfig } from '../lib/siteConfig'
import { useAuth } from '../context/AuthContext'
import { isPrintedOnly } from '../lib/accountPlan'
import SiteFooter from './SiteFooter'
import { toWhatsAppNumber } from '../lib/share'

const MEMBER_NAV = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/templates', label: 'Explore Invitations' },
  { to: '/guests', label: 'My Guests' },
  { to: '/wedding-services', label: 'Wedding Services' },
  { to: '/help', label: 'Help' },
]
const GUEST_NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/templates', label: 'Explore Invitations' },
  { to: '/#pricing', label: 'Pricing', hash: true },
  { to: '/wedding-services', label: 'Wedding Services' },
  { to: '/help', label: 'Help' },
]

// Pages about the site itself, left out of the admin's menu
const SITE_INFO = new Set(['/wedding-services', '/help'])

function navClass({ isActive }) {
  return `text-body-md transition-colors ${isActive ? 'font-semibold text-gold-text' : 'text-espresso hover:text-gold-text'}`
}

export default function AppLayout() {
  const [mobileOpen, setMobileOpen] = useState(false)
  const { user } = useAuth()
  const { signupOpen, contact } = useSiteConfig()
  // "Contact us": a WhatsApp chat with EventInvito
  const whatsapp = toWhatsAppNumber(contact?.phone)
  const contactHref = whatsapp ? `https://wa.me/${whatsapp}?text=${encodeURIComponent('Hi EventInvito, I have a question.')}` : ''
  const isAdmin = user?.role === 'admin'
  // Admins get a short menu: their own pages and the Admin page (no services, help or contact)
  const NAV = user ? (isAdmin ? [...MEMBER_NAV.filter((i) => !SITE_INFO.has(i.to)), { to: '/admin', label: 'Admin' }] : MEMBER_NAV) : GUEST_NAV
  const showContact = contactHref && !isAdmin

  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-50 focus:rounded focus:bg-white focus:px-3 focus:py-2">
        Skip to content
      </a>

      <header className="sticky top-0 z-30 border-b border-bone/70 bg-ivory/90 backdrop-blur">
        <div className="mx-auto flex h-18 max-w-[1200px] items-center justify-between gap-3 px-margin-mobile sm:gap-6 md:px-margin">
          <div className="flex items-center gap-8">
            <Logo className="text-[24px]" compact />
            <nav aria-label="Main" className="hidden items-center gap-6 whitespace-nowrap xl:flex">
              {NAV.map((item) => (
                <NavLink key={item.to} to={item.to} end={item.end} className={(st) => navClass({ isActive: st.isActive && !item.hash })}>
                  {item.label}
                </NavLink>
              ))}
              {showContact && (
                <a href={contactHref} target="_blank" rel="noopener noreferrer" className="text-body-md text-espresso transition-colors hover:text-gold-text">
                  Contact Us
                </a>
              )}
            </nav>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            {user ? (
              <>
                {/* The account's package (also inside the account menu). Couples' full menu leaves no
                    room for it on big screens; the admin's short menu does */}
                <PlanBadge user={user} className={isAdmin ? 'hidden sm:inline-flex' : 'hidden sm:inline-flex xl:hidden'} />
                {/* Printed Cards accounts start their cards from the dashboard */}
                {!isPrintedOnly(user) && (
                  <Link to="/templates" className="btn-primary hidden px-5 py-2 text-body-sm sm:inline-flex">
                    <Plus size={16} aria-hidden="true" /> Create Invitation
                  </Link>
                )}
                <UserMenu />
              </>
            ) : (
              <>
                {signupOpen ? (
                  <>
                    <Link to="/signin" className="hidden text-body-md text-espresso hover:text-gold-text sm:inline">
                      Sign In
                    </Link>
                    <Link to="/signup" className="btn-primary px-4 py-2 text-body-sm sm:px-5">
                      <span className="min-[380px]:hidden">Sign up</span>
                      <span className="hidden min-[380px]:inline">Create Account</span>
                    </Link>
                  </>
                ) : (
                  // Accounts are made by EventInvito for now: just Sign In
                  <Link to="/signin" className="btn-primary px-5 py-2 text-body-sm">
                    Sign In
                  </Link>
                )}
              </>
            )}
            <button
              type="button"
              className="grid h-10 w-10 place-items-center rounded-full border border-bone xl:hidden"
              onClick={() => setMobileOpen((o) => !o)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? 'Close menu' : 'Open menu'}
            >
              {mobileOpen ? <X size={18} /> : <Menu size={18} />}
            </button>
          </div>
        </div>

        {mobileOpen && (
          <nav aria-label="Main" className="border-t border-bone bg-ivory px-margin-mobile py-3 xl:hidden">
            {(user ? [...NAV, ...(isPrintedOnly(user) ? [] : [{ to: '/templates', label: 'Create Invitation' }])] : [...NAV, { to: '/signin', label: 'Sign In' }]).map((item) => (
              <NavLink
                key={item.to + item.label}
                to={item.to}
                end={item.end}
                onClick={() => setMobileOpen(false)}
                className={(st) => `block py-3 ${navClass({ isActive: st.isActive && !item.hash })}`}
              >
                {item.label}
              </NavLink>
            ))}
            {showContact && (
              <a href={contactHref} target="_blank" rel="noopener noreferrer" onClick={() => setMobileOpen(false)} className="block py-3 text-body-md text-espresso hover:text-gold-text">
                Contact Us
              </a>
            )}
          </nav>
        )}
      </header>

      <main id="main" className="flex-1">
        {/* Each page loads when it's first opened: the menu stays while it does */}
        <Suspense fallback={<Loader label="Loading" />}>
          <Outlet />
        </Suspense>
      </main>

      <SiteFooter />
    </div>
  )
}
