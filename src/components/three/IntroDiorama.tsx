import { useEffect, useMemo } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { BUILDINGS, type BuildingSpec } from '@/game/world/cityLayout'
import { buildTemple } from '@/game/environment/landmarks'
import { buildHouse, buildTraditional, buildTeaStall, type Builders } from '@/game/environment/BuildingManager'
import { GeoBuilder, G, sharedMaterial } from '@/game/rendering/geoUtils'
import { personalVehicle } from '@/game/rendering/vehicleModels'
import { CharacterRig } from '@/game/rendering/CharacterRig'
import { CHARACTER_BY_ID } from '@/game/characters/characterDefinitions'
import type { CharacterId } from '@/game/core/types'
import { SkyDome, skyUniforms } from './SkyDome'

function buildDiorama() {
  const b: Builders = { walls: new GeoBuilder(), windows: new GeoBuilder(), glow: new GeoBuilder(), signs: [] }
  const temple = BUILDINGS.find((s) => s.locationId === 'temple')
  if (temple) buildTemple({ ...temple, x: 0, z: -6, facing: 0 }, b)
  const pick = (style: BuildingSpec['style'], n: number) => BUILDINGS.filter((s) => s.style === style).slice(0, n)
  const ring: [BuildingSpec, number, number, number][] = []
  const houses = [...pick('traditional', 3), ...pick('house', 4)]
  houses.forEach((s, i) => {
    const a = -Math.PI * 0.85 + (i / (houses.length - 1)) * Math.PI * 0.7
    const r = 31
    ring.push([s, Math.sin(a) * r, Math.cos(a) * r * 0.9 + 4, Math.atan2(-Math.sin(a), -Math.cos(a))])
  })
  for (const [s, x, z, f] of ring) (s.style === 'traditional' ? buildTraditional : buildHouse)({ ...s, x, z, facing: f }, b)
  const tea = BUILDINGS.find((s) => s.style === 'teastall')
  if (tea) buildTeaStall({ ...tea, x: 22, z: 20, facing: -Math.PI * 0.75 }, b, 'intro')
  const ground = new GeoBuilder()
  ground.add(G.cyl, '#9ccc65', [0, -0.3, 4], [0, 0, 0], [48, 0.6, 48])
  ground.add(G.cyl, '#4a4f57', [0, 0.02, 4], [0, 0, 0], [24, 0.04, 24])
  ground.add(G.cyl, '#efe2c0', [0, 0.04, 4], [0, 0, 0], [19, 0.04, 19])
  for (let k = 0; k < 36; k++) {
    const a = (k / 36) * Math.PI * 2
    ground.add(G.box, '#f5f5f5', [Math.cos(a) * 21.5, 0.05, 4 + Math.sin(a) * 21.5], [0, -a, 0], [0.2, 0.02, 1.6])
  }
  for (let k = 0; k < 10; k++) {
    const a = (k / 10) * Math.PI * 2 + 0.3
    const x = Math.cos(a) * 42
    const z = 4 + Math.sin(a) * 42
    for (let i = 0; i < 6; i++) ground.add(G.cylLo, '#7a5c40', [x + i * i * 0.01, i * 0.9 + 0.45, z], [0, 0, 0], [0.2, 0.95, 0.2])
    for (let i = 0; i < 8; i++) {
      const aa = (i / 8) * Math.PI * 2
      ground.add(G.box, '#4caf50', [x + Math.cos(aa) * 1.2, 5.4, z + Math.sin(aa) * 1.2], [0, -aa, -0.5], [2.6, 0.05, 0.5])
    }
  }
  const mat = sharedMaterial()
  const meshes = [new THREE.Mesh(b.walls.build(), mat), new THREE.Mesh(b.windows.build(), new THREE.MeshBasicMaterial({ vertexColors: true, color: '#9fb6cc' })), new THREE.Mesh(ground.build(), mat)]
  if (!b.glow.empty) meshes.push(new THREE.Mesh(b.glow.build(), new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })))
  return meshes
}

const WALKERS: CharacterId[] = ['arun', 'priya', 'raju', 'meena', 'murugan']

function Diorama({ reducedMotion }: { reducedMotion: boolean }) {
  const meshes = useMemo(buildDiorama, [])
  const rigs = useMemo(() => WALKERS.map((id) => new CharacterRig(CHARACTER_BY_ID[id].appearance, { shadow: true })), [])
  const auto = useMemo(() => new THREE.Mesh(personalVehicle('auto', '#ffd60a'), sharedMaterial()), [])
  useEffect(
    () => () => {
      meshes.forEach((m) => m.geometry.dispose())
      rigs.forEach((r) => r.dispose())
      auto.geometry.dispose()
    },
    [meshes, rigs, auto],
  )
  useEffect(() => {
    skyUniforms.uTop.value.set('#5b8fd6')
    skyUniforms.uBottom.value.set('#ffd1a1')
    skyUniforms.uSunDir.value.set(0.6, 0.25, 0.4).normalize()
    skyUniforms.uSunColor.value.set('#ffc890')
    skyUniforms.uStars.value = 0
  }, [])
  useFrame(({ camera, clock }, dt) => {
    const t = clock.elapsedTime
    const a = reducedMotion ? 0.5 : t * 0.08
    camera.position.set(Math.sin(a) * 58, 30, 4 + Math.cos(a) * 58)
    camera.lookAt(0, 6, 4)
    rigs.forEach((r, i) => {
      const k = i === 4 ? 'idle' : 'walk'
      const ang = t * 0.09 * (i % 2 ? 1 : -1) + i * 1.3
      const R = 16.5 - (i % 2) * 1.4
      if (k === 'walk') {
        r.root.position.set(Math.cos(ang) * R, 0.06, 4 + Math.sin(ang) * R)
        const dir = i % 2 ? 1 : -1
        r.root.rotation.y = Math.atan2(-Math.sin(ang) * dir, Math.cos(ang) * dir)
        r.state = 'walk'
        r.update(dt, t * 1.45, 1.45)
      } else {
        r.root.position.set(19, 0.06, 18)
        r.root.rotation.y = -2.4
        r.state = Math.floor(t / 4) % 2 ? 'drink' : 'laugh'
        r.update(dt, 0, 0)
      }
    })
    const aa = t * 0.22
    auto.position.set(Math.cos(aa) * 21.5, 0.02, 4 + Math.sin(aa) * 21.5)
    auto.rotation.y = -aa
  })
  return (
    <>
      {meshes.map((m, i) => (
        <primitive key={i} object={m} />
      ))}
      {rigs.map((r, i) => (
        <primitive key={`r${i}`} object={r.root} />
      ))}
      <primitive object={auto} />
    </>
  )
}

/** Lightweight animated mini-city for the intro screen (one temple, a street ring, a few people). */
export function IntroDiorama({ reducedMotion }: { reducedMotion: boolean }) {
  return (
    <Canvas dpr={[1, 1.5]} camera={{ fov: 40, position: [50, 30, 50] }} gl={{ antialias: true }} onCreated={({ gl }) => (gl.toneMapping = THREE.ACESFilmicToneMapping)}>
      <fog attach="fog" args={['#f3c79a', 70, 200]} />
      <SkyDome />
      <hemisphereLight args={['#ffe2c4', '#6b5a44', 1.1]} />
      <directionalLight position={[40, 30, 25]} intensity={2.2} color="#ffd2a0" />
      <Diorama reducedMotion={reducedMotion} />
    </Canvas>
  )
}
