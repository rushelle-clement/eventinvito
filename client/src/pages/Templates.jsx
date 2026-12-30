// Explore Invitations — template gallery (based on the Stitch "Explore Invitations" screen).
// Public: anyone can browse; choosing a design requires signing in.

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate, useNavigationType, useSearchParams } from 'react-router-dom'
import { Eye, Search, Sparkles, Tag, X } from 'lucide-react'
import TierBadge from '../components/TierBadge'
import { api } from '../lib/api'
import { useAuth } from '../context/AuthContext'
import Modal from '../components/Modal'
import FormAlert from '../components/FormAlert'
import InvitationCard from '../templates/InvitationCard'
import TemplateThumbnail from '../templates/TemplateThumbnail'
import { getTheme, sampleInvitation, withSampleCountdown } from '../templates/themes'
import { CATEGORIES, categoryOf, categoryOfDesign } from '../lib/categories'
import { COLOURS, coloursOf } from '../lib/colours'
import Loader from '../components/Loader'
import SampleWatermark from '../components/SampleWatermark'

const PLANS = [
  { value: 'all', label: 'All designs' },
  { value: 'free', label: 'Free' },
  { value: 'premium', label: 'Premium' },
]

// Designs shown at first, and added each time the visitor scrolls near the end (endless scrolling)
const BATCH = 24

// The main occasion categories (no sub-filters): lib/categories.js
const OCCASIONS = [{ value: 'all', label: 'All Occasions' }, ...CATEGORIES]

// The designs, kept between visits, so coming back from a design's preview shows the
// gallery straight away (and can scroll back to where you were)
let cachedTemplates = null
const SCROLL_KEY = 'ei:gallery-scroll'

// Search: every word typed must start a word of the design's name, description or tags, so "red"
// finds "Red" and "red roses" but not "flowered" or "coloured"
const wordsOf = (text) => text.toLowerCase().split(/[^\p{L}\p{M}\p{N}]+/u).filter(Boolean)
function matches(terms, fields) {
  if (!terms.length) return true
  const words = wordsOf(fields.join(' '))
  return terms.every((term) => words.some((w) => w.startsWith(term)))
}

// The designs placed at the very top (sort order below 1) come first, exactly in that order. After
// them, Free and Premium designs spread evenly through the list (each keeps the server's order), so
// the gallery doesn't open with a block of free cards. Always the same order, so coming back from
// a preview finds every design where it was.
const isTop = (t) => typeof t.sortOrder === 'number' && t.sortOrder < 1
function mixed(list) {
  const custom = list.filter((t) => t.custom)
  const top = list.filter((t) => !t.custom && isTop(t))
  const rest = list.filter((t) => !t.custom && !isTop(t))
  const free = rest.filter((t) => t.tier === 'free')
  const premium = rest.filter((t) => t.tier !== 'free')
  const out = [...custom, ...top]
  let f = 0
  let p = 0
  while (f < free.length || p < premium.length) {
    // take whichever group is further behind its fair share, Premium first on a tie
    const freeShare = free.length ? f / free.length : 1
    const premiumShare = premium.length ? p / premium.length : 1
    if (p < premium.length && premiumShare <= freeShare) out.push(premium[p++])
    else out.push(free[f++])
  }
  return out
}

export default function Templates() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  const navigationType = useNavigationType()
  const [templates, setTemplates] = useState(cachedTemplates)
  const [loadError, setLoadError] = useState('')
  // The filters live in the address (?occasion=birthday&plan=premium&q=gold), so they're still
  // there after previewing a design and coming back (and links from the home page can set them)
  const [params, setParams] = useSearchParams()
  // older links (?occasion=engagement, ?occasion=party) land on their category
  const occasion = categoryOf(params.get('occasion'))
  const category = CATEGORIES.find((c) => c.value === occasion)
  const plan = params.get('plan') || 'all'
  const query = params.get('q') || ''
  const colour = COLOURS.find((c) => c.value === params.get('colour'))?.value || ''
  // Built from the address as it is right now, so quick changes (a filter, then typing) all stick
  const setFilter = (name, value, empty) => {
    const next = new URLSearchParams(window.location.search)
    if (!value || value === empty) next.delete(name)
    else next.set(name, value)
    next.delete('page') // (older links had ?page=)
    setParams(next, { replace: true })
    setCount(BATCH) // a new filter starts again from the top of its list
  }
  const setOccasion = (v) => setFilter('occasion', v, 'all')
  const setPlan = (v) => setFilter('plan', v, 'all')
  const setQuery = (v) => setFilter('q', v, '')
  // picking the chosen colour again clears it
  const setColour = (v) => setFilter('colour', v === colour ? '' : v, '')
  // How many designs are on the page: grows as the visitor scrolls. Coming back from a preview,
  // it's as many as before, so the page can scroll back to the same design.
  const [count, setCount] = useState(() => {
    if (navigationType !== 'POP') return BATCH
    try {
      const saved = JSON.parse(sessionStorage.getItem(SCROLL_KEY) || 'null')
      return saved && saved.search === window.location.search && saved.count > BATCH ? saved.count : BATCH
    } catch {
      return BATCH
    }
  })
  const moreRef = useRef(null)
  const [previewing, setPreviewing] = useState(null)
  const [creating, setCreating] = useState('')
  const [createError, setCreateError] = useState('')

  // Signed in, a Signature couple's own custom design is included (first, "Made for you")
  useEffect(() => {
    api('/templates')
      // Their custom design first, then free and Premium designs mixed together
      .then((data) => {
        // A couple's own custom design is on their dashboard, not in the gallery
        cachedTemplates = mixed(data.templates.filter((t) => !t.custom))
        setTemplates(cachedTemplates)
      })
      .catch((err) => setLoadError(err.message))
  }, [user?.id])

  // Coming back (browser Back, or "All designs" on a preview): return to the same place
  useLayoutEffect(() => {
    if (!templates || navigationType !== 'POP') return
    let saved = null
    try {
      saved = JSON.parse(sessionStorage.getItem(SCROLL_KEY) || 'null')
    } catch {
      // storage blocked: just stay at the top
    }
    if (saved && saved.search === location.search) window.scrollTo(0, saved.y)
    // run once the designs are on the page
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templates])

  // Remember the scroll position when leaving for a preview
  function rememberScroll() {
    try {
      sessionStorage.setItem(SCROLL_KEY, JSON.stringify({ search: location.search, y: window.scrollY, count }))
    } catch {
      // storage blocked: coming back starts at the top
    }
  }

  const visible = useMemo(() => {
    if (!templates) return []
    const terms = wordsOf(query)
    const list = templates.filter((t) => {
      if (category && !category.types.includes(t.eventType)) return false
      if (plan !== 'all' && (t.tier || 'premium') !== plan) return false
      if (colour && !coloursOf(t).has(colour)) return false
      return matches(terms, [t.name, t.description, ...(t.styleTags || [])])
    })
    // Designs tagged with the search (e.g. "Red") come first, then the rest in their usual order
    if (!terms.length) return list
    const tagged = list.filter((t) => matches(terms, t.styleTags || []))
    return [...tagged, ...list.filter((t) => !tagged.includes(t))]
  }, [templates, category, plan, query, colour])
  const shown = visible.slice(0, count)
  const hasMore = shown.length < visible.length

  // Endless scrolling: when the end of the list comes near, add the next designs. (Each design's
  // picture is only drawn once it's near the screen, so a long list stays light.)
  useEffect(() => {
    const el = moreRef.current
    if (!el || !hasMore || typeof IntersectionObserver === 'undefined') return undefined
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setCount((c) => c + BATCH)
    }, { rootMargin: '900px 0px' })
    io.observe(el)
    return () => io.disconnect()
  }, [hasMore, count])
  // a category with no designs at all yet shows "Coming soon" (not "no match")
  const comingSoon = !!category && !templates?.some((t) => category.types.includes(t.eventType))


  async function chooseDesign(template) {
    if (!user) {
      navigate('/signin', { state: { from: location.pathname } })
      return
    }
    setCreating(template.key)
    setCreateError('')
    try {
      const data = await api('/invitations', { method: 'POST', body: { templateKey: template.key } })
      navigate(`/invitations/${data.invitation.id}/edit`)
    } catch (err) {
      setCreateError(err.message)
      setCreating('')
    }
  }

  return (
    <div className="mx-auto max-w-[1400px] px-margin-mobile py-10 md:px-margin">
      <nav aria-label="Breadcrumb" className="text-label-sm text-on-surface-variant uppercase">
        Home <span className="mx-1">/</span> <span className="text-gold-text">Explore invitations</span>
      </nav>
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="mt-3 font-serif text-headline-lg-mobile text-espresso md:text-display">Find Your Perfect Invitation</h1>
          <p className="mt-3 max-w-2xl text-body-lg text-on-surface-variant">
            Pick a design, add your details, and preview it exactly as your guests will see it.
          </p>
        </div>
        {/* the packages and their prices, on the home page */}
        <Link to="/#pricing" className="btn-secondary shrink-0 self-start px-5 py-2.5 text-body-sm md:self-auto">
          <Tag size={16} aria-hidden="true" /> View packages
        </Link>
      </div>

      {/* Ribbon: the custom design service (Signature) */}
      <Link
        to="/custom-design"
        className="group mt-6 flex flex-col gap-2 rounded-xl border border-gold/50 bg-[linear-gradient(100deg,#fbf3e2,#fffaf0_45%,#f6e8c8)] px-5 py-3.5 text-espresso shadow-sheet transition-shadow hover:shadow-md sm:flex-row sm:items-center sm:justify-between"
      >
        <span className="flex items-center gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-espresso text-gold" aria-hidden="true">
            <Sparkles size={17} />
          </span>
          <span>
            <span className="block font-semibold">Need a custom design?</span>
            <span className="block text-body-sm text-on-surface-variant">Tell us your ideas and we’ll design an invitation only for you.</span>
          </span>
        </span>
        <span className="shrink-0 pl-12 text-body-sm font-semibold text-gold-text group-hover:underline sm:pl-0">See how it works →</span>
      </Link>

      {/* Search + filters */}
      <div className="card mt-8 p-4 sm:p-5">
        <label className="relative block">
          <span className="sr-only">Search designs</span>
          <Search size={18} aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 -translate-y-1/2 text-on-surface-variant" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, style or colour…"
            className="w-full rounded-full border border-bone bg-ivory py-3 pr-4 pl-11 text-body-md outline-none focus:border-gold focus:shadow-[0_0_0_3px_rgba(197,160,89,0.15)]"
          />
        </label>
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Free or Premium">
          {PLANS.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => setPlan(o.value)}
              aria-pressed={plan === o.value}
              className={`rounded-full border px-4 py-1.5 text-body-sm transition-colors ${
                plan === o.value ? 'border-espresso bg-espresso font-semibold text-white' : 'border-bone bg-ivory text-espresso hover:border-gold'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Occasion">
          {OCCASIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              onClick={() => setOccasion(o.value)}
              aria-pressed={occasion === o.value}
              className={`rounded-full border px-4 py-1.5 text-body-sm transition-colors ${
                occasion === o.value ? 'border-gold bg-blush-tint font-semibold text-espresso' : 'border-bone bg-ivory text-espresso hover:border-gold'
              }`}
            >
              {o.label}
            </button>
          ))}
        </div>
        {/* Colour: one family at a time; "All" (or tapping the chosen colour again, which shows an ×) shows every colour */}
        <div
          className="-mx-4 mt-3 flex items-center gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
          role="group"
          aria-label="Colour"
        >
          <span className="mr-1 shrink-0 text-label-sm text-on-surface-variant uppercase">Colour</span>
          <button
            type="button"
            onClick={() => setColour('')}
            aria-pressed={!colour}
            className={`flex shrink-0 items-center gap-2 rounded-full border py-1.5 pr-3.5 pl-2 text-body-sm whitespace-nowrap transition-colors ${
              !colour ? 'border-espresso bg-espresso font-semibold text-white' : 'border-bone bg-ivory text-espresso hover:border-gold'
            }`}
          >
            <span
              className="h-4 w-4 shrink-0 rounded-full border border-black/10"
              style={{ background: 'conic-gradient(#c0392b, #e8a33d, #f2e6c9, #6e9e6a, #3d6fa5, #8a5aa8, #c0392b)' }}
              aria-hidden="true"
            />
            All
          </button>
          {COLOURS.map((c) => (
            <button
              key={c.value}
              type="button"
              onClick={() => setColour(c.value)}
              aria-pressed={colour === c.value}
              className={`flex shrink-0 items-center gap-2 rounded-full border py-1.5 pr-3.5 pl-2 text-body-sm whitespace-nowrap transition-colors ${
                colour === c.value ? 'border-espresso bg-espresso font-semibold text-white' : 'border-bone bg-ivory text-espresso hover:border-gold'
              }`}
            >
              <span className="h-4 w-4 shrink-0 rounded-full border border-black/10 shadow-[inset_0_1px_2px_rgba(0,0,0,0.15)]" style={{ background: c.swatch }} aria-hidden="true" />
              {c.label}
              {colour === c.value && <X size={14} className="-mr-1 shrink-0" aria-label="clear" />}
            </button>
          ))}
        </div>
      </div>

      <div className="mt-6">
        <FormAlert>{loadError || createError}</FormAlert>
      </div>

      {/* Results */}
      {!templates && !loadError && (
        <Loader label="Loading designs" />
      )}

      {templates && (
        <>
          <p className="mt-6 text-body-sm text-on-surface-variant" aria-live="polite">
            Showing {visible.length} design{visible.length === 1 ? '' : 's'}
            {category && <span className="text-on-surface-variant/80"> · {category.covers}</span>}
            {colour && <span className="text-on-surface-variant/80"> · {COLOURS.find((c) => c.value === colour).label}</span>}
          </p>

          {visible.length === 0 ? (
            <div className="card mt-4 px-6 py-14 text-center">
              <Sparkles className="mx-auto text-gold-text" aria-hidden="true" />
              <h2 className="mt-4 font-serif text-headline-sm text-espresso">
                {comingSoon ? 'Coming soon' : 'No designs match your search'}
              </h2>
              <p className="mt-2 text-body-md text-on-surface-variant">
                {comingSoon
                  ? `Designs for ${category.properNames ? category.covers : category.covers.charAt(0).toLowerCase() + category.covers.slice(1)} are on the way.`
                  : 'Try a different word, or clear the search.'}
              </p>
            </div>
          ) : (
            <>
            <ul id="designs" className="mt-4 scroll-mt-24 grid grid-cols-2 gap-3 sm:gap-5 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
              {shown.map((t) => (
                <li key={t.key} className="card flex flex-col overflow-hidden">
                  <div className="relative">
                    <TemplateThumbnail templateKey={t.key} height={260} occasion={getTheme(t.key).occasion || 'wedding'} watermark />
                    <TierBadge tier={t.tier} custom={t.custom} className="absolute top-2 left-2" />
                  </div>
                  <div className="flex flex-1 flex-col p-3 sm:p-4">
                    <div className="hidden items-center justify-between sm:flex">
                      <p className="min-w-0 truncate text-label-sm text-gold-text uppercase">
                        {t.eventType === 'christmas' ? 'Christmas' : categoryOfDesign(t.eventType)?.label || t.eventType}
                      </p>
                      <span className="flex gap-1" aria-hidden="true">
                        {t.palette?.map((c) => (
                          <span key={c} className="h-3 w-3 rounded-full border border-bone" style={{ background: c }} />
                        ))}
                      </span>
                    </div>
                    <h2 className="mt-1 font-serif text-[17px] leading-snug text-espresso sm:text-title-lg">{t.name}</h2>
                    <p className="mt-1 hidden text-body-sm text-on-surface-variant sm:line-clamp-2">{t.description}</p>
                    <ul className="mt-2 hidden flex-wrap gap-1.5 lg:flex">
                      {t.styleTags?.map((tag) => (
                        <li key={tag} className="rounded-full border border-bone px-2.5 py-0.5 text-label-sm text-on-surface-variant">
                          {tag}
                        </li>
                      ))}
                    </ul>
                    <div className="mt-auto grid gap-2 pt-3 sm:grid-cols-2">
                      <Link
                        to={`/templates/${t.key}/preview`}
                        state={{ fromGallery: true }}
                        onClick={rememberScroll}
                        className="btn-secondary !px-3 !py-2 text-body-sm"
                      >
                        <Eye size={16} aria-hidden="true" className="shrink-0" /> Preview
                      </Link>
                      <button type="button" className="btn-primary !px-3 !py-2 text-body-sm" onClick={() => chooseDesign(t)} disabled={!!creating}>
                        {creating === t.key ? 'Creating…' : 'Use Design'}
                      </button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            {/* More designs load as this comes near; the button is for anyone it doesn't reach */}
            <div ref={moreRef} className="mt-8 flex flex-col items-center gap-3 text-center">
              <p className="text-body-sm text-on-surface-variant" aria-live="polite">
                Showing {shown.length} of {visible.length} design{visible.length === 1 ? '' : 's'}
              </p>
              {hasMore && (
                <button type="button" className="btn-secondary px-5 py-2 text-body-sm" onClick={() => setCount((c) => c + BATCH)}>
                  Show more designs
                </button>
              )}
            </div>
            </>
          )}
        </>
      )}

      {previewing && (
        <Modal
          title={`${previewing.name} — preview`}
          onClose={() => setPreviewing(null)}
          wide
          footer={
            <>
              <button type="button" className="btn-secondary" onClick={() => setPreviewing(null)}>
                Close
              </button>
              <button type="button" className="btn-primary" onClick={() => chooseDesign(previewing)} disabled={!!creating}>
                {creating ? 'Creating…' : 'Use This Design'}
              </button>
            </>
          }
        >
          <div className="relative p-4 sm:p-8" style={{ background: getTheme(previewing.key).page }}>
            <SampleWatermark />
            <InvitationCard
              invitation={withSampleCountdown(sampleInvitation(previewing.key, getTheme(previewing.key).occasion || 'wedding'))}
              templateKey={previewing.key}
              guestName="Amal Perera"
              className="mx-auto max-w-xl shadow-float"
            />
          </div>
        </Modal>
      )}
    </div>
  )
}
