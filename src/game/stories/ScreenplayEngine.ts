import type { CharacterId, Tri, Bi, Expression } from '@/game/core/types'
import type { Action, Mark, CameraShot, ChoiceOption, Consequence, StoryDef } from './screenplayTypes'
import type { CharacterManager, CharacterState } from '@/game/characters/CharacterManager'
import type { Pathfinder } from '@/game/navigation/Pathfinding'
import { stepPath } from '@/game/navigation/MovementController'
import { SPEED } from '@/game/navigation/Pathfinding'

export interface SceneAnchor {
  x: number
  z: number
  /** Unit vector pointing from the stage toward the audience/camera side */
  ox: number
  oz: number
}

export interface StageWorld {
  chars: CharacterManager
  pf: Pathfinder
  applyConsequence(c: Consequence, cast: CharacterId[]): void
  sfx(id: string): void
}

const MARKS: Record<Mark, [number, number]> = {
  A: [-1.3, 0.2],
  B: [1.3, 0.2],
  C: [0, -1.1],
  D: [-2.6, -0.5],
  E: [2.6, -0.5],
  F: [-1.3, -2.2],
  G: [1.3, -2.2],
}

export interface ScreenplayView {
  storyId: string
  title: Bi
  playing: boolean
  paused: boolean
  done: boolean
  line: { speaker: CharacterId; text: Tri; progress: number } | null
  choice: { prompt: Tri; options: Tri[] } | null
  shot: { shot: CameraShot; on: CharacterId[]; since: number }
  titleCard: Bi | null
  fx: { id: string; t: number }[]
  cast: CharacterId[]
  index: number
  total: number
}

/**
 * Executes screenplay action lists: blocking moves, facing, animations, expressions, timed
 * dialogue, camera cuts, props, FX and branching choices. Runs on real time (pausable) and
 * directs characters by flagging them `directed` so autonomous AI yields.
 */
export class ScreenplayEngine {
  private world: StageWorld
  story: StoryDef | null = null
  private actions: Action[] = []
  private idx = 0
  private timer = 0
  private blocking: 'none' | 'walk' | 'line' | 'choice' | 'time' = 'none'
  private walkers = new Set<CharacterId>()
  private lineDur = 0
  private lineT = 0
  anchor: SceneAnchor = { x: 0, z: 0, ox: 0, oz: 1 }
  cast: CharacterId[] = []
  paused = false
  done = false
  private consequencesApplied = false
  private time = 0
  private chosen: number[] = []
  view: ScreenplayView | null = null
  onFinish: ((story: StoryDef, replayed: boolean) => void) | null = null
  private replayed = false
  private originalScript: Action[] = []

  constructor(world: StageWorld) {
    this.world = world
  }

  get active() {
    return !!this.story
  }

  play(story: StoryDef, script: Action[], anchor: SceneAnchor) {
    this.stop()
    this.story = story
    this.originalScript = script
    this.actions = script.slice()
    this.anchor = anchor
    this.cast = [...new Set(script.flatMap((a) => ('who' in a ? [a.who] : [])))]
    for (const id of this.cast) {
      const c = this.world.chars.get(id)
      c.directed = true
      c.action = null
      if (c.indoor) this.world.chars.exitBuilding(c)
      if (c.busPhase !== 'none' || c.path) this.world.chars.cancelTravel(c)
    }
    this.idx = 0
    this.blocking = 'none'
    this.paused = false
    this.done = false
    this.consequencesApplied = false
    this.replayed = false
    this.chosen = []
    this.time = 0
    this.view = { storyId: story.id, title: story.title, playing: true, paused: false, done: false, line: null, choice: null, shot: { shot: 'wide', on: this.cast, since: 0 }, titleCard: null, fx: [], cast: this.cast, index: 0, total: this.actions.length }
  }

  markPos(m: Mark) {
    const [lx, lz] = MARKS[m]
    const { ox, oz } = this.anchor
    // right vector (perpendicular to outward)
    const rx = -oz
    const rz = ox
    return { x: this.anchor.x + rx * lx + ox * lz, z: this.anchor.z + rz * lx + oz * lz }
  }

  private wing(i: number) {
    const side = i % 2 === 0 ? -1 : 1
    const { ox, oz } = this.anchor
    return { x: this.anchor.x + -oz * side * 9 + ox * 4, z: this.anchor.z + ox * side * 9 + oz * 4 }
  }

  private faceTarget(c: CharacterState, tx: number, tz: number) {
    c.yaw = Math.atan2(tx - c.x, tz - c.z)
  }

  private startWalk(c: CharacterState, to: { x: number; z: number }, fromWing: boolean, i: number) {
    const d = Math.hypot(c.x - to.x, c.z - to.z)
    if (fromWing || d > 32) {
      const w = this.wing(i)
      c.x = w.x
      c.z = w.z
    }
    const r = this.world.pf.route(c.x, c.z, to, 'walk')
    const direct = Math.hypot(c.x - to.x, c.z - to.z) < 12
    c.path = direct || !r ? [{ x: to.x, z: to.z }] : [...r.points.slice(1)]
    c.pathIdx = 0
    c.moving = true
    c.locationId = null
    this.walkers.add(c.id)
  }

  /** Per-frame. dt in real seconds. */
  update(dt: number) {
    if (!this.story || !this.view) return
    // Walkers always progress (even when paused? no — freeze everything when paused)
    if (this.paused) return
    this.time += dt
    for (const id of [...this.walkers]) {
      const c = this.world.chars.get(id)
      const arrived = stepPath(c, SPEED.walk * 1.9, dt)
      c.anim = 'walk'
      if (arrived || !c.path) {
        this.walkers.delete(id)
        c.path = null
        c.moving = false
        c.anim = 'idle'
        this.faceTarget(c, this.anchor.x, this.anchor.z)
      }
    }
    this.view.fx = this.view.fx.filter((f) => this.time - f.t < 4)
    if (this.view.titleCard && this.time > this.titleUntil) this.view.titleCard = null

    // Blocking states
    if (this.blocking === 'walk') {
      if (this.walkers.size) return
      this.blocking = 'none'
    } else if (this.blocking === 'time') {
      this.timer -= dt
      if (this.timer > 0) return
      this.blocking = 'none'
    } else if (this.blocking === 'line') {
      this.lineT += dt
      if (this.view.line) this.view.line.progress = Math.min(1, this.lineT / this.lineDur)
      if (this.lineT < this.lineDur) return
      this.endLine()
    } else if (this.blocking === 'choice') return

    // Execute actions until something blocks
    let guard = 0
    while (this.blocking === 'none' && this.idx < this.actions.length && guard++ < 50) {
      const a = this.actions[this.idx++]
      this.view.index = this.idx
      this.exec(a)
    }
    if (this.blocking === 'none' && this.idx >= this.actions.length && !this.walkers.size) this.finish()
  }

  private titleUntil = 0

  private exec(a: Action) {
    const chars = this.world.chars
    switch (a.t) {
      case 'enter':
      case 'walk': {
        const c = chars.get(a.who)
        const i = this.cast.indexOf(a.who)
        this.startWalk(c, this.markPos(a.mark), false, i)
        if (a.wait) this.blocking = 'walk'
        break
      }
      case 'face': {
        const c = chars.get(a.who)
        if (a.target === 'camera') this.faceTarget(c, c.x + this.anchor.ox, c.z + this.anchor.oz)
        else {
          const t = chars.get(a.target)
          this.faceTarget(c, t.x, t.z)
        }
        break
      }
      case 'anim': {
        const c = chars.get(a.who)
        c.animOverride = { state: a.state, time: a.seconds ?? 1.6 }
        if (a.wait) {
          this.blocking = 'time'
          this.timer = a.seconds ?? 1.6
        }
        break
      }
      case 'expr':
        chars.get(a.who).expression = a.expr
        break
      case 'say': {
        const c = chars.get(a.who)
        const listener = a.to ? chars.get(a.to) : this.nearestCastTo(c)
        if (listener) {
          this.faceTarget(c, listener.x, listener.z)
          this.faceTarget(listener, c.x, c.z)
          if (!listener.animOverride) listener.anim = 'listen'
        }
        c.animOverride = { state: a.anim ?? 'talk', time: 99 }
        c.expression = (a.expr ?? 'neutral') as Expression
        this.lineDur = Math.min(7.5, Math.max(2.6, 1.4 + a.line.en.length * 0.05))
        this.lineT = 0
        this.view!.line = { speaker: a.who, text: a.line, progress: 0 }
        c.speech = { text: { ta: a.line.ta, en: a.line.en }, until: this.time + this.lineDur }
        this.speaking = c
        this.blocking = 'line'
        this.world.sfx('blip')
        break
      }
      case 'camera':
        this.view!.shot = { shot: a.shot, on: a.on ?? this.cast, since: this.time }
        break
      case 'wait':
        this.blocking = 'time'
        this.timer = a.seconds
        break
      case 'prop': {
        const c = chars.get(a.who)
        c.props[a.prop] = a.on
        break
      }
      case 'choice':
        this.view!.choice = { prompt: a.prompt, options: a.options.map((o) => o.label) }
        this.pendingChoice = a.options
        this.blocking = 'choice'
        break
      case 'leave': {
        const c = chars.get(a.who)
        c.directed = false
        this.cast = this.cast.filter((x) => x !== a.who)
        break
      }
      case 'sfx':
        this.world.sfx(a.id)
        break
      case 'fx':
        this.view!.fx.push({ id: a.id, t: this.time })
        if (a.id === 'flash') this.world.sfx('thunder')
        break
      case 'title':
        this.view!.titleCard = a.text
        this.titleUntil = this.time + 2.6
        break
    }
  }

  private speaking: CharacterState | null = null
  private pendingChoice: ChoiceOption[] | null = null

  private nearestCastTo(c: CharacterState) {
    let best: CharacterState | null = null
    let bd = Infinity
    for (const id of this.cast) {
      if (id === c.id) continue
      const o = this.world.chars.get(id)
      const d = (o.x - c.x) ** 2 + (o.z - c.z) ** 2
      if (d < bd) {
        bd = d
        best = o
      }
    }
    return best
  }

  private endLine() {
    if (this.speaking) {
      this.speaking.animOverride = null
      this.speaking.speech = { text: null, until: 0 }
      this.speaking.expression = this.speaking.expression === 'neutral' ? 'neutral' : this.speaking.expression
    }
    this.speaking = null
    if (this.view) this.view.line = null
    this.blocking = 'none'
  }

  /** Skip the current line (or a wait). */
  next() {
    if (this.blocking === 'line') this.endLine()
    else if (this.blocking === 'time') this.timer = 0
  }

  choose(i: number) {
    if (this.blocking !== 'choice' || !this.pendingChoice) return
    const opt = this.pendingChoice[i] ?? this.pendingChoice[0]
    this.chosen.push(i)
    if (opt.effects && !this.consequencesApplied) this.world.applyConsequence(opt.effects, this.cast)
    if (opt.then) this.actions.splice(this.idx, 0, ...opt.then)
    if (this.view) {
      this.view.choice = null
      this.view.total = this.actions.length
    }
    this.pendingChoice = null
    this.blocking = 'none'
  }

  setPaused(p: boolean) {
    this.paused = p
    if (this.view) this.view.paused = p
  }

  /** Jump to the end: auto-pick first option of any pending/remaining choices, apply consequences. */
  skip() {
    if (!this.story) return
    let guard = 0
    while (!this.done && guard++ < 400) {
      if (this.blocking === 'choice') this.choose(0)
      if (this.blocking === 'line') this.endLine()
      if (this.blocking === 'time') this.blocking = 'none'
      if (this.blocking === 'walk') this.blocking = 'none'
      if (this.idx >= this.actions.length) break
      const a = this.actions[this.idx++]
      if (a.t === 'sfx' || a.t === 'fx' || a.t === 'title') continue
      this.exec(a)
    }
    // Snap walkers to their marks
    for (const id of this.walkers) {
      const c = this.world.chars.get(id)
      if (c.path && c.path.length) {
        const last = c.path[c.path.length - 1]
        c.x = last.x
        c.z = last.z
      }
      c.path = null
      c.moving = false
      this.faceTarget(c, this.anchor.x, this.anchor.z)
    }
    this.walkers.clear()
    this.endLine()
    this.finish()
  }

  replay() {
    if (!this.story) return
    const story = this.story
    const applied = this.consequencesApplied || this.done
    const script = this.originalScript
    const anchor = this.anchor
    this.play(story, script, anchor)
    this.consequencesApplied = applied
    this.replayed = true
  }

  private finish() {
    if (!this.story || this.done) return
    this.done = true
    if (this.view) {
      this.view.done = true
      this.view.line = null
    }
    if (!this.consequencesApplied && this.story.consequences) this.world.applyConsequence(this.story.consequences, this.cast)
    const wasReplay = this.replayed || this.consequencesApplied
    this.consequencesApplied = true
    for (const id of this.cast) {
      const c = this.world.chars.get(id)
      c.animOverride = null
      c.props.cup = false
      c.props.bat = false
    }
    this.onFinish?.(this.story, wasReplay)
  }

  /** Close the scene and hand characters back to the simulation. */
  stop() {
    for (const id of this.cast) {
      const c = this.world.chars.get(id)
      c.directed = false
      c.animOverride = null
      c.speech = { text: null, until: 0 }
      c.expression = 'neutral'
      c.path = null
      c.moving = false
      c.scheduleKey = ''
    }
    this.walkers.clear()
    this.story = null
    this.view = null
    this.cast = []
    this.actions = []
    this.pendingChoice = null
    this.speaking = null
  }

  get choices() {
    return this.chosen
  }
}
