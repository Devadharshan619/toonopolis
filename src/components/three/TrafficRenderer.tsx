import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { vehicleGeometries } from '@/game/rendering/vehicleModels'
import { sharedMaterial, GeoBuilder, G } from '@/game/rendering/geoUtils'
import type { VehicleType } from '@/game/navigation/TrafficEngine'
import { useWorldGetter } from './useWorld'

const TYPES: VehicleType[] = ['car', 'bus', 'auto', 'motorcycle', 'scooter', 'bicycle', 'van']
const MAX_PER_TYPE = 48
const WHITE = new THREE.Color('#ffffff')

function buildTrain() {
  const g = new GeoBuilder()
  const cars = 6
  for (let i = 0; i < cars; i++) {
    const z = -i * 14
    const engine = i === 0
    g.add(G.box, engine ? '#1565c0' : '#c62828', [0, 2.0, z], [0, 0, 0], [3, 3, 13])
    g.add(G.box, '#fdd835', [0, 1.1, z], [0, 0, 0], [3.05, 0.25, 13.05])
    g.add(G.box, '#424242', [0, 3.6, z], [0, 0, 0], [2.8, 0.25, 12.6])
    for (let k = -5; k <= 5; k += 1.4) {
      g.add(G.box, '#263238', [1.53, 2.3, z + k], [0, 0, 0], [0.04, 0.8, 0.9])
      g.add(G.box, '#263238', [-1.53, 2.3, z + k], [0, 0, 0], [0.04, 0.8, 0.9])
    }
    for (const wz of [-4.5, 4.5]) g.add(G.box, '#212121', [0, 0.45, z + wz], [0, 0, 0], [2.6, 0.7, 2.2])
    if (engine) g.add(G.box, '#fff59d', [0, 2.6, z + 6.55], [0, 0, 0], [0.6, 0.4, 0.05])
  }
  return g.build()
}

/**
 * Vehicles are drawn per type as two InstancedMeshes (tinted body + fixed-colour details), i.e.
 * 14 draw calls for all traffic. A suburban train crosses the northern railway every few
 * game-hours, independent of road traffic.
 */
export function TrafficRenderer({ shadows }: { shadows: boolean }) {
  const getWorld = useWorldGetter()
  const meshes = useMemo(() => {
    const mat = sharedMaterial()
    return TYPES.map((type) => {
      const [bodyGeo, detGeo] = vehicleGeometries(type)
      const body = new THREE.InstancedMesh(bodyGeo, mat, MAX_PER_TYPE)
      const det = new THREE.InstancedMesh(detGeo, mat, MAX_PER_TYPE)
      for (const m of [body, det]) {
        m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
        m.setColorAt(0, WHITE)
        m.count = 0
        m.castShadow = shadows
        m.frustumCulled = false
      }
      body.name = `veh_${type}`
      return { type, body, det }
    })
  }, [shadows])
  const train = useMemo(() => {
    const m = new THREE.Mesh(buildTrain(), sharedMaterial())
    m.castShadow = shadows
    m.rotation.y = Math.PI / 2
    m.position.set(-400, 0.12, -130)
    return m
  }, [shadows])

  useEffect(
    () => () => {
      for (const m of meshes) {
        m.body.geometry.dispose()
        m.det.geometry.dispose()
      }
      train.geometry.dispose()
    },
    [meshes, train],
  )

  const tmp = useMemo(() => ({ o: new THREE.Object3D(), c: new Map<string, THREE.Color>() }), [])

  useFrame(() => {
    const w = getWorld()
    if (!w) return
    const counts = new Map<VehicleType, number>()
    const byType = new Map(meshes.map((m) => [m.type, m]))
    const { o, c } = tmp
    for (const v of w.traffic.vehicles) {
      if (!v.active && v.parkSlot < 0) continue
      const m = byType.get(v.type)
      if (!m) continue
      const i = counts.get(v.type) ?? 0
      if (i >= MAX_PER_TYPE) continue
      o.position.set(v.rx, 0.01, v.rz)
      o.rotation.set(0, v.ryaw, 0)
      o.updateMatrix()
      m.body.setMatrixAt(i, o.matrix)
      m.det.setMatrixAt(i, o.matrix)
      let col = c.get(v.color)
      if (!col) c.set(v.color, (col = new THREE.Color(v.color)))
      m.body.setColorAt(i, col)
      m.det.setColorAt(i, WHITE)
      counts.set(v.type, i + 1)
    }
    for (const m of meshes) {
      const n = counts.get(m.type) ?? 0
      m.body.count = m.det.count = n
      m.body.instanceMatrix.needsUpdate = m.det.instanceMatrix.needsUpdate = true
      if (m.body.instanceColor) m.body.instanceColor.needsUpdate = true
      if (m.det.instanceColor) m.det.instanceColor.needsUpdate = true
    }
    // Train: one crossing every 3 game hours, between 05:00 and 23:00, taking ~40 real seconds
    const mins = w.clock.totalMinutes % 180
    const hour = w.clock.hourFloat
    const running = hour > 5 && hour < 23 && mins < 40
    train.visible = running
    if (running) train.position.x = -420 + (mins / 40) * 840
  })

  return (
    <group>
      {meshes.map((m) => (
        <group key={m.type}>
          <primitive object={m.body} />
          <primitive object={m.det} />
        </group>
      ))}
      <primitive object={train} />
    </group>
  )
}
