import { useApp } from '@/store/appStore'
import { CHARACTER_BY_ID } from '@/game/characters/characterDefinitions'
import { tx } from '@/ui/i18n'
import { Drawer } from './Drawer'

/** Session-only memories of the current character, plus the town's history this session. */
export function MemoriesPanel() {
  const hud = useApp((s) => s.hud)
  const lang = useApp((s) => s.dialogueLang)
  if (!hud?.player) return null
  const name = CHARACTER_BY_ID[hud.player.id].name
  return (
    <Drawer title={lang === 'ta' ? 'நினைவுகள்' : 'Memories'} testId="memories-panel">
      <p className="mb-3 rounded-xl bg-plum-950/50 p-2 text-xs opacity-85">{lang === 'ta' ? 'நினைவுகள் இந்த அமர்வில் மட்டுமே இருக்கும்; பக்கத்தைப் புதுப்பித்தால் அழிந்துவிடும்.' : 'Memories last for this session only and vanish on refresh.'}</p>
      <h3 className="mb-1 font-display font-bold text-marigold-soft">{tx(name, lang)}</h3>
      {hud.player.memories.length === 0 ? (
        <p className="text-sm opacity-70">{lang === 'ta' ? 'இன்னும் நினைவுகள் இல்லை.' : 'No memories yet. Go and live a little!'}</p>
      ) : (
        <ul className="mb-4 space-y-1.5">
          {hud.player.memories.map((m) => (
            <li key={m.id} className="rounded-lg bg-plum-700/60 px-2.5 py-1.5 text-sm">
              <div>
                {'★'.repeat(Math.min(3, m.importance))} {tx(m.text, lang)}
              </div>
              <div className="text-[10px] opacity-60">{m.date}</div>
            </li>
          ))}
        </ul>
      )}
      <h3 className="mb-1 font-display font-bold text-marigold-soft">{lang === 'ta' ? 'நகர வரலாறு' : 'Town history'}</h3>
      <ul className="space-y-1 text-xs">
        {hud.history.map((h, i) => (
          <li key={i} className="flex gap-2 border-b border-plum-950/50 pb-1">
            <span className="shrink-0 opacity-60">{h.date.slice(5)}</span>
            <span>{tx(h.text, lang)}</span>
          </li>
        ))}
      </ul>
    </Drawer>
  )
}
