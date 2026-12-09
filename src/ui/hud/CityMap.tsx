import { memo } from 'react'
import { ROADS, ROAD_HALF, BLOCK_COUNT, blockCenter, DISTRICT_GRID, DISTRICT_INFO, LOCATIONS, entranceOf, BUS_STOPS } from '@/game/world/cityLayout'
import { CHARACTER_BY_ID } from '@/game/characters/characterDefinitions'
import type { HudSnapshot } from '@/game/session/hudSnapshot'
import type { Lang } from '@/game/core/types'
import { tx } from '@/ui/i18n'

const nodeXY = (id: string) => {
  const [, x, z] = id.split('_')
  return { x: Number(x), z: Number(z) }
}

/** Static base layer: districts, roads, railway (memoised; never changes). */
const BaseLayer = memo(function BaseLayer() {
  const blocks = []
  for (let j = 0; j < BLOCK_COUNT; j++)
    for (let i = 0; i < BLOCK_COUNT; i++) {
      const c = blockCenter(i, j)
      const d = DISTRICT_GRID[j][i]
      blocks.push(<rect key={`${i}${j}`} x={c.x - 15.5} y={c.z - 15.5} width={31} height={31} rx={3} fill={DISTRICT_INFO[d].color} stroke="#1d0f26" strokeWidth={0.6} />)
    }
  return (
    <g>
      <rect x={-140} y={-140} width={280} height={280} fill="#9ccc65" rx={8} />
      <rect x={-200} y={-133} width={400} height={6} fill="#6d6d6d" />
      <line x1={-200} x2={200} y1={-130} y2={-130} stroke="#3e2723" strokeDasharray="1 1.5" strokeWidth={4} />
      {ROADS.map((r) => (
        <g key={r}>
          <rect x={r - ROAD_HALF} y={-124.5} width={ROAD_HALF * 2} height={249} fill="#4a4f57" />
          <rect x={-124.5} y={r - ROAD_HALF} width={249} height={ROAD_HALF * 2} fill="#4a4f57" />
        </g>
      ))}
      {blocks}
    </g>
  )
})

export interface CityMapProps {
  hud: HudSnapshot
  lang: Lang
  viewBox: string
  target?: string | null
  preview?: { x: number; z: number }[] | null
  onPick?: (locationId: string) => void
  labels?: boolean
  small?: boolean
}

/** SVG city map shared by the full map overlay and the minimap. World x→svg x, world z→svg y. */
export function CityMap({ hud, lang, viewBox, target, preview, onPick, labels = true, small = false }: CityMapProps) {
  const me = hud.player ? hud.characters.find((c) => c.id === hud.player!.id) : null
  const route = hud.player?.route
  const s = small ? 1.6 : 1
  return (
    <svg viewBox={viewBox} className="h-full w-full select-none" role="img" aria-label="City map">
      <BaseLayer />
      {hud.closures.map(([a, b], i) => {
        const A = nodeXY(a)
        const B = nodeXY(b)
        const m = { x: (A.x + B.x) / 2, z: (A.z + B.z) / 2 }
        return (
          <g key={i} aria-label="Road closed" pointerEvents="none">
            <line x1={A.x} y1={A.z} x2={B.x} y2={B.z} stroke="#d7263d" strokeWidth={3} strokeDasharray="2 2" />
            <text x={m.x} y={m.z + 2} fontSize={6 * s} textAnchor="middle">
              🚧
            </text>
          </g>
        )
      })}
      {!small &&
        BUS_STOPS.map((b) => {
          const p = nodeXY(b.node)
          return (
            <g key={b.id}>
              <rect x={p.x - 2.6} y={p.z - 2.6} width={5.2} height={5.2} rx={1.2} fill="#0f7c80" stroke="#fff" strokeWidth={0.6} />
              <text x={p.x} y={p.z + 1.6} fontSize={4} textAnchor="middle" fill="#fff" fontWeight={700}>
                B
              </text>
            </g>
          )
        })}
      {route && route.length > 1 && <polyline points={route.map((p) => `${p.x},${p.z}`).join(' ')} fill="none" stroke="#ffd23f" strokeWidth={1.8 * s} strokeLinecap="round" strokeLinejoin="round" strokeDasharray="3 2" pointerEvents="none" />}
      {preview && preview.length > 1 && <polyline points={preview.map((p) => `${p.x},${p.z}`).join(' ')} fill="none" stroke="#ff3d7f" strokeWidth={2.2 * s} strokeLinecap="round" strokeLinejoin="round" opacity={0.9} pointerEvents="none" data-testid="route-preview" />}
      {LOCATIONS.map((l) => {
        const e = entranceOf(l)
        const sel = target === l.id
        const here = hud.player?.locationId === l.id
        return (
          <g
            key={l.id}
            transform={`translate(${e.door.x} ${e.door.z})`}
            onClick={onPick ? () => onPick(l.id) : undefined}
            style={{ cursor: onPick ? 'pointer' : undefined }}
            role={onPick ? 'button' : undefined}
            aria-label={onPick ? `Select ${l.name.en}` : undefined}
            data-testid={onPick ? `map-loc-${l.id}` : undefined}
          >
            <circle r={(sel ? 6 : 4.4) * s} fill={sel ? '#ff3d7f' : here ? '#ffb300' : '#fff8e7'} stroke="#1d0f26" strokeWidth={0.8} />
            <text y={1.8 * s} fontSize={5 * s} textAnchor="middle">
              {l.icon}
            </text>
            {labels && (
              <text y={-6.5} fontSize={sel ? 5 : 3.6} textAnchor="middle" fill="#1d0f26" stroke="#fff8e7" strokeWidth={1.2} paintOrder="stroke" fontWeight={700} fontFamily="var(--font-display)">
                {tx(l.name, lang)}
              </text>
            )}
          </g>
        )
      })}
      {hud.characters
        .filter((c) => !c.indoor && c.id !== me?.id)
        .map((c) => (
          <circle key={c.id} cx={c.x} cy={c.z} r={2.4 * s} fill={CHARACTER_BY_ID[c.id].color} stroke="#1d0f26" strokeWidth={0.6} pointerEvents="none">
            <title>{CHARACTER_BY_ID[c.id].name.en}</title>
          </circle>
        ))}
      {me && (
        <g transform={`translate(${me.x} ${me.z}) rotate(${(-me.yaw * 180) / Math.PI + 180})`} data-testid="map-player" pointerEvents="none">
          <circle r={4.6 * s} fill={CHARACTER_BY_ID[me.id].color} stroke="#fff" strokeWidth={1.2} />
          <path d={`M0 ${-7 * s} L${3 * s} ${-3 * s} L${-3 * s} ${-3 * s} Z`} fill="#fff" />
        </g>
      )}
    </svg>
  )
}
