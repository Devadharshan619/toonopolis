import { useCallback } from 'react'
import { useSession } from '@/game/session/SessionManager'
import { useApp } from '@/store/appStore'
import type { CharacterId } from '@/game/core/types'

/** Starts a session if none exists, takes control of the character and opens the city. */
export function useEnterCity() {
  const session = useSession()
  return useCallback(
    (id: CharacterId) => {
      const w = session.world() ?? session.start()
      w.selectCharacter(id)
      useApp.setState({ selected: id, screen: 'city', panel: 'none' })
      session.publishNow()
    },
    [session],
  )
}
