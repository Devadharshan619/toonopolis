import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useWorldGetter } from './useWorld'

const MAX = 600
interface P {
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  life: number
  max: number
  spin: number
  size: number
  color: THREE.Color
  gravity: number
  ground: boolean
}

const PALETTES: Record<string, string[]> = {
  confetti: ['#ff4081', '#ffd740', '#69f0ae', '#40c4ff', '#e040fb', '#ff6e40'],
  splash: ['#81d4fa', '#b3e5fc', '#4fc3f7'],
  lamps: ['#ffb74d', '#ffd54f', '#ff8a65'],
  kolam: ['#ffffff', '#ff4081', '#ffeb3b', '#00e5ff'],
}

/** Story particle effects (confetti, splash, lamp glow, kolam dots) bursting at the scene anchor. */
export function SceneFX() {
  const getWorld = useWorldGetter()
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.16, 0.1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }), MAX)
    m.count = 0
    m.frustumCulled = false
    m.setColorAt(0, new THREE.Color('#fff'))
    return m
  }, [])
  useEffect(() => () => (mesh.geometry.dispose(), (mesh.material as THREE.Material).dispose()), [mesh])
  const parts = useRef<P[]>([])
  const seen = useRef(new Set<string>())
  const o = useMemo(() => new THREE.Object3D(), [])

  useFrame((state, dt) => {
    const w = getWorld()
    if (!w) return
    const view = w.screenplay.view
    if (view && w.screenplay.active) {
      view.fx.forEach((f, i) => {
        const key = `${view.storyId}|${i}|${f.t.toFixed(2)}`
        if (seen.current.has(key) || f.id === 'flash') return
        seen.current.add(key)
        const A = w.screenplay.anchor
        const pal = PALETTES[f.id] ?? PALETTES.confetti
        const n = f.id === 'confetti' ? 260 : f.id === 'splash' ? 120 : 90
        for (let k = 0; k < n && parts.current.length < MAX; k++) {
          const a = Math.random() * Math.PI * 2
          const r = Math.random()
          const base = { color: new THREE.Color(pal[k % pal.length]), spin: (Math.random() - 0.5) * 12, ground: false }
          if (f.id === 'confetti') parts.current.push({ ...base, x: A.x + Math.cos(a) * r * 3, y: 5 + Math.random() * 3, z: A.z + Math.sin(a) * r * 3, vx: Math.cos(a) * 1.5, vy: Math.random() * 2, vz: Math.sin(a) * 1.5, life: 0, max: 4 + Math.random() * 2, size: 1, gravity: 1.6 })
          else if (f.id === 'splash') parts.current.push({ ...base, x: A.x + Math.cos(a) * 0.5, y: 0.2, z: A.z + Math.sin(a) * 0.5, vx: Math.cos(a) * (2 + r * 3), vy: 3 + Math.random() * 4, vz: Math.sin(a) * (2 + r * 3), life: 0, max: 1.4, size: 0.7, gravity: 9.8 })
          else if (f.id === 'lamps') parts.current.push({ ...base, x: A.x + Math.cos(a) * (2 + r * 4), y: 0.4, z: A.z + Math.sin(a) * (2 + r * 4), vx: 0, vy: 0.3 + Math.random() * 0.5, vz: 0, life: 0, max: 5, size: 0.8, gravity: 0, spin: 0 })
          else parts.current.push({ ...base, x: A.x, y: 0.2, z: A.z, vx: Math.cos(a) * (0.5 + r * 2.5), vy: 0, vz: Math.sin(a) * (0.5 + r * 2.5), life: 0, max: 6, size: 1.2, gravity: 0, spin: 0, ground: true })
        }
      })
    } else if (seen.current.size) seen.current.clear()

    const list = parts.current
    let n = 0
    const t = state.clock.elapsedTime
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i]
      p.life += dt
      if (p.life > p.max) {
        list.splice(i, 1)
        continue
      }
      p.vy -= p.gravity * dt
      if (p.gravity && p.gravity < 5) {
        p.vx *= 0.98
        p.vz *= 0.98
        p.vy = Math.max(p.vy, -1.4)
      }
      if (p.ground) {
        p.vx *= 1 - dt * 1.5
        p.vz *= 1 - dt * 1.5
      }
      p.x += p.vx * dt
      p.y = Math.max(0.2, p.y + p.vy * dt)
      p.z += p.vz * dt
      const fade = 1 - p.life / p.max
      o.position.set(p.x, p.y, p.z)
      if (p.ground) o.rotation.set(-Math.PI / 2, 0, 0)
      else o.rotation.set(t * p.spin, t * p.spin * 0.7, 0)
      o.scale.setScalar(p.size * (0.4 + fade * 0.6))
      o.updateMatrix()
      mesh.setMatrixAt(n, o.matrix)
      mesh.setColorAt(n, p.color)
      n++
    }
    mesh.count = n
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  })
  return <primitive object={mesh} />
}
