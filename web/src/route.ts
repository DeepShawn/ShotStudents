import {
  type Cover,
  type Location,
  coverHeight,
  deckSize,
  gates,
  gateRadius,
  wallDistance,
  pos
} from './space.ts'
import { clamp } from './data.ts'

// A 2 m walking grid. Gate cells must transition to their other endpoint on entry.
const edge = deckSize / 2 - 2,
  size = edge + 1
const cell = (v: number) => Math.round((clamp(v, -edge, edge) + edge) / 2)
const index = (p: Location) => cell(p.x) + size * cell(p.z)
const point = (i: number) => ({ x: (i % size) * 2 - edge, z: Math.floor(i / size) * 2 - edge })
const links = new Map<number, number>()
for (const { inner, outer } of gates) {
  links.set(index(inner), index(outer))
  links.set(index(outer), index(inner))
}
export type Step = Location & { warp?: boolean }
export const gap = (a: Location, b: Location) => Math.hypot(a.x - b.x, a.z - b.z)
export class Navigator {
  private open: Uint8Array
  private previous = new Int16Array(size * size)
  private queue = new Int16Array(size * size)
  private walls: Cover[]
  constructor(walls: Cover[]) {
    this.walls = walls
    this.open = Uint8Array.from(this.previous, (_, i) => {
      const p = point(i)
      return coverHeight(p.x, p.z, 0.65, walls) ? 0 : 1
    })
  }
  // Smooth the stairs in a grid route without cutting across cover or other gates.
  private direct(a: Location, b: Location) {
    const dx = b.x - a.x,
      dz = b.z - a.z
    if (wallDistance(pos(a.x, 0.5, a.z), pos(dx, 0, dz), this.walls, 0.6, 1) < 1) return false
    for (const { inner, outer } of gates)
      for (const p of [inner, outer]) {
        if (gap(a, p) <= gateRadius || gap(b, p) < 0.1) continue
        const t = clamp(((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1)
        if (Math.hypot(p.x - a.x - t * dx, p.z - a.z - t * dz) < gateRadius + 0.2) return false
      }
    return true
  }
  path(from: Location, to: Location): Step[] {
    let start = index(from),
      end = index(to)
    const prev = this.previous,
      queue = this.queue
    // Snap rooftop markers to the nearest walkable approach.
    const nearest = (p: Location, i: number) => {
      if (this.open[i]) return i
      let best = Infinity
      for (let j = 0; j < this.open.length; j++)
        if (this.open[j]) {
          const q = point(j),
            d = (p.x - q.x) ** 2 + (p.z - q.z) ** 2
          if (d < best) {
            best = d
            i = j
          }
        }
      return i
    }
    start = nearest(from, start)
    end = nearest(to, end)
    prev.fill(-1)
    prev[start] = start
    queue[0] = start
    let n = 1
    const visit = (i: number, j: number) => {
      if (this.open[j] && prev[j] === -1) {
        prev[j] = i
        queue[n++] = j
      }
    }
    for (let i = 0; i < n && prev[end] === -1; i++) {
      const u = queue[i],
        exit = links.get(u)
      if (exit != null && prev[u] !== exit && u !== start) {
        visit(u, exit)
        continue
      }
      if (u % size > 0) visit(u, u - 1)
      if (u % size < size - 1) visit(u, u + 1)
      visit(u, u - size)
      visit(u, u + size)
    }
    if (prev[end] < 0) return [to]
    const raw: Step[] = []
    for (let j = end; j !== start; j = prev[j]) raw.push({ ...point(j), warp: links.get(prev[j]) === j })
    raw.reverse()
    raw.push(to)
    const path: Step[] = []
    let a = from
    for (let i = 0; i < raw.length; i++) {
      if (!raw[i].warp) while (i + 1 < raw.length && !raw[i + 1].warp && this.direct(a, raw[i + 1])) i++
      a = raw[i]
      path.push(a)
    }
    return path
  }
}
