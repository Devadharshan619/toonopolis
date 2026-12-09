import * as THREE from 'three'
import { CharacterRig } from '@/game/rendering/CharacterRig'
import { CHARACTERS } from '@/game/characters/characterDefinitions'
import type { CharacterId } from '@/game/core/types'

let cache: Partial<Record<CharacterId, string>> | null = null

/**
 * Renders a head-and-shoulders portrait of every character once with a single offscreen renderer
 * and returns data URLs (kept in memory only). Returns {} when WebGL is unavailable.
 */
export function getPortraits(): Partial<Record<CharacterId, string>> {
  if (cache) return cache
  cache = {}
  let renderer: THREE.WebGLRenderer | null = null
  try {
    const canvas = document.createElement('canvas')
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: true })
    renderer.setSize(220, 260, false)
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    const scene = new THREE.Scene()
    scene.add(new THREE.HemisphereLight('#ffffff', '#8a6a50', 1.5))
    const d = new THREE.DirectionalLight('#fff4e0', 2.2)
    d.position.set(1.5, 3, 3)
    scene.add(d)
    const cam = new THREE.PerspectiveCamera(30, 220 / 260, 0.1, 20)
    for (const def of CHARACTERS) {
      const rig = new CharacterRig(def.appearance, { shadow: false })
      rig.state = 'idle'
      rig.expression = 'happy'
      rig.root.rotation.y = 0.3
      for (let i = 0; i < 40; i++) rig.update(1 / 30, 0, 0)
      scene.add(rig.root)
      const h = def.appearance.height
      cam.position.set(0, 1.72 * h, 1.55)
      cam.lookAt(0, 1.62 * h, 0)
      renderer.render(scene, cam)
      cache[def.id] = canvas.toDataURL('image/png')
      scene.remove(rig.root)
      rig.dispose()
    }
  } catch {
    /* no WebGL: cards fall back to illustrated initials */
  } finally {
    renderer?.dispose()
    renderer?.forceContextLoss()
  }
  return cache
}
