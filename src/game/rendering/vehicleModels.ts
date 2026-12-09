import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { GeoBuilder, G } from './geoUtils'
import type { VehicleType } from '@/game/navigation/TrafficEngine'

const rb = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 2, r)
const wheel = (g: GeoBuilder, x: number, y: number, z: number, r: number, w: number) => {
  g.add(G.cyl, '#1b1b1b', [x, y, z], [0, 0, Math.PI / 2], [r, w, r])
  g.add(G.cylLo, '#9e9e9e', [x + (x > 0 ? w / 2 : -w / 2), y, z], [0, 0, Math.PI / 2], [r * 0.5, 0.02, r * 0.5])
}
const rider = (g: GeoBuilder, y: number, z: number, helmet: string, shirt: string) => {
  g.add(rb(0.42, 0.55, 0.28, 0.1), shirt, [0, y + 0.3, z])
  g.add(G.sphere, '#a86b48', [0, y + 0.72, z + 0.02], [0, 0, 0], 0.15)
  g.add(G.sphere, helmet, [0, y + 0.78, z - 0.01], [0, 0, 0], [0.17, 0.15, 0.18])
  g.add(G.box, '#263238', [0.18, y + 0.15, z + 0.25], [-1.2, 0, 0], [0.11, 0.42, 0.12])
  g.add(G.box, '#263238', [-0.18, y + 0.15, z + 0.25], [-1.2, 0, 0], [0.11, 0.42, 0.12])
  g.add(G.box, shirt, [0.2, y + 0.38, z + 0.28], [-1.1, 0, 0], [0.08, 0.36, 0.08])
  g.add(G.box, shirt, [-0.2, y + 0.38, z + 0.28], [-1.1, 0, 0], [0.08, 0.36, 0.08])
}

/** Returns [tintable body geometry, fixed-colour detail geometry]. Vehicles face +z. */
export function vehicleGeometries(type: VehicleType): [THREE.BufferGeometry, THREE.BufferGeometry] {
  const body = new GeoBuilder()
  const det = new GeoBuilder()
  switch (type) {
    case 'car':
      body.add(rb(1.8, 0.7, 4.0, 0.28), '#ffffff', [0, 0.65, 0])
      body.add(rb(1.6, 0.6, 2.1, 0.25), '#ffffff', [0, 1.2, -0.2])
      det.add(G.box, '#2f4357', [0, 1.22, 0.86], [0.45, 0, 0], [1.45, 0.48, 0.05])
      det.add(G.box, '#2f4357', [0, 1.22, -1.28], [-0.45, 0, 0], [1.45, 0.45, 0.05])
      det.add(G.box, '#2f4357', [0.81, 1.22, -0.2], [0, 0, 0], [0.02, 0.4, 1.8]).add(G.box, '#2f4357', [-0.81, 1.22, -0.2], [0, 0, 0], [0.02, 0.4, 1.8])
      det.add(G.box, '#fff8e1', [0.6, 0.72, 2.0], [0, 0, 0], [0.32, 0.14, 0.04]).add(G.box, '#fff8e1', [-0.6, 0.72, 2.0], [0, 0, 0], [0.32, 0.14, 0.04])
      det.add(G.box, '#c62828', [0.65, 0.75, -2.0], [0, 0, 0], [0.3, 0.12, 0.04]).add(G.box, '#c62828', [-0.65, 0.75, -2.0], [0, 0, 0], [0.3, 0.12, 0.04])
      for (const [x, z] of [[0.85, 1.25], [-0.85, 1.25], [0.85, -1.25], [-0.85, -1.25]]) wheel(det, x, 0.35, z, 0.34, 0.22)
      break
    case 'bus':
      body.add(rb(2.5, 2.7, 9.4, 0.35), '#ffffff', [0, 1.75, 0])
      det.add(G.box, '#2f4357', [1.26, 2.2, -0.3], [0, 0, 0], [0.02, 0.9, 8]).add(G.box, '#2f4357', [-1.26, 2.2, -0.3], [0, 0, 0], [0.02, 0.9, 8])
      det.add(G.box, '#2f4357', [0, 2.15, 4.71], [0, 0, 0], [2.2, 1.1, 0.02])
      det.add(G.box, '#fdfdfd', [0, 3.15, 0], [0, 0, 0], [2.52, 0.18, 9.42])
      det.add(G.box, '#212121', [0, 2.95, 4.72], [0, 0, 0], [1.6, 0.3, 0.02])
      det.add(G.box, '#ffeb3b', [0, 2.95, 4.73], [0, 0, 0], [1.4, 0.18, 0.02])
      for (const [x, z] of [[1.15, 3], [-1.15, 3], [1.15, -3], [-1.15, -3]]) wheel(det, x, 0.5, z, 0.5, 0.3)
      break
    case 'auto':
      body.add(rb(1.35, 1.05, 2.5, 0.3), '#ffffff', [0, 0.95, 0])
      det.add(rb(1.42, 0.35, 1.9, 0.15), '#1b5e20', [0, 1.62, -0.15])
      det.add(G.box, '#2f4357', [0, 1.25, 1.05], [0.3, 0, 0], [1.1, 0.5, 0.04])
      det.add(G.box, '#212121', [0, 0.5, -1.27], [0, 0, 0], [1.3, 0.35, 0.05])
      wheel(det, 0, 0.28, 1.05, 0.28, 0.16)
      wheel(det, 0.58, 0.28, -0.8, 0.28, 0.16)
      wheel(det, -0.58, 0.28, -0.8, 0.28, 0.16)
      rider(det, 0.55, 0.45, '#1a1a1a', '#c8a165')
      break
    case 'motorcycle':
      body.add(rb(0.35, 0.35, 1.2, 0.12), '#ffffff', [0, 0.7, 0.05])
      body.add(rb(0.4, 0.25, 0.4, 0.1), '#ffffff', [0, 0.85, 0.45])
      det.add(G.box, '#424242', [0, 0.5, 0], [0, 0, 0], [0.25, 0.25, 0.8])
      det.add(G.box, '#212121', [0, 0.9, -0.15], [0, 0, 0], [0.3, 0.1, 0.6])
      det.add(G.cylLo, '#9e9e9e', [0, 1.0, 0.7], [0, 0, Math.PI / 2], [0.025, 0.7, 0.025])
      wheel(det, 0, 0.32, 0.7, 0.32, 0.1)
      wheel(det, 0, 0.32, -0.62, 0.32, 0.1)
      rider(det, 0.75, -0.15, '#d32f2f', '#457b9d')
      break
    case 'scooter':
      body.add(rb(0.45, 0.55, 1.3, 0.18), '#ffffff', [0, 0.55, -0.1])
      body.add(rb(0.45, 0.8, 0.25, 0.1), '#ffffff', [0, 0.75, 0.55])
      det.add(G.box, '#212121', [0, 0.88, -0.25], [0, 0, 0], [0.36, 0.08, 0.6])
      det.add(G.cylLo, '#9e9e9e', [0, 1.15, 0.6], [0, 0, Math.PI / 2], [0.025, 0.6, 0.025])
      wheel(det, 0, 0.22, 0.62, 0.22, 0.1)
      wheel(det, 0, 0.22, -0.55, 0.22, 0.1)
      rider(det, 0.7, -0.2, '#ffffff', '#f4a261')
      break
    case 'bicycle':
      det.add(G.cylLo, '#ffffff', [0, 0.6, 0], [Math.PI / 2, 0, 0], [0.03, 1.0, 0.03])
      body.add(G.cylLo, '#ffffff', [0, 0.75, -0.1], [0.4, 0, 0], [0.04, 0.6, 0.04])
      wheel(det, 0, 0.35, 0.5, 0.35, 0.05)
      wheel(det, 0, 0.35, -0.5, 0.35, 0.05)
      rider(det, 0.7, -0.15, '#a86b48', '#e9c46a')
      break
    case 'van':
      body.add(rb(1.9, 1.9, 4.8, 0.3), '#ffffff', [0, 1.35, 0])
      det.add(G.box, '#2f4357', [0, 1.75, 2.35], [0.25, 0, 0], [1.6, 0.7, 0.05])
      det.add(G.box, '#2f4357', [0.96, 1.75, 1.6], [0, 0, 0], [0.02, 0.6, 1.0]).add(G.box, '#2f4357', [-0.96, 1.75, 1.6], [0, 0, 0], [0.02, 0.6, 1.0])
      det.add(G.box, '#fff8e1', [0.65, 0.85, 2.41], [0, 0, 0], [0.3, 0.14, 0.03]).add(G.box, '#fff8e1', [-0.65, 0.85, 2.41], [0, 0, 0], [0.3, 0.14, 0.03])
      for (const [x, z] of [[0.9, 1.5], [-0.9, 1.5], [0.9, -1.5], [-0.9, -1.5]]) wheel(det, x, 0.38, z, 0.38, 0.22)
      break
  }
  return [body.build(), det.build()]
}

/** Personal vehicle shown under a main character while riding (auto / scooter). */
export function personalVehicle(type: 'auto' | 'scooter', color: string): THREE.BufferGeometry {
  const g = new GeoBuilder()
  if (type === 'auto') {
    g.add(rb(1.35, 1.05, 2.5, 0.3), color, [0, 0.95, 0])
    g.add(rb(1.42, 0.35, 1.9, 0.15), '#1b5e20', [0, 1.95, -0.15])
    for (const [x, y] of [[0.68, 1.4], [-0.68, 1.4]]) g.add(G.cylLo, '#212121', [x, y, 0.75], [0, 0, 0], [0.03, 1.1, 0.03])
    g.add(G.box, '#2f4357', [0, 1.55, 1.05], [0.3, 0, 0], [1.1, 0.55, 0.04])
    wheel(g, 0, 0.28, 1.05, 0.28, 0.16)
    wheel(g, 0.58, 0.28, -0.8, 0.28, 0.16)
    wheel(g, -0.58, 0.28, -0.8, 0.28, 0.16)
  } else {
    g.add(rb(0.45, 0.45, 1.3, 0.18), color, [0, 0.45, -0.1])
    g.add(rb(0.45, 0.8, 0.25, 0.1), color, [0, 0.7, 0.55])
    g.add(G.cylLo, '#9e9e9e', [0, 1.1, 0.6], [0, 0, Math.PI / 2], [0.025, 0.6, 0.025])
    wheel(g, 0, 0.22, 0.62, 0.22, 0.1)
    wheel(g, 0, 0.22, -0.55, 0.22, 0.1)
  }
  return g.build()
}
