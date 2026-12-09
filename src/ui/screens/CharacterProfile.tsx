import { ArrowLeft, ChevronRight, Clock, Heart, Target, Sparkles } from 'lucide-react'
import { useApp } from '@/store/appStore'
import { CHARACTER_BY_ID, scheduleFor } from '@/game/characters/characterDefinitions'
import { LOCATION_BY_ID } from '@/game/world/cityLayout'
import { CharacterPreview } from '@/components/three/CharacterPreview'
import { Screen } from '@/ui/common/Screen'
import { UI, tx } from '@/ui/i18n'
import { useEnterCity } from '@/ui/hooks/useEnterCity'
import { formatTime } from '@/game/world/WorldClock'

const TRAIT_LABEL: Record<string, { ta: string; en: string }> = {
  humor: { ta: 'நகைச்சுவை', en: 'Humour' },
  sociability: { ta: 'சமூகப்பழக்கம்', en: 'Sociability' },
  discipline: { ta: 'ஒழுக்கம்', en: 'Discipline' },
  curiosity: { ta: 'ஆர்வம்', en: 'Curiosity' },
  tradition: { ta: 'பாரம்பரியம்', en: 'Tradition' },
  courage: { ta: 'தைரியம்', en: 'Courage' },
}

export function CharacterProfile() {
  const lang = useApp((s) => s.dialogueLang)
  const id = useApp((s) => s.selected) ?? 'arun'
  const reduced = useApp((s) => s.reducedMotion)
  const def = CHARACTER_BY_ID[id]
  const enter = useEnterCity()
  const schedule = scheduleFor(def, 1)

  return (
    <Screen label={`${def.name.en} profile`} className="kolam-bg">
      <div className="scroll-thin h-full overflow-y-auto">
        <div className="mx-auto flex max-w-6xl flex-col gap-6 p-4 sm:p-8 lg:flex-row">
          <div className="lg:sticky lg:top-8 lg:w-[380px] lg:self-start">
            <button className="btn btn-ghost mb-4" onClick={() => useApp.getState().setScreen('select')}>
              <ArrowLeft size={18} /> {tx(UI.back, lang)}
            </button>
            <CharacterPreview id={id} reducedMotion={reduced} className="h-72 w-full rounded-[var(--radius-blob)] border-2 border-plum-950 bg-gradient-to-b from-plum-700/70 to-plum-950/40 sm:h-96" />
            <button className="btn btn-primary mt-4 w-full py-3 text-lg" onClick={() => enter(id)} data-testid="enter-city">
              {tx(UI.enterCity, lang)} <ChevronRight size={20} />
            </button>
          </div>
          <div className="flex-1 space-y-4">
            <header>
              <h1 className="font-display text-5xl font-extrabold" style={{ color: def.color }}>
                {def.name.ta}
              </h1>
              <p className="font-display text-2xl font-bold">
                {def.name.en} · {def.age} · {tx(def.gender, lang)}
              </p>
              <p className="text-lg text-marigold-soft">{tx(def.profession, lang)}</p>
            </header>
            <section className="panel p-4">
              <p className="leading-relaxed">{tx(def.bio, lang)}</p>
              <p className="mt-3 rounded-xl bg-plum-950/50 p-3 font-display text-lg italic">“{tx(def.voice.catchphrase, lang)}”</p>
            </section>
            <div className="grid gap-4 md:grid-cols-2">
              <section className="panel p-4" aria-labelledby="traits-h">
                <h2 id="traits-h" className="mb-2 flex items-center gap-2 font-display text-xl font-bold">
                  <Sparkles size={18} /> {lang === 'ta' ? 'குணநலன்கள்' : 'Traits'}
                </h2>
                <ul className="space-y-2">
                  {Object.entries(def.traits).map(([k, v]) => (
                    <li key={k}>
                      <div className="flex justify-between text-sm">
                        <span>{tx(TRAIT_LABEL[k], lang)}</span>
                        <span className="opacity-70">{Math.round(v * 100)}</span>
                      </div>
                      <div className="meter">
                        <div className="h-full rounded-full" style={{ width: `${v * 100}%`, background: def.color }} />
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="mt-3 flex flex-wrap gap-1">
                  {def.personality.map((p) => (
                    <span key={p} className="chip">
                      {p}
                    </span>
                  ))}
                </div>
              </section>
              <section className="panel p-4" aria-labelledby="sched-h">
                <h2 id="sched-h" className="mb-2 flex items-center gap-2 font-display text-xl font-bold">
                  <Clock size={18} /> {lang === 'ta' ? 'அன்றாட அட்டவணை' : 'Daily routine'}
                </h2>
                <ol className="space-y-1 text-sm">
                  {schedule.map((e, i) => (
                    <li key={i} className="flex gap-3">
                      <span className="w-12 shrink-0 font-mono text-marigold-soft">{formatTime(Math.floor(e.at), Math.round((e.at % 1) * 60))}</span>
                      <span>
                        {tx(e.label, lang)} <span className="opacity-60">· {tx(LOCATION_BY_ID[e.location]?.name, lang)}</span>
                      </span>
                    </li>
                  ))}
                </ol>
              </section>
              <section className="panel p-4" aria-labelledby="int-h">
                <h2 id="int-h" className="mb-2 flex items-center gap-2 font-display text-xl font-bold">
                  <Heart size={18} /> {lang === 'ta' ? 'விருப்பங்கள்' : 'Interests'}
                </h2>
                <div className="flex flex-wrap gap-1">
                  {def.interests.map((x, i) => (
                    <span key={i} className="chip">
                      {tx(x, lang)}
                    </span>
                  ))}
                </div>
                <p className="mt-3 text-sm opacity-80">
                  {lang === 'ta' ? 'வீடு' : 'Home'}: {tx(LOCATION_BY_ID[def.home]?.name, lang)} · {lang === 'ta' ? 'பணி' : 'Work'}: {tx(LOCATION_BY_ID[def.work]?.name, lang)}
                </p>
              </section>
              <section className="panel p-4" aria-labelledby="goal-h">
                <h2 id="goal-h" className="mb-2 flex items-center gap-2 font-display text-xl font-bold">
                  <Target size={18} /> {lang === 'ta' ? 'இலக்குகள்' : 'Goals'}
                </h2>
                <ul className="list-disc space-y-1 pl-5 text-sm">
                  {def.goals.map((g, i) => (
                    <li key={i}>{tx(g, lang)}</li>
                  ))}
                </ul>
              </section>
            </div>
          </div>
        </div>
      </div>
    </Screen>
  )
}
