import { TAMIL_MONTHS, SEASONS, THIRUVALLUVAR_OFFSET, type TamilMonthDef } from '@/config/tamilCalendar'
import type { SeasonId } from '@/game/core/types'

export interface TamilDate {
  month: TamilMonthDef
  day: number
  season: SeasonId
  thiruvalluvarYear: number
}

const DAY_MS = 86_400_000

function utcDay(y: number, m: number, d: number) {
  return Date.UTC(y, m - 1, d)
}

/** Convert a Gregorian date (interpreted in UTC calendar terms) to a Tamil solar date. */
export function toTamilDate(date: Date): TamilDate {
  const y = date.getUTCFullYear()
  const today = utcDay(y, date.getUTCMonth() + 1, date.getUTCDate())
  // Find the latest month start <= today, checking this year and the previous year.
  let best: { def: TamilMonthDef; startMs: number } | null = null
  for (const yy of [y - 1, y]) {
    for (const def of TAMIL_MONTHS) {
      const s = utcDay(yy, def.start[0], def.start[1])
      if (s <= today && (!best || s > best.startMs)) best = { def, startMs: s }
    }
  }
  const b = best!
  const day = Math.floor((today - b.startMs) / DAY_MS) + 1
  const thaiStart = utcDay(y, TAMIL_MONTHS[9].start[0], TAMIL_MONTHS[9].start[1])
  const thiruvalluvarYear = (today >= thaiStart ? y : y - 1) + THIRUVALLUVAR_OFFSET
  return { month: b.def, day, season: b.def.season, thiruvalluvarYear }
}

export function seasonOf(date: Date) {
  return SEASONS[toTamilDate(date).season]
}
