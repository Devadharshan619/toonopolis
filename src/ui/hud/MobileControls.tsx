import { useRef, useState } from 'react'
import { Hand } from 'lucide-react'
import { useSession } from '@/game/session/SessionManager'
import { toWorldInput } from '@/components/three/sceneShared'
import { useApp } from '@/store/appStore'

/** Touch joystick (left thumb) and a big interact button (right thumb). */
export function MobileControls() {
  const session = useSession()
  const scene = useApp((s) => !!s.hud?.scene)
  const base = useRef<HTMLDivElement>(null)
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false })
  const pid = useRef<number | null>(null)
  const timer = useRef<number>(0)
  const last = useRef({ r: 0, f: 0 })

  const apply = (r: number, f: number) => {
    last.current = { r, f }
    const w = session.world()
    if (!w) return
    const mag = Math.hypot(r, f)
    const v = mag > 0.12 ? toWorldInput(r, f) : { x: 0, z: 0 }
    w.input.x = v.x
    w.input.z = v.z
    w.input.run = mag > 0.92
    if (mag > 0.12 && w.controlMode === 'travel') w.cancelTravel()
  }
  const move = (e: React.PointerEvent) => {
    if (pid.current !== e.pointerId || !base.current) return
    const r = base.current.getBoundingClientRect()
    const R = r.width / 2
    let dx = e.clientX - (r.left + R)
    let dy = e.clientY - (r.top + R)
    const m = Math.hypot(dx, dy)
    if (m > R) {
      dx = (dx / m) * R
      dy = (dy / m) * R
    }
    setKnob({ x: dx, y: dy, active: true })
    apply(dx / R, -dy / R)
  }
  const end = () => {
    pid.current = null
    window.clearInterval(timer.current)
    setKnob({ x: 0, y: 0, active: false })
    apply(0, 0)
  }
  const interact = () => {
    const w = session.world()
    if (!w) return
    if (w.screenplay.active) {
      if (w.screenplay.view?.done) w.closeScene()
      else w.screenplay.next()
    } else w.interact()
    session.publishNow()
  }

  return (
    <>
      {!scene && (
        <div
          ref={base}
          className="pointer-events-auto absolute bottom-24 left-5 h-32 w-32 touch-none rounded-full border-2 border-plum-950/80 bg-plum-800/55 backdrop-blur-sm"
          onPointerDown={(e) => {
            pid.current = e.pointerId
            ;(e.target as HTMLElement).setPointerCapture(e.pointerId)
            move(e)
            // keep camera-relative direction fresh while the thumb is still
            timer.current = window.setInterval(() => apply(last.current.r, last.current.f), 120)
          }}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          role="application"
          aria-label="Movement joystick"
          data-testid="joystick"
        >
          <div className="absolute top-1/2 left-1/2 h-14 w-14 rounded-full border-2 border-plum-950 bg-marigold shadow-[0_3px_0_#1d0f26]" style={{ transform: `translate(calc(-50% + ${knob.x}px), calc(-50% + ${knob.y}px))`, opacity: knob.active ? 1 : 0.85 }} />
        </div>
      )}
      <button className="btn btn-primary pointer-events-auto absolute right-5 bottom-24 h-20 w-20 rounded-full p-0" onClick={interact} aria-label={scene ? 'Next line' : 'Interact'} data-testid="mobile-interact">
        <Hand size={30} />
      </button>
    </>
  )
}
