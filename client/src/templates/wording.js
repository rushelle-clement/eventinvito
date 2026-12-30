// Optional wording lines every design can show (set in the editor's Wording section):
//  • partnerOneParents / partnerTwoParents – a line above each name, e.g.
//    "… මහතා සහ … මැතිනියගේ ආදරණීය දියණිය" or "திரு. … – திருமதி … தம்பதியரின் அன்பு மகள்"
//  • inviteLine – a closing line addressed to the guest; "{name}" becomes the guest's name

// The closing line with the guest's name filled in ('' when there is none)
export function inviteLineText(invitation, guestName) {
  const line = effectiveLine(invitation)
  if (!line) return ''
  return line.replaceAll('{name}', guestName || '').replace(/[ \t]{2,}/g, ' ').trim()
}

// When the closing line already names the guest, the "Dear …" greeting is left out
export function guestNamedInLine(invitation) {
  return effectiveLine(invitation).includes('{name}')
}

// The couple's closing line; Sinhala and Tamil invitations without one get the traditional line,
// so the guest's name sits in the wording instead of a separate "ආදරණීය …" / "அன்புள்ள …" greeting
function effectiveLine(invitation) {
  const own = (invitation?.inviteLine || '').trim()
  if (own) return own
  if (invitation?.language === 'si') return SINHALA_WORDING.inviteLine
  if (invitation?.language === 'ta') return TAMIL_WORDING.inviteLine
  return ''
}

// In Sinhala and Tamil the parents' line comes before the name ("…ගේ ආදරණීය දියණිය අමායා",
// "… தம்பதியரின் அன்பு மகள் பிரியங்கா"); in English it goes under the name
export const parentsBeforeName = (lang) => lang === 'si' || lang === 'ta'

// Traditional Sinhala wording the editor can fill in. Words in [brackets] are for the couple to replace.
export const SINHALA_WORDING = {
  blessing: 'ශ්‍රී සුබ මංගලම්',
  partnerOneParents: '[පියාගේ නම] මහතා සහ [මවගේ නම] මැතිනියගේ ආදරණීය දියණිය',
  partnerTwoParents: '[පියාගේ නම] මහතා සහ [මවගේ නම] මැතිනියගේ ආදරණීය පුත්',
  message: 'සමඟ අතිනත ගැනීමේ ප්‍රීතිය නිමිත්තෙන්',
  inviteLine: '{name} ඔබට කෙරෙන සුහද ඇරයුමයි මේ.',
}

// Traditional Tamil wording the editor can fill in. Words in [brackets] are for the couple to replace.
// The middle line follows the names: "[names] ஆகியோரின் திருமண வைபவம் இனிதே நடைபெறவுள்ளது".
// NOTE: like the other Tamil lines, to be checked by a fluent speaker.
export const TAMIL_WORDING = {
  blessing: 'திருமண அழைப்பிதழ்',
  partnerOneParents: 'திரு. [தந்தையின் பெயர்] – திருமதி [தாயின் பெயர்] தம்பதியரின் அன்பு மகள்',
  partnerTwoParents: 'திரு. [தந்தையின் பெயர்] – திருமதி [தாயின் பெயர்] தம்பதியரின் அன்பு மகன்',
  message: 'ஆகியோரின் திருமண வைபவம் இனிதே நடைபெறவுள்ளது',
  inviteLine: '{name} அவர்களை அன்புடன் அழைக்கிறோம்.',
}

// Nikah (Muslim wedding) wording, in English with the Bismillah in Arabic. Words in [brackets] are
// for the couple to replace. The closing line is a dua for the couple.
export const NIKAH_WORDING = {
  blessing: 'بِسْمِ ٱللَّٰهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ\nIn the name of Allah, the Most Gracious, the Most Merciful',
  partnerOneParents: 'Daughter of Mr. & Mrs. [parents’ names]',
  partnerTwoParents: 'Son of Mr. & Mrs. [parents’ names]',
  message: 'request the pleasure of your company on the blessed occasion of their Nikah, Insha’Allah',
  inviteLine: 'May Allah bless this union and fill their home with love, mercy and barakah.',
}

// Church wedding wording (Christian designs), in English. Words in [brackets] are for the couple to replace.
export const CHRISTIAN_WORDING = {
  blessing: '“Two are better than one… a cord of three strands is not quickly broken.”\nEcclesiastes 4:9–12',
  partnerOneParents: 'Daughter of Mr. & Mrs. [parents’ names]',
  partnerTwoParents: 'Son of Mr. & Mrs. [parents’ names]',
  message: 'request the honour of your presence as they are united in Holy Matrimony',
  inviteLine: 'Your presence and prayers will make our day complete.',
}

// Classic English wording for every other design. Its opening line is a tagline (in place of a verse
// or ශ්‍රී සුබ මංගලම්), and it changes with the occasion.
export const ENGLISH_WORDING = {
  blessing: 'Two hearts, one love, a lifetime together',
  partnerOneParents: 'Daughter of Mr. & Mrs. [parents’ names]',
  partnerTwoParents: 'Son of Mr. & Mrs. [parents’ names]',
  message: 'request the pleasure of your company at the celebration of their marriage',
  inviteLine: 'We would be delighted to have you with us.',
}
const ENGLISH_MESSAGE = {
  engagement: 'request the pleasure of your company at the celebration of their engagement',
  homecoming: 'request the pleasure of your company at their homecoming celebration',
}
const ENGLISH_TAGLINE = {
  engagement: 'A promise of forever begins here',
  homecoming: 'Home is wherever we are together',
}
const CHRISTIAN_MESSAGE = {
  engagement: 'request the pleasure of your company as they celebrate their engagement',
  homecoming: 'request the pleasure of your company at their homecoming celebration',
}

// Which designs get which wording (the design's own style). Other designs get the English wording.
const MUSLIM_DESIGNS = new Set(['emerald-arch', 'barakah', 'safa', 'garden-nikah', 'noor'])
const CHRISTIAN_DESIGNS = new Set(['grace-chapel', 'chapel-sketch'])

// The wording the editor offers for an English invitation: { kind, wording }.
// Nikah wording only on the Muslim designs (and only for a wedding: a Nikah), church wording on the
// church designs, classic English on the rest.
export function englishWordingFor(templateKey, eventType) {
  if (MUSLIM_DESIGNS.has(templateKey) && eventType === 'wedding') return { kind: 'nikah', wording: NIKAH_WORDING }
  if (CHRISTIAN_DESIGNS.has(templateKey)) {
    return { kind: 'christian', wording: CHRISTIAN_MESSAGE[eventType] ? { ...CHRISTIAN_WORDING, message: CHRISTIAN_MESSAGE[eventType] } : CHRISTIAN_WORDING }
  }
  return {
    kind: 'english',
    wording: ENGLISH_MESSAGE[eventType] ? { ...ENGLISH_WORDING, blessing: ENGLISH_TAGLINE[eventType], message: ENGLISH_MESSAGE[eventType] } : ENGLISH_WORDING,
  }
}

// The middle line changes with the occasion
const SINHALA_MESSAGE = {
  engagement: 'සමඟ විවාහ ගිවිස ගැනීමේ ප්‍රීතිය නිමිත්තෙන්',
  homecoming: 'සමඟ පැවැත්වෙන ගෙදර ඒමේ උත්සවය නිමිත්තෙන්',
}
export function sinhalaWording(eventType) {
  return SINHALA_MESSAGE[eventType] ? { ...SINHALA_WORDING, message: SINHALA_MESSAGE[eventType] } : SINHALA_WORDING
}
const TAMIL_MESSAGE = {
  engagement: 'ஆகியோரின் நிச்சயதார்த்த விழா இனிதே நடைபெறவுள்ளது',
  homecoming: 'ஆகியோரின் மறுவீட்டு விழா இனிதே நடைபெறவுள்ளது',
}
const TAMIL_BLESSING = { engagement: 'நிச்சயதார்த்த அழைப்பிதழ்', homecoming: 'மறுவீட்டு விழா அழைப்பிதழ்' }
export function tamilWording(eventType) {
  return TAMIL_MESSAGE[eventType] ? { ...TAMIL_WORDING, blessing: TAMIL_BLESSING[eventType], message: TAMIL_MESSAGE[eventType] } : TAMIL_WORDING
}

// With the parents' lines filled in, the standard "together with their families" line is left out
export function hasParentsLines(invitation) {
  return Boolean(invitation?.partnerOneParents?.trim() || invitation?.partnerTwoParents?.trim())
}

// Arabic letters (also Persian/Urdu): such a line is set right to left, in an Arabic typeface
const ARABIC = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/
export const isArabic = (s) => ARABIC.test(s || '')
