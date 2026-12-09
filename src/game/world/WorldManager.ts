import type { CharacterId, TravelMode, Bi, WeatherType, Tri } from '@/game/core/types'
import { EventBus } from '@/game/core/EventBus'
import { WorldClock, type Speed } from './WorldClock'
import { WeatherEngine } from './WeatherEngine'
import { EventEngine, nextFestivalDate } from './EventEngine'
import { SEASONS } from '@/config/tamilCalendar'
import { FESTIVALS, type FestivalDef } from '@/config/festivals'
import { collisionBoxes, LOCATION_BY_ID, LOCATIONS, entranceOf, CHARACTER_ROADWORK_EDGE, type LocationDef } from './cityLayout'
import { isOpenLocation } from './locationSpots'
import { NavGraph } from '@/game/navigation/NavGraph'
import { CollisionWorld } from '@/game/navigation/Collision'
import { Pathfinder, type Route } from '@/game/navigation/Pathfinding'
import { TrafficEngine } from '@/game/navigation/TrafficEngine'
import { CharacterManager, type CharacterState } from '@/game/characters/CharacterManager'
import { NPCManager, type NPC } from '@/game/characters/NPCManager'
import { RelationshipEngine } from '@/game/characters/RelationshipEngine'
import { MemoryManager } from '@/game/characters/MemoryManager'
import { CHARACTER_BY_ID } from '@/game/characters/characterDefinitions'
import { StoryEngine, type StoryEvalCtx } from '@/game/stories/StoryEngine'
import { ScreenplayEngine, type SceneAnchor } from '@/game/stories/ScreenplayEngine'
import { DialogueEngine } from '@/game/stories/DialogueEngine'
import type { Consequence, StoryDef, WorldEffect, Action } from '@/game/stories/screenplayTypes'
import { LOCATION_ACTIONS, WORK_SHIFT, type LocationAction } from '@/config/locationActions'
import { Rng } from '@/utils/rng'

export type ControlMode = 'free' | 'travel' | 'story'
export type CameraMode = 'follow' | 'map' | 'cinematic'

export interface Notice {
  id: number
  kind: 'info' | 'festival' | 'weather' | 'story' | 'news' | 'relationship' | 'arrival'
  text: Bi
  at: number
  storyId?: string
}

export interface WorldEvents {
  notice: Notice
  sfx: { id: string; x?: number; z?: number }
  storyStart: { id: string }
  storyEnd: { id: string }
  arrived: { who: CharacterId; location: string | null }
  thunder: Record<string, never>
}

export interface WorldOptions {
  seed?: number
  startDate?: Date
  startHour?: number
  npcCount?: number
  vehicleCount?: number
}

/**
 * The single in-memory source of truth for a session. Owns every simulation subsystem and ticks
 * them from one loop with one clock. Nothing is persisted: `dispose()` releases everything and a
 * new WorldManager starts from a fresh initial state.
 */
export class WorldManager {
  readonly seed: number
  readonly bus = new EventBus<WorldEvents>()
  readonly clock: WorldClock
  readonly weather: WeatherEngine
  readonly events: EventEngine
  readonly graph = new NavGraph()
  readonly collision = new CollisionWorld(collisionBoxes())
  readonly pathfinder: Pathfinder
  readonly characters: CharacterManager
  readonly npcs: NPCManager
  readonly traffic: TrafficEngine
  readonly relationships = new RelationshipEngine()
  readonly memory = new MemoryManager()
  readonly stories = new StoryEngine()
  readonly screenplay: ScreenplayEngine
  readonly dialogue: DialogueEngine
  readonly rng: Rng

  playerId: CharacterId | null = null
  controlMode: ControlMode = 'free'
  cameraMode: CameraMode = 'follow'
  input = { x: 0, z: 0, run: false }
  focus = { x: 0, z: 0 }
  notices: Notice[] = []
  private noticeId = 1
  modifiers = { traffic: 1, trafficUntilDay: -1, closures: new Map<string, [string, string]>(), shopsClosed: new Set<string>() }
  autoStories = true
  pendingStory: { story: StoryDef; at: number } | null = null
  npcBubble: { npcId: number; text: Tri; until: number } | null = null
  disposed = false
  /** Real seconds since session start */
  realTime = 0
  perf = { simMs: 0 }
  private lastDay = -1
  private lastHour = -1
  private meetTimer = 0
  private lastArrivalCheck = ''
  version = 0

  constructor(opts: WorldOptions = {}) {
    this.seed = opts.seed ?? (Math.random() * 2 ** 31) >>> 0
    this.rng = new Rng(this.seed)
    const start = opts.startDate ?? new Date()
    this.clock = new WorldClock(start, opts.startHour ?? 7)
    const season = this.clock.tamil.season
    this.weather = new WeatherEngine(this.seed, season, this.clock.totalMinutes)
    this.events = new EventEngine(this.seed)
    this.pathfinder = new Pathfinder(this.graph, this.collision)
    this.characters = new CharacterManager(this.pathfinder, this.collision, this.clock.date.getUTCDay(), this.clock.hourFloat)
    this.npcs = new NPCManager(this.seed, this.pathfinder, opts.npcCount ?? 90, this.clock.hourFloat)
    this.traffic = new TrafficEngine(this.seed, this.graph, opts.vehicleCount ?? 28)
    this.dialogue = new DialogueEngine(this.seed)
    this.screenplay = new ScreenplayEngine({
      chars: this.characters,
      pf: this.pathfinder,
      applyConsequence: (c, cast) => this.applyConsequence(c, cast),
      sfx: (id) => this.bus.emit('sfx', { id }),
    })
    this.screenplay.onFinish = (story, replay) => {
      if (!replay) {
        this.stories.markPlayed(story.id, this.clock.dayIndex)
        this.memory.log({ at: this.clock.totalMinutes, date: this.clock.snapshot().dateISO, text: story.title, kind: 'story' })
      }
      this.bus.emit('storyEnd', { id: story.id })
    }
    this.characters.onArrive = (c, loc) => this.handleArrival(c, loc)
    this.events.update(this.clock)
    this.applyClosures()
    this.memory.log({ at: 0, date: this.clock.snapshot().dateISO, text: { ta: 'புதிய அமர்வு தொடங்கியது', en: 'A new session began in Toonopolis' }, kind: 'session' })
    for (const f of this.events.festivalsToday()) this.notify('festival', { ta: `இன்று ${f.name.ta}! ${f.greeting.ta}`, en: `Today is ${f.name.en}! ${f.greeting.en}` })
  }

  // ------------------------------------------------------------------ main loop
  update(realDt: number) {
    if (this.disposed) return
    const t0 = performance.now()
    const dt = Math.min(realDt, 0.1)
    this.realTime += dt
    const sceneActive = this.screenplay.active
    const gameMinutes = sceneActive ? 0 : this.clock.tick(dt)
    const snap = this.clock
    const hour = snap.hourFloat
    const season = snap.tamil.season

    // Day/hour boundaries
    if (snap.dayIndex !== this.lastDay) this.onNewDay()
    if (snap.hour !== this.lastHour) {
      this.lastHour = snap.hour
      const ev = this.events.update(snap)
      if (ev.changed) this.applyClosures()
      for (const s of ev.started) if (s.kind === 'city') this.notify('news', { ta: `இன்று: ${s.def.name.ta}`, en: `Today: ${s.def.name.en}` })
    } else if (gameMinutes > 0) {
      const ev = this.events.update(snap)
      if (ev.changed) this.applyClosures()
    }

    // Weather
    const prevType = this.weather.state.type
    const w = this.weather.update(gameMinutes, dt, snap.totalMinutes, hour, season)
    if (w.thunder) {
      this.bus.emit('thunder', {})
      this.bus.emit('sfx', { id: 'thunder' })
    }
    if (this.weather.state.type !== prevType) this.onWeatherChange(prevType)
    // Arcs check (cheap) — when weather/day changes
    if (gameMinutes > 0 && (this.weather.state.type !== prevType || this.clock.totalMinutes % 60 < gameMinutes)) this.updateArcs()

    const ws = this.weather.state
    const raining = ws.rain > 0.15
    const heavy = ws.rain > 0.6
    const hot = ws.type === 'hot'
    const cold = (season === 'munpani' || season === 'pinpani') && (hour < 9 || hour > 20)
    const festivalMood = this.events.festivalsToday().length ? 12 : 0

    // Characters
    const player = this.player
    this.characters.update(dt, gameMinutes, {
      weekday: snap.date.getUTCDay(),
      hour,
      raining,
      heavyRain: heavy,
      hot,
      cold,
      festivalMood,
      simTime: this.realTime,
      input: this.controlMode === 'free' && !sceneActive ? this.input : null,
      bus: { boardAt: (s) => this.traffic.busAtStop(s), alightReady: (id, s) => this.traffic.busReady(id, s), position: (id) => this.traffic.busPosition(id) },
      directedSpeedScale: 1,
    })
    if (player) {
      this.focus.x = player.x
      this.focus.z = player.z
      if (this.controlMode === 'travel' && !player.route && !player.path) this.controlMode = 'free'
    }
    this.screenplay.update(dt)

    // NPCs (centralised, LOD)
    this.npcs.update(dt, gameMinutes, this.focus, { hour, raining, heavyRain: heavy, hot, hotspots: this.events.hotspots(), player: player ? { x: player.x, z: player.z } : null, simTime: this.realTime })

    // Traffic
    if (this.modifiers.trafficUntilDay >= 0 && snap.dayIndex > this.modifiers.trafficUntilDay) {
      this.modifiers.traffic = 1
      this.modifiers.trafficUntilDay = -1
    }
    const weatherFactor = (heavy ? 0.55 : raining ? 0.75 : ws.fog > 0.5 ? 0.7 : 1) * this.modifiers.traffic
    this.traffic.update(dt, {
      simSeconds: this.clock.simSeconds + this.realTime * 0.6,
      hour,
      weatherFactor,
      festivalFactor: this.events.trafficFactor(),
      pedestrianNear: (x, z, r) => this.npcs.anyNear(x, z, r) || this.characterNear(x, z, r),
      playerNear: player && !player.riding ? { x: player.x, z: player.z } : null,
    })

    // Relationships grow when main characters spend time together
    this.meetTimer += gameMinutes
    if (this.meetTimer >= 15) {
      this.meetTimer = 0
      this.updateMeetings()
    }

    // Free-roam arrival detection for the player
    if (player && this.controlMode === 'free' && !sceneActive && !player.path) this.detectFreeRoamArrival(player)

    // Pending auto-story countdown
    if (this.pendingStory && this.realTime >= this.pendingStory.at && !sceneActive) {
      const s = this.pendingStory.story
      this.pendingStory = null
      this.playStory(s.id)
    }
    if (this.npcBubble && this.realTime > this.npcBubble.until) this.npcBubble = null
    this.perf.simMs = performance.now() - t0
    this.version++
  }

  private characterNear(x: number, z: number, r: number) {
    for (const c of this.characters.list) if (!c.indoor && !c.riding && (c.x - x) ** 2 + (c.z - z) ** 2 < r * r) return true
    return false
  }

  get player(): CharacterState | null {
    return this.playerId ? this.characters.get(this.playerId) : null
  }

  // ------------------------------------------------------------------ day / weather / arcs
  private onNewDay() {
    const first = this.lastDay === -1
    this.lastDay = this.clock.dayIndex
    const ev = this.events.update(this.clock)
    if (ev.changed) this.applyClosures()
    if (!first) {
      const s = this.clock.snapshot()
      this.notify('info', { ta: `புதிய நாள்: ${s.tamil.month.name.ta} ${s.tamil.day}`, en: `A new day: ${s.weekdayName.en}, ${s.tamil.month.name.en} ${s.tamil.day}` })
      for (const f of this.events.festivalsToday()) {
        this.notify('festival', { ta: `இன்று ${f.name.ta}! ${f.greeting.ta}`, en: `Today is ${f.name.en}! ${f.greeting.en}` })
        this.memory.log({ at: this.clock.totalMinutes, date: s.dateISO, text: f.name, kind: 'festival' })
      }
      this.stories.clearFlag('cricket_today')
    }
    this.updateArcs()
  }

  private onWeatherChange(prev: WeatherType) {
    const t = this.weather.state.type
    const labels: Record<WeatherType, Bi> = {
      sunny: { ta: 'வானம் தெளிந்தது', en: 'The sky clears up' },
      hot: { ta: 'கடும் வெயில்! நிழலில் இருங்கள்', en: 'Scorching heat! Stay in the shade' },
      cloudy: { ta: 'மேகங்கள் சூழ்கின்றன', en: 'Clouds roll in' },
      lightRain: { ta: 'தூறல் தொடங்கியது', en: 'A light drizzle begins' },
      heavyRain: { ta: 'கனமழை! குடை எடுங்கள்', en: 'Heavy rain! Umbrellas out' },
      thunderstorm: { ta: 'இடியுடன் கூடிய மழை!', en: 'Thunderstorm!' },
      fog: { ta: 'பனிமூட்டம் படர்கிறது', en: 'Fog settles over the town' },
      windy: { ta: 'பலத்த காற்று வீசுகிறது', en: 'Strong winds pick up' },
    }
    this.notify('weather', labels[t])
    if ((t === 'heavyRain' || t === 'thunderstorm') && prev !== 'heavyRain' && prev !== 'thunderstorm') {
      this.memory.log({ at: this.clock.totalMinutes, date: this.clock.snapshot().dateISO, text: { ta: 'கனமழை பெய்தது', en: 'Heavy rain hit the town' }, kind: 'weather' })
      for (const c of this.characters.list) if (!c.indoor) this.memory.remember(c.id, { at: this.clock.totalMinutes, date: this.clock.snapshot().dateISO, text: { ta: 'கனமழையில் சிக்கினேன்', en: 'Got caught in heavy rain' }, tags: ['rain'], importance: 1, with: [] })
    }
  }

  updateArcs() {
    const { effects, news } = this.stories.updateArcs(this.storyCtx())
    for (const e of effects) this.applyWorldEffect(e)
    for (const n of news) {
      this.notify('news', { ta: `${n.title.ta} — ${n.news.ta}`, en: `${n.title.en} — ${n.news.en}` })
      this.memory.log({ at: this.clock.totalMinutes, date: this.clock.snapshot().dateISO, text: n.title, kind: 'city' })
    }
  }

  applyWorldEffect(e: WorldEffect) {
    switch (e.kind) {
      case 'traffic':
        this.modifiers.traffic = e.factor
        this.modifiers.trafficUntilDay = e.days > 0 ? this.clock.dayIndex + e.days : -1
        break
      case 'closure':
        if (e.on) this.modifiers.closures.set(e.id, e.edge)
        else this.modifiers.closures.delete(e.id)
        this.applyClosures()
        break
      case 'weather':
        this.weather.force(e.type, this.clock.totalMinutes, e.minutes)
        break
      case 'moodAll':
        for (const c of this.characters.list) c.mood = Math.min(100, c.mood + e.delta)
        break
      case 'shopClosed':
        if (e.on) this.modifiers.shopsClosed.add(e.location)
        else this.modifiers.shopsClosed.delete(e.location)
        break
    }
  }

  private applyClosures() {
    const edges: [string, string][] = [...this.modifiers.closures.values(), ...this.events.closures()]
    if (this.events.isLive('roadworks')) edges.push(CHARACTER_ROADWORK_EDGE)
    this.graph.setClosures(edges)
    this.traffic.applyClosures()
  }

  // ------------------------------------------------------------------ stories
  storyCtx(): StoryEvalCtx {
    return {
      weather: this.weather.state.type,
      hour: this.clock.hourFloat,
      dayIndex: this.clock.dayIndex,
      season: this.clock.tamil.season,
      festivals: this.events.festivalsToday().map((f) => f.id),
      events: this.events.active.filter((a) => a.kind === 'city').map((a) => a.id),
      player: this.playerId ?? 'arun',
      friendship: (a, b) => this.relationships.get(a, b).friendship,
      hasMemory: (w, t) => this.memory.has(w, t),
    }
  }

  sceneAnchor(locationId: string): SceneAnchor {
    const loc = LOCATION_BY_ID[locationId]
    const e = entranceOf(loc)
    if (isOpenLocation(locationId)) {
      const c = { x: e.door.x, z: e.door.z - 7 }
      return { x: c.x, z: c.z, ox: 0, oz: 1 }
    }
    const out = e.facing === 0 ? 1 : -1
    return { x: e.door.x, z: e.door.z + out * 1.2, ox: 0, oz: out }
  }

  playStory(id: string, locationOverride?: string) {
    const story = this.stories.get(id)
    if (!story || !this.playerId) return false
    const p = this.player!
    const loc = locationOverride ?? (p.locationId && story.location.includes(p.locationId) ? p.locationId : story.location[0])
    const script = story.script({ player: this.playerId })
    this.pendingStory = null
    this.controlMode = 'story'
    this.cameraMode = 'cinematic'
    this.screenplay.play(story, script, this.sceneAnchor(loc))
    this.bus.emit('storyStart', { id })
    return true
  }

  /** Procedural chat between the player and another main character (no authored story needed). */
  chatWith(otherId: CharacterId) {
    if (!this.playerId || otherId === this.playerId) return false
    const p = this.player!
    const other = this.characters.get(otherId)
    const fest = this.events.festivalsToday()[0] ?? null
    const lines = this.dialogue.conversation(this.playerId, otherId, {
      weather: this.weather.state.type,
      festival: fest ? { name: fest.name, greeting: fest.greeting } : null,
      hour: this.clock.hourFloat,
      place: p.locationId ? LOCATION_BY_ID[p.locationId].name : { ta: 'தெரு', en: 'the street' },
      rng: new Rng(this.seed ^ (this.clock.dayIndex * 977) ^ (this.stories.playCount * 31) ^ otherId.length),
    })
    const pid = this.playerId
    const script: Action[] = [
      { t: 'enter', who: pid, mark: 'A' },
      { t: 'enter', who: otherId, mark: 'B', wait: true },
      { t: 'camera', shot: 'two', on: [pid, otherId] },
      ...lines.map((l, i): Action => ({ t: 'say', who: l.speaker, line: l.text, anim: i === lines.length - 1 ? 'wave' : i % 3 === 2 ? 'laugh' : 'talk', expr: i % 3 === 2 ? 'laugh' : 'happy' })),
    ]
    const story: StoryDef = {
      id: `chat_${otherId}`,
      title: { ta: `${other.def.name.ta} உடன் அரட்டை`, en: `A chat with ${other.def.name.en}` },
      category: 'everyday',
      synopsis: { ta: 'சந்திப்பு', en: 'A chance meeting' },
      location: [p.locationId ?? 'teashop'],
      cast: [otherId],
      requires: {},
      priority: 0,
      repeatable: true,
      script: () => script,
      consequences: {
        relationships: [[pid, otherId, { friendship: 3, trust: 1 }]],
        memory: { who: [pid, otherId], text: { ta: `${CHARACTER_BY_ID[pid].name.ta}-${other.def.name.ta} அரட்டை`, en: `Chatted: ${CHARACTER_BY_ID[pid].name.en} & ${other.def.name.en}` }, tags: ['chat'], importance: 1 },
      },
    }
    const anchor: SceneAnchor = { x: (p.x + other.x) / 2, z: (p.z + other.z) / 2, ox: Math.sin(p.yaw + Math.PI / 2), oz: Math.cos(p.yaw + Math.PI / 2) }
    if (Math.hypot(p.x - other.x, p.z - other.z) > 12) {
      anchor.x = p.x
      anchor.z = p.z
    }
    this.controlMode = 'story'
    this.cameraMode = 'cinematic'
    this.screenplay.play(story, script, anchor)
    this.bus.emit('storyStart', { id: story.id })
    return true
  }

  closeScene() {
    this.screenplay.stop()
    this.controlMode = 'free'
    this.cameraMode = 'follow'
  }

  applyConsequence(c: Consequence, cast: CharacterId[]) {
    const day = this.clock.dayIndex
    const date = this.clock.snapshot().dateISO
    for (const [a, b, d] of c.relationships ?? []) {
      const before = this.relationships.get(a, b).type
      const r = this.relationships.adjust(a, b, d)
      if (r && r.type !== before) this.notify('relationship', { ta: `${CHARACTER_BY_ID[a].name.ta} & ${CHARACTER_BY_ID[b].name.ta}: ${r.label.ta}`, en: `${CHARACTER_BY_ID[a].name.en} & ${CHARACTER_BY_ID[b].name.en} are now: ${r.label.en}` })
    }
    for (const f of c.flags ?? []) this.stories.setFlag(f, day)
    for (const f of c.clearFlags ?? []) this.stories.clearFlag(f)
    for (const [id, v] of Object.entries(c.mood ?? {})) {
      const ch = this.characters.get(id as CharacterId)
      ch.mood = Math.max(0, Math.min(100, ch.mood + (v ?? 0)))
    }
    for (const [id, v] of Object.entries(c.money ?? {})) this.characters.get(id as CharacterId).money += v ?? 0
    for (const [id, v] of Object.entries(c.energy ?? {})) {
      const ch = this.characters.get(id as CharacterId)
      ch.energy = Math.max(0, Math.min(100, ch.energy + (v ?? 0)))
    }
    if (c.memory) {
      const who = c.memory.who === 'cast' ? cast : c.memory.who
      for (const w of who) this.memory.remember(w, { at: this.clock.totalMinutes, date, text: c.memory.text, tags: c.memory.tags, importance: c.memory.importance ?? 2, with: who.filter((x) => x !== w) })
    }
    if (c.history) this.memory.log({ at: this.clock.totalMinutes, date, text: c.history, kind: 'story' })
    for (const e of c.world ?? []) this.applyWorldEffect(e)
    if (c.item) this.addItem(this.characters.get(c.item.who), c.item.id, c.item.name, c.item.qty)
  }

  private addItem(c: CharacterState, id: string, name: Bi, qty = 1) {
    const it = c.inventory.find((i) => i.id === id)
    if (it) it.qty += qty
    else c.inventory.push({ id, name, qty })
  }

  // ------------------------------------------------------------------ arrivals & meetings
  private handleArrival(c: CharacterState, loc: string | null) {
    this.bus.emit('arrived', { who: c.id, location: loc })
    if (!c.controlled || !loc) return
    const l = LOCATION_BY_ID[loc]
    this.notify('arrival', { ta: `${l.name.ta} வந்தடைந்தீர்கள்`, en: `Arrived at ${l.name.en}` })
    this.lastArrivalCheck = loc
    this.considerStory(loc)
  }

  private considerStory(loc: string) {
    if (!this.autoStories || this.screenplay.active) return
    const s = this.stories.pickForLocation(loc, this.storyCtx())
    if (s) {
      this.pendingStory = { story: s, at: this.realTime + 2.5 }
      this.notify('story', { ta: `கதை தொடங்குகிறது: ${s.title.ta}`, en: `Story starting: ${s.title.en}` }, s.id)
    }
  }

  private detectFreeRoamArrival(p: CharacterState) {
    let found: LocationDef | null = null
    for (const l of LOCATIONS) {
      const e = entranceOf(l)
      const r = isOpenLocation(l.id) ? 12 : 3.2
      const cx = isOpenLocation(l.id) ? e.door.x : e.door.x
      const cz = isOpenLocation(l.id) ? e.door.z - 8 : e.door.z
      if ((p.x - cx) ** 2 + (p.z - cz) ** 2 < r * r) {
        found = l
        break
      }
    }
    const id = found?.id ?? ''
    if (id !== this.lastArrivalCheck) {
      this.lastArrivalCheck = id
      p.locationId = found ? found.id : null
      if (found) {
        this.notify('arrival', { ta: `${found.name.ta}`, en: `${found.name.en}` })
        this.considerStory(found.id)
      }
    }
  }

  private updateMeetings() {
    const list = this.characters.list
    const date = this.clock.snapshot().dateISO
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const a = list[i]
        const b = list[j]
        if (!a.locationId || a.locationId !== b.locationId || a.moving || b.moving) continue
        this.relationships.adjust(a.id, b.id, { friendship: 0.6, trust: 0.2 })
        const key = `${b.id}:${this.clock.dayIndex}`
        if (!a.lastMeet[key]) {
          a.lastMeet[key] = 1
          const place = LOCATION_BY_ID[a.locationId].name
          this.memory.remember(a.id, { at: this.clock.totalMinutes, date, text: { ta: `${place.ta}-இல் ${b.def.name.ta}-ஐ சந்தித்தேன்`, en: `Met ${b.def.name.en} at ${place.en}` }, tags: ['meet', `meet:${b.id}`], importance: 1, with: [b.id] })
          this.memory.remember(b.id, { at: this.clock.totalMinutes, date, text: { ta: `${place.ta}-இல் ${a.def.name.ta}-ஐ சந்தித்தேன்`, en: `Met ${a.def.name.en} at ${place.en}` }, tags: ['meet', `meet:${a.id}`], importance: 1, with: [a.id] })
        }
      }
  }

  // ------------------------------------------------------------------ player API
  selectCharacter(id: CharacterId) {
    if (this.screenplay.active) this.closeScene()
    this.playerId = id
    this.characters.setControlled(id)
    const p = this.player!
    this.focus.x = p.x
    this.focus.z = p.z
    this.controlMode = 'free'
    this.cameraMode = this.cameraMode === 'cinematic' ? 'follow' : this.cameraMode
    this.lastArrivalCheck = p.locationId ?? ''
  }

  planRoute(locationId: string, mode: TravelMode): Route | null {
    const p = this.player
    if (!p) return null
    return this.pathfinder.route(p.x, p.z, { locationId }, mode)
  }

  travelTo(locationId: string, mode: TravelMode) {
    const p = this.player
    if (!p || this.screenplay.active) return false
    const r = this.planRoute(locationId, mode)
    if (!r) return false
    this.characters.travel(p, r)
    this.controlMode = 'travel'
    this.pendingStory = null
    return true
  }

  cancelTravel() {
    const p = this.player
    if (!p) return
    this.characters.cancelTravel(p)
    this.controlMode = 'free'
  }

  locationActions(): (LocationAction & { disabled?: Bi })[] {
    const p = this.player
    if (!p || !p.locationId) return []
    const loc = LOCATION_BY_ID[p.locationId]
    let list: (LocationAction & { disabled?: Bi })[] = [...(LOCATION_ACTIONS[loc.kind] ?? [])]
    if (loc.kind === 'home' && loc.id !== p.def.home) list = list.filter((a) => a.id === 'rest')
    if (p.def.work === loc.id && p.def.wagePerHour > 0) list = [WORK_SHIFT, ...list]
    if (this.modifiers.shopsClosed.has(loc.id)) list = list.map((a) => ({ ...a, disabled: { ta: 'வெள்ளத்தால் மூடப்பட்டுள்ளது', en: 'Closed due to flooding' } }))
    return list.map((a) => (a.cost > p.money ? { ...a, disabled: { ta: 'பணம் போதவில்லை', en: 'Not enough money' } } : a))
  }

  doAction(actionId: string) {
    const p = this.player
    if (!p || p.action) return false
    const a = this.locationActions().find((x) => x.id === actionId)
    if (!a || a.disabled) return false
    p.money -= a.cost
    const earn = a.id === 'work' ? p.def.wagePerHour * (a.minutes / 60) : 0
    p.money += earn
    p.energy = Math.max(0, Math.min(100, p.energy + a.energy))
    p.mood = Math.max(0, Math.min(100, p.mood + a.mood))
    if (a.item) this.addItem(p, a.item.id, a.item.name)
    this.characters.startAction(p, { id: a.id, label: a.label, minutes: a.minutes, anim: a.anim })
    // Long actions fast-forward the world clock so the player isn't waiting in real time
    if (a.minutes >= 60) this.clock.advance(a.minutes - 5)
    this.memory.remember(p.id, { at: this.clock.totalMinutes, date: this.clock.snapshot().dateISO, text: { ta: `${a.label.ta} – ${LOCATION_BY_ID[p.locationId!].name.ta}`, en: `${a.label.en} at ${LOCATION_BY_ID[p.locationId!].name.en}` }, tags: ['action', a.id], importance: 1, with: [] })
    this.notify('info', { ta: `${a.icon} ${a.label.ta}${earn ? ` (+₹${Math.round(earn)})` : a.cost ? ` (−₹${a.cost})` : ''}`, en: `${a.icon} ${a.label.en}${earn ? ` (+₹${Math.round(earn)})` : a.cost ? ` (−₹${a.cost})` : ''}` })
    return true
  }

  /** Nearest interactable around the player: main character, NPC or location. */
  nearbyInteractables() {
    const p = this.player
    if (!p) return { characters: [] as CharacterState[], npc: null as NPC | null }
    const characters = this.characters.list.filter((c) => c.id !== p.id && !c.indoor && !c.riding && (c.x - p.x) ** 2 + (c.z - p.z) ** 2 < 14 * 14)
    const npc = this.npcs.nearest(p.x, p.z, 3.5)
    return { characters, npc }
  }

  /** Interaction key: talk to nearest character / NPC, or start the best story here. */
  interact() {
    const p = this.player
    if (!p || this.screenplay.active) return null
    const { characters, npc } = this.nearbyInteractables()
    const close = characters.filter((c) => (c.x - p.x) ** 2 + (c.z - p.z) ** 2 < 6 * 6)
    if (p.locationId) {
      const s = this.stories.pickForLocation(p.locationId, this.storyCtx())
      if (s) {
        this.playStory(s.id)
        return 'story'
      }
    }
    if (close.length) {
      this.chatWith(close[0].id)
      return 'chat'
    }
    if (npc) {
      this.talkToNPC(npc)
      return 'npc'
    }
    return null
  }

  talkToNPC(n: NPC) {
    const p = this.player
    if (!p) return
    n.state = 'react'
    n.reactUntil = this.realTime + 3.5
    n.faceYaw = Math.atan2(p.x - n.x, p.z - n.z)
    p.yaw = Math.atan2(n.x - p.x, n.z - p.z)
    p.animOverride = { state: 'wave', time: 1.2 }
    this.npcBubble = { npcId: n.id, text: this.dialogue.npcLine(n.role, this.weather.state.type), until: this.realTime + 3.5 }
    this.bus.emit('sfx', { id: 'blip' })
  }

  setSpeed(s: Speed) {
    this.clock.setSpeed(s)
  }

  forceWeather(t: WeatherType) {
    this.weather.force(t, this.clock.totalMinutes, 240)
    this.onWeatherChange(this.weather.state.type === t ? 'sunny' : this.weather.state.type)
    this.updateArcs()
  }

  /** Fast-forward the shared clock (all systems follow). */
  skipHours(h: number) {
    this.clock.advance(h * 60)
    this.weather.update(h * 60, 1, this.clock.totalMinutes, this.clock.hourFloat, this.clock.tamil.season)
    this.events.update(this.clock)
    this.applyClosures()
  }

  /** Jump to the morning of the next festival day. */
  skipToFestival(id?: string): FestivalDef | null {
    const from = this.clock.dateAtDay(this.clock.dayIndex + 1)
    let best: { f: FestivalDef; d: Date } | null = null
    for (const f of FESTIVALS) {
      if (id && f.id !== id) continue
      const d = nextFestivalDate(f, from)
      if (d && (!best || d < best.d)) best = { f, d }
    }
    if (!best) return null
    const days = Math.round((best.d.getTime() - this.clock.date.getTime()) / 86_400_000)
    const targetMin = (this.clock.dayIndex + days) * 1440 + Math.max(6, best.f.hours[0]) * 60
    this.clock.advance(targetMin - this.clock.totalMinutes)
    const season = this.clock.tamil.season
    ;(this.weather as unknown as { state: { type: WeatherType } }).state.type = season === 'koothir' ? 'cloudy' : 'sunny'
    this.events.update(this.clock)
    this.applyClosures()
    this.notify('festival', { ta: `${best.f.name.ta} நாளுக்குச் சென்றீர்கள்`, en: `Jumped ahead to ${best.f.name.en}` })
    return best.f
  }

  startArc(id: string) {
    if (this.stories.startArc(id, this.clock.dayIndex)) {
      if (id === 'monsoon') this.weather.force('heavyRain', this.clock.totalMinutes, 300)
      this.updateArcs()
    }
  }

  notify(kind: Notice['kind'], text: Bi, storyId?: string) {
    this.notices.push({ id: this.noticeId++, kind, text, at: this.realTime, storyId })
    if (this.notices.length > 30) this.notices.shift()
    this.bus.emit('notice', this.notices[this.notices.length - 1])
  }

  season() {
    return SEASONS[this.clock.tamil.season]
  }

  dispose() {
    this.disposed = true
    this.screenplay.stop()
    this.screenplay.onFinish = null
    this.characters.dispose()
    this.npcs.dispose()
    this.traffic.dispose()
    this.memory.clear()
    this.stories.reset()
    this.bus.clear()
    this.notices = []
    this.modifiers.closures.clear()
    this.modifiers.shopsClosed.clear()
    this.pendingStory = null
    this.playerId = null
  }
}
