import { toTamilDate, type TamilDate } from './TamilCalendar'
import type { TimePhase } from '@/game/core/types'

export const SPEEDS = [0, 1, 2, 4, 8] as const
export type Speed = (typeof SPEEDS)[number]

/** 1 real second at 1x = 1 game minute (so 1 real minute = 1 game hour). */
export const GAME_MINUTES_PER_REAL_SECOND = 1

const WEEKDAYS_TA = ['ஞாயிறு', 'திங்கள்', 'செவ்வாய்', 'புதன்', 'வியாழன்', 'வெள்ளி', 'சனி']
const WEEKDAYS_EN = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']

export interface ClockSnapshot {
  totalMinutes: number
  dayIndex: number
  hour: number
  minute: number
  hourFloat: number
  phase: TimePhase
  weekday: number
  weekdayName: { ta: string; en: string }
  dateISO: string
  tamil: TamilDate
  speed: Speed
}

/**
 * The single simulation clock. Every subsystem (weather, NPC schedules, traffic signals,
 * festivals, stories) derives time from this object; no subsystem owns its own timer.
 */
export class WorldClock {
  /** Game minutes elapsed since session start. */
  totalMinutes = 0
  /** Real seconds of *simulated* time (scaled by speed) — used for animation-rate systems like traffic signals. */
  simSeconds = 0
  speed: Speed = 1
  private readonly startMs: number
  private cachedDay = -1
  private cachedDate: Date
  private cachedTamil: TamilDate

  constructor(startDate: Date, startHour = 7) {
    const d = new Date(Date.UTC(startDate.getFullYear(), startDate.getMonth(), startDate.getDate()))
    this.startMs = d.getTime()
    this.totalMinutes = startHour * 60
    this.cachedDate = d
    this.cachedTamil = toTamilDate(d)
  }

  /** Advance by real seconds; returns game minutes advanced. */
  tick(realDt: number): number {
    const scaled = realDt * this.speed
    this.simSeconds += scaled
    const mins = scaled * GAME_MINUTES_PER_REAL_SECOND
    this.totalMinutes += mins
    return mins
  }

  /** Jump forward by game minutes (used by "skip to morning"/"next festival"). */
  advance(minutes: number) {
    this.totalMinutes += Math.max(0, minutes)
  }

  setSpeed(s: Speed) {
    this.speed = s
  }

  get dayIndex() {
    return Math.floor(this.totalMinutes / 1440)
  }
  get hourFloat() {
    return (this.totalMinutes % 1440) / 60
  }
  get hour() {
    return Math.floor(this.hourFloat)
  }

  get date(): Date {
    const di = this.dayIndex
    if (di !== this.cachedDay) {
      this.cachedDay = di
      this.cachedDate = new Date(this.startMs + di * 86_400_000)
      this.cachedTamil = toTamilDate(this.cachedDate)
    }
    return this.cachedDate
  }

  get tamil(): TamilDate {
    void this.date
    return this.cachedTamil
  }

  dateAtDay(dayIndex: number) {
    return new Date(this.startMs + dayIndex * 86_400_000)
  }

  get phase(): TimePhase {
    return phaseOf(this.hourFloat)
  }

  /** 0 at midnight, 1 at noon: sun elevation factor (negative at night). */
  get sunElevation(): number {
    return Math.sin(((this.hourFloat - 6) / 12) * Math.PI)
  }

  get isWeekend() {
    const w = this.date.getUTCDay()
    return w === 0
  }

  snapshot(): ClockSnapshot {
    const date = this.date
    const wd = date.getUTCDay()
    const hf = this.hourFloat
    return {
      totalMinutes: this.totalMinutes,
      dayIndex: this.dayIndex,
      hour: Math.floor(hf),
      minute: Math.floor((hf % 1) * 60),
      hourFloat: hf,
      phase: phaseOf(hf),
      weekday: wd,
      weekdayName: { ta: WEEKDAYS_TA[wd], en: WEEKDAYS_EN[wd] },
      dateISO: date.toISOString().slice(0, 10),
      tamil: this.tamil,
      speed: this.speed,
    }
  }
}

export function phaseOf(h: number): TimePhase {
  if (h < 5.5 || h >= 20) return 'night'
  if (h < 7) return 'sunrise'
  if (h < 12) return 'morning'
  if (h < 16.5) return 'afternoon'
  if (h < 18) return 'evening'
  return 'sunset'
}

export const PHASE_LABEL: Record<TimePhase, { ta: string; en: string }> = {
  night: { ta: 'இரவு', en: 'Night' },
  sunrise: { ta: 'விடியல்', en: 'Sunrise' },
  morning: { ta: 'காலை', en: 'Morning' },
  afternoon: { ta: 'மதியம்', en: 'Afternoon' },
  evening: { ta: 'மாலை', en: 'Evening' },
  sunset: { ta: 'அந்தி', en: 'Sunset' },
}

export function formatTime(hour: number, minute: number) {
  const h12 = hour % 12 === 0 ? 12 : hour % 12
  return `${h12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`
}
