import { NavGraph } from './NavGraph'
import type { CollisionWorld } from './Collision'
import { LOCATION_BY_ID, entranceOf, PED_OFFSET, LANE_OFFSET, BUS_STOPS } from '@/game/world/cityLayout'
import type { TravelMode } from '@/game/core/types'

export interface Waypoint {
  x: number
  z: number
}

export interface Route {
  mode: TravelMode
  points: Waypoint[]
  /** For bus mode: indices into `points` where the walk-to-stop ends and ride ends. */
  busLegs?: { boardStop: string; alightStop: string; walkToStop: Waypoint[]; rideNodes: string[]; walkFromStop: Waypoint[] }
  length: number
  destination: string | null
  etaMinutes: number
}

export const SPEED = { walk: 1.45, run: 3.4, auto: 5.5, bus: 5 } as const
/** Converts world metres into game minutes for ETA (agents move in real-time; 1 real s = 1 game min at 1x). */
export const etaFromLength = (len: number, speed: number) => len / speed

/**
 * Offset a node polyline to one side (left-hand traffic: pedestrians and vehicles keep left).
 * At turns the corner point combines both segment offsets so agents round the junction corner.
 */
export function offsetPolyline(pts: Waypoint[], d: number): Waypoint[] {
  if (pts.length < 2) return pts.slice()
  const out: Waypoint[] = []
  const left = (a: Waypoint, b: Waypoint) => {
    const dx = b.x - a.x
    const dz = b.z - a.z
    const l = Math.hypot(dx, dz) || 1
    // left of travel direction in a y-up, z-south world: (dz, -dx) rotated → (-dz... ) use (dz,-dx)/l
    return { x: dz / l, z: -dx / l }
  }
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]
    if (i === 0) {
      const l = left(p, pts[1])
      out.push({ x: p.x + l.x * d, z: p.z + l.z * d })
    } else if (i === pts.length - 1) {
      const l = left(pts[i - 1], p)
      out.push({ x: p.x + l.x * d, z: p.z + l.z * d })
    } else {
      const a = left(pts[i - 1], p)
      const b = left(p, pts[i + 1])
      const dot = a.x * b.x + a.z * b.z
      if (dot > 0.99) out.push({ x: p.x + a.x * d, z: p.z + a.z * d })
      else if (dot < -0.99) {
        out.push({ x: p.x + a.x * d, z: p.z + a.z * d }, { x: p.x + b.x * d, z: p.z + b.z * d })
      } else out.push({ x: p.x + (a.x + b.x) * d, z: p.z + (a.z + b.z) * d })
    }
  }
  return out
}

export function polylineLength(pts: Waypoint[]) {
  let l = 0
  for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z)
  return l
}

/** High-level router combining the nav graph, collision line-of-sight and location entrances. */
export class Pathfinder {
  readonly graph: NavGraph
  private readonly col: CollisionWorld
  constructor(graph: NavGraph, col: CollisionWorld) {
    this.graph = graph
    this.col = col
  }

  /** Nearest road node reachable in a straight, building-free line. */
  accessNode(x: number, z: number) {
    for (const n of this.graph.nearestK(x, z, 8)) if (!this.col.segmentBlocked(x, z, n.x, n.z, 0.2)) return n
    return this.graph.nearest(x, z)
  }

  nodesBetween(fromX: number, fromZ: number, toNode: string): string[] | null {
    const start = this.accessNode(fromX, fromZ)
    return this.graph.findPath(start.id, toNode)
  }

  private nodePts(ids: string[]) {
    return ids.map((id) => {
      const n = this.graph.get(id)!
      return { x: n.x, z: n.z }
    })
  }

  /** Walking/auto route from a position to a location (door) or to a raw point. */
  route(fromX: number, fromZ: number, target: { locationId: string } | { x: number; z: number }, mode: TravelMode): Route | null {
    let goalNode: string
    let finalPt: Waypoint
    let destination: string | null = null
    if ('locationId' in target) {
      const loc = LOCATION_BY_ID[target.locationId]
      if (!loc) return null
      const e = entranceOf(loc)
      goalNode = e.node
      finalPt = e.door
      destination = loc.id
    } else {
      goalNode = this.accessNode(target.x, target.z).id
      finalPt = { x: target.x, z: target.z }
    }
    if (mode === 'bus') return this.busRoute(fromX, fromZ, goalNode, finalPt, destination)
    const ids = this.nodesBetween(fromX, fromZ, goalNode)
    if (!ids) return null
    const offset = mode === 'auto' ? LANE_OFFSET : PED_OFFSET
    const mid = offsetPolyline(this.nodePts(ids), offset)
    const points = [{ x: fromX, z: fromZ }, ...mid, finalPt]
    const length = polylineLength(points)
    return { mode, points, length, destination, etaMinutes: etaFromLength(length, mode === 'auto' ? SPEED.auto : SPEED.walk) }
  }

  private busRoute(fromX: number, fromZ: number, goalNode: string, finalPt: Waypoint, destination: string | null): Route | null {
    const goal = this.graph.get(goalNode)!
    const nearestStop = (x: number, z: number) =>
      BUS_STOPS.map((s) => ({ s, n: this.graph.get(s.node)! })).sort((a, b) => Math.hypot(a.n.x - x, a.n.z - z) - Math.hypot(b.n.x - x, b.n.z - z))[0]
    const board = nearestStop(fromX, fromZ)
    const alight = nearestStop(goal.x, goal.z)
    if (board.s.id === alight.s.id) return this.route(fromX, fromZ, destination ? { locationId: destination } : finalPt, 'walk')
    const toStopIds = this.nodesBetween(fromX, fromZ, board.s.node)
    const fromStopIds = this.graph.findPath(alight.s.node, goalNode)
    if (!toStopIds || !fromStopIds) return null
    const walkToStop = [{ x: fromX, z: fromZ }, ...offsetPolyline(this.nodePts(toStopIds), PED_OFFSET)]
    const walkFromStop = [...offsetPolyline(this.nodePts(fromStopIds), PED_OFFSET), finalPt]
    const rideLen = Math.hypot(board.n.x - alight.n.x, board.n.z - alight.n.z) * 1.3
    const length = polylineLength(walkToStop) + polylineLength(walkFromStop) + rideLen
    return {
      mode: 'bus',
      points: [...walkToStop, ...walkFromStop],
      busLegs: { boardStop: board.s.id, alightStop: alight.s.id, walkToStop, rideNodes: [], walkFromStop },
      length,
      destination,
      etaMinutes: etaFromLength(polylineLength(walkToStop) + polylineLength(walkFromStop), SPEED.walk) + rideLen / SPEED.bus + 6,
    }
  }
}
