import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { GeoBuilder, G, sharedMaterial } from '@/game/rendering/geoUtils'
import { BUILDINGS, LOCATION_BY_ID, entranceOf, blockCenter } from '@/game/world/cityLayout'
import type { DecorTag, FestivalDef, CityEventDef } from '@/config/festivals'
import { Rng } from '@/utils/rng'
import { useWorldGetter } from './useWorld'

type Vec3 = [number, number, number]

/** Builder in a door-local frame: +z points out of the building onto the street. */
class Frame {
  constructor(
    readonly b: GeoBuilder,
    readonly glow: GeoBuilder,
    readonly x: number,
    readonly z: number,
    readonly f: number,
  ) {}
  private w(p: Vec3): Vec3 {
    const c = Math.cos(this.f)
    const s = Math.sin(this.f)
    return [this.x + p[0] * c + p[2] * s, p[1], this.z - p[0] * s + p[2] * c]
  }
  add(geo: THREE.BufferGeometry, color: string, p: Vec3, r: Vec3 = [0, 0, 0], s: Vec3 | number = 1) {
    this.b.add(geo, color, this.w(p), [r[0], r[1] + this.f, r[2]], s)
    return this
  }
  light(color: string, p: Vec3, size = 0.09) {
    this.glow.add(G.sphereLo, color, this.w(p), [0, 0, 0], size)
    return this
  }
}

const KOLAM_COLORS = ['#ffffff', '#ff4081', '#ffeb3b', '#00e5ff', '#76ff03']
const LIGHT_COLORS = ['#ff5252', '#ffd740', '#69f0ae', '#40c4ff', '#e040fb']

function kolam(fr: Frame, r: Rng, big = false) {
  const R = big ? 3.2 : 1.2
  const y = 0.19
  fr.add(G.cyl, '#f4efe4', [0, y - 0.005, 1.4 + R], [0, 0, 0], [R, 0.01, R])
  const rings = big ? 4 : 2
  for (let k = 1; k <= rings; k++) {
    const rr = (R * k) / (rings + 0.4)
    const n = 8 * k
    const col = r.pick(KOLAM_COLORS)
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      fr.add(G.sphereLo, col, [Math.cos(a) * rr, y, 1.4 + R + Math.sin(a) * rr], [0, 0, 0], [0.09, 0.02, 0.09])
    }
  }
  fr.add(G.cyl, r.pick(KOLAM_COLORS.slice(1)), [0, y + 0.004, 1.4 + R], [0, 0, 0], [R * 0.22, 0.012, R * 0.22])
}

function garland(fr: Frame, width: number, h: number, z: number) {
  for (let i = 0; i <= 18; i++) {
    const t = i / 18
    const x = (t - 0.5) * width
    const sag = Math.sin(t * Math.PI) * 0.5
    fr.add(G.sphereLo, i % 2 ? '#ff9800' : '#ffeb3b', [x, h - sag, z], [0, 0, 0], 0.12)
  }
  fr.add(G.box, '#4caf50', [width / 2, h - 0.6, z], [0, 0, 0], [0.1, 1.2, 0.1]).add(G.box, '#4caf50', [-width / 2, h - 0.6, z], [0, 0, 0], [0.1, 1.2, 0.1])
}

function stringLights(fr: Frame, width: number, h: number, z: number) {
  for (const x of [-width / 2, width / 2]) fr.add(G.cylLo, '#5d4037', [x, h / 2, z], [0, 0, 0], [0.06, h, 0.06])
  for (let s = 0; s < 3; s++) {
    for (let i = 0; i <= 24; i++) {
      const t = i / 24
      fr.light(LIGHT_COLORS[(i + s) % LIGHT_COLORS.length], [(t - 0.5) * width, h - 0.2 - s * 0.45 - Math.sin(t * Math.PI) * 0.6, z])
    }
  }
}

function lamps(fr: Frame, n: number) {
  for (let i = 0; i < n; i++) {
    const x = (i - (n - 1) / 2) * 0.55
    fr.add(G.cylLo, '#a1572c', [x, 0.21, 0.6], [0, 0, 0], [0.11, 0.06, 0.11])
    fr.light('#ffb74d', [x, 0.3, 0.6], 0.045)
  }
}

function banner(fr: Frame, r: Rng, z: number) {
  const col = r.pick(['#d32f2f', '#7b1fa2', '#1976d2', '#f57c00', '#388e3c'])
  fr.add(G.cylLo, '#9e9e9e', [-2.2, 2.5, z], [0, 0, 0], [0.06, 5, 0.06]).add(G.cylLo, '#9e9e9e', [2.2, 2.5, z], [0, 0, 0], [0.06, 5, 0.06])
  fr.add(G.box, col, [0, 4.1, z], [0, 0, 0], [4.3, 1.3, 0.04]).add(G.box, '#ffeb3b', [0, 4.1, z + 0.03], [0, 0, 0], [3.6, 0.25, 0.02])
}

function flags(fr: Frame, z: number) {
  for (const x of [-3, 0, 3]) {
    fr.add(G.cylLo, '#e0e0e0', [x, 3, z], [0, 0, 0], [0.05, 6, 0.05])
    fr.add(G.box, '#ff9933', [x + 0.65, 5.6, z], [0, 0, 0], [1.2, 0.27, 0.02]).add(G.box, '#ffffff', [x + 0.65, 5.33, z], [0, 0, 0], [1.2, 0.27, 0.02]).add(G.box, '#138808', [x + 0.65, 5.06, z], [0, 0, 0], [1.2, 0.27, 0.02])
    fr.add(G.torus, '#000080', [x + 0.65, 5.33, z + 0.02], [0, 0, 0], 0.1)
  }
}

function sugarcane(fr: Frame) {
  for (const x of [-1.6, 1.6]) {
    for (let k = 0; k < 2; k++) {
      fr.add(G.cylLo, '#558b2f', [x + k * 0.12, 1.5, 0.3], [0, 0, x > 0 ? -0.08 : 0.08], [0.05, 3, 0.05])
      fr.add(G.cone4, '#7cb342', [x + k * 0.12 + (x > 0 ? -0.15 : 0.15), 3.2, 0.3], [0, 0, x > 0 ? -0.5 : 0.5], [0.3, 0.9, 0.1])
    }
  }
  fr.add(G.cylLo, '#8d6e63', [0.9, 0.4, 1.5], [0, 0, 0], [0.32, 0.45, 0.32]).add(G.cylLo, '#fff8e1', [0.9, 0.66, 1.5], [0, 0, 0], [0.26, 0.08, 0.26]) // pongal pot
}

function golu(fr: Frame, r: Rng) {
  for (let s = 0; s < 5; s++) {
    fr.add(G.box, '#c62828', [0, 0.2 + s * 0.28, 1.6 - s * 0.32], [0, 0, 0], [3, 0.28, 0.4])
    for (let i = 0; i < 7; i++) fr.add(G.cylLo, r.pick(['#ffca28', '#42a5f5', '#ec407a', '#66bb6a', '#ffffff']), [-1.2 + i * 0.4, 0.45 + s * 0.28, 1.6 - s * 0.32], [0, 0, 0], [0.07, 0.24, 0.07])
  }
}

function ganesha(fr: Frame) {
  fr.add(G.box, '#ffffff', [0, 0.5, 2], [0, 0, 0], [1.4, 1, 1.4])
  fr.add(G.sphere, '#ff8f00', [0, 1.45, 2], [0, 0, 0], [0.55, 0.55, 0.45]).add(G.sphere, '#ff8f00', [0, 2.15, 2.05], [0, 0, 0], 0.36)
  fr.add(G.cylLo, '#ff8f00', [0, 1.85, 2.38], [0.5, 0, 0], [0.09, 0.55, 0.09])
  fr.add(G.cone, '#ffd600', [0, 2.6, 2.05], [0, 0, 0], [0.22, 0.4, 0.22])
  fr.add(G.sphereLo, '#ff8f00', [0.36, 2.2, 2], [0, 0, 0], [0.12, 0.28, 0.24]).add(G.sphereLo, '#ff8f00', [-0.36, 2.2, 2], [0, 0, 0], [0.12, 0.28, 0.24])
  // pandal canopy
  for (const [x, z] of [[-1.3, 1], [1.3, 1], [-1.3, 3], [1.3, 3]]) fr.add(G.cylLo, '#8d6e63', [x, 1.6, z], [0, 0, 0], [0.06, 3.2, 0.06])
  fr.add(G.box, '#e91e63', [0, 3.25, 2], [0, 0, 0], [2.9, 0.12, 2.3])
}

function stage(fr: Frame) {
  fr.add(G.box, '#5d4037', [0, 0.45, 3], [0, 0, 0], [6, 0.9, 3]).add(G.box, '#283593', [0, 2.6, 1.6], [0, 0, 0], [6, 3.4, 0.1])
  fr.add(G.box, '#ffd600', [0, 3.9, 1.65], [0, 0, 0], [5, 0.4, 0.05])
  for (let i = 0; i < 8; i++) fr.light(LIGHT_COLORS[i % LIGHT_COLORS.length], [-2.8 + i * 0.8, 4.35, 1.7], 0.12)
}

function cricket(x: number, z: number, b: GeoBuilder) {
  for (const dz of [-9, 9]) for (const dx of [-0.12, 0, 0.12]) b.add(G.cylLo, '#f5deb3', [x + dx, 0.55, z + dz], [0, 0, 0], [0.025, 0.72, 0.025])
  b.add(G.box, '#c2a878', [x, 0.19, z], [0, 0, 0], [2.4, 0.02, 20])
}

/** Temple car (ther) for Chithirai: a tiered wooden chariot that circles the temple block when live. */
function makeChariot() {
  const g = new GeoBuilder()
  g.add(G.box, '#6d4c41', [0, 1.4, 0], [0, 0, 0], [4, 1.6, 5]).add(G.box, '#8d6e63', [0, 2.6, 0], [0, 0, 0], [3.4, 0.8, 4.2])
  for (const [x, z] of [[2.1, 1.6], [-2.1, 1.6], [2.1, -1.6], [-2.1, -1.6]]) g.add(G.cyl, '#3e2723', [x, 0.9, z], [0, 0, Math.PI / 2], [0.9, 0.35, 0.9])
  for (const [x, z] of [[1.4, 1.8], [-1.4, 1.8], [1.4, -1.8], [-1.4, -1.8]]) g.add(G.cylLo, '#ffd54f', [x, 4, z], [0, 0, 0], [0.12, 2.4, 0.12])
  g.add(G.cone4, '#d32f2f', [0, 7, 0], [0, Math.PI / 4, 0], [3.4, 3.4, 3.4]).add(G.cone4, '#ffeb3b', [0, 8.6, 0], [0, Math.PI / 4, 0], [1.8, 1.4, 1.8])
  for (let k = 0; k < 6; k++) g.add(G.box, k % 2 ? '#ffffff' : '#e53935', [0, 5.2 + k * 0.05, 0], [0, (k * Math.PI) / 6, 0], [3.6, 0.06, 0.4])
  g.add(G.sphere, '#ffd600', [0, 9.5, 0], [0, 0, 0], 0.35)
  return g.build()
}

/**
 * Festival and city-event decorations, rebuilt only when the set of active events changes:
 * kolam and lamps at homes, garlands, string lights, banners, flags, golu steps, a Ganesha
 * pandal, stages, cricket pitch and the Chithirai temple chariot.
 */
export function FestivalDecor({ density }: { density: number }) {
  const getWorld = useWorldGetter()
  const [key, setKey] = useState('')
  const glowMat = useMemo(() => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }), [])
  const chariotGeo = useMemo(makeChariot, [])
  const chariot = useRef<THREE.Mesh>(null)

  const built = useMemo(() => {
    const w = getWorld()
    if (!w || !key) return null
    const b = new GeoBuilder()
    const glow = new GeoBuilder()
    const r = new Rng(w.clock.dayIndex * 13 + 5)
    const at = (locId: string) => {
      const loc = LOCATION_BY_ID[locId]
      if (!loc) return null
      const e = entranceOf(loc)
      return new Frame(b, glow, e.door.x, e.door.z, e.facing)
    }
    // Residential doorsteps (houses and traditional homes), thinned by the quality profile
    const homes = BUILDINGS.filter((h) => (h.style === 'house' || h.style === 'traditional') && r.chance(density * 0.8))
    for (const a of w.events.active) {
      const tags = new Set<DecorTag>(a.def.decor)
      const spots = a.kind === 'festival' ? (a.def as FestivalDef).hotspots : [(a.def as CityEventDef).location]
      for (const id of spots) {
        const fr = at(id)
        if (!fr) continue
        if (tags.has('kolam') || tags.has('rangoliBig')) kolam(fr, r, LOCATION_BY_ID[id].kind === 'temple')
        if (tags.has('flowers')) garland(fr, 5, 3.6, 0.4)
        if (tags.has('stringLights')) stringLights(fr, 7, 5, 0.9)
        if (tags.has('banners')) banner(fr, r, 1.4)
        if (tags.has('flags')) flags(fr, 1.1)
        if (tags.has('lamps')) lamps(fr, 9)
        if (tags.has('sugarcane')) sugarcane(fr)
        if (tags.has('golu')) golu(fr, r)
        if (tags.has('ganesha') && LOCATION_BY_ID[id].kind === 'temple') ganesha(fr)
        if (tags.has('stage')) stage(fr)
        if (tags.has('cricket')) {
          const c = blockCenter(LOCATION_BY_ID[id].block[0], LOCATION_BY_ID[id].block[1])
          cricket(c.x, c.z, b)
        }
      }
      if (a.kind === 'festival') {
        for (const h of homes) {
          const fr = new Frame(b, glow, h.x + Math.sin(h.facing) * (h.d / 2), h.z + Math.cos(h.facing) * (h.d / 2), h.facing)
          if (tags.has('kolam')) kolam(fr, r)
          if (tags.has('lamps')) lamps(fr, 5)
          if (tags.has('sugarcane')) sugarcane(fr)
          if (tags.has('stringLights') && r.chance(0.5)) stringLights(fr, 4, 3.4, 0.4)
          if (tags.has('flowers') && r.chance(0.5)) garland(fr, 2.4, 2.6, 0.2)
        }
      }
    }
    const solid = b.empty ? null : new THREE.Mesh(b.build(), sharedMaterial())
    if (solid) solid.castShadow = true
    const lights = glow.empty ? null : new THREE.Mesh(glow.build(), glowMat)
    return { solid, lights }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, density])

  useEffect(
    () => () => {
      built?.solid?.geometry.dispose()
      built?.lights?.geometry.dispose()
    },
    [built],
  )
  useEffect(() => () => (glowMat.dispose(), chariotGeo.dispose()), [glowMat, chariotGeo])

  useFrame((_, dt) => {
    const w = getWorld()
    if (!w) return
    const k = w.events.active.map((a) => a.id).join('|')
    if (k !== key) setKey(k)
    const hour = w.clock.hourFloat
    if (built?.lights) built.lights.visible = hour > 17.5 || hour < 6.5 || w.weather.state.cloud > 0.8
    // Chariot procession around the temple block (roads at x/z = -40 and 0)
    const live = w.events.isLive('chithirai')
    if (chariot.current) {
      chariot.current.visible = w.events.isActive('chithirai')
      if (live) {
        const u = ((w.clock.totalMinutes / 120) % 1 + 1) % 1
        const P: [number, number][] = [[-40, 0], [0, 0], [0, -40], [-40, -40]]
        const seg = Math.floor(u * 4)
        const t = u * 4 - seg
        const a = P[seg]
        const bb = P[(seg + 1) % 4]
        chariot.current.position.set(a[0] + (bb[0] - a[0]) * t, 0.02, a[1] + (bb[1] - a[1]) * t)
        const yaw = Math.atan2(bb[0] - a[0], bb[1] - a[1])
        chariot.current.rotation.y += Math.atan2(Math.sin(yaw - chariot.current.rotation.y), Math.cos(yaw - chariot.current.rotation.y)) * Math.min(1, dt * 2)
      } else chariot.current.position.set(-20, 0.02, -1)
    }
  })

  return (
    <group>
      {built?.solid && <primitive object={built.solid} />}
      {built?.lights && <primitive object={built.lights} />}
      <mesh ref={chariot} geometry={chariotGeo} material={sharedMaterial()} castShadow visible={false} />
    </group>
  )
}
