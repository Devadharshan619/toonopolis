import * as THREE from 'three'
import { GeoBuilder, G, sharedMaterial, shade } from '@/game/rendering/geoUtils'
import { BUILDINGS, ROADS, CITY_HALF, BLOCK_COUNT, blockCenter, DISTRICT_GRID, LOCATION_BY_ID, SIGNAL_JUNCTIONS, ROAD_HALF, SIDEWALK_OUTER, type BuildingSpec } from '@/game/world/cityLayout'
import { buildHouse, buildTraditional, buildApartment, buildShop, buildTeaStall, buildOffice, type Builders, Local } from './BuildingManager'
import { LANDMARK_BUILDERS } from './landmarks'
import { buildSignAtlas, QuadBuilder, type SignSpec } from './signAtlas'
import { Rng } from '@/utils/rng'
import type { QualityLevel } from '@/game/core/types'

export interface CityAssets {
  group: THREE.Group
  roadMaterial: THREE.MeshStandardMaterial
  windowMaterial: THREE.MeshBasicMaterial
  lampMaterial: THREE.MeshStandardMaterial
  glowMaterial: THREE.MeshBasicMaterial
  signalLights: THREE.InstancedMesh
  signalMeta: { junction: string; axis: 'ns' | 'ew'; color: 'r' | 'y' | 'g' }[]
  treeUniforms: { uTime: { value: number }; uWind: { value: number } }
  puddles: THREE.InstancedMesh
  dispose: () => void
}

const SIGN_STYLE: Record<string, [string, string, string]> = {
  default: ['#fff3c4', '#b71c1c', '#b71c1c'],
  temple: ['#7b1fa2', '#ffd54f', '#ffd54f'],
  hospital: ['#e8f5e9', '#1b5e20', '#2e7d32'],
  police: ['#0d47a1', '#ffffff', '#ffffff'],
  school: ['#fff8e1', '#0d47a1', '#c62828'],
  college: ['#5d4037', '#fff3e0', '#ffcc80'],
  railway: ['#fff8e1', '#c62828', '#212121'],
  busstand: ['#1a237e', '#ffffff', '#ffd54f'],
  cinema: ['#1a1a1a', '#ffd54f', '#ff6f00'],
  mall: ['#ad1457', '#ffffff', '#ffffff'],
  office: ['#263238', '#80deea', '#00acc1'],
  teashop: ['#ffeb3b', '#b71c1c', '#b71c1c'],
  boutique: ['#880e4f', '#ffd54f', '#ffd54f'],
  cafe: ['#3e2723', '#ffcc80', '#ffcc80'],
  mess: ['#1b5e20', '#ffeb3b', '#ffeb3b'],
  market: ['#e65100', '#ffffff', '#ffffff'],
  park: ['#2e7d32', '#ffffff', '#ffffff'],
  playground: ['#263238', '#ffffff', '#4caf50'],
  construction: ['#ffeb3b', '#212121', '#212121'],
}

const GENERIC_SHOPS: [string, string][] = [
  ['மீனாட்சி ஸ்டோர்ஸ்', 'MEENAKSHI STORES'],
  ['செல்வம் மொபைல்ஸ்', 'SELVAM MOBILES'],
  ['ஸ்ரீ முருகன் ஸ்வீட்ஸ்', 'MURUGAN SWEETS'],
  ['அன்னை பேக்கரி', 'ANNAI BAKERY'],
  ['வெற்றி ஹார்டுவேர்ஸ்', 'VETRI HARDWARES'],
  ['பாண்டியன் டெக்ஸ்டைல்ஸ்', 'PANDIAN TEXTILES'],
  ['கண்ணன் சலூன்', 'KANNAN SALOON'],
  ['தமிழ் புக் ஹவுஸ்', 'TAMIL BOOK HOUSE'],
  ['ராஜா ஃபேன்சி', 'RAJA FANCY'],
  ['வைகை எலக்ட்ரிகல்ஸ்', 'VAIGAI ELECTRICALS'],
  ['பொன்னி ரைஸ் மண்டி', 'PONNI RICE MANDI'],
  ['மல்லிகை பூக்கடை', 'FLOWER STALL'],
  ['சூர்யா ஆப்டிகல்ஸ்', 'SURYA OPTICALS'],
  ['அம்மன் ஜுவல்லர்ஸ்', 'AMMAN JEWELLERS'],
  ['காவேரி மெடிக்கல்ஸ்', 'KAVERI MEDICALS'],
  ['ஜோதி ஸ்டுடியோ', 'JOTHI STUDIO'],
]

/** Builds the full static city (one-time at session start) and returns handles for dynamic updates. */
export function buildCity(quality: QualityLevel): CityAssets {
  const group = new THREE.Group()
  group.name = 'city'
  const mat = sharedMaterial()
  const disposables: { dispose(): void }[] = []
  const rng = new Rng(77)

  // ---------------------------------------------------------------- ground & roads
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(900, 900), new THREE.MeshStandardMaterial({ color: '#9bbf6a', roughness: 1 }))
  ground.rotation.x = -Math.PI / 2
  ground.position.y = -0.02
  ground.receiveShadow = true
  group.add(ground)
  disposables.push(ground.geometry, ground.material as THREE.Material)

  const roadMaterial = new THREE.MeshStandardMaterial({ color: '#4a4f57', roughness: 0.92, metalness: 0.0 })
  const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(CITY_HALF * 2 + 12, CITY_HALF * 2 + 12), roadMaterial)
  asphalt.rotation.x = -Math.PI / 2
  asphalt.position.y = 0.01
  asphalt.receiveShadow = true
  group.add(asphalt)
  disposables.push(asphalt.geometry, roadMaterial)

  const blocks = new GeoBuilder()
  const blockSpan = 40 - ROAD_HALF * 2
  const inner = 40 - SIDEWALK_OUTER * 2
  for (let j = 0; j < BLOCK_COUNT; j++)
    for (let i = 0; i < BLOCK_COUNT; i++) {
      const c = blockCenter(i, j)
      const d = DISTRICT_GRID[j][i]
      blocks.add(G.box, '#c9c4ba', [c.x, 0.08, c.z], [0, 0, 0], [blockSpan, 0.16, blockSpan])
      blocks.add(G.box, '#8d8a84', [c.x, 0.09, c.z], [0, 0, 0], [blockSpan + 0.12, 0.12, blockSpan + 0.12])
      const groundCol = d === 'park' ? '#8bc34a' : d === 'residential' ? '#e6dcc3' : d === 'temple' ? '#efe2c0' : d === 'construction' ? '#cdb994' : '#ddd6c8'
      blocks.add(G.box, groundCol, [c.x, 0.17, c.z], [0, 0, 0], [inner, 0.02, inner])
    }
  // Outskirts: rice fields, palms, distant hills (atmospheric depth)
  for (let k = 0; k < 26; k++) {
    const a = (k / 26) * Math.PI * 2
    const r = 175 + rng.range(0, 40)
    blocks.add(G.box, k % 3 ? '#a5d16a' : '#7fb24a', [Math.cos(a) * r, 0.02, Math.sin(a) * r], [0, a, 0], [rng.range(30, 50), 0.04, rng.range(20, 40)])
  }
  for (let k = 0; k < 18; k++) {
    const a = (k / 18) * Math.PI * 2 + 0.2
    const r = 330 + rng.range(0, 60)
    const h = rng.range(30, 70)
    blocks.add(G.cone, k % 2 ? '#7c9a6d' : '#8aa57b', [Math.cos(a) * r, h / 2 - 2, Math.sin(a) * r], [0, 0, 0], [rng.range(50, 90), h, rng.range(50, 90)])
  }
  // Railway tracks north of the city
  for (const z of [-131.5, -128.5]) {
    blocks.add(G.box, '#6d6d6d', [0, 0.06, z], [0, 0, 0], [500, 0.1, 2.2])
    blocks.add(G.box, '#9e9e9e', [0, 0.16, z - 0.7], [0, 0, 0], [500, 0.08, 0.1]).add(G.box, '#9e9e9e', [0, 0.16, z + 0.7], [0, 0, 0], [500, 0.08, 0.1])
  }
  for (let x = -250; x < 250; x += 1.6) blocks.add(G.box, '#5d4037', [x, 0.1, -130], [0, 0, 0], [0.3, 0.06, 5])
  const blockMesh = new THREE.Mesh(blocks.build(), mat)
  blockMesh.receiveShadow = true
  group.add(blockMesh)
  disposables.push(blockMesh.geometry)

  // ---------------------------------------------------------------- markings
  const marks = new GeoBuilder()
  for (const r of ROADS) {
    for (let t = -CITY_HALF; t < CITY_HALF; t += 4) {
      const mid = t + 2
      if ((ROADS as readonly number[]).some((x) => Math.abs(x - mid) < 6)) continue
      marks.add(G.box, '#f5f5f5', [r, 0.025, mid], [0, 0, 0], [0.18, 0.01, 1.8])
      marks.add(G.box, '#f5f5f5', [mid, 0.025, r], [0, 0, 0], [1.8, 0.01, 0.18])
    }
  }
  for (const jid of SIGNAL_JUNCTIONS) {
    const [, sx, sz] = jid.split('_')
    const x = +sx
    const z = +sz
    for (let k = -3; k <= 3; k++) {
      marks.add(G.box, '#ffffff', [x + k * 1.1, 0.026, z - 6], [0, 0, 0], [0.6, 0.01, 2.2])
      marks.add(G.box, '#ffffff', [x + k * 1.1, 0.026, z + 6], [0, 0, 0], [0.6, 0.01, 2.2])
      marks.add(G.box, '#ffffff', [x - 6, 0.026, z + k * 1.1], [0, 0, 0], [2.2, 0.01, 0.6])
      marks.add(G.box, '#ffffff', [x + 6, 0.026, z + k * 1.1], [0, 0, 0], [2.2, 0.01, 0.6])
    }
  }
  const markMesh = new THREE.Mesh(marks.build(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }))
  markMesh.receiveShadow = true
  group.add(markMesh)
  disposables.push(markMesh.geometry, markMesh.material as THREE.Material)

  // ---------------------------------------------------------------- buildings
  const b: Builders = { walls: new GeoBuilder(), windows: new GeoBuilder(), glow: new GeoBuilder(), signs: [] }
  const signSpecs: SignSpec[] = []
  const addSign = (id: string, ta: string, en: string, styleKey: string) => {
    const [bg, fg, accent] = SIGN_STYLE[styleKey] ?? SIGN_STYLE.default
    signSpecs.push({ id, ta, en, bg, fg, accent })
  }
  let genericIdx = 0
  const trees: { x: number; z: number; kind: 'palm' | 'neem'; s: number }[] = []
  for (const s of BUILDINGS) {
    const loc = s.locationId ? LOCATION_BY_ID[s.locationId] : null
    if (loc?.sign) addSign(loc.id, loc.sign.ta, loc.sign.en, loc.id in SIGN_STYLE ? loc.id : loc.kind in SIGN_STYLE ? loc.kind : 'default')
    const lm = loc && s.w > 20 ? LANDMARK_BUILDERS[loc.kind] : undefined
    if (lm) {
      lm(s, b)
      if (loc!.kind === 'park') for (let k = 0; k < 16; k++) trees.push({ x: s.x + rng.range(-12, 12), z: s.z + rng.range(-12, 12), kind: rng.chance(0.4) ? 'palm' : 'neem', s: rng.range(0.8, 1.3) })
      if (loc!.kind === 'temple') for (const [dx, dz] of [[-11, 10], [11, 10], [11, -11], [-4, -11]]) trees.push({ x: s.x + dx, z: s.z + dz, kind: 'palm', s: 1.1 })
      if (loc!.kind === 'playground') for (let k = 0; k < 10; k++) trees.push({ x: s.x + (k % 2 ? -13 : 13), z: s.z - 11 + k * 2.4, kind: 'neem', s: 0.9 })
      continue
    }
    switch (s.style) {
      case 'house':
        buildHouse(s, b)
        if (rng.chance(0.5)) trees.push({ x: s.x + s.w * 0.38, z: s.z - s.d * 0.32, kind: rng.chance(0.5) ? 'palm' : 'neem', s: rng.range(0.7, 1) })
        break
      case 'traditional':
        buildTraditional(s, b)
        trees.push({ x: s.x - s.w * 0.35, z: s.z - s.d * 0.35, kind: 'palm', s: 1 })
        break
      case 'apartment':
        buildApartment(s, b)
        break
      case 'office':
        buildOffice(s, b)
        break
      case 'teastall': {
        const id = loc ? loc.id : `g${genericIdx}`
        if (!loc) {
          const [ta, en] = GENERIC_SHOPS[genericIdx++ % GENERIC_SHOPS.length]
          addSign(id, ta, en, 'default')
        }
        buildTeaStall(s, b, id)
        break
      }
      case 'shop': {
        let id: string
        if (loc) id = loc.id
        else {
          const [ta, en] = GENERIC_SHOPS[genericIdx++ % GENERIC_SHOPS.length]
          id = `g${genericIdx}`
          addSign(id, ta, en, rng.pick(['default', 'teashop', 'boutique', 'mess', 'cafe']))
        }
        buildShop(s, b, id)
        break
      }
      case 'openstall': {
        const L = new Local(s.x, s.z, s.facing)
        for (const [dx, dz] of [[-3, -2], [3, -2], [-3, 2], [3, 2]]) L.add(b.walls, G.cylLo, '#455a64', [dx, 1.5, dz], [0, 0, 0], [0.1, 3, 0.1])
        L.add(b.walls, G.box, '#ffca28', [0, 3.05, 0], [0.1, 0, 0], [7, 0.12, 5])
        L.add(b.walls, G.box, '#263238', [0, 3.6, 2.4], [0, 0, 0], [5, 0.9, 0.1])
        const p = L.world(0, 3.6, 2.47)
        b.signs.push({ id: loc!.id, w: 4.8, h: 0.8, x: p.x, y: p.y, z: p.z, yaw: s.facing })
        // parked autos
        for (const dx of [-2, 0.6]) {
          L.add(b.walls, G.box, '#ffd60a', [dx, 0.9, 0], [0, 0, 0], [1.3, 1.1, 2.4])
          L.add(b.walls, G.box, '#1b5e20', [dx, 1.6, 0.2], [0, 0, 0], [1.35, 0.25, 1.6])
          L.add(b.walls, G.cylLo, '#222', [dx, 0.3, 0.9], [0, 0, Math.PI / 2], [0.3, 1.3, 0.3])
        }
        break
      }
      case 'tree':
        trees.push({ x: s.x, z: s.z, kind: rng.chance(0.5) ? 'palm' : 'neem', s: rng.range(0.9, 1.3) })
        trees.push({ x: s.x + rng.range(-4, 4), z: s.z + rng.range(-4, 4), kind: 'neem', s: rng.range(0.7, 1) })
        break
    }
    // Landmark-scale plot locations still get signs (police, boutique, etc.)
    if (loc && s.w <= 20 && s.style === 'landmark') buildShop({ ...s, h: 7 } as BuildingSpec, b, loc.id)
  }
  // Police station / mandapam fallbacks get distinct sign styles
  addSign('poster1', 'தூனோபொலிஸ் காதல்', 'NOW SHOWING', 'cinema')
  signSpecs[signSpecs.length - 1] = { ...signSpecs[signSpecs.length - 1], kind: 'poster', bg: '#d81b60', accent: '#311b92', fg: '#ffffff' }
  addSign('poster2', 'வீர மதுரை', 'COMING SOON', 'cinema')
  signSpecs[signSpecs.length - 1] = { ...signSpecs[signSpecs.length - 1], kind: 'poster', bg: '#ff6f00', accent: '#1a237e', fg: '#ffffff' }

  // Street trees along some roads
  for (const r of ROADS) {
    for (let t = -110; t <= 110; t += 20) {
      if ((ROADS as readonly number[]).some((x) => Math.abs(x - t) < 3)) continue
      if (rng.chance(0.35)) trees.push({ x: r + 5.6, z: t + 10, kind: rng.chance(0.3) ? 'palm' : 'neem', s: rng.range(0.6, 0.85) })
    }
  }
  // Outskirt palms
  for (let k = 0; k < 70; k++) {
    const a = rng.range(0, Math.PI * 2)
    const rr = rng.range(140, 260)
    trees.push({ x: Math.cos(a) * rr, z: Math.sin(a) * rr, kind: rng.chance(0.75) ? 'palm' : 'neem', s: rng.range(0.9, 1.4) })
  }

  // Streetlights (static poles + emissive lamp heads)
  const lampHeads = new GeoBuilder()
  for (const r of ROADS) {
    for (let t = -110; t <= 110; t += 20) {
      if ((ROADS as readonly number[]).some((x) => Math.abs(x - t) < 3)) continue
      for (const [x, z, yaw] of [[r - 5.4, t, Math.PI / 2], [t, r + 5.4, Math.PI]] as const) {
        b.walls.add(G.cylLo, '#607d8b', [x, 3, z], [0, 0, 0], [0.08, 6, 0.08])
        const hx = x + Math.sin(yaw) * 1.1
        const hz = z + Math.cos(yaw) * 1.1
        b.walls.add(G.box, '#546e7a', [(x + hx) / 2, 6, (z + hz) / 2], [0, yaw, 0], [0.08, 0.08, 1.2])
        lampHeads.add(G.box, '#fff4d6', [hx, 5.92, hz], [0, yaw, 0], [0.35, 0.12, 0.6])
      }
    }
  }
  const lampMaterial = new THREE.MeshStandardMaterial({ color: '#fff4d6', emissive: '#ffd27a', emissiveIntensity: 0 })
  const lampMesh = new THREE.Mesh(lampHeads.build(), lampMaterial)
  group.add(lampMesh)
  disposables.push(lampMesh.geometry, lampMaterial)

  // Traffic signals (poles static, lights instanced & dynamic)
  const signalMeta: CityAssets['signalMeta'] = []
  const lightPositions: [number, number, number][] = []
  for (const jid of SIGNAL_JUNCTIONS) {
    const [, sx, sz] = jid.split('_')
    const x = +sx + 4.9
    const z = +sz + 4.9
    b.walls.add(G.cylLo, '#37474f', [x, 2.2, z], [0, 0, 0], [0.1, 4.4, 0.1])
    b.walls.add(G.box, '#212121', [x, 4.2, z + 0.25], [0, 0, 0], [0.4, 1.1, 0.3])
    b.walls.add(G.box, '#212121', [x - 0.25, 4.2, z], [0, 0, 0], [0.3, 1.1, 0.4])
    ;(['r', 'y', 'g'] as const).forEach((c, i) => {
      lightPositions.push([x, 4.55 - i * 0.34, z + 0.42])
      signalMeta.push({ junction: jid, axis: 'ns', color: c })
      lightPositions.push([x - 0.42, 4.55 - i * 0.34, z])
      signalMeta.push({ junction: jid, axis: 'ew', color: c })
    })
  }
  const signalLights = new THREE.InstancedMesh(new THREE.SphereGeometry(0.12, 8, 6), new THREE.MeshBasicMaterial({ toneMapped: false }), lightPositions.length)
  const m4 = new THREE.Matrix4()
  lightPositions.forEach((p, i) => {
    m4.makeTranslation(p[0], p[1], p[2])
    signalLights.setMatrixAt(i, m4)
    signalLights.setColorAt(i, new THREE.Color('#333'))
  })
  group.add(signalLights)
  disposables.push(signalLights.geometry, signalLights.material as THREE.Material)

  const wallMesh = new THREE.Mesh(b.walls.build(), mat)
  wallMesh.castShadow = quality !== 'low'
  wallMesh.receiveShadow = true
  group.add(wallMesh)
  disposables.push(wallMesh.geometry)
  const windowMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(0.6, 0.68, 0.78) })
  const winMesh = new THREE.Mesh(b.windows.build(), windowMaterial)
  group.add(winMesh)
  disposables.push(winMesh.geometry, windowMaterial)
  const glowMaterial = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  if (!b.glow.empty) {
    const glowMesh = new THREE.Mesh(b.glow.build(), glowMaterial)
    group.add(glowMesh)
    disposables.push(glowMesh.geometry)
  }
  disposables.push(glowMaterial)

  // Signboards from atlas
  const atlas = buildSignAtlas(signSpecs)
  const qb = new QuadBuilder()
  for (const s of b.signs) {
    const rect = atlas.uv.get(s.id)
    if (rect) qb.add(rect, s.w, s.h, s.x, s.y, s.z, s.yaw)
  }
  const signMat = new THREE.MeshStandardMaterial({ map: atlas.texture, roughness: 0.6, emissive: '#ffffff', emissiveMap: atlas.texture, emissiveIntensity: 0.15 })
  const signMesh = new THREE.Mesh(qb.build(), signMat)
  group.add(signMesh)
  disposables.push(signMesh.geometry, signMat, atlas.texture)
  ;(lampMaterial.userData as { signMat?: THREE.MeshStandardMaterial }).signMat = signMat

  // Trees (instanced, wind-swayed in the vertex shader)
  const treeUniforms = { uTime: { value: 0 }, uWind: { value: 0.2 } }
  const treeMat = sharedMaterial().clone()
  treeMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = treeUniforms.uTime
    shader.uniforms.uWind = treeUniforms.uWind
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uTime;\nuniform float uWind;')
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
        float h = max(position.y - 1.0, 0.0);
        vec4 wp = instanceMatrix * vec4(0.0,0.0,0.0,1.0);
        float ph = wp.x * 0.11 + wp.z * 0.07;
        float sway = (sin(uTime * (1.2 + uWind * 2.0) + ph) * 0.6 + sin(uTime * 2.7 + ph * 1.7) * 0.25) * uWind * 0.045 * h * h;
        transformed.x += sway;
        transformed.z += sway * 0.6;`,
      )
  }
  disposables.push(treeMat)
  const palmGeo = makePalm()
  const neemGeo = makeNeem()
  disposables.push(palmGeo, neemGeo)
  const cap = quality === 'low' ? 0.5 : quality === 'medium' ? 0.8 : 1
  const pick = trees.filter((_, i) => (i % 10) / 10 < cap)
  for (const [kind, geo] of [['palm', palmGeo], ['neem', neemGeo]] as const) {
    const list = pick.filter((t) => t.kind === kind)
    const im = new THREE.InstancedMesh(geo, treeMat, list.length)
    const q = new THREE.Quaternion()
    const sc = new THREE.Vector3()
    const pos = new THREE.Vector3()
    list.forEach((t, i) => {
      q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), (t.x * 13.1 + t.z * 7.7) % 6.28)
      sc.setScalar(t.s)
      pos.set(t.x, 0.15, t.z)
      m4.compose(pos, q, sc)
      im.setMatrixAt(i, m4)
    })
    im.castShadow = quality === 'high'
    im.receiveShadow = false
    im.computeBoundingSphere()
    group.add(im)
  }

  // Puddles (instanced, fade in with wetness) at low spots on roads
  const puddleCount = 60
  const puddles = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 16), new THREE.MeshStandardMaterial({ color: '#5f7a8c', roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0, depthWrite: false }), puddleCount)
  for (let i = 0; i < puddleCount; i++) {
    const r = ROADS[i % ROADS.length]
    const t = rng.range(-115, 115)
    const along = rng.chance(0.5)
    const off = rng.range(-3, 3)
    m4.compose(new THREE.Vector3(along ? r + off : t, 0.035, along ? t : r + off), new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0)), new THREE.Vector3(rng.range(0.8, 2.2), rng.range(0.6, 1.4), 1))
    puddles.setMatrixAt(i, m4)
  }
  puddles.visible = false
  group.add(puddles)
  disposables.push(puddles.geometry, puddles.material as THREE.Material)

  return {
    group,
    roadMaterial,
    windowMaterial,
    lampMaterial,
    glowMaterial,
    signalLights,
    signalMeta,
    treeUniforms,
    puddles,
    dispose: () => {
      for (const d of disposables) d.dispose()
      group.clear()
    },
  }
}

function makePalm() {
  const g = new GeoBuilder()
  // gently curved trunk from stacked segments
  for (let i = 0; i < 8; i++) {
    const y = i * 0.9
    g.add(G.cylLo, i % 2 ? '#8d6e4f' : '#7a5c40', [i * i * 0.012, y + 0.45, 0], [0, 0, -i * 0.02], [0.2 - i * 0.012, 0.95, 0.2 - i * 0.012])
  }
  const top: [number, number, number] = [0.78, 7.3, 0]
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2
    g.add(G.box, k % 2 ? '#3f8f3a' : '#4caf50', [top[0] + Math.cos(a) * 1.3, top[1] - 0.35, Math.sin(a) * 1.3], [0, -a, -0.5], [2.8, 0.05, 0.5])
  }
  g.add(G.sphereLo, '#6d4c41', [top[0], top[1] - 0.2, 0.15], [0, 0, 0], 0.2).add(G.sphereLo, '#6d4c41', [top[0] + 0.2, top[1] - 0.3, -0.1], [0, 0, 0], 0.2)
  return g.build()
}

function makeNeem() {
  const g = new GeoBuilder()
  g.add(G.cylLo, '#6d4c41', [0, 1.4, 0], [0, 0, 0], [0.28, 2.8, 0.28])
  g.add(G.cylLo, '#6d4c41', [0.5, 2.6, 0], [0, 0, -0.6], [0.12, 1.4, 0.12])
  const greens = ['#4e8f3a', '#5ea444', '#3f7f30', '#6bb04f']
  const blobs: [number, number, number, number][] = [
    [0, 4.2, 0, 2],
    [1.3, 3.8, 0.4, 1.4],
    [-1.2, 3.9, -0.3, 1.5],
    [0.3, 4.1, 1.3, 1.3],
    [-0.2, 5.3, -0.4, 1.4],
  ]
  blobs.forEach(([x, y, z, r], i) => g.add(new THREE.IcosahedronGeometry(1, 1), greens[i % greens.length], [x, y, z], [0, 0, 0], r))
  return g.build()
}

export { shade }
