import type { Bi } from '@/game/core/types'

/**
 * Festival & cultural event calendar.
 *
 * Date rules:
 *  - `gregorian`: same Gregorian date every year (national days).
 *  - `tamil`: same Tamil solar date every year (e.g. Pongal = Thai 1, Margazhi = whole month).
 *  - `dated`: lunar festivals whose Gregorian date changes yearly. Only verified dates are listed;
 *    the festival simply does not occur in years without an entry. Add rows to extend.
 *
 * Sources for 2026/2027 rows: Tamil Nadu Government public-holiday notifications for 2026 and 2027
 * (Pongal, Vinayagar Chathurthi, Ayudha Pooja/Vijayadasami, Deepavali) and Drik Panchang (Karthigai
 * Deepam 2026). Madurai Chithirai Thiruvizha 2026 schedule per published temple calendar.
 */
export type FestivalRule =
  | { kind: 'gregorian'; month: number; day: number; durationDays?: number }
  | { kind: 'tamil'; monthIndex: number; day: number; durationDays?: number; wholeMonth?: boolean }
  | { kind: 'dated'; ranges: { start: string; end: string }[] }

export type DecorTag = 'kolam' | 'sugarcane' | 'lamps' | 'stringLights' | 'flags' | 'banners' | 'golu' | 'ganesha' | 'flowers' | 'chariot' | 'rangoliBig' | 'stage' | 'cricket'

export interface FestivalDef {
  id: string
  name: Bi
  greeting: Bi
  description: Bi
  rule: FestivalRule
  decor: DecorTag[]
  /** Where crowds gather */
  hotspots: string[]
  /** Multiplier on traffic density (crowds) */
  traffic: number
  /** Share of NPCs who go celebrate at hotspots during the active window */
  crowd: number
  /** Active hours [from, to) in the day */
  hours: [number, number]
  /** Road edges closed for processions (node id pairs) */
  closures?: [string, string][]
  palette: string[]
}

export const FESTIVALS: FestivalDef[] = [
  {
    id: 'pongal',
    name: { ta: 'பொங்கல்', en: 'Pongal' },
    greeting: { ta: 'பொங்கலோ பொங்கல்!', en: 'Happy Pongal!' },
    description: { ta: 'அறுவடைத் திருநாள் – கோலம், கரும்பு, பொங்கல் பானை', en: 'Harvest festival: kolams, sugarcane, pots boiling over with sweet pongal' },
    rule: { kind: 'tamil', monthIndex: 9, day: 1, durationDays: 3 },
    decor: ['kolam', 'sugarcane', 'banners', 'flowers'],
    hotspots: ['playground', 'market', 'temple'],
    traffic: 0.7,
    crowd: 0.45,
    hours: [6, 21],
    palette: ['#f2b705', '#e4572e', '#3a7d44'],
  },
  {
    id: 'margazhi',
    name: { ta: 'மார்கழி கோலங்கள்', en: 'Margazhi Kolams' },
    greeting: { ta: 'மார்கழித் திங்கள் மதிநிறைந்த நன்னாளால்!', en: 'A blessed Margazhi morning!' },
    description: { ta: 'அதிகாலைக் கோலப் போட்டி, பஜனை, இசை', en: 'Dawn kolam contests, bhajans and music season' },
    rule: { kind: 'tamil', monthIndex: 8, day: 1, wholeMonth: true },
    decor: ['kolam', 'flowers'],
    hotspots: ['temple', 'park'],
    traffic: 0.9,
    crowd: 0.25,
    hours: [5, 9],
    palette: ['#ffffff', '#e94f37', '#f6c90e'],
  },
  {
    id: 'chithirai',
    name: { ta: 'சித்திரைத் திருவிழா', en: 'Chithirai Thiruvizha' },
    greeting: { ta: 'திருவிழா வாழ்த்துகள்!', en: 'Festival greetings!' },
    description: { ta: 'தேரோட்டம், திருக்கல்யாணம், வைகை ஆற்றில் அழகர்', en: 'Temple chariot, celestial wedding and grand procession' },
    rule: { kind: 'dated', ranges: [{ start: '2026-04-19', end: '2026-05-05' }] },
    decor: ['chariot', 'flags', 'flowers', 'stringLights', 'banners'],
    hotspots: ['temple', 'market'],
    traffic: 0.55,
    crowd: 0.6,
    hours: [6, 23],
    closures: [['n_0_-20', 'n_0_0']],
    palette: ['#d7263d', '#f49d37', '#1b998b'],
  },
  {
    id: 'tamilNewYear',
    name: { ta: 'தமிழ்ப் புத்தாண்டு', en: 'Tamil New Year' },
    greeting: { ta: 'இனிய தமிழ்ப் புத்தாண்டு வாழ்த்துகள்!', en: 'Happy Tamil New Year!' },
    description: { ta: 'சித்திரை முதல் நாள் – மாம்பூ, வேப்பம்பூ பச்சடி', en: 'Chithirai 1: mango-neem pachadi, new beginnings' },
    rule: { kind: 'tamil', monthIndex: 0, day: 1 },
    decor: ['kolam', 'flowers', 'banners'],
    hotspots: ['temple'],
    traffic: 0.8,
    crowd: 0.35,
    hours: [6, 21],
    palette: ['#f6c90e', '#3a7d44', '#e4572e'],
  },
  {
    id: 'aadi',
    name: { ta: 'ஆடிப் பெருக்கு', en: 'Aadi Perukku' },
    greeting: { ta: 'ஆடிப் பெருக்கு வாழ்த்துகள்!', en: 'Happy Aadi Perukku!' },
    description: { ta: 'நீர்நிலைகளுக்கு நன்றி செலுத்தும் விழா', en: 'Thanksgiving to rivers, family picnics by the water' },
    rule: { kind: 'tamil', monthIndex: 3, day: 18 },
    decor: ['flowers', 'banners'],
    hotspots: ['park', 'temple'],
    traffic: 0.85,
    crowd: 0.4,
    hours: [7, 19],
    palette: ['#1b998b', '#f6c90e', '#e94f37'],
  },
  {
    id: 'vinayagar',
    name: { ta: 'விநாயகர் சதுர்த்தி', en: 'Vinayagar Chathurthi' },
    greeting: { ta: 'விநாயகர் சதுர்த்தி வாழ்த்துகள்!', en: 'Happy Vinayagar Chathurthi!' },
    description: { ta: 'பிள்ளையார் சிலைகள், கொழுக்கட்டை, ஊர்வலம்', en: 'Ganesha idols, kozhukattai sweets, street processions' },
    rule: { kind: 'dated', ranges: [{ start: '2026-09-14', end: '2026-09-14' }, { start: '2027-09-04', end: '2027-09-04' }] },
    decor: ['ganesha', 'flowers', 'banners', 'stringLights'],
    hotspots: ['temple', 'market'],
    traffic: 0.7,
    crowd: 0.45,
    hours: [6, 22],
    palette: ['#f49d37', '#d7263d', '#ffffff'],
  },
  {
    id: 'navaratri',
    name: { ta: 'நவராத்திரி', en: 'Navaratri' },
    greeting: { ta: 'நவராத்திரி வாழ்த்துகள்!', en: 'Happy Navaratri!' },
    description: { ta: 'கொலு பொம்மைகள், சுண்டல், ஆயுத பூஜை', en: 'Golu doll steps, sundal, Ayudha Pooja for tools and vehicles' },
    rule: { kind: 'dated', ranges: [{ start: '2026-10-11', end: '2026-10-20' }, { start: '2027-09-30', end: '2027-10-09' }] },
    decor: ['golu', 'stringLights', 'flowers'],
    hotspots: ['temple', 'boutique'],
    traffic: 0.85,
    crowd: 0.3,
    hours: [17, 22],
    palette: ['#9b5de5', '#f15bb5', '#fee440'],
  },
  {
    id: 'deepavali',
    name: { ta: 'தீபாவளி', en: 'Deepavali' },
    greeting: { ta: 'இனிய தீபாவளி வாழ்த்துகள்!', en: 'Happy Deepavali!' },
    description: { ta: 'விளக்குகள், புத்தாடை, இனிப்பு, பட்டாசு', en: 'Lamps, new clothes, sweets and family gatherings' },
    rule: { kind: 'dated', ranges: [{ start: '2026-11-07', end: '2026-11-08' }, { start: '2027-10-27', end: '2027-10-28' }] },
    decor: ['lamps', 'stringLights', 'kolam', 'banners'],
    hotspots: ['shopping', 'market', 'boutique'],
    traffic: 0.6,
    crowd: 0.55,
    hours: [5, 23],
    palette: ['#ff9f1c', '#ffbf69', '#cb3a2c'],
  },
  {
    id: 'karthigai',
    name: { ta: 'கார்த்திகை தீபம்', en: 'Karthigai Deepam' },
    greeting: { ta: 'கார்த்திகை தீப வாழ்த்துகள்!', en: 'Happy Karthigai Deepam!' },
    description: { ta: 'வீடுதோறும் அகல் விளக்குகள்', en: 'Rows of clay lamps on every doorstep' },
    rule: { kind: 'dated', ranges: [{ start: '2026-11-24', end: '2026-11-24' }] },
    decor: ['lamps', 'kolam'],
    hotspots: ['temple'],
    traffic: 0.85,
    crowd: 0.35,
    hours: [17, 23],
    palette: ['#ff9f1c', '#ffd166', '#7a2e1f'],
  },
  {
    id: 'independence',
    name: { ta: 'சுதந்திர தினம்', en: 'Independence Day' },
    greeting: { ta: 'சுதந்திர தின வாழ்த்துகள்!', en: 'Happy Independence Day!' },
    description: { ta: 'கொடியேற்றம், பள்ளி நிகழ்ச்சிகள்', en: 'Flag hoisting and school programmes' },
    rule: { kind: 'gregorian', month: 8, day: 15 },
    decor: ['flags', 'stage'],
    hotspots: ['school', 'police'],
    traffic: 0.8,
    crowd: 0.35,
    hours: [7, 13],
    palette: ['#ff9933', '#ffffff', '#138808'],
  },
  {
    id: 'republic',
    name: { ta: 'குடியரசு தினம்', en: 'Republic Day' },
    greeting: { ta: 'குடியரசு தின வாழ்த்துகள்!', en: 'Happy Republic Day!' },
    description: { ta: 'அணிவகுப்பு, கொடியேற்றம்', en: 'Parade and flag hoisting' },
    rule: { kind: 'gregorian', month: 1, day: 26 },
    decor: ['flags', 'stage'],
    hotspots: ['school', 'police'],
    traffic: 0.8,
    crowd: 0.35,
    hours: [7, 13],
    palette: ['#ff9933', '#ffffff', '#138808'],
  },
]

/** Recurring local events generated by the EventEngine (deterministic per session seed). */
export interface CityEventDef {
  id: string
  name: Bi
  location: string
  hours: [number, number]
  decor: DecorTag[]
  crowd: number
  /** Rule for which days it occurs. */
  when: 'sundays' | 'random' | 'saturdays'
  probability?: number
}

export const CITY_EVENTS: CityEventDef[] = [
  { id: 'cricket', name: { ta: 'தெருக் கிரிக்கெட் போட்டி', en: 'Street Cricket Tournament' }, location: 'playground', hours: [7, 18], decor: ['cricket', 'banners'], crowd: 0.2, when: 'sundays' },
  { id: 'wedding', name: { ta: 'கல்யாணம்', en: 'Wedding at the Mandapam' }, location: 'mandapam', hours: [6, 13], decor: ['flowers', 'banners', 'stringLights'], crowd: 0.15, when: 'random', probability: 0.22 },
  { id: 'schoolDay', name: { ta: 'பள்ளி ஆண்டு விழா', en: 'School Annual Day' }, location: 'school', hours: [16, 21], decor: ['stage', 'banners', 'stringLights'], crowd: 0.15, when: 'random', probability: 0.1 },
  { id: 'collegeFest', name: { ta: 'கல்லூரி கலைவிழா', en: 'College Culturals' }, location: 'college', hours: [10, 21], decor: ['stage', 'banners', 'stringLights'], crowd: 0.15, when: 'saturdays', probability: 0.6 },
  { id: 'roadworks', name: { ta: 'சாலைப் பணி', en: 'Road Works' }, location: 'construction', hours: [8, 18], decor: [], crowd: 0, when: 'random', probability: 0.3 },
]
