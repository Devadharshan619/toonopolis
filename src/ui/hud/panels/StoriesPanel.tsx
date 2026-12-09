import { useState } from 'react'
import { Clapperboard, Lock, Navigation, Play, Check } from 'lucide-react'
import { useApp } from '@/store/appStore'
import { CHARACTER_BY_ID } from '@/game/characters/characterDefinitions'
import { LOCATION_BY_ID } from '@/game/world/cityLayout'
import type { StoryCategory } from '@/game/stories/screenplayTypes'
import { tx } from '@/ui/i18n'
import { useWorldAction } from '@/ui/hooks/useWorldAction'
import { Drawer } from './Drawer'

const CATS: { id: StoryCategory | 'all'; label: { ta: string; en: string } }[] = [
  { id: 'all', label: { ta: 'அனைத்தும்', en: 'All' } },
  { id: 'everyday', label: { ta: 'அன்றாடம்', en: 'Everyday' } },
  { id: 'comedy', label: { ta: 'நகைச்சுவை', en: 'Comedy' } },
  { id: 'friendship', label: { ta: 'நட்பு', en: 'Friendship' } },
  { id: 'family', label: { ta: 'குடும்பம்', en: 'Family' } },
  { id: 'romance', label: { ta: 'காதல்', en: 'Romance' } },
  { id: 'mystery', label: { ta: 'மர்மம்', en: 'Mystery' } },
  { id: 'adventure', label: { ta: 'சாகசம்', en: 'Adventure' } },
  { id: 'cultural', label: { ta: 'பண்பாடு', en: 'Cultural' } },
  { id: 'emotional', label: { ta: 'உணர்வு', en: 'Emotional' } },
  { id: 'development', label: { ta: 'வளர்ச்சி', en: 'City' } },
]

export function StoriesPanel() {
  const hud = useApp((s) => s.hud)
  const lang = useApp((s) => s.dialogueLang)
  const act = useWorldAction()
  const [cat, setCat] = useState<StoryCategory | 'all'>('all')
  if (!hud) return null
  const present = new Set(hud.stories.map((s) => s.category))
  const list = hud.stories.filter((s) => (cat === 'all' || s.category === cat) && !s.id.startsWith('chat_')).sort((a, b) => Number(b.available) - Number(a.available) || Number(a.done) - Number(b.done))
  return (
    <Drawer title={lang === 'ta' ? 'கதைகள்' : 'Stories'} testId="stories-panel" wide>
      {hud.arcs.map((a) => (
        <div key={a.id} className="mb-3 rounded-xl bg-peacock/30 p-3">
          <div className="font-display font-bold">{tx(a.title, lang)}</div>
          <ol className="mt-1 flex gap-1" aria-label="Arc progress">
            {a.stages.map((s, i) => (
              <li key={i} title={tx(s.title, lang)} className={`h-2 flex-1 rounded-full ${s.reached ? 'bg-marigold' : 'bg-plum-950/60'}`} />
            ))}
          </ol>
          <div className="mt-1 text-xs opacity-80">{tx(a.stages[Math.min(a.stage, a.stages.length - 1)].title, lang)}</div>
        </div>
      ))}
      <div className="mb-3 flex flex-wrap gap-1" role="tablist" aria-label="Story categories">
        {CATS.filter((c) => c.id === 'all' || present.has(c.id as StoryCategory)).map((c) => (
          <button key={c.id} role="tab" aria-selected={cat === c.id} onClick={() => setCat(c.id)} className={`chip ${cat === c.id ? 'bg-marigold text-plum-950' : ''}`}>
            {tx(c.label, lang)}
          </button>
        ))}
      </div>
      <ul className="space-y-2">
        {list.map((s) => {
          const loc = LOCATION_BY_ID[s.location[0]]
          return (
            <li key={s.id} className={`rounded-xl border-2 border-plum-950 p-3 ${s.available ? 'bg-plum-700/70' : 'bg-plum-950/40'}`} data-testid={`story-${s.id}`}>
              <div className="flex items-start gap-2">
                <Clapperboard size={16} className="mt-1 shrink-0 text-marigold" aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="font-display font-bold">
                    {tx(s.title, lang)} {s.done && <Check size={14} className="inline text-leaf" aria-label="Seen" />}
                  </div>
                  <p className="text-xs opacity-85">{tx(s.synopsis, lang)}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-1 text-[11px] opacity-80">
                    <span>
                      {loc?.icon} {tx(loc?.name, lang)}
                    </span>
                    {s.cast.map((id) => (
                      <span key={id} className="rounded-full px-1.5" style={{ background: CHARACTER_BY_ID[id].color + '55' }}>
                        {lang === 'en' ? CHARACTER_BY_ID[id].name.en : CHARACTER_BY_ID[id].name.ta}
                      </span>
                    ))}
                  </div>
                  {!s.available && s.reason && (
                    <div className="mt-1 flex items-center gap-1 text-[11px] text-marigold-soft">
                      <Lock size={11} aria-hidden /> {tx(s.reason, lang)}
                    </div>
                  )}
                </div>
              </div>
              <div className="mt-2 flex gap-1.5">
                <button className="btn btn-primary px-2.5 py-1 text-xs" disabled={!s.available || !!hud.scene} onClick={() => act((w) => (w.playStory(s.id), useApp.setState({ panel: 'none' })))} data-testid={`play-${s.id}`}>
                  <Play size={13} /> {lang === 'ta' ? 'பார்' : 'Play'}
                </button>
                {loc && hud.player?.locationId !== loc.id && (
                  <button className="btn btn-ghost px-2.5 py-1 text-xs" disabled={!!hud.scene} onClick={() => useApp.setState({ panel: 'map', mapTarget: loc.id })}>
                    <Navigation size={13} /> {lang === 'ta' ? 'அங்கே செல்' : 'Go there'}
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
