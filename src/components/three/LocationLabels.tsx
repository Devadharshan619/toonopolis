import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { LOCATIONS, entranceOf } from '@/game/world/cityLayout'
import type { Lang } from '@/game/core/types'
import { useWorldGetter } from './useWorld'
import { makeLabelSprite } from './labelSprite'

/** Floating place-name labels; in map view all are shown at a readable size. */
export function LocationLabels({ lang }: { lang: Lang }) {
  const getWorld = useWorldGetter()
  const labels = useMemo(
    () =>
      LOCATIONS.map((l) => {
        const e = entranceOf(l)
        const lines = lang === 'en' ? [`${l.icon} ${l.name.en}`] : [`${l.icon} ${l.name.ta}`, l.name.en]
        const s = makeLabelSprite(lines, { scale: 1.2, bg: 'rgba(255,248,231,0.92)', color: '#3b1f4a' })
        s.position.set(e.door.x, 9, e.door.z - (e.facing === 0 ? 4 : -4))
        s.userData.base = s.scale.clone()
        return s
      }),
    [lang],
  )
  useEffect(() => () => labels.forEach((s) => (s.userData.dispose as () => void)()), [labels])

  useFrame(({ camera }) => {
    const w = getWorld()
    if (!w) return
    const map = w.cameraMode === 'map'
    const scene = w.screenplay.active
    for (const s of labels) {
      const d = camera.position.distanceTo(s.position)
      s.visible = !scene && (map || (d > 18 && d < 110))
      const k = map ? Math.max(1, d / 45) : 1
      s.scale.copy(s.userData.base).multiplyScalar(k)
    }
  })
  return (
    <group>
      {labels.map((s, i) => (
        <primitive key={i} object={s} />
      ))}
    </group>
  )
}
