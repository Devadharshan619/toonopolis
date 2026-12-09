import * as THREE from 'three'
import { smoothstep } from '@/utils/math'

const C = (h: string) => new THREE.Color(h)
const NIGHT = { top: C('#0a1030'), bottom: C('#1d2a52'), sun: C('#9fb4ff'), hemiSky: C('#5a6aa8'), hemiGround: C('#3a3448') }
const DAWN = { top: C('#4a6fb5'), bottom: C('#ffb27a'), sun: C('#ffb37a'), hemiSky: C('#b7c6e8'), hemiGround: C('#7a5a3c') }
const DAY = { top: C('#4f9be3'), bottom: C('#d2ecff'), sun: C('#fff3dc'), hemiSky: C('#d6ecff'), hemiGround: C('#8c7a5a') }
const DUSK = { top: C('#3f3a7a'), bottom: C('#ff8f5e'), sun: C('#ff9a5c'), hemiSky: C('#c79ab8'), hemiGround: C('#6b4a3a') }
const OVERCAST = C('#8e9aa6')

export interface LightState {
  skyTop: THREE.Color
  skyBottom: THREE.Color
  sunColor: THREE.Color
  hemiSky: THREE.Color
  hemiGround: THREE.Color
  sunDir: THREE.Vector3
  sunIntensity: number
  hemiIntensity: number
  night: number
  day: number
  stars: number
}

/** Computes a coherent sky/sun/ambient palette for any hour, blended toward overcast with clouds. */
export function computeLighting(hour: number, cloud: number, out: LightState): LightState {
  const a = ((hour - 6) / 12) * Math.PI
  const elev = Math.sin(a)
  out.sunDir.set(Math.cos(a), Math.max(0.08, elev), 0.35).normalize()
  const day = smoothstep(-0.12, 0.3, elev)
  const golden = 1 - smoothstep(0.05, 0.45, Math.abs(elev)) // near horizon
  const morning = hour < 12
  const edge = morning ? DAWN : DUSK
  const mix = (k: 'top' | 'bottom' | 'sun' | 'hemiSky' | 'hemiGround', target: THREE.Color) => {
    target.copy(NIGHT[k]).lerp(DAY[k], day)
    target.lerp(edge[k], golden * (elev > -0.25 ? 1 : 0) * 0.85)
    return target
  }
  mix('top', out.skyTop)
  mix('bottom', out.skyBottom)
  mix('sun', out.sunColor)
  mix('hemiSky', out.hemiSky)
  mix('hemiGround', out.hemiGround)
  const oc = cloud * 0.75
  out.skyTop.lerp(OVERCAST, oc * day)
  out.skyBottom.lerp(OVERCAST, oc * day * 0.8)
  out.skyTop.lerp(C('#111522'), oc * (1 - day) * 0.5)
  out.sunIntensity = (0.55 + 2.3 * day) * (1 - cloud * 0.6)
  // Cartoon nights stay readable: moonlit blue ambient rather than true darkness
  out.hemiIntensity = 0.9 + 0.3 * day
  out.night = 1 - day
  out.day = day
  out.stars = Math.max(0, 1 - day * 1.6) * (1 - cloud)
  if (day < 0.05) out.sunColor.copy(NIGHT.sun) // moonlight
  return out
}

export function newLightState(): LightState {
  return { skyTop: new THREE.Color(), skyBottom: new THREE.Color(), sunColor: new THREE.Color(), hemiSky: new THREE.Color(), hemiGround: new THREE.Color(), sunDir: new THREE.Vector3(), sunIntensity: 1, hemiIntensity: 1, night: 0, day: 1, stars: 0 }
}
