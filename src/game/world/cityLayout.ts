import type { Bi, DistrictId } from '@/game/core/types'
import { Rng } from '@/utils/rng'

/**
 * Static city layout (pure data). Shared by rendering, collision, navigation and tests.
 * Coordinates: x east, z south, y up. One unit ≈ one metre.
 *
 * Roads run on a 40m grid at x,z ∈ ROADS. Blocks sit between roads (6×6 blocks).
 * Each block has four 12m plots (quadrants 0:NW 1:NE 2:SW 3:SE) or one full-block landmark.
 */
export const ROADS = [-120, -80, -40, 0, 40, 80, 120] as const
export const CITY_HALF = 120
export const NODE_STEP = 20
export const ROAD_HALF = 4.5
export const SIDEWALK_OUTER = 6.2
export const PED_OFFSET = 5.3
export const LANE_OFFSET = 2.1
export const BLOCK_COUNT = 6

export const blockCenter = (i: number, j: number) => ({ x: -100 + 40 * i, z: -100 + 40 * j })

export type LocationKind =
  | 'home'
  | 'college'
  | 'office'
  | 'teashop'
  | 'playground'
  | 'cinema'
  | 'mall'
  | 'cafe'
  | 'autostand'
  | 'school'
  | 'market'
  | 'temple'
  | 'hospital'
  | 'pharmacy'
  | 'park'
  | 'police'
  | 'restaurant'
  | 'boutique'
  | 'railway'
  | 'busstand'
  | 'construction'
  | 'mandapam'
  | 'shop'

export interface LocationDef {
  id: string
  name: Bi
  /** Signboard text (Tamil + English) */
  sign?: Bi
  kind: LocationKind
  district: DistrictId
  block: [number, number]
  plot: 'full' | 0 | 1 | 2 | 3
  /** Whether characters go "inside" (hidden) when spending time here */
  indoor: boolean
  icon: string
}

export const LOCATIONS: LocationDef[] = [
  { id: 'railway', name: { ta: 'தூனோபொலிஸ் சந்திப்பு', en: 'Toonopolis Junction' }, sign: { ta: 'தூனோபொலிஸ் சந்திப்பு', en: 'TOONOPOLIS JN.' }, kind: 'railway', district: 'railway', block: [0, 0], plot: 'full', indoor: false, icon: '🚉' },
  { id: 'busstand', name: { ta: 'மத்திய பேருந்து நிலையம்', en: 'Central Bus Stand' }, sign: { ta: 'மத்திய பேருந்து நிலையம்', en: 'CENTRAL BUS STAND' }, kind: 'busstand', district: 'busstand', block: [2, 0], plot: 'full', indoor: false, icon: '🚌' },
  { id: 'college', name: { ta: 'வைகை கலை அறிவியல் கல்லூரி', en: 'Vaigai Arts & Science College' }, sign: { ta: 'வைகை கல்லூரி', en: 'VAIGAI COLLEGE' }, kind: 'college', district: 'college', block: [3, 0], plot: 'full', indoor: true, icon: '🎓' },
  { id: 'office', name: { ta: 'தென்றல் டெக் பார்க்', en: 'Thendral Tech Park' }, sign: { ta: 'தென்றல் டெக் பார்க்', en: 'THENDRAL TECH PARK' }, kind: 'office', district: 'college', block: [4, 0], plot: 'full', indoor: true, icon: '💻' },
  { id: 'construction', name: { ta: 'புதிய மேம்பாலப் பணி', en: 'New Flyover Site' }, sign: { ta: 'பணி நடைபெறுகிறது', en: 'WORK IN PROGRESS' }, kind: 'construction', district: 'construction', block: [5, 0], plot: 'full', indoor: false, icon: '🏗️' },
  { id: 'market', name: { ta: 'மல்லிகை மார்க்கெட்', en: 'Malligai Market' }, sign: { ta: 'மல்லிகை மார்க்கெட்', en: 'MALLIGAI MARKET' }, kind: 'market', district: 'market', block: [1, 1], plot: 'full', indoor: false, icon: '🌼' },
  { id: 'grocery', name: { ta: 'அண்ணாச்சி மளிகை', en: 'Annachi Grocery' }, sign: { ta: 'அண்ணாச்சி மளிகை', en: 'GROCERY' }, kind: 'shop', district: 'market', block: [1, 2], plot: 0, indoor: true, icon: '🛒' },
  { id: 'teashop', name: { ta: 'முருகன் டீ ஸ்டால்', en: "Murugan's Tea Stall" }, sign: { ta: 'முருகன் டீ ஸ்டால்', en: 'MURUGAN TEA STALL' }, kind: 'teashop', district: 'market', block: [1, 2], plot: 1, indoor: false, icon: '☕' },
  { id: 'fruitshop', name: { ta: 'பழமுதிர் சோலை', en: 'Pazhamudhir Fruit Shop' }, sign: { ta: 'பழக்கடை', en: 'FRUITS' }, kind: 'shop', district: 'market', block: [1, 2], plot: 2, indoor: false, icon: '🍌' },
  { id: 'mess', name: { ta: 'வாழை இலை மெஸ்', en: 'Vaazhai Ilai Mess' }, sign: { ta: 'வாழை இலை மெஸ்', en: 'MEALS READY' }, kind: 'restaurant', district: 'market', block: [1, 2], plot: 3, indoor: true, icon: '🍛' },
  { id: 'temple', name: { ta: 'அருள்மிகு அம்மன் கோயில்', en: 'Arulmigu Amman Temple' }, sign: { ta: 'அருள்மிகு அம்மன் கோயில்', en: 'AMMAN TEMPLE' }, kind: 'temple', district: 'temple', block: [2, 2], plot: 'full', indoor: false, icon: '🛕' },
  { id: 'mandapam', name: { ta: 'சுப கல்யாண மண்டபம்', en: 'Subha Kalyana Mandapam' }, sign: { ta: 'கல்யாண மண்டபம்', en: 'KALYANA MANDAPAM' }, kind: 'mandapam', district: 'temple', block: [2, 1], plot: 0, indoor: true, icon: '💐' },
  { id: 'autostand', name: { ta: 'ஆட்டோ நிறுத்தம்', en: 'Auto Stand' }, sign: { ta: 'ஆட்டோ ஸ்டாண்ட்', en: 'AUTO STAND' }, kind: 'autostand', district: 'temple', block: [2, 1], plot: 3, indoor: false, icon: '🛺' },
  { id: 'boutique', name: { ta: 'லட்சுமி பொட்டிக்', en: "Lakshmi's Boutique" }, sign: { ta: 'லட்சுமி பொட்டிக்', en: 'LAKSHMI BOUTIQUE' }, kind: 'boutique', district: 'shopping', block: [3, 1], plot: 0, indoor: true, icon: '👗' },
  { id: 'cafe', name: { ta: 'பில்டர் காபி கஃபே', en: 'Filter Kaapi Café' }, sign: { ta: 'பில்டர் காபி', en: 'FILTER KAAPI' }, kind: 'cafe', district: 'shopping', block: [3, 1], plot: 3, indoor: false, icon: '🥤' },
  { id: 'mall', name: { ta: 'தாமரை ஷாப்பிங் வளாகம்', en: 'Thamarai Shopping Complex' }, sign: { ta: 'தாமரை ஷாப்பிங்', en: 'THAMARAI MALL' }, kind: 'mall', district: 'shopping', block: [4, 1], plot: 'full', indoor: true, icon: '🛍️' },
  { id: 'cinema', name: { ta: 'வானவில் சினிமாஸ்', en: 'Vaanavil Cinemas' }, sign: { ta: 'வானவில் சினிமாஸ்', en: 'VAANAVIL CINEMAS' }, kind: 'cinema', district: 'shopping', block: [3, 2], plot: 'full', indoor: true, icon: '🎬' },
  { id: 'hospital', name: { ta: 'அரசு பொது மருத்துவமனை', en: 'Government General Hospital' }, sign: { ta: 'அரசு மருத்துவமனை', en: 'GENERAL HOSPITAL' }, kind: 'hospital', district: 'hospital', block: [4, 2], plot: 'full', indoor: true, icon: '🏥' },
  { id: 'pharmacy', name: { ta: 'நலம் மருந்தகம்', en: 'Nalam Pharmacy' }, sign: { ta: 'நலம் மருந்தகம்', en: 'PHARMACY' }, kind: 'pharmacy', district: 'hospital', block: [4, 3], plot: 0, indoor: true, icon: '💊' },
  { id: 'park', name: { ta: 'வைகை பூங்கா', en: 'Vaigai Park' }, sign: { ta: 'வைகை பூங்கா', en: 'VAIGAI PARK' }, kind: 'park', district: 'park', block: [5, 2], plot: 'full', indoor: false, icon: '🌳' },
  { id: 'playground', name: { ta: 'தெரு மைதானம்', en: 'Cricket Ground' }, sign: { ta: 'விளையாட்டு மைதானம்', en: 'CRICKET GROUND' }, kind: 'playground', district: 'park', block: [5, 3], plot: 'full', indoor: false, icon: '🏏' },
  { id: 'school', name: { ta: 'அரசு மேல்நிலைப் பள்ளி', en: 'Govt. Higher Secondary School' }, sign: { ta: 'அரசு மேல்நிலைப் பள்ளி', en: 'GOVT. HR. SEC. SCHOOL' }, kind: 'school', district: 'residential', block: [3, 4], plot: 'full', indoor: true, icon: '🏫' },
  { id: 'police', name: { ta: 'காவல் நிலையம்', en: 'Police Station' }, sign: { ta: 'காவல் நிலையம்', en: 'POLICE STATION' }, kind: 'police', district: 'residential', block: [2, 3], plot: 0, indoor: true, icon: '🚓' },
  { id: 'home_arun', name: { ta: 'அருண் வீடு', en: "Arun's family home" }, kind: 'home', district: 'residential', block: [0, 2], plot: 1, indoor: true, icon: '🏠' },
  { id: 'home_raman', name: { ta: 'ராமன் தாத்தா வீடு', en: "Raman's heritage house" }, kind: 'home', district: 'residential', block: [0, 2], plot: 2, indoor: true, icon: '🏡' },
  { id: 'home_meena', name: { ta: 'மீனா வீடு', en: "Meena's house" }, kind: 'home', district: 'residential', block: [0, 3], plot: 1, indoor: true, icon: '🏠' },
  { id: 'home_priya', name: { ta: 'காவேரி அடுக்ககம்', en: 'Kaveri Apartments' }, kind: 'home', district: 'residential', block: [3, 3], plot: 0, indoor: true, icon: '🏢' },
  { id: 'home_kavitha', name: { ta: 'தாமிரபரணி அடுக்ககம்', en: 'Thamirabarani Apartments' }, kind: 'home', district: 'hospital', block: [4, 4], plot: 0, indoor: true, icon: '🏢' },
  { id: 'home_raju', name: { ta: 'ராஜு வீடு', en: "Raju's house" }, kind: 'home', district: 'residential', block: [1, 4], plot: 1, indoor: true, icon: '🏠' },
  { id: 'home_murugan', name: { ta: 'முருகன் வீடு', en: "Murugan's house" }, kind: 'home', district: 'residential', block: [1, 3], plot: 1, indoor: true, icon: '🏠' },
  { id: 'home_divya', name: { ta: 'காவலர் குடியிருப்பு', en: 'Police Quarters' }, kind: 'home', district: 'residential', block: [2, 4], plot: 0, indoor: true, icon: '🏠' },
  { id: 'home_bala', name: { ta: 'பாலா அறை', en: "Bala's rented room" }, kind: 'home', district: 'residential', block: [0, 4], plot: 3, indoor: true, icon: '🏠' },
  { id: 'home_lakshmi', name: { ta: 'லட்சுமி வீடு', en: "Lakshmi's house" }, kind: 'home', district: 'residential', block: [2, 3], plot: 3, indoor: true, icon: '🏠' },
]

export const LOCATION_BY_ID: Record<string, LocationDef> = Object.fromEntries(LOCATIONS.map((l) => [l.id, l]))

/** District of each block [j][i] for generic filler buildings and map colouring. */
export const DISTRICT_GRID: DistrictId[][] = [
  ['railway', 'railway', 'busstand', 'college', 'college', 'construction'],
  ['residential', 'market', 'temple', 'shopping', 'shopping', 'construction'],
  ['residential', 'market', 'temple', 'shopping', 'hospital', 'park'],
  ['residential', 'residential', 'residential', 'residential', 'hospital', 'park'],
  ['residential', 'residential', 'residential', 'residential', 'hospital', 'park'],
  ['residential', 'residential', 'residential', 'residential', 'residential', 'park'],
]

export const DISTRICT_INFO: Record<DistrictId, { name: Bi; color: string }> = {
  residential: { name: { ta: 'குடியிருப்பு', en: 'Residential' }, color: '#f3d9b1' },
  market: { name: { ta: 'சந்தை', en: 'Market' }, color: '#f6b98a' },
  temple: { name: { ta: 'கோயில் பகுதி', en: 'Temple District' }, color: '#f2c14e' },
  college: { name: { ta: 'கல்லூரி பகுதி', en: 'College District' }, color: '#a8d5e2' },
  hospital: { name: { ta: 'மருத்துவமனை பகுதி', en: 'Hospital District' }, color: '#cde7d8' },
  railway: { name: { ta: 'ரயில் நிலையம்', en: 'Railway' }, color: '#d1c4e9' },
  busstand: { name: { ta: 'பேருந்து நிலையம்', en: 'Bus Stand' }, color: '#c5cae9' },
  shopping: { name: { ta: 'வணிகப் பகுதி', en: 'Shopping District' }, color: '#f8bbd0' },
  park: { name: { ta: 'பூங்கா', en: 'Parks & Recreation' }, color: '#b9e4a8' },
  construction: { name: { ta: 'கட்டுமானப் பகுதி', en: 'Development Zone' }, color: '#e0c9a6' },
}

export const PLOT_OFFSET = 7.2

export function plotCenter(block: [number, number], plot: LocationDef['plot']) {
  const c = blockCenter(block[0], block[1])
  if (plot === 'full') return c
  const sx = plot === 0 || plot === 2 ? -1 : 1
  const sz = plot === 0 || plot === 1 ? -1 : 1
  return { x: c.x + sx * PLOT_OFFSET, z: c.z + sz * PLOT_OFFSET }
}

export interface Entrance {
  /** Door position at the block edge */
  door: { x: number; z: number }
  /** Road graph node used to reach the door */
  node: string
  /** Facing angle (yaw) of the building front, radians; 0 = facing +z (south) */
  facing: number
}

export function entranceOf(loc: LocationDef): Entrance {
  const c = blockCenter(loc.block[0], loc.block[1])
  const p = plotCenter(loc.block, loc.plot)
  if (loc.plot === 'full') return { door: { x: c.x, z: c.z + 14.6 }, node: nodeId(c.x, c.z + 20), facing: 0 }
  const north = loc.plot === 0 || loc.plot === 1
  const dz = north ? -1 : 1
  return { door: { x: p.x, z: c.z + dz * 14.6 }, node: nodeId(c.x, c.z + dz * 20), facing: north ? Math.PI : 0 }
}

export const nodeId = (x: number, z: number) => `n_${Math.round(x)}_${Math.round(z)}`

// ---------------------------------------------------------------------------
// Buildings (generic filler + landmarks) and their collision footprints
// ---------------------------------------------------------------------------

export type BuildingStyle =
  | 'traditional'
  | 'house'
  | 'apartment'
  | 'shop'
  | 'teastall'
  | 'office'
  | 'landmark'
  | 'openstall'
  | 'tree'

export interface BuildingSpec {
  id: string
  locationId?: string
  style: BuildingStyle
  kind?: LocationKind
  x: number
  z: number
  w: number
  d: number
  h: number
  facing: number
  color: string
  roof: string
  accent: string
  seed: number
  district: DistrictId
  /** Whether it blocks movement (open stalls/parks partially do not) */
  solid: boolean
}

export interface AABB {
  minX: number
  maxX: number
  minZ: number
  maxZ: number
  id: string
}

const WALL_COLORS: Record<DistrictId, string[]> = {
  residential: ['#f7e1b5', '#f4c7a1', '#cfe3c1', '#f6d6e1', '#bcdff1', '#fbe7a1', '#e9c9f2'],
  market: ['#f6b26b', '#ffd966', '#e06666', '#93c47d', '#f9cb9c'],
  temple: ['#f9e0a9', '#f4c27a', '#ffe8b8'],
  college: ['#e7d3b0', '#c9dbe9', '#d9c2a6'],
  hospital: ['#f2f6f8', '#e1f0ec', '#dbe9f4'],
  railway: ['#d9a49a', '#e8c7a6'],
  busstand: ['#c9d4e8', '#e8e1d0'],
  shopping: ['#fbd3e9', '#cfe8ff', '#ffe3b3', '#d7f5e3'],
  park: ['#e8f5d9'],
  construction: ['#d8c7a8', '#bfb7a6'],
}
const ROOF_COLORS = ['#b5523b', '#c0643f', '#9e4a35', '#7d8c8f', '#5f7f9a', '#a15c3e']

/** Deterministic city building list (identical every session — only simulation state varies). */
export function generateBuildings(): BuildingSpec[] {
  const rng = new Rng(20240117)
  const out: BuildingSpec[] = []
  const occupied = new Set<string>()
  for (const loc of LOCATIONS) {
    const p = plotCenter(loc.block, loc.plot)
    const e = entranceOf(loc)
    const full = loc.plot === 'full'
    const district = loc.district
    if (full) occupied.add(`${loc.block[0]},${loc.block[1]}`)
    else occupied.add(`${loc.block[0]},${loc.block[1]},${loc.plot}`)
    const style: BuildingStyle =
      loc.kind === 'home'
        ? loc.id === 'home_raman' || loc.id === 'home_arun' || loc.id === 'home_lakshmi'
          ? 'traditional'
          : loc.id === 'home_priya' || loc.id === 'home_kavitha' || loc.id === 'home_divya'
            ? 'apartment'
            : 'house'
        : loc.kind === 'teashop'
          ? 'teastall'
          : loc.kind === 'shop' || loc.kind === 'pharmacy' || loc.kind === 'boutique' || loc.kind === 'restaurant' || loc.kind === 'cafe' || loc.kind === 'police' || loc.kind === 'mandapam'
            ? 'shop'
            : loc.kind === 'autostand'
              ? 'openstall'
              : 'landmark'
    const size = full ? 26 : style === 'apartment' ? 11.5 : style === 'teastall' || style === 'openstall' ? 8 : 10.5
    const h = full ? 0 : style === 'apartment' ? rng.range(13, 17) : style === 'traditional' ? 4.6 : style === 'shop' ? rng.range(5.5, 8) : style === 'teastall' ? 3.6 : style === 'openstall' ? 3.2 : 6.5
    const walls = WALL_COLORS[district]
    out.push({
      id: `b_${loc.id}`,
      locationId: loc.id,
      style,
      kind: loc.kind,
      x: p.x,
      z: full ? p.z : p.z + (e.facing === 0 ? 0.6 : -0.6),
      w: size,
      d: size,
      h,
      facing: e.facing,
      color: rng.pick(walls),
      roof: rng.pick(ROOF_COLORS),
      accent: rng.pick(['#2a9d8f', '#e76f51', '#264653', '#e9c46a', '#8e44ad', '#d62828']),
      seed: rng.int(0, 1e6),
      district,
      solid: !(full && (loc.kind === 'park' || loc.kind === 'playground' || loc.kind === 'market' || loc.kind === 'busstand' || loc.kind === 'construction' || loc.kind === 'temple' || loc.kind === 'railway')) && style !== 'openstall',
    })
  }
  for (let j = 0; j < BLOCK_COUNT; j++) {
    for (let i = 0; i < BLOCK_COUNT; i++) {
      if (occupied.has(`${i},${j}`)) continue
      const district = DISTRICT_GRID[j][i]
      for (const q of [0, 1, 2, 3] as const) {
        if (occupied.has(`${i},${j},${q}`)) continue
        const p = plotCenter([i, j], q)
        const north = q < 2
        let style: BuildingStyle
        if (district === 'park') style = 'tree'
        else if (district === 'residential') style = rng.pick(['house', 'house', 'traditional', 'apartment', 'house'] as const)
        else if (district === 'construction') style = rng.pick(['apartment', 'office'] as const)
        else if (district === 'college' || district === 'hospital') style = rng.pick(['office', 'apartment'] as const)
        else if (district === 'railway' || district === 'busstand') style = rng.pick(['shop', 'office'] as const)
        else style = rng.pick(['shop', 'shop', 'apartment', 'teastall'] as const)
        const w = style === 'apartment' ? rng.range(10, 12) : style === 'office' ? rng.range(10.5, 12) : style === 'teastall' ? 8 : rng.range(8.5, 11)
        const h =
          style === 'apartment' ? rng.range(11, 19) : style === 'office' ? rng.range(12, 24) : style === 'traditional' ? 4.6 : style === 'shop' ? rng.range(5, 9) : style === 'teastall' ? 3.6 : rng.range(5.5, 8)
        out.push({
          id: `g_${i}_${j}_${q}`,
          style,
          x: p.x,
          z: p.z + (north ? -0.6 : 0.6),
          w,
          d: style === 'tree' ? 4 : w,
          h,
          facing: north ? Math.PI : 0,
          color: rng.pick(WALL_COLORS[district]),
          roof: rng.pick(ROOF_COLORS),
          accent: rng.pick(['#2a9d8f', '#e76f51', '#264653', '#e9c46a', '#8e44ad', '#d62828']),
          seed: rng.int(0, 1e6),
          district,
          solid: style !== 'tree',
        })
      }
    }
  }
  return out
}

export const BUILDINGS = generateBuildings()

/** Collision boxes. Landmarks with open grounds contribute their core structures only. */
export function collisionBoxes(buildings: BuildingSpec[] = BUILDINGS): AABB[] {
  const boxes: AABB[] = []
  for (const b of buildings) {
    if (b.solid) {
      const hw = b.w / 2
      const hd = b.d / 2
      boxes.push({ minX: b.x - hw, maxX: b.x + hw, minZ: b.z - hd, maxZ: b.z + hd, id: b.id })
    } else if (b.kind === 'temple') {
      // Sanctum + gopuram base
      boxes.push({ minX: b.x - 6, maxX: b.x + 6, minZ: b.z - 9, maxZ: b.z + 1, id: `${b.id}_core` })
      boxes.push({ minX: b.x - 4.5, maxX: b.x + 4.5, minZ: b.z + 9, maxZ: b.z + 12, id: `${b.id}_gopuram` })
    } else if (b.kind === 'railway') {
      boxes.push({ minX: b.x - 11, maxX: b.x + 11, minZ: b.z - 4, maxZ: b.z + 6, id: `${b.id}_core` })
    } else if (b.kind === 'busstand') {
      boxes.push({ minX: b.x - 10, maxX: b.x + 10, minZ: b.z - 10, maxZ: b.z - 4, id: `${b.id}_core` })
    } else if (b.kind === 'construction') {
      boxes.push({ minX: b.x - 9, maxX: b.x + 3, minZ: b.z - 10, maxZ: b.z + 2, id: `${b.id}_core` })
    }
  }
  return boxes
}

export const BUS_STOPS: { id: string; node: string; name: Bi }[] = [
  { id: 'stop_busstand', node: 'n_-20_-80', name: { ta: 'பேருந்து நிலையம்', en: 'Bus Stand' } },
  { id: 'stop_college', node: 'n_60_-80', name: { ta: 'கல்லூரி', en: 'College / Tech Park' } },
  { id: 'stop_hospital', node: 'n_80_0', name: { ta: 'மருத்துவமனை', en: 'Hospital' } },
  { id: 'stop_park', node: 'n_80_60', name: { ta: 'பூங்கா', en: 'Park & Ground' } },
  { id: 'stop_school', node: 'n_20_80', name: { ta: 'பள்ளி', en: 'School' } },
  { id: 'stop_west', node: 'n_-80_40', name: { ta: 'குடியிருப்பு', en: 'West Residency' } },
  { id: 'stop_market', node: 'n_-80_-40', name: { ta: 'மார்க்கெட்', en: 'Market' } },
]

/** Bus loop (clockwise on the 80m ring road), as node ids. */
export function busLoopNodes(): string[] {
  const out: string[] = []
  for (let x = -80; x < 80; x += 20) out.push(nodeId(x, -80))
  for (let z = -80; z < 80; z += 20) out.push(nodeId(80, z))
  for (let x = 80; x > -80; x -= 20) out.push(nodeId(x, 80))
  for (let z = 80; z > -80; z -= 20) out.push(nodeId(-80, z))
  return out
}

export const SIGNAL_JUNCTIONS = ROADS.filter((r) => Math.abs(r) <= 80).flatMap((x) => ROADS.filter((r) => Math.abs(r) <= 80).map((z) => nodeId(x, z)))

/** Road segment closed while the "Road Works" city event is live (next to the flyover site). */
export const CHARACTER_ROADWORK_EDGE: [string, string] = ['n_100_-80', 'n_120_-80']
