import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/**
 * Accumulates primitive geometries with per-vertex colours and transforms, then merges them into a
 * single BufferGeometry. Lets an entire building, vehicle or character limb render as one draw call
 * with one shared vertex-coloured material.
 */
export class GeoBuilder {
  private parts: THREE.BufferGeometry[] = []
  private tmpColor = new THREE.Color()
  private m = new THREE.Matrix4()
  private q = new THREE.Quaternion()
  private e = new THREE.Euler()
  private s = new THREE.Vector3()
  private p = new THREE.Vector3()

  add(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, pos: [number, number, number] = [0, 0, 0], rot: [number, number, number] = [0, 0, 0], scale: [number, number, number] | number = 1) {
    let g = geo.index ? geo.toNonIndexed() : geo.clone()
    if (g === geo) g = geo.clone()
    g.deleteAttribute('uv')
    if (g.getAttribute('uv1')) g.deleteAttribute('uv1')
    if (!g.getAttribute('normal')) g.computeVertexNormals()
    this.e.set(rot[0], rot[1], rot[2])
    this.q.setFromEuler(this.e)
    if (typeof scale === 'number') this.s.set(scale, scale, scale)
    else this.s.set(scale[0], scale[1], scale[2])
    this.p.set(pos[0], pos[1], pos[2])
    this.m.compose(this.p, this.q, this.s)
    g.applyMatrix4(this.m)
    const n = g.getAttribute('position').count
    const col = new Float32Array(n * 3)
    this.tmpColor.set(color).convertSRGBToLinear()
    for (let i = 0; i < n; i++) {
      col[i * 3] = this.tmpColor.r
      col[i * 3 + 1] = this.tmpColor.g
      col[i * 3 + 2] = this.tmpColor.b
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    this.parts.push(g)
    return this
  }

  /** Add with an arbitrary matrix (for nested transforms). */
  addMatrix(geo: THREE.BufferGeometry, color: THREE.ColorRepresentation, matrix: THREE.Matrix4) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone()
    g.deleteAttribute('uv')
    g.applyMatrix4(matrix)
    const n = g.getAttribute('position').count
    const col = new Float32Array(n * 3)
    this.tmpColor.set(color).convertSRGBToLinear()
    for (let i = 0; i < n; i++) {
      col[i * 3] = this.tmpColor.r
      col[i * 3 + 1] = this.tmpColor.g
      col[i * 3 + 2] = this.tmpColor.b
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    this.parts.push(g)
    return this
  }

  get empty() {
    return this.parts.length === 0
  }

  build(): THREE.BufferGeometry {
    if (!this.parts.length) return new THREE.BufferGeometry()
    const merged = mergeGeometries(this.parts, false)!
    for (const p of this.parts) p.dispose()
    this.parts = []
    merged.computeBoundingSphere()
    merged.computeBoundingBox()
    return merged
  }
}

/** Shared geometry primitives (unit sized; scale at add-time). */
export const G = {
  box: new THREE.BoxGeometry(1, 1, 1),
  sphere: new THREE.SphereGeometry(1, 14, 10),
  sphereHi: new THREE.SphereGeometry(1, 20, 14),
  sphereLo: new THREE.SphereGeometry(1, 8, 6),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 14),
  cylLo: new THREE.CylinderGeometry(1, 1, 1, 8),
  cone: new THREE.ConeGeometry(1, 1, 14),
  cone4: new THREE.ConeGeometry(1, 1, 4),
  torus: new THREE.TorusGeometry(1, 0.12, 6, 18),
  plane: new THREE.PlaneGeometry(1, 1),
}

/** One vertex-coloured standard material shared by almost all city/character geometry. */
let shared: THREE.MeshStandardMaterial | null = null
export function sharedMaterial() {
  if (!shared) shared = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78, metalness: 0.02 })
  return shared
}

/** Lighten / darken a hex colour. */
export function shade(hex: string, amt: number) {
  const c = new THREE.Color(hex)
  const hsl = { h: 0, s: 0, l: 0 }
  c.getHSL(hsl)
  c.setHSL(hsl.h, hsl.s, Math.max(0, Math.min(1, hsl.l + amt)))
  return `#${c.getHexString()}`
}
