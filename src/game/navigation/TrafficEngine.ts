import { Rng } from '@/utils/rng'
import type { NavGraph, NavNode } from './NavGraph'
import { LANE_OFFSET, busLoopNodes, BUS_STOPS, SIGNAL_JUNCTIONS, ROADS } from '@/game/world/cityLayout'
import type { Waypoint } from './Pathfinding'

export type VehicleType = 'car' | 'bus' | 'auto' | 'motorcycle' | 'scooter' | 'bicycle' | 'van'

export const VEHICLE_SPECS: Record<VehicleType, { speed: number; length: number; colors: string[] }> = {
  car: { speed: 9, length: 4.2, colors: ['#e63946', '#f1faee', '#457b9d', '#2a9d8f', '#ffb703', '#8d99ae', '#1d3557', '#f4a261'] },
  bus: { speed: 7, length: 9.5, colors: ['#e85d04', '#2a9d8f'] },
  auto: { speed: 7.5, length: 2.8, colors: ['#ffd60a'] },
  motorcycle: { speed: 10, length: 1.9, colors: ['#222222', '#c1121f', '#003049', '#5a189a'] },
  scooter: { speed: 8, length: 1.8, colors: ['#ef476f', '#06d6a0', '#ffd166', '#118ab2', '#ffffff'] },
  bicycle: { speed: 4, length: 1.7, colors: ['#2b9348', '#9d0208', '#1d3557'] },
  van: { speed: 7.5, length: 5, colors: ['#f8f9fa', '#06d6a0', '#ef476f'] },
}

export interface Vehicle {
  id: number
  type: VehicleType
  color: string
  from: string
  to: string
  t: number
  segLen: number
  speed: number
  active: boolean
  x: number
  z: number
  yaw: number
  /** displayed (smoothed) position */
  rx: number
  rz: number
  ryaw: number
  /** bus route state */
  route: string[] | null
  routeIdx: number
  dwell: number
  atStop: string | null
  parkSlot: number
  waitTime: number
}

export interface ParkingSlot {
  x: number
  z: number
  yaw: number
  taken: number
}

/**
 * Lightweight lane-based traffic: vehicles travel node-to-node along road segments keeping left,
 * keep spacing behind leaders, obey junction signals, yield to pedestrians, and avoid closed edges.
 * No physics engine is used — kinematic simulation is cheaper and deterministic.
 */
export class TrafficEngine {
  vehicles: Vehicle[] = []
  parking: ParkingSlot[] = []
  private rng: Rng
  private g: NavGraph
  private lanes = new Map<string, Vehicle[]>()
  private signalSet = new Set(SIGNAL_JUNCTIONS)
  density = 1
  /** Quality-dependent cap on simultaneously active vehicles */
  maxActive = Infinity
  stats = { active: 0, parked: 0, stopped: 0 }

  constructor(seed: number, graph: NavGraph, count: number) {
    this.rng = new Rng(seed ^ 0xa11ce)
    this.g = graph
    this.buildParking()
    // Two route buses on the ring loop
    const loop = busLoopNodes()
    for (let b = 0; b < 2; b++) this.vehicles.push(this.makeBus(b, loop, Math.floor((b * loop.length) / 2)))
    for (let i = 0; i < count; i++) this.vehicles.push(this.makeVehicle(this.vehicles.length))
  }

  private buildParking() {
    // Kerb-side parking bays on commercial streets
    const zones: [number, number, number, number][] = [
      [-100, -40, -60, -40], // market street (z=-40)
      [40, -40, 120, -40], // mall
      [60, 0, 100, 0], // hospital front
      [-120, -80, -60, -80], // railway forecourt
      [20, 40, 60, 40], // cinema
    ]
    for (const [x0, z0, x1] of zones) {
      for (let x = x0 + 3; x < x1 - 3; x += 5.5) {
        this.parking.push({ x, z: z0 + 3.3, yaw: Math.PI / 2, taken: -1 })
        this.parking.push({ x: x + 2, z: z0 - 3.3, yaw: -Math.PI / 2, taken: -1 })
      }
    }
  }

  private makeBus(i: number, loop: string[], start: number): Vehicle {
    const from = loop[start]
    const to = loop[(start + 1) % loop.length]
    const v = this.blank(i, 'bus', VEHICLE_SPECS.bus.colors[i % 2], from, to)
    v.route = loop
    v.routeIdx = (start + 1) % loop.length
    v.active = true
    return v
  }

  private makeVehicle(id: number): Vehicle {
    const type = this.rng.weighted<VehicleType>({ car: 3, auto: 3, motorcycle: 3, scooter: 2.5, bicycle: 1, van: 1 })
    const spec = VEHICLE_SPECS[type]
    const nodes = [...this.g.nodes.values()]
    const a = this.rng.pick(nodes)
    const b = this.g.get(this.rng.pick(a.neighbors))!
    const v = this.blank(id, type, this.rng.pick(spec.colors), a.id, b.id)
    v.t = this.rng.range(0, v.segLen)
    v.active = true
    return v
  }

  private blank(id: number, type: VehicleType, color: string, from: string, to: string): Vehicle {
    const a = this.g.get(from)!
    const b = this.g.get(to)!
    const v: Vehicle = { id, type, color, from, to, t: 0, segLen: Math.hypot(b.x - a.x, b.z - a.z), speed: 0, active: false, x: a.x, z: a.z, yaw: 0, rx: a.x, rz: a.z, ryaw: 0, route: null, routeIdx: 0, dwell: 0, atStop: null, parkSlot: -1, waitTime: 0 }
    this.place(v)
    v.rx = v.x
    v.rz = v.z
    v.ryaw = v.yaw
    return v
  }

  private place(v: Vehicle) {
    const a = this.g.get(v.from)!
    const b = this.g.get(v.to)!
    const dx = b.x - a.x
    const dz = b.z - a.z
    const l = Math.hypot(dx, dz) || 1
    const k = v.t / l
    // keep left: left normal = (dz, -dx)
    v.x = a.x + dx * k + (dz / l) * LANE_OFFSET
    v.z = a.z + dz * k + (-dx / l) * LANE_OFFSET
    v.yaw = Math.atan2(dx, dz)
  }

  /** Junction signal: true if the axis of travel has green. Phases derive from the shared clock. */
  signalGreen(junction: string, alongZ: boolean, simSeconds: number) {
    if (!this.signalSet.has(junction)) return true
    const n = this.g.get(junction)!
    const offset = ((n.x + n.z) / 40) * 2.5
    const t = (((simSeconds + offset) % 24) + 24) % 24
    // 0–10 NS green, 10–12 amber, 12–22 EW green, 22–24 amber
    return alongZ ? t < 10 : t >= 12 && t < 22
  }

  signalState(junction: string, simSeconds: number): 'ns' | 'ew' | 'amber' {
    const n = this.g.get(junction)
    if (!n) return 'ns'
    const offset = ((n.x + n.z) / 40) * 2.5
    const t = (((simSeconds + offset) % 24) + 24) % 24
    return t < 10 ? 'ns' : t < 12 ? 'amber' : t < 22 ? 'ew' : 'amber'
  }

  private laneKey(v: Vehicle) {
    return `${v.from}>${v.to}`
  }

  private chooseNext(v: Vehicle, node: NavNode): string {
    const opts = node.neighbors.filter((n) => n !== v.from && !this.g.isClosed(node.id, n))
    if (!opts.length) {
      return node.neighbors.find((n) => !this.g.isClosed(node.id, n)) ?? v.from
    }
    // Prefer going straight
    const from = this.g.get(v.from)!
    const dirX = Math.sign(node.x - from.x)
    const dirZ = Math.sign(node.z - from.z)
    const straight = opts.find((o) => {
      const n = this.g.get(o)!
      return Math.sign(n.x - node.x) === dirX && Math.sign(n.z - node.z) === dirZ
    })
    // Stay inside the city's main grid; avoid the outermost ring most of the time
    const inner = opts.filter((o) => {
      const n = this.g.get(o)!
      return Math.abs(n.x) < 120 && Math.abs(n.z) < 120
    })
    if (straight && this.rng.chance(0.55)) return straight
    return this.rng.pick(inner.length ? inner : opts)
  }

  update(
    dt: number,
    ctx: {
      simSeconds: number
      hour: number
      weatherFactor: number
      festivalFactor: number
      pedestrianNear: (x: number, z: number, r: number) => boolean
      playerNear: Waypoint | null
    },
  ) {
    // Rush-hour density: more vehicles active at 8–10 and 17–20, few at night
    const h = ctx.hour
    const rush = (h >= 8 && h < 10.5) || (h >= 17 && h < 20.5)
    const night = h >= 22 || h < 5.5
    this.density = (night ? 0.3 : rush ? 1 : 0.7) * (ctx.weatherFactor < 0.7 ? 0.85 : 1)
    const target = Math.min(this.maxActive, Math.round((this.vehicles.length - 2) * this.density))
    let activeCount = 0
    for (const v of this.vehicles) if (v.active && v.type !== 'bus') activeCount++
    // Gradually activate / park one vehicle per frame to match target
    if (activeCount < target) this.unpark()
    else if (activeCount > target + 1) this.parkOne()

    this.lanes.clear()
    for (const v of this.vehicles) {
      if (!v.active) continue
      const k = this.laneKey(v)
      let arr = this.lanes.get(k)
      if (!arr) this.lanes.set(k, (arr = []))
      arr.push(v)
    }
    let stopped = 0
    let active = 0
    const congestion = rush ? 0.8 : 1
    for (const v of this.vehicles) {
      if (!v.active) continue
      active++
      const spec = VEHICLE_SPECS[v.type]
      let desired = spec.speed * ctx.weatherFactor * congestion * (v.type === 'bus' ? 1 : ctx.festivalFactor)
      // Bus dwell at stops
      if (v.dwell > 0) {
        v.dwell -= dt
        desired = 0
        if (v.dwell <= 0) v.atStop = null
      }
      // Leader spacing on same lane
      const lane = this.lanes.get(this.laneKey(v))!
      let gap = Infinity
      for (const o of lane) if (o !== v && o.t > v.t) gap = Math.min(gap, o.t - v.t - VEHICLE_SPECS[o.type].length)
      const remaining = v.segLen - v.t
      // Look into the next lane if close to the end
      if (remaining < 6) {
        const node = this.g.get(v.to)!
        // Signal check
        const alongZ = Math.abs(this.g.get(v.from)!.x - node.x) < 0.1
        if (!this.signalGreen(v.to, alongZ, ctx.simSeconds) && remaining > 1.2 && remaining < 6.5) gap = Math.min(gap, remaining - 1.5)
      }
      if (gap < 2) desired = 0
      else if (gap < 7) desired *= (gap - 2) / 5
      // Yield to pedestrians crossing just ahead
      const aheadX = v.x + Math.sin(v.yaw) * 3
      const aheadZ = v.z + Math.cos(v.yaw) * 3
      if (ctx.pedestrianNear(aheadX, aheadZ, 1.6)) desired = 0
      if (ctx.playerNear && (ctx.playerNear.x - aheadX) ** 2 + (ctx.playerNear.z - aheadZ) ** 2 < 2.6 * 2.6) desired = 0
      // Accelerate / brake
      v.speed += Math.max(-14 * dt, Math.min(4 * dt, desired - v.speed))
      if (v.speed < 0.05) {
        stopped++
        v.waitTime += dt
      } else v.waitTime = 0
      // Deadlock breaker: after waiting very long, nudge forward
      if (v.waitTime > 14 && gap > 0.5) v.speed = 1.5
      v.t += v.speed * dt
      if (v.t >= v.segLen) {
        const node = this.g.get(v.to)!
        let next: string
        if (v.route) {
          v.routeIdx = (v.routeIdx + 1) % v.route.length
          next = v.route[v.routeIdx]
          const stop = BUS_STOPS.find((s) => s.node === node.id)
          if (stop) {
            v.dwell = 5
            v.atStop = stop.id
          }
        } else next = this.chooseNext(v, node)
        v.t -= v.segLen
        v.from = node.id
        v.to = next
        const nn = this.g.get(next)!
        v.segLen = Math.hypot(nn.x - node.x, nn.z - node.z)
        if (v.atStop) v.t = 0
      }
      // Closed edge mid-segment: turn around
      if (this.g.isClosed(v.from, v.to) && !v.route) {
        const f = v.from
        v.from = v.to
        v.to = f
        v.t = Math.max(0, v.segLen - v.t)
      }
      this.place(v)
      const k = Math.min(1, dt * 8)
      v.rx += (v.x - v.rx) * k
      v.rz += (v.z - v.rz) * k
      let dy = (v.yaw - v.ryaw) % (Math.PI * 2)
      if (dy > Math.PI) dy -= Math.PI * 2
      if (dy < -Math.PI) dy += Math.PI * 2
      v.ryaw += dy * Math.min(1, dt * 7)
    }
    this.stats.active = active
    this.stats.stopped = stopped
    this.stats.parked = this.vehicles.length - active
  }

  private parkOne() {
    const free = this.parking.findIndex((p) => p.taken < 0)
    if (free < 0) return
    const v = this.vehicles.find((x) => x.active && x.type !== 'bus' && x.type !== 'bicycle' && this.rng.chance(0.2))
    if (!v) return
    v.active = false
    v.parkSlot = free
    const p = this.parking[free]
    p.taken = v.id
    v.x = v.rx = p.x
    v.z = v.rz = p.z
    v.yaw = v.ryaw = p.yaw
    v.speed = 0
  }

  private unpark() {
    const v = this.vehicles.find((x) => !x.active)
    if (!v) return
    if (v.parkSlot >= 0) this.parking[v.parkSlot].taken = -1
    v.parkSlot = -1
    // Re-enter traffic at the road node nearest its bay
    const n = this.g.nearest(v.x, v.z)
    const nb = n.neighbors.find((x) => !this.g.isClosed(n.id, x)) ?? n.neighbors[0]
    v.from = n.id
    v.to = nb
    const b = this.g.get(nb)!
    v.segLen = Math.hypot(b.x - n.x, b.z - n.z)
    v.t = 0
    v.active = true
    this.place(v)
  }

  /** Bus API for passengers */
  busAtStop(stopId: string): number {
    const v = this.vehicles.find((x) => x.type === 'bus' && x.atStop === stopId && x.dwell > 0.5)
    return v ? v.id : -1
  }
  busPosition(id: number): Waypoint | null {
    const v = this.vehicles.find((x) => x.id === id)
    return v ? { x: v.rx, z: v.rz } : null
  }
  busReady(id: number, stopId: string) {
    const v = this.vehicles.find((x) => x.id === id)
    return !!v && v.atStop === stopId && v.dwell > 0
  }

  /** Ensure vehicles never sit inside a newly closed segment. */
  applyClosures() {
    for (const v of this.vehicles) if (v.active && !v.route && this.g.isClosed(v.from, v.to)) this.unparkAt(v)
  }
  private unparkAt(v: Vehicle) {
    const f = v.from
    v.from = v.to
    v.to = f
    v.t = 0
  }

  get roads() {
    return ROADS
  }

  dispose() {
    this.vehicles = []
    this.lanes.clear()
    this.parking = []
  }
}
