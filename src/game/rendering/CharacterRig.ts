import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { Appearance } from '@/game/characters/characterDefinitions'
import type { AnimState, Expression } from '@/game/core/types'
import { GeoBuilder, G, sharedMaterial, shade } from './geoUtils'

/**
 * Procedural, original cartoon character rig.
 *
 * No GLB assets are shipped with this project, so each character is assembled from rounded
 * primitives into a joint hierarchy (hips → thighs → shins, spine → shoulders → elbows, neck →
 * head) and animated with blended procedural poses for all 18 animation states. Each joint's
 * meshes are merged into a single vertex-coloured draw call that shares one material.
 */

const capsule = (r: number, len: number) => new THREE.CapsuleGeometry(r, len, 4, 10)
const rbox = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 3, r)

const geoCache = new Map<string, THREE.BufferGeometry>()
function cached(key: string, make: () => THREE.BufferGeometry) {
  let g = geoCache.get(key)
  if (!g) geoCache.set(key, (g = make()))
  return g
}

interface Joints {
  hips: THREE.Group
  spine: THREE.Group
  neck: THREE.Group
  head: THREE.Group
  shoulderL: THREE.Group
  shoulderR: THREE.Group
  elbowL: THREE.Group
  elbowR: THREE.Group
  thighL: THREE.Group
  thighR: THREE.Group
  kneeL: THREE.Group
  kneeR: THREE.Group
  skirt: THREE.Group | null
}

interface Pose {
  hipsY: number
  spineX: number
  spineZ: number
  spineY: number
  headX: number
  headY: number
  headZ: number
  shLX: number
  shLZ: number
  shRX: number
  shRZ: number
  elL: number
  elR: number
  thL: number
  thR: number
  knL: number
  knR: number
  thLZ: number
  thRZ: number
}

const ZERO: Pose = { hipsY: 0, spineX: 0, spineZ: 0, spineY: 0, headX: 0, headY: 0, headZ: 0, shLX: 0, shLZ: 0.08, shRX: 0, shRZ: 0.08, elL: -0.15, elR: -0.15, thL: 0, thR: 0, knL: 0, knR: 0, thLZ: 0, thRZ: 0 }

export interface PropFlags {
  umbrella?: boolean
  cup?: boolean
  phone?: boolean
  newspaper?: boolean
  bat?: boolean
  shawl?: boolean
  sunglasses?: boolean
  stool?: boolean
}

export class CharacterRig {
  readonly root = new THREE.Group()
  private j: Joints
  private pose: Pose = { ...ZERO }
  private target: Pose = { ...ZERO }
  private face: { browL: THREE.Mesh; browR: THREE.Mesh; mouthOpen: THREE.Mesh; smile: THREE.Mesh; lidL: THREE.Mesh; lidR: THREE.Mesh; pupilL: THREE.Mesh; pupilR: THREE.Mesh }
  private props: Record<string, THREE.Object3D> = {}
  private blinkT = Math.random() * 4
  private time = Math.random() * 10
  private ap: Appearance
  private skirtWearer: boolean
  private shadow: THREE.Mesh
  state: AnimState = 'idle'
  expression: Expression = 'neutral'
  talking = false

  constructor(ap: Appearance, opts: { shadow?: boolean } = {}) {
    this.ap = ap
    const mat = sharedMaterial()
    const b = ap.build
    const skin = ap.skin
    const top = ap.top
    const bottom = ap.bottom
    this.skirtWearer = bottom.type === 'saree' || bottom.type === 'veshti' || bottom.type === 'lungi'
    const legColor = this.skirtWearer ? bottom.color : bottom.color
    const mk = (gb: GeoBuilder) => {
      const m = new THREE.Mesh(gb.build(), mat)
      m.castShadow = true
      return m
    }
    const group = (parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
      const g = new THREE.Group()
      g.position.set(x, y, z)
      parent.add(g)
      return g
    }

    // --- Hips & legs -------------------------------------------------------
    const hips = group(this.root, 0, 0.86, 0)
    const pel = new GeoBuilder().add(cached(`pelvis${b}`, () => rbox(0.34 * b, 0.2, 0.23 * b, 0.07)), bottom.type === 'saree' ? bottom.color : bottom.color, [0, 0.02, 0])
    if (top.type === 'uniform') pel.add(G.box, '#3a2a1a', [0, 0.1, 0], [0, 0, 0], [0.35 * b, 0.05, 0.24 * b]) // belt
    if (top.type === 'kurti') pel.add(cached('kurtiSkirt', () => new THREE.CylinderGeometry(0.2, 0.27, 0.42, 16, 1, true)), top.color, [0, -0.1, 0], [0, 0, 0], [b, 1, b]).add(cached('kurtiHem', () => new THREE.CylinderGeometry(0.272, 0.275, 0.04, 16, 1, true)), top.accent, [0, -0.3, 0], [0, 0, 0], [b, 1, b])
    if (top.type === 'labcoat') pel.add(G.box, top.color, [-0.09 * b, -0.18, 0.02], [0, 0, 0], [0.18 * b, 0.42, 0.25 * b]).add(G.box, top.color, [0.09 * b, -0.18, 0.02], [0, 0, 0], [0.18 * b, 0.42, 0.25 * b])
    hips.add(mk(pel))

    const leg = (side: 1 | -1) => {
      const thigh = group(hips, side * 0.095 * b, -0.02, 0)
      thigh.add(mk(new GeoBuilder().add(cached(`thigh${b}`, () => capsule(0.08 * b, 0.3)), legColor, [0, -0.21, 0])))
      const knee = group(thigh, 0, -0.42, 0)
      const shin = new GeoBuilder().add(cached(`shin${b}`, () => capsule(0.07 * b, 0.28)), this.skirtWearer ? bottom.color : legColor, [0, -0.19, 0])
      const sandals = bottom.type === 'veshti' || bottom.type === 'lungi' || bottom.type === 'saree'
      if (sandals) {
        shin.add(G.sphere, skin, [0, -0.38, 0.04], [0, 0, 0], [0.065, 0.04, 0.11])
        shin.add(G.box, ap.shoes, [0, -0.415, 0.04], [0, 0, 0], [0.11, 0.025, 0.24])
      } else shin.add(cached('shoe', () => rbox(0.13, 0.09, 0.26, 0.04)), ap.shoes, [0, -0.39, 0.05])
      knee.add(mk(shin))
      return { thigh, knee }
    }
    const L = leg(1)
    const R = leg(-1)

    let skirt: THREE.Group | null = null
    if (this.skirtWearer) {
      skirt = group(hips, 0, 0, 0)
      const len = bottom.type === 'lungi' ? 0.66 : 0.8
      const sk = new GeoBuilder()
        .add(cached(`skirt${len}`, () => new THREE.CylinderGeometry(0.19, 0.28, len, 18, 1, true)), bottom.color, [0, -len / 2 + 0.06, 0], [0, 0, 0], [b, 1, b])
        .add(cached(`skirtCap`, () => new THREE.CircleGeometry(0.19, 18)), bottom.color, [0, 0.06, 0], [-Math.PI / 2, 0, 0], [b, b, 1])
      if (bottom.accent) sk.add(cached(`border${len}`, () => new THREE.CylinderGeometry(0.275, 0.282, 0.06, 18, 1, true)), bottom.accent, [0, -len + 0.1, 0], [0, 0, 0], [b, 1, b])
      if (bottom.type === 'saree') for (let i = -2; i <= 2; i++) sk.add(G.box, shade(bottom.color, -0.06), [i * 0.03, -0.38, 0.235 * b], [0.18, 0, 0], [0.012, 0.6, 0.01])
      if (bottom.type === 'lungi') for (let i = 0; i < 3; i++) sk.add(cached(`lstripe`, () => new THREE.CylinderGeometry(0.24, 0.25, 0.02, 18, 1, true)), bottom.accent ?? '#fff', [0, -0.15 - i * 0.16, 0], [0, 0, 0], [b * (1 + i * 0.08), 1, b * (1 + i * 0.08)])
      skirt.add(mk(sk))
    }

    // --- Spine / torso -------------------------------------------------------
    const spine = group(hips, 0, 0.1, 0)
    const torso = new GeoBuilder()
    const torsoColor = top.type === 'saree' ? top.accent : top.color
    torso.add(cached(`torso${b}`, () => rbox(0.4 * b, 0.52, 0.25 * b, 0.1)), top.type === 'saree' ? top.color : torsoColor, [0, 0.27, 0])
    if (ap.belly > 0) torso.add(G.sphere, top.type === 'saree' ? top.color : torsoColor, [0, 0.16, 0.06 * b], [0, 0, 0], [0.19 * b, 0.2, (0.13 + ap.belly * 0.08) * b])
    const front = 0.125 * b
    switch (top.type) {
      case 'shirt':
      case 'polo':
        torso.add(G.box, top.accent, [0, 0.27, front + 0.004], [0, 0, 0], [0.018, 0.44, 0.01])
        torso.add(G.box, top.color, [-0.06, 0.51, front - 0.01], [0.3, 0, 0.5], [0.09, 0.04, 0.05]).add(G.box, top.color, [0.06, 0.51, front - 0.01], [0.3, 0, -0.5], [0.09, 0.04, 0.05])
        torso.add(G.box, shade(top.color, -0.05), [0.09 * b, 0.38, front + 0.004], [0, 0, 0], [0.08, 0.08, 0.01])
        break
      case 'uniform':
        torso.add(G.box, top.accent, [-0.17 * b, 0.53, 0], [0, 0, 0], [0.09, 0.02, 0.16]).add(G.box, top.accent, [0.17 * b, 0.53, 0], [0, 0, 0], [0.09, 0.02, 0.16])
        torso.add(G.box, shade(top.color, -0.08), [0.085 * b, 0.4, front + 0.004], [0, 0, 0], [0.09, 0.09, 0.012]).add(G.box, shade(top.color, -0.08), [-0.085 * b, 0.4, front + 0.004], [0, 0, 0], [0.09, 0.09, 0.012])
        torso.add(G.box, '#d4af37', [-0.09 * b, 0.47, front + 0.012], [0, 0, 0], [0.04, 0.03, 0.01])
        torso.add(G.box, '#1a1a1a', [0, 0.27, front + 0.005], [0, 0, 0], [0.015, 0.42, 0.01])
        break
      case 'labcoat':
        torso.add(G.box, top.accent, [0, 0.42, front + 0.004], [0, 0, 0], [0.11, 0.17, 0.01])
        torso.add(G.box, '#dddddd', [-0.05, 0.3, front + 0.008], [0, 0, 0.12], [0.012, 0.3, 0.01]).add(G.box, '#dddddd', [0.05, 0.3, front + 0.008], [0, 0, -0.12], [0.012, 0.3, 0.01])
        break
      case 'jacket':
        torso.add(G.box, top.accent, [0, 0.27, front + 0.004], [0, 0, 0], [0.03, 0.5, 0.01]).add(G.box, top.color, [0, 0.54, 0], [0, 0, 0], [0.26, 0.06, 0.2])
        torso.add(G.box, top.accent, [0, 0.12, 0], [0, 0, 0], [0.41 * b, 0.04, 0.26 * b])
        break
      case 'kurti':
        torso.add(G.box, top.accent, [0, 0.46, front + 0.004], [0, 0, 0], [0.12, 0.1, 0.01]).add(G.box, top.accent, [0, 0.3, front + 0.004], [0, 0, 0], [0.02, 0.24, 0.01])
        break
      case 'saree':
        torso.add(G.box, top.color, [0.02, 0.3, front + 0.01], [0, 0, -0.62], [0.13, 0.62, 0.02]).add(G.box, top.accent, [0.075, 0.33, front + 0.022], [0, 0, -0.62], [0.025, 0.62, 0.01])
        torso.add(G.box, top.color, [0.12 * b, 0.42, -0.02], [0, 0, -0.3], [0.13, 0.3, 0.27 * b])
        break
      case 'tshirt':
        torso.add(G.box, top.accent, [0, 0.3, front + 0.004], [0, 0, 0], [0.18, 0.12, 0.01])
        torso.add(cached('tneck', () => new THREE.TorusGeometry(0.07, 0.015, 6, 14)), top.accent, [0, 0.52, 0.03], [Math.PI / 2 - 0.2, 0, 0])
        break
    }
    const acc = new Set(ap.accessories)
    if (acc.has('apron')) torso.add(G.box, '#f2e8cf', [0, 0.2, front + 0.02], [0, 0, 0], [0.3 * b, 0.36, 0.01])
    if (acc.has('towel')) torso.add(G.box, '#ffffff', [-0.13 * b, 0.5, 0], [0, 0, 0.25], [0.11, 0.05, 0.28 * b]).add(G.box, '#e63946', [-0.13 * b, 0.5, 0.001], [0, 0, 0.25], [0.112, 0.012, 0.282 * b])
    if (acc.has('stethoscope')) torso.add(cached('steth', () => new THREE.TorusGeometry(0.12, 0.012, 6, 18, Math.PI * 1.3)), '#222222', [0, 0.47, 0.06], [Math.PI / 2 + 0.25, 0, -Math.PI * 0.15]).add(G.sphere, '#bbbbbb', [0.06, 0.3, front + 0.02], [0, 0, 0], 0.025)
    if (acc.has('lanyard')) torso.add(cached('lany', () => new THREE.TorusGeometry(0.1, 0.008, 4, 16, Math.PI)), '#118ab2', [0, 0.46, 0.08], [Math.PI / 2 + 0.6, 0, Math.PI]).add(G.box, '#ffffff', [0, 0.33, front + 0.015], [0, 0, 0], [0.05, 0.07, 0.008])
    if (acc.has('backpack')) torso.add(cached('bpack', () => rbox(0.3, 0.36, 0.14, 0.05)), '#2b2d42', [0, 0.3, -0.19 * b]).add(G.box, '#ef8354', [0, 0.22, -0.265 * b], [0, 0, 0], [0.2, 0.12, 0.02])
    if (acc.has('deliverybag')) torso.add(cached('dbag', () => rbox(0.42, 0.42, 0.3, 0.04)), top.color, [0, 0.32, -0.29 * b]).add(G.box, '#ffffff', [0, 0.36, -0.445 * b], [0, 0, 0], [0.26, 0.1, 0.01])
    spine.add(mk(torso))
    const shawl = new THREE.Mesh(new GeoBuilder().add(G.box, '#c9b37e', [0, 0.47, 0], [0, 0, 0], [0.46 * b, 0.12, 0.28 * b]).add(G.box, '#c9b37e', [0.15, 0.3, 0.13 * b], [0, 0, 0], [0.09, 0.32, 0.02]).add(G.box, '#c9b37e', [-0.15, 0.3, 0.13 * b], [0, 0, 0], [0.09, 0.32, 0.02]).build(), mat)
    shawl.visible = false
    spine.add(shawl)
    this.props.shawl = shawl

    // --- Arms ----------------------------------------------------------------
    const longSleeve = top.type === 'labcoat' || top.type === 'jacket'
    const threeQuarter = top.type === 'kurti'
    const sleeveColor = top.type === 'saree' ? top.accent : top.color
    const arm = (side: 1 | -1) => {
      const sh = group(spine, side * 0.225 * b, 0.48, 0)
      const ua = new GeoBuilder()
      ua.add(cached(`uarm${b}`, () => capsule(0.058 * b, 0.22)), skin, [0, -0.15, 0])
      ua.add(cached(`sleeve${b}`, () => capsule(0.07 * b, longSleeve || threeQuarter ? 0.22 : 0.1)), sleeveColor, [0, longSleeve || threeQuarter ? -0.15 : -0.07, 0])
      sh.add(mk(ua))
      const el = group(sh, 0, -0.3, 0)
      const fa = new GeoBuilder().add(cached(`farm${b}`, () => capsule(0.052 * b, 0.2)), longSleeve ? sleeveColor : skin, [0, -0.14, 0])
      if (threeQuarter) fa.add(cached(`fsl${b}`, () => capsule(0.058 * b, 0.06)), sleeveColor, [0, -0.04, 0])
      fa.add(G.sphere, skin, [0, -0.29, 0.01], [0, 0, 0], [0.058, 0.065, 0.05])
      if (acc.has('bangles')) fa.add(G.torus, '#e9c46a', [0, -0.24, 0], [Math.PI / 2, 0, 0], 0.055).add(G.torus, '#d62828', [0, -0.225, 0], [Math.PI / 2, 0, 0], 0.055)
      if (acc.has('watch') && side === 1) fa.add(G.box, '#222', [0, -0.235, 0], [0, 0, 0], [0.11, 0.035, 0.11]).add(G.cyl, '#cfd8dc', [0, -0.235, 0.055], [Math.PI / 2, 0, 0], [0.025, 0.01, 0.025])
      if (longSleeve) fa.add(cached('cuff', () => new THREE.CylinderGeometry(0.06, 0.06, 0.03, 10)), top.accent, [0, -0.25, 0])
      el.add(mk(fa))
      return { sh, el }
    }
    const AL = arm(1)
    const AR = arm(-1)

    // --- Props in right hand -------------------------------------------------
    const hand = new THREE.Group()
    hand.position.set(0, -0.3, 0.02)
    AR.el.add(hand)
    const prop = (name: string, gb: GeoBuilder) => {
      const m = new THREE.Mesh(gb.build(), mat)
      m.visible = false
      m.castShadow = true
      hand.add(m)
      this.props[name] = m
    }
    prop('cup', new GeoBuilder().add(cached('tumbler', () => new THREE.CylinderGeometry(0.035, 0.028, 0.09, 12)), '#c0c7cc', [0, -0.02, 0.05]).add(G.cyl, '#8d5b2b', [0, 0.024, 0.05], [0, 0, 0], [0.032, 0.004, 0.032]))
    prop('phone', new GeoBuilder().add(cached('phone', () => rbox(0.07, 0.13, 0.012, 0.008)), '#1d1d1f', [0, -0.03, 0.04], [0.3, 0, 0]))
    prop('newspaper', new GeoBuilder().add(G.box, '#f5f1e6', [0, -0.02, 0.1], [-0.3, 0, 0], [0.32, 0.22, 0.01]).add(G.box, '#444', [0, 0.03, 0.106], [-0.3, 0, 0], [0.26, 0.03, 0.002]))
    prop('bat', new GeoBuilder().add(G.box, '#e9c891', [0, -0.42, 0.03], [0, 0, 0], [0.09, 0.62, 0.035]).add(G.cyl, '#222', [0, -0.05, 0.03], [0, 0, 0], [0.018, 0.2, 0.018]))
    const umb = new GeoBuilder().add(G.cyl, '#333', [0, 0.45, 0], [0, 0, 0], [0.012, 0.95, 0.012]).add(cached('umb', () => new THREE.ConeGeometry(0.62, 0.28, 10, 1, true)), shade(top.color, -0.15), [0, 0.98, 0]).add(G.cone, '#222', [0, 1.14, 0], [0, 0, 0], [0.02, 0.06, 0.02])
    prop('umbrella', umb)
    ;(this.props.umbrella as THREE.Mesh).geometry.computeVertexNormals()

    // --- Neck & head -----------------------------------------------------------
    const neck = group(spine, 0, 0.56, 0)
    neck.add(mk(new GeoBuilder().add(G.cyl, skin, [0, 0.04, 0], [0, 0, 0], [0.06, 0.1, 0.06])))
    const head = group(neck, 0, 0.24, 0)
    head.scale.setScalar(ap.headScale)
    const hd = new GeoBuilder()
    const R0 = 0.19
    hd.add(G.sphereHi, skin, [0, 0, 0], [0, 0, 0], [R0, R0 * 1.04, R0 * 0.98])
    hd.add(G.sphere, skin, [0, -0.07, 0.04], [0, 0, 0], [0.15, 0.12, 0.15]) // jaw/cheeks
    hd.add(G.sphere, skin, [0.185, 0, 0], [0, 0, 0], [0.03, 0.045, 0.025]).add(G.sphere, skin, [-0.185, 0, 0], [0, 0, 0], [0.03, 0.045, 0.025])
    hd.add(G.sphere, shade(skin, -0.05), [0, -0.015, 0.19], [0, 0, 0], [0.028, 0.032, 0.03]) // nose
    // eyes whites
    const eyeY = 0.025
    const eyeX = 0.068
    const eyeW = ap.eyeShape === 'narrow' ? 0.034 : 0.042
    const eyeH = ap.eyeShape === 'almond' ? 0.036 : ap.eyeShape === 'narrow' ? 0.022 : 0.044
    hd.add(G.sphere, '#ffffff', [eyeX, eyeY, 0.158], [0, 0, 0], [eyeW, eyeH, 0.03]).add(G.sphere, '#ffffff', [-eyeX, eyeY, 0.158], [0, 0, 0], [eyeW, eyeH, 0.03])
    // facial hair
    if (ap.facialHair === 'mustache' || ap.facialHair === 'whiteMustache') {
      const c = ap.facialHair === 'whiteMustache' ? '#e8e8e8' : ap.hairColor
      hd.add(cached('stache', () => capsule(0.017, 0.07)), c, [0, -0.052, 0.183], [0, 0, Math.PI / 2])
      hd.add(G.sphere, c, [0.045, -0.06, 0.175], [0, 0, 0], [0.02, 0.016, 0.014]).add(G.sphere, c, [-0.045, -0.06, 0.175], [0, 0, 0], [0.02, 0.016, 0.014])
    }
    if (ap.facialHair === 'beard') hd.add(G.sphere, ap.hairColor, [0, -0.1, 0.06], [0, 0, 0], [0.16, 0.1, 0.14]).add(cached('stache', () => capsule(0.017, 0.07)), ap.hairColor, [0, -0.052, 0.183], [0, 0, Math.PI / 2])
    if (ap.facialHair === 'stubble') hd.add(G.sphere, shade(skin, -0.09), [0, -0.095, 0.055], [0, 0, 0], [0.15, 0.085, 0.135])
    // forehead marks
    if (acc.has('bindi')) hd.add(G.sphere, '#c1121f', [0, 0.085, 0.183], [0, 0, 0], [0.012, 0.012, 0.006])
    if (acc.has('tilak')) hd.add(G.box, '#f1e3c6', [0, 0.1, 0.18], [-0.2, 0, 0], [0.07, 0.012, 0.006]).add(G.box, '#c1121f', [0, 0.1, 0.184], [-0.2, 0, 0], [0.012, 0.014, 0.004])
    if (acc.has('earrings')) hd.add(G.sphere, '#e9c46a', [0.19, -0.05, 0.01], [0, 0, 0], 0.016).add(G.sphere, '#e9c46a', [-0.19, -0.05, 0.01], [0, 0, 0], 0.016)
    // hair
    const hc = ap.hairColor
    const cap = cached('haircap', () => new THREE.SphereGeometry(1, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.52))
    switch (ap.hair) {
      case 'bald':
        hd.add(cached('baldring', () => new THREE.TorusGeometry(0.17, 0.035, 6, 20, Math.PI * 1.2)), hc, [0, -0.0, -0.03], [Math.PI / 2 - 0.15, 0, -Math.PI * 0.1 + Math.PI * 0.5 - Math.PI * 0.1])
        break
      case 'short':
        hd.add(cap, hc, [0, 0.03, -0.01], [-0.2, 0, 0], [R0 * 1.06, R0 * 1.05, R0 * 1.06])
        break
      case 'side':
        hd.add(cap, hc, [0, 0.03, -0.01], [-0.2, 0, 0], [R0 * 1.07, R0 * 1.06, R0 * 1.07]).add(G.sphere, hc, [-0.07, 0.15, 0.09], [0, 0, 0.4], [0.11, 0.05, 0.09])
        break
      case 'spiky':
        hd.add(cap, hc, [0, 0.03, -0.01], [-0.2, 0, 0], [R0 * 1.06, R0 * 1.05, R0 * 1.06])
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * Math.PI * 2
          hd.add(G.cone, hc, [Math.cos(a) * 0.08, 0.19, Math.sin(a) * 0.08 + 0.02], [Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5], [0.045, 0.1, 0.045])
        }
        hd.add(G.cone, hc, [0, 0.16, 0.14], [1.1, 0, 0], [0.05, 0.1, 0.05])
        break
      case 'curly':
        hd.add(cap, hc, [0, 0.03, -0.01], [-0.2, 0, 0], [R0 * 1.06, R0 * 1.05, R0 * 1.06])
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * Math.PI * 2
          const r = i % 2 ? 0.13 : 0.08
          hd.add(G.sphereLo, hc, [Math.cos(a) * r, 0.17 + (i % 3) * 0.015, Math.sin(a) * r], [0, 0, 0], 0.055)
        }
        break
      case 'bun':
      case 'braid':
      case 'ponytail':
      case 'wavy':
        hd.add(cap, hc, [0, 0.025, -0.015], [-0.25, 0, 0], [R0 * 1.06, R0 * 1.07, R0 * 1.08])
        hd.add(G.sphere, hc, [0, 0.0, -0.06], [0, 0, 0], [R0 * 1.03, R0 * 0.95, R0 * 0.9])
        hd.add(G.box, hc, [0, 0.12, 0.13], [0.5, 0, 0], [0.2, 0.03, 0.06]) // center parting fringe
        if (ap.hair === 'bun') {
          hd.add(G.sphere, hc, [0, 0.08, -0.2], [0, 0, 0], 0.085)
          if (acc.has('jasmine')) for (let i = 0; i < 10; i++) hd.add(G.sphereLo, '#fffdf5', [Math.cos((i / 10) * Math.PI * 2) * 0.09, 0.08 + Math.sin((i / 10) * Math.PI * 2) * 0.09, -0.24], [0, 0, 0], 0.016)
        }
        if (ap.hair === 'braid') {
          for (let i = 0; i < 7; i++) hd.add(G.sphere, hc, [0, -0.08 - i * 0.075, -0.19 - i * 0.012], [0, 0, 0], [0.045 - i * 0.002, 0.048, 0.04])
          if (acc.has('jasmine')) for (let i = 0; i < 9; i++) hd.add(G.sphereLo, '#fffdf5', [0.05, -0.04 - i * 0.06, -0.2 - i * 0.01], [0, 0, 0], 0.016)
        }
        if (ap.hair === 'ponytail') hd.add(cached('ptail', () => capsule(0.05, 0.22)), hc, [0, -0.02, -0.25], [0.5, 0, 0])
        if (ap.hair === 'wavy') hd.add(cached('wavy', () => new THREE.CylinderGeometry(0.18, 0.21, 0.3, 14, 1, true, Math.PI * 0.6, Math.PI * 0.8)), hc, [0, -0.12, -0.02])
        break
    }
    if (acc.has('glasses')) {
      const fr = acc.has('tilak') ? '#6b4f2a' : '#222'
      hd.add(cached('lens', () => new THREE.TorusGeometry(0.038, 0.007, 5, 16)), fr, [eyeX, eyeY, 0.19]).add(cached('lens', () => new THREE.TorusGeometry(0.038, 0.007, 5, 16)), fr, [-eyeX, eyeY, 0.19]).add(G.box, fr, [0, eyeY, 0.192], [0, 0, 0], [0.03, 0.007, 0.007])
      hd.add(G.box, fr, [0.13, eyeY, 0.1], [0, -0.5, 0], [0.007, 0.007, 0.16]).add(G.box, fr, [-0.13, eyeY, 0.1], [0, 0.5, 0], [0.007, 0.007, 0.16])
    }
    if (acc.has('policecap')) hd.add(cached('pcap', () => new THREE.CylinderGeometry(0.2, 0.19, 0.09, 16)), '#a2804e', [0, 0.17, 0]).add(G.box, '#3a2a1a', [0, 0.135, 0.17], [0.25, 0, 0], [0.22, 0.015, 0.1]).add(G.cyl, '#d4af37', [0, 0.17, 0.19], [Math.PI / 2, 0, 0], [0.025, 0.01, 0.025])
    if (acc.has('helmet')) hd.add(cached('helmet', () => new THREE.SphereGeometry(0.225, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.55)), '#ffffff', [0, 0.02, -0.01]).add(G.box, '#ef476f', [0, 0.17, 0], [0, 0, 0], [0.04, 0.06, 0.4])
    if (acc.has('cap')) hd.add(cap, '#1d3557', [0, 0.05, 0], [-0.1, 0, 0], [0.2, 0.15, 0.2]).add(G.box, '#1d3557', [0, 0.08, 0.2], [0.15, 0, 0], [0.2, 0.012, 0.12])
    head.add(mk(hd))
    const sunglasses = new THREE.Mesh(new GeoBuilder().add(G.box, '#111', [eyeX, eyeY, 0.195], [0, 0, 0], [0.075, 0.045, 0.01]).add(G.box, '#111', [-eyeX, eyeY, 0.195], [0, 0, 0], [0.075, 0.045, 0.01]).add(G.box, '#111', [0, eyeY + 0.015, 0.195], [0, 0, 0], [0.05, 0.01, 0.01]).build(), mat)
    sunglasses.visible = false
    head.add(sunglasses)
    this.props.sunglasses = sunglasses

    // dynamic face parts
    const part = (gb: GeoBuilder, x: number, y: number, z: number) => {
      const m = new THREE.Mesh(gb.build(), mat)
      m.position.set(x, y, z)
      head.add(m)
      return m
    }
    const pupil = () => new GeoBuilder().add(G.sphere, '#1b1b1b', [0, 0, 0], [0, 0, 0], [0.022, 0.026, 0.012]).add(G.sphereLo, '#ffffff', [0.008, 0.01, 0.01], [0, 0, 0], 0.006)
    const pupilL = part(pupil(), eyeX, eyeY, 0.185)
    const pupilR = part(pupil(), -eyeX, eyeY, 0.185)
    const lid = () => new GeoBuilder().add(G.sphere, skin, [0, 0, 0], [0, 0, 0], [eyeW * 1.12, eyeH * 1.1, 0.034])
    const lidL = part(lid(), eyeX, eyeY + eyeH * 0.9, 0.16)
    const lidR = part(lid(), -eyeX, eyeY + eyeH * 0.9, 0.16)
    lidL.scale.y = lidR.scale.y = 0.15
    const brow = () => new GeoBuilder().add(cached('brow', () => capsule(0.011, 0.05)), ap.hair === 'bald' ? '#cfcfcf' : shade(ap.hairColor, 0.02), [0, 0, 0], [0, 0, Math.PI / 2])
    const browL = part(brow(), eyeX, eyeY + 0.07, 0.17)
    const browR = part(brow(), -eyeX, eyeY + 0.07, 0.17)
    const mouthOpen = part(new GeoBuilder().add(G.sphere, '#5a1e1e', [0, 0, 0], [0, 0, 0], [0.04, 0.03, 0.02]).add(G.box, '#ffffff', [0, 0.018, 0.012], [0, 0, 0], [0.05, 0.01, 0.006]), 0, -0.088, 0.168)
    const smile = part(new GeoBuilder().add(cached('smile', () => new THREE.TorusGeometry(0.04, 0.009, 5, 14, Math.PI)), '#7a2f2a', [0, 0, 0], [0, 0, Math.PI]), 0, -0.075, 0.172)
    mouthOpen.scale.set(1, 0.2, 1)
    this.face = { browL, browR, mouthOpen, smile, lidL, lidR, pupilL, pupilR }

    // stool for sitting
    const stool = new THREE.Mesh(new GeoBuilder().add(G.cyl, '#8d5b2b', [0, 0.46, -0.08], [0, 0, 0], [0.2, 0.05, 0.2]).add(G.cylLo, '#5c3b1e', [0.12, 0.22, -0.08], [0, 0, 0], [0.02, 0.44, 0.02]).add(G.cylLo, '#5c3b1e', [-0.12, 0.22, -0.08], [0, 0, 0], [0.02, 0.44, 0.02]).add(G.cylLo, '#5c3b1e', [0, 0.22, -0.2], [0, 0, 0], [0.02, 0.44, 0.02]).build(), mat)
    stool.visible = false
    stool.castShadow = true
    this.root.add(stool)
    this.props.stool = stool

    // ground shadow blob (used when real shadows are disabled)
    this.shadow = new THREE.Mesh(blobGeo(), blobMat())
    this.shadow.rotation.x = -Math.PI / 2
    this.shadow.position.y = 0.02
    this.shadow.visible = opts.shadow ?? true
    this.root.add(this.shadow)

    this.j = { hips, spine, neck, head, shoulderL: AL.sh, shoulderR: AR.sh, elbowL: AL.el, elbowR: AR.el, thighL: L.thigh, thighR: R.thigh, kneeL: L.knee, kneeR: R.knee, skirt }
    this.root.scale.setScalar(ap.height)
  }

  setShadowBlob(v: boolean) {
    this.shadow.visible = v
  }

  setProps(p: PropFlags) {
    for (const k of ['umbrella', 'cup', 'phone', 'newspaper', 'bat', 'shawl', 'sunglasses', 'stool'] as const) if (this.props[k]) this.props[k].visible = !!p[k]
    if (p.umbrella) {
      this.props.cup.visible = false
      this.props.newspaper.visible = false
    }
  }

  /**
   * Advance animation. `stride` = metres walked (drives gait phase so feet don't slide).
   */
  update(dt: number, stride: number, speed: number) {
    this.time += dt
    const t = this.time
    const ap = this.ap
    const g = ap.gait
    const s = this.state
    const P = this.target
    Object.assign(P, ZERO)
    const skirtDamp = this.skirtWearer ? 0.65 : 1
    const breathe = Math.sin(t * 1.8) * 0.015
    P.spineX = ap.gait.stoop + breathe
    P.headX = -ap.gait.stoop * 0.6
    P.headY = Math.sin(t * 0.35) * 0.15
    switch (s) {
      case 'walk':
      case 'run': {
        const run = s === 'run'
        const ph = stride * (run ? 2.4 : 3.6)
        const sw = Math.sin(ph)
        const amp = (run ? 0.9 : 0.5) * skirtDamp * (0.7 + 0.3 * g.bounce)
        P.thL = sw * amp
        P.thR = -sw * amp
        P.knL = Math.max(0, -Math.cos(ph)) * (run ? 1.3 : 0.6) * skirtDamp
        P.knR = Math.max(0, Math.cos(ph)) * (run ? 1.3 : 0.6) * skirtDamp
        P.shLX = -sw * (run ? 0.9 : 0.45) * g.armSwing
        P.shRX = sw * (run ? 0.9 : 0.45) * g.armSwing
        P.elL = run ? -1.5 : -0.35
        P.elR = run ? -1.5 : -0.35
        P.hipsY = Math.abs(Math.cos(ph)) * (run ? 0.07 : 0.03) * g.bounce
        P.spineX = g.stoop + (run ? 0.25 : 0.05)
        P.spineY = sw * 0.08
        P.headY = -sw * 0.05
        break
      }
      case 'talk':
        P.shRX = -0.5 + Math.sin(t * 3.1) * 0.25
        P.elR = -1.1 + Math.sin(t * 2.3) * 0.3
        P.shRZ = 0.25
        P.shLX = -0.2 + Math.sin(t * 2.7 + 1) * 0.15
        P.elL = -0.6
        P.headX = Math.sin(t * 2.2) * 0.06
        P.headZ = Math.sin(t * 1.3) * 0.05
        break
      case 'listen':
        P.shLX = -0.35
        P.shRX = -0.35
        P.shLZ = -0.25
        P.shRZ = -0.25
        P.elL = -1.6
        P.elR = -1.6
        P.headZ = 0.12
        P.headX = Math.sin(t * 1.4) * 0.05 + 0.05
        break
      case 'sit':
        P.hipsY = -0.36
        P.thL = -1.45
        P.thR = -1.45
        P.knL = 1.45
        P.knR = 1.45
        P.spineX = -0.05 + breathe
        P.shLX = -0.4
        P.shRX = -0.4
        P.elL = -0.7
        P.elR = -0.7
        break
      case 'stand':
        P.shLX = -0.75
        P.shRX = -0.75
        P.shLZ = -0.42
        P.shRZ = -0.42
        P.elL = -1.25
        P.elR = -1.25
        P.headX = 0.12
        break
      case 'eat': {
        const c = (Math.sin(t * 2.4) + 1) / 2
        P.shRX = -0.6 - c * 0.6
        P.elR = -1.2 - c * 0.9
        P.shLX = -0.5
        P.elL = -1.2
        P.headX = 0.12 - c * 0.08
        break
      }
      case 'drink': {
        const c = Math.max(0, Math.sin(t * 1.3))
        P.shRX = -0.55 - c * 0.55
        P.elR = -1.6 - c * 0.5
        P.headX = -c * 0.22
        P.shLZ = 0.12
        break
      }
      case 'laugh':
        P.spineX = -0.1 + Math.sin(t * 14) * 0.04
        P.headX = -0.25 + Math.sin(t * 14) * 0.05
        P.shLX = -0.3
        P.shRX = -0.3
        P.shLZ = -0.15
        P.shRZ = -0.15
        P.elL = -1.3
        P.elR = -1.3
        P.hipsY = Math.abs(Math.sin(t * 7)) * 0.015
        break
      case 'wave':
        P.shRZ = 2.5
        P.shRX = -0.2
        P.elR = -0.5 + Math.sin(t * 9) * 0.45
        P.headZ = -0.08
        break
      case 'point':
        P.shRX = -1.45
        P.elR = -0.05
        P.shRZ = 0.1
        P.spineY = -0.15
        break
      case 'think':
        P.shRX = -0.85
        P.elR = -2.25
        P.shRZ = -0.15
        P.shLX = -0.5
        P.shLZ = -0.35
        P.elL = -1.6
        P.headZ = 0.12
        P.headX = -0.08
        break
      case 'surprised':
        P.shLZ = 1.0
        P.shRZ = 1.0
        P.shLX = -0.6
        P.shRX = -0.6
        P.elL = -0.9
        P.elR = -0.9
        P.spineX = -0.12
        P.headX = -0.1
        P.hipsY = Math.max(0, Math.sin(t * 9)) * 0.03
        break
      case 'angry':
        P.shLZ = 0.6
        P.shRZ = 0.6
        P.shLX = 0.25
        P.shRX = 0.25
        P.elL = -1.7
        P.elR = -1.7
        P.spineX = 0.12
        P.headX = 0.08 + Math.sin(t * 6) * 0.03
        break
      case 'sad':
        P.spineX = 0.22
        P.headX = 0.38
        P.shLX = 0.1
        P.shRX = 0.1
        P.elL = -0.1
        P.elR = -0.1
        P.headY = Math.sin(t * 0.6) * 0.1
        break
      case 'celebrate': {
        const j = Math.abs(Math.sin(t * 6))
        P.shLZ = 2.6 + Math.sin(t * 12) * 0.2
        P.shRZ = 2.6 + Math.sin(t * 12 + 1) * 0.2
        P.elL = -0.3
        P.elR = -0.3
        P.hipsY = j * 0.13
        P.knL = (1 - j) * 0.5
        P.knR = (1 - j) * 0.5
        P.thL = -(1 - j) * 0.25
        P.thR = -(1 - j) * 0.25
        P.headX = -0.15
        break
      }
      case 'work': {
        const c = Math.sin(t * 4.5)
        P.shLX = -0.85 + c * 0.25
        P.shRX = -0.85 - c * 0.25
        P.elL = -1.0
        P.elR = -1.0
        P.spineX = 0.18
        P.headX = 0.2
        break
      }
      default:
        P.shLX = Math.sin(t * 0.9) * 0.03
        P.shRX = -Math.sin(t * 0.9) * 0.03
    }
    // umbrella overrides right arm
    if (this.props.umbrella?.visible) {
      P.shRX = -0.6
      P.shRZ = 0.15
      P.elR = -1.5
    }
    // Blend toward target (smooth state transitions)
    const k = 1 - Math.exp(-(s === 'walk' || s === 'run' ? 18 : 9) * dt)
    const cur = this.pose
    for (const key of Object.keys(P) as (keyof Pose)[]) cur[key] += (P[key] - cur[key]) * k
    const J = this.j
    J.hips.position.y = 0.86 + cur.hipsY
    J.spine.rotation.set(cur.spineX, cur.spineY, cur.spineZ)
    J.head.rotation.set(cur.headX, cur.headY, cur.headZ)
    J.shoulderL.rotation.set(cur.shLX, 0, cur.shLZ)
    J.shoulderR.rotation.set(cur.shRX, 0, -cur.shRZ)
    J.elbowL.rotation.x = cur.elL
    J.elbowR.rotation.x = cur.elR
    J.thighL.rotation.set(cur.thL, 0, cur.thLZ)
    J.thighR.rotation.set(cur.thR, 0, -cur.thRZ)
    J.kneeL.rotation.x = cur.knL
    J.kneeR.rotation.x = cur.knR
    if (J.skirt) J.skirt.rotation.x = (cur.thL + cur.thR) * 0.25 + Math.sin(t * 2) * 0.01 * speed
    this.props.stool.visible = s === 'sit'
    this.updateFace(dt, t)
  }

  private updateFace(dt: number, t: number) {
    const f = this.face
    const e = this.expression
    const talking = this.talking || this.state === 'talk'
    // blink
    this.blinkT -= dt
    let lid = 0.15
    if (this.blinkT < 0.12) lid = 1
    if (this.blinkT < 0) this.blinkT = 2.5 + Math.random() * 3
    if (e === 'laugh') lid = 0.75
    if (e === 'sad') lid = 0.45
    if (e === 'angry') lid = 0.4
    if (e === 'surprised') lid = 0.02
    f.lidL.scale.y = f.lidR.scale.y = lid
    // brows
    const browY = e === 'surprised' ? 0.03 : e === 'angry' ? -0.012 : e === 'sad' ? 0.008 : e === 'thinking' ? 0.012 : 0
    const browRot = e === 'angry' ? 0.35 : e === 'sad' ? -0.35 : e === 'thinking' ? 0.15 : 0
    f.browL.position.y = 0.095 + browY
    f.browR.position.y = 0.095 + (e === 'thinking' ? -0.005 : browY)
    f.browL.rotation.z = -browRot
    f.browR.rotation.z = browRot
    // mouth
    const open = talking ? 0.35 + Math.abs(Math.sin(t * 13)) * 0.65 : e === 'surprised' ? 1 : e === 'laugh' ? 0.85 : 0
    f.mouthOpen.visible = open > 0.05
    f.mouthOpen.scale.set(e === 'laugh' ? 1.3 : 1, Math.max(0.15, open), 1)
    f.smile.visible = !f.mouthOpen.visible || e === 'happy'
    f.smile.rotation.z = e === 'sad' || e === 'angry' ? Math.PI : 0
    f.smile.position.y = e === 'sad' || e === 'angry' ? -0.095 : -0.075
    f.smile.scale.set(e === 'happy' || e === 'laugh' ? 1.25 : 0.8, e === 'happy' ? 1.2 : 0.7, 1)
    // pupils drift
    const lx = Math.sin(t * 0.5) * 0.006
    f.pupilL.position.x = 0.068 + lx
    f.pupilR.position.x = -0.068 + lx
  }

  dispose() {
    this.root.traverse((o) => {
      if (o instanceof THREE.Mesh && o.geometry !== blob) o.geometry.dispose()
    })
    this.root.removeFromParent()
  }
}

let blob: THREE.BufferGeometry | null = null
let blobM: THREE.MeshBasicMaterial | null = null
function blobGeo() {
  if (!blob) blob = new THREE.CircleGeometry(0.42, 20)
  return blob
}
function blobMat() {
  if (!blobM) blobM = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.22, depthWrite: false })
  return blobM
}
