import type { AnimState, CharacterId, Expression, Tri, Bi, WeatherType } from '@/game/core/types'

/** Marks are stage positions relative to the scene anchor (in metres, x = right, z = toward camera). */
export type Mark = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G'

export type CameraShot = 'wide' | 'two' | 'close' | 'over' | 'low' | 'top' | 'orbit'

export type Action =
  | { t: 'enter'; who: CharacterId; mark: Mark; wait?: boolean }
  | { t: 'walk'; who: CharacterId; mark: Mark; wait?: boolean }
  | { t: 'face'; who: CharacterId; target: CharacterId | 'camera' }
  | { t: 'anim'; who: CharacterId; state: AnimState; seconds?: number; wait?: boolean }
  | { t: 'expr'; who: CharacterId; expr: Expression }
  | { t: 'say'; who: CharacterId; line: Tri; anim?: AnimState; expr?: Expression; to?: CharacterId }
  | { t: 'camera'; shot: CameraShot; on?: CharacterId[]; seconds?: number }
  | { t: 'wait'; seconds: number }
  | { t: 'prop'; who: CharacterId; prop: 'cup' | 'umbrella' | 'phone' | 'newspaper' | 'bat'; on: boolean }
  | { t: 'choice'; prompt: Tri; options: ChoiceOption[] }
  | { t: 'leave'; who: CharacterId }
  | { t: 'sfx'; id: 'bell' | 'thunder' | 'cheer' | 'horn' | 'drum' | 'pour' | 'firecracker' | 'whistle' }
  | { t: 'fx'; id: 'confetti' | 'lamps' | 'flash' | 'kolam' | 'splash' }
  | { t: 'title'; text: Bi }

export interface ChoiceOption {
  label: Tri
  effects?: Consequence
  then?: Action[]
}

export interface Consequence {
  relationships?: [CharacterId, CharacterId, { friendship?: number; trust?: number; romance?: number }][]
  flags?: string[]
  clearFlags?: string[]
  mood?: Partial<Record<CharacterId, number>>
  money?: Partial<Record<CharacterId, number>>
  energy?: Partial<Record<CharacterId, number>>
  memory?: { who: CharacterId[] | 'cast'; text: Bi; tags: string[]; importance?: number }
  history?: Bi
  world?: WorldEffect[]
  item?: { who: CharacterId; id: string; name: Bi; qty: number }
}

export type WorldEffect =
  | { kind: 'traffic'; factor: number; days: number }
  | { kind: 'closure'; edge: [string, string]; on: boolean; id: string }
  | { kind: 'weather'; type: WeatherType; minutes: number }
  | { kind: 'moodAll'; delta: number }
  | { kind: 'shopClosed'; location: string; on: boolean }

export type StoryCategory = 'comedy' | 'friendship' | 'family' | 'romance' | 'everyday' | 'mystery' | 'adventure' | 'cultural' | 'emotional' | 'development'

export interface Condition {
  weather?: WeatherType[]
  hours?: [number, number]
  festival?: string[]
  event?: string[]
  season?: string[]
  flags?: string[]
  notFlags?: string[]
  /** Pair friendship minimum */
  minFriendship?: [CharacterId, CharacterId, number]
  memory?: [CharacterId, string]
  /** Game days since flag was set (>=) */
  daysSince?: [string, number]
  /** Only if the player character is one of these */
  playerIn?: CharacterId[]
}

export interface StoryContext {
  player: CharacterId
}

export interface StoryDef {
  id: string
  title: Bi
  category: StoryCategory
  synopsis: Bi
  location: string[]
  /** Required characters. '$player' is added implicitly. */
  cast: CharacterId[]
  requires: Condition
  priority: number
  repeatable?: boolean
  /** Script built lazily with the current player so lines can address them by name */
  script: (ctx: StoryContext) => Action[]
  consequences?: Consequence
  arc?: string
}

export interface ArcStage {
  day: number
  title: Bi
  news: Bi
  effects: WorldEffect[]
  flag: string
}

export interface ArcDef {
  id: string
  title: Bi
  synopsis: Bi
  /** When this becomes true, the arc starts (day 0). */
  starts: Condition & { anyWeather?: WeatherType[] }
  stages: ArcStage[]
}
