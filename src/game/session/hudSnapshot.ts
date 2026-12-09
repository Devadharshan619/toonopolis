import type { WorldManager, Notice, ControlMode, CameraMode } from '@/game/world/WorldManager'
import type { CharacterId, Bi, WeatherType, Tri, TimePhase, TravelMode } from '@/game/core/types'
import { WEATHER_LABEL } from '@/game/world/WeatherEngine'
import { PHASE_LABEL, formatTime } from '@/game/world/WorldClock'
import { LOCATION_BY_ID } from '@/game/world/cityLayout'
import { scheduleFor, type ScheduleEntry } from '@/game/characters/characterDefinitions'
import type { StoryStatus } from '@/game/stories/StoryEngine'
import type { ScreenplayView } from '@/game/stories/ScreenplayEngine'
import type { LocationAction } from '@/config/locationActions'
import type { Memory, HistoryEntry } from '@/game/characters/MemoryManager'
import type { Relationship } from '@/game/characters/RelationshipEngine'
import { ROLE_LABEL } from '@/game/characters/NPCManager'

export interface CharSummary {
  id: CharacterId
  x: number
  z: number
  yaw: number
  locationId: string | null
  locationName: Bi | null
  activity: Bi
  mood: number
  energy: number
  money: number
  indoor: boolean
  moving: boolean
  riding: string | null
  directed: boolean
}

export interface HudSnapshot {
  version: number
  clock: { time: string; hour: number; minute: number; phase: TimePhase; phaseLabel: Bi; dateISO: string; weekday: Bi; tamilMonth: Bi; tamilDay: number; tvYear: number; season: Bi; seasonDesc: Bi; speed: number; dayIndex: number }
  weather: { type: WeatherType; label: Bi; temp: number; rain: number; wind: number; fog: number; wetness: number; manual: boolean }
  festivals: { id: string; name: Bi; greeting: Bi; description: Bi; live: boolean }[]
  events: { id: string; name: Bi; live: boolean; location: string }[]
  upcoming: { id: string; name: Bi; dateISO: string; daysAway: number }[]
  player: null | {
    id: CharacterId
    activity: Bi
    action: { label: Bi; progress: number } | null
    locationId: string | null
    travel: { destination: string | null; mode: TravelMode; progress: number; eta: number; remaining: number; phase: string } | null
    inventory: { id: string; name: Bi; qty: number }[]
    route: { x: number; z: number }[] | null
    schedule: ScheduleEntry[]
    nextEntry: ScheduleEntry
    relationships: Relationship[]
    memories: Memory[]
  }
  characters: CharSummary[]
  nearby: { characters: CharacterId[]; npc: { id: number; role: Bi } | null }
  actions: (LocationAction & { disabled?: Bi })[]
  stories: StoryStatus[]
  arcs: { id: string; title: Bi; stage: number; total: number; stages: { title: Bi; reached: boolean }[] }[]
  scene: ScreenplayView | null
  pendingStory: { id: string; title: Bi; inSeconds: number } | null
  notices: Notice[]
  history: HistoryEntry[]
  control: ControlMode
  camera: CameraMode
  npcBubble: { npcId: number; text: Tri } | null
  closures: [string, string][]
  shopsClosed: string[]
  perf: { simMs: number; npcs: { near: number; mid: number; far: number; indoor: number; updated: number; total: number }; vehicles: { active: number; parked: number; stopped: number }; memories: number }
}

export function buildHud(w: WorldManager): HudSnapshot {
  const c = w.clock.snapshot()
  const ws = w.weather.state
  const p = w.player
  const season = w.season()
  const chars: CharSummary[] = w.characters.list.map((ch) => ({
    id: ch.id,
    x: ch.x,
    z: ch.z,
    yaw: ch.yaw,
    locationId: ch.locationId,
    locationName: ch.locationId ? LOCATION_BY_ID[ch.locationId]?.name ?? null : null,
    activity: ch.action ? ch.action.label : ch.controlled && !ch.moving ? { ta: 'நகரைச் சுற்றிப் பார்க்கிறார்', en: 'Exploring the town' } : ch.moving ? { ta: 'பயணம்', en: ch.destination ? `Heading to ${LOCATION_BY_ID[ch.destination]?.name.en ?? '…'}` : 'On the move' } : ch.activityLabel,
    mood: ch.mood,
    energy: ch.energy,
    money: ch.money,
    indoor: ch.indoor,
    moving: ch.moving,
    riding: ch.riding,
    directed: ch.directed,
  }))
  const near = w.nearbyInteractables()
  let player: HudSnapshot['player'] = null
  if (p) {
    const tp = w.characters.travelProgress(p)
    player = {
      id: p.id,
      activity: chars.find((x) => x.id === p.id)!.activity,
      action: p.action ? { label: p.action.label, progress: 1 - p.action.remaining / p.action.total } : null,
      locationId: p.locationId,
      travel: tp && p.route ? { destination: p.destination, mode: p.travelMode, progress: tp.progress, eta: tp.eta, remaining: tp.remaining, phase: tp.phase } : null,
      inventory: p.inventory.map((i) => ({ ...i })),
      route: p.route ? (p.busPhase !== 'none' && p.route.busLegs ? [...p.route.busLegs.walkToStop, ...p.route.busLegs.walkFromStop] : p.route.points) : null,
      schedule: scheduleFor(p.def, c.weekday),
      nextEntry: nextScheduleEntry(scheduleFor(p.def, c.weekday), c.hourFloat),
      relationships: w.relationships.forCharacter(p.id).map((r) => ({ ...r })),
      memories: w.memory.recall(p.id).slice(-14).reverse(),
    }
  }
  return {
    version: w.version,
    clock: {
      time: formatTime(c.hour, c.minute),
      hour: c.hour,
      minute: c.minute,
      phase: c.phase,
      phaseLabel: PHASE_LABEL[c.phase],
      dateISO: c.dateISO,
      weekday: c.weekdayName,
      tamilMonth: c.tamil.month.name,
      tamilDay: c.tamil.day,
      tvYear: c.tamil.thiruvalluvarYear,
      season: season.name,
      seasonDesc: season.description,
      speed: c.speed,
      dayIndex: c.dayIndex,
    },
    weather: { type: ws.type, label: (ws.type === 'sunny' || ws.type === 'hot') && (c.hourFloat < 6 || c.hourFloat >= 18.5) ? { ta: 'தெளிந்த வானம்', en: 'Clear sky' } : WEATHER_LABEL[ws.type], temp: Math.round(ws.temperature), rain: ws.rain, wind: ws.wind, fog: ws.fog, wetness: ws.wetness, manual: ws.manual },
    festivals: w.events.active.filter((a) => a.kind === 'festival').map((a) => {
      const f = a.def as { id: string; name: Bi; greeting: Bi; description: Bi }
      return { id: f.id, name: f.name, greeting: f.greeting, description: f.description, live: a.live }
    }),
    events: w.events.active.filter((a) => a.kind === 'city').map((a) => ({ id: a.id, name: a.def.name, live: a.live, location: (a.def as { location: string }).location })),
    upcoming: w.events.upcoming(w.clock),
    player,
    characters: chars,
    nearby: { characters: near.characters.map((x) => x.id), npc: near.npc ? { id: near.npc.id, role: ROLE_LABEL[near.npc.role] } : null },
    actions: w.locationActions(),
    stories: w.stories.statusList(w.storyCtx()),
    arcs: w.stories.arcProgress(),
    scene: w.screenplay.view ? { ...w.screenplay.view, fx: [...w.screenplay.view.fx], line: w.screenplay.view.line ? { ...w.screenplay.view.line } : null } : null,
    pendingStory: w.pendingStory ? { id: w.pendingStory.story.id, title: w.pendingStory.story.title, inSeconds: Math.max(0, w.pendingStory.at - w.realTime) } : null,
    notices: w.notices.slice(-6),
    history: w.memory.history.slice(-30).reverse(),
    control: w.controlMode,
    camera: w.cameraMode,
    npcBubble: w.npcBubble ? { npcId: w.npcBubble.npcId, text: w.npcBubble.text } : null,
    closures: w.graph.closures(),
    shopsClosed: [...w.modifiers.shopsClosed],
    perf: { simMs: w.perf.simMs, npcs: { ...w.npcs.stats, total: w.npcs.npcs.length }, vehicles: { ...w.traffic.stats }, memories: w.memory.count() },
  }
}

/** First schedule entry starting after `hour` (wrapping to tomorrow's first entry). */
export function nextScheduleEntry(schedule: ScheduleEntry[], hour: number): ScheduleEntry {
  return schedule.find((e) => e.at > hour + 0.01) ?? schedule[0]
}
