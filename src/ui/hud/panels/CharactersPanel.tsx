import { useApp } from '@/store/appStore'
import { CHARACTERS } from '@/game/characters/characterDefinitions'
import type { CharacterId } from '@/game/core/types'
import { Portrait } from '@/ui/screens/CharacterSelect'
import { tx } from '@/ui/i18n'
import { useWorldAction } from '@/ui/hooks/useWorldAction'
import { Drawer } from './Drawer'

/** Switch the controlled character without resetting the world. */
export function CharactersPanel() {
  const hud = useApp((s) => s.hud)
  const lang = useApp((s) => s.dialogueLang)
  const act = useWorldAction()
  if (!hud) return null
  const pick = (id: CharacterId) => {
    act((w) => w.selectCharacter(id))
    useApp.setState({ selected: id, panel: 'none' })
  }
  return (
    <Drawer title={lang === 'ta' ? 'கதாபாத்திரத்தை மாற்று' : 'Switch character'} testId="characters-panel">
      <p className="mb-3 text-xs opacity-80">{lang === 'ta' ? 'உலகம் அப்படியே தொடரும் – நேரம், வானிலை, உறவுகள் எல்லாம்.' : 'The world carries on exactly as it is — time, weather, relationships and all.'}</p>
      <ul className="grid grid-cols-2 gap-2">
        {CHARACTERS.map((c) => {
          const st = hud.characters.find((x) => x.id === c.id)
          const me = hud.player?.id === c.id
          return (
            <li key={c.id}>
              <button onClick={() => pick(c.id)} disabled={me} className={`flex w-full items-center gap-2 rounded-xl border-2 border-plum-950 p-1.5 text-left ${me ? 'bg-marigold/30 ring-2 ring-marigold' : 'bg-plum-700/60 hover:bg-plum-500'}`} data-testid={`switch-${c.id}`}>
                <div className="h-11 w-11 shrink-0 overflow-hidden rounded-lg" style={{ background: c.color }}>
                  <Portrait id={c.id} className="h-full w-full" />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-sm font-bold">{lang === 'en' ? c.name.en : c.name.ta}</div>
                  <div className="truncate text-[10px] opacity-75">{st ? tx(st.activity, lang) : ''}</div>
                </div>
              </button>
            </li>
          )
        })}
      </ul>
    </Drawer>
  )
}
