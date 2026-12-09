import { G, shade } from '@/game/rendering/geoUtils'
import type { BuildingSpec } from '@/game/world/cityLayout'
import { Local, rbox, type Builders } from './BuildingManager'
import { Rng } from '@/utils/rng'
import * as THREE from 'three'

const GOPURAM_COLORS = ['#e94f37', '#f6c90e', '#1b998b', '#3f88c5', '#f49d37', '#d7263d', '#8e44ad', '#2ecc71']
const halfCyl = new THREE.CylinderGeometry(1, 1, 1, 16, 1, false, 0, Math.PI)

function signAt(b: Builders, L: Local, id: string, w: number, h: number, lx: number, ly: number, lz: number, yawOffset = 0) {
  const p = L.world(lx, ly, lz)
  b.signs.push({ id, w, h, x: p.x, y: p.y, z: p.z, yaw: L.yaw + yawOffset })
}

/** Tiered gopuram tower: tapering painted storeys crowned by a barrel vault and kalasams. */
function gopuram(L: Local, b: Builders, x: number, z: number, baseW: number, baseD: number, tiers: number, tierH: number, rng: Rng) {
  L.add(b.walls, G.box, '#efe3c4', [x, 2.2, z], [0, 0, 0], [baseW, 4.4, baseD])
  L.add(b.walls, G.box, '#3e2723', [x, 1.8, z + baseD / 2 + 0.02], [0, 0, 0], [baseW * 0.32, 3.4, 0.1])
  let y = 4.4
  for (let i = 0; i < tiers; i++) {
    const k = 1 - (i / tiers) * 0.62
    const w = baseW * k
    const d = baseD * k
    L.add(b.walls, G.box, shade('#f3d9a4', -i * 0.01), [x, y + tierH / 2, z], [0, 0, 0], [w, tierH, d])
    L.add(b.walls, G.box, rng.pick(GOPURAM_COLORS), [x, y + tierH - 0.12, z], [0, 0, 0], [w + 0.35, 0.24, d + 0.35])
    // sculpture niches (colourful figures)
    const n = Math.max(2, Math.round(w / 1.1))
    for (let k2 = 0; k2 < n; k2++) {
      const lx = x - w / 2 + (w / n) * (k2 + 0.5)
      const col = rng.pick(GOPURAM_COLORS)
      L.add(b.walls, G.box, col, [lx, y + tierH * 0.45, z + d / 2 + 0.1], [0, 0, 0], [0.45, tierH * 0.6, 0.18])
      L.add(b.walls, G.sphereLo, shade(col, 0.2), [lx, y + tierH * 0.85, z + d / 2 + 0.12], [0, 0, 0], 0.16)
      L.add(b.walls, G.box, col, [lx, y + tierH * 0.45, z - d / 2 - 0.1], [0, 0, 0], [0.45, tierH * 0.6, 0.18])
    }
    y += tierH
  }
  const topW = baseW * 0.36
  L.add(b.walls, halfCyl, '#f49d37', [x, y, z], [0, 0, Math.PI / 2], [baseD * 0.22, topW, baseD * 0.22])
  for (let i = 0; i < 5; i++) {
    const lx = x - topW / 2 + (topW / 4) * i
    L.add(b.walls, G.cone, '#f2c14e', [lx, y + baseD * 0.22 + 0.45, z], [0, 0, 0], [0.18, 0.9, 0.18])
    L.add(b.walls, G.sphereLo, '#f2c14e', [lx, y + baseD * 0.22 + 0.1, z], [0, 0, 0], 0.2)
  }
  return y
}

export function buildTemple(s: BuildingSpec, b: Builders) {
  const rng = new Rng(s.seed)
  const L = new Local(s.x, s.z, 0)
  // courtyard paving and compound walls with red-white stripes
  L.add(b.walls, G.box, '#e8d9b5', [0, 0.18, 0], [0, 0, 0], [27, 0.12, 27])
  for (const [x, z, w, d] of [[0, -13.2, 27, 0.6], [-13.2, 0, 0.6, 27], [13.2, 0, 0.6, 27], [-8.5, 13.2, 10, 0.6], [8.5, 13.2, 10, 0.6]] as const) {
    L.add(b.walls, G.box, '#f5f0e1', [x, 1.3, z], [0, 0, 0], [w, 2.6, d])
    for (let i = 0; i < 4; i++) L.add(b.walls, G.box, i % 2 ? '#ffffff' : '#c0392b', [x, 0.5 + i * 0.5, z], [0, 0, 0], [w + 0.02, 0.25, d + 0.02])
  }
  // main gopuram at the south entrance
  gopuram(L, b, 0, 11.8, 9, 3.6, 7, 2.1, rng)
  signAt(b, L, 'temple', 4.6, 0.9, 0, 5.2, 13.7)
  // sanctum vimana
  L.add(b.walls, G.box, '#efe3c4', [0, 2.2, -4], [0, 0, 0], [8, 4, 8])
  let y = 4.2
  for (let i = 0; i < 4; i++) {
    const k = 1 - i * 0.2
    L.add(b.walls, G.box, i % 2 ? '#f6c90e' : '#f3d9a4', [0, y + 0.6, -4], [0, 0, 0], [6 * k, 1.2, 6 * k])
    y += 1.2
  }
  L.add(b.walls, G.sphere, '#f2c14e', [0, y + 0.8, -4], [0, 0, 0], [1.6, 1.2, 1.6])
  L.add(b.walls, G.cone, '#f2c14e', [0, y + 2.3, -4], [0, 0, 0], [0.35, 1.2, 0.35])
  // pillared mandapam
  L.add(b.walls, G.box, '#d7ccc8', [0, 0.4, 3.4], [0, 0, 0], [10, 0.5, 6])
  for (let ix = -2; ix <= 2; ix++) for (const iz of [1, 5.8]) L.add(b.walls, G.box, '#efe3c4', [ix * 2.2, 2.2, iz], [0, 0, 0], [0.45, 3.4, 0.45])
  L.add(b.walls, G.box, '#c9a66b', [0, 4.1, 3.4], [0, 0, 0], [11, 0.4, 6.6])
  // flag mast (kodimaram) and temple tank
  L.add(b.walls, G.cyl, '#d4a017', [0, 4, 8], [0, 0, 0], [0.18, 8, 0.18])
  L.add(b.walls, G.box, '#9e9e9e', [-9, 0.3, -8], [0, 0, 0], [6.5, 0.4, 6.5])
  L.add(b.walls, G.box, '#4aa3c7', [-9, 0.45, -8], [0, 0, 0], [5.4, 0.1, 5.4])
  for (let i = 0; i < 3; i++) L.add(b.walls, G.box, '#bdbdbd', [-9, 0.15 + i * 0.12, -8 + 3.1 - i * 0.25], [0, 0, 0], [6.5 - i * 0.3, 0.12, 0.3])
  // smaller side gopuram
  gopuram(L, b, 12.6, -2, 2.8, 3.6, 3, 1.6, rng)
}

export function buildRailway(s: BuildingSpec, b: Builders) {
  const L = new Local(s.x, s.z, 0)
  L.add(b.walls, G.box, '#cfc6b8', [0, 0.2, 2], [0, 0, 0], [27, 0.2, 22])
  L.add(b.walls, rbox(22, 6, 9, 0.3), '#c0392b', [0, 3.2, 1])
  L.add(b.walls, G.box, '#f5e6ca', [0, 3.2, 5.55], [0, 0, 0], [22.2, 0.6, 0.12])
  for (let i = -4; i <= 4; i++) {
    L.add(b.walls, G.box, '#f5e6ca', [i * 2.4, 2.4, 5.6], [0, 0, 0], [1.3, 2.8, 0.1])
    L.add(b.walls, halfCyl, '#f5e6ca', [i * 2.4, 3.8, 5.6], [Math.PI / 2, 0, 0], [0.65, 0.1, 0.65])
  }
  L.add(b.windows, G.box, '#ffe0a3', [0, 2.4, 5.62], [0, 0, 0], [20, 1.2, 0.02])
  // central clock tower
  L.add(b.walls, rbox(4, 11, 4, 0.2), '#a93226', [0, 5.5, 1])
  L.add(b.walls, G.cone4, '#5d4037', [0, 12.2, 1], [0, Math.PI / 4, 0], [3.3, 2.4, 3.3])
  L.add(b.walls, G.cyl, '#fdfdfd', [0, 9.2, 3.05], [Math.PI / 2, 0, 0], [1.1, 0.1, 1.1])
  L.add(b.walls, G.box, '#222', [0, 9.5, 3.12], [0, 0, 0], [0.08, 0.7, 0.04])
  L.add(b.walls, G.box, '#222', [0.25, 9.2, 3.12], [0, 0, 0.9], [0.06, 0.55, 0.04])
  signAt(b, L, 'railway', 9, 1.4, 0, 7, 5.75)
  // platform canopy behind towards tracks
  L.add(b.walls, G.box, '#bdbdbd', [0, 0.6, -8], [0, 0, 0], [27, 0.8, 5])
  L.add(b.walls, G.box, '#7f8c8d', [0, 4.2, -8], [0.06, 0, 0], [27, 0.15, 5.5])
  for (let i = -6; i <= 6; i += 2) L.add(b.walls, G.cylLo, '#455a64', [i * 2, 2.4, -8], [0, 0, 0], [0.12, 3.6, 0.12])
  // forecourt autos parking strip
  L.add(b.walls, G.box, '#f1c40f', [-8, 0.32, 10], [0, 0, 0], [8, 0.02, 0.15])
}

export function buildBusStand(s: BuildingSpec, b: Builders) {
  const L = new Local(s.x, s.z, 0)
  L.add(b.walls, G.box, '#b8b2a6', [0, 0.18, 0], [0, 0, 0], [27, 0.12, 27])
  L.add(b.walls, rbox(20, 4.5, 5, 0.3), '#5c6bc0', [0, 2.5, -7])
  L.add(b.windows, G.box, '#ffe0a3', [0, 2.2, -4.45], [0, 0, 0], [18, 1.4, 0.05])
  signAt(b, L, 'busstand', 10, 1.3, 0, 5.4, -4.35)
  // big wave canopy over platforms
  for (const z of [0, 7]) {
    L.add(b.walls, G.box, '#eceff1', [0, 4.6, z], [0, 0, 0.0], [24, 0.25, 4.2])
    L.add(b.walls, G.box, '#ff7043', [0, 4.8, z], [0, 0, 0], [24, 0.08, 0.5])
    for (let i = -5; i <= 5; i += 2) L.add(b.walls, G.cylLo, '#607d8b', [i * 2.1, 2.3, z], [0, 0, 0], [0.13, 4.6, 0.13])
    L.add(b.walls, G.box, '#9e9e9e', [0, 0.35, z], [0, 0, 0], [24, 0.3, 2])
    for (let i = -4; i <= 4; i++) L.add(b.walls, G.box, '#26a69a', [i * 2.5, 0.75, z], [0, 0, 0], [1.6, 0.1, 0.5])
  }
  // parked buses
  for (const [x, z, c] of [[-6, 3.6, '#e85d04'], [5, 3.6, '#2a9d8f'], [0, 10.6, '#e85d04']] as const) {
    L.add(b.walls, rbox(9, 2.8, 2.4, 0.35), c, [x, 1.7, z], [0, 0, 0])
    L.add(b.windows, G.box, '#2f4357', [x, 2.3, z + 1.22], [0, 0, 0], [8.4, 0.9, 0.02])
    L.add(b.windows, G.box, '#2f4357', [x, 2.3, z - 1.22], [0, 0, 0], [8.4, 0.9, 0.02])
    L.add(b.walls, G.box, '#fdfdfd', [x, 3.15, z], [0, 0, 0], [9.02, 0.2, 2.42])
  }
}

export function buildCollege(s: BuildingSpec, b: Builders) {
  const rng = new Rng(s.seed)
  const L = new Local(s.x, s.z, 0)
  L.add(b.walls, G.box, '#9ccc65', [0, 0.19, 4], [0, 0, 0], [26, 0.1, 12])
  // H-shaped heritage block
  L.add(b.walls, rbox(24, 9, 7, 0.3), '#e7c8a0', [0, 4.6, -6])
  L.add(b.walls, rbox(6, 9, 6, 0.3), '#e7c8a0', [-9, 4.6, 0])
  L.add(b.walls, rbox(6, 9, 6, 0.3), '#e7c8a0', [9, 4.6, 0])
  for (let f = 0; f < 3; f++) {
    L.add(b.walls, G.box, '#b5651d', [0, f * 3 + 0.2, -2.45], [0, 0, 0], [24.1, 0.2, 0.1])
    for (let i = -5; i <= 5; i++) {
      L.add(b.windows, G.box, rng.chance(0.5) ? '#ffe0a3' : '#2f4357', [i * 2, f * 3 + 1.8, -2.45], [0, 0, 0], [1, 1.6, 0.05])
      L.add(b.walls, halfCyl, '#f5e6ca', [i * 2, f * 3 + 2.6, -2.44], [Math.PI / 2, 0, 0], [0.55, 0.1, 0.55])
    }
  }
  // clock tower with dome
  L.add(b.walls, rbox(4, 15, 4, 0.2), '#d7a86e', [0, 7.5, -4])
  L.add(b.walls, G.sphere, '#b5651d', [0, 15.6, -4], [0, 0, 0], [2.2, 1.8, 2.2])
  L.add(b.walls, G.cyl, '#fdfdfd', [0, 12.5, -1.95], [Math.PI / 2, 0, 0], [1.1, 0.1, 1.1])
  // colonnade porch
  for (let i = -3; i <= 3; i++) L.add(b.walls, G.cyl, '#fdf5e6', [i * 1.6, 1.9, -1.4], [0, 0, 0], [0.22, 3.4, 0.22])
  L.add(b.walls, G.box, '#f3e0c0', [0, 3.75, -1.4], [0, 0, 0], [12, 0.4, 2])
  // entrance arch with name
  L.add(b.walls, G.box, '#8d6e63', [-4.2, 2.6, 13], [0, 0, 0], [0.8, 5.2, 0.8])
  L.add(b.walls, G.box, '#8d6e63', [4.2, 2.6, 13], [0, 0, 0], [0.8, 5.2, 0.8])
  L.add(b.walls, G.box, '#5d4037', [0, 5.4, 13], [0, 0, 0], [9.6, 1.4, 0.6])
  signAt(b, L, 'college', 8, 1.2, 0, 5.4, 13.32)
}

export function buildTechPark(s: BuildingSpec, b: Builders) {
  const rng = new Rng(s.seed)
  const L = new Local(s.x, s.z, 0)
  L.add(b.walls, G.box, '#cfd8dc', [0, 0.19, 0], [0, 0, 0], [27, 0.1, 27])
  for (const [x, z, h, w] of [[-6, -4, 26, 10], [7, -6, 18, 9]] as const) {
    L.add(b.walls, rbox(w, h, w, 0.8), '#e3edf2', [x, h / 2 + 0.2, z])
    for (let f = 0; f < Math.floor(h / 3.2); f++)
      for (const [rot, off] of [[0, w / 2], [Math.PI / 2, w / 2], [-Math.PI / 2, w / 2], [Math.PI, w / 2]] as const) {
        L.add(b.windows, G.box, rng.chance(0.65) ? '#ffe9b5' : '#3a5a78', [x + off * Math.sin(rot), f * 3.2 + 2, z + off * Math.cos(rot) + 0.02 * Math.cos(rot)], [0, rot, 0], [w * 0.88, 2.2, 0.06])
      }
    L.add(b.walls, G.box, '#00acc1', [x, h + 0.6, z], [0, 0, 0], [w * 0.6, 1, w * 0.6])
  }
  L.add(b.walls, rbox(14, 1, 4, 0.4), '#455a64', [0, 0.7, 9])
  signAt(b, L, 'office', 12, 1.0, 0, 0.75, 11.02)
  for (let i = -3; i <= 3; i++) L.add(b.walls, G.sphereLo, '#43a047', [i * 3.5, 1, 6], [0, 0, 0], 0.9)
}

export function buildConstruction(s: BuildingSpec, b: Builders) {
  const L = new Local(s.x, s.z, 0)
  L.add(b.walls, G.box, '#c8b38a', [0, 0.18, 0], [0, 0, 0], [27, 0.12, 27])
  // half-built frame
  for (let ix = 0; ix < 4; ix++) for (let iz = 0; iz < 3; iz++) L.add(b.walls, G.box, '#9e9e9e', [-9 + ix * 3.6, 4.5, -8 + iz * 3.6], [0, 0, 0], [0.45, 9, 0.45])
  for (let f = 1; f <= 3; f++) L.add(b.walls, G.box, '#bdbdbd', [-3.6, f * 3, -4.4], [0, 0, 0], [11.6, 0.3, 8])
  // scaffolding
  for (let i = 0; i < 6; i++) L.add(b.walls, G.cylLo, '#d4a017', [-10.2 + i * 2.2, 5, -2.2], [0, 0, 0], [0.05, 10, 0.05])
  for (let f = 0; f < 5; f++) L.add(b.walls, G.cylLo, '#d4a017', [-4.7, f * 2 + 1, -2.2], [0, 0, Math.PI / 2], [0.05, 11.2, 0.05])
  // tower crane
  L.add(b.walls, G.box, '#f4b400', [7, 11, -7], [0, 0, 0], [1, 22, 1])
  L.add(b.walls, G.box, '#f4b400', [3, 22.4, -7], [0, 0, 0], [16, 0.7, 0.7])
  L.add(b.walls, G.box, '#424242', [10.5, 21.2, -7], [0, 0, 0], [2, 2, 2])
  L.add(b.walls, G.box, '#37474f', [7, 21, -6.2], [0, 0, 0], [1.2, 1.2, 0.8])
  L.add(b.walls, G.cylLo, '#212121', [-3, 17, -7], [0, 0, 0], [0.03, 10, 0.03])
  L.add(b.walls, G.box, '#795548', [-3, 12, -7], [0, 0, 0], [1.6, 0.4, 1.6])
  // flyover pillars along the edge + partial deck
  for (let i = 0; i < 3; i++) {
    L.add(b.walls, G.cyl, '#bdbdbd', [8, 3.5, 2 + i * 4.5], [0, 0, 0], [0.9, 7, 0.9])
    L.add(b.walls, G.box, '#9e9e9e', [8, 7.2, 2 + i * 4.5], [0, 0, 0], [5, 0.8, 1.6])
  }
  L.add(b.walls, G.box, '#a8a8a8', [8, 7.9, 6.5], [0, 0, 0], [6, 0.7, 10])
  // sand & gravel heaps, cement bags, barricades
  L.add(b.walls, G.cone, '#d7b56d', [-6, 1, 8], [0, 0, 0], [2.5, 1.8, 2.5])
  L.add(b.walls, G.cone, '#8d8d8d', [-1, 0.8, 9], [0, 0, 0], [1.8, 1.4, 1.8])
  for (let i = 0; i < 6; i++) L.add(b.walls, G.box, '#eeeeee', [2 + (i % 3) * 0.8, 0.45 + Math.floor(i / 3) * 0.3, 10], [0, 0, 0], [0.7, 0.28, 0.45])
  for (let i = -6; i <= 6; i += 2) L.add(b.walls, G.box, i % 4 ? '#f44336' : '#ffffff', [i, 0.6, 13.2], [0, 0, 0], [1.9, 0.5, 0.2])
  signAt(b, L, 'construction', 6, 1.2, -7, 1.6, 13.4)
}

export function buildMarket(s: BuildingSpec, b: Builders) {
  const rng = new Rng(s.seed)
  const L = new Local(s.x, s.z, 0)
  L.add(b.walls, G.box, '#d8c3a5', [0, 0.18, 0], [0, 0, 0], [27, 0.12, 27])
  // covered hall at the back
  L.add(b.walls, rbox(24, 5, 8, 0.3), '#f6b26b', [0, 2.7, -8.5])
  L.add(b.walls, G.cone4, '#a0522d', [0, 6.4, -8.5], [0, Math.PI / 4, 0], [17.5, 2.6, 6.5])
  L.add(b.walls, G.box, '#3e2723', [0, 1.6, -4.45], [0, 0, 0], [20, 2.6, 0.1])
  signAt(b, L, 'market', 10, 1.2, 0, 4.3, -4.4)
  // rows of open stalls with colourful tarps & produce
  const tarps = ['#e63946', '#2a9d8f', '#f4a261', '#457b9d', '#e9c46a', '#8e44ad']
  const produce = ['#e74c3c', '#f39c12', '#27ae60', '#8e44ad', '#f1c40f', '#ffffff', '#ff7f50', '#2ecc71']
  for (const row of [-1, 3.5, 8]) {
    for (let i = -2; i <= 2; i++) {
      const x = i * 4.8
      const tc = rng.pick(tarps)
      L.add(b.walls, G.box, '#8d6e63', [x, 0.55, row], [0, 0, 0], [3.6, 0.7, 1.8])
      for (let k = 0; k < 6; k++) L.add(b.walls, G.sphereLo, rng.pick(produce), [x - 1.4 + k * 0.56, 1.05, row + (k % 2 ? 0.35 : -0.35)], [0, 0, 0], [0.32, 0.22, 0.32])
      L.add(b.walls, G.box, tc, [x, 2.55, row], [0.12, 0, 0], [4.1, 0.06, 2.6])
      for (const sx of [-1.8, 1.8]) L.add(b.walls, G.cylLo, '#5d4037', [x + sx, 1.3, row + 1], [0, 0, 0], [0.05, 2.5, 0.05])
    }
  }
  // flower heaps (jasmine & marigold) near entrance
  for (let i = 0; i < 6; i++) L.add(b.walls, G.sphereLo, i % 2 ? '#ffffff' : '#ff9f1c', [-10 + i * 1.2, 0.6, 11.5], [0, 0, 0], [0.55, 0.35, 0.55])
}

export function buildMall(s: BuildingSpec, b: Builders) {
  const L = new Local(s.x, s.z, 0)
  L.add(b.walls, G.box, '#cfd8dc', [0, 0.19, 0], [0, 0, 0], [27, 0.1, 27])
  L.add(b.walls, rbox(24, 13, 18, 0.8), '#fbd3e9', [0, 6.7, -3])
  L.add(b.windows, G.box, '#ffe9b5', [0, 6.5, 6.05], [0, 0, 0], [18, 10, 0.05])
  for (let i = -4; i <= 4; i++) L.add(b.walls, G.box, '#ffffff', [i * 2.2, 6.5, 6.1], [0, 0, 0], [0.12, 10, 0.1])
  for (let f = 1; f < 4; f++) L.add(b.walls, G.box, '#ffffff', [0, f * 3.2, 6.1], [0, 0, 0], [18, 0.12, 0.1])
  L.add(b.walls, rbox(10, 0.6, 4, 0.2), '#ec407a', [0, 3.2, 8])
  signAt(b, L, 'mall', 12, 1.8, 0, 11.6, 6.2)
  L.add(b.walls, G.box, '#ad1457', [0, 13.6, -3], [0, 0, 0], [8, 1.2, 6])
}

export function buildCinema(s: BuildingSpec, b: Builders) {
  const L = new Local(s.x, s.z, 0)
  L.add(b.walls, G.box, '#cfd8dc', [0, 0.19, 0], [0, 0, 0], [27, 0.1, 27])
  L.add(b.walls, rbox(22, 12, 18, 0.6), '#4a148c', [0, 6.2, -3])
  L.add(b.walls, rbox(16, 3, 2, 0.3), '#7b1fa2', [0, 4.6, 7])
  for (let i = -7; i <= 7; i++) L.add(b.glow, G.sphereLo, i % 2 ? '#ffd166' : '#ff9f1c', [i, 3.05, 8.05], [0, 0, 0], 0.12)
  signAt(b, L, 'cinema', 14, 1.6, 0, 9.8, 6.05)
  // two movie posters
  signAt(b, L, 'poster1', 4.2, 5.2, -7.5, 3.4, 6.2)
  signAt(b, L, 'poster2', 4.2, 5.2, 7.5, 3.4, 6.2)
  L.add(b.walls, G.box, '#222', [0, 1.5, 6.05], [0, 0, 0], [6, 2.6, 0.12])
}

export function buildHospital(s: BuildingSpec, b: Builders) {
  const rng = new Rng(s.seed)
  const L = new Local(s.x, s.z, 0)
  L.add(b.walls, G.box, '#d7e3dc', [0, 0.19, 0], [0, 0, 0], [27, 0.1, 27])
  L.add(b.walls, rbox(24, 12, 10, 0.5), '#f4f8f8', [0, 6.2, -6])
  L.add(b.walls, rbox(8, 16, 8, 0.5), '#eaf4f0', [-7, 8.2, 2])
  for (let f = 0; f < 4; f++) for (let i = -5; i <= 5; i++) L.add(b.windows, G.box, rng.chance(0.65) ? '#ffe9b5' : '#3a5a78', [i * 2.1, f * 3 + 2, -0.95], [0, 0, 0], [1.3, 1.5, 0.05])
  L.add(b.walls, G.box, '#26a69a', [0, 0.25, -0.9], [0, 0, 0], [24.2, 0.5, 0.2])
  // green-plus hospital emblem
  L.add(b.glow, G.box, '#00c853', [6, 10.5, -0.85], [0, 0, 0], [2.4, 0.7, 0.15])
  L.add(b.glow, G.box, '#00c853', [6, 10.5, -0.85], [0, 0, 0], [0.7, 2.4, 0.15])
  signAt(b, L, 'hospital', 12, 1.3, 0, 13, -0.9)
  // ambulance bay canopy
  L.add(b.walls, G.box, '#b0bec5', [5, 3.4, 2.5], [0, 0, 0], [10, 0.3, 6])
  for (const x of [0.5, 9.5]) L.add(b.walls, G.cylLo, '#78909c', [x, 1.7, 5], [0, 0, 0], [0.12, 3.4, 0.12])
  L.add(b.walls, rbox(4.5, 2.2, 2, 0.3), '#ffffff', [5, 1.4, 3])
  L.add(b.walls, G.box, '#e53935', [5, 1.4, 4.02], [0, 0, 0], [4.4, 0.3, 0.03])
}

export function buildPark(s: BuildingSpec, b: Builders) {
  const L = new Local(s.x, s.z, 0)
  L.add(b.walls, G.box, '#8bc34a', [0, 0.19, 0], [0, 0, 0], [27, 0.1, 27])
  // walking paths (cross + ring)
  L.add(b.walls, G.box, '#d7ccc8', [0, 0.25, 0], [0, 0, 0], [2, 0.04, 26])
  L.add(b.walls, G.box, '#d7ccc8', [0, 0.25, 0], [0, 0, 0], [26, 0.04, 2])
  // pond with fountain
  L.add(b.walls, G.cyl, '#9e9e9e', [6, 0.35, -6], [0, 0, 0], [4.6, 0.35, 4.6])
  L.add(b.walls, G.cyl, '#4fc3f7', [6, 0.5, -6], [0, 0, 0], [4.2, 0.12, 4.2])
  L.add(b.walls, G.cyl, '#bdbdbd', [6, 1, -6], [0, 0, 0], [0.5, 1, 0.5])
  L.add(b.walls, G.sphere, '#b3e5fc', [6, 1.7, -6], [0, 0, 0], [0.5, 0.6, 0.5])
  // benches
  for (const [x, z, r] of [[-3, 3, 0], [3, 3, 0], [-3, -3, Math.PI], [-8, 8, Math.PI / 2], [8, 8, -Math.PI / 2]] as const) {
    L.add(b.walls, G.box, '#8d6e63', [x, 0.55, z], [0, r, 0], [2, 0.1, 0.5])
    L.add(b.walls, G.box, '#8d6e63', [x + Math.sin(r) * -0.25, 0.85, z + Math.cos(r) * -0.25], [0.2, r, 0], [2, 0.5, 0.08])
  }
  // children's play area: swing + slide
  L.add(b.walls, G.box, '#ffca28', [-7, 1.6, -7], [0, 0, 0], [3.2, 0.12, 0.12])
  for (const x of [-8.5, -5.5]) L.add(b.walls, G.cylLo, '#ef5350', [x, 0.8, -7], [0, 0, 0], [0.08, 1.6, 0.08])
  L.add(b.walls, G.box, '#42a5f5', [-7, 0.6, -7], [0, 0, 0], [0.6, 0.06, 0.3])
  L.add(b.walls, G.box, '#ab47bc', [-9, 0.8, -3], [0.5, 0, 0], [0.8, 0.08, 3])
  signAt(b, L, 'park', 6, 1, 0, 1.6, 13.4)
  L.add(b.walls, G.box, '#5d4037', [-3.3, 0.8, 13.4], [0, 0, 0], [0.2, 1.6, 0.2])
  L.add(b.walls, G.box, '#5d4037', [3.3, 0.8, 13.4], [0, 0, 0], [0.2, 1.6, 0.2])
}

export function buildPlayground(s: BuildingSpec, b: Builders) {
  const L = new Local(s.x, s.z, 0)
  L.add(b.walls, G.box, '#9ccc65', [0, 0.19, 0], [0, 0, 0], [27, 0.1, 27])
  L.add(b.walls, G.cyl, '#7cb342', [0, 0.22, 0], [0, 0, 0], [12.5, 0.04, 12.5])
  L.add(b.walls, G.box, '#c8a165', [0, 0.25, 0], [0, 0, 0], [2.6, 0.04, 14])
  for (const z of [-6.2, 6.2]) for (const dx of [-0.25, 0, 0.25]) L.add(b.walls, G.cylLo, '#f5f5f5', [dx, 0.6, z], [0, 0, 0], [0.04, 0.75, 0.04])
  // pavilion & scoreboard
  L.add(b.walls, rbox(8, 3, 3, 0.2), '#ffffff', [-8, 1.7, -10.5])
  L.add(b.walls, G.box, '#2e7d32', [-8, 3.4, -10.2], [0.15, 0, 0], [9, 0.15, 4])
  L.add(b.walls, G.box, '#263238', [8, 2.5, -11.5], [0, 0, 0], [5, 3, 0.3])
  signAt(b, L, 'playground', 4.6, 1, 8, 3.2, -11.3)
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2
    L.add(b.walls, G.box, i % 2 ? '#ffffff' : '#e53935', [Math.cos(a) * 12.6, 0.3, Math.sin(a) * 12.6], [0, -a, 0], [0.4, 0.18, 2.6])
  }
}

export function buildSchool(s: BuildingSpec, b: Builders) {
  const rng = new Rng(s.seed)
  const L = new Local(s.x, s.z, 0)
  L.add(b.walls, G.box, '#d7b98e', [0, 0.19, 3], [0, 0, 0], [26, 0.1, 14])
  L.add(b.walls, rbox(24, 7, 6, 0.3), '#fff3c4', [0, 3.7, -9])
  L.add(b.walls, rbox(6, 7, 12, 0.3), '#fff3c4', [-10, 3.7, -2])
  for (let f = 0; f < 2; f++) {
    L.add(b.walls, G.box, '#c0392b', [0, f * 3.4 + 0.3, -5.95], [0, 0, 0], [24.1, 0.3, 0.1])
    for (let i = -5; i <= 5; i++) L.add(b.windows, G.box, rng.chance(0.5) ? '#ffe0a3' : '#2f4357', [i * 2.1, f * 3.4 + 2, -5.97], [0, 0, 0], [1.2, 1.5, 0.05])
  }
  L.add(b.walls, G.box, '#c0392b', [0, 7.4, -9], [0, 0, 0], [24.4, 0.4, 6.4])
  signAt(b, L, 'school', 10, 1.2, 0, 5.7, -5.9)
  // flag post + stage
  L.add(b.walls, G.cyl, '#eeeeee', [5, 4, 4], [0, 0, 0], [0.08, 8, 0.08])
  L.add(b.walls, G.box, '#ff9933', [5.9, 7.4, 4], [0, 0, 0], [1.6, 0.35, 0.03])
  L.add(b.walls, G.box, '#ffffff', [5.9, 7.05, 4], [0, 0, 0], [1.6, 0.35, 0.03])
  L.add(b.walls, G.box, '#138808', [5.9, 6.7, 4], [0, 0, 0], [1.6, 0.35, 0.03])
  L.add(b.walls, G.box, '#8d6e63', [5, 0.4, 4], [0, 0, 0], [2, 0.5, 2])
  L.add(b.walls, G.box, '#bcaaa4', [-2, 0.5, -3], [0, 0, 0], [8, 0.6, 3])
}

export const LANDMARK_BUILDERS: Partial<Record<string, (s: BuildingSpec, b: Builders) => void>> = {
  temple: buildTemple,
  railway: buildRailway,
  busstand: buildBusStand,
  college: buildCollege,
  office: buildTechPark,
  construction: buildConstruction,
  market: buildMarket,
  mall: buildMall,
  cinema: buildCinema,
  hospital: buildHospital,
  park: buildPark,
  playground: buildPlayground,
  school: buildSchool,
}
