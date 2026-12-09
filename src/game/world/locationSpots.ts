import { LOCATION_BY_ID, entranceOf, blockCenter, type LocationDef } from './cityLayout'
import type { Rng } from '@/utils/rng'

/**
 * Where agents stand when "at" a location. Open-air landmarks (park, ground, market, temple
 * courtyard, bus stand, station forecourt) have walkable zones inside the block; everything else
 * uses a small arc in front of the door so people don't stack on one point.
 */
const OPEN_ZONES: Record<string, { dx: [number, number]; dz: [number, number] }> = {
  park: { dx: [-11, 11], dz: [-11, 12] },
  playground: { dx: [-10, 10], dz: [-9, 11] },
  market: { dx: [-11, 11], dz: [-2, 12] },
  temple: { dx: [-11, 11], dz: [2, 8] },
  busstand: { dx: [-11, 11], dz: [-2, 12] },
  railway: { dx: [-11, 11], dz: [7, 12] },
  construction: { dx: [5, 11], dz: [-8, 12] },
}

export function isOpenLocation(id: string) {
  return id in OPEN_ZONES
}

export function spotAt(loc: LocationDef | string, slot: number, rng?: Rng): { x: number; z: number; yaw: number } {
  const l = typeof loc === 'string' ? LOCATION_BY_ID[loc] : loc
  const e = entranceOf(l)
  const zone = OPEN_ZONES[l.id]
  if (zone) {
    const c = blockCenter(l.block[0], l.block[1])
    const r = rng ? rng.next() : ((slot * 0.618) % 1)
    const r2 = rng ? rng.next() : ((slot * 0.382 + 0.25) % 1)
    const x = c.x + zone.dx[0] + (zone.dx[1] - zone.dx[0]) * r
    const z = c.z + zone.dz[0] + (zone.dz[1] - zone.dz[0]) * r2
    return { x, z, yaw: Math.atan2(c.x - x, c.z - z) }
  }
  // Arc in front of the door, facing the building
  const outward = e.facing === 0 ? 1 : -1
  const k = slot % 6
  const lateral = (k - 2.5) * 1.1
  const depth = 0.9 + (Math.floor(slot / 6) % 2) * 1.1
  const x = e.door.x + lateral
  const z = e.door.z + outward * depth
  return { x, z, yaw: e.facing === 0 ? Math.PI : 0 }
}
