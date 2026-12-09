import type { CharacterId, Bi } from '@/game/core/types'
import { CHARACTER_IDS } from './characterDefinitions'
import { clamp } from '@/utils/math'

export type RelType = 'family' | 'friend' | 'professional' | 'romantic' | 'rival' | 'neighbour' | 'acquaintance'

export interface Relationship {
  a: CharacterId
  b: CharacterId
  type: RelType
  /** -100..100 */
  friendship: number
  /** 0..100 */
  trust: number
  /** 0..100 */
  romance: number
  label: Bi
  interactions: number
}

export const REL_LABEL: Record<RelType, Bi> = {
  family: { ta: 'குடும்பம்', en: 'Family' },
  friend: { ta: 'நட்பு', en: 'Friend' },
  professional: { ta: 'தொழில்', en: 'Professional' },
  romantic: { ta: 'காதல்', en: 'Romantic' },
  rival: { ta: 'போட்டி', en: 'Rival' },
  neighbour: { ta: 'அக்கம்பக்கம்', en: 'Neighbour' },
  acquaintance: { ta: 'அறிமுகம்', en: 'Acquaintance' },
}

type Seed = [CharacterId, CharacterId, RelType, number, number, number, string, string]

/** Canonical starting relationships. Everything else starts as acquaintance. */
const SEEDS: Seed[] = [
  ['raman', 'meena', 'family', 85, 90, 0, 'அப்பா – மகள்', 'Father & daughter'],
  ['lakshmi', 'priya', 'family', 70, 75, 0, 'அத்தை – மருமகள்', 'Aunt & niece'],
  ['kavitha', 'divya', 'friend', 80, 85, 0, 'பள்ளித் தோழிகள்', 'School best friends'],
  ['raju', 'murugan', 'friend', 70, 70, 0, 'டீக்கடை நண்பர்கள்', 'Tea-stall buddies'],
  ['arun', 'murugan', 'neighbour', 55, 60, 0, '"தம்பி" வாடிக்கையாளர்', 'Regular customer'],
  ['arun', 'bala', 'friend', 65, 60, 0, 'கிரிக்கெட் நண்பர்கள்', 'Cricket teammates'],
  ['arun', 'meena', 'professional', 35, 65, 0, 'முன்னாள் மாணவர் – ஆசிரியை', 'Former student & teacher'],
  ['bala', 'divya', 'rival', -10, 30, 0, 'அபராத "நண்பர்கள்"', 'Fine-ticket nemesis'],
  ['bala', 'priya', 'acquaintance', 20, 35, 12, 'டெலிவரி வாடிக்கையாளர்', 'Delivery regular'],
  ['raju', 'bala', 'rival', 5, 40, 0, 'சாலைப் போட்டி', 'Road rivals'],
  ['lakshmi', 'murugan', 'friend', 60, 55, 0, 'செய்தி கூட்டாளிகள்', 'Gossip partners'],
  ['raman', 'murugan', 'neighbour', 50, 65, 0, 'தினசரி வாடிக்கையாளர்', 'Daily newspaper regular'],
  ['kavitha', 'raman', 'professional', 40, 70, 0, 'மருத்துவர் – நோயாளி', 'Doctor & patient'],
  ['meena', 'lakshmi', 'neighbour', 45, 50, 0, 'கோலத் தோழிகள்', 'Kolam companions'],
  ['priya', 'kavitha', 'neighbour', 40, 50, 0, 'அடுக்கக அண்டை', 'Apartment neighbours'],
  ['divya', 'raju', 'professional', 25, 45, 0, 'சாலை விதிகள்', 'Traffic-rule debates'],
]

export const pairKey = (a: CharacterId, b: CharacterId) => (a < b ? `${a}:${b}` : `${b}:${a}`)

export class RelationshipEngine {
  private rels = new Map<string, Relationship>()

  constructor() {
    for (let i = 0; i < CHARACTER_IDS.length; i++)
      for (let j = i + 1; j < CHARACTER_IDS.length; j++) {
        const a = CHARACTER_IDS[i]
        const b = CHARACTER_IDS[j]
        this.rels.set(pairKey(a, b), { a, b, type: 'acquaintance', friendship: 10, trust: 30, romance: 0, label: REL_LABEL.acquaintance, interactions: 0 })
      }
    for (const [a, b, type, f, t, r, ta, en] of SEEDS) {
      const rel = this.rels.get(pairKey(a, b))!
      Object.assign(rel, { type, friendship: f, trust: t, romance: r, label: { ta, en } })
    }
  }

  get(a: CharacterId, b: CharacterId): Relationship {
    return this.rels.get(pairKey(a, b))!
  }

  /** Apply a change; may upgrade relationship type when thresholds are crossed. Returns the relationship. */
  adjust(a: CharacterId, b: CharacterId, delta: { friendship?: number; trust?: number; romance?: number }) {
    if (a === b) return null
    const r = this.get(a, b)
    r.friendship = clamp(r.friendship + (delta.friendship ?? 0), -100, 100)
    r.trust = clamp(r.trust + (delta.trust ?? 0), 0, 100)
    r.romance = clamp(r.romance + (delta.romance ?? 0), 0, 100)
    r.interactions++
    if (r.type === 'acquaintance' && r.friendship >= 40) {
      r.type = 'friend'
      r.label = REL_LABEL.friend
    }
    if (r.type === 'rival' && r.friendship >= 35) {
      r.type = 'friend'
      r.label = { ta: 'போட்டியிலிருந்து நட்பு', en: 'Rivals turned friends' }
    }
    if (r.type !== 'family' && r.romance >= 50 && r.type !== 'romantic') {
      r.type = 'romantic'
      r.label = REL_LABEL.romantic
    }
    if (r.type === 'friend' && r.friendship < -20) {
      r.type = 'rival'
      r.label = REL_LABEL.rival
    }
    return r
  }

  forCharacter(id: CharacterId): Relationship[] {
    return [...this.rels.values()].filter((r) => r.a === id || r.b === id).sort((x, y) => y.friendship - x.friendship)
  }

  all() {
    return [...this.rels.values()]
  }
}
