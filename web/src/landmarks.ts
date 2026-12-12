import { maps } from './data.ts'
import type { Parts } from './geometry.ts'
import { pads, padRadius, stations, type Cover } from './space.ts'

const steel = '#526b89',
  enamel = '#e2eef6',
  ink = '#17283e',
  glass = '#083452'
const half = Math.PI / 2
const up: [number, number, number] = [0, 0, 0]

// Outer structures share the exact footprint and roof height used by the simulation.
export function outbuilding(a: Parts, b: Cover, map: number) {
  const { x, z, w, d, h, style } = b,
    t = maps[map]
  const cargo = style === 'cargo',
    relay = style === 'relay'
  const stripe = cargo ? ((x + z) % 3 ? t.trim : steel) : t.color
  const trim = relay ? ink : enamel
  a.box(x, h / 2, z, w - 0.12, h - 0.07, d - 0.12, cargo ? stripe : steel)
  a.box(x, 0.12, z, w, 0.24, d, ink)
  a.box(x, h - 0.14, z, w, 0.28, d, trim, 0.055)
  a.box(x, h - 0.27, z, w + 0.02, 0.07, d + 0.02, cargo ? ink : stripe, 0, up, !cargo)
  // Recessed solar panels and painted rims on the traversable roofs.
  a.box(x, h, z, w - 0.6, 0.02, d - 0.6, cargo ? steel : ink)
  for (const s of [-1, 1]) {
    a.box(x + s * (w / 2 - 0.52), h + 0.015, z, 0.13, 0.025, d - 0.85, stripe)
    for (const k of [-1, 1]) {
      a.box(x + s * (w / 2 - 0.1), h * 0.5, z + k * (d / 2 - 0.1), 0.22, h - 0.15, 0.22, trim)
      a.box(x + s * (w / 2 - 0.1), h - 0.46, z + k * (d / 2 - 0.1), 0.24, 0.2, 0.24, ink)
    }
    for (const side of [0, 1]) {
      const length = side ? d : w
      const face = (
        u: number,
        y: number,
        offset: number,
        width: number,
        height: number,
        col: string,
        lit = false
      ) =>
        a.box(
          x + (side ? s * (w / 2 + offset) : u),
          y,
          z + (side ? u : s * (d / 2 + offset)),
          side ? 0.06 : width,
          height,
          side ? width : 0.06,
          col,
          0,
          up,
          lit
        )
      if (cargo) {
        const ribs = Math.floor(length * 1.6)
        for (let k = 1; k < ribs; k++) face(length * (k / ribs - 0.5), h * 0.49, -0.04, 0.1, h - 0.58, ink)
        face(0, h * 0.55, 0, Math.min(length * 0.6, 1.45), 0.32, enamel)
        face(0, h * 0.55, 0.033, Math.min(length * 0.4, 1), 0.12, steel)
      } else {
        face(0, h * 0.44, -0.03, length - 0.55, h * 0.7, ink)
        face(0, h * 0.72, 0.01, length - 0.56, h * 0.19, glass)
        face(0, h * 0.81, 0.04, length - 0.58, 0.07, t.color, true)
        face(0, h * 0.86, 0.02, length - 0.38, 0.2, t.trim)
        for (const j of [-1, 1]) {
          face(j * length * 0.21, h * 0.72, 0.05, 0.08, h * 0.19, steel)
          face(j * (length / 2 - 0.39), h * 0.36, 0.019, 0.21, h * 0.57, trim)
        }
        if (relay) {
          for (let j = -2; j <= 2; j++)
            face(j * 0.39, h * 0.38, 0.02, 0.13, h * 0.38, Math.abs(j) === 2 ? steel : stripe, true)
        } else {
          for (let j = 0; j < 7; j++)
            face(0, 0.41 + (j * (h * 0.51 - 0.41)) / 6, 0.01, length - 1.16, 0.18, steel)
          face(0, h * 0.59, 0.04, length - 1.02, 0.14, enamel)
          face(0, h * 0.59, 0.08, 1, 0.07, t.color, true)
        }
      }
    }
  }
  if (!cargo) for (let i = -2; i <= 2; i++) a.box(x, h + 0.013, z + i * 0.44, w - 1.6, 0.024, 0.34, steel)
}

export function platforms(a: Parts) {
  for (const p of [...pads, ...stations]) {
    const { x, z } = p,
      boost = 'kind' in p
    const c = boost ? (p.kind === 'health' ? '#61ffc2' : '#ffc44d') : '#46efff'
    const r = boost ? 1.17 : padRadius
    a.cylinder(x, 0.045, z, r + 0.13, 0.09, ink, up, false, r, 16)
    a.cylinder(x, 0.097, z, r - 0.2, 0.026, steel, up, false, r - 0.2, 16)
    a.cylinder(x, 0.12, z, r - 0.27, 0.03, glass, up, false, r - 0.29, 16)
    for (let i = 0; i < 16; i++) {
      const yaw = (i * Math.PI) / 8
      a.box(
        x + Math.sin(yaw) * (r - 0.12),
        0.111,
        z + Math.cos(yaw) * (r - 0.12),
        r * 0.29,
        0.06,
        0.124,
        i % 4 === 0 ? enamel : c,
        0,
        [0, yaw, 0],
        true
      )
    }
    if (boost) {
      a.cylinder(x, 0.148, z, 0.59, 0.04, c, up, true, 0.56, 12)
    } else {
      for (let i = 0; i < 4; i++) {
        const yaw = i * half
        for (const s of [-1, 1]) {
          const u = s * 0.29
          a.box(
            x + Math.sin(yaw) * 0.8 + u * Math.cos(yaw),
            0.145,
            z + Math.cos(yaw) * 0.8 - u * Math.sin(yaw),
            0.7,
            0.03,
            0.15,
            c,
            0,
            [0, yaw - s * 0.51, 0],
            true
          )
        }
      }
    }
  }
}

// All skyline features are beyond the playable railing. They double as compass points.
export function landmarks(a: Parts, map: number) {
  const { color: light, trim } = maps[map]
  // North. A long-range ferry in dry dock, nose to port.
  const hull = (
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    col: string,
    tilt = 0,
    lit = false
  ) => a.box(x + 4, y + 10, z - 54, w, h, d, col, 0, [0, 0, tilt], lit)
  hull(1, 0, 0, 26, 3.1, 4.6, steel)
  hull(-8, 0.89, 0, 14, 1.85, 4.16, enamel, 0.14)
  hull(-7, -1.27, 0, 14.6, 1.2, 3.9, ink, -0.16)
  hull(-2, 2.1, 0, 8, 1.6, 3.8, enamel, 0.06)
  hull(-4.3, 2.45, 0, 4.6, 0.66, 4, glass, 0.14)
  hull(-4.4, 2.43, 0, 4.48, 0.105, 4.03, light, 0.14, true)
  hull(0.4, 3.7, 0, 0.15, 2.2, 0.15, ink)
  hull(0.4, 4.9, 0, 0.25, 0.25, 0.25, '#ff8c47', 0, true)
  hull(-9, -0.38, 0, 12, 0.18, 4.86, light, 0, true)
  hull(6, 1.85, 0, 12, 0.94, 4.2, trim)
  for (const s of [-1, 1]) {
    hull(4, 0.1, 4 * s, 6, 0.65, 5, steel)
    hull(7, 0.2, 6 * s, 12, 1.82, 2.25, ink)
    hull(6, 0.94, 6 * s, 10, 0.65, 2.3, enamel)
    hull(8, 0.1, 6 * s, 7.8, 0.2, 2.32, light, 0, true)
    hull(9, 2.4, 6 * s, 1.65, 5, 0.33, trim, -0.52)
    hull(10.3, 3.1, 6 * s, 1.1, 4, 0.36, enamel, -0.52)
    for (let k = 0; k < 2; k++) {
      const z = (k ? 6 : 1.35) * s
      a.cylinder(18, 10, z - 54, 1.2, 3.35, steel, [0, 0, half], false, 1.44, 12)
      a.cylinder(19.7, 10, z - 54, 1.16, 0.54, light, [0, 0, half], true, 1.16, 12)
    }
    for (let k = 0; k < 7; k++) hull(-1 + k * 0.75, 0.17, 2.34 * s, 0.37, 1.72, 0.3, ink, -0.17)
    for (let k = 0; k < 6; k++) hull(-12 + k * 1.38, 0.57, 2.32 * s, 0.87, 0.44, 0.15, k % 3 ? glass : trim)
  }
  for (const x of [-16, 26]) {
    a.box(x, 0, -53, 2.1, 33, 3, ink)
    a.box(x, 14, -53, 2.5, 5.5, 3.5, enamel)
    a.box(x, 13, -53, 2.7, 0.28, 3.7, light, 0, up, true)
    a.box(x, 5, -53, 13, 0.9, 5.2, steel)
    a.box(x, 5.42, -53, 11, 0.18, 5.45, trim)
    a.box(x, 9, -51.4, 0.37, 9, 0.29, trim)
  }

  // East. A cantilever crane with a suspended load.
  a.box(47, 2, 6, 4, 36, 4, steel)
  a.box(47, 13, 6, 4.5, 3.4, 4.5, trim)
  a.box(47, 12.7, 6, 4.6, 0.4, 4.6, light, 0, up, true)
  a.box(47, 17, -4, 2, 1.6, 38, trim)
  a.box(47, 15.85, -4, 2.3, 0.7, 38, ink)
  a.box(47, 21, 6, 1.6, 9, 2, trim)
  for (const s of [-1, 1]) {
    a.box(47 + s * 0.58, 21, -6, 0.14, 0.14, 25, ink, 0, [-0.31, 0, 0])
    a.box(47, 12, -12 + s * 3, 0.15, 9, 0.15, ink)
  }
  a.box(47, 7, -12, 4, 3.6, 9, enamel)
  a.box(47, 7, -12, 4.1, 2.95, 9.2, trim)
  for (let i = 0; i < 9; i++) a.box(47, 7, -16 + i, 4.2, 2.65, 0.155, steel)
  // South. Stacked, tapered flight control levels.
  a.cylinder(-6, 0, 49, 4, 32, steel, up, false, 2.3, 8)
  for (let i = 0; i < 2; i++) {
    const y = 13 + i * 4,
      r = 8 - i * 1.6
    a.cylinder(-6, y, 49, r - 3, 2.2, enamel, up, false, r, 12)
    a.cylinder(-6, y + 1.95, 49, r, 1.7, glass, up, false, r + 0.5, 12)
    a.cylinder(-6, y + 2.82, 49, r + 0.65, 0.22, light, up, true, r + 0.65, 12)
    a.cylinder(-6, y + 3.21, 49, r + 0.7, 0.58, trim, up, false, r - 0.3, 12)
  }
  a.cylinder(-6, 23, 49, 0.28, 7, steel)
  a.cylinder(-6, 26.75, 49, 0.31, 0.6, '#ff7559', up, true)
  // West. Offset phased array receivers.
  for (const z of [-15, 9]) {
    a.box(-51, 0, z, 3, 21, 4, steel)
    a.cylinder(-51, 10, z, 2.8, 1.4, trim)
    a.cylinder(-51, 13, z, 2, 5, enamel, [0, 0, -0.72], false, 8, 24)
    a.cylinder(-49.3, 14.9, z, 7.54, 0.15, glass, [0, 0, -0.72], false, 7.54, 24)
    a.hoop(-49.25, 15, z, 7.63, 0.155, light, [-half, 0.72, 0], true, 24)
    a.cylinder(-47, 17.5, z, 0.23, 8, steel, [0, 0, -0.72])
    a.cylinder(-44.3, 20.5, z, 0.72, 1.1, trim, [0, 0, -0.72])
  }
}
