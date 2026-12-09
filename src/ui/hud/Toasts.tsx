import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useApp } from '@/store/appStore'
import type { Notice } from '@/game/world/WorldManager'
import { tx } from '@/ui/i18n'

const KIND_STYLE: Record<Notice['kind'], string> = {
  info: 'bg-plum-700',
  festival: 'bg-kumkum',
  weather: 'bg-sky text-plum-950',
  story: 'bg-marigold text-plum-950',
  news: 'bg-peacock',
  relationship: 'bg-[#ff4081]',
  arrival: 'bg-leaf text-plum-950',
}

/** Transient notifications from the world (festivals, weather, stories, relationships). */
export function Toasts() {
  const notices = useApp((s) => s.hud?.notices)
  const lang = useApp((s) => s.dialogueLang)
  const [shown, setShown] = useState<Notice[]>([])
  const [seen] = useState(() => new Set<number>())
  const timers = useRef<number[]>([])
  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), [])

  useEffect(() => {
    if (!notices) return
    const fresh = notices.filter((n) => !seen.has(n.id))
    if (!fresh.length) return
    fresh.forEach((n) => seen.add(n.id))
    setShown((s) => [...s, ...fresh].slice(-4))
    const ids = fresh.map((n) => n.id)
    timers.current.push(window.setTimeout(() => setShown((s) => s.filter((n) => !ids.includes(n.id))), 5200))
  }, [notices, seen])

  return (
    <div className="pointer-events-none flex flex-col items-center gap-1.5" aria-live="polite" role="status">
      <AnimatePresence>
        {shown.map((n) => (
          <motion.div key={n.id} layout initial={{ opacity: 0, y: -12, scale: 0.95 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -8 }} className={`max-w-sm rounded-2xl border-2 border-plum-950 px-3 py-1.5 text-center font-display text-sm font-bold shadow-[0_3px_0_#1d0f26] ${KIND_STYLE[n.kind]}`}>
            {tx(n.text, lang)}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  )
}

/** Speech bubble when the player chats with a townsperson. */
export function NpcBubble() {
  const b = useApp((s) => s.hud?.npcBubble)
  const lang = useApp((s) => s.dialogueLang)
  return (
    <AnimatePresence>
      {b && (
        <motion.div key={b.npcId + b.text.en} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="pointer-events-none rounded-2xl border-2 border-plum-950 bg-jasmine px-4 py-2 font-display text-base font-bold text-plum-950 shadow-[0_3px_0_#1d0f26]" role="status">
          💬 {tx(b.text, lang)}
        </motion.div>
      )}
    </AnimatePresence>
  )
}
