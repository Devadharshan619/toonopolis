import { useEffect, useState } from 'react'
import { useApp } from '@/store/appStore'
import { perfStats } from '@/components/three/perfStats'

/** Developer overlay: FPS, frame time, draw calls, triangles, simulation cost and population. */
export function PerfOverlay() {
  const hud = useApp((s) => s.hud)
  const quality = useApp((s) => s.quality)
  const [, tick] = useState(0)
  useEffect(() => {
    const t = window.setInterval(() => tick((n) => n + 1), 500)
    return () => window.clearInterval(t)
  }, [])
  if (!hud) return null
  const p = hud.perf
  return (
    <div className="pointer-events-none rounded-xl border-2 border-plum-950 bg-black/75 px-2.5 py-1.5 font-mono text-[10px] leading-snug text-[#9effa0]" data-testid="perf-overlay" aria-label="Performance statistics">
      <div>
        {perfStats.fps} fps · {perfStats.frameMs} ms · {quality}
      </div>
      <div>
        draws {perfStats.calls} · tris {(perfStats.triangles / 1000).toFixed(0)}k · geo {perfStats.geometries} · tex {perfStats.textures}
      </div>
      <div>sim {p.simMs.toFixed(2)} ms</div>
      <div>
        npc {p.npcs.total} (near {p.npcs.near} / mid {p.npcs.mid} / far {p.npcs.far} / in {p.npcs.indoor}) upd {p.npcs.updated}
      </div>
      <div>
        veh active {p.vehicles.active} · parked {p.vehicles.parked} · stopped {p.vehicles.stopped}
      </div>
      <div>memories {p.memories}</div>
    </div>
  )
}
