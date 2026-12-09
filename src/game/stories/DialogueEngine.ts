import type { CharacterId, Lang, Tri, Bi, WeatherType } from '@/game/core/types'
import { CHARACTER_BY_ID } from '@/game/characters/characterDefinitions'
import type { NPCRole } from '@/game/characters/NPCManager'
import { Rng } from '@/utils/rng'

export const L = (ta: string, tg: string, en: string): Tri => ({ ta, tg, en })

export function pick(t: Tri | Bi, lang: Lang): string {
  if ('tg' in t) return t[lang]
  return lang === 'en' ? t.en : t.ta
}

const HONORIFIC_TG: Record<string, string> = {
  அண்ணா: 'anna',
  அக்கா: 'akka',
  தம்பி: 'thambi',
  கண்ணு: 'kannu',
  கண்ணா: 'kanna',
  மா: 'ma',
  பா: 'pa',
  டா: 'da',
  சார்: 'sir',
  மேடம்: 'madam',
  ஐயா: 'ayya',
  தாத்தா: 'thatha',
  அம்மா: 'amma',
  ஆன்ட்டி: 'aunty',
}
const HONORIFIC_EN: Record<string, string> = {
  அண்ணா: '',
  அக்கா: '',
  தம்பி: '',
  கண்ணு: '',
  கண்ணா: '',
  மா: '',
  பா: '',
  டா: '',
  சார்: 'sir',
  மேடம்: "ma'am",
  ஐயா: 'sir',
  தாத்தா: 'thatha',
  அம்மா: 'amma',
  ஆன்ட்டி: 'aunty',
}

/** How `speaker` naturally addresses `listener` — Tamil kinship honorifics by age gap and gender. */
export function honorific(speaker: CharacterId, listener: CharacterId): string {
  const s = CHARACTER_BY_ID[speaker]
  const l = CHARACTER_BY_ID[listener]
  const female = l.gender.en === 'Female'
  if (speaker === 'meena' && listener === 'raman') return 'அப்பா'
  if (speaker === 'raman' && listener === 'meena') return 'மா'
  if (speaker === 'priya' && listener === 'lakshmi') return 'அத்தை'
  if (l.age >= 60) return female ? 'பாட்டி' : 'தாத்தா'
  if (l.age >= 50 && s.age < 40) return female ? 'ஆன்ட்டி' : 'அங்கிள்'
  if (l.id === 'divya' && s.age < 40) return 'மேடம்'
  if (l.age - s.age > 6) return female ? 'அக்கா' : s.voice.honorificForOlder === 'சார்' ? 'சார்' : 'அண்ணா'
  if (s.age - l.age > 6) return female && s.voice.honorificForYounger === 'தம்பி' ? 'மா' : s.voice.honorificForYounger
  return ''
}

/** Name of listener as spoken by speaker in the given language, e.g. "முருகன் அண்ணா" / "Murugan anna" / "Murugan". */
export function addressName(speaker: CharacterId, listener: CharacterId, lang: Lang): string {
  const h = honorific(speaker, listener)
  const l = CHARACTER_BY_ID[listener]
  if (lang === 'ta') return h ? `${l.name.ta} ${h}` : l.name.ta
  const map = lang === 'tg' ? HONORIFIC_TG : HONORIFIC_EN
  const extra: Record<string, [string, string]> = { அப்பா: ['appa', 'Appa'], அத்தை: ['athai', 'Aunty'], பாட்டி: ['paati', 'Paati'], அங்கிள்: ['uncle', 'Uncle'], ஆன்ட்டி: ['aunty', 'Aunty'] }
  if (extra[h]) {
    const [tg, en] = extra[h]
    if (h === 'அப்பா' || h === 'அத்தை') return lang === 'tg' ? tg : en
    return lang === 'tg' ? `${l.name.en} ${tg}` : `${en} ${l.name.en}`
  }
  const word = map[h] ?? ''
  return word ? `${l.name.en} ${word}` : l.name.en
}

export interface DialogueCtx {
  weather: WeatherType
  festival: { name: Bi; greeting: Bi } | null
  hour: number
  place: Bi
  rng: Rng
}

type Template = Tri

const GREET: Record<CharacterId, Template[]> = {
  arun: [L('ஹாய் {to}! என்ன விசேஷம்?', 'Hi {to}! Enna visesham?', "Hi {to}! What's up?"), L('{to}, வாங்க வாங்க!', '{to}, vaanga vaanga!', '{to}, come, come!')],
  priya: [L('ஹலோ {to}! எப்படி இருக்கீங்க?', 'Hello {to}! Epdi irukeenga?', 'Hello {to}! How are you?')],
  raju: [L('அடடா {to}! ரொம்ப நாளாச்சு!', 'Adada {to}! Romba naalaachu!', "Well well, {to}! It's been ages!")],
  meena: [L('வணக்கம் {to}. நலமா?', 'Vanakkam {to}. Nalama?', 'Vanakkam {to}. Keeping well?')],
  murugan: [L('என்ன {to}, இந்தப் பக்கம்?', 'Enna {to}, indha pakkam?', 'Hey {to}, what brings you here?'), L('வாங்க {to}! டீ போடவா?', 'Vaanga {to}! Tea podava?', 'Welcome, {to}! Shall I pour you a tea?')],
  kavitha: [L('ஹாய் {to}, உடம்பு எப்படி இருக்கு?', 'Hi {to}, udambu epdi iruku?', 'Hi {to}, how are you feeling?')],
  raman: [L('வா {to}, சௌக்கியமா?', 'Vaa {to}, saukyama?', 'Come, {to}. All well?')],
  divya: [L('குட் மார்னிங் {to}. எல்லாம் ஓகே தானே?', 'Good morning {to}. Ellam okay dhaane?', 'Morning, {to}. All good?')],
  bala: [L('ஹே {to}! ப்ரோ, செம டைமிங்!', 'Hey {to}! Bro, sema timing!', 'Hey {to}! Perfect timing, bro!')],
  lakshmi: [L('அய்யோ {to}! எப்படி இருக்க கண்ணு?', 'Ayyo {to}! Epdi iruka kannu?', 'Oh, {to}! How are you, dear?')],
}

const WEATHER_LINES: Record<WeatherType, Template[]> = {
  sunny: [L('இன்னைக்கு நல்ல வெயில், வேலைக்கு ஏத்த நாள்.', 'Innaiku nalla veyil, velaiku yetha naal.', 'Lovely sunshine today — a good day to get things done.')],
  hot: [L('அப்பப்பா, என்ன வெயில்! ஒரு நுங்கு சர்பத் குடிச்சாதான் சரியாகும்.', 'Appappa, enna veyil! Oru nungu sarbath kudichaadhaan sariyaagum.', 'Phew, this heat! Only a nungu sarbath can fix it.')],
  cloudy: [L('வானம் மூடிக்கிட்டு இருக்கு, மழை வருமோ?', 'Vaanam moodikittu iruku, mazhai varumo?', "Sky's all covered up. Rain coming, maybe?")],
  lightRain: [L('தூறல் போடுது, குடை எடுத்துட்டு வந்தீங்களா?', 'Thooral poduthu, kudai eduthuttu vandheengala?', "It's drizzling — did you bring an umbrella?")],
  heavyRain: [L('மழை கொட்டுது! தெருவெல்லாம் ஆறு மாதிரி ஓடுது.', 'Mazhai kottudhu! Theruvellam aaru maadhiri odudhu.', "It's pouring! The streets are running like rivers.")],
  thunderstorm: [L('இடி இடிக்குது, கொஞ்சம் உள்ளே நில்லுங்க!', 'Idi idikkudhu, konjam ulle nillunga!', 'Thunder! Stand inside for a bit!')],
  fog: [L('பனிமூட்டம் பாருங்க, எதிரே இருக்கவங்க கூட தெரியல!', 'Panimoottam paarunga, edhire irukkavanga kooda theriyala!', "Look at this fog — can't even see who's in front!")],
  windy: [L('காத்து பலமா அடிக்குது, துணி பறந்து போயிடும்!', 'Kaathu balama adikkudhu, thuni parandhu poyidum!', 'Strong wind today — the washing will fly away!')],
}

const FESTIVAL_LINE: Template = L('{greeting} இன்னைக்கு {festival}, வீட்டுல என்ன ஸ்பெஷல்?', '{greetingEn} Innaiku {festivalEn}, veetla enna special?', "{greetingEn} It's {festivalEn} today — what's special at home?")

const TOPIC: Record<CharacterId, Template[]> = {
  arun: [L('நேத்து மேட்ச் பார்த்தீங்களா? கடைசி ஓவர்ல சிக்ஸ்!', 'Nethu match paatheengala? Kadaisi over-la six!', 'Did you watch last night? A six in the final over!'), L('ப்ராஜெக்ட் சப்மிஷன் நாளைக்கு, இன்னும் ஆரம்பிக்கல!', 'Project submission naalaiku, innum aarambikala!', "Project's due tomorrow and I haven't even started!")],
  priya: [L('புது ஆப் ஐடியா ஒண்ணு இருக்கு, ஊர் கடைகளுக்கு எல்லாம் ஒரே ஆப்!', 'Pudhu app idea onnu iruku, oor kadaigalukku ellam ore app!', 'I have an app idea — one app for every shop in town!'), L('இன்னைக்கு மூணு மீட்டிங், ஒண்ணுலயும் முடிவு இல்ல.', 'Innaiku moonu meeting, onnulayum mudivu illa.', 'Three meetings today and not a single decision.')],
  raju: [L('இந்த டிராஃபிக்கை பாரு! ஒரு ரவுண்டு போயிட்டு வரதுக்குள்ள அரை மணி நேரம் ஆகுது!', 'Indha traffic-a paaru! Oru round poyittu varadhukkulla arai mani neram aagudhu!', 'Look at this traffic! Half an hour just to do one round!'), L('பெட்ரோல் விலை ஏறிட்டே போகுது, மீட்டர் மட்டும் அப்படியே!', 'Petrol vilai yerittey pogudhu, meter mattum appadiye!', 'Petrol keeps going up, but the meter stays the same!')],
  meena: [L('பசங்க இந்த வாரம் திருக்குறள் போட்டிக்குத் தயார் ஆகுறாங்க.', 'Pasanga indha vaaram Thirukkural pottiku thayaar aaguraanga.', 'The kids are preparing for the Thirukkural recital this week.')],
  murugan: [L('கேள்விப்பட்டீங்களா? பக்கத்துத் தெருவுல புது கல்யாண மண்டபம் வருதாம்!', 'Kelvipatteengala? Pakkathu theruvula pudhu kalyana mandapam varudhaam!', 'Did you hear? A new wedding hall is coming up on the next street!'), L('இன்னைக்கு பால் லேட்டு, அதான் டீ கொஞ்சம் லைட்டு!', 'Innaiku paal late-u, adhaan tea konjam light-u!', 'Milk came late today, so the tea is a bit light!')],
  kavitha: [L('காய்ச்சல் சீசன் ஆரம்பிச்சுடுச்சு, கை கழுவுறதை மறக்காதீங்க.', 'Kaaichal season aarambichuduchu, kai kazhuvuradha marakkaadheenga.', "Fever season has started — don't forget to wash your hands.")],
  raman: [L('அந்தக் காலத்துல இந்தத் தெருவுல ஒரே ஒரு பஸ்தான் ஓடும்.', 'Andha kaalathula indha theruvula ore oru bus dhaan odum.', 'Back in my day, only one bus ran on this street.'), L('என் தோட்டத்துல மல்லிகை பூத்திருக்கு, வந்து பாரு.', 'En thottathula malligai poothiruku, vandhu paaru.', 'The jasmine is blooming in my garden — come and see.')],
  divya: [L('இந்த வாரம் மூணு சைக்கிள் காணாமப் போயிருக்கு. ஏதாவது தெரிஞ்சா சொல்லுங்க.', 'Indha vaaram moonu cycle kaanaama poyiruku. Edhavadhu therinja sollunga.', "Three bicycles went missing this week. Tell me if you hear anything.")],
  bala: [L('இன்னைக்கு நாப்பது டெலிவரி! ஒரு வ்லாக் போடலாம்னு இருக்கேன்.', 'Innaiku naapathu delivery! Oru vlog podalaamnu irukken.', "Forty deliveries today! Thinking of making a vlog about it.")],
  lakshmi: [L('புது பட்டுப் புடவை வந்திருக்கு, காஞ்சிபுரம் டிசைன்!', 'Pudhu pattu pudavai vandhiruku, Kanchipuram design!', 'New silk sarees just arrived — Kanchipuram designs!')],
}

const REPLY: Template[] = [
  L('அப்படியா! சூப்பர்.', 'Appadiya! Super.', 'Really? Wonderful.'),
  L('ஹா ஹா, சரியாச் சொன்னீங்க!', 'Ha ha, sariyaa sonneenga!', "Ha ha, you're so right!"),
  L('ஆமா, நானும் அதைத்தான் நினைச்சேன்.', 'Aama, naanum adhai dhaan ninaichen.', 'Yes, I was thinking the same.'),
  L('ம்ம்... பார்க்கலாம்.', 'Mmm... paakalaam.', "Hmm... we'll see."),
  L('அய்யோ, உண்மையாவா?', 'Ayyo, unmaiyaavaa?', 'Oh no, seriously?'),
]

const FAREWELL: Template[] = [
  L('சரி, அப்புறம் பார்க்கலாம்!', 'Seri, appuram paakalaam!', 'Alright, see you later!'),
  L('போயிட்டு வரேன்!', 'Poyittu varen!', "I'll be off now!"),
  L('பத்திரமாப் போங்க!', 'Pathiramaa ponga!', 'Take care on the way!'),
]

const NPC_LINES: Record<NPCRole, Template[]> = {
  child: [L('அண்ணா, பந்து எங்க போச்சுன்னு பார்த்தீங்களா?', 'Anna, pandhu enga pochunu paatheengala?', 'Did you see where our ball went?'), L('இன்னைக்கு ஸ்கூல்ல லீவு விடுவாங்களா?', 'Innaiku school-la leave viduvaangala?', 'Do you think school will be off today?')],
  student: [L('நாளைக்கு எக்ஸாம், ஒண்ணுமே படிக்கல!', 'Naalaiku exam, onnume padikala!', "Exam tomorrow and I've studied nothing!")],
  parent: [L('தக்காளி விலை பாருங்க, கிலோ எண்பது!', 'Thakkaali vilai paarunga, kilo enbadhu!', 'Look at tomato prices — eighty a kilo!')],
  elderly: [L('நல்லா இருப்பா, நல்லா இரு.', 'Nalla iruppa, nalla iru.', 'Bless you, stay well.')],
  office: [L('ஒரு காபி குடிச்சாதான் மெயில் படிக்க முடியும்.', 'Oru coffee kudichaadhaan mail padikka mudiyum.', "Can't read a single email without coffee first.")],
  shopkeeper: [L('வாங்க வாங்க, இன்னைக்கு ஸ்பெஷல் தள்ளுபடி!', 'Vaanga vaanga, innaiku special thallupadi!', "Come in, special discount today!")],
  vendor: [L('மல்லிப்பூ முழம் இருபது ரூபா!', 'Mallipoo muzham irubadhu roobaa!', 'Jasmine, twenty rupees a length!'), L('சுண்டல் சூடா இருக்கு!', 'Sundal sooda iruku!', 'Hot sundal here!')],
  trafficPolice: [L('சிக்னல் பாத்துப் போங்க!', 'Signal paathu ponga!', 'Watch the signal!')],
  construction: [L('மேம்பாலம் அடுத்த வருஷம் ரெடி!', 'Membaalam adutha varusham ready!', "The flyover will be ready next year!")],
  hospitalStaff: [L('டாக்டர் கவிதா இப்போ ரவுண்ட்ஸ்ல இருக்காங்க.', 'Doctor Kavitha ippo rounds-la irukaanga.', 'Dr. Kavitha is on her rounds right now.')],
  busDriver: [L('அடுத்த பஸ் பத்து நிமிஷத்துல!', 'Adutha bus pathu nimishathula!', 'Next bus in ten minutes!')],
  delivery: [L('ஆர்டர் லேட்டு, வழி விடுங்க ப்ளீஸ்!', 'Order late-u, vazhi vidunga please!', "Running late on an order, coming through!")],
}

function fill(t: string, vars: Record<string, string>) {
  return t.replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? '')
}

export interface GeneratedLine {
  speaker: CharacterId
  text: Tri
}

/**
 * Deterministic local dialogue generator. Builds short, contextual conversations from
 * character voice profiles, weather, festivals and place. No network or AI provider required.
 */
export class DialogueEngine {
  private rng: Rng
  constructor(seed: number) {
    this.rng = new Rng(seed ^ 0xd1a106)
  }

  tri(speaker: CharacterId, listener: CharacterId, t: Tri, extra: Record<string, Bi> = {}): Tri {
    const out = { ...t }
    for (const lang of ['ta', 'tg', 'en'] as const) {
      const vars: Record<string, string> = { to: addressName(speaker, listener, lang) }
      for (const [k, v] of Object.entries(extra)) {
        vars[k] = lang === 'ta' ? v.ta : v.en
        vars[`${k}En`] = v.en
      }
      out[lang] = fill(t[lang], vars).replace(/\s+([!?,.])/g, '$1').replace(/\s{2,}/g, ' ')
    }
    return out
  }

  /** A 4–6 line contextual conversation between two main characters. */
  conversation(a: CharacterId, b: CharacterId, ctx: DialogueCtx): GeneratedLine[] {
    const r = ctx.rng
    const lines: GeneratedLine[] = []
    lines.push({ speaker: a, text: this.tri(a, b, r.pick(GREET[a])) })
    lines.push({ speaker: b, text: this.tri(b, a, r.pick(GREET[b])) })
    if (ctx.festival) {
      lines.push({ speaker: a, text: this.tri(a, b, FESTIVAL_LINE, { greeting: ctx.festival.greeting, festival: ctx.festival.name }) })
      lines.push({ speaker: b, text: this.tri(b, a, L('வீட்டுல எல்லாரும் சேர்ந்து கொண்டாடுறோம்!', 'Veetla ellaarum serndhu kondaadurom!', "The whole family's celebrating together!")) })
    } else {
      lines.push({ speaker: a, text: this.tri(a, b, r.pick(WEATHER_LINES[ctx.weather])) })
    }
    lines.push({ speaker: b, text: this.tri(b, a, r.pick(TOPIC[b])) })
    lines.push({ speaker: a, text: this.tri(a, b, r.pick(REPLY)) })
    lines.push({ speaker: a, text: this.tri(a, b, r.pick(FAREWELL)) })
    return lines
  }

  npcLine(role: NPCRole, weather: WeatherType): Tri {
    if ((weather === 'heavyRain' || weather === 'thunderstorm') && this.rng.chance(0.5)) return this.rng.pick(WEATHER_LINES[weather])
    return this.rng.pick(NPC_LINES[role])
  }

  catchphrase(id: CharacterId): Tri {
    return CHARACTER_BY_ID[id].voice.catchphrase
  }

  topic(id: CharacterId): Tri {
    return this.rng.pick(TOPIC[id])
  }

  weatherLine(w: WeatherType): Tri {
    return this.rng.pick(WEATHER_LINES[w])
  }
}
