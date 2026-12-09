import type { Bi, CharacterId } from '@/game/core/types'

export interface Memory {
  id: number
  at: number
  /** ISO date of the game day */
  date: string
  text: Bi
  tags: string[]
  importance: number
  with: CharacterId[]
}

export interface HistoryEntry {
  at: number
  date: string
  text: Bi
  kind: 'weather' | 'festival' | 'story' | 'relationship' | 'city' | 'session'
}

/**
 * Session-only memory. Nothing here is persisted; `clear()` runs on session end.
 * Characters keep a bounded list (most important + most recent), and the city keeps a world history log.
 */
export class MemoryManager {
  private mem = new Map<CharacterId, Memory[]>()
  history: HistoryEntry[] = []
  private nextId = 1
  static readonly PER_CHARACTER = 40
  static readonly HISTORY = 200

  remember(who: CharacterId, m: Omit<Memory, 'id'>) {
    let list = this.mem.get(who)
    if (!list) this.mem.set(who, (list = []))
    list.push({ ...m, id: this.nextId++ })
    if (list.length > MemoryManager.PER_CHARACTER) {
      // drop the least important of the oldest half
      let worst = 0
      for (let i = 1; i < list.length / 2; i++) if (list[i].importance < list[worst].importance) worst = i
      list.splice(worst, 1)
    }
  }

  recall(who: CharacterId): Memory[] {
    return this.mem.get(who) ?? []
  }

  has(who: CharacterId, tag: string) {
    return (this.mem.get(who) ?? []).some((m) => m.tags.includes(tag))
  }

  log(e: HistoryEntry) {
    this.history.push(e)
    if (this.history.length > MemoryManager.HISTORY) this.history.shift()
  }

  count() {
    let n = 0
    for (const l of this.mem.values()) n += l.length
    return n
  }

  clear() {
    this.mem.clear()
    this.history = []
  }
}
