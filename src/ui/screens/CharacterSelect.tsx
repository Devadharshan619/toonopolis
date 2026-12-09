import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, ChevronRight, MapPin } from 'lucide-react'
import { useApp } from '@/store/appStore'
import { CHARACTERS, CHARACTER_BY_ID } from '@/game/characters/characterDefinitions'
import type { CharacterId } from '@/game/core/types'
import { getPortraits } from '@/components/three/portraits'
import { CharacterPreview } from '@/components/three/CharacterPreview'
import { Screen } from '@/ui/common/Screen'
import { LangToggle } from '@/ui/common/LangToggle'
import { UI, tx } from '@/ui/i18n'
import { useEnterCity } from '@/ui/hooks/useEnterCity'

export function Portrait({ id, className = '' }: { id: CharacterId; className?: string }) {
  const src = useMemo(() => getPortraits()[id], [id])
  const def = CHARACTER_BY_ID[id]
  if (src) return <img src={src} alt={`${def.name.en} portrait`} className={`object-cover object-top ${className}`} draggable={false} />
  return (
    <div className={`flex items-center justify-center font-display text-4xl font-extrabold ${className}`} style={{ background: def.color }} aria-label={`${def.name.en} portrait`}>
      {def.name.ta.slice(0, 2)}
    </div>
  )
}

export function CharacterSelect() {
  const lang = useApp((s) => s.dialogueLang)
  const selected = useApp((s) => s.selected)
  const reduced = useApp((s) => s.reducedMotion)
  const hud = useApp((s) => s.hud)
  const [focus, setFocus] = useState<CharacterId>(selected ?? 'arun')
  const enter = useEnterCity()
  const def = CHARACTER_BY_ID[focus]
  const live = hud?.characters.find((c) => c.id === focus)

  useEffect(() => {
    getPortraits()
  }, [])

  const choose = (id: CharacterId) => {
    setFocus(id)
    useApp.getState().select(id)
  }

  return (
    <Screen label="Character selection" className="kolam-bg">
      <div className="flex h-full flex-col lg:flex-row">
        <section className="flex min-h-0 flex-1 flex-col p-4 sm:p-6">
          <header className="mb-4 flex flex-wrap items-center gap-3">
            <button className="icon-btn" onClick={() => useApp.getState().setScreen(hud ? 'city' : 'intro')} aria-label="Back">
              <ArrowLeft size={20} />
            </button>
            <h1 className="font-display text-2xl font-extrabold sm:text-3xl">{tx(UI.chooseCharacter, lang)}</h1>
            <div className="ml-auto">
              <LangToggle compact />
            </div>
          </header>
          {hud && <p className="mb-3 rounded-xl bg-peacock/30 px-3 py-2 text-sm">{lang === 'ta' ? 'நகரம் தொடர்ந்து இயங்குகிறது. வேறு கதாபாத்திரத்திற்கு மாறினாலும் உலகம் மீட்டமைக்கப்படாது.' : 'Your city keeps running. Switching characters will not reset the world.'}</p>}
          <ul className="scroll-thin grid min-h-0 flex-1 grid-cols-2 gap-3 overflow-y-auto pb-4 sm:grid-cols-3 xl:grid-cols-5" aria-label="Characters">
            {CHARACTERS.map((c, i) => {
              const active = c.id === focus
              const status = hud?.characters.find((x) => x.id === c.id)
              return (
                <motion.li key={c.id} initial={{ y: 16, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: i * 0.035 }}>
                  <button
                    data-testid={`char-card-${c.id}`}
                    onClick={() => choose(c.id)}
                    onDoubleClick={() => enter(c.id)}
                    aria-pressed={active}
                    className={`group relative flex w-full flex-col overflow-hidden rounded-[var(--radius-blob)] border-2 border-plum-950 text-left transition ${active ? 'scale-[1.02] ring-4 ring-marigold' : 'hover:-translate-y-0.5'}`}
                    style={{ background: `linear-gradient(160deg, ${c.color}, #2a1636 78%)`, boxShadow: 'var(--shadow-toon)' }}
                  >
                    <Portrait id={c.id} className="aspect-[22/26] w-full" />
                    <div className="bg-plum-950/75 px-3 py-2">
                      <div className="font-display text-lg leading-tight font-extrabold">{lang === 'en' ? c.name.en : c.name.ta}</div>
                      <div className="text-xs opacity-80">
                        {tx(c.profession, lang)} · {c.age}
                      </div>
                      {status && <div className="mt-1 truncate text-[11px] text-marigold-soft">{tx(status.activity, lang)}</div>}
                    </div>
                  </button>
                </motion.li>
              )
            })}
          </ul>
        </section>
        <aside className="flex shrink-0 flex-col border-t-2 border-plum-950 bg-plum-800/70 p-4 sm:p-6 lg:w-[400px] lg:border-t-0 lg:border-l-2" aria-label={`${def.name.en} preview`}>
          <div className="flex gap-4 lg:flex-col">
            <CharacterPreview id={focus} reducedMotion={reduced} className="h-44 w-36 shrink-0 rounded-2xl bg-gradient-to-b from-plum-700/60 to-plum-950/40 sm:h-56 sm:w-44 lg:h-72 lg:w-full" />
            <div className="min-w-0">
              <h2 className="font-display text-3xl font-extrabold" style={{ color: def.color }}>
                {def.name.ta} <span className="text-xl text-jasmine/80">{def.name.en}</span>
              </h2>
              <p className="text-sm font-semibold">{tx(def.profession, lang)}</p>
              <p className="mt-2 line-clamp-4 text-sm opacity-85">{tx(def.bio, lang)}</p>
              <div className="mt-2 flex flex-wrap gap-1">
                {def.personality.slice(0, 4).map((p) => (
                  <span key={p} className="chip">
                    {p}
                  </span>
                ))}
              </div>
              {live?.locationName && (
                <p className="mt-2 flex items-center gap-1 text-xs text-marigold-soft">
                  <MapPin size={14} /> {tx(live.locationName, lang)}
                </p>
              )}
            </div>
          </div>
          <div className="mt-4 flex gap-2 lg:mt-auto">
            <button className="btn btn-ghost flex-1" onClick={() => (useApp.getState().select(focus), useApp.getState().setScreen('profile'))} data-testid="view-profile">
              {tx(UI.viewProfile, lang)}
            </button>
            <button className="btn btn-primary flex-1" onClick={() => enter(focus)} data-testid="enter-city-quick">
              {tx(UI.enterCity, lang)} <ChevronRight size={18} />
            </button>
          </div>
        </aside>
      </div>
    </Screen>
  )
}
