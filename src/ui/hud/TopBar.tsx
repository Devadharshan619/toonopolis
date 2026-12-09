import { Pause, Play, FastForward, Sparkles, Thermometer, Moon } from 'lucide-react'
import { useApp } from '@/store/appStore'
import { SPEEDS, type Speed } from '@/game/world/WorldClock'
import { tx } from '@/ui/i18n'
import { useWorldAction } from '@/ui/hooks/useWorldAction'
import { WEATHER_ICON } from './icons'

const SPEED_LABEL: Record<Speed, string> = { 0: 'Pause', 1: '1×', 2: '2×', 4: '4×', 8: '8×' }

/** Clock, Tamil date, season, weather, festival and simulation speed. */
export function TopBar({ compact }: { compact: boolean }) {
  const hud = useApp((s) => s.hud)
  const lang = useApp((s) => s.dialogueLang)
  const act = useWorldAction()
  if (!hud) return null
  const c = hud.clock
  const W = hud.weather.label.en === 'Clear sky' ? Moon : WEATHER_ICON[hud.weather.type]
  const fest = hud.festivals[0]
  const ev = hud.events.find((e) => e.live)
  const greg = new Date(c.dateISO + 'T00:00:00Z').toLocaleDateString(lang === 'ta' ? 'ta-IN' : 'en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
  return (
    <header className="pointer-events-auto flex flex-wrap items-stretch gap-2" aria-label="World status">
      <div className="panel flex items-center gap-3 px-3 py-1.5" data-testid="clock">
        <div>
          <div className="font-display text-2xl leading-none font-extrabold tabular-nums" aria-label={`Time ${c.time}`}>
            {c.time}
          </div>
          <div className="text-[11px] opacity-80">{tx(c.phaseLabel, lang)}</div>
        </div>
        {!compact && (
          <div className="border-l-2 border-plum-950/60 pl-3 text-xs leading-tight">
            <div className="font-semibold">
              {tx(c.weekday, lang)}, {greg}
            </div>
            <div className="text-marigold-soft">
              {tx(c.tamilMonth, lang)} {c.tamilDay} · திருவள்ளுவர் ஆண்டு {c.tvYear}
            </div>
            <div className="opacity-75" title={tx(c.seasonDesc, lang)}>
              {tx(c.season, lang)}
            </div>
          </div>
        )}
      </div>
      <div className="panel flex items-center gap-2 px-3 py-1.5" title={tx(hud.weather.label, lang)} data-testid="weather">
        <W size={22} className="text-marigold-soft" aria-hidden />
        <div className="text-xs leading-tight">
          <div className="font-semibold">{tx(hud.weather.label, lang)}</div>
          <div className="flex items-center gap-0.5 opacity-80">
            <Thermometer size={12} aria-hidden /> {hud.weather.temp}°C
          </div>
        </div>
      </div>
      {(fest || ev) && (
        <div className="panel flex max-w-[280px] items-center gap-2 bg-kumkum/90 px-3 py-1.5" data-testid="festival-badge">
          <Sparkles size={18} aria-hidden />
          <div className="min-w-0 text-xs leading-tight">
            <div className="truncate font-display text-sm font-bold">{tx(fest ? fest.name : ev!.name, lang)}</div>
            {fest && <div className="truncate opacity-90">{tx(fest.greeting, lang)}</div>}
          </div>
        </div>
      )}
      <div className="panel flex items-center gap-1 px-1.5 py-1" role="radiogroup" aria-label="Simulation speed">
        {SPEEDS.map((s) => (
          <button
            key={s}
            role="radio"
            aria-checked={c.speed === s}
            aria-label={s === 0 ? 'Pause time' : `Speed ${s}x`}
            onClick={() => act((w) => w.setSpeed(s))}
            className={`flex h-8 min-w-8 items-center justify-center rounded-lg px-1.5 font-display text-sm font-bold transition ${c.speed === s ? 'bg-marigold text-plum-950' : 'hover:bg-plum-700'}`}
            data-testid={`speed-${s}`}
          >
            {s === 0 ? <Pause size={15} /> : s === 1 ? <Play size={15} /> : s === 8 ? <span className="flex items-center"><FastForward size={14} />8</span> : SPEED_LABEL[s]}
          </button>
        ))}
      </div>
    </header>
  )
}
