import { useEffect } from 'react'
import { AnimatePresence, MotionConfig } from 'framer-motion'
import { SessionProvider } from '@/game/session/SessionManager'
import { useApp } from '@/store/appStore'
import { detectQuality, webglAvailable } from '@/game/rendering/QualityManager'
import { IntroScreen } from '@/ui/screens/IntroScreen'
import { CharacterSelect } from '@/ui/screens/CharacterSelect'
import { CharacterProfile } from '@/ui/screens/CharacterProfile'
import { CityScreen } from '@/ui/screens/CityScreen'
import { NoWebGL } from '@/ui/screens/NoWebGL'

function Shell() {
  const screen = useApp((s) => s.screen)
  const webgl = useApp((s) => s.webgl)
  const reduced = useApp((s) => s.reducedMotion)

  useEffect(() => {
    const ok = webglAvailable()
    useApp.setState({ webgl: ok, quality: detectQuality() })
  }, [])

  useEffect(() => {
    document.documentElement.classList.toggle('reduced-motion', reduced)
  }, [reduced])

  if (!webgl) return <NoWebGL />
  return (
    <MotionConfig reducedMotion={reduced ? 'always' : 'user'}>
      <AnimatePresence mode="wait">
        {screen === 'intro' && <IntroScreen key="intro" />}
        {screen === 'select' && <CharacterSelect key="select" />}
        {screen === 'profile' && <CharacterProfile key="profile" />}
        {screen === 'city' && <CityScreen key="city" />}
      </AnimatePresence>
    </MotionConfig>
  )
}

/**
 * Root. SessionProvider sits above every screen so the simulated world survives navigation
 * between screens; it is discarded only by "End session" or a page refresh.
 */
export function App() {
  return (
    <SessionProvider>
      <Shell />
    </SessionProvider>
  )
}
