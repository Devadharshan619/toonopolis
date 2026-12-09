import { WorldManager } from '@/game/world/WorldManager'

const mk = (o: Partial<ConstructorParameters<typeof WorldManager>[0]> = {}) => new WorldManager({ seed: 1234, startDate: new Date('2026-12-09T00:00:00Z'), startHour: 8, npcCount: 40, vehicleCount: 12, ...o })

function run(w: WorldManager, seconds: number, step = 1 / 30) {
  for (let t = 0; t < seconds; t += step) w.update(step)
}

describe('WorldManager session', () => {
  it('initialises every subsystem from a fresh state', () => {
    const w = mk()
    expect(w.characters.list).toHaveLength(10)
    expect(w.npcs.npcs).toHaveLength(40)
    expect(w.traffic.vehicles.length).toBe(14)
    expect(w.clock.hour).toBe(8)
    expect(w.memory.history.length).toBe(1)
    w.dispose()
  })

  it('advances time, moves NPCs and vehicles from one loop', () => {
    const w = mk()
    w.setSpeed(8)
    const v0 = w.traffic.vehicles.map((v) => [v.x, v.z])
    run(w, 20)
    expect(w.clock.hourFloat).toBeGreaterThan(10)
    const moved = w.traffic.vehicles.filter((v, i) => v.active && Math.hypot(v.x - v0[i][0], v.z - v0[i][1]) > 1).length
    expect(moved).toBeGreaterThan(3)
    const walking = w.npcs.npcs.filter((n) => n.state === 'walk' || n.stride > 1).length
    expect(walking).toBeGreaterThan(0)
    w.dispose()
  })

  it('selecting a character takes control without resetting others', () => {
    const w = mk()
    w.selectCharacter('arun')
    run(w, 5)
    const raju = w.characters.get('raju')
    const rajuState = { x: raju.x, z: raju.z, key: raju.scheduleKey }
    w.selectCharacter('priya')
    expect(w.characters.get('arun').controlled).toBe(false)
    expect(w.characters.get('priya').controlled).toBe(true)
    expect(raju.x).toBe(rajuState.x)
    expect(w.clock.totalMinutes).toBeGreaterThan(8 * 60)
    w.dispose()
  })

  it('navigates the player to a destination', () => {
    const w = mk()
    w.selectCharacter('arun')
    expect(w.travelTo('teashop', 'walk')).toBe(true)
    w.autoStories = false
    run(w, 240, 1 / 20)
    const a = w.characters.get('arun')
    expect(a.locationId).toBe('teashop')
    expect(w.controlMode).toBe('free')
    w.dispose()
  })

  it('free-roam input moves the player but never through buildings', () => {
    const w = mk()
    w.selectCharacter('arun')
    const a = w.characters.get('arun')
    w.input = { x: 0, z: -1, run: true }
    run(w, 10)
    expect(w.collision.pointBlocked(a.x, a.z, 0.3)).toBe(false)
    expect(a.travelled).toBeGreaterThan(1)
    w.dispose()
  })

  it('plays a story screenplay to completion with consequences', () => {
    const w = mk()
    w.selectCharacter('arun')
    const before = w.relationships.get('arun', 'bala').friendship
    expect(w.playStory('cricket_match', 'playground')).toBe(true)
    expect(w.screenplay.active).toBe(true)
    let guard = 0
    while (!w.screenplay.done && guard++ < 5000) {
      if (w.screenplay.view?.choice) w.screenplay.choose(0)
      w.update(1 / 20)
    }
    expect(w.screenplay.done).toBe(true)
    expect(w.relationships.get('arun', 'bala').friendship).toBeGreaterThan(before)
    expect(w.memory.has('arun', 'cricket_win')).toBe(true)
    expect(w.stories.done.has('cricket_match')).toBe(true)
    w.closeScene()
    expect(w.characters.get('bala').directed).toBe(false)
    w.dispose()
  })

  it('starts and advances the monsoon arc with world effects', () => {
    const w = mk()
    w.selectCharacter('murugan')
    w.startArc('monsoon')
    expect(w.stories.hasFlag('arc:monsoon:1')).toBe(true)
    w.skipHours(24 * 2 + 1)
    w.update(0.05)
    w.updateArcs()
    expect(w.stories.hasFlag('arc:monsoon:3')).toBe(true)
    expect(w.graph.isClosed('n_-60_-40', 'n_-40_-40')).toBe(true)
    expect(w.modifiers.shopsClosed.has('teashop')).toBe(true)
    w.skipHours(24 * 4)
    w.update(0.05)
    w.updateArcs()
    expect(w.stories.hasFlag('arc:monsoon:7')).toBe(true)
    expect(w.graph.isClosed('n_-60_-40', 'n_-40_-40')).toBe(false)
    w.dispose()
  })

  it('jumps to the next festival on the shared clock', () => {
    const w = mk()
    const f = w.skipToFestival()
    expect(f).not.toBeNull()
    w.update(0.05)
    expect(w.events.festivalsToday().map((x) => x.id)).toContain(f!.id)
    w.dispose()
  })

  it('dispose clears all session state; a new world is fresh', () => {
    const w = mk()
    w.selectCharacter('arun')
    w.playStory('morning_tea', 'teashop')
    w.screenplay.skip()
    expect(w.memory.count()).toBeGreaterThan(0)
    w.dispose()
    expect(w.memory.count()).toBe(0)
    expect(w.bus.listenerCount()).toBe(0)
    expect(w.npcs.npcs).toHaveLength(0)
    expect(w.stories.flags.size).toBe(0)
    const w2 = mk()
    expect(w2.memory.count()).toBe(0)
    expect(w2.stories.done.size).toBe(0)
    expect(w2.relationships.get('arun', 'bala').friendship).toBe(65)
    w2.dispose()
  })

  it('location actions cost money and change stats', () => {
    const w = mk()
    w.selectCharacter('arun')
    const a = w.characters.get('arun')
    a.locationId = 'teashop'
    const money = a.money
    expect(w.doAction('tea')).toBe(true)
    expect(a.money).toBe(money - 15)
    expect(a.action?.id).toBe('tea')
    w.dispose()
  })
})
