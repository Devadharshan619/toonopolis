import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { LOCATION_BY_ID, entranceOf } from '@/game/world/cityLayout'
import type { Route } from '@/game/navigation/Pathfinding'
import { useWorldGetter } from './useWorld'
import { groundY } from './sceneShared'

const MAX_DOTS = 500
const SPACING = 1.6

/** Animated breadcrumb trail along the player's active route plus a pulsing destination marker. */
export function RouteLine() {
  const getWorld = useWorldGetter()
  const dots = useMemo(() => {
    const m = new THREE.InstancedMesh(new THREE.CircleGeometry(0.28, 12).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffd23f', transparent: true, opacity: 0.9, depthWrite: false }), MAX_DOTS)
    m.count = 0
    m.frustumCulled = false
    m.renderOrder = 3
    return m
  }, [])
  const marker = useMemo(() => {
    const g = new THREE.Group()
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.1, 1.5, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ff3d7f', transparent: true, opacity: 0.8, depthWrite: false }))
    const pin = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.2, 16).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ff3d7f' }))
    pin.position.y = 2.6
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), new THREE.MeshBasicMaterial({ color: '#ff3d7f' }))
    ball.position.y = 3.4
    g.add(ring, pin, ball)
    g.visible = false
    return { g, ring, pin, ball }
  }, [])
  const state = useMemo(() => ({ route: null as Route | null, samples: [] as { x: number; z: number; d: number }[] }), [])

  useEffect(
    () => () => {
      dots.geometry.dispose()
      ;(dots.material as THREE.Material).dispose()
      marker.g.traverse((o) => {
        if (o instanceof THREE.Mesh) {
          o.geometry.dispose()
          ;(o.material as THREE.Material).dispose()
        }
      })
    },
    [dots, marker],
  )

  const o = useMemo(() => new THREE.Object3D(), [])
  useFrame(({ clock }) => {
    const w = getWorld()
    const p = w?.player
    const route = p?.route ?? null
    if (!w || !p || !route || w.screenplay.active) {
      dots.count = 0
      marker.g.visible = false
      state.route = null
      return
    }
    if (route !== state.route) {
      state.route = route
      state.samples = []
      const pts = route.points
      let acc = 0
      let carry = 0
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1]
        const b = pts[i]
        const L = Math.hypot(b.x - a.x, b.z - a.z)
        for (let t = carry; t < L; t += SPACING) {
          if (state.samples.length >= MAX_DOTS) break
          state.samples.push({ x: a.x + ((b.x - a.x) * t) / L, z: a.z + ((b.z - a.z) * t) / L, d: acc + t })
        }
        carry = (carry - L) % SPACING
        if (carry < 0) carry += SPACING
        acc += L
      }
    }
    // Hide dots already passed (closest sample to player)
    let start = 0
    let best = Infinity
    state.samples.forEach((s, i) => {
      const d = (s.x - p.x) ** 2 + (s.z - p.z) ** 2
      if (d < best) {
        best = d
        start = i
      }
    })
    const t = clock.elapsedTime
    let n = 0
    for (let i = start; i < state.samples.length; i++) {
      const s = state.samples[i]
      const pulse = 0.75 + 0.35 * Math.max(0, Math.sin(s.d * 0.5 - t * 6))
      o.position.set(s.x, groundY(s.x, s.z) + 0.04, s.z)
      o.scale.setScalar(pulse)
      o.updateMatrix()
      dots.setMatrixAt(n++, o.matrix)
    }
    dots.count = n
    dots.instanceMatrix.needsUpdate = true
    const dest = route.destination ? LOCATION_BY_ID[route.destination] : null
    const end = dest ? entranceOf(dest).door : route.points[route.points.length - 1]
    marker.g.visible = !!end
    if (end) {
      marker.g.position.set(end.x, groundY(end.x, end.z) + 0.05, end.z)
      const k = 1 + 0.15 * Math.sin(t * 4)
      marker.ring.scale.set(k, 1, k)
      marker.pin.position.y = 2.6 + Math.sin(t * 3) * 0.25
      marker.ball.position.y = marker.pin.position.y + 0.8
    }
  })

  return (
    <group>
      <primitive object={dots} />
      <primitive object={marker.g} />
    </group>
  )
}
