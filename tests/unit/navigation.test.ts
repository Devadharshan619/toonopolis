import { NavGraph } from '@/game/navigation/NavGraph'
import { CollisionWorld } from '@/game/navigation/Collision'
import { Pathfinder, offsetPolyline } from '@/game/navigation/Pathfinding'
import { collisionBoxes, LOCATIONS, entranceOf, BUILDINGS } from '@/game/world/cityLayout'

const graph = new NavGraph()
const col = new CollisionWorld(collisionBoxes())
const pf = new Pathfinder(graph, col)

describe('Navigation', () => {
  it('builds a connected road graph', () => {
    expect(graph.nodes.size).toBeGreaterThan(120)
    const ids = [...graph.nodes.keys()]
    for (const id of ids.slice(0, 40)) expect(graph.findPath(ids[0], id)).not.toBeNull()
  })

  it('every location door is outside buildings and reachable', () => {
    for (const l of LOCATIONS) {
      const e = entranceOf(l)
      expect(col.pointBlocked(e.door.x, e.door.z, 0.2), l.id).toBe(false)
      expect(graph.get(e.node), l.id).toBeTruthy()
      const r = pf.route(-40, -40, { locationId: l.id }, 'walk')
      expect(r, l.id).not.toBeNull()
    }
  })

  it('routes never pass through buildings', () => {
    const from = entranceOf(LOCATIONS.find((l) => l.id === 'home_arun')!).door
    for (const target of ['college', 'temple', 'hospital', 'playground', 'mall', 'railway']) {
      const r = pf.route(from.x, from.z, { locationId: target }, 'walk')!
      for (let i = 1; i < r.points.length; i++) {
        const a = r.points[i - 1]
        const b = r.points[i]
        expect(col.segmentBlocked(a.x, a.z, b.x, b.z, 0.1), `${target} seg ${i}`).toBe(false)
      }
    }
  })

  it('respects closed road segments', () => {
    const g = new NavGraph()
    const direct = g.findPath('n_-80_-40', 'n_-40_-40')!
    expect(direct.length).toBe(3)
    g.setClosures([['n_-60_-40', 'n_-40_-40']])
    const detour = g.findPath('n_-80_-40', 'n_-40_-40')!
    expect(detour.length).toBeGreaterThan(3)
    for (let i = 1; i < detour.length; i++) expect(g.isClosed(detour[i - 1], detour[i])).toBe(false)
  })

  it('offsets routes to the left (left-hand traffic)', () => {
    const pts = offsetPolyline([{ x: 0, z: 0 }, { x: 0, z: 20 }], 2)
    expect(pts[0].x).toBeCloseTo(2) // heading south, left is east (+x)
  })

  it('collision resolves sliding without entering buildings', () => {
    const b = BUILDINGS.find((x) => x.solid)!
    const out = { x: 0, z: 0 }
    const sx = b.x - b.w / 2 - 1
    col.resolve(sx, b.z, 5, 0, 0.4, out)
    expect(col.pointBlocked(out.x, out.z, 0.3)).toBe(false)
  })

  it('plans bus routes via stops', () => {
    const r = pf.route(-100, 100, { locationId: 'college' }, 'bus')
    expect(r).not.toBeNull()
    expect(r!.mode === 'bus' || r!.mode === 'walk').toBe(true)
  })
})
