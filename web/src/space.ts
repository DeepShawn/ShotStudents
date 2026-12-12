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
}
export const limit = 19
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
  return blocks
}

// Slab intersection. Distances are in world units for a unit direction.
export function wallDistance(start: Point, dir: Point, walls: Cover[], pad = 0) {
  let nearest = Infinity
  const ix = 1 / (dir.x || 1e-10),
    iy = 1 / (dir.y || 1e-10),
    iz = 1 / (dir.z || 1e-10)
  for (const b of walls) {
    const dx = b.x - start.x,
      dz = b.z - start.z,
      w = b.w / 2 + pad,
      d = b.d / 2 + pad
    const x1 = (dx - w) * ix,
      x2 = (dx + w) * ix,
      z1 = (dz - d) * iz,
      z2 = (dz + d) * iz
    const y1 = -start.y * iy,
      y2 = (b.h + pad - start.y) * iy
    const t = Math.max(0, Math.min(x1, x2), Math.min(z1, z2), Math.min(y1, y2))
    if (t < nearest && t <= Math.min(Math.max(x1, x2), Math.max(z1, z2), Math.max(y1, y2))) nearest = t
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
