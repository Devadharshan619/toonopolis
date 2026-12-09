import type { CharacterId, Bi, WeatherType } from '@/game/core/types'
import type { Condition, StoryDef, ArcDef, Consequence, WorldEffect } from './screenplayTypes'
import { ALL_STORIES, ARCS } from './storyLibrary'

export interface StoryEvalCtx {
  weather: WeatherType
  hour: number
  dayIndex: number
  season: string
  festivals: string[]
  events: string[]
  player: CharacterId
  friendship: (a: CharacterId, b: CharacterId) => number
  hasMemory: (who: CharacterId, tag: string) => boolean
}

export interface StoryStatus {
  id: string
  title: Bi
  category: StoryDef['category']
  synopsis: Bi
  location: string[]
  cast: CharacterId[]
  available: boolean
  reason: Bi | null
  done: boolean
  arc?: string
}

export interface ArcState {
  id: string
  startDay: number
  stage: number
}

/**
 * Rule-based story director. Stories have prerequisites (weather, time, festival, flags, memory,
 * relationships, days since earlier events), priorities and consequences. Multi-day arcs advance on
 * the shared clock even when the player isn't watching, applying world effects at each stage.
 */
export class StoryEngine {
  readonly stories = ALL_STORIES
  readonly arcs = ARCS
  flags = new Map<string, number>()
  done = new Set<string>()
  lastPlayed = new Map<string, number>()
  arcStates: ArcState[] = []
  playCount = 0

  setFlag(f: string, day: number) {
    if (!this.flags.has(f)) this.flags.set(f, day)
  }
  clearFlag(f: string) {
    this.flags.delete(f)
  }
  hasFlag(f: string) {
    return this.flags.has(f)
  }

  /** Evaluate a condition; returns null if satisfied, else a human-readable reason. */
  check(c: Condition, ctx: StoryEvalCtx): Bi | null {
    if (c.weather && !c.weather.includes(ctx.weather)) return { ta: 'சரியான வானிலை தேவை', en: `Needs weather: ${c.weather.join(' / ')}` }
    if (c.hours) {
      const [a, b] = c.hours
      if (ctx.hour < a || ctx.hour >= b) return { ta: `நேரம் ${fmtH(a)}–${fmtH(b)}`, en: `Plays between ${fmtH(a)} and ${fmtH(b)}` }
    }
    if (c.festival && !c.festival.some((f) => ctx.festivals.includes(f))) return { ta: 'திருவிழா நாளில் மட்டும்', en: `Only during: ${c.festival.join(', ')}` }
    if (c.event && !c.event.some((e) => ctx.events.includes(e))) return { ta: 'நிகழ்வு நாளில் மட்டும்', en: `Only on event days: ${c.event.join(', ')}` }
    if (c.season && !c.season.includes(ctx.season)) return { ta: 'பருவம் பொருந்தவில்லை', en: `Season: ${c.season.join(', ')}` }
    if (c.flags) for (const f of c.flags) if (!this.flags.has(f)) return { ta: 'முந்தைய நிகழ்வு தேவை', en: 'Unlocks after an earlier story' }
    if (c.notFlags) for (const f of c.notFlags) if (this.flags.has(f)) return { ta: 'ஏற்கனவே நடந்தது', en: 'Already happened' }
    if (c.minFriendship) {
      const [a, b, v] = c.minFriendship
      if (ctx.friendship(a, b) < v) return { ta: 'நட்பு இன்னும் வளர வேண்டும்', en: 'Their friendship must grow first' }
    }
    if (c.memory && !ctx.hasMemory(c.memory[0], c.memory[1])) return { ta: 'நினைவு தேவை', en: 'Requires a remembered event' }
    if (c.daysSince) {
      const d = this.flags.get(c.daysSince[0])
      if (d === undefined || ctx.dayIndex - d < c.daysSince[1]) return { ta: 'சில நாட்கள் கழித்து', en: `Unlocks ${c.daysSince[1]} day(s) later` }
    }
    if (c.playerIn && !c.playerIn.includes(ctx.player)) return { ta: 'வேறு கதாபாத்திரம் தேவை', en: 'Play as another character' }
    return null
  }

  private playable(s: StoryDef, ctx: StoryEvalCtx): Bi | null {
    if (!s.repeatable && this.done.has(s.id)) return { ta: 'பார்த்தாகிவிட்டது', en: 'Already watched' }
    const lp = this.lastPlayed.get(s.id)
    if (s.repeatable && lp !== undefined && lp === ctx.dayIndex) return { ta: 'நாளை மீண்டும்', en: 'Again tomorrow' }
    return this.check(s.requires, ctx)
  }

  /** Best story to auto-play when the player arrives somewhere. */
  pickForLocation(locationId: string, ctx: StoryEvalCtx): StoryDef | null {
    const cands = this.stories.filter((s) => s.location.includes(locationId) && !this.playable(s, ctx))
    if (!cands.length) return null
    // Prefer stories featuring the player, then by priority
    cands.sort((a, b) => b.priority + (b.cast.includes(ctx.player) ? 2 : 0) - (a.priority + (a.cast.includes(ctx.player) ? 2 : 0)))
    return cands[0]
  }

  get(id: string) {
    return this.stories.find((s) => s.id === id)
  }

  statusList(ctx: StoryEvalCtx): StoryStatus[] {
    return this.stories.map((s) => {
      const reason = this.playable(s, ctx)
      return { id: s.id, title: s.title, category: s.category, synopsis: s.synopsis, location: s.location, cast: s.cast, available: !reason, reason, done: this.done.has(s.id), arc: s.arc }
    })
  }

  markPlayed(id: string, day: number) {
    this.done.add(id)
    this.lastPlayed.set(id, day)
    this.playCount++
  }

  /**
   * Advance arcs. Returns effects and news that became due this call.
   * Arcs start when their condition holds (e.g. heavy rain) and progress by game day.
   */
  updateArcs(ctx: StoryEvalCtx): { effects: WorldEffect[]; news: { arc: ArcDef; title: Bi; news: Bi }[] } {
    const effects: WorldEffect[] = []
    const news: { arc: ArcDef; title: Bi; news: Bi }[] = []
    for (const arc of this.arcs) {
      let st = this.arcStates.find((a) => a.id === arc.id)
      if (!st) {
        const w = arc.starts.anyWeather
        if ((w && !w.includes(ctx.weather)) || this.check(arc.starts, ctx)) continue
        st = { id: arc.id, startDay: ctx.dayIndex, stage: -1 }
        this.arcStates.push(st)
        this.setFlag(`arc:${arc.id}`, ctx.dayIndex)
      }
      const day = ctx.dayIndex - st.startDay
      while (st.stage + 1 < arc.stages.length && arc.stages[st.stage + 1].day <= day) {
        st.stage++
        const stage = arc.stages[st.stage]
        this.setFlag(stage.flag, ctx.dayIndex)
        effects.push(...stage.effects)
        news.push({ arc, title: stage.title, news: stage.news })
      }
    }
    return { effects, news }
  }

  /** Force-start an arc (story menu). */
  startArc(id: string, day: number) {
    if (this.arcStates.some((a) => a.id === id)) return false
    this.arcStates.push({ id, startDay: day, stage: -1 })
    this.setFlag(`arc:${id}`, day)
    return true
  }

  arcProgress() {
    return this.arcStates.map((s) => {
      const arc = this.arcs.find((a) => a.id === s.id)!
      return { id: s.id, title: arc.title, stage: s.stage, total: arc.stages.length, stages: arc.stages.map((x, i) => ({ title: x.title, reached: i <= s.stage })) }
    })
  }

  reset() {
    this.flags.clear()
    this.done.clear()
    this.lastPlayed.clear()
    this.arcStates = []
    this.playCount = 0
  }
}

function fmtH(h: number) {
  const hh = Math.floor(h) % 24
  const mm = Math.round((h % 1) * 60)
  const ap = hh < 12 ? 'AM' : 'PM'
  const h12 = hh % 12 === 0 ? 12 : hh % 12
  return `${h12}${mm ? ':' + String(mm).padStart(2, '0') : ''} ${ap}`
}

export type { Consequence }
