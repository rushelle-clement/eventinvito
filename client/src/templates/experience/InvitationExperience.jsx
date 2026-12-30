// The animated invitation a guest sees (and the couple previews).
// Picks the experience for the invitation's template; templates without their own animated
// version yet use the classic card. Music, theme colours and wording are shared by all.

import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { getTheme } from '../themes'
import { STRINGS, stringsFor } from '../strings'
import { defaultTrackFor, getTrack } from '../music'
import InvitationCard from '../InvitationCard'
import useBackgroundMusic from './useBackgroundMusic'
import MusicButton from './MusicButton'
import { startRiseOnScroll } from './riseOnScroll'
import CountdownBlock from './CountdownBlock'
import GuestCountSelect from '../GuestCountSelect'
import { BirthdayCard, EXPERIENCES, StaticCard } from './designRegistry'
import { siteHost, siteUrl } from '../../lib/siteUrl'
import { Link, useLocation, useNavigate } from 'react-router-dom'

// The day plan, opened over the invitation (loaded only when a guest opens it)
const AgendaView = lazy(() => import('../../components/AgendaView'))
import { CalendarClock } from 'lucide-react'
import { agendaStrings } from '../../lib/agenda'
import './experience.css'
import './designs.css'

// Theme colours as CSS variables, so experience.css can use them
function themeVars(theme) {
  return {
    '--ei-page': theme.page,
    '--ei-card': theme.card,
    '--ei-text': theme.text,
    '--ei-muted': theme.muted,
    '--ei-accent': theme.accent,
    '--ei-accent-text': theme.accentText,
    '--ei-soft': theme.soft,
    '--ei-border': theme.border,
    '--ei-heading-font': theme.headingFont,
    '--ei-names-font': theme.namesFont,
    '--ei-body-font': theme.bodyFont,
  }
}

function ClassicCard({ invitation, guestName, rsvp, music, t }) {
  return (
    <>
      <main className="mx-auto max-w-2xl px-3 py-6 sm:px-6 sm:py-12">
        <InvitationCard invitation={invitation} templateKey={invitation.templateKey} guestName={guestName} rsvp={rsvp} className="shadow-float" />
        {guestName && (
          <p lang={invitation.language} className="mt-6 text-center text-[12px]" style={{ color: 'var(--ei-muted)' }}>
            {t.personalNote(guestName)}
          </p>
        )}
      </main>
      <MusicButton music={music} labels={t} />
    </>
  )
}

// "Made with ♥ on EventInvito · eventinvito.lk" at the very bottom of every invitation.
// It links to the home page (?ref=invite shows how many visitors come from invitations).
function BrandFooter() {
  const url = siteUrl()
  const host = siteHost()
  return (
    <footer className="ei-brand" lang="en">
      <a href={`${url}/?ref=invite`} target="_blank" rel="noopener">
        <span className="ei-brand-line">
          Made with{' '}
          <span className="ei-brand-heart" aria-label="love">
            ♥
          </span>{' '}
          on <strong>EventInvito</strong>
        </span>
        {host && <span className="ei-brand-url">{host}</span>}
      </a>
    </footer>
  )
}

// The reply in previews (Explore Invitations demos, the couple's own preview, thumbnails): there is
// no real guest, so the buttons are only a picture of them. The "Number of guests attending"
// dropdown works, as for a sample family of 4, so visitors can see how guests choose.
const SAMPLE_GUEST_COUNT = 4
function SampleRsvp({ theme, t, lang }) {
  const [count, setCount] = useState('')
  const regal = theme.layout === 'regal'
  return (
    <div className="mt-5">
      <GuestCountSelect
        id="sample-guest-count"
        max={SAMPLE_GUEST_COUNT}
        value={count}
        onChange={setCount}
        t={t}
        className="mb-4 text-left"
        labelStyle={{ color: theme.text }}
        buttonClassName="mt-1 rounded-none border-0 border-b-2 bg-transparent px-0.5 py-2 text-[15px] font-semibold outline-none focus-visible:outline-2 focus-visible:outline-offset-4"
        buttonStyle={{ borderBottomColor: theme.accent, color: theme.text, outlineColor: theme.accent }}
        palette={{ bg: theme.card || theme.page, text: theme.text, accent: theme.accentText || theme.accent, hover: theme.soft, border: theme.border }}
      />
      <div className={`grid grid-cols-1 gap-3 ${lang === 'en' ? 'sm:grid-cols-2' : ''}`} aria-hidden="true">
        <span className="rounded-full px-4 py-3 text-center text-[14px] font-semibold" style={{ background: theme.accent, color: theme.onAccent || (regal ? theme.page : '#fff') }}>
          {t.accept}
        </span>
        <span className="rounded-full border px-4 py-3 text-center text-[14px] font-semibold" style={{ borderColor: theme.accent, color: theme.accentText }}>
          {t.decline}
        </span>
      </div>
    </div>
  )
}

// "Day plan": opens the timed plan of the day. It sits under the opening screen (which covers
// the whole page), so guests see it once the invitation is open.
// With the invitation's details at hand, the plan opens over the invitation instead of on its own
// page, so the music keeps playing and closing it returns to the same place. The phone's Back
// button closes it too (opening it adds a history step; the address stays the same).
// `plan`: a sample plan to show instead of the invitation's own (the gallery demo), so the demo's
// plan opens over the invitation too and its music keeps playing.
function DayPlanButton({ href, lang, invitation, plan, music, t }) {
  const location = useLocation()
  const navigate = useNavigate()
  const open = Boolean(location.state?.dayPlan)

  // The page behind stays where it was; only the plan scrolls. Esc closes it.
  useEffect(() => {
    if (!open) return undefined
    const before = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const onKey = (e) => e.key === 'Escape' && navigate(-1)
    document.addEventListener('keydown', onKey)
    return () => {
      document.body.style.overflow = before
      document.removeEventListener('keydown', onKey)
    }
  }, [open, navigate])

  const planInvitation = plan?.invitation || invitation
  if (!planInvitation?.agenda?.length) {
    return (
      <Link to={href} className="ei-dayplan" lang={lang}>
        <CalendarClock size={16} aria-hidden="true" />
        {agendaStrings(lang).dayPlan}
      </Link>
    )
  }
  return (
    <>
      <button type="button" className="ei-dayplan" lang={lang} onClick={() => navigate(`${location.pathname}${location.search}`, { state: { dayPlan: true } })}>
        <CalendarClock size={16} aria-hidden="true" />
        {agendaStrings(lang).dayPlan}
      </button>
      {open && (
        // A popup over the dimmed invitation; a tap outside it (or Esc) closes it too
        <div className="ei-plan-overlay" onClick={(e) => e.target === e.currentTarget && navigate(-1)}>
          <div className="ei-plan-panel" role="dialog" aria-modal="true" aria-label={agendaStrings(lang).title}>
            {/* Scrolls inside the rounded card, so the scrollbar never cuts its corners */}
            <div className="ei-plan-scroll">
              <Suspense fallback={null}>
                <AgendaView invitation={planInvitation} onBack={() => navigate(-1)} demoNow={plan?.demoNow} />
              </Suspense>
            </div>
          </div>
          {/* The design's own music button sits under this panel, so the plan has its own */}
          {music?.available && <MusicButton music={music} labels={t} />}
        </div>
      )}
    </>
  )
}

/**
 * @param invitation  invitation fields (from the guest API or the owner's copy)
 * @param guestName   shown as "Dear …"; empty for a generic greeting
 * @param rsvp        the RSVP form (guest page) or undefined for a non-clickable sample
 * @param startOpen   skip the opening screen
 * @param topOffset   height of a toolbar above the invitation (the preview page), in px
 * @param poster      render a still of the opening screen (gallery thumbnails): no music, no focus, no clicks
 * @param agendaHref  where the "Day plan" button goes; no button when empty
 * @param samplePlan  { invitation, demoNow }: a sample day plan to open over the invitation (the gallery demo)
 */
export default function InvitationExperience({ invitation, guestName, rsvp, startOpen = false, topOffset = 0, poster = false, agendaHref = '', samplePlan = null }) {
  const theme = getTheme(invitation.templateKey)
  const lang = STRINGS[invitation.language] ? invitation.language : 'en'
  const t = stringsFor(lang, invitation.eventType)
  // "custom" = the couple's own file (guests get musicUrl; the couple's preview has customMusic.url)
  // Free designs play their default track (they can't choose one)
  const musicSrc = poster
    ? null
    : theme.free
      ? getTrack(defaultTrackFor(invitation.templateKey, invitation.eventType))?.src
      : invitation.musicTrack === 'custom' ? invitation.musicUrl || invitation.customMusic?.url || null : getTrack(invitation.musicTrack)?.src
  const music = useBackgroundMusic(musicSrc)
  // Free designs have no opening screen to tap, so their music starts with the guest's first tap
  // anywhere on the page (browsers only allow sound after a tap); the music button pauses it.
  const freeMusic = theme.free && !poster
  const { available: musicReady, play: playMusic } = music
  useEffect(() => {
    if (!freeMusic || !musicReady) return undefined
    const start = (e) => {
      if (!e.target.closest?.('.ei-music-btn')) playMusic()
    }
    document.addEventListener('pointerdown', start, { once: true })
    return () => document.removeEventListener('pointerdown', start)
  }, [freeMusic, musicReady, playMusic])

  // Behind the invitation, the page is the design's own colour (not the site's ivory): on phones
  // the browser's bars slide away as you scroll, and the strip they leave shows the page behind
  useEffect(() => {
    if (poster) return undefined
    const root = document.documentElement
    const before = [root.style.backgroundColor, document.body.style.backgroundColor]
    root.style.backgroundColor = theme.page
    document.body.style.backgroundColor = theme.page
    return () => {
      root.style.backgroundColor = before[0]
      document.body.style.backgroundColor = before[1]
    }
  }, [poster, theme.page])

  // Any free design without its own entry is a static card (birthday cards have their own); without
  // this a new free design fell back to the classic preview card, which shows no reply buttons
  const Experience = EXPERIENCES[invitation.templateKey] || (theme.free ? (theme.birthday ? BirthdayCard : StaticCard) : ClassicCard)

  // Every design's invitation page gets the shared scroll animations (riseOnScroll.js)
  const rootRef = useRef(null)
  useEffect(() => (poster ? undefined : startRiseOnScroll(rootRef.current)), [poster, invitation.templateKey])

  // The countdown (Premium Plus and Signature, when switched on) gets its own block just above the
  // reply section, in every design (CountdownBlock). Guests' pages only get `countdown` when it's allowed; the couple's own preview also
  // checks their package.
  const countdownOn = !poster && invitation.countdown && (invitation.limits ? invitation.limits.countdown : true)
  const withCountdown = (node) =>
    countdownOn ? (
      <>
        <CountdownBlock invitation={invitation} lang={lang} />
        {node}
      </>
    ) : (
      node
    )

  // In previews there is no real guest, so show what the reply will look like
  const sampleRsvp = <SampleRsvp theme={theme} t={t} lang={lang} />

  return (
    <div ref={rootRef} className={`ei-root ${poster ? 'is-poster' : ''}`} lang={lang} style={{ ...themeVars(theme), '--ei-top': `${topOffset}px` }}>
      {/* While the design downloads: its page colour, so nothing flashes */}
      <Suspense fallback={<div className={poster ? 'h-full' : 'min-h-screen'} style={{ background: theme.page }} />}>
        <Experience invitation={invitation} guestName={guestName} rsvp={withCountdown(rsvp || sampleRsvp)} music={music} t={t} lang={lang} startOpen={startOpen} poster={poster} />
      </Suspense>
      {!poster && agendaHref && <DayPlanButton href={agendaHref} lang={lang} invitation={invitation} plan={samplePlan} music={music} t={t} />}
      {freeMusic && <MusicButton music={music} labels={t} />}
      {!poster && <BrandFooter />}
    </div>
  )
}
