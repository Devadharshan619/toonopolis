import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Info, Play, Volume2, VolumeX, X } from 'lucide-react'
import { useApp } from '@/store/appStore'
import { audio } from '@/game/audio/AudioManager'
import { IntroDiorama } from '@/components/three/IntroDiorama'
import { Screen } from '@/ui/common/Screen'
import { LangToggle } from '@/ui/common/LangToggle'
import { UI, tx } from '@/ui/i18n'

export function IntroScreen() {
  const lang = useApp((s) => s.dialogueLang)
  const audioOn = useApp((s) => s.audio.enabled)
  const reduced = useApp((s) => s.reducedMotion)
  const [about, setAbout] = useState(false)

  const toggleSound = () => {
    const enabled = !audioOn
    useApp.getState().setAudio({ enabled })
    // Audio may only start from a user gesture: this click is that gesture.
    if (enabled) void audio.start({ ...useApp.getState().audio, enabled })
  }
  const start = () => {
    if (audioOn) void audio.start(useApp.getState().audio).then(() => audio.sfx('bell'))
    useApp.getState().setScreen('select')
  }

  return (
    <Screen label="Intro" className="bg-plum-950">
      <div className="absolute inset-0" aria-hidden>
        <IntroDiorama reducedMotion={reduced} />
      </div>
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-plum-950/70 via-transparent to-plum-950/90" />
      <div className="absolute top-4 right-4 left-4 flex items-center justify-between gap-2">
        <LangToggle compact />
        <div className="flex gap-2">
          <button className="icon-btn" onClick={toggleSound} aria-pressed={audioOn} aria-label={audioOn ? 'Mute sound' : 'Turn sound on'} title={tx(UI.sound, lang)}>
            {audioOn ? <Volume2 size={20} /> : <VolumeX size={20} />}
          </button>
          <button className="icon-btn" onClick={() => setAbout(true)} aria-label="About Toonopolis">
            <Info size={20} />
          </button>
        </div>
      </div>
      <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-4 px-6 pb-[max(2rem,env(safe-area-inset-bottom))] text-center">
        <motion.h1
          initial={{ y: 30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2, type: 'spring', stiffness: 120 }}
          className="font-display text-5xl leading-none font-extrabold tracking-tight text-marigold drop-shadow-[0_4px_0_#1d0f26] sm:text-7xl"
        >
          TOONOPOLIS
        </motion.h1>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="font-display text-xl font-bold sm:text-2xl">
          டூனோபோலிஸ் · <span className="text-marigold-soft">A Living Tamil World</span>
        </motion.p>
        <p className="max-w-xl text-sm opacity-85 sm:text-base">
          {lang === 'ta'
            ? 'மதுரையின் சாயலில் ஒரு உயிருள்ள கார்ட்டூன் நகரம் – தேநீர்க் கடை அரட்டை, கோயில் மணி, பருவமழை, பண்டிகைகள், பத்து நண்பர்களின் கதைகள்.'
            : 'A living cartoon town inspired by Madurai – tea-stall gossip, temple bells, monsoon rain, festivals and the intertwined stories of ten neighbours.'}
        </p>
        <motion.button whileHover={{ scale: 1.04 }} whileTap={{ scale: 0.97 }} className="btn btn-primary mt-1 px-8 py-3 text-xl" onClick={start} data-testid="start-exploring">
          <Play size={22} /> {tx(UI.startExploring, lang)}
        </motion.button>
        <p className="max-w-md text-xs opacity-70">{tx(UI.refreshNote, lang)}</p>
      </div>

      <AnimatePresence>
        {about && (
          <motion.div className="absolute inset-0 z-20 flex items-center justify-center bg-plum-950/70 p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} role="dialog" aria-modal aria-labelledby="about-title">
            <motion.div initial={{ scale: 0.92 }} animate={{ scale: 1 }} className="panel scroll-thin max-h-[85vh] max-w-lg overflow-y-auto p-6 text-left">
              <div className="flex items-start justify-between gap-4">
                <h2 id="about-title" className="font-display text-2xl font-extrabold text-marigold">
                  About TOONOPOLIS
                </h2>
                <button className="icon-btn" onClick={() => setAbout(false)} aria-label="Close about" autoFocus>
                  <X size={18} />
                </button>
              </div>
              <div className="mt-3 space-y-3 text-sm leading-relaxed">
                <p>TOONOPOLIS is a browser-based 3D simulation of a cartoon Tamil town. Ten main characters live their own schedules among a crowd of townsfolk, autos, buses and scooters, under one shared clock where one real minute is one game hour.</p>
                <p>Weather follows the six Tamil seasons, festivals follow a configurable calendar, and a rule-based story engine stages comedy, friendship, mystery and cultural scenes in Tamil, Tanglish or English.</p>
                <p className="rounded-xl bg-plum-950/60 p-3">
                  <strong className="text-marigold-soft">Session-only world.</strong> Nothing is saved: no account, no database, no browser storage. Refreshing the page or ending the session starts a new world.
                </p>
                <p className="opacity-75">All 3D models, animation and sound are generated procedurally in code.</p>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Screen>
  )
}
