import * as T from 'three'
import { arsenal } from './data.ts'
import { type DroneKind, drones } from './match.ts'
import { Parts, paint } from './geometry.ts'

const black = '#0c1421',
  carbon = '#1b293c',
  steel = '#536781',
  ivory = '#f4f5f1',
  orange = '#ff6723'
const front: [number, number, number] = [Math.PI / 2, 0, 0],
  sideways: [number, number, number] = [0, 0, Math.PI / 2]
const flat: [number, number, number] = [0, 0, 0]
export function drone(kind: DroneKind) {
  const a = new Parts(),
    accent = drones[kind].color
  const boss = kind === 'titan',
    hunter = kind === 'hunter',
    guard = kind === 'guard'
  const paint = boss ? '#9b2942' : guard ? '#70459c' : hunter ? '#e47322' : '#e74230'
  const shell = guard ? steel : ivory
  a.orb(0, 0, 0, 0.69, 0.59, 0.65, carbon)
  a.box(0, 0.35, -0.07, 1.2, 0.52, 1.04, paint, 0.19)
  a.box(0, -0.38, -0.06, 0.88, 0.37, 0.9, shell, 0.13)
  a.cylinder(0, -0.03, 0.36, 0.54, 0.5, steel, front, false, 0.44, 10)
  a.cylinder(0, -0.03, 0.57, 0.43, 0.27, black, front)
  a.hoop(0, -0.03, 0.72, 0.32, 0.043, accent, flat, true)
  a.orb(0, -0.03, 0.71, 0.205, 0.205, 0.12, accent, true)
  a.orb(0, -0.03, 0.79, 0.13, 0.13, 0.06, '#fff8e3', true)
  a.box(0, 0.46, 0.4, 0.28, 0.22, 0.21, paint, 0.04)
  a.cylinder(0, -0.62, 0, 0.25, 0.22, black, flat, false, 0.39)
  a.cylinder(0, -0.747, 0, 0.198, 0.055, accent, flat, true)
  for (const s of [-1, 1]) {
    a.box(s * 0.65, 0.02, -0.12, 0.38, 0.38, 0.64, steel, 0.05)
    a.box(s * 0.82, 0.06, -0.08, 0.34, 0.69, 0.94, shell, 0.11, [0.09, 0, s * -0.23])
    a.box(s * 0.86, 0.02, 0.35, 0.33, 0.42, 0.18, paint, 0.07, [0.09, 0, s * -0.23])
    a.box(s * 0.86, 0.13, 0.458, 0.22, 0.075, 0.02, accent, 0, flat, true)
    a.cylinder(s * 0.85, -0.36, -0.09, 0.18, 0.21, black)
    a.cylinder(s * 0.85, -0.475, -0.09, 0.139, 0.034, accent, flat, true)
    if (hunter) {
      a.box(s * 0.85, -0.22, 0.39, 0.16, 0.23, 1.25, orange, 0.04, [0.42, s * -0.13, 0])
    } else {
      a.box(s * 0.55, 0.6, -0.28, 0.12, 0.64, 0.38, paint, 0.045, [0.31, 0, -s * 0.49])
      a.box(s * 0.7, 0.88, -0.19, 0.11, 0.09, 0.21, accent, 0, flat, true)
    }
    if (guard || boss) {
      a.box(s * 1.08, 0.08, 0, 0.32, 0.95, 0.62, paint, 0.07, [0, 0, s * 0.18])
      a.box(s * 1.12, 0.08, 0.32, 0.14, 0.69, 0.07, accent, 0, [0, 0, s * 0.18], true)
      a.cylinder(s * 0.68, -0.58, 0.27, 0.22, 0.77, steel, front)
      a.cylinder(s * 0.68, -0.58, 0.675, 0.149, 0.06, accent, front, true)
    }
  }
  if (boss) {
    a.hoop(0, 0.16, -0.46, 1.22, 0.072, orange, flat, true)
    a.hoop(0, 0.16, -0.46, 1.38, 0.14, steel)
    for (let j = 0; j < 10; j++) {
      const t = (j * Math.PI) / 5
      a.box(Math.sin(t) * 1.34, 0.16 + Math.cos(t) * 1.34, -0.42, 0.36, 0.32, 0.44, carbon, 0.05, [
        0,
        0,
        -t
      ])
      a.box(
        Math.sin(t) * 1.34,
        0.16 + Math.cos(t) * 1.34,
        -0.18,
        0.26,
        0.13,
        0.04,
        accent,
        0,
        [0, 0, -t],
        true
      )
    }
  }
  return a.build(true)
}
export function drop(health: boolean) {
  const a = new Parts(),
    color = health ? '#49ffab' : '#ffca33'
  a.box(0, 0, 0, 0.72, 0.72, 0.72, carbon, 0.12)
  for (const s of [-1, 1]) {
    const glyph = health
      ? [
          [0, 0, 0.13, 0.49, 0],
          [0, 0, 0.49, 0.13, 0]
        ]
      : [
          [0.043, 0.124, 0.117, 0.32, -0.5],
          [0, 0, 0.28, 0.097, 0],
          [-0.043, -0.124, 0.117, 0.32, -0.5]
        ]
    for (const [u, v, w, h, angle] of glyph) {
      a.box(s * u, v, s * 0.365, w, h, 0.04, color, 0, [0, 0, s * angle], true)
      a.box(s * 0.365, v, -s * u, 0.04, h, w, color, 0, [s * angle, 0, 0], true)
    }
  }
  a.hoop(0, -0.57, 0, 0.54, 0.025, color, front, true)
  return a.build()
}

// The first-person rig uses its own FOV. Its silhouette remains stable when zooming.
export function emitter(id: number) {
  const a = new Parts(),
    color = arsenal[id].color
  const shell = [ivory, '#ef723d', '#b3a9d6', '#b7e2da'][id]
  const trim = [orange, ivory, '#7e4ec8', '#279082'][id]
  const wide = id === 1,
    long = id === 3
  const end = long ? -1.32 : wide ? -0.94 : -1.125
  a.box(0, -0.066, -0.495, 0.235, 0.27, 1.03, black, 0.043)
  a.box(0, 0.025, -0.336, 0.29, 0.231, 0.62, carbon, 0.046)
  a.box(0, -0.12, -0.08, 0.25, 0.3, 0.6, steel, 0.035, [-0.15, 0, 0])
  // Recessed luminous channel, encased by segmented ceramic fairings.
  a.cylinder(0, 0.022, -0.82, 0.102, 0.52, black, front)
  a.cylinder(0, 0.032, -0.81, 0.077, 0.49, color, front, true)
  for (let i = 0; i < 7; i++) {
    a.cylinder(0, 0.025, -0.66 - i * 0.049, 0.113, 0.024, steel, front)
    a.cylinder(0, 0.025, -0.671 - i * 0.049, 0.116, 0.011, color, front, true)
  }
  a.box(0, -0.015, end + 0.075, wide ? 0.34 : 0.233, 0.242, 0.34, shell, 0.039)
  a.box(0, 0.08, end + 0.05, 0.18, 0.106, 0.275, carbon, 0.023)
  a.box(0, 0.15, end + 0.07, 0.023, 0.04, 0.05, color, 0.003, flat, true)
  for (let n = 0; n < (wide ? 2 : 1); n++) {
    const x = wide ? (n - 0.5) * 0.17 : 0
    a.cylinder(x, -0.009, end - 0.105, 0.091, 0.19, steel, front, false, 0.099, 12)
    a.cylinder(x, -0.009, end - 0.116, 0.094, 0.021, color, front, true)
    a.cylinder(x, -0.009, end - 0.155, 0.101, 0.047, black, front)
  }
  for (const s of [-1, 1]) {
    a.box(s * 0.135, -0.015, -0.32, 0.071, 0.248, 0.585, shell, 0.024)
    a.box(s * 0.138, -0.038, -0.586, 0.072, 0.203, 0.075, trim, 0.015)
    a.box(s * 0.17, -0.012, -0.36, 0.016, 0.126, 0.25, carbon, 0.008)
    for (let j = 0; j < 5; j++)
      a.box(
        s * 0.18,
        0.005,
        -0.456 + j * 0.046,
        0.009,
        0.065,
        0.018,
        j < 3 ? color : steel,
        0,
        [-0.32, 0, 0],
        j < 3
      )
    a.box(s * 0.09, 0.112, -0.372, 0.099, 0.085, 0.455, shell, 0.024)
    a.box(s * 0.092, 0.135, -0.432, 0.096, 0.052, 0.052, trim, 0.009)
    a.box(s * 0.103, 0.097, -0.145, 0.122, 0.112, 0.17, steel, 0.026)
    a.box(s * 0.101, 0.115, -0.153, 0.124, 0.095, 0.106, shell, 0.022)
    a.box(s * 0.102, 0.13, -0.143, 0.125, 0.092, 0.028, trim, 0.009)
    a.box(s * 0.112, 0.04, -0.792, 0.041, 0.18, 0.368, shell, 0.012)
    a.box(s * 0.113, 0.136, -0.812, 0.046, 0.041, 0.222, trim, 0.008)
    a.box(s * 0.124, 0.11, end + 0.057, 0.055, 0.118, 0.24, steel, 0.009)
    a.box(s * 0.124, 0.173, end + 0.04, 0.035, 0.008, 0.122, color, 0, flat, true)
    for (let i = 0; i < 4; i++) {
      a.cylinder(s * 0.169, 0.067, -0.124 - i * 0.138, 0.015, 0.013, steel, sideways, false, 0.015, 8)
      a.cylinder(s * 0.177, 0.067, -0.124 - i * 0.138, 0.007, 0.005, black, sideways, false, 0.007, 6)
    }
  }
  a.box(0, 0.12, -0.39, 0.117, 0.086, 0.5, black, 0.014)
  a.box(0, 0.166, -0.427, 0.024, 0.01, 0.295, color, 0, flat, true)
  for (let i = 0; i < 7; i++) a.box(0, 0.168, -0.56 + i * 0.036, 0.127, 0.012, 0.016, steel, 0.004)
  a.box(0, 0.135, -0.208, 0.183, 0.108, 0.198, carbon, 0.024)
  a.box(0, 0.184, -0.191, 0.13, 0.033, 0.115, black, 0.007)
  for (const s of [-1, 1]) {
    a.box(s * 0.071, 0.204, -0.239, 0.033, 0.115, 0.048, steel, 0.009, [0, 0, s * -0.17])
    a.box(s * 0.077, 0.236, -0.212, 0.018, 0.034, 0.013, color, 0, flat, true)
  }
  if (long) {
    a.cylinder(0, 0.258, -0.36, 0.083, 0.36, carbon, front)
    a.cylinder(0, 0.258, -0.18, 0.093, 0.067, steel, front)
    a.cylinder(0, 0.258, -0.143, 0.071, 0.021, '#166054', front)
    a.hoop(0, 0.258, -0.131, 0.063, 0.005, color, flat, true)
  }
  // Armored support glove and cuff.
  a.box(-0.24, -0.265, -0.69, 0.19, 0.258, 0.22, black, 0.071, [0.42, -0.32, 0.54])
  a.box(-0.351, -0.364, -0.55, 0.257, 0.209, 0.44, steel, 0.058, [-0.48, -0.48, 0.34])
  a.box(-0.34, -0.358, -0.55, 0.27, 0.23, 0.31, shell, 0.042, [-0.48, -0.48, 0.34])
  a.box(-0.305, -0.32, -0.61, 0.27, 0.234, 0.055, trim, 0.01, [-0.48, -0.48, 0.34])
  for (let j = 0; j < 4; j++) {
    a.box(-0.145, -0.142, -0.835 + j * 0.065, 0.082, 0.184, 0.059, carbon, 0.022, [-0.05, 0, 0.36])
    a.box(-0.17, -0.127, -0.835 + j * 0.065, 0.052, 0.073, 0.054, steel, 0.012, [0, 0, 0.31])
  }
  const rig = a.build(true)
  const logo = paint(256, 96, c => {
    c.fillStyle = '#182535'
    c.fillRect(0, 0, 256, 96)
    c.font = 'bold italic 53px Arial'
    c.fillStyle = '#e7edf4'
    c.fillText(arsenal[id].code, 17, 69)
    c.fillStyle = color
    for (let i = 0; i < 3; i++) c.fillRect(189 + i * 15, 28, 9, 39)
  })
  const label = new T.Mesh(new T.PlaneGeometry(0.135, 0.05), new T.MeshBasicMaterial({ map: logo }))
  label.position.set(0, 0.116, -0.102)
  label.rotation.x = -0.46
  rig.add(label)
  return rig
}
