import type { AudioSettings } from '@/store/appStore'

export interface AmbienceState {
  rain: number
  wind: number
  traffic: number
  market: number
  birds: number
  festival: number
  night: number
  thunder?: boolean
}

/**
 * Fully procedural WebAudio sound design (no audio files): noise-based ambience layers,
 * synthesized SFX and a gentle Mohanam-raga music loop over a tanpura drone. Created only after a
 * user gesture (no autoplay) and disposed with the session.
 */
export class AudioManager {
  ctx: AudioContext | null = null
  private master!: GainNode
  private buses!: { music: GainNode; ambience: GainNode; sfx: GainNode; voice: GainNode }
  private layers: Record<string, GainNode> = {}
  private noiseWhite!: AudioBuffer
  private noiseBrown!: AudioBuffer
  private sources: AudioScheduledSourceNode[] = []
  private timers: number[] = []
  private amb: AmbienceState = { rain: 0, wind: 0, traffic: 0, market: 0, birds: 0, festival: 0, night: 0 }
  private musicOn = false
  private noteIdx = 0

  get ready() {
    return !!this.ctx
  }

  async start(settings: AudioSettings) {
    if (this.ctx) {
      await this.ctx.resume()
      this.apply(settings)
      return
    }
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext
    if (!AC) return
    const ctx = new AC()
    this.ctx = ctx
    this.master = ctx.createGain()
    this.master.connect(ctx.destination)
    const bus = () => {
      const g = ctx.createGain()
      g.connect(this.master)
      return g
    }
    this.buses = { music: bus(), ambience: bus(), sfx: bus(), voice: bus() }
    this.noiseWhite = this.makeNoise(false)
    this.noiseBrown = this.makeNoise(true)
    this.layers.traffic = this.loopNoise(this.noiseBrown, 'lowpass', 380, 0.7)
    this.layers.rain = this.loopNoise(this.noiseWhite, 'bandpass', 2600, 0.6)
    this.layers.wind = this.loopNoise(this.noiseBrown, 'bandpass', 500, 1.5, true)
    this.layers.market = this.loopNoise(this.noiseWhite, 'bandpass', 700, 3, false, 3.3)
    this.layers.drone = this.drone()
    this.apply(settings)
    this.timers.push(window.setInterval(() => this.birdTick(), 900))
    this.timers.push(window.setInterval(() => this.festivalTick(), 330))
    this.timers.push(window.setInterval(() => this.musicTick(), 640))
    this.musicOn = true
  }

  private makeNoise(brown: boolean) {
    const ctx = this.ctx!
    const len = ctx.sampleRate * 3
    const buf = ctx.createBuffer(1, len, ctx.sampleRate)
    const d = buf.getChannelData(0)
    let last = 0
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1
      if (brown) {
        last = (last + 0.02 * w) / 1.02
        d[i] = last * 3.5
      } else d[i] = w
    }
    return buf
  }

  private loopNoise(buf: AudioBuffer, type: BiquadFilterType, freq: number, q: number, lfo = false, am = 0) {
    const ctx = this.ctx!
    const src = ctx.createBufferSource()
    src.buffer = buf
    src.loop = true
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    f.Q.value = q
    const g = ctx.createGain()
    g.gain.value = 0
    src.connect(f).connect(g).connect(this.buses.ambience)
    if (lfo) {
      const o = ctx.createOscillator()
      o.frequency.value = 0.15
      const og = ctx.createGain()
      og.gain.value = 250
      o.connect(og).connect(f.frequency)
      o.start()
      this.sources.push(o)
    }
    if (am) {
      const o = ctx.createOscillator()
      o.frequency.value = am
      const og = ctx.createGain()
      og.gain.value = 0.35
      const amp = ctx.createGain()
      amp.gain.value = 0.65
      g.disconnect()
      g.connect(amp).connect(this.buses.ambience)
      o.connect(og).connect(amp.gain)
      o.start()
      this.sources.push(o)
    }
    src.start()
    this.sources.push(src)
    return g
  }

  private drone() {
    const ctx = this.ctx!
    const g = ctx.createGain()
    g.gain.value = 0.0
    const f = ctx.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 900
    f.connect(g).connect(this.buses.music)
    for (const [hz, gain] of [[130.81, 0.18], [196, 0.12], [261.63, 0.1], [130.81 * 1.003, 0.08]] as const) {
      const o = ctx.createOscillator()
      o.type = 'sawtooth'
      o.frequency.value = hz
      const og = ctx.createGain()
      og.gain.value = gain
      o.connect(og).connect(f)
      o.start()
      this.sources.push(o)
    }
    return g
  }

  apply(s: AudioSettings) {
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.master.gain.setTargetAtTime(s.enabled ? s.master : 0, t, 0.1)
    this.buses.music.gain.setTargetAtTime(s.music, t, 0.1)
    this.buses.ambience.gain.setTargetAtTime(s.ambience, t, 0.1)
    this.buses.sfx.gain.setTargetAtTime(s.sfx, t, 0.1)
    this.buses.voice.gain.setTargetAtTime(s.voice, t, 0.1)
    if (s.enabled) this.ctx.resume()
  }

  setAmbience(a: AmbienceState) {
    this.amb = a
    if (!this.ctx) return
    const t = this.ctx.currentTime
    this.layers.traffic.gain.setTargetAtTime(0.05 + a.traffic * 0.25, t, 0.5)
    this.layers.rain.gain.setTargetAtTime(a.rain * 0.5, t, 0.6)
    this.layers.wind.gain.setTargetAtTime(a.wind * 0.35, t, 0.8)
    this.layers.market.gain.setTargetAtTime(a.market * 0.12, t, 0.6)
    this.layers.drone.gain.setTargetAtTime(this.musicOn ? 0.06 : 0, t, 1)
  }

  private env(g: GainNode, peak: number, a: number, d: number) {
    const t = this.ctx!.currentTime
    g.gain.setValueAtTime(0.0001, t)
    g.gain.exponentialRampToValueAtTime(peak, t + a)
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d)
  }

  private tone(freq: number, type: OscillatorType, peak: number, a: number, d: number, bus: GainNode, glide?: number) {
    const ctx = this.ctx!
    const o = ctx.createOscillator()
    o.type = type
    o.frequency.value = freq
    if (glide) o.frequency.exponentialRampToValueAtTime(glide, ctx.currentTime + a + d)
    const g = ctx.createGain()
    o.connect(g).connect(bus)
    this.env(g, peak, a, d)
    o.start()
    o.stop(ctx.currentTime + a + d + 0.05)
  }

  private burst(buf: AudioBuffer, type: BiquadFilterType, freq: number, peak: number, a: number, d: number, bus: GainNode) {
    const ctx = this.ctx!
    const s = ctx.createBufferSource()
    s.buffer = buf
    const f = ctx.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    const g = ctx.createGain()
    s.connect(f).connect(g).connect(bus)
    this.env(g, peak, a, d)
    s.start(0, Math.random() * 2)
    s.stop(ctx.currentTime + a + d + 0.05)
  }

  sfx(id: string, pitch = 1) {
    if (!this.ctx || this.ctx.state !== 'running') return
    const b = this.buses.sfx
    switch (id) {
      case 'horn':
        this.tone(420, 'square', 0.08, 0.01, 0.25, b)
        this.tone(530, 'square', 0.06, 0.01, 0.25, b)
        break
      case 'bell':
        for (const [f, p] of [[880, 0.12], [1760, 0.05], [2640, 0.03], [1320, 0.04]] as const) this.tone(f, 'sine', p, 0.005, 2.5, b)
        break
      case 'thunder':
        this.burst(this.noiseBrown, 'lowpass', 220, 0.9, 0.05, 3.2, b)
        break
      case 'cheer':
        this.burst(this.noiseWhite, 'bandpass', 1200, 0.25, 0.3, 1.6, b)
        break
      case 'pour':
        this.burst(this.noiseWhite, 'bandpass', 3000, 0.12, 0.1, 1.4, b)
        break
      case 'whistle':
        this.tone(2600, 'sine', 0.12, 0.01, 0.18, b)
        setTimeout(() => this.ready && this.tone(2900, 'sine', 0.12, 0.01, 0.3, b), 200)
        break
      case 'drum':
        for (let i = 0; i < 6; i++) setTimeout(() => this.ready && this.drumHit(i % 3 === 0), i * 160)
        break
      case 'firecracker':
        for (let i = 0; i < 8; i++) setTimeout(() => this.ready && this.burst(this.noiseWhite, 'highpass', 900, 0.4, 0.002, 0.08, b), i * 70 + Math.random() * 60)
        break
      case 'blip':
        this.tone(520 * pitch, 'triangle', 0.05, 0.005, 0.08, this.buses.voice)
        break
      case 'step':
        this.burst(this.noiseWhite, 'lowpass', 900, 0.05, 0.003, 0.07, b)
        break
      case 'click':
        this.tone(900, 'sine', 0.05, 0.002, 0.05, b)
        break
    }
  }

  private drumHit(low: boolean) {
    const b = this.buses.sfx
    this.tone(low ? 90 : 180, 'sine', 0.35, 0.002, 0.25, b, low ? 55 : 120)
    this.burst(this.noiseWhite, 'bandpass', low ? 400 : 1800, 0.12, 0.002, 0.08, b)
  }

  private birdTick() {
    if (!this.ctx || this.ctx.state !== 'running') return
    if (Math.random() > this.amb.birds * 0.55) return
    const base = 2400 + Math.random() * 1600
    for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) setTimeout(() => this.ready && this.tone(base, 'sine', 0.035, 0.01, 0.09, this.buses.ambience, base * 1.25), i * 110)
  }

  private festBeat = 0
  private festivalTick() {
    if (!this.ctx || this.ctx.state !== 'running' || this.amb.festival < 0.05) return
    this.festBeat++
    const pattern = [1, 0, 1, 1, 0, 1, 0, 1]
    if (pattern[this.festBeat % 8]) {
      const low = this.festBeat % 4 === 0
      const b = this.buses.ambience
      this.tone(low ? 85 : 170, 'sine', 0.22 * this.amb.festival, 0.002, 0.22, b, low ? 55 : 110)
    }
    if (this.festBeat % 2 === 0 && Math.random() < 0.7) {
      // nadaswaram-like reed: Mohanam notes on a nasal sawtooth
      const notes = [523.25, 587.33, 659.25, 783.99, 880, 1046.5]
      const n = notes[Math.floor(Math.random() * notes.length)]
      const ctx = this.ctx
      const o = ctx.createOscillator()
      o.type = 'sawtooth'
      o.frequency.value = n
      const f = ctx.createBiquadFilter()
      f.type = 'bandpass'
      f.frequency.value = n * 2
      f.Q.value = 2
      const g = ctx.createGain()
      o.connect(f).connect(g).connect(this.buses.ambience)
      this.env(g, 0.05 * this.amb.festival, 0.04, 0.55)
      o.start()
      o.stop(ctx.currentTime + 0.65)
    }
  }

  private musicTick() {
    if (!this.ctx || this.ctx.state !== 'running' || !this.musicOn) return
    // Mohanam: S R2 G3 P D2 — gentle random walk
    const scale = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25]
    if (Math.random() < 0.25) return
    this.noteIdx = Math.max(0, Math.min(scale.length - 1, this.noteIdx + Math.floor(Math.random() * 5) - 2))
    const f = scale[this.noteIdx] * (this.amb.night > 0.5 ? 0.5 : 1)
    this.tone(f, 'triangle', 0.06, 0.02, 1.1, this.buses.music)
    if (Math.random() < 0.3) this.tone(f * 1.5, 'sine', 0.02, 0.02, 0.9, this.buses.music)
  }

  setMusic(on: boolean) {
    this.musicOn = on
  }

  dispose() {
    for (const t of this.timers) clearInterval(t)
    this.timers = []
    for (const s of this.sources) {
      try {
        s.stop()
      } catch {
        /* already stopped */
      }
    }
    this.sources = []
    this.ctx?.close()
    this.ctx = null
  }
}

/** One audio engine per page; it holds no simulation state. */
export const audio = new AudioManager()
