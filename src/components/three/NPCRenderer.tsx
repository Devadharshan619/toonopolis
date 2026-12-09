import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useWorldGetter } from './useWorld'
import { groundY } from './sceneShared'

const MAX = 220
type Part = 'torso' | 'pelvis' | 'skirt' | 'legL' | 'legR' | 'armL' | 'armR' | 'head' | 'hair' | 'umbrella'
const PARTS: Part[] = ['torso', 'pelvis', 'skirt', 'legL', 'legR', 'armL', 'armR', 'head', 'hair', 'umbrella']
const UMBRELLA_COLORS = ['#1d3557', '#e63946', '#2a9d8f', '#222222', '#6a4c93', '#f4a261'].map((c) => new THREE.Color(c))

function geometries(): Record<Part, THREE.BufferGeometry> {
  // Pivot-at-top limbs so rotation swings from hip/shoulder
  const leg = new THREE.CapsuleGeometry(0.075, 0.62, 3, 8).translate(0, -0.38, 0)
  const arm = new THREE.CapsuleGeometry(0.055, 0.5, 3, 8).translate(0, -0.3, 0)
  const umb = new THREE.ConeGeometry(0.75, 0.32, 10, 1, true).translate(0, 0.16, 0)
  const pole = new THREE.CylinderGeometry(0.015, 0.015, 0.9, 4).translate(0, -0.45, 0)
  const umbrella = mergeTwo(umb, pole)
  return {
    torso: new THREE.CapsuleGeometry(0.17, 0.32, 4, 10),
    pelvis: new THREE.BoxGeometry(0.32, 0.16, 0.2),
    skirt: new THREE.CylinderGeometry(0.16, 0.27, 0.86, 10).translate(0, -0.43, 0),
    legL: leg,
    legR: leg,
    armL: arm,
    armR: arm,
    head: new THREE.SphereGeometry(0.15, 12, 10),
    hair: new THREE.SphereGeometry(0.158, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
    umbrella,
  }
}

function mergeTwo(a: THREE.BufferGeometry, b: THREE.BufferGeometry) {
  const na = a.toNonIndexed()
  const nb = b.toNonIndexed()
  const g = new THREE.BufferGeometry()
  for (const k of ['position', 'normal'] as const) {
    const A = na.getAttribute(k).array as Float32Array
    const B = nb.getAttribute(k).array as Float32Array
    const out = new Float32Array(A.length + B.length)
    out.set(A)
    out.set(B, A.length)
    g.setAttribute(k, new THREE.BufferAttribute(out, 3))
  }
  return g
}

/**
 * Crowd renderer: every NPC is drawn from ten shared InstancedMeshes (torso, limbs, head, hair,
 * skirt, umbrella), i.e. ~10 draw calls for the whole population. Limbs swing from the walk
 * phase, celebrate/work/talk states get distinct arm poses. Indoor NPCs are skipped.
 */
export function NPCRenderer({ shadows }: { shadows: boolean }) {
  const getWorld = useWorldGetter()
  const meshes = useMemo(() => {
    const geos = geometries()
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.85 })
    const umbMat = new THREE.MeshStandardMaterial({ roughness: 0.6, side: THREE.DoubleSide })
    const out = {} as Record<Part, THREE.InstancedMesh>
    for (const p of PARTS) {
      const m = new THREE.InstancedMesh(geos[p], p === 'umbrella' ? umbMat : mat, MAX)
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
      m.setColorAt(0, new THREE.Color('#fff'))
      m.count = 0
      m.castShadow = shadows && (p === 'torso' || p === 'umbrella' || p === 'skirt')
      m.frustumCulled = false
      m.name = `npc_${p}`
      out[p] = m
    }
    return { out, geos, mat, umbMat }
  }, [shadows])

  useEffect(
    () => () => {
      const seen = new Set<THREE.BufferGeometry>()
      for (const g of Object.values(meshes.geos)) {
        if (seen.has(g)) continue
        seen.add(g)
        g.dispose()
      }
      meshes.mat.dispose()
      meshes.umbMat.dispose()
    },
    [meshes],
  )

  const tmp = useMemo(
    () => ({
      root: new THREE.Object3D(),
      part: new THREE.Object3D(),
      color: new THREE.Color(),
      cache: new Map<string, THREE.Color>(),
    }),
    [],
  )

  useFrame((state) => {
    const w = getWorld()
    if (!w) return
    const { out } = meshes
    const { root, part, cache } = tmp
    const col = (hex: string) => {
      let c = cache.get(hex)
      if (!c) cache.set(hex, (c = new THREE.Color(hex)))
      return c
    }
    const counts: Record<Part, number> = { torso: 0, pelvis: 0, skirt: 0, legL: 0, legR: 0, armL: 0, armR: 0, head: 0, hair: 0, umbrella: 0 }
    const put = (p: Part, color: THREE.Color, x: number, y: number, z: number, rx = 0, rz = 0, s = 1) => {
      const i = counts[p]
      if (i >= MAX) return
      part.position.set(x, y, z)
      part.rotation.set(rx, 0, rz)
      part.scale.setScalar(s)
      part.updateMatrix()
      part.matrix.premultiply(root.matrix)
      out[p].setMatrixAt(i, part.matrix)
      out[p].setColorAt(i, color)
      counts[p] = i + 1
    }
    const cam = state.camera.position
    const t = state.clock.elapsedTime
    for (const n of w.npcs.npcs) {
      if (n.state === 'indoor' || !n.visible) continue
      const dx = n.x - cam.x
      const dz = n.z - cam.z
      if (dx * dx + dz * dz > 260 * 260) continue
      const h = n.height
      root.position.set(n.x, groundY(n.x, n.z), n.z)
      root.rotation.set(0, n.yaw, 0)
      root.scale.set(h, h, h)
      root.updateMatrix()
      const moving = n.moving && n.state === 'walk'
      const ph = n.stride * 3.6
      const sw = moving ? Math.sin(ph) * 0.55 : 0
      const bob = moving ? Math.abs(Math.cos(ph)) * 0.03 : 0
      const skin = col(n.skin)
      const top = col(n.top)
      const bottom = col(n.bottom)
      let armL = -sw * 0.8
      let armR = sw * 0.8
      let armZ = 0.08
      if (n.state === 'celebrate') {
        const k = Math.sin(t * 6 + n.id)
        armL = -2.6 + k * 0.3
        armR = -2.6 - k * 0.3
        armZ = 0.3
      } else if (n.state === 'work') {
        armL = armR = -0.9 + Math.sin(t * 4 + n.id) * 0.25
      } else if (n.state === 'talk' || n.state === 'react') {
        armR = -0.6 + Math.sin(t * 3 + n.id) * 0.4
      }
      if (n.umbrella) armR = -1.4
      const hipY = 0.86 + bob
      if (n.female) put('skirt', bottom, 0, hipY + 0.04, 0)
      else {
        put('pelvis', bottom, 0, hipY, 0)
        put('legL', bottom, 0.09, hipY, 0, sw, 0)
        put('legR', bottom, -0.09, hipY, 0, -sw, 0)
      }
      put('torso', top, 0, hipY + 0.36, 0)
      put('armL', top, 0.23, hipY + 0.58, 0, armL, armZ)
      put('armR', top, -0.23, hipY + 0.58, 0, armR, -armZ)
      put('head', skin, 0, hipY + 0.88, 0.01)
      put('hair', col(n.hair), 0, hipY + 0.9, -0.012, -0.2, 0, n.female ? 1.06 : 1)
      if (n.umbrella) put('umbrella', UMBRELLA_COLORS[n.id % UMBRELLA_COLORS.length], -0.12, hipY + 1.45, 0.12)
    }
    for (const p of PARTS) {
      out[p].count = counts[p]
      out[p].instanceMatrix.needsUpdate = true
      if (out[p].instanceColor) out[p].instanceColor.needsUpdate = true
    }
  })

  return (
    <group>
      {PARTS.map((p) => (
        <primitive key={p} object={meshes.out[p]} />
      ))}
    </group>
  )
}
