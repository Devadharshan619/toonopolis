import { useEffect } from 'react'
import { useSession } from '@/game/session/SessionManager'
import { useApp } from '@/store/appStore'
import { toWorldInput } from '@/components/three/sceneShared'
import { SPEEDS } from '@/game/world/WorldClock'

const MOVE: Record<string, [number, number]> = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
}

/**
 * Desktop controls: WASD/arrows move (camera-relative), Shift runs, E interacts, M toggles the
 * map, C cycles camera, Space advances dialogue, Esc closes panels, 1–5 set clock speed.
 */
export function useKeyboard(enabled: boolean) {
  const session = useSession()
  useEffect(() => {
    if (!enabled) return
    const held = new Set<string>()
    let shift = false
    const typing = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null
      return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)
    }
    const push = () => {
      const w = session.world()
      if (!w) return
      let r = 0
      let f = 0
      for (const k of held) {
        const m = MOVE[k]
        if (m) {
          r += m[0]
          f += m[1]
        }
      }
      const v = r || f ? toWorldInput(r, f) : { x: 0, z: 0 }
      w.input.x = v.x
      w.input.z = v.z
      w.input.run = shift
      if ((r || f) && w.controlMode === 'travel') {
        // Manual input takes over from auto-travel
        w.cancelTravel()
        session.publishNow()
      }
    }
    // Re-evaluate continuously so camera orbit while holding a key keeps movement camera-relative
    const iv = window.setInterval(() => held.size && push(), 100)
    const down = (e: KeyboardEvent) => {
      if (typing(e)) return
      const w = session.world()
      const app = useApp.getState()
      shift = e.shiftKey
      if (MOVE[e.code]) {
        if (app.panel === 'map' && e.code.startsWith('Arrow')) return
        held.add(e.code)
        push()
        e.preventDefault()
        return
      }
      if (!w || e.repeat) return
      const scene = w.screenplay.active
      const advance = () => {
        const v = w.screenplay.view
        if (v?.done) w.closeScene()
        else if (!v?.choice) w.screenplay.next()
      }
      switch (e.code) {
        case 'KeyE':
        case 'Enter':
          if (scene) advance()
          else w.interact()
          break
        case 'Space':
          if (scene) advance()
          else w.setSpeed(w.clock.speed === 0 ? 1 : 0)
          e.preventDefault()
          break
        case 'KeyM':
          app.setPanel(app.panel === 'map' ? 'none' : 'map')
          break
        case 'KeyC':
          if (!scene) w.cameraMode = w.cameraMode === 'follow' ? 'map' : 'follow'
          break
        case 'Escape':
          if (app.panel !== 'none') app.setPanel('none')
          else if (scene) w.screenplay.setPaused(!w.screenplay.view?.paused)
          break
        case 'Digit1':
        case 'Digit2':
        case 'Digit3':
        case 'Digit4':
        case 'Digit5':
          w.setSpeed(SPEEDS[Number(e.code.slice(5)) - 1])
          break
        default:
          return
      }
      session.publishNow()
    }
    const up = (e: KeyboardEvent) => {
      shift = e.shiftKey
      if (held.delete(e.code) || e.key === 'Shift') push()
    }
    const blur = () => {
      held.clear()
      push()
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', blur)
    return () => {
      window.clearInterval(iv)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', blur)
      blur()
    }
  }, [enabled, session])
}
