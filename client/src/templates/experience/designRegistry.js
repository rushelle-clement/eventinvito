// Which component draws each design (by template key). The animated designs are separate downloads,
// loaded only when shown; the free cards are always at hand (the classic card uses them too).

import { lazy } from 'react'
import StaticCard from './StaticCard'
import BirthdayCard from './BirthdayCard'
import CorporateCard from './CorporateCard'
import ChristmasCard from './ChristmasCard'

// Each design's code and styles are a separate download, loaded only when that design is shown
// (a guest's page loads one design, not all of them). PRELOAD: how to start each download early.
const PRELOAD = new Map()
function design(load, pick = (m) => m) {
  const Component = lazy(() => load().then(pick))
  PRELOAD.set(Component, load)
  return Component
}
const PureElegance = design(() => import('./PureElegance'))
const ModernRomance = design(() => import('./ModernRomance'))
const RoyalIndian = design(() => import('./RoyalIndian'))
const CrimsonLove = design(() => import('./CrimsonLove'))
const NoirRouge = design(() => import('./NoirRouge'))
const RanPahana = design(() => import('./RanPahana'))
const GoldenVow = design(() => import('./GoldenVow'))
const WhiteLily = design(() => import('./WhiteLily'))
const RatnaMahal = design(() => import('./RatnaMahal'))
const GraceChapel = design(() => import('./GraceChapel'))
const ChristmasParty = design(() => import('./ChristmasParty'))
const WhiteRose = design(() => import('./WhiteRose'))
const PinkFloral = design(() => import('./PinkFloral'))
const BlueBotanical = design(() => import('./BlueBotanical'))
const PurpleGarden = design(() => import('./PurpleGarden'))
const KandyanHeritage = design(() => import('./KandyanHeritage'))
const NelumLotus = design(() => import('./NelumLotus'))
const SwarnaNelum = design(() => import('./SwarnaNelum'))
const WhiteVeil = design(() => import('./WhiteVeil'))
const EnchantedStorybook = design(() => import('./EnchantedStorybook'))
const TropicalVows = design(() => import('./TropicalVows'))
const BlossomWreath = design(() => import('./BlossomWreath'))
const EmeraldArch = design(() => import('./EmeraldArch'))
const Barakah = design(() => import('./Barakah'))
const Safa = design(() => import('./Safa'))
const loadSketchWedding = () => import('./SketchWedding')
const PoruwaSketch = design(loadSketchWedding, (m) => ({ default: m.PoruwaSketch }))
const ChapelSketch = design(loadSketchWedding, (m) => ({ default: m.ChapelSketch }))
const GardenNikah = design(loadSketchWedding, (m) => ({ default: m.GardenNikah }))
const RingCeremony = design(loadSketchWedding, (m) => ({ default: m.RingCeremony }))
const ManavaraiSketch = design(loadSketchWedding, (m) => ({ default: m.ManavaraiSketch }))
const Arasi = design(() => import('./Arasi'))
const WatercolourGarden = design(() => import('./WatercolourGarden'))
const BotanicalJournal = design(() => import('./BotanicalJournal'))
const MidnightGarden = design(() => import('./MidnightGarden'))
const Orangery = design(() => import('./Orangery'))
const ReflectionPool = design(() => import('./ReflectionPool'))
const Ambekke = design(() => import('./Ambekke'))
const Kanjeevaram = design(() => import('./Kanjeevaram'))
const OldCeylon = design(() => import('./OldCeylon'))
const GateFold = design(() => import('./GateFold'))
const MirrorPampas = design(() => import('./MirrorPampas'))
const BlushArch = design(() => import('./BlushArch'))
const RosePath = design(() => import('./RosePath'))
const LittlePrincess = design(() => import('./LittlePrincess'))
const TempleLake = design(() => import('./TempleLake'))
const TempleLakeCard = design(() => import('./TempleLakeCard'))
const Mayil = design(() => import('./Mayil'))
const NoirPeony = design(() => import('./NoirPeony'))
const Gopuram = design(() => import('./Gopuram'))
const Thoranam = design(() => import('./Thoranam'))
const loadFirstBirthday = () => import('./FirstBirthday')
const FirstBirthdayPink = design(loadFirstBirthday, (m) => ({ default: m.FirstBirthdayPink }))
const FirstBirthdayBlue = design(loadFirstBirthday, (m) => ({ default: m.FirstBirthdayBlue }))
const BirthdayParty = design(() => import('./BirthdayParty'))
const loadCorporateEvent = () => import('./CorporateEvent')
const BlackTieGala = design(loadCorporateEvent, (m) => ({ default: m.BlackTieGala }))
const CorporateAnniversary = design(loadCorporateEvent, (m) => ({ default: m.CorporateAnniversary }))
const NetworkingCocktail = design(loadCorporateEvent, (m) => ({ default: m.NetworkingCocktail }))
const ProductLaunch = design(loadCorporateEvent, (m) => ({ default: m.ProductLaunch }))
const TechInnovation = design(loadCorporateEvent, (m) => ({ default: m.TechInnovation }))

export const EXPERIENCES = {
  'pure-elegance': PureElegance,
  'modern-romance': ModernRomance,
  'royal-red': RoyalIndian, // Royal Indian Wedding (key kept for existing invitations)
  'crimson-love': CrimsonLove,
  'noir-rouge': NoirRouge,
  'ran-pahana': RanPahana,
  'golden-vow': GoldenVow,
  'white-lily': WhiteLily,
  'grace-chapel': GraceChapel,
  'ratna-mahal': RatnaMahal,
  'white-rose': WhiteRose,
  'pink-floral': PinkFloral,
  'blue-botanical': BlueBotanical,
  'purple-garden': PurpleGarden,
  'kandyan-heritage': KandyanHeritage,
  'nelum-lotus': NelumLotus,
  'swarna-nelum': SwarnaNelum,
  'white-veil': WhiteVeil,
  'enchanted-storybook': EnchantedStorybook,
  'tropical-vows': TropicalVows,
  'blossom-wreath': BlossomWreath,
  'emerald-arch': EmeraldArch,
  barakah: Barakah,
  safa: Safa,
  'poruwa-sketch': PoruwaSketch,
  'chapel-sketch': ChapelSketch,
  'garden-nikah': GardenNikah,
  'ring-ceremony': RingCeremony,
  'manavarai-sketch': ManavaraiSketch,
  'arasi': Arasi,
  // Noir Peony (NoirPeony.jsx): the same black-and-gold peony card for a wedding and a birthday
  'noir-peony': NoirPeony,
  'noir-peony-birthday': NoirPeony,
  'watercolour-garden': WatercolourGarden,
  'botanical-journal': BotanicalJournal,
  'midnight-garden': MidnightGarden,
  orangery: Orangery,
  'reflection-pool': ReflectionPool,
  ambekke: Ambekke,
  kanjeevaram: Kanjeevaram,
  'old-ceylon': OldCeylon,
  'gate-fold': GateFold,
  'mirror-pampas': MirrorPampas,
  'blush-arch': BlushArch,
  'rose-path': RosePath,
  // Free designs: one static card each (no animation, music, photos or RSVP)
  'ivory-classic': StaticCard,
  'modern-monochrome': StaticCard,
  'pastel-blossom': StaticCard,
  'sinhala-swarna': StaticCard,
  'simple-lotus': StaticCard,
  noor: StaticCard,
  // Birthdays (Premium, animated)
  'balloon-bash': BirthdayParty,
  'ocean-adventure': BirthdayParty,
  'fairy-garden': BirthdayParty,
  'little-princess': LittlePrincess,
  'temple-lake': TempleLake,
  'temple-lake-card': TempleLakeCard,
  'mayil': Mayil,
  'gopuram': Gopuram,
  'thoranam': Thoranam,
  'midnight-gala': BirthdayParty,
  'rose-wish': BirthdayParty,
  'midnight-glam': BirthdayParty,
  'disco-fever': BirthdayParty,
  'tropical-paradise': BirthdayParty,
  'flower-wall': BirthdayParty,
  // First birthday, hand-painted (FirstBirthday.jsx): the same design in pink and in blue
  'first-birthday-pink': FirstBirthdayPink,
  'first-birthday-blue': FirstBirthdayBlue,
  // Free birthday cards
  'confetti-pop': BirthdayCard,
  'little-star': BirthdayCard,
  'blush-bloom': BirthdayCard,
  'black-gold': BirthdayCard,
  'rose-bubbles': BirthdayCard,
  // Corporate events (Premium, animated)
  'black-tie-gala': BlackTieGala,
  'tech-innovation': TechInnovation,
  'corporate-anniversary': CorporateAnniversary,
  'product-launch': ProductLaunch,
  'networking-cocktail': NetworkingCocktail,
  // Free corporate cards (a light animation on the card)
  'corporate-elegance': CorporateCard,
  'modern-business': CorporateCard,
  'blue-gradient': CorporateCard,
  'minimal-editorial': CorporateCard,
  'emerald-prestige': CorporateCard,
  // Christmas parties: animated (Premium)
  'christmas-elegance': ChristmasParty,
  'pink-christmas': ChristmasParty,
  'winter-wonderland': ChristmasParty,
  'cosy-christmas': ChristmasParty,
  'christmas-after-dark': ChristmasParty,
  // Free Christmas party cards
  'classic-noel': ChristmasCard,
  'candy-cane': ChristmasCard,
  'nordic-pine': ChristmasCard,
  'golden-star': ChristmasCard,
  'silent-night': ChristmasCard,
}

// Start downloading a design before it's shown (the guest page does this as soon as it knows which
// design the invitation uses, while its opening envelope is still on screen)
export function preloadDesign(templateKey) {
  const load = PRELOAD.get(EXPERIENCES[templateKey])
  if (load) load().catch(() => {}) // if it fails here, showing the design tries again
}

export { StaticCard, BirthdayCard }
