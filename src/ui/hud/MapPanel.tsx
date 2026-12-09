import { useMemo, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Bus, Car, Footprints, Locate, Minus, Navigation, Plus, X } from 'lucide-react'
import { useApp } from '@/store/appStore'
import { LOCATIONS, LOCATION_BY_ID, DISTRICT_INFO } from '@/game/world/cityLayout'
import type { TravelMode } from '@/game/core/types'
import { useSession } from '@/game/session/SessionManager'
import { tx } from '@/ui/i18n'
import { useWorldAction } from '@/ui/hooks/useWorldAction'
import { CityMap } from './CityMap'

const MODES: { id: TravelMode; icon: typeof Bus; label: { ta: string; en: string } }[] = [
  { id: 'walk', icon: Footprints, label: { ta: 'நடை', en: 'Walk' } },
  { id: 'auto', icon: Car, label: { ta: 'ஆட்டோ', en: 'Auto' } },
  { id: 'bus', icon: Bus, label: { ta: 'பேருந்து', en: 'Bus' } },
]

/** Full-screen map: zoom/pan, choose a destination, preview the route by mode, see ETA, go. */
export function MapPanel() {
  const hud = useApp((s) => s.hud)
  const lang = useApp((s) => s.dialogueLang)
  const target = useApp((s) => s.mapTarget)
  const session = useSession()
  const act = useWorldAction()
  const [mode, setMode] = useState<TravelMode>('walk')
  const [view, setView] = useState({ cx: 0, cz: 0, half: 140 })
  const drag = useRef<{ x: number; y: number; moved: boolean } | null>(null)
  const box = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')

  const plan = useMemo(() => {
    const w = session.world()
    if (!w || !target) return null
    return w.planRoute(target, mode)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, mode, session, hud?.player?.locationId])

  if (!hud) return null
  const setTarget = (id: string | null) => useApp.setState({ mapTarget: id })
  const zoom = (k: number) => setView((v) => ({ ...v, half: Math.min(160, Math.max(30, v.half * k)) }))
  const me = hud.player ? hud.characters.find((c) => c.id === hud.player!.id) : null
  const loc = target ? LOCATION_BY_ID[target] : null
  const busy = !!hud.scene
  const results = query.trim() ? LOCATIONS.filter((l) => `${l.name.en} ${l.name.ta}`.toLowerCase().includes(query.toLowerCase())).slice(0, 6) : []

  const onPointerDown = (e: React.PointerEvent) => {
    drag.current = { x: e.clientX, y: e.clientY, moved: false }
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (!d || !box.current) return
    const dx = e.clientX - d.x
    const dy = e.clientY - d.y
    if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true
    if (!d.moved) return
    const scale = (view.half * 2) / Math.min(box.current.clientWidth, box.current.clientHeight)
    d.x = e.clientX
    d.y = e.clientY
    setView((v) => ({ ...v, cx: Math.max(-140, Math.min(140, v.cx - dx * scale)), cz: Math.max(-140, Math.min(140, v.cz - dy * scale)) }))
  }
  const go = () => {
    if (!target) return
    const ok = act((w) => w.travelTo(target, mode))
    if (ok) {
      useApp.setState({ panel: 'none' })
      act((w) => (w.cameraMode = 'follow'))
    }
  }

  return (
    <motion.div className="pointer-events-auto absolute inset-0 z-30 flex flex-col bg-plum-950/80 backdrop-blur-sm md:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-modal aria-label="City map" data-testid="map-panel">
      <div className="panel relative flex min-h-0 flex-1 flex-col overflow-hidden md:flex-row">
        <div
          ref={box}
          className="relative min-h-0 flex-1 touch-none bg-[#7fb24a]"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={() => (drag.current = null)}
          onPointerLeave={() => (drag.current = null)}
          onWheel={(e) => zoom(e.deltaY > 0 ? 1.12 : 0.89)}
        >
          <CityMap hud={hud} lang={lang} viewBox={`${view.cx - view.half} ${view.cz - view.half} ${view.half * 2} ${view.half * 2}`} target={target} preview={plan?.points ?? null} onPick={(id) => !drag.current?.moved && setTarget(id)} labels={view.half < 120} />
          <div className="absolute top-3 right-3 flex flex-col gap-2">
            <button className="icon-btn" onClick={() => zoom(0.8)} aria-label="Zoom in">
              <Plus size={18} />
            </button>
            <button className="icon-btn" onClick={() => zoom(1.25)} aria-label="Zoom out">
              <Minus size={18} />
            </button>
            <button className="icon-btn" onClick={() => me && setView((v) => ({ ...v, cx: me.x, cz: me.z, half: 70 }))} aria-label="Centre on me">
              <Locate size={18} />
            </button>
          </div>
          <div className="absolute bottom-3 left-3 hidden flex-wrap gap-1 lg:flex" aria-label="Legend">
            {Object.values(DISTRICT_INFO).map((d) => (
              <span key={d.name.en} className="chip bg-plum-950/70 text-[10px]">
                <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: d.color }} /> {tx(d.name, lang)}
              </span>
            ))}
          </div>
        </div>
        <aside className="flex w-full shrink-0 flex-col gap-3 border-t-2 border-plum-950 p-3 md:w-80 md:border-t-0 md:border-l-2">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-extrabold">{lang === 'ta' ? 'நகர வரைபடம்' : 'City map'}</h2>
            <button className="icon-btn" onClick={() => useApp.setState({ panel: 'none' })} aria-label="Close map" data-testid="close-map">
              <X size={18} />
            </button>
          </div>
          <div className="relative">
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={lang === 'ta' ? 'இடத்தைத் தேடுங்கள்…' : 'Search places…'} className="w-full rounded-xl border-2 border-plum-950 bg-plum-950/60 px-3 py-2 text-sm outline-none focus:border-marigold" aria-label="Search places" />
            {results.length > 0 && (
              <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border-2 border-plum-950 bg-plum-800">
                {results.map((l) => (
                  <li key={l.id}>
                    <button className="w-full px-3 py-1.5 text-left text-sm hover:bg-plum-700" onClick={() => (setTarget(l.id), setQuery(''))}>
                      {l.icon} {tx(l.name, lang)}
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {loc ? (
            <div className="space-y-3" data-testid="map-destination">
              <div>
                <div className="font-display text-lg font-bold">
                  {loc.icon} {tx(loc.name, lang)}
                </div>
                <div className="text-xs opacity-70">{tx(DISTRICT_INFO[loc.district].name, lang)}</div>
              </div>
              <div role="radiogroup" aria-label="Travel mode" className="grid grid-cols-3 gap-1.5">
                {MODES.map((m) => (
                  <button key={m.id} role="radio" aria-checked={mode === m.id} onClick={() => setMode(m.id)} className={`flex flex-col items-center gap-0.5 rounded-xl border-2 border-plum-950 py-2 text-xs font-bold ${mode === m.id ? 'bg-marigold text-plum-950' : 'bg-plum-700/80 hover:bg-plum-500'}`} data-testid={`mode-${m.id}`}>
                    <m.icon size={18} /> {tx(m.label, lang)}
                  </button>
                ))}
              </div>
              {plan ? (
                <div className="rounded-xl bg-plum-950/50 p-2 text-sm" data-testid="route-eta">
                  <div className="flex justify-between">
                    <span>{lang === 'ta' ? 'தூரம்' : 'Distance'}</span>
                    <span className="tabular-nums">{Math.round(plan.length)} m</span>
                  </div>
                  <div className="flex justify-between">
                    <span>{lang === 'ta' ? 'நேரம் (விளையாட்டு)' : 'ETA (game time)'}</span>
                    <span className="tabular-nums">~{Math.max(1, Math.round(plan.etaMinutes))} min</span>
                  </div>
                  {plan.busLegs && <div className="mt-1 text-xs opacity-75">{lang === 'ta' ? 'நிறுத்தம் வரை நடந்து, பேருந்தில் ஏறி, இறங்கி நடப்பீர்கள்.' : 'Walk to the stop, ride the ring-road bus, walk from the stop.'}</div>}
                </div>
              ) : (
                <p className="text-sm text-kumkum">{hud.player?.locationId === target ? (lang === 'ta' ? 'நீங்கள் ஏற்கனவே இங்கே இருக்கிறீர்கள்.' : 'You are already here.') : lang === 'ta' ? 'பாதை கிடைக்கவில்லை.' : 'No route available.'}</p>
              )}
              <button className="btn btn-primary w-full" disabled={!plan || busy} onClick={go} data-testid="go-button">
                <Navigation size={18} /> {lang === 'ta' ? 'புறப்படு' : 'Go'}
              </button>
              {busy && <p className="text-xs opacity-75">{lang === 'ta' ? 'கதை முடிந்ததும் பயணிக்கலாம்.' : 'Finish the current scene to travel.'}</p>}
            </div>
          ) : (
            <p className="text-sm opacity-80">{lang === 'ta' ? 'செல்ல வேண்டிய இடத்தை வரைபடத்தில் தட்டுங்கள்.' : 'Tap a place on the map to plan a trip.'}</p>
          )}
          {hud.player?.travel && (
            <button className="btn btn-red mt-auto" onClick={() => act((w) => w.cancelTravel())}>
              <X size={16} /> {lang === 'ta' ? 'பயணத்தை ரத்து செய்' : 'Cancel current trip'}
            </button>
          )}
        </aside>
      </div>
    </motion.div>
  )
}
