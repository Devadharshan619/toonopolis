import { createContext, useCallback, useContext, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { WorldManager } from '@/game/world/WorldManager'
import { buildHud } from './hudSnapshot'
import { useApp } from '@/store/appStore'
import { QUALITY } from '@/game/rendering/QualityManager'
import { audio } from '@/game/audio/AudioManager'
import { LOCATION_BY_ID, entranceOf } from '@/game/world/cityLayout'

interface SessionApi {
  /** Current world (null outside a session). Read inside frame loops; never stored in React state. */
  world: () => WorldManager | null
  start: () => WorldManager
  end: () => void
  publishNow: () => void
}

const Ctx = createContext<SessionApi | null>(null)

const AMBIENT_SPOTS = ['market', 'teashop', 'busstand', 'railway', 'mall'].map((id) => entranceOf(LOCATION_BY_ID[id]).door)

/**
 * Owns the session lifecycle. Mounted at the application root so moving between screens never
 * resets the simulation. A single requestAnimationFrame loop ticks the WorldManager; HUD data is
 * published to the UI store at ~4 Hz (and immediately when dialogue changes).
 *
 * Nothing is persisted: refreshing the page or pressing "End session" discards the world.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const worldRef = useRef<WorldManager | null>(null)
  const rafRef = useRef<number>(0)
  const unsubs = useRef<(() => void)[]>([])

  const publishNow = useCallback(() => {
    const w = worldRef.current
    if (w && !w.disposed) useApp.setState({ hud: buildHud(w) })
  }, [])

  const stopLoop = useCallback(() => {
    cancelAnimationFrame(rafRef.current)
    rafRef.current = 0
  }, [])

  const end = useCallback(() => {
    stopLoop()
    for (const u of unsubs.current) u()
    unsubs.current = []
    worldRef.current?.dispose()
    worldRef.current = null
    useApp.setState({ hud: null, selected: null, panel: 'none', mapTarget: null })
  }, [stopLoop])

  const start = useCallback(() => {
    if (worldRef.current) end()
    const q = QUALITY[useApp.getState().quality]
    const w = new WorldManager({ npcCount: q.npcs, vehicleCount: q.vehicles })
    worldRef.current = w
    useApp.setState((s) => ({ sessionId: s.sessionId + 1 }))
    unsubs.current.push(
      w.bus.on('sfx', (e) => audio.sfx(e.id, 0.8 + Math.random() * 0.4)),
      w.bus.on('notice', (n) => {
        if (n.kind === 'festival') audio.sfx('bell')
        if (n.kind === 'story') audio.sfx('click')
      }),
    )
    let last = performance.now()
    let acc = 0
    let ambAcc = 0
    let lastLine = ''
    const loop = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const world = worldRef.current
      if (!world) return
      world.update(dt)
      acc += dt
      ambAcc += dt
      const lineKey = world.screenplay.view ? `${world.screenplay.view.index}|${world.screenplay.view.done}|${!!world.screenplay.view.choice}|${world.screenplay.view.paused}` : ''
      if (acc >= 0.25 || lineKey !== lastLine) {
        acc = 0
        lastLine = lineKey
        publishNow()
      }
      if (ambAcc > 0.5 && audio.ready) {
        ambAcc = 0
        const p = world.player
        const fx = p?.x ?? world.focus.x
        const fz = p?.z ?? world.focus.z
        let market = 0
        for (const s of AMBIENT_SPOTS) market = Math.max(market, 1 - Math.min(1, Math.hypot(s.x - fx, s.z - fz) / 35))
        const h = world.clock.hourFloat
        const ws = world.weather.state
        const live = world.events.hotspots()
        let festival = 0
        for (const hs of live) {
          const loc = LOCATION_BY_ID[hs.location]
          if (!loc) continue
          const d = entranceOf(loc).door
          festival = Math.max(festival, 1 - Math.min(1, Math.hypot(d.x - fx, d.z - fz) / 60))
        }
        audio.setAmbience({
          rain: ws.rain,
          wind: ws.wind,
          traffic: world.traffic.stats.active / Math.max(1, world.traffic.vehicles.length),
          market: market * (h > 6 && h < 22 ? 1 : 0.2),
          birds: (h > 5 && h < 10 ? 1 : h > 16 && h < 19 ? 0.5 : 0.1) * (1 - ws.rain),
          festival: world.events.festivalsToday().length ? Math.max(0.15, festival) : 0,
          night: h < 6 || h > 19.5 ? 1 : 0,
        })
      }
      rafRef.current = requestAnimationFrame(loop)
    }
    rafRef.current = requestAnimationFrame(loop)
    publishNow()
    return w
  }, [end, publishNow])

  useEffect(() => () => end(), [end])

  // Quality changes re-budget the population without resetting the world
  useEffect(
    () =>
      useApp.subscribe((s, prev) => {
        if (s.quality !== prev.quality && worldRef.current) {
          const q = QUALITY[s.quality]
          worldRef.current.npcs.setCount(q.npcs, worldRef.current.clock.hourFloat)
          worldRef.current.traffic.maxActive = q.vehicles
        }
        if (s.audio !== prev.audio) audio.apply(s.audio)
      }),
    [],
  )

  const api = useMemo<SessionApi>(() => ({ world: () => worldRef.current, start, end, publishNow }), [start, end, publishNow])
  return <Ctx.Provider value={api}>{children}</Ctx.Provider>
}

export function useSession() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useSession outside SessionProvider')
  return c
}
