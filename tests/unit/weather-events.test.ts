import { WeatherEngine } from '@/game/world/WeatherEngine'
import { EventEngine, festivalOnDate } from '@/game/world/EventEngine'
import { FESTIVALS } from '@/config/festivals'
import { WorldClock } from '@/game/world/WorldClock'

const f = (id: string) => FESTIVALS.find((x) => x.id === id)!
const d = (s: string) => new Date(`${s}T00:00:00Z`)

describe('WeatherEngine', () => {
  it('is deterministic per seed', () => {
    const a = new WeatherEngine(42, 'koothir', 0)
    const b = new WeatherEngine(42, 'koothir', 0)
    for (let i = 0; i < 200; i++) {
      a.update(10, 0.1, i * 10, 12, 'koothir')
      b.update(10, 0.1, i * 10, 12, 'koothir')
    }
    expect(a.state.type).toBe(b.state.type)
    expect(a.state.rain).toBeCloseTo(b.state.rain)
  })
  it('changes weather over time and accumulates wetness in rain', () => {
    const w = new WeatherEngine(7, 'koothir', 0)
    const types = new Set<string>()
    for (let i = 0; i < 400; i++) {
      w.update(15, 0.1, i * 15, 12, 'koothir')
      types.add(w.state.type)
    }
    expect(types.size).toBeGreaterThan(2)
    w.force('heavyRain', 6000, 300)
    for (let i = 0; i < 30; i++) w.update(5, 0.1, 6000 + i * 5, 12, 'koothir')
    expect(w.state.rain).toBeGreaterThan(0.5)
    expect(w.state.wetness).toBeGreaterThan(0.3)
  })
})

describe('Festival calendar', () => {
  it('uses Tamil-calendar rules for Pongal and Margazhi', () => {
    expect(festivalOnDate(f('pongal'), d('2027-01-14'))).toBe(true)
    expect(festivalOnDate(f('pongal'), d('2027-01-20'))).toBe(false)
    expect(festivalOnDate(f('margazhi'), d('2026-12-25'))).toBe(true)
    expect(festivalOnDate(f('margazhi'), d('2026-12-10'))).toBe(false)
  })
  it('uses fixed Gregorian dates for national days', () => {
    expect(festivalOnDate(f('independence'), d('2027-08-15'))).toBe(true)
    expect(festivalOnDate(f('republic'), d('2027-01-26'))).toBe(true)
  })
  it('uses verified dated entries for lunar festivals', () => {
    expect(festivalOnDate(f('deepavali'), d('2026-11-08'))).toBe(true)
    expect(festivalOnDate(f('deepavali'), d('2027-10-28'))).toBe(true)
    expect(festivalOnDate(f('vinayagar'), d('2027-09-04'))).toBe(true)
    expect(festivalOnDate(f('karthigai'), d('2026-11-24'))).toBe(true)
  })
  it('EventEngine activates festivals and live hours from the shared clock', () => {
    const clock = new WorldClock(d('2027-01-14'), 5)
    const ev = new EventEngine(1)
    ev.update(clock)
    expect(ev.isActive('pongal')).toBe(true)
    expect(ev.isLive('pongal')).toBe(false)
    clock.advance(120)
    ev.update(clock)
    expect(ev.isLive('pongal')).toBe(true)
    expect(ev.decorTags().has('sugarcane')).toBe(true)
    expect(ev.trafficFactor()).toBeLessThan(1)
  })
  it('lists upcoming festivals in date order', () => {
    const clock = new WorldClock(d('2026-12-09'), 8)
    const ev = new EventEngine(1)
    const up = ev.upcoming(clock)
    expect(up[0].id).toBe('margazhi')
    expect(up.map((u) => u.id)).toContain('pongal')
  })
})
