import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { GeoBuilder, G } from '@/game/rendering/geoUtils'
import { Rng } from '@/utils/rng'
import { useWorldGetter } from './useWorld'

const BOX = 70
const H = 40

/** GPU rain: drops animate entirely in the vertex shader inside a box that follows the camera. */
function makeRain(count: number) {
  const pos = new Float32Array(count * 2 * 3)
  const seed = new Float32Array(count * 2)
  const end = new Float32Array(count * 2)
  const r = new Rng(77)
  for (let i = 0; i < count; i++) {
    const x = r.range(0, BOX)
    const y = r.range(0, H)
    const z = r.range(0, BOX)
    const s = r.next()
    for (let k = 0; k < 2; k++) {
      pos.set([x, y, z], (i * 2 + k) * 3)
      seed[i * 2 + k] = s
      end[i * 2 + k] = k
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
  g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
  g.setAttribute('aEnd', new THREE.BufferAttribute(end, 1))
  const uniforms = { uTime: { value: 0 }, uCenter: { value: new THREE.Vector3() }, uIntensity: { value: 0 }, uWind: { value: new THREE.Vector2() }, uColor: { value: new THREE.Color('#c8d6e5') } }
  const mat = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    vertexShader: /* glsl */ `
      uniform float uTime; uniform vec3 uCenter; uniform float uIntensity; uniform vec2 uWind;
      attribute float aSeed; attribute float aEnd;
      varying float vAlpha;
      void main() {
        float speed = 22.0 + aSeed * 8.0;
        vec3 p = position;
        p.y = mod(p.y - uTime * speed, ${H.toFixed(1)});
        p.xz += uWind * (${H.toFixed(1)} - p.y) * 0.12;
        p.xz = mod(p.xz - uCenter.xz + ${(BOX / 2).toFixed(1)}, ${BOX.toFixed(1)}) + uCenter.xz - ${(BOX / 2).toFixed(1)};
        p.y += max(uCenter.y - 20.0, 0.0);
        vec3 dir = normalize(vec3(uWind.x * 0.12, -1.0, uWind.y * 0.12));
        p -= dir * aEnd * 0.9;
        vAlpha = step(aSeed, uIntensity) * (0.35 + 0.3 * aEnd);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor; varying float vAlpha;
      void main() { if (vAlpha < 0.01) discard; gl_FragColor = vec4(uColor, vAlpha); }`,
  })
  const lines = new THREE.LineSegments(g, mat)
  lines.frustumCulled = false
  lines.renderOrder = 5
  return { lines, uniforms }
}

function makeClouds(count: number) {
  const r = new Rng(31)
  const g = new GeoBuilder()
  for (let k = 0; k < 5; k++) g.add(G.sphereLo, '#ffffff', [r.range(-6, 6), r.range(-1, 1.5), r.range(-3, 3)], [0, 0, 0], [r.range(5, 8), r.range(3, 4.5), r.range(4, 6)])
  const geo = g.build()
  const mat = new THREE.MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.9, vertexColors: true, fog: false })
  const im = new THREE.InstancedMesh(geo, mat, count)
  const base = Array.from({ length: count }, () => ({ x: r.range(-300, 300), z: r.range(-300, 300), y: r.range(85, 120), s: r.range(1, 2.2), rot: r.range(0, 6) }))
  im.frustumCulled = false
  return { im, base, mat }
}

function makeBirds() {
  const g = new GeoBuilder()
  g.add(G.box, '#222', [0.35, 0, 0], [0, 0, 0.35], [0.7, 0.04, 0.18]).add(G.box, '#222', [-0.35, 0, 0], [0, 0, -0.35], [0.7, 0.04, 0.18])
  const im = new THREE.InstancedMesh(g.build(), new THREE.MeshBasicMaterial({ color: '#2b2b2b' }), 18)
  im.frustumCulled = false
  return im
}

/** Rain, drifting clouds and flocks of birds, all following the shared weather state. */
export function WeatherFX({ rainDrops, clouds }: { rainDrops: number; clouds: number }) {
  const getWorld = useWorldGetter()
  const rain = useMemo(() => makeRain(rainDrops), [rainDrops])
  const cl = useMemo(() => makeClouds(clouds), [clouds])
  const birds = useMemo(makeBirds, [])
  const tmp = useMemo(() => ({ o: new THREE.Object3D(), c: new THREE.Color() }), [])

  useEffect(
    () => () => {
      rain.lines.geometry.dispose()
      ;(rain.lines.material as THREE.Material).dispose()
      cl.im.geometry.dispose()
      cl.mat.dispose()
      birds.geometry.dispose()
      ;(birds.material as THREE.Material).dispose()
    },
    [rain, cl, birds],
  )

  useFrame((state) => {
    const w = getWorld()
    if (!w) return
    const ws = w.weather.state
    const t = state.clock.elapsedTime
    const cam = state.camera.position
    // Rain
    rain.uniforms.uTime.value = t
    rain.uniforms.uCenter.value.copy(cam)
    rain.uniforms.uIntensity.value = ws.rain
    rain.uniforms.uWind.value.set(Math.cos(ws.windDir) * ws.wind * 4, Math.sin(ws.windDir) * ws.wind * 4)
    rain.lines.visible = ws.rain > 0.02
    // Clouds: more, darker and lower as cover increases
    const { o, c } = tmp
    const hour = w.clock.hourFloat
    const night = hour < 5.5 || hour > 19 ? 0.75 : hour < 7 || hour > 17.5 ? 0.35 : 0
    c.set('#ffffff').lerp(new THREE.Color('#5d6670'), ws.rain * 0.8).multiplyScalar(1 - night * 0.7)
    cl.mat.color.copy(c)
    const shown = Math.round(cl.base.length * Math.min(1, 0.2 + ws.cloud))
    cl.base.forEach((b, i) => {
      const drift = (t * (1.5 + ws.wind * 6)) % 600
      let x = b.x + drift * Math.cos(ws.windDir)
      let z = b.z + drift * Math.sin(ws.windDir)
      x = ((x + 300) % 600 + 600) % 600 - 300
      z = ((z + 300) % 600 + 600) % 600 - 300
      o.position.set(x, b.y - ws.cloud * 25, z)
      o.rotation.set(0, b.rot, 0)
      o.scale.setScalar(i < shown ? b.s * (1 + ws.cloud * 0.6) : 0)
      o.updateMatrix()
      cl.im.setMatrixAt(i, o.matrix)
    })
    cl.im.instanceMatrix.needsUpdate = true
    cl.mat.opacity = 0.55 + ws.cloud * 0.4
    // Birds: morning and evening flocks circling the temple and park
    const active = ws.rain < 0.2 && ((hour > 5.5 && hour < 9.5) || (hour > 16.5 && hour < 18.8))
    birds.visible = active
    if (active) {
      for (let i = 0; i < 18; i++) {
        const flock = i < 9 ? { x: -20, z: -20 } : { x: 100, z: -20 }
        const a = t * 0.25 + i * 0.35 + (i < 9 ? 0 : 3)
        const rr = 18 + (i % 4) * 3
        o.position.set(flock.x + Math.cos(a) * rr, 28 + Math.sin(t + i) * 2, flock.z + Math.sin(a) * rr)
        o.rotation.set(0, -a, Math.sin(t * 9 + i) * 0.5)
        o.scale.setScalar(1)
        o.updateMatrix()
        birds.setMatrixAt(i, o.matrix)
      }
      birds.instanceMatrix.needsUpdate = true
    }
  })

  return (
    <group>
      <primitive object={rain.lines} />
      <primitive object={cl.im} />
      <primitive object={birds} />
    </group>
  )
}
