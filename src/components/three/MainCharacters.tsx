import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { CharacterRig } from '@/game/rendering/CharacterRig'
import { personalVehicle } from '@/game/rendering/vehicleModels'
import { sharedMaterial } from '@/game/rendering/geoUtils'
import { CHARACTERS } from '@/game/characters/characterDefinitions'
import type { CharacterId } from '@/game/core/types'
import { dampAngle } from '@/utils/math'
import { useWorldGetter } from './useWorld'
import { groundY } from './sceneShared'
import { makeLabelSprite } from './labelSprite'

interface Entry {
  id: CharacterId
  group: THREE.Group
  rig: CharacterRig
  label: THREE.Sprite
  vehicle: THREE.Mesh | null
  ring: THREE.Mesh
  lastX: number
  lastZ: number
  speed: number
  yaw: number
}

/**
 * Renders the ten main characters with full procedural rigs. Positions come from the simulation
 * (CharacterManager); this component only mirrors them, smoothing yaw and deriving speed for gait.
 */
export function MainCharacters({ nameTags }: { nameTags: boolean }) {
  const getWorld = useWorldGetter()
  const entries = useMemo<Entry[]>(() => {
    const ringGeo = new THREE.RingGeometry(0.55, 0.75, 32)
    return CHARACTERS.map((def) => {
      const group = new THREE.Group()
      const rig = new CharacterRig(def.appearance, { shadow: true })
      group.add(rig.root)
      const label = makeLabelSprite([def.name.ta, def.name.en], { color: def.color, scale: 0.9 })
      label.position.y = def.appearance.height * 1.9 + 0.35
      group.add(label)
      let vehicle: THREE.Mesh | null = null
      if (def.vehicle) {
        vehicle = new THREE.Mesh(personalVehicle(def.vehicle, def.vehicle === 'auto' ? '#ffd60a' : def.color), sharedMaterial())
        vehicle.castShadow = true
        vehicle.visible = false
        group.add(vehicle)
      }
      const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: def.color, transparent: true, opacity: 0.85, depthWrite: false }))
      ring.rotation.x = -Math.PI / 2
      ring.position.y = 0.03
      ring.visible = false
      group.add(ring)
      group.name = `char_${def.id}`
      return { id: def.id, group, rig, label, vehicle, ring, lastX: 0, lastZ: 0, speed: 0, yaw: 0 }
    })
  }, [])

  useEffect(
    () => () => {
      for (const e of entries) {
        e.rig.dispose()
        ;(e.label.userData.dispose as () => void)()
        e.vehicle?.geometry.dispose()
        ;(e.ring.material as THREE.Material).dispose()
      }
      entries[0]?.ring.geometry.dispose()
    },
    [entries],
  )

  useFrame((_, dt) => {
    const w = getWorld()
    if (!w) return
    const view = w.screenplay.view
    const speaker = view?.line?.speaker
    for (const e of entries) {
      const ch = w.characters.get(e.id)
      if (!ch) continue
      const hidden = ch.indoor || ch.riding === 'bus'
      e.group.visible = !hidden
      if (hidden) {
        e.lastX = ch.x
        e.lastZ = ch.z
        continue
      }
      const d = Math.hypot(ch.x - e.lastX, ch.z - e.lastZ)
      const inst = dt > 0 ? Math.min(12, d / dt) : 0
      e.speed += (inst - e.speed) * Math.min(1, dt * 8)
      e.lastX = ch.x
      e.lastZ = ch.z
      e.yaw = dampAngle(e.yaw, ch.yaw, 10, dt)
      e.group.position.set(ch.x, groundY(ch.x, ch.z), ch.z)
      e.group.rotation.y = e.yaw
      const riding = ch.riding === 'auto' || ch.riding === 'scooter'
      if (e.vehicle) e.vehicle.visible = riding
      e.rig.root.position.set(0, riding ? (ch.riding === 'auto' ? 0.15 : 0.28) : 0, riding ? (ch.riding === 'auto' ? 0.55 : -0.05) : 0)
      e.rig.state = ch.animOverride?.state ?? (riding ? 'sit' : ch.anim)
      e.rig.expression = ch.expression
      e.rig.talking = speaker === e.id || (!!ch.speech.text && ch.speech.until > w.realTime)
      e.rig.setProps({ ...ch.props, stool: false })
      e.rig.update(dt, ch.stride, e.speed)
      e.label.visible = nameTags && !view
      e.ring.visible = ch.controlled && !view
    }
  })

  return (
    <group>
      {entries.map((e) => (
        <primitive key={e.id} object={e.group} />
      ))}
    </group>
  )
}
