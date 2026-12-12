import * as T from 'three'
import { signage } from './details.ts'
import { maps } from './data.ts'
import { paint, Parts, lights } from './geometry.ts'
import { deckSize, limit, type Cover } from './space.ts'
import { landmarks, outbuilding, platforms } from './landmarks.ts'

const half = Math.PI / 2
const steel = '#405470',
  dark = '#1e3048',
  iron = '#243753',
  white = '#cddce6'
const palette = ['#b3ccf8', '#ffb488', '#bfa9ff']
export function sky(panorama: T.Texture, map: number) {
  const material = new T.ShaderMaterial({
    depthWrite: false,
    side: T.BackSide,
    uniforms: { atlas: { value: panorama }, variant: { value: map } },
    vertexShader: `varying vec3 direction;
    void main(){
      direction=position;
      vec4 p=projectionMatrix*modelViewMatrix*vec4(position,1.);
      gl_Position=p.xyww;
    }`,
    fragmentShader: `uniform sampler2D atlas;
    uniform int variant;
    varying vec3 direction;
    void main(){
      vec3 dir=normalize(direction);
      vec2 uv=vec2(fract(.527+atan(dir.x,-dir.z)/6.2831853),.5+asin(dir.y)/3.14159265);
      vec3 color=texture2D(atlas,uv).rgb;
      if(uv.x<.026)color=mix(texture2D(atlas,vec2(1.-uv.x,uv.y)).rgb,color,smoothstep(.0,.026,uv.x));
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
    line(0, 0, deckSize, deckSize, '#172338')
    const tiles = deckSize / 2.5
    for (let i = 0; i < tiles; i++)
      for (let j = 0; j < tiles; j++) {
        const x = i * 2.5,
          y = j * 2.5
        const edge = Math.max(Math.abs(i + 0.5 - tiles / 2), Math.abs(j + 0.5 - tiles / 2))
        const lane = Math.abs(edge - 8) < 1
        c.save()
        c.translate(x, y)
        c.fillStyle = lane || edge > 14 ? '#354861' : edge > 9 ? '#516378' : '#657988'
        c.beginPath()
        c.roundRect(0.014, 0.014, 2.472, 2.472, 0.115)
        c.fill()
        line(0.06, 0.024, 2.38, 0.022, '#bdd4e183')
        line(0.024, 0.07, 0.02, 2.36, '#abc3db88')
        line(0.035, 0.035, 2.43, 2.43, 'rgba(20,34,59,' + random() * 0.28 + ')')
        for (const xx of [0.14, 2.36])
          for (const yy of [0.14, 2.36]) {
            line(xx - 0.025, yy - 0.032, 0.05, 0.064, '#27303d')
            line(xx - 0.025, yy + 0.02, 0.05, 0.018, '#b0c6df')
          }
        if ((i + j) % 3 === 0) {
          for (let k = 0; k < 9; k++) line(0.45 + 0.086 * k, 0.16, 0.045, 0.19, '#293f58')
          line(1.33, 0.23, 0.7, 0.05, '#c0cddb93')
        }
        c.restore()
      }
    for (let i = 0; i < 34000; i++)
      line(
        random() * deckSize,
        random() * deckSize,
        random() * 0.2,
        0.04,
        random() > 0.5 ? '#fff2' : '#07112421'
      )
    c.translate(deckSize / 2, deckSize / 2)
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    for (let i = 0; i < 4; i++) {
      const outer = limit - 0.6
      line(-outer, -outer, outer * 2, 0.16, theme.trim)
      line(-36.7, -36.7, 73.4, 0.085, '#baceda')
      for (let j = -38; j < 38; j += 0.52) line(j, -outer + 0.26, 0.14, 0.23, theme.trim)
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
  })
  texture.anisotropy = 8
  const mesh = new T.Mesh(
    new T.PlaneGeometry(deckSize, deckSize),
    new T.MeshPhongMaterial({ map: texture, shininess: 14, specular: 0x192331 })
  )
  mesh.rotation.x = -half
  return mesh
}

function bunker(a: Parts, b: Cover, map: number) {
  const { x, z, w, h, d } = b,
    t = maps[map],
    high = h > 3
  a.box(x, h * 0.5, z, w - 0.14, h, d - 0.14, dark, 0.11)
  a.box(x, 0.16, z, w + 0.06, 0.3, d + 0.06, steel, 0.07)
  a.box(x, h - 0.16, z, w, 0.28, d, white, 0.065)
  a.box(x, h - 0.27, z, w + 0.01, 0.072, d + 0.01, high ? t.color : t.trim, 0, [0, 0, 0], high)
  for (const s of [-1, 1]) {
    for (const n of [-1, 1]) {
      const vx = x + s * (w / 2 - 0.17),
        vz = z + n * (d / 2 - 0.17)
      a.box(vx, h * 0.51, vz, 0.35, h * 0.92, 0.35, high ? white : steel, 0.045)
      a.box(vx, 0.34, vz, 0.38, 0.42, 0.38, iron, 0.035)
      a.box(vx, h - 0.4, vz, 0.37, 0.24, 0.37, t.trim)
    }
    for (const side of [0, 1]) {
      const length = side ? d : w
      const part = (
        offset: number,
        y: number,
        breadth: number,
        width: number,
        height: number,
        depth: number,
        col: string,
        emit = false
      ) => {
        a.box(
          x + (side ? s * (w / 2 + breadth) : offset),
          y,
          z + (side ? offset : s * (d / 2 + breadth)),
          side ? depth : width,
          height,
          side ? width : depth,
          col,
          0,
          [0, 0, 0],
          emit
        )
      }
      part(0, h * 0.48, -0.067, length - 0.8, h - 0.82, 0.11, high ? steel : '#91a5b9')
      part(0, h * 0.48, -0.006, length - 0.95, h - 0.98, 0.025, high ? dark : steel)
      part(0, h * 0.5, 0.012, length - 1.04, (h - 0.98) * 0.56, 0.02, high ? iron : '#6a8296')
      part(-length * 0.215, h * 0.48, 0.035, 0.16, h - 0.91, 0.04, t.trim)
      if (!high) {
        part(length * 0.21, h * 0.48, 0.03, 0.077, h - 0.78, 0.04, '#263548')
        for (let i = 0; i < 4; i++)
          part(0.21 + i * 0.118 - length * 0.49, h - 0.52, 0.011, 0.068, 0.15, 0.09, iron)
      }
      part(0, h * 0.46, 0.039, Math.min(0.76, length * 0.32), 0.17, 0.058, dark)
      part(0, h * 0.46, 0.071, Math.min(0.56, length * 0.26), 0.055, 0.025, t.color, true)
      if (high) {
        part(length * 0.19, h * 0.49, 0.02, 0.082, h - 0.95, 0.045, t.color, true)
        part(0, h - 0.79, 0.03, length - 0.85, 0.48, 0.05, t.trim)
        part(0, h - 0.77, 0.063, length - 0.91, 0.042, 0.02, '#ffd2ac')
        part(0, h - 0.46, 0.026, length - 1, 0.1, 0.05, white)
        for (const side of [-1, 1]) {
          for (let j = 0; j < 3; j++)
            part(side * (length * 0.5 - 0.185), 0.62 + j * 0.19, 0.015, 0.212, 0.083, 0.044, steel)
        }
        for (let j = 0; j < 6; j++) part(0, 0.68 + 0.104 * j, 0.035, length - 1.65, 0.05, 0.064, '#0a1729')
      }
    }
  }
}
function skyline(a: Parts, map: number) {
  const theme = maps[map]
  for (let i = 0; i < 49; i++) {
    const angle = i * 2.39996,
      r = 68 + (i % 4) * 11,
      x = Math.sin(angle) * r,
      z = Math.cos(angle) * r
    if (z < 0 && Math.abs(x) < r * 0.42) continue
    const h = 5 + ((i * 17) % 23),
      width = 2 + (i % 4)
    a.box(x, h / 2 - 9, z, width, h + 18, width, steel)
    a.box(x, h * 0.5 - 1, z, width * 0.78, h + 3, width * 1.1, white)
    a.box(x, h + 1.1, z, 0.16, 6 + (i % 5), 0.16, dark)
    a.box(x, h + 4 + (i % 5) / 2, z, 0.25, 0.27, 0.25, '#ffd392', 0, [0, 0, 0], true)
    for (let j = 0; j < 4; j++)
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
    for (let k = 0; k < 4; k++) {
      a.box(
        x,
        h - 7.7 - k * 0.46,
        z,
        width + 0.015,
        0.125,
        width * 1.12,
        k % 2 ? '#a6ecff' : dark,
        0,
        [0, 0, 0],
        k % 2 === 1
      )
    }
    for (const s of [-1, 1]) {
      a.box(x + s * width * 0.36, h / 2 - 4, z, 0.15, h + 8, width * 1.15, dark)
      a.box(
        x + s * width * 0.23,
        h / 2 - 5,
        z,
        0.086,
        h * 0.85,
        width * 1.15,
        theme.color,
        0,
        [0, 0, 0],
        true
      )
    }
    if (i % 5 === 0) a.hoop(x, h - 3, z, width * 1.25, 0.24, theme.color, [half, 0, 0], true)
  }
  for (let i = 0; i < 4; i++) {
    const x = (i % 2 ? 1 : -1) * (i < 2 ? 37 : 46),
      z = i < 2 ? -45 : 38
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
    for (let n = 0; n < 3; n++) {
      const r = 8 + n * 1.3
      a.hoop(map === 1 ? -20 : 22, 11, -65, r, 0.5, steel, [0.12, 0, 0], false, 72)
      a.hoop(map === 1 ? -20 : 22, 11, -65, r - 0.32, 0.16, theme.color, [0.12, 0, 0], true, 72)
    }
  }
}
export function arena(scene: T.Scene, walls: Cover[], map: number) {
  const theme = maps[map]
  lights(scene, theme.light)
  scene.fog = new T.FogExp2(palette[map], 0.0108)
  scene.add(deck(walls, map))
  // Split static meshes into districts for frustum culling and lower peak build memory.
  const core = new Parts()
  for (const wall of walls) if (!wall.style) bunker(core, wall, map)
  scene.add(core.build())
  for (const east of [false, true])
    for (const south of [false, true]) {
      const quarter = new Parts()
      for (const wall of walls)
        if (wall.style && wall.x > 0 === east && wall.z > 0 === south) outbuilding(quarter, wall, map)
      scene.add(quarter.build())
    }
  const a = new Parts()
  platforms(a)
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
      for (let i = -8; i <= 8; i++) {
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
  landmarks(a, map)
  skyline(a, map)
  scene.add(a.build())
  signage(scene, walls, map)
}
