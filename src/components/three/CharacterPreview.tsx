import { useEffect, useMemo } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { CharacterRig } from '@/game/rendering/CharacterRig'
import { CHARACTER_BY_ID } from '@/game/characters/characterDefinitions'
import type { AnimState, CharacterId } from '@/game/core/types'

const CYCLE: AnimState[] = ['wave', 'idle', 'laugh', 'idle', 'think', 'idle']

function Turntable({ id, reducedMotion }: { id: CharacterId; reducedMotion: boolean }) {
  const rig = useMemo(() => new CharacterRig(CHARACTER_BY_ID[id].appearance, { shadow: true }), [id])
  useEffect(() => () => rig.dispose(), [rig])
  useFrame(({ clock, camera }, dt) => {
    const t = clock.elapsedTime
    rig.root.rotation.y = reducedMotion ? 0.35 : Math.sin(t * 0.5) * 0.7
    rig.state = CYCLE[Math.floor(t / 2.5) % CYCLE.length]
    rig.expression = rig.state === 'laugh' ? 'laugh' : rig.state === 'wave' ? 'happy' : rig.state === 'think' ? 'thinking' : 'neutral'
    rig.update(dt, 0, 0)
    const h = CHARACTER_BY_ID[id].appearance.height
    camera.position.set(0, 1.15 * h, 4.4)
    camera.lookAt(0, 0.98 * h, 0)
  })
  return <primitive object={rig.root} />
}

/** 3D turntable for one character (used on the selection and profile screens). */
export function CharacterPreview({ id, reducedMotion, className }: { id: CharacterId; reducedMotion: boolean; className?: string }) {
  const color = CHARACTER_BY_ID[id].color
  return (
    <div className={className} data-testid="character-preview">
      <Canvas dpr={[1, 2]} camera={{ fov: 32 }} gl={{ antialias: true, alpha: true }} onCreated={({ gl }) => (gl.toneMapping = THREE.ACESFilmicToneMapping)}>
        <hemisphereLight args={['#ffffff', '#8a6a50', 1.4]} />
        <directionalLight position={[2, 4, 3]} intensity={2.2} />
        <mesh rotation-x={-Math.PI / 2} position-y={0.001}>
          <circleGeometry args={[0.9, 40]} />
          <meshBasicMaterial color={color} transparent opacity={0.35} />
        </mesh>
        <Turntable id={id} reducedMotion={reducedMotion} />
      </Canvas>
    </div>
  )
}
