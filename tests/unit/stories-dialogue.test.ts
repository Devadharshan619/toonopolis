import { StoryEngine, type StoryEvalCtx } from '@/game/stories/StoryEngine'
import { DialogueEngine, addressName, honorific } from '@/game/stories/DialogueEngine'
import { ALL_STORIES } from '@/game/stories/storyLibrary'
import { RelationshipEngine } from '@/game/characters/RelationshipEngine'
import { MemoryManager } from '@/game/characters/MemoryManager'
import { Rng } from '@/utils/rng'

const ctx = (o: Partial<StoryEvalCtx> = {}): StoryEvalCtx => ({ weather: 'sunny', hour: 9, dayIndex: 0, season: 'munpani', festivals: [], events: [], player: 'arun', friendship: () => 50, hasMemory: () => false, ...o })

describe('StoryEngine', () => {
  it('every story builds a valid script for every player', () => {
    const ids = ['arun', 'priya', 'raju', 'meena', 'murugan', 'kavitha', 'raman', 'divya', 'bala', 'lakshmi'] as const
    for (const s of ALL_STORIES)
      for (const p of ids) {
        const script = s.script({ player: p })
        expect(script.length, s.id).toBeGreaterThan(2)
        for (const a of script) if (a.t === 'say') expect(a.line.ta.length * a.line.tg.length * a.line.en.length).toBeGreaterThan(0)
      }
  })
  it('gates stories on weather, time and festivals', () => {
    const se = new StoryEngine()
    expect(se.pickForLocation('teashop', ctx({ weather: 'heavyRain', hour: 10 }))!.id).toBe('rain_pakoda')
    expect(se.pickForLocation('temple', ctx({ festivals: ['margazhi'], hour: 6 }))!.id).toBe('margazhi_kolam')
    expect(se.pickForLocation('temple', ctx({ festivals: [], hour: 6 }))!.id).toBe('temple_morning')
    const list = se.statusList(ctx())
    expect(list.find((s) => s.id === 'pongal_celebration')!.available).toBe(false)
  })
  it('handles prerequisites with flags and days-since', () => {
    const se = new StoryEngine()
    expect(se.statusList(ctx({ hour: 6 })).find((s) => s.id === 'bicycle_solved')!.available).toBe(false)
    se.setFlag('bike_clue', 0)
    expect(se.statusList(ctx({ hour: 6, dayIndex: 0 })).find((s) => s.id === 'bicycle_solved')!.available).toBe(false)
    expect(se.statusList(ctx({ hour: 6, dayIndex: 1 })).find((s) => s.id === 'bicycle_solved')!.available).toBe(true)
  })
  it('non-repeatable stories do not replay', () => {
    const se = new StoryEngine()
    se.markPlayed('aunty_alliance', 0)
    expect(se.statusList(ctx({ hour: 12 })).find((s) => s.id === 'aunty_alliance')!.available).toBe(false)
  })
})

describe('DialogueEngine', () => {
  it('uses Tamil kinship honorifics', () => {
    expect(honorific('murugan', 'arun')).toBe('தம்பி')
    expect(honorific('arun', 'murugan')).toBe('அண்ணா')
    expect(addressName('arun', 'raman', 'ta')).toBe('ராமன் தாத்தா')
    expect(addressName('arun', 'murugan', 'tg')).toBe('Murugan anna')
    expect(addressName('meena', 'raman', 'en')).toBe('Appa')
  })
  it('generates distinct, trilingual conversations', () => {
    const de = new DialogueEngine(1)
    const lines = de.conversation('murugan', 'arun', { weather: 'heavyRain', festival: null, hour: 9, place: { ta: 'டீக்கடை', en: 'tea stall' }, rng: new Rng(3) })
    expect(lines.length).toBeGreaterThanOrEqual(5)
    for (const l of lines) {
      expect(l.text.ta).toMatch(/[஀-௿]/)
      expect(l.text.en).not.toMatch(/[஀-௿]/)
      expect(l.text.ta).not.toContain('{')
    }
    const raju = new DialogueEngine(1).topic('raju')
    const meena = new DialogueEngine(1).topic('meena')
    expect(raju.en).not.toBe(meena.en)
  })
})

describe('Relationships & memory', () => {
  it('evolves relationship types through interactions', () => {
    const r = new RelationshipEngine()
    expect(r.get('bala', 'divya').type).toBe('rival')
    r.adjust('bala', 'divya', { friendship: 50 })
    expect(r.get('bala', 'divya').type).toBe('friend')
    r.adjust('priya', 'bala', { romance: 45 })
    expect(r.get('priya', 'bala').type).toBe('romantic')
  })
  it('keeps bounded session memories', () => {
    const m = new MemoryManager()
    for (let i = 0; i < 100; i++) m.remember('arun', { at: i, date: '2026-12-09', text: { ta: 'x', en: 'x' }, tags: [i === 99 ? 'last' : 't'], importance: 1, with: [] })
    expect(m.recall('arun').length).toBeLessThanOrEqual(MemoryManager.PER_CHARACTER)
    expect(m.has('arun', 'last')).toBe(true)
    m.clear()
    expect(m.count()).toBe(0)
  })
})
