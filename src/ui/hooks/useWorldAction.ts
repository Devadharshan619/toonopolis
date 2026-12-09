import { useCallback } from 'react'
import { useSession } from '@/game/session/SessionManager'
import type { WorldManager } from '@/game/world/WorldManager'

/** Run a mutation against the live world and publish the HUD immediately. */
export function useWorldAction() {
  const session = useSession()
  return useCallback(
    <T,>(fn: (w: WorldManager) => T): T | undefined => {
      const w = session.world()
      if (!w) return undefined
      const r = fn(w)
      session.publishNow()
      return r
    },
    [session],
  )
}
