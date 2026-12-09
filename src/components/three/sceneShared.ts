import type { CityAssets } from '@/game/environment/CityBuilder'
import { ROADS, ROAD_HALF } from '@/game/world/cityLayout'

/** Mutable, non-React handle to the built city so frame loops can drive its materials. */
export const sceneRefs: { city: CityAssets | null } = { city: null }

const R = ROADS as readonly number[]

/** Ground surface height: asphalt at road level, raised kerb/plot elsewhere inside the city. */
export function groundY(x: number, z: number) {
  if (Math.abs(x) > 126 || Math.abs(z) > 126) return 0
  for (const r of R) if (Math.abs(x - r) < ROAD_HALF || Math.abs(z - r) < ROAD_HALF) return 0.01
  return 0.17
}

/** Camera orientation shared with input handlers so movement is camera-relative. */
export const cameraState = { yaw: Math.PI * 0.25, pitch: 0.55, distance: 14, mapZoom: 140, dragging: false }

/** Convert screen-relative input (right, forward) into a world-space direction. */
export function toWorldInput(right: number, forward: number) {
  const s = Math.sin(cameraState.yaw)
  const c = Math.cos(cameraState.yaw)
  return { x: right * c - forward * s, z: -right * s - forward * c }
}
