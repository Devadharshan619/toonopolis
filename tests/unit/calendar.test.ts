import { toTamilDate } from '@/game/world/TamilCalendar'
import { WorldClock, phaseOf } from '@/game/world/WorldClock'

const d = (s: string) => new Date(`${s}T00:00:00Z`)

describe('Tamil calendar', () => {
  it('maps Gregorian dates to Tamil months and seasons', () => {
    expect(toTamilDate(d('2026-04-14')).month.name.en).toBe('Chithirai')
    expect(toTamilDate(d('2026-04-14')).day).toBe(1)
    expect(toTamilDate(d('2026-12-09')).month.name.en).toBe('Karthigai')
    expect(toTamilDate(d('2026-12-20')).month.name.ta).toBe('மார்கழி')
    expect(toTamilDate(d('2027-01-14')).month.name.en).toBe('Thai')
    expect(toTamilDate(d('2026-08-20')).season).toBe('kaar')
    expect(toTamilDate(d('2026-11-01')).season).toBe('koothir')
    expect(toTamilDate(d('2026-12-20')).season).toBe('munpani')
  })

  it('increments the Thiruvalluvar year on Thai 1', () => {
    expect(toTamilDate(d('2027-01-13')).thiruvalluvarYear).toBe(2057)
    expect(toTamilDate(d('2027-01-14')).thiruvalluvarYear).toBe(2058)
  })

  it('covers all twelve months over a year', () => {
    const seen = new Set<string>()
    for (let i = 0; i < 366; i++) seen.add(toTamilDate(new Date(Date.UTC(2026, 0, 1) + i * 86400000)).month.name.en)
    expect(seen.size).toBe(12)
  })
})

describe('WorldClock', () => {
  it('runs 1 real minute = 1 game hour at 1x and scales with speed', () => {
    const c = new WorldClock(d('2026-12-09'), 7)
    c.tick(60)
    expect(c.hour).toBe(8)
    c.setSpeed(8)
    c.tick(60)
    expect(c.hour).toBe(16)
    c.setSpeed(0)
    c.tick(60)
    expect(c.hour).toBe(16)
  })
  it('progresses dates, months and years', () => {
    const c = new WorldClock(d('2026-12-31'), 23)
    c.advance(120)
    const s = c.snapshot()
    expect(s.dateISO).toBe('2027-01-01')
    expect(s.dayIndex).toBe(1)
  })
  it('classifies time of day', () => {
    expect(phaseOf(6)).toBe('sunrise')
    expect(phaseOf(9)).toBe('morning')
    expect(phaseOf(14)).toBe('afternoon')
    expect(phaseOf(17)).toBe('evening')
    expect(phaseOf(19)).toBe('sunset')
    expect(phaseOf(23)).toBe('night')
  })
})
