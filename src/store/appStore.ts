import { create } from 'zustand'
import type { CharacterId, Lang, QualityLevel } from '@/game/core/types'
import type { HudSnapshot } from '@/game/session/hudSnapshot'

export type Screen = 'intro' | 'select' | 'profile' | 'city'
export type Panel = 'none' | 'map' | 'stories' | 'people' | 'calendar' | 'settings' | 'characters' | 'memories' | 'actions'

export interface AudioSettings {
  enabled: boolean
  master: number
  music: number
  ambience: number
  sfx: number
  voice: number
}

interface AppState {
  screen: Screen
  selected: CharacterId | null
  dialogueLang: Lang
  quality: QualityLevel
  autoQuality: boolean
  showPerf: boolean
  reducedMotion: boolean
  simplifiedUI: boolean
  audio: AudioSettings
  panel: Panel
  mapTarget: string | null
  hud: HudSnapshot | null
  sessionId: number
  webgl: boolean
  /** Static city geometry built and on screen */
  cityReady: boolean
  setScreen: (s: Screen) => void
  select: (id: CharacterId | null) => void
  setPanel: (p: Panel) => void
  set: (p: Partial<AppState>) => void
  setAudio: (p: Partial<AudioSettings>) => void
}

const prefersReduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export const useApp = create<AppState>((set) => ({
  screen: 'intro',
  selected: null,
  dialogueLang: 'ta',
  quality: 'medium',
  autoQuality: true,
  showPerf: typeof window !== 'undefined' && /[?&]perf\b/.test(window.location.search),
  reducedMotion: !!prefersReduced,
  simplifiedUI: false,
  audio: { enabled: false, master: 0.8, music: 0.5, ambience: 0.7, sfx: 0.8, voice: 0.6 },
  panel: 'none',
  mapTarget: null,
  hud: null,
  sessionId: 0,
  webgl: true,
  cityReady: false,
  setScreen: (screen) => set({ screen }),
  select: (selected) => set({ selected }),
  setPanel: (panel) => set({ panel }),
  set: (p) => set(p),
  setAudio: (p) => set((s) => ({ audio: { ...s.audio, ...p } })),
}))
