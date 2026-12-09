import { useState } from 'react'
import { LogOut } from 'lucide-react'
import { useApp, type AudioSettings } from '@/store/appStore'
import type { QualityLevel } from '@/game/core/types'
import { useSession } from '@/game/session/SessionManager'
import { audio } from '@/game/audio/AudioManager'
import { LangToggle } from '@/ui/common/LangToggle'
import { UI, tx } from '@/ui/i18n'
import { Drawer } from './Drawer'

function Toggle({ label, checked, onChange, testId }: { label: string; checked: boolean; onChange: (v: boolean) => void; testId?: string }) {
  return (
    <label className="flex cursor-pointer items-center justify-between gap-3 py-1 text-sm">
      <span>{label}</span>
      <button role="switch" aria-checked={checked} onClick={() => onChange(!checked)} className={`relative h-6 w-11 rounded-full border-2 border-plum-950 transition ${checked ? 'bg-marigold' : 'bg-plum-950/70'}`} data-testid={testId}>
        <span className={`absolute top-0.5 h-4 w-4 rounded-full bg-jasmine transition-all ${checked ? 'left-5' : 'left-0.5'}`} />
      </button>
    </label>
  )
}

const VOLUMES: { key: keyof Omit<AudioSettings, 'enabled'>; label: { ta: string; en: string } }[] = [
  { key: 'master', label: { ta: 'முதன்மை', en: 'Master' } },
  { key: 'music', label: { ta: 'இசை', en: 'Music' } },
  { key: 'ambience', label: { ta: 'சூழல்', en: 'Ambience' } },
  { key: 'sfx', label: { ta: 'விளைவுகள்', en: 'Effects' } },
  { key: 'voice', label: { ta: 'குரல்', en: 'Voices' } },
]

/** Quality, language, audio, accessibility, performance overlay and ending the session. */
export function SettingsPanel() {
  const s = useApp()
  const lang = s.dialogueLang
  const session = useSession()
  const [confirm, setConfirm] = useState(false)
  const w = session.world()
  const [autoStories, setAutoStories] = useState(w?.autoStories ?? true)
  return (
    <Drawer title={lang === 'ta' ? 'அமைப்புகள்' : 'Settings'} testId="settings-panel">
      <section className="mb-4">
        <h3 className="mb-1 font-display font-bold text-marigold-soft">{lang === 'ta' ? 'மொழி' : 'Language'}</h3>
        <LangToggle />
      </section>
      <section className="mb-4">
        <h3 className="mb-1 font-display font-bold text-marigold-soft">{lang === 'ta' ? 'காட்சித் தரம்' : 'Graphics quality'}</h3>
        <div role="radiogroup" aria-label="Quality" className="grid grid-cols-3 gap-1.5">
          {(['low', 'medium', 'high'] as QualityLevel[]).map((q) => (
            <button key={q} role="radio" aria-checked={s.quality === q} onClick={() => s.set({ quality: q, autoQuality: false })} className={`rounded-xl border-2 border-plum-950 py-1.5 text-sm font-bold capitalize ${s.quality === q ? 'bg-marigold text-plum-950' : 'bg-plum-700/70'}`} data-testid={`quality-${q}`}>
              {q === 'medium' ? 'Med' : q}
            </button>
          ))}
        </div>
        <Toggle label={lang === 'ta' ? 'தானியங்கு தர மாற்றம்' : 'Adapt quality automatically'} checked={s.autoQuality} onChange={(v) => s.set({ autoQuality: v })} />
        <Toggle label={lang === 'ta' ? 'செயல்திறன் காட்டி' : 'Performance overlay'} checked={s.showPerf} onChange={(v) => s.set({ showPerf: v })} testId="toggle-perf" />
      </section>
      <section className="mb-4">
        <h3 className="mb-1 font-display font-bold text-marigold-soft">{lang === 'ta' ? 'ஒலி' : 'Sound'}</h3>
        <Toggle
          label={lang === 'ta' ? 'ஒலி இயக்கு' : 'Sound on'}
          checked={s.audio.enabled}
          onChange={(v) => {
            s.setAudio({ enabled: v })
            if (v) void audio.start({ ...useApp.getState().audio, enabled: true })
          }}
          testId="toggle-audio"
        />
        {VOLUMES.map((v) => (
          <label key={v.key} className="flex items-center gap-3 py-0.5 text-sm">
            <span className="w-20 shrink-0">{tx(v.label, lang)}</span>
            <input type="range" min={0} max={1} step={0.05} value={s.audio[v.key]} onChange={(e) => s.setAudio({ [v.key]: Number(e.target.value) })} className="flex-1 accent-[#ffb300]" aria-label={`${v.label.en} volume`} disabled={!s.audio.enabled} />
          </label>
        ))}
      </section>
      <section className="mb-4">
        <h3 className="mb-1 font-display font-bold text-marigold-soft">{lang === 'ta' ? 'அணுகல்தன்மை & விளையாட்டு' : 'Accessibility & gameplay'}</h3>
        <Toggle label={lang === 'ta' ? 'குறைந்த அசைவு' : 'Reduced motion'} checked={s.reducedMotion} onChange={(v) => s.set({ reducedMotion: v })} testId="toggle-reduced-motion" />
        <Toggle label={lang === 'ta' ? 'எளிய இடைமுகம்' : 'Simplified interface'} checked={s.simplifiedUI} onChange={(v) => s.set({ simplifiedUI: v })} testId="toggle-simplified" />
        <Toggle
          label={lang === 'ta' ? 'கதைகள் தானாகத் தொடங்கட்டும்' : 'Stories start automatically'}
          checked={autoStories}
          onChange={(v) => {
            setAutoStories(v)
            const world = session.world()
            if (world) world.autoStories = v
          }}
        />
        <p className="mt-1 text-[11px] opacity-70">WASD / ↑↓←→ · Shift {lang === 'ta' ? 'ஓடு' : 'run'} · E {lang === 'ta' ? 'பேசு' : 'interact'} · M {lang === 'ta' ? 'வரைபடம்' : 'map'} · C {lang === 'ta' ? 'கேமரா' : 'camera'} · Space {lang === 'ta' ? 'இடைநிறுத்து' : 'pause/next'} · 1–5 {lang === 'ta' ? 'வேகம்' : 'speed'}</p>
      </section>
      <section className="rounded-xl bg-plum-950/50 p-3">
        <p className="mb-2 text-xs opacity-85">{tx(UI.refreshNote, lang)}</p>
        {!confirm ? (
          <button className="btn btn-red w-full" onClick={() => setConfirm(true)} data-testid="end-session">
            <LogOut size={16} /> {tx(UI.endSession, lang)}
          </button>
        ) : (
          <div className="flex gap-2">
            <button className="btn btn-ghost flex-1" onClick={() => setConfirm(false)}>
              {lang === 'ta' ? 'வேண்டாம்' : 'Keep playing'}
            </button>
            <button
              className="btn btn-red flex-1"
              data-testid="confirm-end-session"
              onClick={() => {
                session.end()
                useApp.setState({ screen: 'intro', cityReady: false })
              }}
            >
              {lang === 'ta' ? 'ஆம், முடி' : 'Yes, end it'}
            </button>
          </div>
        )}
      </section>
    </Drawer>
  )
}
