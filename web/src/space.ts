import { clamp } from './data.ts'

export interface Point {
  x: number
  y: number
  z: number
}
export interface Cover {
  x: number
  z: number
  w: number
  d: number
  h: number
  style?: 'cargo' | 'bay' | 'relay' | 'garden' | 'foundry' | 'ice' | 'ruins'
}
export const deckSize = 160
export const limit = deckSize / 2 - 1
export const padRadius = 1.65
export const pads = [-20, 0, 20].flatMap(x => [-20, 0, 20].filter(z => x || z).map(z => ({ x, z })))
export type Location = Pick<Point, 'x' | 'z'>
export const frontiers = [
  { name: '星樱庭院', style: 'garden', color: '#ff98c6', x: 64, z: -64 },
  { name: '赤焰熔炉', style: 'foundry', color: '#ff8844', x: 64, z: 64 },
  { name: '潮汐晶谷', style: 'ice', color: '#63f5ff', x: -64, z: 64 },
  { name: '日冕遗迹', style: 'ruins', color: '#ffe085', x: -64, z: -64 }
] as const
export const gates = frontiers.map(f => ({
  inner: { x: Math.sign(f.x) * 12, z: Math.sign(f.z) * 16 },
  outer: { x: Math.sign(f.x) * 48, z: Math.sign(f.z) * 48 }
}))
for (let i = 0; i < 4; i++) {
  for (const u of [-28, 0, 28]) pads.push({ x: [u, 52, -u, -52][i], z: [-52, u, 52, -u][i] })
}
export const gateRadius = 1.65
export const captureRadius = 4
export const stations = [
  { x: 0, z: -33, kind: 'boost' },
  { x: 33, z: 0, kind: 'health' },
  { x: 0, z: 33, kind: 'boost' },
  { x: -33, z: 0, kind: 'health' }
] as const

export const districts = ['北部船坞', '东部货场', '南部机坪', '西部阵列'] as const
export function sector(x: number, z: number) {
  if (Math.abs(x) >= 40 && Math.abs(z) >= 40) return frontiers[z < 0 ? (x > 0 ? 0 : 3) : x > 0 ? 1 : 2].name
  if (Math.max(Math.abs(x), Math.abs(z)) < 20) return '中央广场'
  if (Math.abs(x) > Math.abs(z)) return districts[x > 0 ? 1 : 3]
  return districts[z > 0 ? 2 : 0]
}

export const pos = (x = 0, y = 0, z = 0): Point => ({ x, y, z })
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
export const along = (p: Point, v: Point, d: number) => pos(p.x + v.x * d, p.y + v.y * d, p.z + v.z * d)
export function toward(a: Point, b: Point) {
  const d = dist(a, b) || 1
  return pos((b.x - a.x) / d, (b.y - a.y) / d, (b.z - a.z) / d)
}
export const sight = (yaw: number, pitch: number) =>
  pos(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch))

export function layout(map: number) {
  const blocks: Cover[] = []
  function block(x: number, z: number, w: number, d: number, h: number) {
    blocks.push({ x, z, w, d, h })
  }
  for (const side of [-1, 1]) {
    block(side * 15, side * 12, 3, 3, 2.8)
    block(side * 15.5, -side * 11.5, 2.5, 4.5, 1.3)
    if (map === 0) {
      block(side * 7, 1, 3, 3, 4.7)
      block(side * 8, 9, 5, 2.4, 1.7)
      block(side * 8, -8, 3.6, 3.6, 2.4)
      block(side * 13, -1, 2.2, 5, 1.4)
      block(side * 3.8, -13, 2.2, 2.2, 1.4)
    } else if (map === 1) {
      block(side * 9, 0, 4, 8, 3.8)
      block(side * 3, side * 5, 4, 2, 1.3)
      block(side * 5, side * 12, 2, 3, 3.8)
      block(side * 11, -side * 10, 3, 3, 1.6)
    } else {
      block(side * 4.5, 0, 2.4, 6, 2.8)
      block(side * 11, side * 4, 2.4, 5, 4.7)
      block(side * 8, -side * 8, 5, 2.2, 1.4)
      block(side * 6, side * 11, 2, 2, 1.5)
    }
  }
  // Each wing has a straight supply lane, a side route and a different corner stronghold.
  // Rotate the floor plans around the original plaza without scaling the player's surroundings.
  for (let i = 0; i < 4; i++) {
    const add = (
      across: number,
      out: number,
      width: number,
      depth: number,
      h: number,
      style: Cover['style'] = 'cargo'
    ) => {
      const x = [across, out, -across, -out][i]
      const z = [-out, across, out, -across][i]
      blocks.push({ x, z, w: i % 2 ? depth : width, d: i % 2 ? width : depth, h, style })
    }
    const pattern = (i + map) % 4
    if (pattern === 0) {
      // Twin loading bays flanking the runway.
      for (const side of [-1, 1]) {
        add(side * 8, 26, 6, 5, 4.6, 'bay')
        add(side * 14, 25, 3, 3, 1.5)
        add(side * 11, 33, 8, 2.5, 1.7)
      }
      add(28, 29, 8, 6, 3.1, 'bay')
      add(34.5, 27, 3, 3, 1.55)
      add(23, 34.5, 4, 2.5, 1.55)
    } else if (pattern === 1) {
      // Staggered aisles through the freight yard.
      add(-12, 24, 9, 2.6, 2.9)
      add(-6, 30, 3, 6.4, 1.6)
      add(-14, 33, 4, 4, 5.2, 'relay')
      add(7, 24, 5, 3, 1.55)
      add(14, 27, 3, 7, 3.2)
      add(9, 34, 7, 2.5, 1.55)
      add(28, 24, 9, 3, 1.6)
      add(25, 31, 3, 6, 3.2)
      add(32, 33, 6, 3, 4.8, 'bay')
    } else if (pattern === 2) {
      // Open landing apron and ascending steps to the observation roof.
      for (const side of [-1, 1]) {
        add(side * 14, 26, 4.4, 6, 4.9, 'bay')
        add(side * 6, 26, 3.4, 3.4, 1.6)
        add(side * 16, 34, 6, 2.5, 1.5)
      }
      add(25, 28, 3, 4, 1.6)
      add(29, 28, 3, 4, 3.2)
      add(33.5, 28, 4, 6, 4.8, 'relay')
      add(27, 34, 6, 2, 1.5)
    } else {
      // Antenna bases leave a diagonal route between tall and low cover.
      add(-7, 24, 4, 4, 5.4, 'relay')
      add(-14, 27, 4, 4, 1.5)
      add(-9, 33, 6, 3, 3)
      add(11, 24, 8, 2, 1.5)
      add(7, 31, 4, 4, 5.4, 'relay')
      add(15, 33, 4, 3, 1.6)
      add(24, 26, 3, 6, 2.8)
      add(31, 32, 7, 5, 4.6, 'bay')
      add(33, 24, 4, 2.4, 1.5)
    }
    // The 38 m service road stays clear between the old plaza and new outer districts.
    for (const side of [-1, 1]) {
      const skew = pattern % 2 ? -side : side
      add(side * 10, 44 + skew, 9, 4, 3.2, 'bay')
      add(side * 23, 44, 6, 4.5, 1.65)
      add(side * 32, 44, 5, 4.5, 4.8, 'relay')
      add(side * 19, 52, 5, 7, pattern === 2 ? 1.6 : 3.2, 'cargo')
      add(side * 8, 56 - skew, 4, 7, 4.9, 'relay')
      add(side * 34, 59 + skew, 5, 7, 2.8, 'cargo')
      add(side * 25, 63, 7, 3, 1.55)
      add(side * 15, 66, 7, 5, 3.2, 'bay')
      add(side * 7, 72, 4, 3, 1.6)
      add(side * 30, 73, 11, 3, 4.5, 'bay')
    }
    // Leave the diagonal from each gate to its crystal open.
    const theme = frontiers[i].style
    const offset = (pattern % 3) - 1
    for (const flip of [0, 1]) {
      const node = (x: number, z: number, w: number, d: number, h: number) => {
        if (flip) add(z, x, d, w, h, theme)
        else add(x, z, w, d, h, theme)
      }
      node(44, 55 + offset, 5, 6, 3)
      node(44, 65, 6, 4, 1.55)
      node(46, 73, 8, 4, 4.9)
      node(52 + offset, 62, 4.5, 5, 5.4)
      node(56, 71, 5, 7, 3.25)
      node(65, 73, 6, 4, 1.55)
    }
    add(73, 73, 6, 6, 5.4, theme)
  }
  indexTerrain(blocks)
  return blocks
}

// Only static map layouts are indexed. Small custom arrays use the exact same narrow phase.
const spatial = new WeakMap<Cover[], Cover[][]>()
const stride = 16,
  count = deckSize / stride,
  margin = 5
function cell(v: number) {
  return clamp(Math.floor((v + deckSize / 2) / stride), 0, count - 1)
}
function indexTerrain(walls: Cover[]) {
  const grid = Array.from({ length: count * count }, () => [] as Cover[])
  for (const b of walls) {
    for (let z = cell(b.z - b.d / 2 - margin); z <= cell(b.z + b.d / 2 + margin); z++)
      for (let x = cell(b.x - b.w / 2 - margin); x <= cell(b.x + b.w / 2 + margin); x++)
        grid[z * count + x].push(b)
  }
  spatial.set(walls, grid)
}
function nearby(walls: Cover[], x: number, z: number) {
  return spatial.get(walls)?.[cell(x) + cell(z) * count] ?? walls
}

// Use the same footprint and edge tolerance as the horizontal collision solver.
export function coverHeight(x: number, z: number, radius: number, walls: Cover[]) {
  let top = 0
  for (const b of radius <= margin ? nearby(walls, x, z) : walls) {
    if (
      b.h > top &&
      Math.abs(x - b.x) < b.w / 2 + radius - 1e-5 &&
      Math.abs(z - b.z) < b.d / 2 + radius - 1e-5
    )
      top = b.h
  }
  return top
}

// Slab intersection. Distances are in world units for a unit direction.
export function wallDistance(start: Point, dir: Point, walls: Cover[], pad = 0, maxRange = Infinity) {
  let nearest = Infinity
  const ix = 1 / (dir.x || 1e-10),
    iy = 1 / (dir.y || 1e-10),
    iz = 1 / (dir.z || 1e-10)
  const reachX = (Math.abs(dir.x) || 1e-10) * maxRange,
    reachZ = (Math.abs(dir.z) || 1e-10) * maxRange
  const candidates = Math.max(reachX, reachZ) + pad <= margin ? nearby(walls, start.x, start.z) : walls
  for (const b of candidates) {
    const dx = b.x - start.x,
      dz = b.z - start.z,
      w = b.w / 2 + pad,
      d = b.d / 2 + pad
    if (Math.abs(dx) > w + reachX || Math.abs(dz) > d + reachZ) continue
    const x1 = (dx - w) * ix,
      x2 = (dx + w) * ix,
      z1 = (dz - d) * iz,
      z2 = (dz + d) * iz
    const y1 = -start.y * iy,
      y2 = (b.h + pad - start.y) * iy
    const t = Math.max(0, Math.min(x1, x2), Math.min(z1, z2), Math.min(y1, y2))
    if (t <= maxRange && t < nearest && t <= Math.min(Math.max(x1, x2), Math.max(z1, z2), Math.max(y1, y2)))
      nearest = t
  }
  return nearest
}
export function sphereDistance(ray: Point, dir: Point, center: Point, r: number) {
  const dx = center.x - ray.x,
    dy = center.y - ray.y,
    dz = center.z - ray.z
  const projected = dx * dir.x + dy * dir.y + dz * dir.z
  const outside = dx * dx + dy * dy + dz * dz - r * r
  const delta = projected * projected - outside
  if (delta < 0 || (projected < 0 && outside > 0)) return Infinity
  return Math.max(0, projected - Math.sqrt(delta))
}
export function move(p: Point, dx: number, dz: number, walls: Cover[], radius: number, feet: number) {
  if (Math.max(Math.abs(dx), Math.abs(dz)) + radius <= margin) walls = nearby(walls, p.x, p.z)
  const edge = limit - radius
  p.x = clamp(p.x + dx, -edge, edge)
  for (const b of walls) {
    if (feet >= b.h || Math.abs(p.z - b.z) >= b.d / 2 + radius - 0.00001) continue
    const width = b.w / 2 + radius
    if (Math.abs(p.x - b.x) < width) p.x = b.x + (p.x > b.x ? width : -width)
  }
  p.z = clamp(p.z + dz, -edge, edge)
  for (const b of walls) {
    if (feet >= b.h || Math.abs(p.x - b.x) >= b.w / 2 + radius - 0.00001) continue
    const depth = b.d / 2 + radius
    if (Math.abs(p.z - b.z) < depth) p.z = b.z + (p.z > b.z ? depth : -depth)
  }
}
