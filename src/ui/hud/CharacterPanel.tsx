import { Bus, Car, Footprints, MapPin, Wallet, X, Zap, Smile } from 'lucide-react'
import { useApp } from '@/store/appStore'
import { CHARACTER_BY_ID } from '@/game/characters/characterDefinitions'
import { LOCATION_BY_ID } from '@/game/world/cityLayout'
import { formatTime } from '@/game/world/WorldClock'
import { Portrait } from '@/ui/screens/CharacterSelect'
import { tx } from '@/ui/i18n'
import { useWorldAction } from '@/ui/hooks/useWorldAction'

const MODE_ICON = { walk: Footprints, auto: Car, bus: Bus }
const PHASE: Record<string, { ta: string; en: string }> = {
  toStop: { ta: 'பேருந்து நிறுத்தத்திற்கு', en: 'Walking to the bus stop' },
  waiting: { ta: 'பேருந்துக்காகக் காத்திருப்பு', en: 'Waiting for the bus' },
  riding: { ta: 'பேருந்தில் பயணம்', en: 'Riding the bus' },
  fromStop: { ta: 'இறங்கி நடக்கிறார்', en: 'Walking from the stop' },
  none: { ta: 'பயணம்', en: 'Travelling' },
}

function Meter({ label, value, color, icon: Icon }: { label: string; value: number; color: string; icon: typeof Zap }) {
  return (
    <div className="flex items-center gap-2 text-xs" title={`${label} ${Math.round(value)}`}>
      <Icon size={14} aria-hidden />
      <span className="w-12 shrink-0">{label}</span>
      <div className="meter flex-1" role="meter" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
        <div className="h-full rounded-full transition-[width]" style={{ width: `${value}%`, background: color }} />
      </div>
    </div>
  )
}

/** Left panel: who you are, where you are, what you're doing, and travel progress. */
export function CharacterPanel({ compact }: { compact: boolean }) {
  const hud = useApp((s) => s.hud)
  const lang = useApp((s) => s.dialogueLang)
  const act = useWorldAction()
  const p = hud?.player
  if (!hud || !p) return null
  const def = CHARACTER_BY_ID[p.id]
  const me = hud.characters.find((c) => c.id === p.id)!
  const loc = p.locationId ? LOCATION_BY_ID[p.locationId] : null
  const tr = p.travel
  const ModeIcon = tr ? MODE_ICON[tr.mode] : Footprints
  return (
    <section className="panel pointer-events-auto w-full max-w-[300px] p-3" aria-label="Current character" data-testid="character-panel">
      <div className="flex items-center gap-3">
        <button onClick={() => useApp.getState().setPanel('characters')} className="relative h-14 w-14 shrink-0 overflow-hidden rounded-2xl border-2 border-plum-950" style={{ background: def.color }} aria-label="Switch character" data-testid="switch-character">
          <Portrait id={p.id} className="h-full w-full" />
        </button>
        <div className="min-w-0">
          <h2 className="font-display text-xl leading-tight font-extrabold" style={{ color: def.color }} data-testid="player-name">
            {lang === 'en' ? def.name.en : def.name.ta}
          </h2>
          <p className="truncate text-xs opacity-85">{tx(p.action ? p.action.label : p.activity, lang)}</p>
          <p className="flex items-center gap-1 truncate text-[11px] text-marigold-soft">
            <MapPin size={12} aria-hidden /> {loc ? tx(loc.name, lang) : lang === 'ta' ? 'தெருவில்' : 'Out on the street'}
          </p>
        </div>
      </div>
      {p.action && (
        <div className="mt-2">
          <div className="meter">
            <div className="h-full rounded-full bg-peacock" style={{ width: `${p.action.progress * 100}%` }} />
          </div>
        </div>
      )}
      {tr && (
        <div className="mt-2 rounded-xl bg-plum-950/50 p-2 text-xs" data-testid="travel-status">
          <div className="flex items-center gap-2">
            <ModeIcon size={16} aria-hidden />
            <span className="flex-1 truncate font-semibold">
              {tr.destination ? tx(LOCATION_BY_ID[tr.destination]?.name, lang) : '…'}
            </span>
            <span className="tabular-nums opacity-80">~{Math.max(1, Math.round(tr.eta))} min</span>
            <button className="rounded-md p-0.5 hover:bg-plum-700" onClick={() => act((w) => w.cancelTravel())} aria-label="Cancel travel" data-testid="cancel-travel">
              <X size={14} />
            </button>
          </div>
          <div className="mt-1 opacity-75">{tx(PHASE[tr.phase] ?? PHASE.none, lang)}</div>
          <div className="meter mt-1">
            <div className="h-full rounded-full bg-marigold" style={{ width: `${tr.progress * 100}%` }} />
          </div>
        </div>
      )}
      {!compact && (
        <div className="mt-2 space-y-1">
          <Meter label={lang === 'ta' ? 'சக்தி' : 'Energy'} value={me.energy} color="#4caf50" icon={Zap} />
          <Meter label={lang === 'ta' ? 'மனநிலை' : 'Mood'} value={me.mood} color="#ffb300" icon={Smile} />
          <div className="flex items-center justify-between pt-1 text-xs">
            <span className="flex items-center gap-1">
              <Wallet size={14} aria-hidden /> ₹{Math.round(me.money)}
            </span>
            <span className="truncate opacity-75" title={tx(p.nextEntry.label, lang)}>
              {lang === 'ta' ? 'அடுத்து' : 'Next'}: {formatTime(Math.floor(p.nextEntry.at), Math.round((p.nextEntry.at % 1) * 60))} {tx(p.nextEntry.label, lang)}
            </span>
          </div>
          {p.inventory.length > 0 && (
            <div className="flex flex-wrap gap-1 pt-1">
              {p.inventory.map((i) => (
                <span key={i.id} className="chip">
                  {tx(i.name, lang)} ×{i.qty}
                </span>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  )
}
