import { Rng } from '@/utils/rng'
import { LOCATION_BY_ID, BUILDINGS, entranceOf, nodeId, blockCenter, SIGNAL_JUNCTIONS } from '@/game/world/cityLayout'
import { spotAt, isOpenLocation } from '@/game/world/locationSpots'
import { stepPath, type Mover } from '@/game/navigation/MovementController'
import { SPEED, type Pathfinder, type Waypoint } from '@/game/navigation/Pathfinding'
import type { Bi } from '@/game/core/types'

export type NPCRole =
  | 'child'
  | 'student'
  | 'parent'
  | 'elderly'
  | 'office'
  | 'shopkeeper'
  | 'vendor'
  | 'trafficPolice'
  | 'construction'
  | 'hospitalStaff'
  | 'busDriver'
  | 'delivery'

export const ROLE_LABEL: Record<NPCRole, Bi> = {
  child: { ta: 'குழந்தை', en: 'Child' },
  student: { ta: 'மாணவர்', en: 'Student' },
  parent: { ta: 'பெற்றோர்', en: 'Parent' },
  elderly: { ta: 'முதியவர்', en: 'Elder' },
  office: { ta: 'அலுவலர்', en: 'Office worker' },
  shopkeeper: { ta: 'கடைக்காரர்', en: 'Shopkeeper' },
  vendor: { ta: 'தெரு வியாபாரி', en: 'Street vendor' },
  trafficPolice: { ta: 'போக்குவரத்துக் காவலர்', en: 'Traffic police' },
  construction: { ta: 'கட்டுமானத் தொழிலாளி', en: 'Construction worker' },
  hospitalStaff: { ta: 'மருத்துவமனை ஊழியர்', en: 'Hospital staff' },
  busDriver: { ta: 'பேருந்து ஓட்டுநர்', en: 'Bus driver' },
  delivery: { ta: 'டெலிவரி ரைடர்', en: 'Delivery rider' },
}

export type NPCState = 'walk' | 'idle' | 'work' | 'celebrate' | 'react' | 'indoor' | 'talk'
export type Tier = 0 | 1 | 2 // near, mid, far

export interface NPC extends Mover {
  id: number
  role: NPCRole
  state: NPCState
  tier: Tier
  /** game minutes left in current activity */
  timer: number
  home: { door: Waypoint; node: string }
  work: string | null
  goal: string
  umbrella: boolean
  female: boolean
  height: number
  skin: string
  top: string
  bottom: string
  hair: string
  speedMul: number
  reactUntil: number
  reactCooldown: number
  faceYaw: number | null
  visible: boolean
  accum: number
  needsPath: { kind: 'loc'; id: string } | { kind: 'home' } | { kind: 'point'; x: number; z: number } | null
}

const SKINS = ['#8d5a3b', '#a86b48', '#b9784f', '#c68863', '#7a4a2e', '#9b6141', '#b37a55']
const TOPS = ['#e63946', '#f1faee', '#a8dadc', '#457b9d', '#ffb703', '#fb8500', '#8ecae6', '#2a9d8f', '#e9c46a', '#f4a261', '#9d4edd', '#06d6a0', '#ef476f', '#118ab2']
const BOTTOMS = ['#264653', '#1d3557', '#3d405b', '#f1faee', '#6d597a', '#2b2d42', '#fefae0', '#7f5539']
const HAIR = ['#1b1210', '#120c0a', '#2b2b2b', '#3b2a20', '#d9d9d9']

const ROLE_MIX: [NPCRole, number][] = [
  ['child', 0.11],
  ['student', 0.12],
  ['parent', 0.14],
  ['elderly', 0.1],
  ['office', 0.13],
  ['shopkeeper', 0.08],
  ['vendor', 0.08],
  ['trafficPolice', 0.03],
  ['construction', 0.06],
  ['hospitalStaff', 0.06],
  ['busDriver', 0.03],
  ['delivery', 0.06],
]

/** Generic residential doors for NPC homes. */
function genericHomes() {
  const out: { door: Waypoint; node: string }[] = []
  for (const b of BUILDINGS) {
    if (b.locationId || b.district !== 'residential' || b.style === 'tree') continue
    const [, si, sj, sq] = b.id.split('_')
    const i = +si
    const j = +sj
    const q = +sq
    const c = blockCenter(i, j)
    const north = q < 2
    out.push({ door: { x: b.x, z: c.z + (north ? -14.6 : 14.6) }, node: nodeId(c.x, c.z + (north ? -20 : 20)) })
  }
  return out
}


interface Plan {
  goal: string
  state: NPCState
  minutes: number
}

/**
 * Supporting population. One centralised update loop for all NPCs with distance-based
 * level of detail: near NPCs update every frame, mid every 3rd frame, far every 10th.
 * Indoor NPCs only tick their timers. Path requests are rate-limited per frame.
 */
export class NPCManager {
  npcs: NPC[] = []
  private rng: Rng
  private pf: Pathfinder
  private frame = 0
  private homes = genericHomes()
  private pathBudget = 0
  private grid = new Map<number, NPC[]>()
  static readonly MAX_PATHS_PER_FRAME = 6
  stats = { near: 0, mid: 0, far: 0, indoor: 0, updated: 0 }

  constructor(seed: number, pf: Pathfinder, count: number, hour: number) {
    this.rng = new Rng(seed ^ 0x51ed27)
    this.pf = pf
    this.setCount(count, hour)
  }

  setCount(count: number, hour = 9) {
    while (this.npcs.length > count) this.npcs.pop()
    while (this.npcs.length < count) this.npcs.push(this.spawn(this.npcs.length, hour))
  }

  private pickRole(): NPCRole {
    let r = this.rng.next()
    for (const [role, w] of ROLE_MIX) {
      r -= w
      if (r <= 0) return role
    }
    return 'parent'
  }

  private spawn(id: number, hour: number): NPC {
    const rng = this.rng
    const role = this.pickRole()
    const home = rng.pick(this.homes)
    const work = this.workFor(role)
    const child = role === 'child'
    const npc: NPC = {
      id,
      role,
      x: home.door.x,
      z: home.door.z,
      yaw: rng.range(0, 6.28),
      path: null,
      pathIdx: 0,
      stride: rng.range(0, 10),
      moving: false,
      state: 'idle',
      tier: 2,
      timer: rng.range(0, 30),
      home,
      work,
      goal: 'home',
      umbrella: false,
      female: rng.chance(0.5),
      height: child ? rng.range(0.55, 0.7) : role === 'elderly' ? rng.range(0.85, 0.95) : rng.range(0.92, 1.06),
      skin: rng.pick(SKINS),
      top: role === 'trafficPolice' ? '#f2f2f2' : role === 'hospitalStaff' ? '#d8f3ff' : role === 'construction' ? '#ff8800' : role === 'delivery' ? rng.pick(['#ef476f', '#ffb703', '#06d6a0']) : rng.pick(TOPS),
      bottom: role === 'trafficPolice' ? '#5a4632' : role === 'child' ? rng.pick(['#1d3557', '#6a4c93']) : rng.pick(BOTTOMS),
      hair: role === 'elderly' ? '#dcdcdc' : rng.pick(HAIR.slice(0, 4)),
      speedMul: child ? 1.15 : role === 'elderly' ? 0.7 : role === 'delivery' ? 1.3 : rng.range(0.9, 1.1),
      reactUntil: 0,
      reactCooldown: 0,
      faceYaw: null,
      visible: true,
      accum: 0,
      needsPath: null,
    }
    // Place in the world according to the current hour so the city is alive immediately.
    const plan = this.plan(npc, hour, false, [], false)
    npc.goal = plan.goal
    npc.state = plan.state === 'walk' ? 'idle' : plan.state
    npc.timer = rng.range(5, plan.minutes)
    const p = this.goalPoint(npc, plan.goal)
    npc.x = p.x
    npc.z = p.z
    if (plan.state === 'indoor') npc.visible = false
    return npc
  }

  private workFor(role: NPCRole): string | null {
    const r = this.rng
    switch (role) {
      case 'child':
        return 'school'
      case 'student':
        return 'college'
      case 'office':
        return r.pick(['office', 'office', 'mall'])
      case 'shopkeeper':
        return r.pick(['grocery', 'fruitshop', 'boutique', 'mall', 'pharmacy', 'mess', 'cafe'])
      case 'vendor':
        return r.pick(['market', 'market', 'temple', 'busstand', 'railway'])
      case 'construction':
        return 'construction'
      case 'hospitalStaff':
        return 'hospital'
      case 'busDriver':
        return 'busstand'
      case 'trafficPolice':
        return `junction:${r.pick(SIGNAL_JUNCTIONS)}`
      default:
        return null
    }
  }

  /** Decide what an NPC should do now, given role, hour, weather and festivals. */
  plan(n: NPC, hour: number, raining: boolean, hotspots: { location: string; weight: number }[], heavyRain: boolean): Plan {
    const r = this.rng
    const night = hour >= 22 || hour < 5.5
    if (night) return { goal: 'home', state: 'indoor', minutes: r.range(60, 180) }
    // Festival/event pull
    for (const h of hotspots) {
      if (r.chance(h.weight * 0.6) && LOCATION_BY_ID[h.location] && !heavyRain) return { goal: h.location, state: 'celebrate', minutes: r.range(40, 120) }
    }
    if (heavyRain && r.chance(0.45)) return { goal: r.pick(['teashop', 'busstand', 'mall', 'home']), state: 'idle', minutes: r.range(30, 90) }
    const w = n.work
    const inShift = (a: number, b: number) => hour >= a && hour < b
    switch (n.role) {
      case 'child':
        if (inShift(8, 15.5) && !raining) return { goal: 'school', state: 'indoor', minutes: 60 }
        if (inShift(8, 15.5)) return { goal: 'school', state: 'indoor', minutes: 60 }
        if (inShift(15.5, 18.5) && !raining) return { goal: r.pick(['playground', 'park', 'playground']), state: 'celebrate', minutes: r.range(30, 70) }
        break
      case 'student':
        if (inShift(9, 16)) return { goal: 'college', state: r.chance(0.6) ? 'indoor' : 'idle', minutes: r.range(40, 90) }
        if (inShift(16, 21)) return { goal: r.pick(['teashop', 'cinema', 'mall', 'cafe', 'playground']), state: 'talk', minutes: r.range(30, 80) }
        break
      case 'parent':
        if (inShift(6.5, 9.5)) return { goal: r.pick(['market', 'temple', 'grocery', 'school']), state: 'idle', minutes: r.range(20, 50) }
        if (inShift(16.5, 19.5)) return { goal: r.pick(['park', 'temple', 'market', 'fruitshop', 'mall']), state: 'idle', minutes: r.range(30, 60) }
        break
      case 'elderly':
        if (inShift(5.5, 8)) return { goal: r.pick(['park', 'temple']), state: 'idle', minutes: r.range(30, 60) }
        if (inShift(8, 10)) return { goal: 'teashop', state: 'talk', minutes: r.range(30, 60) }
        if (inShift(16, 18.5)) return { goal: r.pick(['temple', 'park']), state: 'talk', minutes: r.range(30, 60) }
        break
      case 'office':
        if (inShift(9, 18)) return { goal: w!, state: 'indoor', minutes: r.range(60, 120) }
        if (inShift(18, 20.5)) return { goal: r.pick(['mall', 'cafe', 'teashop', 'mess']), state: 'talk', minutes: r.range(25, 60) }
        break
      case 'shopkeeper':
        if (inShift(8, 21.5)) return { goal: w!, state: isOpenLocation(w!) || !LOCATION_BY_ID[w!].indoor ? 'work' : r.chance(0.5) ? 'indoor' : 'work', minutes: r.range(60, 140) }
        break
      case 'vendor':
        if (inShift(6, 20.5)) return { goal: w!, state: 'work', minutes: r.range(60, 140) }
        break
      case 'trafficPolice':
        if (inShift(7, 21)) return { goal: w!, state: 'work', minutes: r.range(90, 180) }
        break
      case 'construction':
        if (inShift(8, 17) && !heavyRain) return { goal: 'construction', state: 'work', minutes: r.range(60, 140) }
        break
      case 'hospitalStaff':
        if (inShift(7, 19)) return { goal: 'hospital', state: r.chance(0.7) ? 'indoor' : 'idle', minutes: r.range(60, 120) }
        break
      case 'busDriver':
        if (inShift(6, 21)) return { goal: 'busstand', state: 'work', minutes: r.range(60, 120) }
        break
      case 'delivery':
        if (inShift(9, 22)) return { goal: r.pick(['mess', 'mall', 'office', 'home_priya', 'home_kavitha', 'cafe', 'grocery', 'home_raju']), state: 'idle', minutes: r.range(5, 15) }
        break
    }
    // Free time: wander or stay home
    if (r.chance(0.45)) return { goal: 'home', state: 'indoor', minutes: r.range(40, 120) }
    return { goal: r.pick(['market', 'park', 'temple', 'teashop', 'fruitshop', 'busstand', 'mall']), state: r.chance(0.5) ? 'idle' : 'talk', minutes: r.range(20, 60) }
  }

  private goalPoint(n: NPC, goal: string): Waypoint {
    if (goal === 'home') return n.home.door
    if (goal.startsWith('junction:')) {
      const [, , sx, sz] = goal.split(/[:_]/)
      return { x: +sx + 5.2, z: +sz + 5.2 }
    }
    const loc = LOCATION_BY_ID[goal]
    const sp = spotAt(loc, n.id, this.rng)
    return { x: sp.x, z: sp.z }
  }

  /** Main update. `focus` = camera / player position for LOD. */
  update(
    dt: number,
    gameMinutes: number,
    focus: Waypoint,
    ctx: { hour: number; raining: boolean; heavyRain: boolean; hot: boolean; hotspots: { location: string; weight: number }[]; player: Waypoint | null; simTime: number },
  ) {
    this.frame++
    this.pathBudget = NPCManager.MAX_PATHS_PER_FRAME
    const st = this.stats
    st.near = st.mid = st.far = st.indoor = st.updated = 0
    this.grid.clear()
    for (const n of this.npcs) {
      const d2 = (n.x - focus.x) ** 2 + (n.z - focus.z) ** 2
      n.tier = d2 < 40 * 40 ? 0 : d2 < 90 * 90 ? 1 : 2
      if (!n.visible) st.indoor++
      else if (n.tier === 0) st.near++
      else if (n.tier === 1) st.mid++
      else st.far++
      if (n.visible && n.tier === 0) {
        const k = cellKey(n.x, n.z)
        let arr = this.grid.get(k)
        if (!arr) this.grid.set(k, (arr = []))
        arr.push(n)
      }
    }
    for (const n of this.npcs) {
      const interval = !n.visible ? 20 : n.tier === 0 ? 1 : n.tier === 1 ? 3 : 10
      n.accum += dt
      if ((this.frame + n.id) % interval !== 0) continue
      const stepDt = n.accum
      const stepMin = gameMinutes * (stepDt / Math.max(dt, 1e-6))
      n.accum = 0
      st.updated++
      this.updateOne(n, stepDt, stepMin, ctx)
    }
  }

  private updateOne(
    n: NPC,
    dt: number,
    minutes: number,
    ctx: { hour: number; raining: boolean; heavyRain: boolean; hot: boolean; hotspots: { location: string; weight: number }[]; player: Waypoint | null; simTime: number },
  ) {
    n.timer -= minutes
    n.reactCooldown -= dt
    // Pending path request (rate-limited)
    if (n.needsPath) {
      if (this.pathBudget <= 0) return
      this.pathBudget--
      const req = n.needsPath
      n.needsPath = null
      const target = req.kind === 'home' ? n.home.door : req.kind === 'point' ? { x: req.x, z: req.z } : this.goalPoint(n, req.id)
      const r = this.pf.route(n.x, n.z, target, 'walk')
      if (r) {
        n.path = r.points.slice(1)
        n.pathIdx = 0
        n.visible = true
        n.state = 'walk'
      }
      return
    }
    if (n.state === 'walk') {
      const speed = SPEED.walk * n.speedMul * (ctx.raining ? 1.25 : ctx.hot ? 0.85 : 1)
      n.umbrella = ctx.raining && n.role !== 'child' ? n.id % 10 < 7 : false
      if (n.tier === 0) this.separate(n, dt)
      const arrived = stepPath(n, speed, dt)
      if (arrived) {
        n.path = null
        const plan = this.pendingPlan.get(n.id)
        this.pendingPlan.delete(n.id)
        n.state = plan?.state ?? 'idle'
        if (n.state === 'indoor') n.visible = false
        if (n.state !== 'indoor') n.yaw += Math.PI
      }
      return
    }
    // Reactions to the player
    if (ctx.player && n.visible && n.tier === 0 && n.reactCooldown <= 0 && (n.state === 'idle' || n.state === 'talk')) {
      const d2 = (n.x - ctx.player.x) ** 2 + (n.z - ctx.player.z) ** 2
      if (d2 < 3.2 * 3.2) {
        n.state = 'react'
        n.reactUntil = ctx.simTime + 2.2
        n.reactCooldown = 25
        n.faceYaw = Math.atan2(ctx.player.x - n.x, ctx.player.z - n.z)
      }
    }
    if (n.state === 'react') {
      if (n.faceYaw !== null) n.yaw += (((n.faceYaw - n.yaw + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 8)
      if (ctx.simTime > n.reactUntil) {
        n.state = 'idle'
        n.faceYaw = null
      }
      return
    }
    n.umbrella = false
    if (n.timer <= 0) {
      const plan = this.plan(n, ctx.hour, ctx.raining, ctx.hotspots, ctx.heavyRain)
      n.timer = plan.minutes
      if (plan.goal === n.goal && (n.state === plan.state || plan.state === 'indoor')) {
        if (plan.state === 'indoor' && n.visible && n.goal !== 'home' && LOCATION_BY_ID[n.goal]?.indoor === false) return
        return
      }
      n.goal = plan.goal
      this.pendingPlan.set(n.id, plan)
      if (!n.visible) {
        // leaving a building: appear at its door
        const door = plan.goal === 'home' ? n.home.door : null
        if (door) {
          n.x = door.x
          n.z = door.z
        }
      }
      n.needsPath = plan.goal === 'home' ? { kind: 'home' } : { kind: 'loc', id: plan.goal }
    }
  }

  private pendingPlan = new Map<number, Plan>()

  /** Cheap local avoidance between nearby NPCs (spatial hash, near tier only). */
  private separate(n: NPC, dt: number) {
    const cx = Math.floor(n.x / 4)
    const cz = Math.floor(n.z / 4)
    for (let ix = -1; ix <= 1; ix++)
      for (let iz = -1; iz <= 1; iz++) {
        const arr = this.grid.get((cx + ix) * 73856093 ^ ((cz + iz) * 19349663))
        if (!arr) continue
        for (const o of arr) {
          if (o === n) continue
          const dx = n.x - o.x
          const dz = n.z - o.z
          const d2 = dx * dx + dz * dz
          if (d2 > 0.0001 && d2 < 0.7 * 0.7) {
            const d = Math.sqrt(d2)
            const push = (0.7 - d) * 2 * dt
            n.x += (dx / d) * push
            n.z += (dz / d) * push
          }
        }
      }
  }

  nearest(x: number, z: number, maxDist: number): NPC | null {
    let best: NPC | null = null
    let bd = maxDist * maxDist
    for (const n of this.npcs) {
      if (!n.visible) continue
      const d = (n.x - x) ** 2 + (n.z - z) ** 2
      if (d < bd) {
        bd = d
        best = n
      }
    }
    return best
  }

  /** Visible NPCs within radius (used by traffic for pedestrian yielding). */
  anyNear(x: number, z: number, r: number): boolean {
    const cx = Math.floor(x / 4)
    const cz = Math.floor(z / 4)
    for (let ix = -1; ix <= 1; ix++)
      for (let iz = -1; iz <= 1; iz++) {
        const arr = this.grid.get((cx + ix) * 73856093 ^ ((cz + iz) * 19349663))
        if (!arr) continue
        for (const o of arr) if ((o.x - x) ** 2 + (o.z - z) ** 2 < r * r && o.moving) return true
      }
    return false
  }

  dispose() {
    this.npcs = []
    this.grid.clear()
    this.pendingPlan.clear()
  }
}

const cellKey = (x: number, z: number) => Math.floor(x / 4) * 73856093 ^ (Math.floor(z / 4) * 19349663)

export { entranceOf }
