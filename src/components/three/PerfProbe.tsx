import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import { perfStats } from './perfStats'

/** Samples renderer statistics a few times per second for the performance overlay. */
export function PerfProbe() {
  const gl = useThree((s) => s.gl)
  const acc = useRef({ t: 0, frames: 0 })
  useFrame((_, dt) => {
    const a = acc.current
    a.t += dt
    a.frames++
    if (a.t >= 0.5) {
      perfStats.fps = Math.round(a.frames / a.t)
      perfStats.frameMs = +((a.t / a.frames) * 1000).toFixed(1)
      perfStats.calls = gl.info.render.calls
      perfStats.triangles = gl.info.render.triangles
      perfStats.geometries = gl.info.memory.geometries
      perfStats.textures = gl.info.memory.textures
      a.t = 0
      a.frames = 0
    }
  })
  return null
}
