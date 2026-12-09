import type { SeasonId, WeatherType, Bi } from '@/game/core/types'
import { Rng } from '@/utils/rng'
import { damp, clamp } from '@/utils/math'
import { SEASONS } from '@/config/tamilCalendar'

/** Seasonal weather likelihoods. Tamil Nadu's heavy rain comes with the northeast monsoon (Koothir). */
export const SEASON_WEATHER: Record<SeasonId, Partial<Record<WeatherType, number>>> = {
  ilavenil: { sunny: 5, hot: 3, cloudy: 2, windy: 1, lightRain: 0.6, thunderstorm: 0.3 },
  mudhuvenil: { hot: 6, sunny: 3, windy: 2, cloudy: 1, thunderstorm: 0.4 },
  kaar: { cloudy: 4, lightRain: 3, sunny: 2, windy: 1.5, heavyRain: 1, thunderstorm: 0.8 },
  koothir: { heavyRain: 3, lightRain: 3, cloudy: 3, thunderstorm: 1.5, sunny: 1, windy: 1 },
  munpani: { sunny: 4, fog: 2.5, cloudy: 2, lightRain: 0.8, windy: 0.8 },
  pinpani: { sunny: 5, cloudy: 2, fog: 1, windy: 1, hot: 1 },
}

export const WEATHER_LABEL: Record<WeatherType, Bi> = {
  sunny: { ta: 'வெயில்', en: 'Sunny' },
  cloudy: { ta: 'மேகமூட்டம்', en: 'Cloudy' },
  lightRain: { ta: 'தூறல்', en: 'Light rain' },
  heavyRain: { ta: 'கனமழை', en: 'Heavy rain' },
  thunderstorm: { ta: 'இடியுடன் மழை', en: 'Thunderstorm' },
  fog: { ta: 'பனிமூட்டம்', en: 'Fog' },
  windy: { ta: 'பலத்த காற்று', en: 'Windy' },
  hot: { ta: 'கடும் வெயில்', en: 'Hot summer' },
}

interface Target {
  cloud: number
  rain: number
  fog: number
  wind: number
  heat: number
}

const TARGETS: Record<WeatherType, Target> = {
  sunny: { cloud: 0.15, rain: 0, fog: 0, wind: 0.2, heat: 0.5 },
  hot: { cloud: 0.05, rain: 0, fog: 0, wind: 0.15, heat: 1 },
  cloudy: { cloud: 0.7, rain: 0, fog: 0.05, wind: 0.35, heat: 0.35 },
  lightRain: { cloud: 0.8, rain: 0.35, fog: 0.1, wind: 0.35, heat: 0.2 },
  heavyRain: { cloud: 0.95, rain: 0.85, fog: 0.2, wind: 0.55, heat: 0.1 },
  thunderstorm: { cloud: 1, rain: 1, fog: 0.15, wind: 0.85, heat: 0.1 },
  fog: { cloud: 0.4, rain: 0, fog: 0.85, wind: 0.05, heat: 0.15 },
  windy: { cloud: 0.4, rain: 0, fog: 0, wind: 1, heat: 0.4 },
}

export interface WeatherState {
  type: WeatherType
  cloud: number
  rain: number
  fog: number
  wind: number
  heat: number
  /** Ground wetness 0..1 — rises with rain, dries with sun/heat. */
  wetness: number
  temperature: number
  /** 0..1 flash intensity for lightning. */
  lightning: number
  windDir: number
  manual: boolean
}

/**
 * Markov-style weather: picks a new weather type every 1.5–5 game hours from the season's
 * distribution, then smoothly interpolates visual parameters. Driven by WorldClock minutes.
 */
export class WeatherEngine {
  state: WeatherState
  private rng: Rng
  private nextChangeAt: number
  private lightningTimer = 0
  private forcedUntil = -1

  constructor(seed: number, season: SeasonId, nowMinutes: number) {
    this.rng = new Rng(seed ^ 0x9e3779b9)
    const type = this.rng.weighted(SEASON_WEATHER[season])
    const t = TARGETS[type]
    this.state = { type, ...t, wetness: t.rain > 0 ? 0.5 : 0, temperature: SEASONS[season].temp[0], lightning: 0, windDir: this.rng.range(0, Math.PI * 2), manual: false }
    this.nextChangeAt = nowMinutes + this.rng.range(90, 300)
  }

  /** @param gameMinutes game minutes elapsed this tick  @param realDt real seconds (for visual smoothing) */
  update(gameMinutes: number, realDt: number, nowMinutes: number, hour: number, season: SeasonId) {
    const s = this.state
    if (nowMinutes >= this.nextChangeAt && nowMinutes >= this.forcedUntil) {
      s.manual = false
      let next = this.rng.weighted(SEASON_WEATHER[season])
      // Fog belongs to dawn; burn it off by late morning.
      if (next === 'fog' && (hour > 10 && hour < 21)) next = 'cloudy'
      if (next === 'hot' && (hour < 9 || hour > 18)) next = 'sunny'
      s.type = next
      this.nextChangeAt = nowMinutes + this.rng.range(90, 300)
    }
    const t = TARGETS[s.type]
    // Visual transitions take ~20 real seconds at 1x but speed up with sim speed (gameMinutes).
    const k = 0.12 * realDt + gameMinutes * 0.02
    const a = clamp(k, 0, 1)
    s.cloud += (t.cloud - s.cloud) * a
    s.rain += (t.rain - s.rain) * a
    s.fog += (t.fog - s.fog) * a
    s.wind += (t.wind - s.wind) * a
    s.heat += (t.heat - s.heat) * a
    s.wetness = clamp(s.wetness + gameMinutes * (s.rain * 0.02 - (1 - s.rain) * (0.002 + s.heat * 0.004)), 0, 1)
    const [lo, hi] = SEASONS[season].temp
    const diurnal = Math.max(0, Math.sin(((hour - 6) / 14) * Math.PI))
    const targetTemp = lo + (hi - lo) * diurnal * (0.6 + 0.4 * s.heat) - s.rain * 4
    s.temperature = damp(s.temperature, targetTemp, 0.5, realDt + gameMinutes * 0.05)
    s.windDir += (this.rng.next() - 0.5) * 0.002 * gameMinutes
    // Lightning flashes during storms
    s.lightning = Math.max(0, s.lightning - realDt * 4)
    if (s.type === 'thunderstorm') {
      this.lightningTimer -= realDt
      if (this.lightningTimer <= 0) {
        s.lightning = 1
        this.lightningTimer = this.rng.range(3, 11)
        return { thunder: true }
      }
    }
    return { thunder: false }
  }

  /** Manual override from the weather control panel or a story arc. */
  force(type: WeatherType, nowMinutes: number, durationMinutes = 240) {
    this.state.type = type
    this.state.manual = true
    this.forcedUntil = nowMinutes + durationMinutes
    this.nextChangeAt = nowMinutes + durationMinutes
  }

  get isRaining() {
    return this.state.rain > 0.15
  }
  get isHeavyRain() {
    return this.state.rain > 0.6
  }
}
