import type { Bi, CharacterId } from '@/game/core/types'

export type HairStyle = 'short' | 'spiky' | 'braid' | 'bun' | 'bald' | 'ponytail' | 'wavy' | 'curly' | 'side'
export type TopType = 'tshirt' | 'shirt' | 'kurti' | 'saree' | 'uniform' | 'labcoat' | 'jacket' | 'polo'
export type BottomType = 'jeans' | 'trousers' | 'veshti' | 'saree' | 'leggings' | 'lungi'
export type Accessory =
  | 'glasses'
  | 'helmet'
  | 'deliverybag'
  | 'stethoscope'
  | 'policecap'
  | 'towel'
  | 'bindi'
  | 'jasmine'
  | 'backpack'
  | 'watch'
  | 'dupatta'
  | 'earrings'
  | 'apron'
  | 'lanyard'
  | 'tilak'
  | 'bangles'
  | 'cap'
  | 'shawl'

export interface Appearance {
  skin: string
  height: number
  /** 0.85 slim … 1.3 heavy */
  build: number
  belly: number
  headScale: number
  hair: HairStyle
  hairColor: string
  facialHair: 'none' | 'mustache' | 'stubble' | 'beard' | 'whiteMustache'
  top: { type: TopType; color: string; accent: string }
  bottom: { type: BottomType; color: string; accent?: string }
  shoes: string
  accessories: Accessory[]
  eyeShape: 'round' | 'almond' | 'narrow'
  /** Walk style multipliers */
  gait: { speed: number; bounce: number; armSwing: number; stoop: number }
}

export interface ScheduleEntry {
  /** Start hour (0–24, decimals ok) */
  at: number
  location: string
  activity: string
  /** Animation while at location */
  anim: 'idle' | 'work' | 'sit' | 'talk' | 'drink' | 'eat' | 'think'
  label: Bi
}

export interface CharacterDef {
  id: CharacterId
  name: Bi
  age: number
  gender: Bi
  profession: Bi
  personality: string[]
  traits: { humor: number; sociability: number; discipline: number; curiosity: number; tradition: number; courage: number }
  interests: Bi[]
  bio: Bi
  home: string
  work: string
  favourites: string[]
  money: number
  wagePerHour: number
  color: string
  appearance: Appearance
  schedule: ScheduleEntry[]
  weekendSchedule?: ScheduleEntry[]
  goals: Bi[]
  /** How others address them, and filler words they use */
  voice: { honorificForYounger: string; honorificForOlder: string; filler: string; fillerTa: string; catchphrase: Tri3 }
  /** Prefers vehicle when travelling autonomously */
  vehicle?: 'auto' | 'scooter'
}
export interface Tri3 {
  ta: string
  tg: string
  en: string
}

const s = (at: number, location: string, activity: string, anim: ScheduleEntry['anim'], ta: string, en: string): ScheduleEntry => ({ at, location, activity, anim, label: { ta, en } })

export const CHARACTERS: CharacterDef[] = [
  {
    id: 'arun',
    name: { ta: 'அருண்', en: 'Arun' },
    age: 21,
    gender: { ta: 'ஆண்', en: 'Male' },
    profession: { ta: 'கல்லூரி மாணவர்', en: 'College student' },
    personality: ['Curious', 'Energetic', 'Funny'],
    traits: { humor: 0.9, sociability: 0.85, discipline: 0.35, curiosity: 0.9, tradition: 0.4, courage: 0.7 },
    interests: [
      { ta: 'கிரிக்கெட்', en: 'Cricket' },
      { ta: 'நண்பர்கள்', en: 'Friends' },
      { ta: 'கேமிங்', en: 'Gaming' },
      { ta: 'சாப்பாடு', en: 'Food' },
    ],
    bio: {
      ta: 'B.Sc. கணினி அறிவியல் மூன்றாம் ஆண்டு. வகுப்பை விட டீக்கடையில்தான் அதிக நேரம்! தெருவின் சிறந்த பேட்ஸ்மேன்.',
      en: "Final-year B.Sc. Computer Science. Spends more time at Murugan's tea stall than in class, and is the best batsman on the street.",
    },
    home: 'home_arun',
    work: 'college',
    favourites: ['teashop', 'playground', 'cinema'],
    money: 450,
    wagePerHour: 0,
    color: '#ff8c42',
    appearance: {
      skin: '#b9784f',
      height: 1.0,
      build: 0.95,
      belly: 0,
      headScale: 1.02,
      hair: 'spiky',
      hairColor: '#1b1210',
      facialHair: 'stubble',
      top: { type: 'tshirt', color: '#ff8c42', accent: '#2b2d42' },
      bottom: { type: 'jeans', color: '#3d5a80' },
      shoes: '#f1f1f1',
      accessories: ['backpack', 'watch'],
      eyeShape: 'round',
      gait: { speed: 1.1, bounce: 1.3, armSwing: 1.2, stoop: 0 },
    },
    schedule: [
      s(0, 'home_arun', 'sleep', 'idle', 'தூக்கம்', 'Sleeping'),
      s(7, 'teashop', 'tea', 'drink', 'காலை டீ', 'Morning tea with friends'),
      s(8.5, 'college', 'class', 'sit', 'வகுப்பு', 'Classes'),
      s(13, 'mess', 'lunch', 'eat', 'மதிய உணவு', 'Lunch at the mess'),
      s(14, 'college', 'lab', 'work', 'லேப்', 'Computer lab'),
      s(16.5, 'playground', 'cricket', 'work', 'கிரிக்கெட்', 'Evening cricket'),
      s(19, 'teashop', 'hangout', 'talk', 'அரட்டை', 'Hanging out'),
      s(21, 'home_arun', 'home', 'idle', 'வீடு', 'Home, gaming'),
    ],
    weekendSchedule: [
      s(0, 'home_arun', 'sleep', 'idle', 'தூக்கம்', 'Sleeping in'),
      s(9, 'playground', 'cricket', 'work', 'கிரிக்கெட் போட்டி', 'Sunday cricket'),
      s(13, 'mess', 'lunch', 'eat', 'பிரியாணி', 'Biryani lunch'),
      s(15, 'cinema', 'movie', 'sit', 'சினிமா', 'Movie with friends'),
      s(18.5, 'teashop', 'hangout', 'talk', 'அரட்டை', 'Hanging out'),
      s(21, 'home_arun', 'home', 'idle', 'வீடு', 'Home'),
    ],
    goals: [
      { ta: 'தெருக் கிரிக்கெட் கோப்பையை வெல்வது', en: 'Win the street cricket cup' },
      { ta: 'கேம் ஸ்டார்ட்அப் தொடங்குவது', en: 'Start a game studio after college' },
    ],
    voice: { honorificForYounger: 'டா', honorificForOlder: 'அண்ணா', filler: 'machan', fillerTa: 'மச்சான்', catchphrase: { ta: 'சூப்பர் மச்சான்!', tg: 'Super machan!', en: 'Super, buddy!' } },
  },
  {
    id: 'priya',
    name: { ta: 'பிரியா', en: 'Priya' },
    age: 24,
    gender: { ta: 'பெண்', en: 'Female' },
    profession: { ta: 'மென்பொருள் பொறியாளர்', en: 'Software engineer' },
    personality: ['Independent', 'Ambitious', 'Friendly'],
    traits: { humor: 0.6, sociability: 0.7, discipline: 0.85, curiosity: 0.8, tradition: 0.45, courage: 0.75 },
    interests: [
      { ta: 'தொழில்நுட்பம்', en: 'Technology' },
      { ta: 'கஃபே', en: 'Cafés' },
      { ta: 'ஷாப்பிங்', en: 'Shopping' },
    ],
    bio: {
      ta: 'தென்றல் டெக் பார்க்கில் ஃபுல்-ஸ்டாக் டெவலப்பர். சொந்தமாக ஒரு ஆப் உருவாக்கும் கனவு. லட்சுமி அத்தையின் செல்லம்.',
      en: "Full-stack developer at Thendral Tech Park who dreams of launching her own app. Lakshmi aunty's favourite niece.",
    },
    home: 'home_priya',
    work: 'office',
    favourites: ['cafe', 'mall', 'boutique'],
    money: 3200,
    wagePerHour: 180,
    color: '#7b61ff',
    appearance: {
      skin: '#c68863',
      height: 0.94,
      build: 0.88,
      belly: 0,
      headScale: 1.0,
      hair: 'ponytail',
      hairColor: '#20140f',
      facialHair: 'none',
      top: { type: 'kurti', color: '#7b61ff', accent: '#ffd166' },
      bottom: { type: 'leggings', color: '#f8f4e3' },
      shoes: '#5c4033',
      accessories: ['glasses', 'lanyard', 'earrings', 'bindi', 'watch'],
      eyeShape: 'almond',
      gait: { speed: 1.05, bounce: 0.9, armSwing: 0.9, stoop: 0 },
    },
    schedule: [
      s(0, 'home_priya', 'sleep', 'idle', 'தூக்கம்', 'Sleeping'),
      s(7.5, 'cafe', 'coffee', 'drink', 'காபி', 'Filter coffee'),
      s(9, 'office', 'work', 'work', 'அலுவலகம்', 'Sprint work'),
      s(13, 'office', 'lunch', 'eat', 'மதிய உணவு', 'Team lunch'),
      s(14, 'office', 'work', 'work', 'மீட்டிங்', 'Meetings and code reviews'),
      s(18.5, 'mall', 'shopping', 'idle', 'ஷாப்பிங்', 'Shopping'),
      s(20, 'boutique', 'visit', 'talk', 'அத்தையுடன்', 'Visiting aunty Lakshmi'),
      s(21, 'home_priya', 'home', 'idle', 'வீடு', 'Side project coding'),
    ],
    weekendSchedule: [
      s(0, 'home_priya', 'sleep', 'idle', 'தூக்கம்', 'Sleeping'),
      s(8.5, 'park', 'jog', 'work', 'ஜாகிங்', 'Morning jog'),
      s(10, 'cafe', 'coffee', 'drink', 'காபி', 'Brunch & side project'),
      s(14, 'mall', 'shopping', 'idle', 'ஷாப்பிங்', 'Shopping'),
      s(18, 'temple', 'visit', 'idle', 'கோயில்', 'Temple with family'),
      s(20, 'home_priya', 'home', 'idle', 'வீடு', 'Home'),
    ],
    goals: [
      { ta: 'சொந்த ஆப் வெளியிடுவது', en: 'Launch her own app' },
      { ta: 'அம்மாவைக் கல்யாணப் பேச்சிலிருந்து தப்பிப்பது', en: 'Dodge the marriage-alliance conversations' },
    ],
    voice: { honorificForYounger: 'பா', honorificForOlder: 'அண்ணா', filler: 'actually', fillerTa: 'ஆக்சுவலா', catchphrase: { ta: 'சிம்பிள், டூ இட்!', tg: 'Simple, just do it!', en: 'Simple — just do it!' } },
  },
  {
    id: 'raju',
    name: { ta: 'ராஜு', en: 'Raju' },
    age: 38,
    gender: { ta: 'ஆண்', en: 'Male' },
    profession: { ta: 'ஆட்டோ ஓட்டுநர்', en: 'Auto-rickshaw driver' },
    personality: ['Humorous', 'Social', 'Talkative'],
    traits: { humor: 0.95, sociability: 0.95, discipline: 0.5, curiosity: 0.6, tradition: 0.6, courage: 0.6 },
    interests: [
      { ta: 'கிரிக்கெட்', en: 'Cricket' },
      { ta: 'உள்ளூர் செய்தி', en: 'Local news' },
      { ta: 'டீ', en: 'Tea' },
    ],
    bio: {
      ta: 'பதினைந்து வருஷமா ஊர் முழுக்க ஆட்டோ ஓட்டுறவர். எல்லா சந்துக்கும் ஒரு கதை தெரியும். டிராஃபிக் பற்றி புலம்பாமல் ஒரு நாளும் இல்லை.',
      en: 'Has driven his yellow auto through every lane for fifteen years. Knows a story for every street and never misses a chance to complain about traffic.',
    },
    home: 'home_raju',
    work: 'autostand',
    favourites: ['teashop', 'autostand', 'busstand'],
    money: 800,
    wagePerHour: 70,
    color: '#f4c430',
    vehicle: 'auto',
    appearance: {
      skin: '#8d5a3b',
      height: 0.98,
      build: 1.1,
      belly: 0.25,
      headScale: 1.03,
      hair: 'side',
      hairColor: '#1a1a1a',
      facialHair: 'mustache',
      top: { type: 'uniform', color: '#c8a165', accent: '#8b6b3e' },
      bottom: { type: 'trousers', color: '#7a5c3a' },
      shoes: '#3b2a1a',
      accessories: ['towel', 'watch'],
      eyeShape: 'round',
      gait: { speed: 0.95, bounce: 1.0, armSwing: 1.1, stoop: 0.05 },
    },
    schedule: [
      s(0, 'home_raju', 'sleep', 'idle', 'தூக்கம்', 'Sleeping'),
      s(6, 'teashop', 'tea', 'drink', 'காலை டீ', 'First tea of the day'),
      s(7, 'autostand', 'driving', 'talk', 'சவாரி', 'Waiting for rides'),
      s(10, 'busstand', 'driving', 'idle', 'பேருந்து நிலையம்', 'Bus-stand rides'),
      s(13, 'mess', 'lunch', 'eat', 'சாப்பாடு', 'Meals'),
      s(14, 'railway', 'driving', 'idle', 'ரயில் நிலையம்', 'Train-arrival rides'),
      s(17, 'autostand', 'driving', 'talk', 'சவாரி', 'Evening rush'),
      s(20, 'teashop', 'hangout', 'talk', 'அரட்டை', 'Cricket talk at the tea stall'),
      s(22, 'home_raju', 'home', 'idle', 'வீடு', 'Home'),
    ],
    goals: [
      { ta: 'சொந்தமாக இரண்டாவது ஆட்டோ வாங்குவது', en: 'Buy a second auto and hire a driver' },
      { ta: 'மகளை டாக்டராக்குவது', en: 'Help his daughter become a doctor' },
    ],
    voice: { honorificForYounger: 'தம்பி', honorificForOlder: 'சார்', filler: 'paaru', fillerTa: 'பாரு', catchphrase: { ta: 'ஏறுங்க, பறக்கலாம்!', tg: 'Yerunga, parakalam!', en: 'Hop in, we fly!' } },
  },
  {
    id: 'meena',
    name: { ta: 'மீனா', en: 'Meena' },
    age: 34,
    gender: { ta: 'பெண்', en: 'Female' },
    profession: { ta: 'பள்ளி ஆசிரியை', en: 'School teacher' },
    personality: ['Caring', 'Disciplined', 'Patient'],
    traits: { humor: 0.5, sociability: 0.7, discipline: 0.95, curiosity: 0.65, tradition: 0.8, courage: 0.6 },
    interests: [
      { ta: 'தமிழ் இலக்கியம்', en: 'Tamil literature' },
      { ta: 'கோலம்', en: 'Kolam' },
      { ta: 'சமையல்', en: 'Cooking' },
    ],
    bio: {
      ta: 'அரசுப் பள்ளியில் தமிழ் ஆசிரியை. ராமன் ஐயாவின் மகள். மார்கழி கோலப் போட்டியில் மூன்று வருடச் சாம்பியன்.',
      en: "Tamil teacher at the Government school and Raman's daughter. Three-time champion of the Margazhi kolam contest.",
    },
    home: 'home_meena',
    work: 'school',
    favourites: ['market', 'temple'],
    money: 1600,
    wagePerHour: 120,
    color: '#2a9d8f',
    appearance: {
      skin: '#a86b48',
      height: 0.93,
      build: 0.98,
      belly: 0.05,
      headScale: 1.0,
      hair: 'braid',
      hairColor: '#120c0a',
      facialHair: 'none',
      top: { type: 'saree', color: '#2a9d8f', accent: '#e9c46a' },
      bottom: { type: 'saree', color: '#2a9d8f', accent: '#e9c46a' },
      shoes: '#6b3e26',
      accessories: ['jasmine', 'bindi', 'bangles', 'earrings', 'glasses'],
      eyeShape: 'almond',
      gait: { speed: 0.95, bounce: 0.8, armSwing: 0.7, stoop: 0 },
    },
    schedule: [
      s(0, 'home_meena', 'sleep', 'idle', 'தூக்கம்', 'Sleeping'),
      s(6, 'temple', 'prayer', 'idle', 'கோயில்', 'Morning prayer'),
      s(7, 'market', 'shopping', 'talk', 'காய்கறி', 'Buying vegetables'),
      s(8.25, 'school', 'teaching', 'talk', 'பாடம்', 'Teaching'),
      s(16.5, 'school', 'correction', 'work', 'திருத்தம்', 'Correcting papers'),
      s(17.5, 'home_raman', 'visit', 'talk', 'அப்பா வீடு', 'Visiting appa'),
      s(19, 'home_meena', 'home', 'idle', 'வீடு', 'Cooking & home'),
    ],
    weekendSchedule: [
      s(0, 'home_meena', 'sleep', 'idle', 'தூக்கம்', 'Sleeping'),
      s(5.5, 'home_meena', 'kolam', 'work', 'கோலம்', 'Drawing kolam'),
      s(8, 'market', 'shopping', 'talk', 'சந்தை', 'Weekly market'),
      s(11, 'temple', 'prayer', 'idle', 'கோயில்', 'Temple'),
      s(13, 'home_raman', 'lunch', 'eat', 'குடும்ப விருந்து', 'Family lunch'),
      s(17, 'park', 'walk', 'idle', 'பூங்கா', 'Evening walk'),
      s(19, 'home_meena', 'home', 'idle', 'வீடு', 'Home'),
    ],
    goals: [
      { ta: 'பள்ளிக்கு ஒரு நூலகம் அமைப்பது', en: 'Set up a library for the school' },
      { ta: 'நான்காவது கோலப் பட்டம்', en: 'Win a fourth kolam title' },
    ],
    voice: { honorificForYounger: 'கண்ணு', honorificForOlder: 'அண்ணா', filler: 'seri', fillerTa: 'சரி', catchphrase: { ta: 'படிப்புதான் சொத்து!', tg: 'Padippu dhaan sothu!', en: 'Learning is the real wealth!' } },
  },
  {
    id: 'murugan',
    name: { ta: 'முருகன்', en: 'Murugan' },
    age: 46,
    gender: { ta: 'ஆண்', en: 'Male' },
    profession: { ta: 'டீக்கடை உரிமையாளர்', en: 'Tea shop owner' },
    personality: ['Funny', 'Observant', 'Sociable'],
    traits: { humor: 0.9, sociability: 1, discipline: 0.6, curiosity: 0.85, tradition: 0.7, courage: 0.5 },
    interests: [
      { ta: 'ஊர்ப் பேச்சு', en: 'Local gossip' },
      { ta: 'வியாபாரம்', en: 'Business' },
      { ta: 'கிரிக்கெட்', en: 'Cricket' },
    ],
    bio: {
      ta: 'இருபது வருஷமா ஒரே இடத்தில் டீ ஆற்றுகிறவர். ஊரில் நடக்கும் எதுவும் இவருக்குத் தெரியாமல் இருக்காது. "ஒரு டீ போடுங்க" என்றால் அவருக்கு உலகமே.',
      en: 'Has been pulling tea at the same corner for twenty years. Nothing happens in town without him hearing first. His metre-long tea pour is legendary.',
    },
    home: 'home_murugan',
    work: 'teashop',
    favourites: ['teashop', 'market'],
    money: 2100,
    wagePerHour: 90,
    color: '#d62828',
    appearance: {
      skin: '#7a4a2e',
      height: 0.97,
      build: 1.22,
      belly: 0.55,
      headScale: 1.06,
      hair: 'short',
      hairColor: '#2b2b2b',
      facialHair: 'mustache',
      top: { type: 'shirt', color: '#f5f0e1', accent: '#d62828' },
      bottom: { type: 'lungi', color: '#1f6f8b', accent: '#f4d35e' },
      shoes: '#5a3b22',
      accessories: ['towel', 'tilak', 'apron'],
      eyeShape: 'round',
      gait: { speed: 0.85, bounce: 0.9, armSwing: 0.8, stoop: 0.05 },
    },
    schedule: [
      s(0, 'home_murugan', 'sleep', 'idle', 'தூக்கம்', 'Sleeping'),
      s(5, 'teashop', 'open', 'work', 'கடை திறப்பு', 'Opening the stall, boiling milk'),
      s(11, 'market', 'supplies', 'talk', 'சரக்கு', 'Buying milk & supplies'),
      s(12, 'teashop', 'work', 'work', 'டீ ஆற்றுதல்', 'Pulling tea'),
      s(22, 'home_murugan', 'home', 'idle', 'வீடு', 'Home'),
    ],
    goals: [
      { ta: 'கடையை விரிவுபடுத்துவது', en: 'Expand the stall into a small café' },
      { ta: 'ஊரின் "ரகசியங்கள்" அனைத்தையும் அறிவது', en: 'Know every secret in town (he already knows most)' },
    ],
    voice: { honorificForYounger: 'தம்பி', honorificForOlder: 'ஐயா', filler: 'enna', fillerTa: 'என்ன', catchphrase: { ta: 'ஒரு ஸ்பெஷல் டீ போடட்டுமா?', tg: 'Oru special tea podattuma?', en: 'Shall I make you a special tea?' } },
  },
  {
    id: 'kavitha',
    name: { ta: 'கவிதா', en: 'Kavitha' },
    age: 29,
    gender: { ta: 'பெண்', en: 'Female' },
    profession: { ta: 'மருத்துவர்', en: 'Doctor' },
    personality: ['Compassionate', 'Responsible', 'Calm'],
    traits: { humor: 0.45, sociability: 0.6, discipline: 0.9, curiosity: 0.75, tradition: 0.55, courage: 0.85 },
    interests: [
      { ta: 'வீணை', en: 'Veena' },
      { ta: 'புத்தகங்கள்', en: 'Books' },
      { ta: 'சமூக சேவை', en: 'Community health camps' },
    ],
    bio: {
      ta: 'அரசு மருத்துவமனையில் பொது மருத்துவர். இரவுப் பணி முடிந்தாலும் இலவச மருத்துவ முகாம் நடத்துபவர். திவ்யாவின் பள்ளித் தோழி.',
      en: "General physician at the Government Hospital who still runs free health camps after night shifts. Divya's best friend since school.",
    },
    home: 'home_kavitha',
    work: 'hospital',
    favourites: ['pharmacy', 'cafe', 'park'],
    money: 4200,
    wagePerHour: 260,
    color: '#06d6a0',
    appearance: {
      skin: '#b07650',
      height: 0.95,
      build: 0.9,
      belly: 0,
      headScale: 1.0,
      hair: 'bun',
      hairColor: '#160f0c',
      facialHair: 'none',
      top: { type: 'labcoat', color: '#ffffff', accent: '#118ab2' },
      bottom: { type: 'trousers', color: '#2b4c7e' },
      shoes: '#e5e5e5',
      accessories: ['stethoscope', 'watch', 'earrings', 'bindi'],
      eyeShape: 'almond',
      gait: { speed: 1.08, bounce: 0.8, armSwing: 0.8, stoop: 0 },
    },
    schedule: [
      s(0, 'home_kavitha', 'sleep', 'idle', 'தூக்கம்', 'Sleeping'),
      s(6.5, 'park', 'walk', 'idle', 'நடைப்பயிற்சி', 'Morning walk'),
      s(7.5, 'hospital', 'rounds', 'work', 'வார்டு ரவுண்ட்ஸ்', 'Ward rounds'),
      s(12.5, 'cafe', 'lunch', 'eat', 'உணவு', 'Quick lunch'),
      s(13.5, 'hospital', 'opd', 'work', 'புறநோயாளிகள்', 'Outpatient clinic'),
      s(18, 'pharmacy', 'stock', 'talk', 'மருந்தகம்', 'Checking medicine stock'),
      s(19, 'home_kavitha', 'home', 'idle', 'வீடு', 'Veena practice'),
    ],
    goals: [
      { ta: 'குழந்தைகளுக்கான மருத்துவ முகாம்', en: 'Run a free paediatric health camp' },
      { ta: 'வீணைக் கச்சேரி', en: 'Perform at a Margazhi concert' },
    ],
    voice: { honorificForYounger: 'மா', honorificForOlder: 'சார்', filler: 'okay', fillerTa: 'ஓகே', catchphrase: { ta: 'தண்ணி நிறைய குடிங்க!', tg: 'Thanni niraya kudinga!', en: 'Drink plenty of water!' } },
  },
  {
    id: 'raman',
    name: { ta: 'ராமன்', en: 'Raman' },
    age: 67,
    gender: { ta: 'ஆண்', en: 'Male' },
    profession: { ta: 'ஓய்வுபெற்ற வங்கி ஊழியர்', en: 'Retired bank employee' },
    personality: ['Traditional', 'Wise', 'Friendly'],
    traits: { humor: 0.6, sociability: 0.75, discipline: 0.85, curiosity: 0.6, tradition: 1, courage: 0.5 },
    interests: [
      { ta: 'செய்தித்தாள்', en: 'Newspapers' },
      { ta: 'தோட்டம்', en: 'Gardening' },
      { ta: 'காலை நடை', en: 'Morning walks' },
    ],
    bio: {
      ta: 'முப்பத்தைந்து வருஷம் வங்கியில் பணி. இப்போது தோட்டமும் தினசரியும்தான் உலகம். ஊருக்கே "ராமன் தாத்தா".',
      en: "Thirty-five years at the bank; now his garden and the morning paper are his world. The whole town calls him 'Raman thatha'.",
    },
    home: 'home_raman',
    work: 'home_raman',
    favourites: ['park', 'teashop', 'temple'],
    money: 5200,
    wagePerHour: 0,
    color: '#8d99ae',
    appearance: {
      skin: '#9a6544',
      height: 0.92,
      build: 0.92,
      belly: 0.15,
      headScale: 1.04,
      hair: 'bald',
      hairColor: '#e8e8e8',
      facialHair: 'whiteMustache',
      top: { type: 'shirt', color: '#fdfcf7', accent: '#c9b37e' },
      bottom: { type: 'veshti', color: '#fbfaf5', accent: '#c9a227' },
      shoes: '#4a3424',
      accessories: ['glasses', 'tilak', 'shawl'],
      eyeShape: 'narrow',
      gait: { speed: 0.72, bounce: 0.5, armSwing: 0.5, stoop: 0.18 },
    },
    schedule: [
      s(0, 'home_raman', 'sleep', 'idle', 'தூக்கம்', 'Sleeping'),
      s(5.5, 'park', 'walk', 'idle', 'காலை நடை', 'Morning walk'),
      s(7, 'teashop', 'newspaper', 'sit', 'தினசரி', 'Newspaper & tea'),
      s(9, 'home_raman', 'garden', 'work', 'தோட்டம்', 'Gardening'),
      s(12, 'home_raman', 'lunch', 'eat', 'சாப்பாடு', 'Lunch & nap'),
      s(16.5, 'temple', 'prayer', 'idle', 'கோயில்', 'Temple visit'),
      s(18, 'park', 'friends', 'talk', 'நண்பர்கள்', 'Evening with retired friends'),
      s(19.5, 'home_raman', 'home', 'idle', 'வீடு', 'Home, TV news'),
    ],
    goals: [
      { ta: 'பேரக்குழந்தைகளுக்குக் கதை சொல்வது', en: 'Pass his stories to the grandchildren' },
      { ta: 'தெருவில் நூறு மரங்கள் நடுவது', en: 'Plant a hundred trees on the street' },
    ],
    voice: { honorificForYounger: 'கண்ணா', honorificForOlder: 'ஐயா', filler: 'appadiya', fillerTa: 'அப்படியா', catchphrase: { ta: 'அந்தக் காலத்துல...', tg: 'Andha kaalathula...', en: 'Back in my day...' } },
  },
  {
    id: 'divya',
    name: { ta: 'திவ்யா', en: 'Divya' },
    age: 31,
    gender: { ta: 'பெண்', en: 'Female' },
    profession: { ta: 'காவல் துணை ஆய்வாளர்', en: 'Police sub-inspector' },
    personality: ['Confident', 'Brave', 'Disciplined'],
    traits: { humor: 0.55, sociability: 0.65, discipline: 1, curiosity: 0.75, tradition: 0.5, courage: 1 },
    interests: [
      { ta: 'உடற்பயிற்சி', en: 'Fitness' },
      { ta: 'மர்ம நாவல்கள்', en: 'Mystery novels' },
      { ta: 'புல்லட் பைக்', en: 'Motorbikes' },
    ],
    bio: {
      ta: 'ஊரின் இளம் துணை ஆய்வாளர். ஹெல்மெட் போடாதவர்களுக்கு இவர் ஒரு பயம்! கவிதாவின் உற்ற தோழி.',
      en: "The town's youngest sub-inspector — a nightmare for helmet-less riders. Kavitha's closest friend.",
    },
    home: 'home_divya',
    work: 'police',
    favourites: ['market', 'busstand', 'park'],
    money: 2800,
    wagePerHour: 160,
    color: '#bc6c25',
    appearance: {
      skin: '#9b6141',
      height: 0.99,
      build: 0.95,
      belly: 0,
      headScale: 0.98,
      hair: 'bun',
      hairColor: '#120b08',
      facialHair: 'none',
      top: { type: 'uniform', color: '#b08d57', accent: '#5b4425' },
      bottom: { type: 'trousers', color: '#a2804e' },
      shoes: '#1c1c1c',
      accessories: ['policecap', 'watch'],
      eyeShape: 'almond',
      gait: { speed: 1.08, bounce: 0.8, armSwing: 1.0, stoop: -0.05 },
    },
    schedule: [
      s(0, 'home_divya', 'sleep', 'idle', 'தூக்கம்', 'Sleeping'),
      s(5.5, 'park', 'run', 'work', 'ஓட்டப் பயிற்சி', 'Morning run'),
      s(8, 'police', 'duty', 'work', 'பணி', 'Station duty'),
      s(11, 'market', 'patrol', 'idle', 'ரோந்து', 'Market patrol'),
      s(13, 'police', 'duty', 'work', 'பணி', 'Paperwork'),
      s(16, 'busstand', 'patrol', 'idle', 'ரோந்து', 'Bus-stand patrol'),
      s(18, 'temple', 'patrol', 'idle', 'ரோந்து', 'Temple street patrol'),
      s(20, 'home_divya', 'home', 'idle', 'வீடு', 'Home, mystery novel'),
    ],
    goals: [
      { ta: 'ஊரின் சாலை விபத்துகளைக் குறைப்பது', en: 'Cut road accidents in town' },
      { ta: 'மர்மமான சைக்கிள் திருட்டைக் கண்டுபிடிப்பது', en: 'Crack the mysterious bicycle thefts' },
    ],
    voice: { honorificForYounger: 'தம்பி', honorificForOlder: 'சார்', filler: 'listen', fillerTa: 'கேளுங்க', catchphrase: { ta: 'ஹெல்மெட் எங்கே?', tg: 'Helmet enga?', en: "Where's your helmet?" } },
  },
  {
    id: 'bala',
    name: { ta: 'பாலா', en: 'Bala' },
    age: 26,
    gender: { ta: 'ஆண்', en: 'Male' },
    profession: { ta: 'டெலிவரி ரைடர்', en: 'Delivery rider' },
    personality: ['Energetic', 'Adventurous', 'Humorous'],
    traits: { humor: 0.85, sociability: 0.8, discipline: 0.45, curiosity: 0.8, tradition: 0.35, courage: 0.85 },
    interests: [
      { ta: 'பைக் ரைடு', en: 'Bike rides' },
      { ta: 'சினிமா', en: 'Movies' },
      { ta: 'சமையல் வீடியோ', en: 'Food vlogs' },
    ],
    bio: {
      ta: 'ஊரின் வேகமான டெலிவரி ரைடர். ஒவ்வொரு வீட்டு நாயின் பெயரும் தெரியும். ஃபுட் வ்லாக் சேனல் தொடங்கும் கனவு.',
      en: 'The fastest delivery rider in town — he knows the name of every dog on every street. Dreams of starting a food-vlog channel.',
    },
    home: 'home_bala',
    work: 'mess',
    favourites: ['mess', 'mall', 'cinema'],
    money: 650,
    wagePerHour: 85,
    color: '#ef476f',
    vehicle: 'scooter',
    appearance: {
      skin: '#a5694a',
      height: 1.02,
      build: 0.92,
      belly: 0,
      headScale: 1.0,
      hair: 'curly',
      hairColor: '#1d140f',
      facialHair: 'beard',
      top: { type: 'jacket', color: '#ef476f', accent: '#1d3557' },
      bottom: { type: 'jeans', color: '#22333b' },
      shoes: '#ff9f1c',
      accessories: ['helmet', 'deliverybag'],
      eyeShape: 'round',
      gait: { speed: 1.15, bounce: 1.2, armSwing: 1.15, stoop: 0 },
    },
    schedule: [
      s(0, 'home_bala', 'sleep', 'idle', 'தூக்கம்', 'Sleeping'),
      s(8, 'mess', 'pickup', 'idle', 'ஆர்டர்', 'Picking up orders'),
      s(9, 'home_priya', 'delivery', 'talk', 'டெலிவரி', 'Delivering to Kaveri Apartments'),
      s(10.5, 'mall', 'pickup', 'idle', 'ஆர்டர்', 'Mall pickups'),
      s(12, 'office', 'delivery', 'talk', 'டெலிவரி', 'Lunch rush to Tech Park'),
      s(14, 'teashop', 'break', 'drink', 'இடைவேளை', 'Tea break'),
      s(15, 'mess', 'pickup', 'idle', 'ஆர்டர்', 'Afternoon orders'),
      s(16.5, 'home_kavitha', 'delivery', 'talk', 'டெலிவரி', 'Apartment deliveries'),
      s(19, 'mess', 'dinner rush', 'idle', 'இரவு ஆர்டர்', 'Dinner rush'),
      s(22.5, 'home_bala', 'home', 'idle', 'வீடு', 'Editing vlogs'),
    ],
    goals: [
      { ta: 'ஃபுட் வ்லாக் சேனல்', en: 'Launch his food-vlog channel' },
      { ta: 'திவ்யா மேடத்திடம் ஒரு நாள் அபராதம் வாங்காமல் இருப்பது', en: 'Go one week without a fine from Divya' },
    ],
    voice: { honorificForYounger: 'டா', honorificForOlder: 'அண்ணா', filler: 'bro', fillerTa: 'ப்ரோ', catchphrase: { ta: 'பத்து நிமிஷத்துல டெலிவரி!', tg: 'Pathu nimishathula delivery!', en: 'Delivered in ten minutes!' } },
  },
  {
    id: 'lakshmi',
    name: { ta: 'லட்சுமி', en: 'Lakshmi' },
    age: 58,
    gender: { ta: 'பெண்', en: 'Female' },
    profession: { ta: 'பொட்டிக் உரிமையாளர்', en: 'Boutique owner' },
    personality: ['Independent', 'Expressive', 'Friendly'],
    traits: { humor: 0.75, sociability: 0.9, discipline: 0.75, curiosity: 0.7, tradition: 0.75, courage: 0.7 },
    interests: [
      { ta: 'பட்டுப் புடவை', en: 'Silk sarees' },
      { ta: 'தையல் வடிவமைப்பு', en: 'Design' },
      { ta: 'சீரியல்கள்', en: 'TV serials' },
    ],
    bio: {
      ta: 'கணவர் மறைவுக்குப் பின் தனியாகத் தொடங்கிய பொட்டிக், இன்று ஊரின் பிரபலக் கடை. பிரியாவின் அத்தை. முருகனின் "செய்தி கூட்டாளி".',
      en: "Built her boutique alone after her husband passed; today it's the town's favourite. Priya's aunt and Murugan's partner-in-gossip.",
    },
    home: 'home_lakshmi',
    work: 'boutique',
    favourites: ['boutique', 'market', 'temple'],
    money: 6400,
    wagePerHour: 150,
    color: '#e76f51',
    appearance: {
      skin: '#b37a55',
      height: 0.9,
      build: 1.12,
      belly: 0.3,
      headScale: 1.02,
      hair: 'bun',
      hairColor: '#5b5b5b',
      facialHair: 'none',
      top: { type: 'saree', color: '#c1121f', accent: '#ffd60a' },
      bottom: { type: 'saree', color: '#c1121f', accent: '#ffd60a' },
      shoes: '#7f4f24',
      accessories: ['jasmine', 'bindi', 'bangles', 'earrings', 'glasses'],
      eyeShape: 'almond',
      gait: { speed: 0.82, bounce: 0.7, armSwing: 0.85, stoop: 0.06 },
    },
    schedule: [
      s(0, 'home_lakshmi', 'sleep', 'idle', 'தூக்கம்', 'Sleeping'),
      s(6.5, 'temple', 'prayer', 'idle', 'கோயில்', 'Morning prayer'),
      s(8, 'market', 'fabric', 'talk', 'துணி வாங்குதல்', 'Buying fabric & flowers'),
      s(10, 'boutique', 'work', 'work', 'பொட்டிக்', 'Running the boutique'),
      s(13.5, 'teashop', 'gossip', 'talk', 'அரட்டை', 'Tea & news with Murugan'),
      s(14.5, 'boutique', 'work', 'work', 'தையல்', 'Designs & fittings'),
      s(20.5, 'home_lakshmi', 'home', 'idle', 'வீடு', 'TV serials'),
    ],
    goals: [
      { ta: 'சொந்த பட்டுப் புடவை பிராண்ட்', en: 'Launch her own silk-saree label' },
      { ta: 'பிரியாவுக்கு நல்ல வரன்', en: 'Find Priya "a good alliance" (Priya disagrees)' },
    ],
    voice: { honorificForYounger: 'கண்ணு', honorificForOlder: 'அண்ணா', filler: 'ayyo', fillerTa: 'அய்யோ', catchphrase: { ta: 'இந்தக் கலர் உனக்கு சூப்பரா இருக்கும்!', tg: 'Indha colour unakku super-a irukkum!', en: 'This colour will look stunning on you!' } },
  },
]

export const CHARACTER_BY_ID = Object.fromEntries(CHARACTERS.map((c) => [c.id, c])) as Record<CharacterId, CharacterDef>
export const CHARACTER_IDS = CHARACTERS.map((c) => c.id)

export function scheduleFor(def: CharacterDef, weekday: number): ScheduleEntry[] {
  return weekday === 0 && def.weekendSchedule ? def.weekendSchedule : def.schedule
}

export function currentScheduleEntry(def: CharacterDef, weekday: number, hour: number): ScheduleEntry {
  const sch = scheduleFor(def, weekday)
  let cur = sch[0]
  for (const e of sch) if (hour >= e.at) cur = e
  return cur
}
