import { useSession } from '@/game/session/SessionManager'
export function useWorldGetter() {
  return useSession().world
}
