import type { Waypoint } from './Pathfinding'
import { dampAngle } from '@/utils/math'

export interface Mover {
  x: number
  z: number
  yaw: number
  path: Waypoint[] | null
  pathIdx: number
  /** metres walked (for footstep/gait phase) */
  stride: number
  moving: boolean
}

/**
 * Advance a mover along its waypoint list. Allocation-free.
 * @returns true when the final waypoint is reached on this step.
 */
export function stepPath(m: Mover, speed: number, dt: number, turnRate = 10): boolean {
  if (!m.path || m.pathIdx >= m.path.length) {
    m.moving = false
    return false
  }
  let budget = speed * dt
  while (budget > 0 && m.pathIdx < m.path.length) {
    const wp = m.path[m.pathIdx]
    const dx = wp.x - m.x
    const dz = wp.z - m.z
    const d = Math.hypot(dx, dz)
    if (d < 1e-3) {
      m.pathIdx++
      continue
    }
    const targetYaw = Math.atan2(dx, dz)
    m.yaw = dampAngle(m.yaw, targetYaw, turnRate, dt)
    if (d <= budget) {
      m.x = wp.x
      m.z = wp.z
      budget -= d
      m.stride += d
      m.pathIdx++
    } else {
      m.x += (dx / d) * budget
      m.z += (dz / d) * budget
      m.stride += budget
      budget = 0
    }
  }
  m.moving = true
  if (m.pathIdx >= m.path.length) {
    m.moving = false
    return true
  }
  return false
}

/** Remaining distance along the path. */
export function remainingLength(m: Mover): number {
  if (!m.path) return 0
  let l = 0
  let px = m.x
  let pz = m.z
  for (let i = m.pathIdx; i < m.path.length; i++) {
    l += Math.hypot(m.path[i].x - px, m.path[i].z - pz)
    px = m.path[i].x
    pz = m.path[i].z
  }
  return l
}
