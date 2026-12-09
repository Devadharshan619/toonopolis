import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronRight, Pause, Play, RotateCcw, SkipForward } from 'lucide-react'
import { useApp } from '@/store/appStore'
import { CHARACTER_BY_ID } from '@/game/characters/characterDefinitions'
import { Portrait } from '@/ui/screens/CharacterSelect'
import { tx } from '@/ui/i18n'
import { useWorldAction } from '@/ui/hooks/useWorldAction'

/** Cinematic story mode: letterbox, title cards, dialogue, choices and playback controls. */
export function StoryOverlay() {
  const scene = useApp((s) => s.hud?.scene ?? null)
  const lang = useApp((s) => s.dialogueLang)
  const act = useWorldAction()
  const [flash, setFlash] = useState(0)
  const fxCount = useRef(0)

  useEffect(() => {
    if (!scene) {
      fxCount.current = 0
      return
    }
    if (scene.fx.length > fxCount.current) {
      const fresh = scene.fx.slice(fxCount.current)
      fxCount.current = scene.fx.length
      if (fresh.some((f) => f.id === 'flash')) setFlash((n) => n + 1)
    } else if (scene.fx.length < fxCount.current) fxCount.current = scene.fx.length
  }, [scene])

  return (
    <AnimatePresence>
      {scene && (
        <motion.div key="story" className="pointer-events-none absolute inset-0 z-20" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} data-testid="story-overlay">
          <motion.div className="absolute inset-x-0 top-0 h-[9vh] bg-black" initial={{ y: '-100%' }} animate={{ y: 0 }} exit={{ y: '-100%' }} />
          <motion.div className="absolute inset-x-0 bottom-0 h-[9vh] bg-black" initial={{ y: '100%' }} animate={{ y: 0 }} exit={{ y: '100%' }} />
          <div className="absolute top-[1.5vh] left-4 font-display text-sm font-bold text-marigold-soft sm:text-base">🎬 {tx(scene.title, lang)}</div>
          <div className="pointer-events-auto absolute top-[1.2vh] right-3 flex gap-1.5">
            {!scene.done && (
              <>
                <button className="icon-btn h-9 w-9" onClick={() => act((w) => w.screenplay.setPaused(!scene.paused))} aria-label={scene.paused ? 'Resume scene' : 'Pause scene'} data-testid="scene-pause">
                  {scene.paused ? <Play size={16} /> : <Pause size={16} />}
                </button>
                <button className="icon-btn h-9 w-9" onClick={() => act((w) => w.screenplay.skip())} aria-label="Skip scene" data-testid="scene-skip">
                  <SkipForward size={16} />
                </button>
              </>
            )}
            <button className="icon-btn h-9 w-9" onClick={() => act((w) => w.screenplay.replay())} aria-label="Replay scene" data-testid="scene-replay">
              <RotateCcw size={16} />
            </button>
          </div>
          <AnimatePresence>
            {scene.titleCard && (
              <motion.div key={scene.titleCard.en} className="absolute inset-0 flex items-center justify-center" initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}>
                <div className="rounded-3xl border-4 border-plum-950 bg-marigold px-8 py-4 text-center text-plum-950 shadow-[0_6px_0_#1d0f26]">
                  <div className="font-display text-3xl font-extrabold sm:text-4xl">{scene.titleCard.ta}</div>
                  <div className="font-display text-lg font-bold">{scene.titleCard.en}</div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
          {scene.paused && !scene.done && <div className="absolute inset-0 flex items-center justify-center font-display text-4xl font-extrabold text-jasmine/80">⏸</div>}
          <div className="pointer-events-auto absolute inset-x-0 bottom-[10vh] flex flex-col items-center gap-2 px-3">
            {scene.line && <DialogueBox speaker={scene.line.speaker} text={tx(scene.line.text, lang)} progress={scene.line.progress} lang={lang} onNext={() => act((w) => w.screenplay.next())} />}
            {scene.choice && (
              <div className="panel w-full max-w-2xl p-3" role="group" aria-label="Choose a response" data-testid="scene-choice">
                <p className="mb-2 font-display text-lg font-bold">{tx(scene.choice.prompt, lang)}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {scene.choice.options.map((o, i) => (
                    <button key={i} className="btn btn-ghost justify-start text-left text-sm" onClick={() => act((w) => w.screenplay.choose(i))} data-testid={`choice-${i}`}>
                      <span className="rounded-md bg-marigold px-1.5 text-plum-950">{i + 1}</span> {tx(o, lang)}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {scene.done && (
              <div className="panel flex items-center gap-3 p-3" data-testid="scene-done">
                <span className="font-display font-bold">{lang === 'ta' ? 'காட்சி முடிந்தது' : 'Scene complete'}</span>
                <button className="btn btn-ghost px-3 py-1 text-sm" onClick={() => act((w) => w.screenplay.replay())}>
                  <RotateCcw size={15} /> {lang === 'ta' ? 'மீண்டும்' : 'Replay'}
                </button>
                <button className="btn btn-primary px-3 py-1 text-sm" onClick={() => act((w) => w.closeScene())} data-testid="scene-continue" autoFocus>
                  {lang === 'ta' ? 'தொடர்' : 'Continue'} <ChevronRight size={15} />
                </button>
              </div>
            )}
            {!scene.done && !scene.line && !scene.choice && (
              <div className="h-1.5 w-40 overflow-hidden rounded-full bg-plum-950/60" aria-hidden>
                <div className="h-full bg-marigold" style={{ width: `${(scene.index / Math.max(1, scene.total)) * 100}%` }} />
              </div>
            )}
          </div>
          <AnimatePresence>{flash > 0 && <motion.div key={flash} className="absolute inset-0 bg-white" initial={{ opacity: 0.85 }} animate={{ opacity: 0 }} transition={{ duration: 0.6 }} />}</AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

function DialogueBox({ speaker, text, progress, lang, onNext }: { speaker: keyof typeof CHARACTER_BY_ID; text: string; progress: number; lang: string; onNext: () => void }) {
  const def = CHARACTER_BY_ID[speaker]
  const shown = text.slice(0, Math.max(1, Math.ceil(text.length * Math.min(1, progress * 2.2))))
  return (
    <button onClick={onNext} className="panel flex w-full max-w-3xl items-start gap-3 p-3 text-left" aria-live="polite" data-testid="dialogue-box">
      <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl border-2 border-plum-950 sm:h-16 sm:w-16" style={{ background: def.color }}>
        <Portrait id={def.id} className="h-full w-full" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="font-display text-lg leading-tight font-extrabold" style={{ color: def.color }}>
          {lang === 'en' ? def.name.en : def.name.ta}
        </div>
        <p className="font-display text-lg leading-snug sm:text-xl">
          <span aria-hidden>{shown}</span>
          <span className="sr-only">{text}</span>
        </p>
      </div>
      <ChevronRight size={20} className="mt-1 shrink-0 animate-pulse text-marigold" aria-hidden />
    </button>
  )
}
