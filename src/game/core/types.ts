export type Lang = 'ta' | 'tg' | 'en'
/** A line of text in Tamil script, Tanglish and English. */
export interface Tri {
  ta: string
  tg: string
  en: string
}
export interface Bi {
  ta: string
  en: string
}
export type WeatherType = 'sunny' | 'cloudy' | 'lightRain' | 'heavyRain' | 'thunderstorm' | 'fog' | 'windy' | 'hot'
export type TimePhase = 'night' | 'sunrise' | 'morning' | 'afternoon' | 'evening' | 'sunset'
export type SeasonId = 'ilavenil' | 'mudhuvenil' | 'kaar' | 'koothir' | 'munpani' | 'pinpani'
export type QualityLevel = 'high' | 'medium' | 'low'

export type AnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'talk'
  | 'listen'
  | 'sit'
  | 'stand'
  | 'eat'
  | 'drink'
  | 'laugh'
  | 'wave'
  | 'point'
  | 'think'
  | 'surprised'
  | 'angry'
  | 'sad'
  | 'celebrate'
  | 'work'

export type Expression = 'neutral' | 'happy' | 'laugh' | 'surprised' | 'angry' | 'sad' | 'thinking'

export type CharacterId = 'arun' | 'priya' | 'raju' | 'meena' | 'murugan' | 'kavitha' | 'raman' | 'divya' | 'bala' | 'lakshmi'

export type TravelMode = 'walk' | 'auto' | 'bus'

export type DistrictId =
  | 'residential'
  | 'market'
  | 'temple'
  | 'college'
  | 'hospital'
  | 'railway'
  | 'busstand'
  | 'shopping'
  | 'park'
  | 'construction'
