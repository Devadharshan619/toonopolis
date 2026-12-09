import type { Bi, SeasonId } from '@/game/core/types'

/**
 * Tamil solar calendar configuration.
 * Each Tamil month begins at the Sun's ingress into a sidereal sign. The Gregorian start day
 * drifts by ±1 day between years; adjust `start` here (or add per-year overrides) if exact
 * alignment matters for a given year.
 */
export interface TamilMonthDef {
  index: number
  name: Bi
  /** Gregorian [month (1-12), day] on which this Tamil month usually begins. */
  start: [number, number]
  season: SeasonId
}

export const TAMIL_MONTHS: TamilMonthDef[] = [
  { index: 0, name: { ta: 'சித்திரை', en: 'Chithirai' }, start: [4, 14], season: 'ilavenil' },
  { index: 1, name: { ta: 'வைகாசி', en: 'Vaikasi' }, start: [5, 15], season: 'ilavenil' },
  { index: 2, name: { ta: 'ஆனி', en: 'Aani' }, start: [6, 15], season: 'mudhuvenil' },
  { index: 3, name: { ta: 'ஆடி', en: 'Aadi' }, start: [7, 17], season: 'mudhuvenil' },
  { index: 4, name: { ta: 'ஆவணி', en: 'Aavani' }, start: [8, 17], season: 'kaar' },
  { index: 5, name: { ta: 'புரட்டாசி', en: 'Purattasi' }, start: [9, 17], season: 'kaar' },
  { index: 6, name: { ta: 'ஐப்பசி', en: 'Aippasi' }, start: [10, 17], season: 'koothir' },
  { index: 7, name: { ta: 'கார்த்திகை', en: 'Karthigai' }, start: [11, 16], season: 'koothir' },
  { index: 8, name: { ta: 'மார்கழி', en: 'Margazhi' }, start: [12, 16], season: 'munpani' },
  { index: 9, name: { ta: 'தை', en: 'Thai' }, start: [1, 14], season: 'munpani' },
  { index: 10, name: { ta: 'மாசி', en: 'Maasi' }, start: [2, 13], season: 'pinpani' },
  { index: 11, name: { ta: 'பங்குனி', en: 'Panguni' }, start: [3, 14], season: 'pinpani' },
]

export interface SeasonDef {
  id: SeasonId
  name: Bi
  description: Bi
  /** Typical daytime temperature range °C */
  temp: [number, number]
}

export const SEASONS: Record<SeasonId, SeasonDef> = {
  ilavenil: { id: 'ilavenil', name: { ta: 'இளவேனில்', en: 'Ilavenil (early summer)' }, description: { ta: 'இளஞ்சூடான வசந்தம்', en: 'Warm spring, festival season' }, temp: [27, 36] },
  mudhuvenil: { id: 'mudhuvenil', name: { ta: 'முதுவேனில்', en: 'Mudhuvenil (peak summer)' }, description: { ta: 'கடும் வெயில் காலம்', en: 'Scorching peak summer, dry winds' }, temp: [29, 40] },
  kaar: { id: 'kaar', name: { ta: 'கார்', en: 'Kaar (early monsoon)' }, description: { ta: 'மழைக்காலத் தொடக்கம்', en: 'First rains, cloudy skies' }, temp: [25, 34] },
  koothir: { id: 'koothir', name: { ta: 'கூதிர்', en: 'Koothir (monsoon)' }, description: { ta: 'வடகிழக்குப் பருவமழை', en: 'Northeast monsoon, heavy showers' }, temp: [23, 31] },
  munpani: { id: 'munpani', name: { ta: 'முன்பனி', en: 'Munpani (early dew)' }, description: { ta: 'பனிபடர்ந்த காலை', en: 'Misty mornings, cool breeze' }, temp: [20, 30] },
  pinpani: { id: 'pinpani', name: { ta: 'பின்பனி', en: 'Pinpani (late dew)' }, description: { ta: 'பனி விலகும் காலம்', en: 'Late dew, warming days' }, temp: [22, 33] },
}

/** Thiruvalluvar year = Gregorian year + 31, incrementing on Thai 1. */
export const THIRUVALLUVAR_OFFSET = 31
