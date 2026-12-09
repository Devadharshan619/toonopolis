import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { GeoBuilder, G, shade } from '@/game/rendering/geoUtils'
import type { BuildingSpec } from '@/game/world/cityLayout'
import { Rng } from '@/utils/rng'

/**
 * Procedural building generators. Each writes into shared GeoBuilders (opaque walls, glass windows)
 * in world space so the whole town merges into a handful of draw calls.
 */
export interface Builders {
  walls: GeoBuilder
  windows: GeoBuilder
  /** emissive bulbs (string lights, marquee) */
  glow: GeoBuilder
  signs: { id: string; w: number; h: number; x: number; y: number; z: number; yaw: number }[]
}

const rb = new Map<string, THREE.BufferGeometry>()
export function rbox(w: number, h: number, d: number, r = 0.25) {
  const k = `${w.toFixed(2)}|${h.toFixed(2)}|${d.toFixed(2)}|${r}`
  let g = rb.get(k)
  if (!g) rb.set(k, (g = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - 0.01, h / 2 - 0.01, d / 2 - 0.01))))
  return g
}

/** Local-to-world adder for a building with origin (x,z) and yaw. */
export class Local {
  private base = new THREE.Matrix4()
  private m = new THREE.Matrix4()
  private q = new THREE.Quaternion()
  private e = new THREE.Euler()
  private v = new THREE.Vector3()
  private s = new THREE.Vector3()
  readonly x: number
  readonly z: number
  readonly yaw: number
  constructor(x: number, z: number, yaw: number) {
    this.x = x
    this.z = z
    this.yaw = yaw
    this.base.makeRotationY(yaw).setPosition(x, 0, z)
  }
  add(gb: GeoBuilder, geo: THREE.BufferGeometry, color: string, pos: [number, number, number], rot: [number, number, number] = [0, 0, 0], scale: [number, number, number] | number = 1) {
    this.e.set(rot[0], rot[1], rot[2])
    this.q.setFromEuler(this.e)
    this.v.set(pos[0], pos[1], pos[2])
    if (typeof scale === 'number') this.s.setScalar(scale)
    else this.s.set(scale[0], scale[1], scale[2])
    this.m.compose(this.v, this.q, this.s).premultiply(this.base)
    gb.addMatrix(geo, color, this.m)
  }
  /** world position of a local point */
  world(lx: number, ly: number, lz: number) {
    const c = Math.cos(this.yaw)
    const s = Math.sin(this.yaw)
    return { x: this.x + lx * c + lz * s, y: ly, z: this.z - lx * s + lz * c }
  }
}

const WIN_LIT = '#ffe0a3'
const WIN_DARK = '#2f4357'

function windowGrid(L: Local, b: Builders, rng: Rng, w: number, d: number, y0: number, floors: number, floorH: number, cols: number, frame: string, sides = true) {
  const faces: [number, number, number, number][] = [[0, d / 2 + 0.03, w, 0]]
  if (sides) faces.push([Math.PI / 2, w / 2 + 0.03, d, 1], [-Math.PI / 2, w / 2 + 0.03, d, 1], [Math.PI, d / 2 + 0.03, w, 0])
  for (const [rot, off, span] of faces) {
    const n = Math.max(1, Math.round((cols * span) / w))
    for (let f = 0; f < floors; f++) {
      for (let i = 0; i < n; i++) {
        const lx = -span / 2 + (span / n) * (i + 0.5)
        const ly = y0 + f * floorH + floorH * 0.55
        const c = Math.cos(rot)
        const s = Math.sin(rot)
        // local face coords → building local
        const px = lx * c + off * s
        const pz = -lx * s + off * c
        L.add(b.windows, G.box, rng.chance(0.55) ? WIN_LIT : WIN_DARK, [px, ly, pz], [0, rot, 0], [Math.min(1.1, (span / n) * 0.55), floorH * 0.5, 0.05])
        L.add(b.walls, G.box, frame, [px, ly - floorH * 0.28, pz + 0.04 * c], [0, rot, 0], [Math.min(1.3, (span / n) * 0.62), 0.09, 0.14])
      }
    }
  }
}

function waterTank(L: Local, b: Builders, x: number, y: number, z: number) {
  L.add(b.walls, G.cyl, '#1f1f1f', [x, y + 0.55, z], [0, 0, 0], [0.55, 1.1, 0.55])
  L.add(b.walls, G.cyl, '#2d2d2d', [x, y + 1.15, z], [0, 0, 0], [0.3, 0.12, 0.3])
  L.add(b.walls, G.box, '#9e9e9e', [x, y + 0.02, z], [0, 0, 0], [1.4, 0.06, 1.4])
}

export function buildHouse(s: BuildingSpec, b: Builders) {
  const rng = new Rng(s.seed)
  const L = new Local(s.x, s.z, s.facing)
  const w = s.w * 0.86
  const d = s.d * 0.78
  const floors = s.h > 7 ? 2 : 1
  const fh = s.h / floors
  L.add(b.walls, G.box, shade(s.color, -0.25), [0, 0.2, 0], [0, 0, 0], [w + 0.4, 0.4, d + 0.4])
  L.add(b.walls, rbox(w, s.h, d, 0.3), s.color, [0, s.h / 2 + 0.2, 0])
  // floor band and parapet
  if (floors > 1) L.add(b.walls, G.box, shade(s.color, 0.12), [0, fh + 0.2, 0], [0, 0, 0], [w + 0.15, 0.22, d + 0.15])
  L.add(b.walls, G.box, shade(s.color, 0.15), [0, s.h + 0.35, 0], [0, 0, 0], [w + 0.2, 0.3, d + 0.2])
  L.add(b.walls, G.box, shade(s.color, -0.1), [0, s.h + 0.62, d / 2], [0, 0, 0], [w + 0.2, 0.25, 0.15])
  // door and porch
  L.add(b.walls, G.box, '#8a5a35', [-w * 0.18, 1.25, d / 2 + 0.03], [0, 0, 0], [1.1, 2.1, 0.08])
  L.add(b.walls, G.box, s.accent, [-w * 0.18, 2.42, d / 2 + 0.06], [0, 0, 0], [1.4, 0.18, 0.12])
  L.add(b.walls, G.box, '#bdbdbd', [-w * 0.18, 0.15, d / 2 + 0.6], [0, 0, 0], [1.8, 0.3, 1.2])
  // sunshade over windows
  L.add(b.walls, G.box, s.accent, [w * 0.22, 2.55, d / 2 + 0.35], [0.25, 0, 0], [w * 0.4, 0.08, 0.8])
  windowGrid(L, b, rng, w, d, 0.2, floors, fh, 2, '#ffffff')
  // balcony on 2-storey houses
  if (floors > 1) {
    L.add(b.walls, G.box, shade(s.color, -0.05), [0, fh + 0.3, d / 2 + 0.6], [0, 0, 0], [w * 0.6, 0.15, 1.2])
    for (let i = -3; i <= 3; i++) L.add(b.walls, G.box, '#f5f5f5', [i * w * 0.09, fh + 0.75, d / 2 + 1.15], [0, 0, 0], [0.06, 0.8, 0.06])
    L.add(b.walls, G.box, '#f5f5f5', [0, fh + 1.15, d / 2 + 1.15], [0, 0, 0], [w * 0.6, 0.08, 0.08])
  }
  waterTank(L, b, w * 0.25, s.h + 0.5, -d * 0.2)
  // compound wall with gate
  const cw = s.w * 0.98
  const cd = s.d * 0.98
  L.add(b.walls, G.box, shade(s.color, 0.05), [cw / 2 - 0.1, 0.5, 0], [0, 0, 0], [0.2, 1, cd])
  L.add(b.walls, G.box, shade(s.color, 0.05), [-cw / 2 + 0.1, 0.5, 0], [0, 0, 0], [0.2, 1, cd])
  L.add(b.walls, G.box, shade(s.color, 0.05), [cw * 0.28, 0.5, cd / 2 - 0.1], [0, 0, 0], [cw * 0.44, 1, 0.2])
  L.add(b.walls, G.box, shade(s.color, 0.05), [-cw * 0.4, 0.5, cd / 2 - 0.1], [0, 0, 0], [cw * 0.2, 1, 0.2])
  L.add(b.walls, G.box, '#3d3d3d', [-cw * 0.18, 0.6, cd / 2 - 0.1], [0, 0, 0], [1.8, 1.1, 0.05])
  // potted plant / tulsi maadam
  L.add(b.walls, G.box, '#c97b4a', [w * 0.32, 0.45, d / 2 + 1.3], [0, 0, 0], [0.5, 0.9, 0.5])
  L.add(b.walls, G.sphereLo, '#3f8f3a', [w * 0.32, 1.1, d / 2 + 1.3], [0, 0, 0], 0.35)
}

export function buildTraditional(s: BuildingSpec, b: Builders) {
  const rng = new Rng(s.seed)
  const L = new Local(s.x, s.z, s.facing)
  const w = s.w * 0.86
  const d = s.d * 0.7
  const h = 3.4
  L.add(b.walls, G.box, '#a1887f', [0, 0.3, 0.6], [0, 0, 0], [w + 0.6, 0.6, d + 1.8])
  L.add(b.walls, rbox(w, h, d, 0.2), s.color, [0, h / 2 + 0.6, 0])
  // thinnai veranda with pillars
  for (const sx of [-1, -0.33, 0.33, 1]) L.add(b.walls, G.cyl, '#f3e5c9', [sx * (w / 2 - 0.3), 2.1, d / 2 + 0.9], [0, 0, 0], [0.13, 3, 0.13])
  L.add(b.walls, G.box, '#d7ccc8', [-w * 0.3, 0.85, d / 2 + 0.45], [0, 0, 0], [w * 0.32, 0.5, 0.9])
  L.add(b.walls, G.box, '#d7ccc8', [w * 0.3, 0.85, d / 2 + 0.45], [0, 0, 0], [w * 0.32, 0.5, 0.9])
  // hipped clay-tile roof (with overhang over veranda)
  L.add(b.walls, G.cone4, s.roof, [0, h + 0.6 + 1.15, 0.45], [0, Math.PI / 4, 0], [w * 0.82, 2.3, (d + 2.2) * 0.82])
  for (let i = 0; i < 6; i++) L.add(b.walls, G.box, shade(s.roof, -0.08), [0, h + 0.75 + i * 0.32, d / 2 + 1.25 - i * 0.55], [0.62, 0, 0], [w * (1 - i * 0.14), 0.04, 0.05])
  // carved wooden door with kolam step
  L.add(b.walls, G.box, '#6d3f1f', [0, 1.8, d / 2 + 0.03], [0, 0, 0], [1.2, 2.3, 0.1])
  L.add(b.walls, G.box, '#d4a373', [0, 3.05, d / 2 + 0.05], [0, 0, 0], [1.5, 0.22, 0.12])
  L.add(b.walls, G.box, '#f5f5f5', [0, 0.62, d / 2 + 1.6], [0, 0, 0], [1.6, 0.02, 1.2])
  windowGrid(L, b, rng, w, d, 0.6, 1, h, 2, '#6d3f1f', false)
  // courtyard wall & tree
  L.add(b.walls, G.box, shade(s.color, -0.1), [s.w * 0.47, 0.6, -0.2], [0, 0, 0], [0.2, 1.2, s.d * 0.9])
  L.add(b.walls, G.box, shade(s.color, -0.1), [-s.w * 0.47, 0.6, -0.2], [0, 0, 0], [0.2, 1.2, s.d * 0.9])
}

export function buildApartment(s: BuildingSpec, b: Builders) {
  const rng = new Rng(s.seed)
  const L = new Local(s.x, s.z, s.facing)
  const w = s.w * 0.9
  const d = s.d * 0.85
  const floors = Math.max(3, Math.round(s.h / 3.2))
  const fh = s.h / floors
  L.add(b.walls, G.box, '#9e9e9e', [0, 0.15, 0], [0, 0, 0], [w + 0.6, 0.3, d + 0.6])
  L.add(b.walls, rbox(w, s.h, d, 0.4), s.color, [0, s.h / 2 + 0.3, 0])
  // stilt parking ground floor
  L.add(b.walls, G.box, '#5d5d5d', [0, fh * 0.45 + 0.3, d / 2 - 0.4], [0, 0, 0], [w * 0.8, fh * 0.9, 0.9])
  for (let f = 1; f < floors; f++) {
    const y = f * fh + 0.3
    L.add(b.walls, G.box, shade(s.color, 0.12), [0, y, 0], [0, 0, 0], [w + 0.12, 0.18, d + 0.12])
    // balconies
    for (const bx of [-w * 0.25, w * 0.25]) {
      L.add(b.walls, G.box, '#eeeeee', [bx, y + 0.05, d / 2 + 0.55], [0, 0, 0], [w * 0.36, 0.14, 1.1])
      L.add(b.walls, G.box, s.accent, [bx, y + 0.55, d / 2 + 1.08], [0, 0, 0], [w * 0.36, 0.9, 0.06])
    }
  }
  windowGrid(L, b, rng, w, d, fh + 0.3, floors - 1, fh, 3, '#ffffff')
  // vertical accent stripe & stair tower
  L.add(b.walls, G.box, s.accent, [w / 2 - 0.4, s.h / 2 + 0.3, d / 2 + 0.02], [0, 0, 0], [0.5, s.h, 0.05])
  L.add(b.walls, rbox(2.4, s.h + 1.6, 2.4, 0.2), shade(s.color, -0.08), [-w / 2 + 1.2, (s.h + 1.6) / 2 + 0.3, -d / 2 + 1.2])
  waterTank(L, b, w * 0.2, s.h + 0.3, 0)
  waterTank(L, b, w * -0.05, s.h + 0.3, -d * 0.2)
  L.add(b.walls, G.box, shade(s.color, 0.2), [0, s.h + 0.55, 0], [0, 0, 0], [w + 0.2, 0.5, d + 0.2])
}

export function buildShop(s: BuildingSpec, b: Builders, signId?: string) {
  const rng = new Rng(s.seed)
  const L = new Local(s.x, s.z, s.facing)
  const w = s.w * 0.92
  const d = s.d * 0.8
  L.add(b.walls, G.box, '#9e9e9e', [0, 0.15, 0.4], [0, 0, 0], [w + 0.4, 0.3, d + 1.2])
  L.add(b.walls, rbox(w, s.h, d, 0.25), s.color, [0, s.h / 2 + 0.3, 0])
  // open shopfront (dark interior + goods shelves)
  L.add(b.walls, G.box, '#2a1f1a', [0, 1.5, d / 2 - 0.05], [0, 0, 0], [w * 0.8, 2.4, 0.2])
  for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) L.add(b.walls, G.box, rng.pick(['#e63946', '#f1c40f', '#2ecc71', '#3498db', '#e67e22', '#ecf0f1']), [-w * 0.35 + k * w * 0.14, 0.7 + i * 0.6, d / 2 + 0.02], [0, 0, 0], [w * 0.1, 0.35, 0.08])
  // shutter rolled up
  L.add(b.walls, G.cyl, '#7f8c8d', [0, 2.85, d / 2 + 0.1], [0, 0, Math.PI / 2], [0.18, w * 0.82, 0.18])
  // striped awning
  const stripes = 7
  for (let i = 0; i < stripes; i++) L.add(b.walls, G.box, i % 2 ? '#ffffff' : s.accent, [-w * 0.42 + (w * 0.84 * (i + 0.5)) / stripes, 3.2, d / 2 + 0.8], [0.42, 0, 0], [(w * 0.84) / stripes + 0.01, 0.06, 1.7])
  L.add(b.walls, G.box, s.accent, [0, 2.85, d / 2 + 1.55], [0, 0, 0], [w * 0.86, 0.25, 0.05])
  // signboard frame + sign quad
  L.add(b.walls, G.box, '#333333', [0, 4.05, d / 2 + 0.08], [0, 0, 0], [w * 0.88, 1.2, 0.1])
  const p = L.world(0, 4.05, d / 2 + 0.15)
  if (signId) b.signs.push({ id: signId, w: w * 0.84, h: 1.1, x: p.x, y: p.y, z: p.z, yaw: s.facing })
  if (s.h > 6) windowGrid(L, b, rng, w, d, 4.7, Math.floor((s.h - 4.5) / 3) || 1, 3, 3, '#ffffff', false)
  L.add(b.walls, G.box, shade(s.color, 0.18), [0, s.h + 0.45, 0], [0, 0, 0], [w + 0.2, 0.3, d + 0.2])
  waterTank(L, b, -w * 0.25, s.h + 0.3, -d * 0.2)
}

export function buildTeaStall(s: BuildingSpec, b: Builders, signId?: string) {
  const L = new Local(s.x, s.z, s.facing)
  const w = s.w * 0.8
  const d = s.d * 0.55
  L.add(b.walls, G.box, '#a1887f', [0, 0.12, 0.8], [0, 0, 0], [w + 1.5, 0.24, d + 3])
  L.add(b.walls, rbox(w, 3, d, 0.15), s.color, [0, 1.62, -0.5])
  // counter with brass tea urn and glass jars
  L.add(b.walls, G.box, '#6d4c41', [0, 0.75, d / 2 - 0.1], [0, 0, 0], [w * 0.9, 1.1, 0.8])
  L.add(b.walls, G.cyl, '#d4a017', [-w * 0.25, 1.65, d / 2 - 0.1], [0, 0, 0], [0.32, 0.7, 0.32])
  L.add(b.walls, G.sphere, '#d4a017', [-w * 0.25, 2.05, d / 2 - 0.1], [0, 0, 0], [0.25, 0.15, 0.25])
  for (let i = 0; i < 4; i++) L.add(b.walls, G.cyl, '#cfe8ef', [w * 0.05 + i * 0.35, 1.45, d / 2 + 0.05], [0, 0, 0], [0.13, 0.32, 0.13])
  // hanging banana bunches
  for (let i = 0; i < 3; i++) L.add(b.walls, G.sphere, '#f4d03f', [w * 0.35 - i * 0.3, 2.45, d / 2 + 0.25], [0, 0, 0], [0.12, 0.28, 0.12])
  // sloped tin roof
  L.add(b.walls, G.box, '#4f6d7a', [0, 3.35, d / 2 + 0.2], [0.18, 0, 0], [w + 1.2, 0.08, d + 2.4])
  for (const sx of [-1, 1]) L.add(b.walls, G.cylLo, '#5d4037', [sx * (w / 2 + 0.45), 1.6, d / 2 + 1.3], [0, 0, 0], [0.08, 3.2, 0.08])
  // wooden benches
  L.add(b.walls, G.box, '#8d6e63', [0, 0.5, d / 2 + 2.2], [0, 0, 0], [w * 0.8, 0.1, 0.45])
  L.add(b.walls, G.box, '#5d4037', [-w * 0.35, 0.25, d / 2 + 2.2], [0, 0, 0], [0.1, 0.5, 0.4])
  L.add(b.walls, G.box, '#5d4037', [w * 0.35, 0.25, d / 2 + 2.2], [0, 0, 0], [0.1, 0.5, 0.4])
  L.add(b.walls, G.box, '#333', [0, 3.9, d / 2 + 0.05], [0, 0, 0], [w * 0.95, 0.85, 0.1])
  const p = L.world(0, 3.9, d / 2 + 0.12)
  if (signId) b.signs.push({ id: signId, w: w * 0.9, h: 0.78, x: p.x, y: p.y, z: p.z, yaw: s.facing })
}

export function buildOffice(s: BuildingSpec, b: Builders) {
  const rng = new Rng(s.seed)
  const L = new Local(s.x, s.z, s.facing)
  const w = s.w * 0.86
  const d = s.d * 0.86
  L.add(b.walls, G.box, '#b0bec5', [0, 0.15, 0], [0, 0, 0], [w + 0.8, 0.3, d + 0.8])
  L.add(b.walls, rbox(w, s.h, d, 0.6), '#dfe6eb', [0, s.h / 2 + 0.3, 0])
  const floors = Math.round(s.h / 3.4)
  for (let f = 0; f < floors; f++) for (const [rot, off] of [[0, d / 2], [Math.PI / 2, w / 2], [-Math.PI / 2, w / 2], [Math.PI, d / 2]] as const) {
    const c = Math.cos(rot)
    const sn = Math.sin(rot)
    L.add(b.windows, G.box, rng.chance(0.6) ? '#ffe9b5' : '#36536b', [off * sn, f * 3.4 + 2.1, off * c + 0.02 * c], [0, rot, 0], [(rot === 0 || rot === Math.PI ? w : d) * 0.86, 2.2, 0.06])
  }
  L.add(b.walls, G.box, s.accent, [0, 1.4, d / 2 + 1.2], [0, 0, 0], [w * 0.45, 0.15, 2.4])
  L.add(b.walls, G.box, '#90a4ae', [0, s.h + 0.6, 0], [0, 0, 0], [w * 0.5, 0.6, d * 0.5])
}
