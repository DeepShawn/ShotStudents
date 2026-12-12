import * as T from 'three'
import { Parts, glowTexture, paint } from './geometry.ts'
import { districts, pads, limit } from './space.ts'

export function signage(scene: T.Scene, map: number) {
  const base = new T.PlaneGeometry(1, 1)
  const glowMap = glowTexture()
  const arrows: T.Sprite[] = []
  const arrow = new T.SpriteMaterial({
    map: paint(128, 128, c => {
      c.strokeStyle = '#a9ffff'
      c.shadowColor = '#00ddff'
      c.shadowBlur = 12
      c.lineWidth = 14
      for (const y of [26, 64]) {
        c.beginPath()
        c.moveTo(20, y + 30)
        c.lineTo(64, y)
        c.lineTo(108, y + 30)
        c.stroke()
        c.stroke()
      }
    }),
    depthWrite: false,
    transparent: true
  })
  for (const p of pads) {
    const sign = new T.Sprite(arrow)
    sign.scale.setScalar(1.06)
    sign.position.set(p.x, 0.8, p.z)
    arrows.push(sign)
    scene.add(sign)
  }
  for (const [i, name] of districts.entries()) {
    const sign = paint(640, 188, c => {
      const color = i % 2 ? '#64ffbe' : '#ffca55'
      c.fillStyle = '#07162c'
      c.fillRect(0, 0, 640, 188)
      c.fillStyle = color
      c.fillRect(0, 0, 172, 188)
      c.fillRect(172, 0, 468, 7)
      c.fillRect(172, 181, 468, 7)
      c.fillStyle = '#102645'
      c.font = '900 italic 148px Arial'
      c.fillText('NESW'[i], 25, 148)
      c.fillStyle = '#fff'
      c.font = 'bold 75px "Noto Sans CJK SC",sans-serif'
      c.fillText(name, 214, 97)
      c.fillStyle = color
      c.font = 'bold 29px Arial'
      c.fillText('0' + (i + 1) + '   /   ' + ['SHIPYARD', 'CARGO', 'LANDING', 'ARRAY'][i], 218, 150)
      for (let k = 0; k < 4; k++) c.fillRect(543 + k * 16, 43, 8, 108)
    })
    const label = new T.Mesh(base, new T.MeshBasicMaterial({ map: sign }))
    const yaw = (-i * Math.PI) / 2
    label.position.set(-Math.sin(yaw) * (limit + 1.6), 2.38, -Math.cos(yaw) * (limit + 1.6))
    label.rotation.y = yaw
    label.scale.set(8.5, 2.5, 1)
    scene.add(label)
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
  sun.position.set(-55, 6, -132)
  sun.scale.set(51, 51, 1)
  scene.add(sun)
  const haze = sun.clone()
  haze.scale.set(102, 19, 1)
  scene.add(haze)
  return arrows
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
