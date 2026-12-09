import { useApp } from '@/store/appStore'
import type { Lang } from '@/game/core/types'

const LANGS: { id: Lang; label: string; title: string }[] = [
  { id: 'ta', label: 'தமிழ்', title: 'Tamil' },
  { id: 'tg', label: 'Tanglish', title: 'Tanglish' },
  { id: 'en', label: 'English', title: 'English' },
]

/** Dialogue / UI language switch (Tamil, Tanglish, English). */
export function LangToggle({ compact = false }: { compact?: boolean }) {
  const lang = useApp((s) => s.dialogueLang)
  return (
    <div role="radiogroup" aria-label="Language" className="inline-flex gap-1 rounded-2xl border-2 border-plum-950 bg-plum-900/80 p-1">
      {LANGS.map((l) => (
        <button
          key={l.id}
          role="radio"
          aria-checked={lang === l.id}
          title={l.title}
          onClick={() => useApp.setState({ dialogueLang: l.id })}
          className={`rounded-xl px-2.5 py-1 font-display text-sm font-bold transition ${lang === l.id ? 'bg-marigold text-plum-950' : 'text-jasmine/85 hover:bg-plum-700'} ${compact ? 'px-2 text-xs' : ''}`}
        >
          {l.label}
        </button>
      ))}
    </div>
  )
}
