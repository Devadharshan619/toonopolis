import { ROADS, CITY_HALF, NODE_STEP, nodeId } from '@/game/world/cityLayout'

export interface NavNode {
  id: string
  x: number
  z: number
  neighbors: string[]
  junction: boolean
}

/**
 * Walkable road network: nodes every 20m along every road, edges between adjacent nodes.
 * Because roads never cross buildings, any route on this graph is building-free by construction.
 */
export class NavGraph {
  nodes = new Map<string, NavNode>()
  private closed = new Set<string>()

  constructor() {
    const isRoad = (v: number) => (ROADS as readonly number[]).includes(v)
    for (let x = -CITY_HALF; x <= CITY_HALF; x += NODE_STEP) {
      for (let z = -CITY_HALF; z <= CITY_HALF; z += NODE_STEP) {
        if (!isRoad(x) && !isRoad(z)) continue
        this.nodes.set(nodeId(x, z), { id: nodeId(x, z), x, z, neighbors: [], junction: isRoad(x) && isRoad(z) })
      }
    }
    for (const n of this.nodes.values()) {
      const cand: [number, number][] = []
      if (isRoad(n.x)) cand.push([n.x, n.z - NODE_STEP], [n.x, n.z + NODE_STEP])
      if (isRoad(n.z)) cand.push([n.x - NODE_STEP, n.z], [n.x + NODE_STEP, n.z])
      for (const [x, z] of cand) {
        const id = nodeId(x, z)
        if (this.nodes.has(id)) n.neighbors.push(id)
      }
    }
  }

  static edgeKey(a: string, b: string) {
    return a < b ? `${a}|${b}` : `${b}|${a}`
  }

  setClosures(edges: [string, string][]) {
    this.closed = new Set(edges.map(([a, b]) => NavGraph.edgeKey(a, b)))
  }
  isClosed(a: string, b: string) {
    return this.closed.has(NavGraph.edgeKey(a, b))
  }
  closures() {
    return [...this.closed].map((k) => k.split('|') as [string, string])
  }

  get(id: string) {
    return this.nodes.get(id)
  }

  nearest(x: number, z: number, filter?: (n: NavNode) => boolean): NavNode {
    let best: NavNode | null = null
    let bd = Infinity
    for (const n of this.nodes.values()) {
      if (filter && !filter(n)) continue
      const d = (n.x - x) ** 2 + (n.z - z) ** 2
      if (d < bd) {
        bd = d
        best = n
      }
    }
    return best!
  }

  /** Nodes sorted by distance (for line-of-sight fallback). */
  nearestK(x: number, z: number, k: number): NavNode[] {
    return [...this.nodes.values()].sort((a, b) => (a.x - x) ** 2 + (a.z - z) ** 2 - ((b.x - x) ** 2 + (b.z - z) ** 2)).slice(0, k)
  }

  /** A* with Manhattan heuristic. Returns node id list or null if unreachable. */
  findPath(startId: string, goalId: string): string[] | null {
    if (startId === goalId) return [startId]
    const goal = this.nodes.get(goalId)
    if (!goal || !this.nodes.has(startId)) return null
    const h = (n: NavNode) => Math.abs(n.x - goal.x) + Math.abs(n.z - goal.z)
    const open = new MinHeap()
    const g = new Map<string, number>([[startId, 0]])
    const came = new Map<string, string>()
    open.push(startId, h(this.nodes.get(startId)!))
    const closedSet = new Set<string>()
    while (open.size) {
      const cur = open.pop()!
      if (cur === goalId) {
        const path = [cur]
        let c = cur
        while (came.has(c)) {
          c = came.get(c)!
          path.push(c)
        }
        return path.reverse()
      }
      if (closedSet.has(cur)) continue
      closedSet.add(cur)
      const cn = this.nodes.get(cur)!
      for (const nb of cn.neighbors) {
        if (this.isClosed(cur, nb) || closedSet.has(nb)) continue
        const nn = this.nodes.get(nb)!
        const tentative = g.get(cur)! + Math.abs(nn.x - cn.x) + Math.abs(nn.z - cn.z)
        if (tentative < (g.get(nb) ?? Infinity)) {
          g.set(nb, tentative)
          came.set(nb, cur)
          open.push(nb, tentative + h(nn))
        }
      }
    }
    return null
  }
}

class MinHeap {
  private items: { id: string; f: number }[] = []
  get size() {
    return this.items.length
  }
  push(id: string, f: number) {
    const a = this.items
    a.push({ id, f })
    let i = a.length - 1
    while (i > 0) {
      const p = (i - 1) >> 1
      if (a[p].f <= a[i].f) break
      ;[a[p], a[i]] = [a[i], a[p]]
      i = p
    }
  }
  pop(): string | undefined {
    const a = this.items
    if (!a.length) return undefined
    const top = a[0].id
    const last = a.pop()!
    if (a.length) {
      a[0] = last
      let i = 0
      for (;;) {
        const l = 2 * i + 1
        const r = l + 1
        let m = i
        if (l < a.length && a[l].f < a[m].f) m = l
        if (r < a.length && a[r].f < a[m].f) m = r
        if (m === i) break
        ;[a[m], a[i]] = [a[i], a[m]]
        i = m
      }
    }
    return top
  }
}
