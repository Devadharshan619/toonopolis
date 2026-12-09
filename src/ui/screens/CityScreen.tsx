import { lazy, Suspense, useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { useApp } from '@/store/appStore'
import { useSession } from '@/game/session/SessionManager'
import { useKeyboard } from '@/ui/hooks/useKeyboard'
import { useIsMobile } from '@/ui/hooks/useMediaQuery'
import { TopBar } from '@/ui/hud/TopBar'
import { CharacterPanel } from '@/ui/hud/CharacterPanel'
import { InteractionPanel, InteractionButton } from '@/ui/hud/InteractionPanel'
import { Drawer } from '@/ui/hud/panels/Drawer'
import { BottomBar } from '@/ui/hud/BottomBar'
import { Minimap } from '@/ui/hud/Minimap'
import { MapPanel } from '@/ui/hud/MapPanel'
import { StoryOverlay } from '@/ui/hud/StoryOverlay'
import { Toasts, NpcBubble } from '@/ui/hud/Toasts'
import { PerfOverlay } from '@/ui/hud/PerfOverlay'
import { MobileControls } from '@/ui/hud/MobileControls'
import { StoriesPanel } from '@/ui/hud/panels/StoriesPanel'
import { PeoplePanel } from '@/ui/hud/panels/PeoplePanel'
import { MemoriesPanel } from '@/ui/hud/panels/MemoriesPanel'
import { CalendarPanel } from '@/ui/hud/panels/CalendarPanel'
import { SettingsPanel } from '@/ui/hud/panels/SettingsPanel'
import { CharactersPanel } from '@/ui/hud/panels/CharactersPanel'

const CityCanvas = lazy(() => import('@/components/three/CityCanvas').then((m) => ({ default: m.CityCanvas })))

function Loading() {
  return (
    <motion.div className="kolam-bg absolute inset-0 z-40 flex flex-col items-center justify-center gap-3" initial={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.6 }} role="status" data-testid="city-loading">
      <div className="h-14 w-14 animate-spin rounded-full border-4 border-marigold border-t-transparent" aria-hidden />
      <p className="font-display text-xl font-bold">நகரம் தயாராகிறது…</p>
      <p className="text-sm opacity-80">Building the city</p>
    </motion.div>
  )
}

/** City exploration: the 3D view with the HUD layered on top. */
export function CityScreen() {
  const session = useSession()
  const hud = useApp((s) => s.hud)
  const panel = useApp((s) => s.panel)
  const ready = useApp((s) => s.cityReady)
  const showPerf = useApp((s) => s.showPerf)
  const simplified = useApp((s) => s.simplifiedUI)
  const lang = useApp((s) => s.dialogueLang)
  const mobile = useIsMobile()
  useKeyboard(true)

  // Guard: arriving here without a session (should not happen via the UI) bounces to selection
  useEffect(() => {
    if (!session.world()) useApp.setState({ screen: 'select' })
  }, [session])
  useEffect(() => () => useApp.setState({ cityReady: false }), [])
  // A scene starting from the actions sheet closes it
  const sceneOn = !!hud?.scene
  useEffect(() => {
    if (sceneOn && useApp.getState().panel === 'actions') useApp.setState({ panel: 'none' })
  }, [sceneOn])

  const scene = sceneOn
  return (
    <motion.main className="relative h-full w-full overflow-hidden bg-plum-950" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} aria-label="City exploration" data-testid="city-screen">
      <div className="absolute inset-0">
        <Suspense fallback={null}>
          <CityCanvas />
        </Suspense>
      </div>
      <AnimatePresence>{!ready && <Loading key="loading" />}</AnimatePresence>

      {/* HUD layer: pointer-events only on panels so the canvas still receives drags */}
      <div className="pointer-events-none absolute inset-0 flex flex-col p-2 sm:p-3">
        {!scene && (
          <div className="flex items-start justify-between gap-2">
            <TopBar compact={mobile || simplified} />
            {!mobile && !simplified && <Minimap />}
          </div>
        )}
        <div className="mt-2 flex min-h-0 flex-1 items-start justify-between gap-2">
          {!scene && <CharacterPanel compact={mobile || simplified} />}
          <div className="flex flex-1 flex-col items-center gap-2 pt-1">
            <NpcBubble />
            <Toasts />
          </div>
          {!scene && !mobile && <InteractionPanel />}
        </div>
        {!scene && mobile && (
          <div className="absolute right-4 bottom-[12rem]">
            <InteractionButton />
          </div>
        )}
        {!scene && (
          <div className={`flex ${mobile ? '' : 'justify-center'}`}>
            <div className={mobile ? 'w-full' : ''}>
              <BottomBar mobile={mobile} />
            </div>
          </div>
        )}
        {showPerf && (
          <div className="absolute bottom-20 left-3">
            <PerfOverlay />
          </div>
        )}
      </div>
      {mobile && <MobileControls />}
      <StoryOverlay />
      <AnimatePresence>
        {panel === 'map' && <MapPanel key="map" />}
        {panel === 'stories' && <StoriesPanel key="stories" />}
        {panel === 'people' && <PeoplePanel key="people" />}
        {panel === 'memories' && <MemoriesPanel key="memories" />}
        {panel === 'calendar' && <CalendarPanel key="calendar" />}
        {panel === 'settings' && <SettingsPanel key="settings" />}
        {panel === 'characters' && <CharactersPanel key="characters" />}
        {panel === 'actions' && (
          <Drawer key="actions" title={lang === 'ta' ? 'செயல்கள்' : 'Things to do'} testId="actions-panel">
            <InteractionPanel embedded />
          </Drawer>
        )}
      </AnimatePresence>
    </motion.main>
  )
}
