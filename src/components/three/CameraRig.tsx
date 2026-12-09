import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { clamp, dampAngle } from '@/utils/math'
import { useWorldGetter } from './useWorld'
import { cameraState } from './sceneShared'
import { LOCATION_BY_ID, entranceOf } from '@/game/world/cityLayout'

const tmpA = new THREE.Vector3()

/**
 * One camera, three behaviours:
 *  - follow: third-person orbit around the controlled character (drag to orbit, wheel/pinch to zoom)
 *  - map: high isometric-style view (drag to pan, wheel/pinch to zoom)
 *  - cinematic: screenplay-driven shots (wide/two/close/over/low/top/orbit) with hard cuts
 */
export function CameraRig({ reducedMotion }: { reducedMotion: boolean }) {
  const getWorld = useWorldGetter()
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  const dom = useThree((s) => s.gl.domElement)
  const look = useMemo(() => new THREE.Vector3(0, 0, 0), [])
  const desiredPos = useMemo(() => new THREE.Vector3(), [])
  const desiredLook = useMemo(() => new THREE.Vector3(), [])
  const lastShot = useRef('')
  const lastPan = useRef(-10)
  const lastOrbit = useRef(-10)
  const first = useRef(true)
  const lastPlayer = useRef<string | null>(null)
  const effPitch = useRef(cameraState.pitch)

  useEffect(() => {
    const pointers = new Map<number, { x: number; y: number }>()
    let pinch = 0
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
      dom.setPointerCapture?.(e.pointerId)
      cameraState.dragging = true
    }
    const move = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId)
      if (!prev) return
      const w = getWorld()
      const dx = e.clientX - prev.x
      const dy = e.clientY - prev.y
      prev.x = e.clientX
      prev.y = e.clientY
      if (!w) return
      if (pointers.size >= 2) {
        const [a, b] = [...pointers.values()]
        const d = Math.hypot(a.x - b.x, a.y - b.y)
        if (pinch) zoom((pinch - d) * 0.02, w.cameraMode)
        pinch = d
        return
      }
      const now = performance.now() / 1000
      if (w.cameraMode === 'map') {
        const k = cameraState.mapZoom / Math.max(300, dom.clientHeight)
        const s = Math.sin(cameraState.yaw)
        const c = Math.cos(cameraState.yaw)
        w.focus.x = clamp(w.focus.x - (dx * c + dy * s) * k * 1.4, -160, 160)
        w.focus.z = clamp(w.focus.z - (-dx * s + dy * c) * k * 1.4, -160, 160)
        lastPan.current = now
      } else if (w.cameraMode === 'follow') {
        cameraState.yaw -= dx * 0.006
        cameraState.pitch = clamp(cameraState.pitch + dy * 0.004, 0.12, 1.25)
        lastOrbit.current = now
      }
    }
    const up = (e: PointerEvent) => {
      pointers.delete(e.pointerId)
      if (pointers.size < 2) pinch = 0
      if (!pointers.size) cameraState.dragging = false
    }
    const zoom = (delta: number, mode: string) => {
      if (mode === 'map') cameraState.mapZoom = clamp(cameraState.mapZoom * (1 + delta * 0.1), 40, 320)
      else cameraState.distance = clamp(cameraState.distance * (1 + delta * 0.1), 4, 32)
    }
    const wheel = (e: WheelEvent) => {
      e.preventDefault()
      const w = getWorld()
      if (w) zoom(Math.sign(e.deltaY) * Math.min(3, Math.abs(e.deltaY) / 60), w.cameraMode)
    }
    const ctx = (e: Event) => e.preventDefault()
    dom.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    dom.addEventListener('wheel', wheel, { passive: false })
    dom.addEventListener('contextmenu', ctx)
    dom.style.touchAction = 'none'
    return () => {
      dom.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      dom.removeEventListener('wheel', wheel)
      dom.removeEventListener('contextmenu', ctx)
    }
  }, [dom, getWorld])

  useFrame((state, dt) => {
    const w = getWorld()
    if (!w) return
    const p = w.player
    const now = performance.now() / 1000
    const view = w.screenplay.view
    let snap = first.current
    let rate: number
    if (view && w.screenplay.active) {
      // ---------------------------------------------------------------- cinematic
      const A = w.screenplay.anchor
      const cast = view.shot.on.map((id) => w.characters.get(id)).filter((c): c is NonNullable<typeof c> => !!c)
      const center = new THREE.Vector3(A.x, 0, A.z)
      if (cast.length) {
        center.set(0, 0, 0)
        for (const c of cast) {
          center.x += c.x
          center.z += c.z
        }
        center.multiplyScalar(1 / cast.length)
      }
      const speaker = view.line ? w.characters.get(view.line.speaker) : null
      const ox = A.ox
      const oz = A.oz
      const px = -oz // perpendicular
      const pz = ox
      const shot = view.shot.shot
      switch (shot) {
        case 'wide':
          desiredPos.set(center.x + ox * 15 + px * 5, 7, center.z + oz * 15 + pz * 5)
          desiredLook.set(center.x, 1.6, center.z)
          break
        case 'two': {
          desiredPos.set(center.x + ox * 7.5 + px * 1.5, 2.3, center.z + oz * 7.5 + pz * 1.5)
          desiredLook.set(center.x, 1.4, center.z)
          if (speaker) desiredLook.lerp(tmpA.set(speaker.x, 1.5, speaker.z), 0.3)
          break
        }
        case 'close': {
          const s = speaker ?? cast[0]
          if (s) {
            const fx = Math.sin(s.yaw)
            const fz = Math.cos(s.yaw)
            desiredPos.set(s.x + fx * 2.8 + fz * 0.6, 1.75, s.z + fz * 2.8 - fx * 0.6)
            desiredLook.set(s.x, s.def.appearance.height * 1.55, s.z)
          }
          break
        }
        case 'over': {
          const s = speaker ?? cast[0]
          const other = cast.find((c) => c !== s) ?? null
          if (s && other) {
            const dx = s.x - other.x
            const dz = s.z - other.z
            const l = Math.hypot(dx, dz) || 1
            desiredPos.set(other.x - (dx / l) * 1.6 + (dz / l) * 0.7, 1.9, other.z - (dz / l) * 1.6 - (dx / l) * 0.7)
            desiredLook.set(s.x, 1.5, s.z)
          } else if (s) {
            desiredPos.set(s.x + ox * 3, 1.8, s.z + oz * 3)
            desiredLook.set(s.x, 1.5, s.z)
          }
          break
        }
        case 'low':
          desiredPos.set(center.x + ox * 5, 0.6, center.z + oz * 5)
          desiredLook.set(center.x, 2.4, center.z)
          break
        case 'top':
          desiredPos.set(center.x + ox * 3, 22, center.z + oz * 3)
          desiredLook.set(center.x, 0, center.z)
          break
        case 'orbit': {
          const a = reducedMotion ? 0.6 : (state.clock.elapsedTime - view.shot.since) * 0.25 + Math.atan2(ox, oz)
          desiredPos.set(center.x + Math.sin(a) * 11, 4.5, center.z + Math.cos(a) * 11)
          desiredLook.set(center.x, 1.5, center.z)
          break
        }
      }
      const key = `${view.storyId}|${shot}|${view.shot.since}|${shot === 'close' || shot === 'over' ? view.line?.speaker : ''}`
      if (key !== lastShot.current) {
        lastShot.current = key
        snap = true
      }
      rate = 6
    } else if (w.cameraMode === 'map') {
      // ---------------------------------------------------------------- map
      lastShot.current = ''
      if (p && now - lastPan.current > 4 && (p.moving || p.route)) {
        w.focus.x += (p.x - w.focus.x) * Math.min(1, dt * 2)
        w.focus.z += (p.z - w.focus.z) * Math.min(1, dt * 2)
      }
      const z = cameraState.mapZoom
      desiredLook.set(w.focus.x, 0, w.focus.z)
      desiredPos.set(w.focus.x + Math.sin(cameraState.yaw) * z * 0.62, z, w.focus.z + Math.cos(cameraState.yaw) * z * 0.62)
      rate = 6
    } else {
      // ---------------------------------------------------------------- follow
      lastShot.current = ''
      const tx = p?.x ?? w.focus.x
      const tz = p?.z ?? w.focus.z
      if (p) {
        w.focus.x = p.x
        w.focus.z = p.z
        // During auto-travel, ease the camera behind the character unless the user is orbiting
        if (w.controlMode === 'travel' && p.moving && now - lastOrbit.current > 3 && !reducedMotion) cameraState.yaw = dampAngle(cameraState.yaw, p.yaw + Math.PI, 1.2, dt)
      }
      // New character: start on the street side of where they stand
      if (p && p.id !== lastPlayer.current) {
        lastPlayer.current = p.id
        const loc = p.locationId ? LOCATION_BY_ID[p.locationId] : null
        if (loc) cameraState.yaw = entranceOf(loc).facing
        snap = true
      }
      const riding = p?.riding === 'auto' || p?.riding === 'scooter'
      const d = cameraState.distance * (riding ? 1.3 : 1) * (p?.indoor ? 1.6 : 1)
      const height = 1.4
      // Cheap occlusion avoidance: if a building footprint lies between character and camera,
      // lift the camera over the rooftops instead of clipping into walls.
      const sy = Math.sin(cameraState.yaw)
      const cy = Math.cos(cameraState.yaw)
      const probe = Math.cos(cameraState.pitch) * d
      const blocked = w.collision.segmentBlocked(tx + sy * 1.2, tz + cy * 1.2, tx + sy * probe, tz + cy * probe, 0.4)
      const wantPitch = blocked || p?.indoor ? Math.max(cameraState.pitch, 1.08) : cameraState.pitch
      effPitch.current += (wantPitch - effPitch.current) * Math.min(1, dt * 3)
      const pitch = snap ? wantPitch : effPitch.current
      if (snap) effPitch.current = wantPitch
      desiredLook.set(tx, height, tz)
      desiredPos.set(tx + sy * Math.cos(pitch) * d, height + Math.sin(pitch) * d, tz + cy * Math.cos(pitch) * d)
      rate = 7
    }
    if (snap || reducedMotion) {
      camera.position.copy(desiredPos)
      look.copy(desiredLook)
      first.current = false
    } else {
      const k = 1 - Math.exp(-rate * dt)
      camera.position.lerp(desiredPos, k)
      look.lerp(desiredLook, k)
    }
    camera.lookAt(look)
  })
  return null
}
