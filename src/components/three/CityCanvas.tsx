import { Canvas } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import * as THREE from 'three'
import { useApp } from '@/store/appStore'
import { QUALITY } from '@/game/rendering/QualityManager'
import type { QualityLevel } from '@/game/core/types'
import { SkyDome } from './SkyDome'
import { EnvironmentController } from './EnvironmentController'
import { CityStatic } from './CityStatic'
import { MainCharacters } from './MainCharacters'
import { NPCRenderer } from './NPCRenderer'
import { TrafficRenderer } from './TrafficRenderer'
import { WeatherFX } from './WeatherFX'
import { FestivalDecor } from './FestivalDecor'
import { RouteLine } from './RouteLine'
import { LocationLabels } from './LocationLabels'
import { SceneFX } from './SceneFX'
import { CameraRig } from './CameraRig'
import { PerfProbe } from './PerfProbe'

const ORDER: QualityLevel[] = ['low', 'medium', 'high']

/** The 3D city. Mounted only on the City screen; the simulation keeps running in SessionProvider. */
export function CityCanvas() {
  const quality = useApp((s) => s.quality)
  const autoQuality = useApp((s) => s.autoQuality)
  const lang = useApp((s) => s.dialogueLang)
  const reducedMotion = useApp((s) => s.reducedMotion)
  const profile = QUALITY[quality]

  const step = (dir: -1 | 1) => {
    const s = useApp.getState()
    if (!s.autoQuality) return
    const i = ORDER.indexOf(s.quality) + dir
    if (i >= 0 && i < ORDER.length) s.set({ quality: ORDER[i] })
  }

  return (
    <Canvas
      key={quality}
      shadows={profile.shadows ? { type: THREE.PCFSoftShadowMap } : false}
      dpr={profile.dpr}
      gl={{ antialias: profile.antialias, powerPreference: 'high-performance', preserveDrawingBuffer: false }}
      camera={{ fov: 50, near: 0.4, far: 1400, position: [30, 30, 30] }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping
        gl.toneMappingExposure = 1.05
      }}
      aria-label="Toonopolis 3D city view"
      data-testid="city-canvas"
    >
      {autoQuality && <PerformanceMonitor flipflops={2} bounds={() => [32, 58]} onDecline={() => step(-1)} onIncline={() => step(1)} />}
      <SkyDome />
      <EnvironmentController profile={profile} />
      <CityStatic quality={quality} onReady={() => useApp.setState({ cityReady: true })} />
      <MainCharacters nameTags={profile.nameTags} />
      <NPCRenderer shadows={quality === 'high'} />
      <TrafficRenderer shadows={profile.shadows} />
      <WeatherFX rainDrops={profile.rainDrops} clouds={profile.clouds} />
      <FestivalDecor density={profile.decorDensity} />
      <RouteLine />
      <LocationLabels lang={lang} />
      <SceneFX />
      <CameraRig reducedMotion={reducedMotion} />
      <PerfProbe />
    </Canvas>
  )
}
