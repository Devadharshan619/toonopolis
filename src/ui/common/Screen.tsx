import { motion } from 'framer-motion'
import type { ReactNode } from 'react'

/** Animated full-screen container shared by menu screens. */
export function Screen({ children, className = '', label }: { children: ReactNode; className?: string; label: string }) {
  return (
    <motion.main
      aria-label={label}
      className={`relative h-full w-full overflow-hidden ${className}`}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
    >
      {children}
    </motion.main>
  )
}
