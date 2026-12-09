import type { AnimState, CharacterId, Expression, TravelMode, Bi } from '@/game/core/types'
import { CHARACTERS, CHARACTER_BY_ID, currentScheduleEntry, type CharacterDef, type ScheduleEntry } from './characterDefinitions'
import { LOCATION_BY_ID, entranceOf } from '@/game/world/cityLayout'
import { spotAt, isOpenLocation } from '@/game/world/locationSpots'
import { stepPath, remainingLength, type Mover } from '@/game/navigation/MovementController'
import { SPEED, type Route, type Pathfinder, type Waypoint } from '@/game/navigation/Pathfinding'
import type { CollisionWorld } from '@/game/navigation/Collision'
import { clamp, dist } from '@/utils/math'

export interface InventoryItem {
  id: string
  name: Bi
  qty: number
}

export type BusPhase = 'none' | 'toStop' | 'waiting' | 'riding' | 'fromStop'

export interface CharacterState extends Mover {
  id: CharacterId
  def: CharacterDef
  anim: AnimState
  /** Animation override with expiry (real seconds remaining) */
  animOverride: { state: AnimState; time: number } | null
  expression: Expression
  route: Route | null
  travelMode: TravelMode
  destination: string | null
  locationId: string | null
  indoor: boolean
  activity: string
  activityLabel: Bi
  energy: number
  mood: number
  money: number
  inventory: InventoryItem[]
  controlled: boolean
  directed: boolean
  busPhase: BusPhase
  busId: number
  riding: 'auto' | 'scooter' | 'bus' | null
  props: { umbrella: boolean; cup: boolean; phone: boolean; newspaper: boolean; bat: boolean; shawl: boolean; sunglasses: boolean }
  action: { id: string; label: Bi; remaining: number; anim: AnimState; total: number } | null
  scheduleKey: string
  speech: { text: Bi | null; until: number }
  slot: number
  /** Total metres travelled (debug / tests) */
  travelled: number
  lastMeet: Record<string, number>
}

export interface CharacterEvents {
  arrived: (c: CharacterState, locationId: string | null) => void
}

/** Owns the ten main characters: state, autonomous schedule AI, player control and travel. */
export class CharacterManager {
  readonly list: CharacterState[]
  readonly byId: Record<CharacterId, CharacterState>
  private pf: Pathfinder
  private col: CollisionWorld
  onArrive: ((c: CharacterState, loc: string | null) => void) | null = null
  private tmp = { x: 0, z: 0 }

  constructor(pf: Pathfinder, col: CollisionWorld, weekday: number, hour: number) {
    this.pf = pf
    this.col = col
    this.list = CHARACTERS.map((def, i) => this.create(def, i, weekday, hour))
    this.byId = Object.fromEntries(this.list.map((c) => [c.id, c])) as Record<CharacterId, CharacterState>
  }

  private create(def: CharacterDef, slot: number, weekday: number, hour: number): CharacterState {
    const entry = currentScheduleEntry(def, weekday, hour)
    const loc = LOCATION_BY_ID[entry.location]
    const sp = spotAt(loc, slot)
    return {
      id: def.id,
      def,
      x: sp.x,
      z: sp.z,
      yaw: sp.yaw,
      path: null,
      pathIdx: 0,
      stride: 0,
      moving: false,
      anim: entry.anim === 'work' ? 'work' : 'idle',
      animOverride: null,
      expression: 'neutral',
      route: null,
      travelMode: 'walk',
      destination: null,
      locationId: loc.id,
      indoor: false,
      activity: entry.activity,
      activityLabel: entry.label,
      energy: 80,
      mood: 65 + def.traits.humor * 15,
      money: def.money,
      inventory: [],
      controlled: false,
      directed: false,
      busPhase: 'none',
      busId: -1,
      riding: null,
      props: { umbrella: false, cup: false, phone: false, newspaper: false, bat: false, shawl: false, sunglasses: false },
      action: null,
      scheduleKey: `${weekday}:${entry.at}`,
      speech: { text: null, until: 0 },
      slot,
      travelled: 0,
      lastMeet: {},
    }
  }

  get(id: CharacterId) {
    return this.byId[id]
  }

  setControlled(id: CharacterId | null) {
    for (const c of this.list) {
      const was = c.controlled
      c.controlled = c.id === id
      if (c.controlled && !was) {
        // Step out of any building / vehicle so the player can see and steer them.
        if (c.indoor) this.exitBuilding(c)
        if (c.busPhase !== 'none') this.cancelTravel(c)
        c.action = null
      }
      if (!c.controlled && was) c.scheduleKey = '' // let AI re-plan from current schedule
    }
  }

  exitBuilding(c: CharacterState) {
    c.indoor = false
    if (c.locationId) {
      const sp = spotAt(c.locationId, c.slot)
      c.x = sp.x
      c.z = sp.z
      c.yaw = sp.yaw
    }
  }

  /** Begin travel along a computed route. */
  travel(c: CharacterState, route: Route) {
    if (c.indoor) this.exitBuilding(c)
    c.action = null
    c.route = route
    c.travelMode = route.mode
    c.destination = route.destination
    c.locationId = null
    if (route.mode === 'bus' && route.busLegs) {
      c.busPhase = 'toStop'
      c.path = route.busLegs.walkToStop.slice(1)
    } else {
      c.busPhase = 'none'
      c.path = route.points.slice(1)
    }
    c.pathIdx = 0
    c.riding = route.mode === 'auto' ? (c.def.vehicle === 'scooter' ? 'scooter' : 'auto') : null
  }

  cancelTravel(c: CharacterState) {
    c.path = null
    c.route = null
    c.destination = null
    c.busPhase = 'none'
    c.busId = -1
    c.riding = null
    c.moving = false
  }

  /** Plan an autonomous trip to a location. Characters with vehicles ride for long trips. */
  goTo(c: CharacterState, locationId: string, mode?: TravelMode) {
    const loc = LOCATION_BY_ID[locationId]
    if (!loc) return false
    const e = entranceOf(loc)
    const d = dist(c.x, c.z, e.door.x, e.door.z)
    const m: TravelMode = mode ?? (c.def.vehicle && d > 45 ? 'auto' : 'walk')
    const r = this.pf.route(c.x, c.z, { locationId }, m)
    if (!r) return false
    // Append the standing spot so arrivals spread out
    const sp = spotAt(loc, c.slot)
    r.points.push({ x: sp.x, z: sp.z })
    if (r.busLegs) r.busLegs.walkFromStop.push({ x: sp.x, z: sp.z })
    this.travel(c, r)
    return true
  }

  /** Per-frame update. `busAt` lets bus riders query bus positions from the traffic engine. */
  update(
    dt: number,
    gameMinutes: number,
    ctx: {
      weekday: number
      hour: number
      raining: boolean
      heavyRain: boolean
      hot: boolean
      cold: boolean
      festivalMood: number
      simTime: number
      input: { x: number; z: number; run: boolean } | null
      bus: { boardAt(stopId: string): number; alightReady(busId: number, stopId: string): boolean; position(busId: number): Waypoint | null }
      directedSpeedScale: number
    },
  ) {
    for (const c of this.list) {
      // --- Stats --------------------------------------------------------
      const atHome = c.locationId === c.def.home && !c.moving
      const sleeping = atHome && (ctx.hour >= 22 || ctx.hour < 6)
      c.energy = clamp(c.energy + gameMinutes * (sleeping ? 0.14 : atHome ? 0.03 : c.moving ? -0.035 : -0.015), 0, 100)
      let moodTarget = 55 + c.def.traits.humor * 20 + ctx.festivalMood
      if (ctx.heavyRain) moodTarget += c.id === 'arun' ? 5 : c.id === 'raju' ? -15 : -6
      if (ctx.hot) moodTarget -= 6
      if (c.energy < 25) moodTarget -= 15
      c.mood = clamp(c.mood + (moodTarget - c.mood) * Math.min(1, gameMinutes * 0.004), 0, 100)
      if (c.locationId && c.locationId === c.def.work && !c.moving && c.def.wagePerHour > 0) c.money += (c.def.wagePerHour / 60) * gameMinutes

      // --- Props from weather ------------------------------------------
      const outdoorsMoving = c.moving && c.riding !== 'auto' && c.riding !== 'bus'
      c.props.umbrella = ctx.raining && outdoorsMoving && c.riding !== 'scooter'
      c.props.shawl = ctx.cold && (c.def.age > 50 || c.id === 'meena')
      c.props.sunglasses = ctx.hot && (c.id === 'priya' || c.id === 'bala' || c.id === 'raju')

      if (c.animOverride) {
        c.animOverride.time -= dt
        if (c.animOverride.time <= 0) c.animOverride = null
      }

      if (c.directed) continue

      // --- Timed interaction actions (player or AI) -------------------
      if (c.action) {
        c.action.remaining -= gameMinutes
        c.anim = c.action.anim
        if (c.action.remaining <= 0) c.action = null
        continue
      }

      // --- Player free-roam input ----------------------------------------
      if (c.controlled && ctx.input && (ctx.input.x !== 0 || ctx.input.z !== 0)) {
        if (c.path) this.cancelTravel(c)
        c.locationId = null
        const sp = (ctx.input.run ? SPEED.run : SPEED.walk) * c.def.appearance.gait.speed * 1.6
        const len = Math.hypot(ctx.input.x, ctx.input.z)
        const nx = ctx.input.x / len
        const nz = ctx.input.z / len
        const mag = Math.min(1, len)
        this.col.resolve(c.x, c.z, nx * sp * mag * dt, nz * sp * mag * dt, 0.45, this.tmp)
        const moved = Math.hypot(this.tmp.x - c.x, this.tmp.z - c.z)
        c.stride += moved
        c.travelled += moved
        c.x = this.tmp.x
        c.z = this.tmp.z
        c.yaw = lerpAngle(c.yaw, Math.atan2(nx, nz), Math.min(1, dt * 12))
        c.moving = moved > 1e-4
        c.anim = ctx.input.run && mag > 0.6 ? 'run' : 'walk'
        continue
      }

      // --- Travel --------------------------------------------------------
      if (c.busPhase === 'waiting') {
        c.anim = 'idle'
        c.moving = false
        const stop = c.route?.busLegs?.boardStop
        if (stop) {
          const bus = ctx.bus.boardAt(stop)
          if (bus >= 0) {
            c.busId = bus
            c.busPhase = 'riding'
            c.riding = 'bus'
          }
        }
        continue
      }
      if (c.busPhase === 'riding') {
        const p = ctx.bus.position(c.busId)
        if (p) {
          c.x = p.x
          c.z = p.z
        }
        c.moving = true
        c.anim = 'sit'
        const alight = c.route?.busLegs?.alightStop
        if (alight && ctx.bus.alightReady(c.busId, alight)) {
          c.busPhase = 'fromStop'
          c.riding = null
          c.path = c.route!.busLegs!.walkFromStop.slice()
          c.pathIdx = 0
        }
        continue
      }

      if (c.path) {
        const base = c.riding === 'auto' || c.riding === 'scooter' ? SPEED.auto : SPEED.walk * c.def.appearance.gait.speed * (ctx.raining ? 1.15 : 1)
        const playerBoost = c.controlled ? 1.6 : 1
        const before = c.stride
        const arrived = stepPath(c, base * playerBoost * ctx.directedSpeedScale, dt)
        c.travelled += c.stride - before
        c.anim = c.riding ? 'sit' : 'walk'
        if (arrived) {
          if (c.busPhase === 'toStop') {
            c.busPhase = 'waiting'
            c.path = null
            continue
          }
          const dest = c.destination
          this.cancelTravel(c)
          c.locationId = dest
          if (dest) {
            const loc = LOCATION_BY_ID[dest]
            const sp = spotAt(loc, c.slot)
            c.yaw = sp.yaw
            if (!c.controlled && loc.indoor && !isOpenLocation(dest)) c.indoor = true
          }
          this.onArrive?.(c, dest)
        }
        continue
      }

      // --- Idle at location / schedule AI ----------------------------------
      c.moving = false
      if (c.controlled) {
        if (!c.animOverride) c.anim = 'idle'
        continue
      }
      const entry = this.effectiveEntry(c, ctx)
      const key = `${ctx.weekday}:${entry.at}:${entry.location}`
      if (key !== c.scheduleKey) {
        c.scheduleKey = key
        c.activity = entry.activity
        c.activityLabel = entry.label
        if (c.locationId !== entry.location) {
          c.indoor = false
          if (!this.goTo(c, entry.location)) c.locationId = entry.location
        }
      }
      if (!c.path && !c.animOverride) c.anim = entry.anim === 'work' ? 'work' : entry.anim === 'sit' ? 'sit' : entry.anim === 'talk' ? 'talk' : entry.anim === 'drink' ? 'drink' : entry.anim === 'eat' ? 'eat' : 'idle'
      c.props.cup = c.anim === 'drink'
      c.props.newspaper = c.id === 'raman' && entry.activity === 'newspaper'
      c.props.bat = entry.activity === 'cricket'
    }
  }

  /** Weather-aware schedule: rain cancels outdoor plans; festivals pull people to celebrations. */
  effectiveEntry(c: CharacterState, ctx: { weekday: number; hour: number; heavyRain: boolean }): ScheduleEntry {
    const entry = currentScheduleEntry(c.def, ctx.weekday, ctx.hour)
    if (ctx.heavyRain && (entry.location === 'park' || entry.location === 'playground')) {
      return { ...entry, location: c.def.favourites.includes('teashop') ? 'teashop' : c.def.home, activity: 'rain-shelter', anim: 'talk', label: { ta: 'மழையால் ஒதுக்கம்', en: 'Sheltering from the rain' } }
    }
    return entry
  }

  /** Begin a timed interaction (drink tea, pray, shop…). */
  startAction(c: CharacterState, a: { id: string; label: Bi; minutes: number; anim: AnimState }) {
    c.action = { id: a.id, label: a.label, remaining: a.minutes, total: a.minutes, anim: a.anim }
    c.anim = a.anim
  }

  /** Remaining distance & ETA (game minutes) for the HUD. */
  travelProgress(c: CharacterState) {
    if (!c.route) return null
    if (c.busPhase === 'waiting') return { remaining: c.route.length, eta: c.route.etaMinutes, progress: 0.25, phase: c.busPhase }
    const rem = c.busPhase === 'riding' ? c.route.length * 0.5 : remainingLength(c)
    const total = c.route.length || 1
    const speed = c.riding === 'auto' || c.riding === 'scooter' ? SPEED.auto : SPEED.walk * (c.controlled ? 1.6 : 1)
    return { remaining: rem, eta: rem / speed, progress: clamp(1 - rem / total, 0, 1), phase: c.busPhase }
  }

  dispose() {
    for (const c of this.list) {
      c.path = null
      c.route = null
      c.inventory = []
    }
    this.onArrive = null
  }
}

function lerpAngle(a: number, b: number, t: number) {
  let d = (b - a) % (Math.PI * 2)
  if (d > Math.PI) d -= Math.PI * 2
  if (d < -Math.PI) d += Math.PI * 2
  return a + d * t
}

export { CHARACTER_BY_ID }
