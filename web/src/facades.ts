import * as T from 'three'
import { maps } from './data.ts'
import { paint } from './geometry.ts'
import { frontiers, type Cover } from './space.ts'

// Nine padded atlas cells. Grooves, trim, signage and occlusion stay sharp at arm's length
// without requiring a separate mesh or transparent layer on each side of every building.
const cell = 352
const width = 336
const panel = { cargo: 1, bay: 2, relay: 3, garden: 4, foundry: 5, ice: 6, ruins: 7 }
function atlas(map: number) {
  const theme = maps[map]
  return paint(cell * 3, cell * 3, c => {
    const box = (x: number, y: number, w: number, h: number, color: string | CanvasGradient) => {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    const gradient = (...colors: string[]) => {
      const g = c.createLinearGradient(0, 0, 0, width)
      colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
      return g
    }
    const ink = '#0b1629'
    const silver = gradient('#f3faff', '#a3bbce', '#6b879f', '#a4bfd4', '#445578')
    const steel = gradient('#435571', '#22334e', '#4b6180', '#18273d')
    function lamp(x: number, y: number, w: number, h: number, col: string) {
      c.shadowColor = col
      c.shadowBlur = 16
      box(x, y, w, h, col)
      box(x, y, w, h, col)
      c.shadowBlur = 0
      box(x + 1, y + 1, w - 2, Math.max(1, h * 0.37), '#ffffffbd')
    }
    for (let i = 0; i < 9; i++) {
      const col = frontiers[i - 4]?.color ?? theme.color,
        trim = i >= 4 && i < 8 ? col : theme.trim
      c.save()
      c.translate((i % 3) * cell + 8, Math.floor(i / 3) * cell + 8)
      box(-8, -8, cell, cell, ink)
      box(2, 2, 332, 332, silver)
      box(8, 9, 320, 316, steel)
      box(22, 26, 292, 289, ink)
      box(24, 33, 288, 273, gradient('#0d1625', '#344662', '#182539', '#253454'))
      if (i === 0 || i === 2 || i === 3) {
        box(19, 49, 298, 43, trim)
        box(25, 52, 286, 4, '#ffffffa0')
        for (let k = 0; k < 3; k++) {
          box(29, 102 + k * 42, 278, 39, gradient('#18223d', '#09162a', '#4b607c'))
          box(30, 138 + k * 42, 276, 2, '#a5d6ee80')
          for (let j = 0; j < 8; j++) {
            box(31 + 35 * j, 106 + k * 42, 2, 31, '#a2cef05c')
            if ((k + j * 3) % 5 < 2) box(34 + 35 * j, 109 + k * 42, 28, 25, '#44c7ff45')
          }
        }
        if (i !== 2) {
          box(74, 96, 188, 137, ink)
          box(79, 99, 178, 131, steel)
          box(82, 102, 172, 123, '#142339')
          c.textAlign = 'center'
          c.fillStyle = '#e7f4ff'
          c.font = 'italic 900 80px Arial'
          c.fillText(i === 0 ? theme.code : 'R' + (map + 1), 168, 178, 142)
          c.font = 'bold 18px Arial'
          c.fillText(i === 0 ? ['O R B I T A L', 'S O L A R', 'A U R O R A'][map] : 'R E L A Y', 168, 207)
        }
        lamp(35, 64, 266, 6, col)
        for (let j = 0; j < 7; j++) box(39, 239 + j * 8, 258, 5, ink)
        for (const x of [34, 288]) {
          box(x, 93, 14, 143, steel)
          lamp(x + 4, 105, 6, 115, col)
        }
      } else if (i === 1 || i === 8) {
        box(25, 33, 286, 270, i === 8 ? steel : silver)
        for (let j = 0; j < 12; j++) {
          const x = 34 + j * 23
          box(x, 44, 14, 245, '#131d2a85')
          box(x + 2, 48, 2, 238, '#1023369f')
          box(x + 14, 44, 2, 245, '#c4d6efb0')
        }
        for (const x of [51, 257]) {
          box(x, 22, 27, 297, ink)
          box(x + 4, 22, 19, 292, i === 8 ? silver : trim)
          for (const y of [57, 240]) box(x - 3, y, 33, 35, steel)
        }
        box(103, 113, 130, 105, ink)
        box(107, 117, 122, 97, steel)
        box(113, 128, 110, 61, ink)
        lamp(127, 151, 82, 14, col)
        for (let j = 0; j < 12; j++) box(120 + j * 8, 195, j % 3 ? 3 : 5, 11, '#a2c6dc')
      } else {
        box(
          26,
          32,
          284,
          270,
          [
            gradient('#481b41', '#9a365a', '#351638'),
            gradient('#2a2234', '#802d17', '#231a35'),
            gradient('#235181', '#11cbea', '#112657'),
            gradient('#917252', '#ffdc90', '#905f4b')
          ][i - 4]
        )
        if (i === 4) {
          for (let j = 0; j < 9; j++) box(34 + j * 32, 33, 7, 265, '#301832')
          for (let j = 0; j < 7; j++) box(26, 44 + 40 * j, 284, 6, '#2b142a')
          c.fillStyle = '#ffcbad'
          c.beginPath()
          c.arc(168, 162, 74, 0, Math.PI * 2)
          c.fill()
          for (let j = 0; j < 41; j++) {
            c.fillStyle = ['#ffa2bb', '#ff6294', '#fff2d9'][j % 3]
            c.beginPath()
            c.ellipse(40 + ((j * 71) % 260), 65 + ((j * 49) % 210), 4, 10, j * 0.65, 0, Math.PI * 2)
            c.fill()
          }
          box(28, 254, 280, 10, '#d88a55')
        } else if (i === 5) {
          for (let j = 0; j < 10; j++) {
            box(39, 52 + j * 23, 256, 19, ink)
            lamp(47, 64 + j * 23, 242, 6, '#ff6d20')
          }
          for (let j = 0; j < 5; j++) box(54 + 53 * j, 40, 17, 250, steel)
        } else if (i === 6) {
          for (let j = 0; j < 24; j++) {
            c.fillStyle = ['#d5ffff55', '#19229457', '#3a5beb80', '#98fff786'][j % 4]
            c.beginPath()
            c.moveTo(30 + j * 10, 297)
            c.lineTo(30 + ((j * 59) % 270), 45 + ((j * 23) % 160))
            c.lineTo(68 + j * 10, 297)
            c.fill()
          }
        } else {
          for (let j = 0; j < 5; j++) {
            box(27, 58 + 54 * j, 282, 4, '#61433e')
            box(28, 62 + 54 * j, 282, 2, '#fff4b8')
            for (const x of [40, 267]) box(x, 70 + j * 45, 29, 29, ink)
          }
          c.save()
          c.translate(168, 162)
          c.rotate(Math.PI / 4)
          for (let j = 0; j < 5; j++) {
            const a = 82 - j * 16
            box(-a, -a, 2 * a, 2 * a, [ink, '#ffc355', '#243a4d', '#8affea', '#149591'][j])
          }
          c.restore()
        }
        for (const y of [39, 288]) lamp(33, y, 270, 5, col)
      }
      for (const x of [3, 302]) {
        box(x, 25, 31, 285, ink)
        box(x + 2, 27, 27, 281, silver)
        box(x + 4, 29, 4, 277, '#f4faff96')
        box(x, 46, 31, 42, trim)
        for (const y of [34, 110, 218, 290]) {
          box(x + 10, y, 10, 10, ink)
          box(x + 11, y + 7, 8, 3, '#9bbbcb')
        }
        for (let j = 0; j < 4; j++) box(x + 4, 237 + j * 10, 22, 5, ink)
      }
      box(0, 0, 336, 8, '#e7f6ff')
      box(0, 11, 336, 6, '#b4cbde')
      lamp(0, 21, 336, 5, col)
      box(0, 310, 336, 17, steel)
      box(0, 327, 336, 9, ink)
      for (let j = 0; j < 9; j++) box(104 + 15 * j, 314, 9, 8, trim)
      c.restore()
    }
  })
}

export function buildings(walls: Cover[], map: number) {
  const texture = atlas(map)
  texture.anisotropy = 4
  const geometry = new T.BufferGeometry()
  const vertices: number[] = [],
    uv: number[] = [],
    colors: number[] = [],
    index: number[] = []
  // Wind each face counterclockwise from the outside.
  function face(
    x: number,
    y: number,
    z: number,
    dx: number,
    dz: number,
    h: number,
    depth: number,
    tile: number,
    brightness: number,
    split = true
  ) {
    // Repeat panels on long cargo walls rather than stretching the artwork.
    const panels = h && split ? Math.min(4, Math.max(1, Math.round(Math.abs(dx + dz) / (1.35 * h)))) : 1
    if (panels > 1) {
      for (let i = 0; i < panels; i++)
        face(
          x + (dx * i) / panels,
          y,
          z + (dz * i) / panels,
          dx / panels,
          dz / panels,
          h,
          0,
          i % 2 === 1 && tile >= 4 ? 8 : tile,
          brightness,
          false
        )
      return
    }
    const n = vertices.length / 3
    const u = ((tile % 3) * cell + 8) / (3 * cell),
      v = 1 - (Math.floor(tile / 3) * cell + 8) / (3 * cell),
      s = width / (3 * cell)
    vertices.push(x, y, z, x + dx, y, z + dz, x + dx, y + h, z + dz - depth, x, y + h, z - depth)
    uv.push(u, v - s, u + s, v - s, u + s, v, u, v)
    for (const k of [h ? 0.54 : 1, h ? 0.54 : 1, 1.12, 1.12])
      colors.push(k * brightness, k * brightness, k * brightness)
    index.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  for (const b of walls) {
    const { w, h, d } = b,
      l = b.x - w / 2,
      r = l + w,
      t = b.z - d / 2,
      f = t + d
    const tile = b.style ? panel[b.style] : h > 3 ? 0 : 1
    face(l, 0, f, w, 0, h, 0, tile, 0.96)
    face(r, 0, t, -w, 0, h, 0, tile, 1.18)
    face(r, 0, f, 0, -d, h, 0, tile, 0.79)
    face(l, 0, t, 0, d, h, 0, tile, 1.38)
    face(l, h, f, w, 0, 0, d, 8, 1.46)
  }
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  geometry.setIndex(index)
  return new T.Mesh(geometry, new T.MeshBasicMaterial({ map: texture, vertexColors: true }))
}
