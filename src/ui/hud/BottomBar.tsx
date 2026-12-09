import { BookOpen, Brain, CalendarDays, Camera, Hand, Map as MapIcon, Settings, Users, UserRound } from 'lucide-react'
import { useApp, type Panel } from '@/store/appStore'
import { useWorldAction } from '@/ui/hooks/useWorldAction'

const NAV: { id: Panel; icon: typeof MapIcon; label: { ta: string; en: string } }[] = [
  { id: 'map', icon: MapIcon, label: { ta: 'வரைபடம்', en: 'Map' } },
  { id: 'stories', icon: BookOpen, label: { ta: 'கதைகள்', en: 'Stories' } },
  { id: 'people', icon: Users, label: { ta: 'உறவுகள்', en: 'People' } },
  { id: 'memories', icon: Brain, label: { ta: 'நினைவு', en: 'Memories' } },
  { id: 'calendar', icon: CalendarDays, label: { ta: 'நாட்காட்டி', en: 'Calendar' } },
  { id: 'characters', icon: UserRound, label: { ta: 'மாற்று', en: 'Switch' } },
  { id: 'settings', icon: Settings, label: { ta: 'அமைப்பு', en: 'Settings' } },
]

/** Desktop control bar (camera, interact, panels) / mobile bottom navigation. */
export function BottomBar({ mobile }: { mobile: boolean }) {
  const panel = useApp((s) => s.panel)
  const lang = useApp((s) => s.dialogueLang)
  const hud = useApp((s) => s.hud)
  const act = useWorldAction()
  const toggle = (p: Panel) => useApp.getState().setPanel(panel === p ? 'none' : p)
  const camera = hud?.camera ?? 'follow'
  const nav = (
    <>
      {NAV.map((n) => (
        <button key={n.id} onClick={() => toggle(n.id)} aria-pressed={panel === n.id} className={`flex flex-col items-center gap-0.5 rounded-xl px-2 py-1 text-[10px] font-semibold transition ${panel === n.id ? 'bg-marigold text-plum-950' : 'hover:bg-plum-700'}`} aria-label={n.label.en} data-testid={`nav-${n.id}`}>
          <n.icon size={mobile ? 20 : 18} aria-hidden />
          <span className={mobile ? 'sr-only' : ''}>{lang === 'ta' ? n.label.ta : n.label.en}</span>
        </button>
      ))}
    </>
  )
  if (mobile)
    return (
      <nav className="panel pointer-events-auto flex justify-between px-1.5 py-1 pb-[max(0.25rem,env(safe-area-inset-bottom))]" aria-label="City menu">
        {nav}
        <button onClick={() => act((w) => !w.screenplay.active && (w.cameraMode = w.cameraMode === 'follow' ? 'map' : 'follow'))} className="flex flex-col items-center rounded-xl px-2 py-1" aria-label={camera === 'map' ? 'Third-person camera' : 'Overhead camera'} aria-pressed={camera === 'map'} data-testid="camera-toggle">
          <Camera size={20} aria-hidden />
        </button>
      </nav>
    )
  return (
    <nav className="panel pointer-events-auto flex items-center gap-1 px-2 py-1.5" aria-label="City menu">
      <button className="btn btn-primary mr-1 px-3 py-1.5 text-sm" disabled={!!hud?.scene} onClick={() => act((w) => w.interact())} title="E" data-testid="interact-button">
        <Hand size={16} /> {lang === 'ta' ? 'செயல்' : 'Interact'} <kbd className="rounded bg-plum-950/20 px-1 text-[10px]">E</kbd>
      </button>
      <div className="mr-1 flex rounded-xl border-2 border-plum-950 bg-plum-950/50 p-0.5" role="radiogroup" aria-label="Camera">
        {(['follow', 'map'] as const).map((c) => (
          <button key={c} role="radio" aria-checked={camera === c} disabled={!!hud?.scene} onClick={() => act((w) => (w.cameraMode = c))} className={`rounded-lg px-2 py-1 text-xs font-bold ${camera === c ? 'bg-marigold text-plum-950' : ''}`} data-testid={`camera-${c}`}>
            {c === 'follow' ? (lang === 'ta' ? 'பின்தொடர்' : '3rd person') : lang === 'ta' ? 'மேல்பார்வை' : 'Overhead'}
          </button>
        ))}
      </div>
      {nav}
    </nav>
  )
}
