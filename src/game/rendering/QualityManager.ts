import type { QualityLevel } from '@/game/core/types'

export interface QualityProfile {
  level: QualityLevel
  dpr: [number, number]
  shadows: boolean
  shadowMapSize: number
  npcs: number
  vehicles: number
  rainDrops: number
  antialias: boolean
  clouds: number
  decorDensity: number
  nameTags: boolean
}

export const QUALITY: Record<QualityLevel, QualityProfile> = {
  high: { level: 'high', dpr: [1, 2], shadows: true, shadowMapSize: 2048, npcs: 150, vehicles: 40, rainDrops: 2400, antialias: true, clouds: 26, decorDensity: 1, nameTags: true },
  medium: { level: 'medium', dpr: [1, 1.5], shadows: true, shadowMapSize: 1024, npcs: 90, vehicles: 26, rainDrops: 1300, antialias: true, clouds: 18, decorDensity: 0.7, nameTags: true },
  low: { level: 'low', dpr: [0.75, 1], shadows: false, shadowMapSize: 512, npcs: 45, vehicles: 14, rainDrops: 500, antialias: false, clouds: 10, decorDensity: 0.4, nameTags: false },
}

/**
 * Conservative device-capability detection. Prefers starting lower and letting the user (or the
 * adaptive monitor) step up, rather than starting high and stuttering.
 */
export function detectQuality(): QualityLevel {
  if (typeof window === 'undefined') return 'medium'
  const nav = navigator as Navigator & { deviceMemory?: number }
  const ua = nav.userAgent || ''
  const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(ua) || (window.matchMedia?.('(pointer: coarse)').matches && Math.min(window.innerWidth, window.innerHeight) < 820)
  const cores = nav.hardwareConcurrency ?? 4
  const mem = nav.deviceMemory ?? 8
  let gpu = ''
  try {
    const c = document.createElement('canvas')
    const gl = c.getContext('webgl2') || c.getContext('webgl')
    if (gl) {
      const ext = gl.getExtension('WEBGL_debug_renderer_info')
      gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : ''
      gl.getExtension('WEBGL_lose_context')?.loseContext()
    }
  } catch {
    /* ignore */
  }
  if (/SwiftShader|llvmpipe|Software|Mali-4|Adreno \(TM\) [345]/i.test(gpu)) return 'low'
  if (mobile) return mem >= 6 && cores >= 8 ? 'medium' : 'low'
  if (cores <= 4 || mem <= 4) return 'medium'
  if (/Intel/i.test(gpu) && !/Iris Xe|Arc/i.test(gpu)) return 'medium'
  return 'high'
}

export function webglAvailable() {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch {
    return false
  }
}
