import { useEffect, useState } from 'react'
import type * as THREE from 'three'
import { buildCity } from '@/game/environment/CityBuilder'
import { ensureFonts } from '@/game/environment/signAtlas'
import type { QualityLevel } from '@/game/core/types'
import { sceneRefs } from './sceneShared'

/**
 * Builds the static city (roads, buildings, landmarks, signs, trees) once Tamil fonts are ready so
 * signboards rasterise with the correct glyphs. Rebuilt only if the quality profile changes.
 */
export function CityStatic({ quality, onReady }: { quality: QualityLevel; onReady?: () => void }) {
  const [group, setGroup] = useState<THREE.Group | null>(null)
  useEffect(() => {
    let cancelled = false
    let assets: ReturnType<typeof buildCity> | null = null
    ensureFonts().then(() => {
      if (cancelled) return
      assets = buildCity(quality)
      sceneRefs.city = assets
      setGroup(assets.group)
      onReady?.()
    })
    return () => {
      cancelled = true
      if (assets) {
        if (sceneRefs.city === assets) sceneRefs.city = null
        assets.dispose()
      }
      setGroup(null)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quality])
  return group ? <primitive object={group} /> : null
}
