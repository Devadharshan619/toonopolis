import { MessageCircle, Navigation } from 'lucide-react'
import { useApp } from '@/store/appStore'
import { CHARACTER_BY_ID } from '@/game/characters/characterDefinitions'
import { REL_LABEL } from '@/game/characters/RelationshipEngine'
import { Portrait } from '@/ui/screens/CharacterSelect'
import { tx } from '@/ui/i18n'
import { useWorldAction } from '@/ui/hooks/useWorldAction'
import { Drawer } from './Drawer'

function Bar({ v, min = 0, color, label }: { v: number; min?: number; color: string; label: string }) {
  const pct = ((v - min) / (100 - min)) * 100
  return (
    <div className="flex items-center gap-2 text-[11px]">
      <span className="w-16 shrink-0 opacity-80">{label}</span>
      <div className="meter flex-1" role="meter" aria-label={label} aria-valuenow={Math.round(v)} aria-valuemin={min} aria-valuemax={100}>
        <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
      </div>
      <span className="w-7 text-right tabular-nums opacity-70">{Math.round(v)}</span>
    </div>
  )
}

/** Relationships of the current character, with where everyone is right now. */
export function PeoplePanel() {
  const hud = useApp((s) => s.hud)
  const lang = useApp((s) => s.dialogueLang)
  const act = useWorldAction()
  const p = hud?.player
  if (!hud || !p) return null
  const rels = [...p.relationships].sort((a, b) => b.friendship - a.friendship)
  return (
    <Drawer title={lang === 'ta' ? 'உறவுகள்' : 'People & relationships'} testId="people-panel">
      <ul className="space-y-2">
        {rels.map((r) => {
          const other = r.a === p.id ? r.b : r.a
          const def = CHARACTER_BY_ID[other]
          const st = hud.characters.find((c) => c.id === other)
          const near = hud.nearby.characters.includes(other)
          return (
            <li key={other} className="rounded-xl border-2 border-plum-950 bg-plum-700/60 p-2.5" data-testid={`rel-${other}`}>
              <div className="flex items-center gap-2">
                <div className="h-10 w-10 shrink-0 overflow-hidden rounded-xl border-2 border-plum-950" style={{ background: def.color }}>
                  <Portrait id={other} className="h-full w-full" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-display font-bold" style={{ color: def.color }}>
                      {lang === 'en' ? def.name.en : def.name.ta}
                    </span>
                    <span className="chip text-[10px]">{tx(REL_LABEL[r.type], lang)}</span>
                  </div>
                  <div className="truncate text-[11px] opacity-75">
                    {st ? tx(st.activity, lang) : ''}
                    {st?.locationName ? ` · ${tx(st.locationName, lang)}` : ''}
                  </div>
                </div>
              </div>
              <div className="mt-1.5 space-y-0.5">
                <Bar v={r.friendship} min={-100} color={r.friendship < 0 ? '#d7263d' : '#4caf50'} label={lang === 'ta' ? 'நட்பு' : 'Friendship'} />
                <Bar v={r.trust} color="#4f9be3" label={lang === 'ta' ? 'நம்பிக்கை' : 'Trust'} />
                {r.romance > 0 && <Bar v={r.romance} color="#ff4081" label={lang === 'ta' ? 'காதல்' : 'Romance'} />}
              </div>
              <div className="mt-1.5 flex gap-1.5">
                {near && (
                  <button className="btn btn-primary px-2 py-0.5 text-xs" disabled={!!hud.scene} onClick={() => act((w) => (w.chatWith(other), useApp.setState({ panel: 'none' })))}>
                    <MessageCircle size={12} /> {lang === 'ta' ? 'பேசு' : 'Chat'}
                  </button>
                )}
                {st?.locationId && st.locationId !== p.locationId && (
                  <button className="btn btn-ghost px-2 py-0.5 text-xs" onClick={() => useApp.setState({ panel: 'map', mapTarget: st.locationId })}>
                    <Navigation size={12} /> {lang === 'ta' ? 'சந்திக்கச் செல்' : 'Go meet'}
                  </button>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </Drawer>
  )
}
