import * as T from 'three'
import { Parts, glowTexture, paint } from './geometry.ts'
import { maps } from './data.ts'
import type { Match } from './match.ts'
import { gates, frontiers, type Cover } from './space.ts'

const half = Math.PI / 2
const gold = '#ffc776',
  silver = '#dee8fd',
  ink = '#162138'
const still: [number, number, number] = [0, 0, 0]

function orrery(map: number) {
  const a = new Parts(),
    light = maps[map].color
  a.hoop(0, 0, 0, 6.4, 0.32, ink, still, false, 48)
  a.hoop(0, 0, 0.23, 6.43, 0.13, light, still, true, 48)
  a.hoop(0, 0, 0, 5.7, 0.088, gold, still, true, 48)
  a.hoop(0, 0, 0, 4.5, 0.16, silver, [0.84, 0.55, 0], false, 36)
  a.hoop(0, 0, 0, 4.25, 0.09, light, [0.84, 0.55, 0], true, 36)
  for (let i = 0; i < 24; i++) {
    const t = (i * Math.PI) / 12,
      x = Math.sin(t),
      y = Math.cos(t)
    a.box(6.42 * x, 6.42 * y, 0, i % 3 ? 0.19 : 0.58, i % 3 ? 0.75 : 1.84, 0.82, i % 3 ? silver : gold, 0, [
      0,
      0,
      -t
    ])
    if (i % 3 === 0) a.gem(7.48 * x, 7.48 * y, 0, 0.34, 0.83, 0.36, light, [0, 0, -t], true, true)
  }
  for (const s of [-1, 1]) {
    a.gem(0, s * 1.83, 0, 1.5, 1.68, 1.5, silver, still, false, true)
    a.gem(0, s * 1.54, 0, 1.55, 1.18, 1.55, light, still, true, true)
  }
  a.gem(0, 0, 0, 1.15, 1.85, 1.15, '#fff4ae', still, true)
  const group = a.build(true)
  const glow = new T.Sprite(
    new T.SpriteMaterial({
      map: glowTexture(),
      color: light,
      depthWrite: false,
      blending: T.AdditiveBlending
    })
  )
  glow.scale.setScalar(10)
  group.add(glow)
  group.position.set(0, 16, -26)
  return group
}

// The portals share a single transparent draw, even when the camera overlooks the deck.
function portals() {
  const tex = paint(512, 512, c => {
    c.translate(256, 256)
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 250)
    for (const [i, col] of [
      '#6313ec0e',
      '#850eff20',
      '#6512c945',
      '#9952ff87',
      '#faeaffef',
      '#aa41ff00'
    ].entries())
      g.addColorStop(i * 0.2, col)
    c.fillStyle = g
    c.fillRect(-256, -256, 512, 512)
    c.shadowColor = '#a86bff'
    c.shadowBlur = 13
    for (let j = 0; j < 48; j++) {
      c.fillStyle = j % 4 ? '#f5caff' : '#fff'
      c.fillRect(-3, 184, 6, j % 4 ? 21 : 44)
      c.rotate(Math.PI / 24)
    }
    for (const r of [160, 178, 205, 224]) {
      c.strokeStyle = r > 178 ? '#fbd9ff' : '#da9aff'
      c.lineWidth = r === 178 ? 7 : 2
      c.beginPath()
      c.arc(0, 0, r, 0, Math.PI * 2)
      c.stroke()
    }
  })
  tex.center.set(0.5, 0.5)
  const mesh = new T.InstancedMesh(
    new T.PlaneGeometry(5.25, 5.25),
    new T.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      forceSinglePass: true,
      blending: T.AdditiveBlending
    }),
    8
  )
  const stands = new Parts()
  gates.forEach(({ inner, outer }, i) => {
    for (const [j, p] of [inner, outer].entries()) {
      const t = Math.atan2(p.x, p.z)
      mesh.setMatrixAt(2 * i + j, new T.Matrix4().makeRotationY(t).setPosition(p.x, 1.74, p.z))
      for (const s of [-1, 1]) {
        const x = p.x + s * 2.04 * Math.cos(t),
          z = p.z - s * 2.04 * Math.sin(t)
        stands.box(x, 1.14, z, 0.46, 2.28, 0.7, ink, 0, [0, t, -0.13 * s])
        stands.box(x, 1.56, z, 0.5, 0.26, 0.75, frontiers[i].color, 0, [0, t, -0.13 * s], true)
        stands.gem(x, 2.78, z, 0.26, 0.56, 0.26, frontiers[i].color, still, true, true)
      }
    }
  })
  return { mesh, stands: stands.build(), tex }
}

function landmark(walls: Cover[], index: number) {
  const { style, color, x: cx, z: cz } = frontiers[index]
  const a = new Parts()
  for (const b of walls) {
    if (b.style !== style || b.h < 4.8) continue
    const { x, z, h } = b
    const tall = Math.abs(x) > 70 && Math.abs(z) > 70
    if (style === 'garden') {
      const y = h + (tall ? 10 : 5.2)
      a.cylinder(x, (y + h) / 2, z, 0.73, y - h, '#512238', still, false, 0.25, 7)
      for (let j = 0; j < 7; j++) {
        const t = j * 2.4,
          spread = ((j % 3) + 1) * 1.42
        const u = Math.cos(t) * spread,
          v = Math.sin(t) * spread
        a.box(x + u * 0.5, y - 1.6, z + v * 0.5, 0.33, Math.hypot(spread, 3), 0.35, '#5b253d', 0, [
          0,
          -t,
          -Math.atan2(spread, 3)
        ])
        for (let k = 0; k < 3; k++) {
          a.gem(
            x + u,
            y + Math.sin(t) * 1.2 + k * 0.7,
            z + v,
            3.3 - 0.49 * k,
            1.75 - 0.26 * k,
            2.6,
            ['#a92d6a', '#ff78aa', '#ffbed8'][k],
            [0, t, 0.25 * Math.sin(j)]
          )
        }
        if (j % 2) {
          a.box(x + u, y - 2, z + v, 0.06, 3, 0.06, ink)
          a.cylinder(x + u, y - 3.55, z + v, 0.38, 0.9, '#ffb773', still, true, 0.32, 6)
        }
      }
    } else if (style === 'foundry') {
      const height = tall ? 17 : 7
      a.cylinder(x, h + height / 2, z, 2.1, height, '#312039', still, false, 1.68, 10)
      for (let j = 0; j < 4; j++) {
        a.cylinder(x, h + height * (0.38 + 0.18 * j), z, 2.03, 0.84, '#ff5921', still, true, 2.03, 10)
        a.cylinder(x, h + height * (0.38 + 0.18 * j) + 0.46, z, 2.15, 0.3, ink, still, false, 2.15, 10)
      }
      for (let j = 0; j < 6; j++) {
        const t = (j * Math.PI) / 3
        a.box(
          x + Math.sin(t) * 2.08,
          h + height * 0.56,
          z + Math.cos(t) * 2.08,
          0.57,
          height + 0.6,
          0.62,
          '#833c34',
          0,
          [0, t, 0]
        )
      }
      a.cylinder(x, h + height + 0.3, z, 2.25, 0.53, gold, still, true, 1.96, 12)
      a.gem(x, h + height + 3, z, 1.4, 3.6, 1.4, '#ff6437', still, true, true)
      a.gem(x, h + height + 4, z, 0.86, 5, 0.86, '#ffca54', still, true, true)
    } else if (style === 'ice') {
      for (let j = 0; j < 11; j++) {
        const t = j * 2.39,
          s = j === 0 ? 0 : 1.32,
          length = (tall ? 14 : 9) - 0.53 * j
        const px = x + s * Math.sin(t),
          pz = z + s * Math.cos(t)
        const rot: [number, number, number] = [0, t, j * 0.074]
        a.gem(
          px,
          h + length * 0.63,
          pz,
          1.62,
          length,
          1.72,
          ['#238cec', '#39ccd9', '#95ebff'][j % 3],
          rot,
          false,
          true
        )
        a.gem(px, h + length * 0.66, pz, 0.85, length * 1.034, 0.72, '#b6ffff', rot, true, true)
      }
    } else {
      const y = h + (tall ? 17 : 8)
      a.cylinder(x, (y + h) / 2, z, 2.34, y - h, '#e7ab64', still, false, 1.28, 4)
      for (let j = 0; j < 4; j++)
        a.cylinder(x, y - 1.3 - j * 0.62, z, 1.82, 0.25, ink, still, false, 1.82, 4)
      a.cylinder(x, y + 0.9, z, 1.88, 2, '#f8ffe1', still, true, 0, 4)
      a.hoop(x, y - 1, z, 3.5, 0.2, color, [half, 0.21, 0], true, 18)
      a.gem(x, y + 3.56, z, 0.61, 1.26, 0.61, '#61fff3', still, true, true)
    }
  }
  if (style === 'garden') {
    // A floating shrine lintel across the clear diagonal.
    for (let i = 0; i < 2; i++) {
      a.box(cx, 8 + 2 * i, cz, 15 + 2 * i, 0.67, 0.98, '#cc3036', 0, [0, -Math.PI / 4, 0])
      a.box(cx, 8.45 + 2 * i, cz, 16 + 2 * i, 0.21, 1.28, ink, 0, [0, -Math.PI / 4, 0])
    }
    for (const s of [-1, 1]) {
      a.cylinder(cx + s * 4, 6.5, cz + s * 4, 0.52, 9, '#dd3148')
      a.cylinder(cx + s * 4, 2, cz + s * 4, 0.51, 0.8, gold, still, true)
    }
  }
  const district = a.build()
  // A single local cloud of petals, sparks or ice dust for this district.
  const positions = []
  for (let i = 0; i < 210; i++)
    positions.push(Math.sin(8.7 * i) * 16, 1 + ((i * 2.79) % 12), Math.cos(i * 11.71) * 16)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  const motes = new T.Points(
    geometry,
    new T.PointsMaterial({ color, size: style === 'garden' ? 0.136 : 0.089 })
  )
  motes.position.set(cx, 0, cz)
  district.add(motes)
  return { district, motes }
}
function crystal(color: string) {
  const a = new Parts()
  a.gem(0, 0, 0, 0.84, 1.54, 0.84, color, still, false, true)
  a.gem(0, 0, 0, 0.52, 1.72, 0.52, '#ffffcb', still, true, true)
  for (const s of [-1, 1]) a.hoop(0, 0, 0, 1.26, 0.063, color, [half, s * 0.64, 0], true, 22)
  const obj = a.build(true)
  const halo = new T.Sprite(
    new T.SpriteMaterial({ map: glowTexture(), color, depthWrite: false, blending: T.AdditiveBlending })
  )
  halo.scale.setScalar(6)
  obj.add(halo)
  return obj
}
export class Scenery {
  private sun: T.Group
  private portal = portals()
  private regions: ReturnType<typeof landmark>[] = []
  private cores: T.Group[] = []
  private arrows: T.Sprite[]
  constructor(scene: T.Scene, walls: Cover[], map: number, arrows: T.Sprite[]) {
    this.arrows = arrows
    this.sun = orrery(map)
    scene.add(this.sun, this.portal.mesh, this.portal.stands)
    for (const [i, f] of frontiers.entries()) {
      const region = landmark(walls, i)
      this.regions.push(region)
      const core = crystal(f.color)
      core.position.set(f.x, 2.27, f.z)
      core.visible = false
      this.cores.push(core)
      scene.add(core, region.district)
    }
  }
  update(g: Match) {
    const time = g.time
    this.portal.tex.rotation = time * 0.23
    this.portal.mesh.material.opacity = 0.88 + 0.11 * Math.cos(time * 3.6)
    this.sun.rotation.set(0.04 * Math.sin(time), 0.14 * Math.sin(0.24 * time), time * 0.12)
    for (const sign of this.arrows) sign.visible = sign.position.distanceToSquared(g.p) < 34 ** 2
    for (let i = 0; i < this.regions.length; i++) {
      const { district, motes } = this.regions[i],
        core = this.cores[i]
      const d = motes.position.distanceToSquared(g.p)
      district.visible = d < 102 ** 2
      motes.visible = d < 44 ** 2
      motes.rotation.y = time * 0.056
      motes.position.y = 0.83 * Math.sin(time * 1.75)
      core.visible = g.expedition && !g.collected.has(i) && d < 82 ** 2
      core.rotation.y = time * 1.35
      core.position.y = 2.32 + 0.29 * Math.sin(time * 2)
    }
  }
}
