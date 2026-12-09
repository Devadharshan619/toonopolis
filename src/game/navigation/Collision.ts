import type { AABB } from '@/game/world/cityLayout'
import { CITY_HALF } from '@/game/world/cityLayout'

/** Uniform-grid spatial hash over static building boxes. */
export class CollisionWorld {
  private cell = 16
  private grid = new Map<string, AABB[]>()
  readonly boxes: AABB[]
  readonly bound = CITY_HALF + 8

  constructor(boxes: AABB[]) {
    this.boxes = boxes
    for (const b of boxes) {
      for (let cx = Math.floor(b.minX / this.cell); cx <= Math.floor(b.maxX / this.cell); cx++)
        for (let cz = Math.floor(b.minZ / this.cell); cz <= Math.floor(b.maxZ / this.cell); cz++) {
          const k = `${cx},${cz}`
          let arr = this.grid.get(k)
          if (!arr) this.grid.set(k, (arr = []))
          arr.push(b)
        }
    }
  }

  private query(x: number, z: number): AABB[] {
    return this.grid.get(`${Math.floor(x / this.cell)},${Math.floor(z / this.cell)}`) ?? EMPTY
  }

  pointBlocked(x: number, z: number, r = 0): boolean {
    for (const b of this.query(x, z)) if (x > b.minX - r && x < b.maxX + r && z > b.minZ - r && z < b.maxZ + r) return true
    return false
  }

  /**
   * Move a circle of radius r from (x,z) by (dx,dz), sliding along walls.
   * Writes into `out` to avoid allocation.
   */
  resolve(x: number, z: number, dx: number, dz: number, r: number, out: { x: number; z: number }) {
    let nx = x + dx
    let nz = z
    if (this.pointBlocked(nx, nz, r)) nx = x
    nz = z + dz
    if (this.pointBlocked(nx, nz, r)) nz = z
    out.x = Math.max(-this.bound, Math.min(this.bound, nx))
    out.z = Math.max(-this.bound, Math.min(this.bound, nz))
    return out
  }

  /** Segment vs boxes (sampled). Used for line-of-sight to the road network. */
  segmentBlocked(ax: number, az: number, bx: number, bz: number, r = 0.3): boolean {
    const len = Math.hypot(bx - ax, bz - az)
    const steps = Math.max(1, Math.ceil(len / 0.75))
    for (let i = 0; i <= steps; i++) {
      const t = i / steps
      if (this.pointBlocked(ax + (bx - ax) * t, az + (bz - az) * t, r)) return true
    }
    return false
  }
}
const EMPTY: AABB[] = []
