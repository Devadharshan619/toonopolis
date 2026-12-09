import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { X } from 'lucide-react'
import { useApp } from '@/store/appStore'

/** Side drawer on desktop, bottom sheet on mobile. */
export function Drawer({ title, children, testId, wide = false }: { title: string; children: ReactNode; testId: string; wide?: boolean }) {
  return (
    <motion.aside
      className={`panel pointer-events-auto absolute inset-x-2 bottom-2 z-30 flex max-h-[78vh] flex-col md:inset-x-auto md:top-20 md:right-3 md:bottom-24 md:max-h-none ${wide ? 'md:w-[460px]' : 'md:w-[380px]'}`}
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 24 }}
      role="dialog"
      aria-label={title}
      data-testid={testId}
    >
      <header className="flex items-center justify-between gap-2 border-b-2 border-plum-950/70 px-4 py-2.5">
        <h2 className="font-display text-xl font-extrabold">{title}</h2>
        <button className="icon-btn h-9 w-9" onClick={() => useApp.getState().setPanel('none')} aria-label={`Close ${title}`}>
          <X size={18} />
        </button>
      </header>
      <div className="scroll-thin min-h-0 flex-1 overflow-y-auto p-4">{children}</div>
    </motion.aside>
  )
}
