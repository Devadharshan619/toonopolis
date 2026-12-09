import { useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { computeLighting, newLightState } from '@/game/environment/LightingManager'
import { useWorldGetter } from './useWorld'
import { sceneRefs } from './sceneShared'
import { skyUniforms } from './SkyDome'
import type { QualityProfile } from '@/game/rendering/QualityManager'

const ROAD_DRY = new THREE.Color('#4a4f57')
const ROAD_WET = new THREE.Color('#2c3138')
const WIN_DAY = new THREE.Color(0.55, 0.64, 0.74)
const WIN_NIGHT = new THREE.Color(1.6, 1.25, 0.7)
const FOG_DAY = new THREE.Color('#cfe2ef')
const FOG_NIGHT = new THREE.Color('#141a2e')
const FOG_RAIN = new THREE.Color('#7d8894')
const SIG = { on: { r: new THREE.Color('#ff2a2a'), y: new THREE.Color('#ffb300'), g: new THREE.Color('#22ff66') }, off: new THREE.Color('#2a2a2a') }

/**
 * Drives every time- and weather-dependent visual from the single world clock: sun position and
 * colour, ambient light, sky dome, fog, street lamps, lit windows, wet roads, puddles, wind on
 * trees, traffic signals and lightning flashes.
 */
export function EnvironmentController({ profile }: { profile: QualityProfile }) {
  const getWorld = useWorldGetter()
  const sun = useRef<THREE.DirectionalLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const scene = useThree((s) => s.scene)
  const ls = useMemo(newLightState, [])
  const tmp = useMemo(() => new THREE.Color(), [])
  const fog = useMemo(() => new THREE.Fog('#cfe2ef', 120, 520), [])
  const sigTimer = useRef(0)
  scene.fog = fog

  useFrame((state, dt) => {
    const w = getWorld()
    if (!w) return
    const hour = w.clock.hourFloat
    const ws = w.weather.state
    computeLighting(hour, ws.cloud, ls)
    const flash = ws.lightning

    skyUniforms.uTop.value.copy(ls.skyTop).lerp(tmp.set('#dfe8ff'), flash * 0.6)
    skyUniforms.uBottom.value.copy(ls.skyBottom)
    skyUniforms.uSunDir.value.copy(ls.sunDir)
    skyUniforms.uSunColor.value.copy(ls.sunColor).multiplyScalar(1 - ws.cloud * 0.8)
    skyUniforms.uStars.value = ls.stars
    skyUniforms.uTime.value = state.clock.elapsedTime

    const focus = w.player ?? w.focus
    if (sun.current) {
      sun.current.position.set(focus.x + ls.sunDir.x * 120, ls.sunDir.y * 120, focus.z + ls.sunDir.z * 120)
      sun.current.target.position.set(focus.x, 0, focus.z)
      sun.current.target.updateMatrixWorld()
      sun.current.color.copy(ls.sunColor)
      sun.current.intensity = ls.sunIntensity + flash * 3
    }
    if (hemi.current) {
      hemi.current.color.copy(ls.hemiSky)
      hemi.current.groundColor.copy(ls.hemiGround)
      hemi.current.intensity = ls.hemiIntensity + flash * 1.5
    }

    // Fog: haze by day, darker at night, dense in fog/rain
    fog.color.copy(FOG_DAY).lerp(FOG_NIGHT, ls.night).lerp(FOG_RAIN, Math.min(1, ws.rain * 0.7 + ws.fog * 0.5) * (1 - ls.night * 0.6))
    const density = Math.max(ws.fog, ws.rain * 0.6)
    fog.near = THREE.MathUtils.lerp(140, 15, density)
    fog.far = THREE.MathUtils.lerp(560, 140, density)

    const c = sceneRefs.city
    if (!c) return
    const lampsOn = hour >= 18.3 || hour < 6.2 || ws.cloud > 0.85
    const nightK = Math.max(ls.night, ws.cloud > 0.85 ? 0.5 : 0)
    c.lampMaterial.emissiveIntensity = lampsOn ? 1.2 + nightK : 0
    c.glowMaterial.opacity = 1
    c.glowMaterial.visible = lampsOn
    c.windowMaterial.color.copy(WIN_DAY).lerp(WIN_NIGHT, Math.min(1, nightK * 1.2))
    const signMat = (c.lampMaterial.userData as { signMat?: THREE.MeshStandardMaterial }).signMat
    if (signMat) signMat.emissiveIntensity = 0.12 + nightK * 0.75

    // Wet asphalt: darker, glossier
    c.roadMaterial.color.copy(ROAD_DRY).lerp(ROAD_WET, ws.wetness)
    c.roadMaterial.roughness = 0.92 - ws.wetness * 0.6
    const pm = c.puddles.material as THREE.MeshStandardMaterial
    pm.opacity = Math.max(0, ws.wetness - 0.25) * 0.9
    c.puddles.visible = pm.opacity > 0.01

    c.treeUniforms.uTime.value = state.clock.elapsedTime
    c.treeUniforms.uWind.value = 0.15 + ws.wind * 1.2

    // Traffic signals (refresh at 5 Hz is plenty)
    sigTimer.current += dt
    if (sigTimer.current > 0.2) {
      sigTimer.current = 0
      const sim = w.clock.simSeconds + w.realTime * 0.6
      const cache = new Map<string, 'ns' | 'ew' | 'amber'>()
      c.signalMeta.forEach((m, i) => {
        let s = cache.get(m.junction)
        if (!s) {
          s = w.traffic.signalState(m.junction, sim)
          cache.set(m.junction, s)
        }
        const lit = s === 'amber' ? m.color === 'y' : m.color === 'g' ? s === m.axis : m.color === 'r' ? s !== m.axis : false
        c.signalLights.setColorAt(i, lit ? SIG.on[m.color] : SIG.off)
      })
      if (c.signalLights.instanceColor) c.signalLights.instanceColor.needsUpdate = true
    }
  })

  return (
    <>
      <hemisphereLight ref={hemi} args={['#d6ecff', '#8c7a5a', 1]} />
      <directionalLight
        ref={sun}
        castShadow={profile.shadows}
        shadow-mapSize={[profile.shadowMapSize, profile.shadowMapSize]}
        shadow-camera-left={-70}
        shadow-camera-right={70}
        shadow-camera-top={70}
        shadow-camera-bottom={-70}
        shadow-camera-near={10}
        shadow-camera-far={300}
        shadow-bias={-0.0006}
        shadow-normalBias={0.04}
      />
    </>
  )
}
