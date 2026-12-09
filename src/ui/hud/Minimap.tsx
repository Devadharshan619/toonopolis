import { useApp } from '@/store/appStore'
import { CityMap } from './CityMap'

/** Small player-centred map; click to open the full map. */
export function Minimap() {
  const hud = useApp((s) => s.hud)
  const lang = useApp((s) => s.dialogueLang)
  if (!hud) return null
  const me = hud.player ? hud.characters.find((c) => c.id === hud.player!.id) : null
  const cx = me?.x ?? 0
  const cz = me?.z ?? 0
  const half = 48
  return (
    <button className="panel pointer-events-auto block h-36 w-36 overflow-hidden p-0" onClick={() => useApp.getState().setPanel('map')} aria-label="Open city map" data-testid="minimap">
      <CityMap hud={hud} lang={lang} viewBox={`${cx - half} ${cz - half} ${half * 2} ${half * 2}`} labels={false} small />
    </button>
  )
}
