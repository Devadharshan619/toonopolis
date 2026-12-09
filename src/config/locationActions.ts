import type { AnimState, Bi } from '@/game/core/types'
import type { LocationKind } from '@/game/world/cityLayout'

export interface LocationAction {
  id: string
  label: Bi
  icon: string
  minutes: number
  anim: AnimState
  cost: number
  energy: number
  mood: number
  /** Earn money (work shifts) */
  earn?: number
  item?: { id: string; name: Bi }
  /** Only for characters whose work location this is */
  workOnly?: boolean
}

const a = (id: string, ta: string, en: string, icon: string, minutes: number, anim: AnimState, cost: number, energy: number, mood: number, extra: Partial<LocationAction> = {}): LocationAction => ({ id, label: { ta, en }, icon, minutes, anim, cost, energy, mood, ...extra })

export const LOCATION_ACTIONS: Partial<Record<LocationKind, LocationAction[]>> = {
  teashop: [a('tea', 'டீ குடி', 'Drink tea', '☕', 15, 'drink', 15, 8, 5), a('bajji', 'பஜ்ஜி சாப்பிடு', 'Eat bajji', '🥟', 20, 'eat', 30, 10, 6), a('paper', 'செய்தித்தாள் படி', 'Read the newspaper', '📰', 25, 'sit', 0, 2, 3)],
  temple: [a('pray', 'வழிபடு', 'Pray', '🙏', 20, 'stand', 0, 2, 10), a('flowers', 'பூ வாங்கு', 'Buy jasmine', '🌼', 10, 'idle', 20, 0, 4, { item: { id: 'jasmine', name: { ta: 'மல்லிகை', en: 'Jasmine string' } } })],
  market: [a('veg', 'காய்கறி வாங்கு', 'Buy vegetables', '🥕', 25, 'talk', 120, -4, 3, { item: { id: 'veg', name: { ta: 'காய்கறி', en: 'Vegetables' } } }), a('bargain', 'பேரம் பேசு', 'Bargain with vendors', '🗣️', 15, 'talk', 0, -2, 6)],
  shop: [a('shop', 'பொருட்கள் வாங்கு', 'Buy groceries', '🛒', 15, 'idle', 80, -2, 2, { item: { id: 'groceries', name: { ta: 'மளிகை', en: 'Groceries' } } })],
  restaurant: [a('meals', 'சாப்பாடு', 'Banana-leaf meals', '🍛', 35, 'eat', 90, 25, 10), a('biryani', 'பிரியாணி', 'Biryani', '🍗', 35, 'eat', 160, 25, 14)],
  cafe: [a('coffee', 'ஃபில்டர் காபி', 'Filter coffee', '🥤', 15, 'drink', 40, 10, 6), a('laptop', 'லேப்டாப்பில் வேலை', 'Work on laptop', '💻', 60, 'work', 0, -6, 2)],
  mall: [a('shopping', 'ஷாப்பிங்', 'Go shopping', '🛍️', 45, 'idle', 600, -8, 12, { item: { id: 'clothes', name: { ta: 'புது உடை', en: 'New outfit' } } }), a('icecream', 'ஐஸ்க்ரீம்', 'Ice cream', '🍦', 15, 'eat', 70, 4, 8)],
  boutique: [a('saree', 'புடவை பார்', 'Browse silk sarees', '👗', 30, 'talk', 0, -2, 8), a('stitch', 'தைக்கக் கொடு', 'Order tailoring', '🧵', 20, 'talk', 450, 0, 6, { item: { id: 'tailored', name: { ta: 'தைத்த உடை', en: 'Tailored outfit' } } })],
  cinema: [a('movie', 'படம் பார்', 'Watch a movie', '🎬', 150, 'sit', 180, -5, 20)],
  park: [a('walk', 'நடைப்பயிற்சி', 'Take a walk', '🚶', 30, 'walk', 0, -6, 10), a('yoga', 'யோகா', 'Yoga', '🧘', 30, 'think', 0, -4, 12), a('relax', 'பெஞ்சில் ஓய்வு', 'Relax on a bench', '🪑', 20, 'sit', 0, 6, 6)],
  playground: [a('cricket', 'கிரிக்கெட் ஆடு', 'Play cricket', '🏏', 45, 'celebrate', 0, -15, 15), a('watch', 'போட்டி பார்', 'Watch the match', '👀', 30, 'sit', 0, 0, 8)],
  hospital: [a('checkup', 'மருத்துவப் பரிசோதனை', 'Health check-up', '🩺', 30, 'sit', 50, 15, 4), a('visit', 'நோயாளியைப் பார்', 'Visit a patient', '💐', 20, 'talk', 0, -2, 6)],
  pharmacy: [a('medicine', 'மருந்து வாங்கு', 'Buy medicine', '💊', 10, 'idle', 60, 5, 0, { item: { id: 'medicine', name: { ta: 'மருந்து', en: 'Medicine' } } })],
  police: [a('report', 'புகார் அளி', 'File a report', '📝', 20, 'talk', 0, -2, 2)],
  school: [a('library', 'நூலகம்', 'Visit the library', '📚', 30, 'think', 0, -2, 6)],
  college: [a('class', 'வகுப்பில் கலந்துகொள்', 'Attend a lecture', '🎓', 50, 'sit', 0, -8, 2)],
  office: [a('meeting', 'மீட்டிங்', 'Join a meeting', '📊', 45, 'talk', 0, -10, -2)],
  autostand: [a('ride', 'ஆட்டோ பிடி', 'Chat with drivers', '🛺', 15, 'talk', 0, 0, 5)],
  busstand: [a('wait', 'பேருந்து நிலையம் சுற்றிப் பார்', 'People-watch', '🚌', 15, 'idle', 0, 0, 3), a('snack', 'முறுக்கு வாங்கு', 'Buy murukku', '🥨', 10, 'eat', 20, 5, 4)],
  railway: [a('platform', 'ரயில் வருகை பார்', 'Watch the trains', '🚆', 20, 'idle', 0, 0, 6)],
  construction: [a('inspect', 'பணியைப் பார்', 'Inspect the work', '🏗️', 15, 'think', 0, -1, 1)],
  mandapam: [a('feast', 'பந்தியில் சாப்பிடு', 'Join the feast', '🍽️', 30, 'eat', 0, 20, 12)],
  home: [a('rest', 'ஓய்வு', 'Rest', '🛋️', 60, 'sit', 0, 25, 4), a('sleep', 'தூங்கு (8 மணி)', 'Sleep (8 h)', '😴', 480, 'sit', 0, 100, 10), a('cook', 'சமை', 'Cook a meal', '🍳', 40, 'work', 30, 20, 8)],
}

/** Work shift available at the character's own workplace. */
export const WORK_SHIFT: LocationAction = a('work', 'வேலை செய் (2 மணி)', 'Work a shift (2 h)', '💼', 120, 'work', 0, -18, -2, { workOnly: true })
