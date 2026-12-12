import * as T from 'three'
import { signage } from './details.ts'
import { maps } from './data.ts'
import { paint, Parts, lights } from './geometry.ts'
import { deckSize, limit, pads, stations, gates, frontiers, type Cover } from './space.ts'
import { buildings } from './facades.ts'
import { Scenery } from './scenery.ts'
import { landmarks } from './landmarks.ts'

const half = Math.PI / 2
const steel = '#405470',
  dark = '#1e3048',
  iron = '#243753',
  white = '#cddce6'
const palette = ['#b3ccf8', '#ffb488', '#bfa9ff']
export function sky(panorama: T.Texture, map: number) {
  // Use the sphere's equirectangular UVs to avoid per-pixel trigonometry on mobile.
  const material = new T.ShaderMaterial({
    depthWrite: false,
    side: T.BackSide,
    uniforms: { atlas: { value: panorama }, variant: { value: map } },
    vertexShader: `varying vec2 coords;
    void main(){
      coords=vec2(.277-uv.x,uv.y);
      vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_Position=p.xyww;
    }`,
    fragmentShader: `uniform sampler2D atlas;
    uniform int variant;
    varying vec2 coords;
    void main(){
      vec2 st=vec2(fract(coords.x),coords.y);
      vec3 color=texture2D(atlas,coords).rgb;
      if(st.x<.026)color=mix(texture2D(atlas,vec2(1.-st.x,st.y)).rgb,color,smoothstep(.0,.026,st.x));
      if(variant==1) color=vec3(color.b*1.15+color.r*.3,color.g*.69+color.r*.2,color.r*.69+color.b*.18);
      if(variant==2) color=vec3(color.b*.56+color.r*.3,color.g*.48,color.b*1.07+color.r*.2);
      gl_FragColor=vec4(color,1.);
      #include <colorspace_fragment>
    }`
  })
  const mesh = new T.Mesh(new T.SphereGeometry(100, 32, 20), material)
  // Let the opaque geometry reject covered panorama pixels in the depth test.
  mesh.renderOrder = 1000
  return mesh
}

// One atlas per arena bakes the plate seams, landing marks, contact shadows and projected shadows.
function deck(walls: Cover[], map: number) {
  const theme = maps[map]
  const size = 2048
  const texture = paint(size, size, c => {
    const s = size / deckSize
    function line(x: number, y: number, w: number, h: number, color: string) {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    c.scale(s, s)
    let seed = 4711
    const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
    // Layers stay independent so a 160 m deck still has fine panel edges at the player's feet.
    line(0, 0, deckSize, deckSize, '#546783')
    c.translate(deckSize / 2, deckSize / 2)
    for (const f of frontiers) {
      const x = f.x > 0 ? 40 : -80,
        z = f.z > 0 ? 40 : -80
      line(x, z, 40, 40, ['#743954', '#602e28', '#247099', '#907451'][frontiers.indexOf(f)])
      line(x + 0.4, z + 0.4, 39.2, 39.2, f.color + '55')
      line(x + 0.55, z + 0.55, 38.9, 38.9, '#14244671')
      const light = c.createRadialGradient(f.x, f.z, 1, f.x, f.z, 16)
      light.addColorStop(0, f.color + 'ee')
      light.addColorStop(1, f.color + '00')
      c.fillStyle = light
      c.fillRect(x, z, 40, 40)
      c.strokeStyle = f.color
      c.lineWidth = 0.14
      for (const r of [2.65, 3.1, 6, 15]) {
        c.beginPath()
        c.arc(f.x, f.z, r, 0, Math.PI * 2)
        c.stroke()
      }
      c.save()
      c.translate(f.x, f.z)
      c.rotate(Math.atan2(-f.x, -f.z))
      line(-2, -23, 4, 20, '#10172e88')
      for (const s of [-1, 1]) {
        line(2 * s, -23, 0.15, 20, f.color)
        for (let j = 4; j < 21; j += 3) line(s * 1.5, -j, 0.17, 1.1, f.color)
      }
      c.restore()
    }
    for (let i = 0; i < 4; i++) {
      line(-39.8, -39.8, 79.6, 3.6, '#1b2942')
      line(-38, -39.6, 76, 0.12, theme.color)
      for (let j = -37; j < 38; j += 2) line(j, -38, 1, 0.13, '#d8ecffbd')
      line(-4, -78, 8, 38, '#202d47')
      line(-2.6, -78, 5.2, 38, '#425377')
      for (const s of [-1, 1]) {
        line(2.6 * s, -78, 0.12, 38, '#e6eafa')
        line(3.1 * s, -78, 0.12, 38, theme.trim)
      }
      for (let j = -78; j < -40; j += 3) line(-0.1, j, 0.2, 1.6, '#cbdbe6')
      c.rotate(half)
    }
    line(-36, -36, 72, 72, '#607693')
    line(-22.4, -22.4, 44.8, 44.8, '#344764')
    line(-17.6, -17.6, 35.2, 35.2, '#72859b')
    for (let j = 0; j < 3600; j++)
      line(random() * deckSize - 80, random() * deckSize - 80, random() * 0.45, 0.08, '#101d3818')
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (let i = 0; i < 4; i++) {
      const outer = limit - 0.6
      line(-outer, -outer, outer * 2, 0.16, theme.trim)
      line(-36.7, -36.7, 73.4, 0.085, '#baceda')
      for (let j = -78; j < 78; j += 0.6) line(j, -outer + 0.26, 0.14, 0.23, theme.trim)
      // Two uninterrupted travel lanes: the central cross and a ring through all eight lifts.
      for (const dir of [-1, 1]) {
        line(dir * 2.42 - 0.05, -36.65, 0.1, 31.55, '#cee3f0')
        line(dir * 2.62 - 0.055, -36.65, 0.11, 17, theme.trim)
        line(-17.5, -20 + dir * 2.27, 35, 0.105, '#4bcedb')
        for (let j = 0; j < 8; j++) line(dir * 2.94 - 0.12, -36.1 + j * 0.56, 0.24, 0.18, '#d6ecfa')
        for (let j = 0; j < 3; j++) {
          c.save()
          c.translate(dir * 0.39, -16.85 + j * 0.59)
          c.rotate(dir * 0.5)
          line(-0.47, -0.105, 0.94, 0.21, '#92f5ff')
          c.restore()
        }
      }
      for (let j = -17; j < 18; j++) if (Math.abs(j) > 2) line(j, -20, 0.44, 0.14, '#72e8f4ae')
      for (let j = -29; j < -5; j++)
        if (Math.abs(j + 20) > 2 && Math.abs(j + 26) > 1) line(-0.1, j, 0.2, 0.34, '#d1e0e7a0')
      line(-2.3, -27.12, 4.6, 2.24, '#0c213977')
      c.font = '900 italic 1.55px Arial'
      c.fillStyle = '#ebf6ff'
      c.fillText(['N', 'E', 'S', 'W'][i] + ' 0' + (i + 1), 0, -26, 4.2)
      c.lineWidth = 0.175
      c.strokeStyle = theme.trim
      c.beginPath()
      c.arc(0, -33, 2.05, 0, Math.PI * 2)
      c.stroke()
      for (let j = 0; j < 6; j++) {
        c.save()
        c.translate(-2.22, -9 + 0.22 * j)
        c.rotate(0.46)
        line(0, 0, 0.28, 0.086, '#ffb438')
        c.restore()
      }
      c.rotate(half)
    }
    c.fillStyle = '#132940'
    c.beginPath()
    c.arc(0, 0, 4.6, 0, 2 * Math.PI)
    c.fill()
    for (let j = 0; j < 64; j++) {
      line(-0.054, -4.46, 0.108, j % 4 === 0 ? 0.51 : 0.26, j % 4 === 0 ? '#f1ffff' : theme.color)
      c.rotate(Math.PI / 32)
    }
    for (let j = 0; j < 3; j++) {
      c.beginPath()
      c.ellipse(0, 0, 1.2, 3, (j * Math.PI) / 3, 0, Math.PI * 2)
      c.strokeStyle = theme.color
      c.lineWidth = 0.09
      c.stroke()
    }
    c.fillStyle = theme.trim
    c.beginPath()
    c.arc(0, 0, 0.79, 0, 2 * Math.PI)
    c.fill()
    c.font = 'bold 1.2px Arial'
    for (let i = 0; i < 4; i++) {
      c.fillStyle = '#e2e8eaaf'
      c.fillText(theme.code, 0, 10)
      c.lineWidth = 0.13
      c.strokeStyle = theme.trim
      c.beginPath()
      c.arc(0, 0, 4.3, 0.12, half - 0.12)
      c.stroke()
      c.lineWidth = 0.04
      c.strokeStyle = '#eaf8ff'
      c.beginPath()
      c.arc(0, 0, 3.8, 0.02, half - 0.02)
      c.stroke()
      c.rotate(half)
    }
    for (const { x, z, w, d, h } of walls) {
      const border = h > 3 ? '#aaccdf82' : '#d398446e'
      c.strokeStyle = border
      c.lineWidth = 0.12
      c.strokeRect(x - w / 2 - 0.36, z - d / 2 - 0.36, w + 0.72, d + 0.72)
      const l = x - w / 2,
        r = x + w / 2,
        t = z - d / 2,
        b = z + d / 2,
        dx = 0.92 * h,
        dy = 0.62 * h
      c.fillStyle = '#07183069'
      c.beginPath()
      c.moveTo(l, t)
      c.lineTo(r, t)
      c.lineTo(r + dx, t + dy)
      c.lineTo(r + dx, b + dy)
      c.lineTo(l + dx, b + dy)
      c.lineTo(l, b)
      c.fill()
      c.fillStyle = '#031224'
      c.shadowColor = '#031127'
      c.shadowBlur = 14
      c.fillRect(l, t, w, d)
      c.fillRect(l, t, w, d)
      c.shadowBlur = 0
    }
    // Draw the illuminated lift rings and portal footprints only once at map creation.
    for (const pad of [...pads, ...stations, ...gates.flatMap(g => [g.inner, g.outer])]) {
      const supply = 'kind' in pad
      const lift = pads.includes(pad)
      const color = supply ? (pad.kind === 'health' ? '#56ffa4' : '#ffcc43') : lift ? '#5bfaff' : '#e798ff'
      const r = supply ? 1.28 : 1.7
      c.save()
      c.translate(pad.x, pad.z)
      c.fillStyle = '#061b30'
      c.shadowColor = color
      c.shadowBlur = 13
      c.beginPath()
      c.arc(0, 0, r + 0.12, 0, Math.PI * 2)
      c.fill()
      c.shadowBlur = 0
      for (const radius of [r, r - 0.34]) {
        c.strokeStyle = color
        c.lineWidth = radius === r ? 0.15 : 0.06
        c.beginPath()
        c.arc(0, 0, radius, 0, 2 * Math.PI)
        c.stroke()
      }
      for (let j = 0; j < 16; j++) {
        line(-0.16, r - 0.22, 0.32, 0.1, color)
        if (j % 4 === 0) {
          c.strokeStyle = color
          c.lineWidth = 0.14
          c.beginPath()
          c.moveTo(-0.45, 0.88)
          c.lineTo(0, 0.57)
          c.lineTo(0.45, 0.88)
          c.stroke()
        }
        c.rotate(Math.PI / 8)
      }
      c.restore()
    }
  })
  const detail = paint(512, 512, c => {
    c.fillStyle = '#545971'
    c.fillRect(0, 0, 512, 512)
    for (let j = 0; j < 16; j++) {
      c.save()
      c.translate((j % 4) * 128, Math.floor(j / 4) * 128)
      c.fillStyle = ['#d8dde7', '#ced6da', '#ebebeb'][j % 3]
      c.beginPath()
      c.roundRect(1, 1, 126, 126, 6)
      c.fill()
      c.fillStyle = '#fff'
      c.fillRect(5, 1, 117, 1.5)
      c.fillRect(1, 5, 1.5, 117)
      c.fillStyle = '#87899b'
      c.fillRect(4, 125, 120, 1.6)
      for (const x of [7, 118])
        for (const y of [7, 118]) {
          c.fillStyle = '#656981'
          c.fillRect(x, y, 3, 3)
          c.fillStyle = '#fff'
          c.fillRect(x, y + 3, 3, 1)
        }
      if (j % 3 === 0) {
        c.fillStyle = '#718399'
        for (let k = 0; k < 10; k++) c.fillRect(24 + 5 * k, 9, 2.6, 8)
        c.fillRect(76, 10, 26, 2)
      }
      c.restore()
    }
  })
  detail.wrapS = detail.wrapT = T.RepeatWrapping
  detail.repeat.set(deckSize / 10, deckSize / 10)
  texture.anisotropy = detail.anisotropy = 4
  const mesh = new T.Mesh(
    new T.PlaneGeometry(deckSize, deckSize),
    new T.MeshBasicMaterial({
      map: detail,
      lightMap: texture,
      lightMapIntensity: Math.PI * 1.48
    })
  )
  mesh.rotation.x = -half
  return mesh
}

function skyline(a: Parts, map: number) {
  const theme = maps[map]
  for (let i = 0; i < 39; i++) {
    const angle = i * 2.39996,
      r = 120 + (i % 4) * 12,
      x = Math.sin(angle) * r,
      z = Math.cos(angle) * r
    if (z < 0 && Math.abs(x) < r * 0.42) continue
    const h = 12 + ((i * 17) % 33),
      width = 4 + (i % 4)
    a.box(x, h / 2 - 9, z, width, h + 18, width, steel)
    a.box(x, h * 0.5 - 1, z, width * 0.78, h + 3, width * 1.1, white)
    a.box(x, h + 1.1, z, 0.16, 6 + (i % 5), 0.16, dark)
    a.box(x, h + 4 + (i % 5) / 2, z, 0.25, 0.27, 0.25, '#ffd392', 0, [0, 0, 0], true)
    for (let j = 0; j < 2; j++)
      a.box(
        x,
        h - 1 - j * 1.1,
        z,
        width + 0.1,
        0.26,
        width + 0.1,
        j === 1 ? theme.color : dark,
        0,
        [0, 0, 0],
        j === 1
      )
    a.box(x, h - 6, z, width + 0.45, 1.3, width + 0.45, theme.trim)
    if (i % 7 === 0) a.hoop(x, h - 3, z, width * 1.1, 0.23, theme.color, [half, 0, 0], true, 16)
  }
  for (let i = 0; i < 4; i++) {
    const x = (i % 2 ? 1 : -1) * (i < 2 ? 71 : 86),
      z = i < 2 ? -88 : 75
    const top = i < 2 ? 13 : 18
    a.box(x, top / 2 - 5, z, 3, top + 10, 4, iron, 0.25)
    a.box(x, top * 0.54, z, 2.8, top, 3.6, white, 0.24, [0, 0, x > 0 ? 0.09 : -0.09])
    a.box(x, top - 0.8, z, 3.6, 1.5, 4.2, steel, 0.22)
    a.box(x, top - 1, z, 3.68, 0.13, 4.25, theme.color, 0, [0, 0, 0], true)
    a.box(x, top + 1, z, 0.19, 6, 0.2, iron)
    a.box(x, top + 4, z, 0.24, 0.3, 0.24, '#ff4842', 0, [0, 0, 0], true)
    for (const s of [-1, 1]) {
      a.box(x + s * 0.92, top * 0.5, z, 0.44, top, 4.15, theme.trim)
      a.box(x + s * 0.52, top * 0.5, z, 0.16, top - 0.1, 4.17, theme.color, 0, [0, 0, 0], true)
    }
  }
  if (map !== 0) {
    for (let n = 0; n < 2; n++) {
      const r = 8 + n * 1.3
      a.hoop(map === 1 ? -20 : 22, 18, -110, r, 0.5, steel, [0.12, 0, 0], false, 32)
      a.hoop(map === 1 ? -20 : 22, 18, -110, r - 0.32, 0.16, theme.color, [0.12, 0, 0], true, 32)
    }
  }
}
export function arena(scene: T.Scene, walls: Cover[], map: number) {
  const theme = maps[map]
  lights(scene, theme.light)
  scene.fog = new T.FogExp2(palette[map], 0.0082)
  scene.add(deck(walls, map), buildings(walls, map))
  const a = new Parts()
  for (const s of [-1, 1])
    for (const axis of [0, 1]) {
      const rail = (
        center: number,
        y: number,
        w: number,
        h: number,
        d: number,
        col: string,
        bright = false
      ) => {
        a.box(
          axis ? center : s * (limit + 0.4),
          y,
          axis ? s * (limit + 0.4) : center,
          axis ? w : d,
          h,
          axis ? d : w,
          col,
          0,
          [0, 0, 0],
          bright
        )
      }
      rail(0, 0.21, deckSize - 1, 0.42, 0.7, steel)
      rail(0, 0.5, deckSize - 1, 0.08, 0.4, theme.color, true)
      rail(0, 1.06, deckSize - 1, 0.1, 0.17, dark)
      for (let i = -16; i <= 16; i++) {
        rail(i * 4.8, 0.58, 0.32, 1.22, 0.49, white)
        rail(i * 4.8, 1.2, 0.33, 0.09, 0.51, theme.trim, true)
        if (Math.abs(i) % 2 === 1) rail(i * 4.8, 0.64, 2.4, 0.57, 0.17, dark)
      }
    }
  // Support the four district signs just beyond the perimeter.
  for (const s of [-1, 1])
    for (const n of [-1, 1]) {
      a.box(3.55 * n, 0.4, s * (limit + 1.82), 0.28, 4.92, 0.32, iron)
      a.box(s * (limit + 1.82), 0.4, 3.55 * n, 0.32, 4.92, 0.28, iron)
    }
  const distant = new Parts()
  landmarks(distant, map)
  const dock = distant.build()
  dock.scale.setScalar(1.95)
  scene.add(dock)
  skyline(a, map)
  scene.add(a.build())
  return new Scenery(scene, walls, map, signage(scene, map))
}
