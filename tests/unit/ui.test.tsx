import { describe, expect, it, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, act } from '@testing-library/react'
import type { ReactNode } from 'react'
import { useApp } from '@/store/appStore'
import { SessionProvider, useSession } from '@/game/session/SessionManager'
import { buildHud, nextScheduleEntry } from '@/game/session/hudSnapshot'
import { WorldManager } from '@/game/world/WorldManager'
import { CHARACTERS } from '@/game/characters/characterDefinitions'

// WebGL-backed components are replaced: jsdom has no GPU. The simulation itself is real.
vi.mock('@/components/three/IntroDiorama', () => ({ IntroDiorama: () => <div data-testid="diorama" /> }))
vi.mock('@/components/three/CharacterPreview', () => ({ CharacterPreview: () => <div data-testid="character-preview" /> }))
vi.mock('@/components/three/portraits', () => ({ getPortraits: () => ({}) }))

import { IntroScreen } from '@/ui/screens/IntroScreen'
import { CharacterSelect } from '@/ui/screens/CharacterSelect'
import { TopBar } from '@/ui/hud/TopBar'
import { MapPanel } from '@/ui/hud/MapPanel'
import { StoryOverlay } from '@/ui/hud/StoryOverlay'
import { CharactersPanel } from '@/ui/hud/panels/CharactersPanel'

const initial = useApp.getState()
beforeEach(() => useApp.setState({ ...initial, screen: 'intro', hud: null, selected: null, panel: 'none', mapTarget: null, dialogueLang: 'en' }, true))

/** Exposes the session API to the test body. */
let api: ReturnType<typeof useSession> | null = null
function Grab({ children }: { children?: ReactNode }) {
  api = useSession()
  return <>{children}</>
}
function withSession(ui: ReactNode) {
  return render(
    <SessionProvider>
      <Grab>{ui}</Grab>
    </SessionProvider>,
  )
}
/** Start a deterministic world inside the provider and select a character. */
function startWorld(id: (typeof CHARACTERS)[number]['id'] = 'arun') {
  let w!: WorldManager
  act(() => {
    w = api!.start()
    w.selectCharacter(id)
    api!.publishNow()
  })
  return w
}

describe('Intro screen', () => {
  it('shows the title, refresh notice and moves to character selection', () => {
    withSession(<IntroScreen />)
    expect(screen.getByText('TOONOPOLIS')).toBeInTheDocument()
    expect(screen.getByText(/Refreshing the page starts a brand-new world/)).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('start-exploring'))
    expect(useApp.getState().screen).toBe('select')
  })

  it('opens the About dialog', () => {
    withSession(<IntroScreen />)
    fireEvent.click(screen.getByLabelText('About Toonopolis'))
    expect(screen.getByRole('dialog')).toHaveTextContent('Session-only world')
  })
})

describe('Character selection', () => {
  it('lists all ten canonical characters', () => {
    withSession(<CharacterSelect />)
    for (const c of CHARACTERS) expect(screen.getByTestId(`char-card-${c.id}`)).toBeInTheDocument()
    expect(CHARACTERS.map((c) => c.name.en)).toEqual(['Arun', 'Priya', 'Raju', 'Meena', 'Murugan', 'Kavitha', 'Raman', 'Divya', 'Bala', 'Lakshmi'])
  })

  it('entering the city starts a session and takes control of the chosen character', () => {
    withSession(<CharacterSelect />)
    fireEvent.click(screen.getByTestId('char-card-kavitha'))
    fireEvent.click(screen.getByTestId('enter-city-quick'))
    expect(useApp.getState().screen).toBe('city')
    expect(api!.world()?.playerId).toBe('kavitha')
    expect(useApp.getState().hud?.player?.id).toBe('kavitha')
  })
})

describe('City HUD', () => {
  it('top bar shows the shared clock and changes speed', () => {
    withSession(<TopBar compact={false} />)
    const w = startWorld()
    expect(screen.getByTestId('clock')).toHaveTextContent(useApp.getState().hud!.clock.time)
    fireEvent.click(screen.getByTestId('speed-4'))
    expect(w.clock.speed).toBe(4)
    fireEvent.click(screen.getByTestId('speed-0'))
    expect(w.clock.speed).toBe(0)
  })

  it('map previews a route with an ETA and starts travel', () => {
    withSession(<MapPanel />)
    const w = startWorld('arun')
    act(() => useApp.setState({ mapTarget: 'hospital' }))
    expect(screen.getByTestId('route-eta')).toHaveTextContent(/min/)
    fireEvent.click(screen.getByTestId('mode-bus'))
    expect(screen.getByTestId('route-eta')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('go-button'))
    expect(w.controlMode).toBe('travel')
    expect(w.player?.destination).toBe('hospital')
    expect(useApp.getState().panel).toBe('none')
  })

  it('switching character keeps the same world (clock, weather, relationships)', () => {
    withSession(<CharactersPanel />)
    const w = startWorld('arun')
    act(() => {
      w.setSpeed(8)
      for (let i = 0; i < 60; i++) w.update(1 / 30)
      api!.publishNow()
    })
    const minutes = w.clock.totalMinutes
    const seed = w.seed
    w.relationships.adjust('arun', 'bala', { friendship: 7 })
    const fr = w.relationships.get('arun', 'bala').friendship
    fireEvent.click(screen.getByTestId('switch-priya'))
    expect(api!.world()).toBe(w)
    expect(w.playerId).toBe('priya')
    expect(w.seed).toBe(seed)
    expect(w.clock.totalMinutes).toBeGreaterThanOrEqual(minutes)
    expect(w.relationships.get('arun', 'bala').friendship).toBe(fr)
  })

  it('story overlay plays dialogue, skips to the end and continues back to free roam', () => {
    withSession(<StoryOverlay />)
    const w = startWorld('arun')
    act(() => {
      w.playStory('morning_tea')
      for (let i = 0; i < 240; i++) w.update(1 / 30)
      api!.publishNow()
    })
    expect(screen.getByTestId('story-overlay')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('scene-skip'))
    act(() => api!.publishNow())
    expect(screen.getByTestId('scene-done')).toBeInTheDocument()
    fireEvent.click(screen.getByTestId('scene-continue'))
    expect(w.screenplay.active).toBe(false)
    expect(w.controlMode).toBe('free')
  })
})

describe('Session model', () => {
  it('never writes to browser storage', () => {
    const ls = vi.spyOn(Storage.prototype, 'setItem')
    const idb = globalThis.indexedDB ? vi.spyOn(globalThis.indexedDB, 'open') : null
    withSession(<TopBar compact />)
    const w = startWorld('raju')
    act(() => {
      w.setSpeed(8)
      for (let i = 0; i < 120; i++) w.update(1 / 30)
      w.travelTo('market', 'auto')
      api!.publishNow()
    })
    expect(ls).not.toHaveBeenCalled()
    if (idb) expect(idb).not.toHaveBeenCalled()
    expect(document.cookie).toBe('')
    expect(localStorage.length).toBe(0)
    expect(sessionStorage.length).toBe(0)
  })

  it('ending the session discards the world; a new session starts fresh', () => {
    withSession(<TopBar compact />)
    const w1 = startWorld('arun')
    act(() => {
      w1.skipHours(5)
      api!.end()
    })
    expect(api!.world()).toBeNull()
    expect(useApp.getState().hud).toBeNull()
    const w2 = startWorld('arun')
    expect(w2).not.toBe(w1)
    expect(w1.disposed).toBe(true)
    expect(w2.memory.history.length).toBe(1)
  })
})

describe('HUD snapshot', () => {
  it('next schedule entry is always in the future (or tomorrow’s first)', () => {
    const sched = CHARACTERS[0].schedule
    const e = nextScheduleEntry(sched, 7.2)
    expect(e.at).toBeGreaterThan(7.2)
    expect(nextScheduleEntry(sched, 23.99)).toBe(sched[0])
  })

  it('serialises a full world snapshot', () => {
    const w = new WorldManager({ seed: 7, startDate: new Date('2026-12-09T00:00:00Z'), startHour: 9, npcCount: 20, vehicleCount: 8 })
    w.selectCharacter('meena')
    const h = buildHud(w)
    expect(h.player?.id).toBe('meena')
    expect(h.characters).toHaveLength(10)
    expect(h.clock.tamilMonth.en).toBe('Karthigai')
    expect(h.stories.length).toBeGreaterThan(20)
    w.dispose()
  })
})
