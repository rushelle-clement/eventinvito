// Editor: an optional programme of ceremonies (e.g. Mehendi, Sangeet, Wedding, Reception).
// The couple names each one themselves — no tradition is assumed.

import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react'

const MAX = 8
// Quick-add suggestions. Church and Poruwa ceremonies come first for every wedding design (with
// Refreshments, which many churches serve after the service, beside the church ceremony);
// the Royal Indian Wedding design also suggests Mehendi, Haldi and Sangeet.
const COMMON = ['Church ceremony', 'Refreshments', 'Poruwa ceremony', 'Nikah ceremony', 'Walima', 'Wedding ceremony', 'Reception', 'Homecoming', 'Engagement']
const INDIAN = ['Mehendi', 'Haldi', 'Sangeet']
// Corporate events: the parts of the evening or the day
const CORPORATE = ['Registration', 'Welcome address', 'Keynote', 'Awards ceremony', 'Dinner', 'Networking', 'Cocktails']
// Christmas parties: the parts of the evening
const CHRISTMAS = ['Welcome drinks', 'Carols', 'Christmas dinner', 'Secret Santa', 'Games', 'Dancing']
const suggestionsFor = (templateKey, corporate, christmas) =>
  christmas ? CHRISTMAS : corporate ? CORPORATE : templateKey === 'royal-red' ? [COMMON[0], COMMON[1], COMMON[2], ...INDIAN, ...COMMON.slice(3)] : COMMON
const EMPTY = { name: '', date: '', time: '', venue: '', mapUrl: '', note: '' }
// A link the server would refuse (it must start with http:// or https://)
const badLink = (v) => Boolean(v) && !/^https?:\/\/\S+$/i.test(v) && !/^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(v)

const inputClass = 'w-full rounded-lg border border-bone bg-white px-3 py-2 text-body-md outline-none focus:border-gold'

export default function CeremoniesEditor({ value = [], onChange, error, templateKey, corporate = false, christmas = false }) {
  const set = (i, key, v) => onChange(value.map((c, j) => (j === i ? { ...c, [key]: v } : c)))
  const remove = (i) => onChange(value.filter((_, j) => j !== i))
  const move = (i, d) => {
    const next = [...value]
    const j = i + d
    if (j < 0 || j >= next.length) return
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }
  const add = (name = '') => onChange([...value, { ...EMPTY, name }])
  const unused = suggestionsFor(templateKey, corporate, christmas).filter((s) => !value.some((c) => c.name.trim().toLowerCase() === s.toLowerCase()))

  return (
    <div>
      <p className="text-label-md text-espresso uppercase">{corporate || christmas ? 'Programme (optional)' : 'Ceremonies (optional)'}</p>
      <p className="mt-1 text-body-sm text-on-surface-variant">
        {christmas
          ? 'Add the parts of your party, such as welcome drinks, carols, dinner and Secret Santa. Leave it empty for a single party: the invitation then shows just the date, time and venue.'
          : corporate
          ? 'Add the main parts of your event, such as registration, the keynote, the awards and dinner. Leave it empty for a single event: the invitation then shows just the date, time and venue.'
          : 'Only add these if your celebration has separate events, such as a church ceremony or Poruwa ceremony followed by a reception. For a single event, leave this empty: the invitation simply shows the main date, time and venue, with no celebrations section.'}
      </p>

      {value.length > 0 && (
        <ol className="mt-3 space-y-3">
          {value.map((c, i) => (
            <li key={i} className="rounded-lg border border-bone bg-surface-container-low p-3">
              <div className="flex items-center gap-2">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gold text-label-sm text-espresso" aria-hidden="true">
                  {i + 1}
                </span>
                <label className="sr-only" htmlFor={`cer-name-${i}`}>
                  Ceremony {i + 1} name
                </label>
                <input id={`cer-name-${i}`} value={c.name} maxLength={60} onChange={(e) => set(i, 'name', e.target.value)} placeholder="Name, e.g. Sangeet" className={inputClass} />
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0} className="grid h-8 w-8 shrink-0 place-items-center rounded-full hover:bg-surface-container disabled:opacity-30" aria-label={`Move ceremony ${i + 1} up`}>
                  <ArrowUp size={15} />
                </button>
                <button type="button" onClick={() => move(i, 1)} disabled={i === value.length - 1} className="grid h-8 w-8 shrink-0 place-items-center rounded-full hover:bg-surface-container disabled:opacity-30" aria-label={`Move ceremony ${i + 1} down`}>
                  <ArrowDown size={15} />
                </button>
                <button type="button" onClick={() => remove(i)} className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-error hover:bg-error-container" aria-label={`Remove ceremony ${i + 1}`}>
                  <Trash2 size={15} />
                </button>
              </div>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                <label className="block text-body-sm text-on-surface-variant">
                  Date
                  <input type="date" value={c.date} onChange={(e) => set(i, 'date', e.target.value)} className={`mt-0.5 ${inputClass}`} />
                </label>
                <label className="block text-body-sm text-on-surface-variant">
                  Time
                  <input type="time" value={c.time} onChange={(e) => set(i, 'time', e.target.value)} className={`mt-0.5 ${inputClass}`} />
                </label>
                <label className="block text-body-sm text-on-surface-variant">
                  Location (optional)
                  <input value={c.venue} maxLength={120} onChange={(e) => set(i, 'venue', e.target.value)} placeholder="e.g. St. Mary’s Church, Negombo" className={`mt-0.5 ${inputClass}`} />
                </label>
                <label className="block text-body-sm text-on-surface-variant">
                  Location link (optional)
                  <input
                    type="url"
                    inputMode="url"
                    value={c.mapUrl || ''}
                    maxLength={500}
                    onChange={(e) => set(i, 'mapUrl', e.target.value.trim())}
                    onBlur={(e) => {
                      const v = e.target.value.trim()
                      // "maps.app.goo.gl/…" pasted without https:// still works
                      if (v && !/^https?:\/\//i.test(v) && /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(v)) set(i, 'mapUrl', `https://${v}`)
                    }}
                    placeholder="Paste a Google Maps link"
                    aria-invalid={badLink(c.mapUrl) || undefined}
                    className={`mt-0.5 ${inputClass} ${badLink(c.mapUrl) ? 'border-error' : ''}`}
                  />
                  {badLink(c.mapUrl) && <span className="mt-1 block text-error">Paste a full link starting with https://, or leave it empty.</span>}
                </label>
                <label className="block text-body-sm text-on-surface-variant sm:col-span-2">
                  Note (optional)
                  <input value={c.note} maxLength={200} onChange={(e) => set(i, 'note', e.target.value)} placeholder="e.g. Traditional attire" className={`mt-0.5 ${inputClass}`} />
                </label>
              </div>
            </li>
          ))}
        </ol>
      )}

      {error && (
        <p className="mt-2 text-body-sm text-error" role="alert">
          {error}
        </p>
      )}

      {value.length < MAX && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => add()} className="btn-secondary px-4 py-2 text-body-sm">
            <Plus size={15} aria-hidden="true" /> Add ceremony
          </button>
          {unused.slice(0, 6).map((s) => (
            <button key={s} type="button" onClick={() => add(s)} className="rounded-full border border-dashed border-outline-variant px-3 py-1 text-body-sm text-on-surface-variant hover:border-gold hover:text-espresso">
              + {s}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
