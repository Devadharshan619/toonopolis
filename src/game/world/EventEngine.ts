import { FESTIVALS, CITY_EVENTS, type FestivalDef, type CityEventDef, type DecorTag } from '@/config/festivals'
import { toTamilDate } from './TamilCalendar'
import { TAMIL_MONTHS } from '@/config/tamilCalendar'
import type { WorldClock } from './WorldClock'
import { Rng } from '@/utils/rng'

export interface ActiveEvent {
  id: string
  kind: 'festival' | 'city'
  def: FestivalDef | CityEventDef
  /** True when inside the event's active hours today. */
  live: boolean
}

const DAY = 86_400_000
const iso = (d: Date) => d.toISOString().slice(0, 10)

/** Pure check: does a festival fall on this (UTC) date? */
export function festivalOnDate(f: FestivalDef, date: Date): boolean {
  const r = f.rule
  if (r.kind === 'gregorian') {
    const dur = r.durationDays ?? 1
    for (let i = 0; i < dur; i++) {
      const d = new Date(date.getTime() - i * DAY)
      if (d.getUTCMonth() + 1 === r.month && d.getUTCDate() === r.day) return true
    }
    return false
  }
  if (r.kind === 'tamil') {
    const t = toTamilDate(date)
    if (t.month.index !== r.monthIndex) return false
    if (r.wholeMonth) return true
    const dur = r.durationDays ?? 1
    return t.day >= r.day && t.day < r.day + dur
  }
  const s = iso(date)
  return r.ranges.some((rg) => s >= rg.start && s <= rg.end)
}

/** Find the next date (from `from`, inclusive) a festival occurs, searching up to `maxDays`. */
export function nextFestivalDate(f: FestivalDef, from: Date, maxDays = 400): Date | null {
  for (let i = 0; i < maxDays; i++) {
    const d = new Date(from.getTime() + i * DAY)
    if (festivalOnDate(f, d)) return d
  }
  return null
}

/**
 * Evaluates festivals and local events for the current game day. Recomputed only on day change
 * (cheap), with hourly `live` flags refreshed each tick.
 */
export class EventEngine {
  active: ActiveEvent[] = []
  private day = -1
  private readonly seed: number
  readonly festivals = FESTIVALS
  constructor(seed: number) {
    this.seed = seed
  }

  update(clock: WorldClock): { changed: boolean; started: ActiveEvent[] } {
    const di = clock.dayIndex
    const started: ActiveEvent[] = []
    let changed = false
    if (di !== this.day) {
      this.day = di
      const date = clock.date
      const prev = new Set(this.active.map((a) => a.id))
      const list: ActiveEvent[] = []
      for (const f of FESTIVALS) if (festivalOnDate(f, date)) list.push({ id: f.id, kind: 'festival', def: f, live: false })
      const rng = new Rng(this.seed ^ (di * 2654435761))
      const wd = date.getUTCDay()
      for (const e of CITY_EVENTS) {
        let on: boolean
        if (e.when === 'sundays') on = wd === 0
        else if (e.when === 'saturdays') on = wd === 6 && rng.chance(e.probability ?? 1)
        else on = rng.chance(e.probability ?? 0.2)
        // Always give a fresh session something to discover on day 0.
        if (di === 0 && e.id === 'cricket') on = true
        if (on) list.push({ id: e.id, kind: 'city', def: e, live: false })
      }
      this.active = list
      for (const a of list) if (!prev.has(a.id)) started.push(a)
      changed = true
    }
    const h = clock.hourFloat
    for (const a of this.active) {
      const live = h >= a.def.hours[0] && h < a.def.hours[1]
      if (live !== a.live) {
        a.live = live
        changed = true
      }
    }
    return { changed, started }
  }

  festivalsToday(): FestivalDef[] {
    return this.active.filter((a) => a.kind === 'festival').map((a) => a.def as FestivalDef)
  }

  isActive(id: string) {
    return this.active.some((a) => a.id === id)
  }
  isLive(id: string) {
    return this.active.some((a) => a.id === id && a.live)
  }

  decorTags(): Set<DecorTag> {
    const s = new Set<DecorTag>()
    for (const a of this.active) for (const t of a.def.decor) s.add(t)
    return s
  }

  /** Crowd hotspots right now with weight. */
  hotspots(): { location: string; weight: number }[] {
    const out: { location: string; weight: number }[] = []
    for (const a of this.active) {
      if (!a.live) continue
      if (a.kind === 'festival') for (const h of (a.def as FestivalDef).hotspots) out.push({ location: h, weight: a.def.crowd })
      else out.push({ location: (a.def as CityEventDef).location, weight: a.def.crowd })
    }
    return out
  }

  trafficFactor(): number {
    let f = 1
    for (const a of this.active) if (a.kind === 'festival' && a.live) f = Math.min(f, (a.def as FestivalDef).traffic)
    return f
  }

  closures(): [string, string][] {
    const out: [string, string][] = []
    for (const a of this.active) if (a.kind === 'festival' && a.live) out.push(...((a.def as FestivalDef).closures ?? []))
    return out
  }

  /** Upcoming festivals from the clock's current date. */
  upcoming(clock: WorldClock, count = 6) {
    const from = clock.date
    return FESTIVALS.map((f) => ({ f, date: nextFestivalDate(f, from) }))
      .filter((x): x is { f: FestivalDef; date: Date } => !!x.date)
      .sort((a, b) => a.date.getTime() - b.date.getTime())
      .slice(0, count)
      .map(({ f, date }) => ({ id: f.id, name: f.name, dateISO: iso(date), daysAway: Math.round((date.getTime() - from.getTime()) / DAY) }))
  }
}

export { TAMIL_MONTHS }
