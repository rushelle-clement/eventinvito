// Colour families for the gallery's colour filter. A design belongs to a family when one of its
// palette colours falls in that family, or when one of its style tags names it ("Blush", "Navy").

export const COLOURS = [
  { value: 'red', label: 'Red', swatch: '#a3192c' },
  { value: 'pink', label: 'Pink & Blush', swatch: '#e8a5b4' },
  { value: 'peach', label: 'Peach & Orange', swatch: '#eea06a' },
  { value: 'gold', label: 'Gold', swatch: '#c5a059' },
  { value: 'ivory', label: 'Ivory & White', swatch: '#f7f0e2' },
  { value: 'green', label: 'Green', swatch: '#5f8a5a' },
  { value: 'blue', label: 'Blue', swatch: '#4a6fa5' },
  { value: 'purple', label: 'Purple', swatch: '#8a6aa8' },
  { value: 'brown', label: 'Brown', swatch: '#7a4a2a' },
  { value: 'black', label: 'Black', swatch: '#1f1d1b' },
]

// Style tags that name a colour family
const TAGS = {
  red: ['red', 'red & green', 'burgundy', 'crimson', 'maroon'],
  pink: ['pink', 'blush', 'rose gold'],
  peach: ['peach', 'orange', 'coral'],
  gold: ['gold', 'gold foil', 'black & gold', 'green & gold', 'navy & gold', 'champagne', 'rose gold'],
  ivory: ['ivory', 'white', 'black & white', 'pearls', 'cream'],
  green: ['green', 'sage', 'emerald', 'green & gold', 'red & green', 'botanical'],
  blue: ['blue', 'navy', 'navy & gold', 'icy blue'],
  purple: ['purple', 'lavender', 'lilac'],
  brown: ['brown', 'rustic'],
  black: ['black', 'black & gold', 'black & white', 'dark'],
}

function hsl(hex) {
  const n = parseInt(hex.replace('#', '').slice(0, 6), 16)
  const r = ((n >> 16) & 255) / 255
  const g = ((n >> 8) & 255) / 255
  const b = (n & 255) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const d = max - min
  const s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1))
  let h = 0
  if (d) {
    if (max === r) h = ((g - b) / d) % 6
    else if (max === g) h = (b - r) / d + 2
    else h = (r - g) / d + 4
    h = (h * 60 + 360) % 360
  }
  return { h, s, l }
}

// The family one palette colour belongs to (or none, for in-between greys)
export function familyOf(hex) {
  if (!/^#[0-9a-f]{6}/i.test(hex || '')) return null
  const { h, s, l } = hsl(hex)
  if (l >= 0.9) return 'ivory'
  if (l <= 0.13 || (s < 0.15 && l < 0.3)) return 'black'
  if (s < 0.1) return l > 0.75 ? 'ivory' : null
  // reds and pinks: strong deep shades are red, soft dusty or light ones pink
  if (h >= 335 || h < 12) {
    if (l < 0.3 && s < 0.45) return 'brown'
    return s >= 0.45 && l < 0.56 ? 'red' : 'pink'
  }
  if (h < 30) {
    if (l < 0.38) return h < 20 && s > 0.55 ? 'red' : 'brown'
    return l > 0.7 ? 'pink' : 'peach'
  }
  if (h < 52) {
    if (l < 0.3) return 'brown'
    if (l > 0.82) return 'ivory'
    return 'gold'
  }
  if (h < 175) return 'green'
  if (h < 255) return 'blue'
  if (h < 295) return 'purple'
  return l > 0.6 ? 'pink' : 'purple'
}

// Every colour family a design belongs to
export function coloursOf(template) {
  const out = new Set()
  let light = 0
  for (const c of template.palette || []) {
    const f = familyOf(c)
    // nearly every design has a light page, so a design counts as ivory and white only when
    // most of its palette is (or a tag says so)
    if (f === 'ivory') light += 1
    else if (f) out.add(f)
  }
  if (light >= 2) out.add('ivory')
  const tags = (template.styleTags || []).map((t) => t.toLowerCase())
  for (const [family, words] of Object.entries(TAGS)) {
    if (tags.some((t) => words.includes(t))) out.add(family)
  }
  return out
}
