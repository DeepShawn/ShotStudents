import * as T from 'three'
import { maps } from './data.ts'
import { Parts, glowTexture, paint } from './geometry.ts'
import type { Cover } from './space.ts'

export function signage(scene: T.Scene, walls: Cover[], map: number) {
  const theme = maps[map]
  const sign = paint(384, 384, c => {
    c.fillStyle = '#dceafa'
    c.textAlign = 'center'
    c.font = '900 italic 161px Arial'
    c.fillText(theme.code, 192, 149, 376)
    c.fillStyle = '#a9c9de'
    c.font = 'bold 35px Arial'
    c.fillText(['O R B I T A L', 'S O L A R', 'A U R O R A'][map], 192, 202)
    for (let i = 0; i < 15; i++) c.fillRect(10 + 25 * i, 235, i % 2 ? 5 : 14, 27)
    c.fillStyle = theme.trim
    for (let i = 0; i < 9; i++) {
      c.beginPath()
      c.moveTo(i * 44 + 26, 306)
      c.lineTo(i * 44 + 45, 306)
      c.lineTo(i * 44 + 18, 372)
      c.lineTo(i * 44 - 1, 372)
      c.fill()
    }
  })
  const material = new T.MeshBasicMaterial({
    map: sign,
    transparent: true,
    depthWrite: false,
    opacity: 0.93
  })
  const base = new T.PlaneGeometry(1, 1)
  for (const b of walls)
    if (b.h > 3) {
      for (const axis of [0, 1])
        for (const s of [-1, 1]) {
          const label = new T.Mesh(base, material)
          const d = axis ? b.w : b.d
          const width = axis ? b.d : b.w
          const size = Math.min(1.14, width * 0.34, b.h * 0.22)
          label.scale.set(size, size, 1)
          label.rotation.y = axis ? (s * Math.PI) / 2 : s === 1 ? 0 : Math.PI
          label.position.set(
            b.x + (axis ? s * (d / 2 + 0.065) : 0),
            b.h * 0.685,
            b.z + (axis ? 0 : s * (d / 2 + 0.065))
          )
          scene.add(label)
        }
    }
  const glowMap = glowTexture()
  const g = new T.SpriteMaterial({
    map: glowMap,
    color: theme.color,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    opacity: 0.73
  })
  for (const wall of walls) {
    for (const s of [-1, 1]) {
      const halo = new T.Sprite(g)
      halo.position.set(wall.x, wall.h * 0.46, wall.z + s * (wall.d * 0.5 + 0.12))
      halo.scale.set(1.57, 0.76, 1)
      scene.add(halo)
    }
  }
  const sun = new T.Sprite(
    new T.SpriteMaterial({
      map: glowMap,
      color: map === 2 ? '#c69cff' : '#ff9355',
      depthWrite: false,
      opacity: 0.86,
      transparent: true,
      blending: T.AdditiveBlending,
      fog: false
    })
  )
  sun.position.set(-33, 3, -79)
  sun.scale.set(51, 51, 1)
  scene.add(sun)
  const haze = sun.clone()
  haze.scale.set(102, 19, 1)
  scene.add(haze)
}

export function flyby() {
  const a = new Parts()
  a.box(0, 0, 0, 5.2, 0.56, 1.32, '#455f7c', 0.21)
  a.box(1.15, 0.24, 0, 1.7, 0.42, 1.1, '#273e58', 0.14, [0, 0, -0.19])
  a.box(2.14, 0.27, 0, 1.16, 0.22, 0.91, '#b2c7d5', 0.07, [0, 0, -0.2])
  a.box(-1.46, 0.24, 0, 1.6, 0.7, 1.13, '#ceddeb', 0.16)
  for (const s of [-1, 1]) {
    a.box(-0.51, 0.01, s * 1.39, 1.36, 0.19, 2.76, '#8fa8bc', 0, [0, -s * 0.72, 0])
    a.box(-1.49, 0.04, s * 2.43, 1.57, 0.41, 0.4, '#344457', 0.12)
    a.box(-1.79, 0.38, s * 0.55, 0.52, 0.83, 0.21, '#ea5827', 0, [0, 0, 0.44])
    a.box(-2.4, 0.01, s * 2.43, 0.38, 0.19, 0.25, '#d0f9ff', 0, [0, 0, 0], true)
    a.box(-6.1, 0.01, s * 2.43, 7.4, 0.042, 0.09, '#89f6ff', 0, [0, 0, 0], true)
  }
  return a.build()
}
