import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// Merge hard-surface parts by surface type instead of making a draw call per detail.
type Surface = { index: number[]; p: number[]; n: number[]; c: number[] }
type V3 = [number, number, number]
const unit = new T.BoxGeometry()
const origin: V3 = [0, 0, 0]
function surface(): Surface {
  return { index: [], p: [], n: [], c: [] }
}
export class Parts {
  solid = surface()
  light = surface()
  group = new T.Group()
  private part(
    geo: T.BufferGeometry,
    color: string,
    x: number,
    y: number,
    z: number,
    angles: V3,
    glow: boolean,
    scale: V3 = [1, 1, 1]
  ) {
    const m = new T.Matrix4()
      .makeRotationFromEuler(new T.Euler(...angles))
      .scale(new T.Vector3(...scale))
      .setPosition(x, y, z)
    const normal = new T.Matrix3().getNormalMatrix(m)
    const vertex = new T.Vector3(),
      col = new T.Color(color)
    const { position, normal: n } = geo.attributes
    const target = glow ? this.light : this.solid
    const base = target.p.length / 3
    for (let i = 0; i < (geo.index?.count ?? position.count); i++)
      target.index.push(base + (geo.index?.getX(i) ?? i))
    for (let i = 0; i < position.count; i++) {
      vertex.fromBufferAttribute(position, i).applyMatrix4(m)
      target.p.push(vertex.x, vertex.y, vertex.z)
      vertex.fromBufferAttribute(n, i).applyNormalMatrix(normal)
      target.n.push(vertex.x, vertex.y, vertex.z)
      target.c.push(col.r, col.g, col.b)
    }
    if (geo !== unit) geo.dispose()
  }
  box(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    bevel = 0,
    angles: V3 = origin,
    glow = false
  ) {
    if (bevel) this.part(new RoundedBoxGeometry(w, h, d, 1, bevel), color, x, y, z, angles, glow)
    else this.part(unit, color, x, y, z, angles, glow, [w, h, d])
  }
  cylinder(
    x: number,
    y: number,
    z: number,
    r: number,
    h: number,
    color: string,
    angles: V3 = origin,
    glow = false,
    top = r,
    sides = 16
  ) {
    this.part(new T.CylinderGeometry(top, r, h, sides), color, x, y, z, angles, glow)
  }
  gem(
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    color: string,
    angles: V3 = origin,
    glow = false,
    sharp = false
  ) {
    this.part(
      sharp ? new T.OctahedronGeometry() : new T.IcosahedronGeometry(),
      color,
      x,
      y,
      z,
      angles,
      glow,
      [w, h, d]
    )
  }
  orb(x: number, y: number, z: number, w: number, h: number, d: number, color: string, glow = false) {
    this.part(new T.SphereGeometry(1, 14, 9), color, x, y, z, origin, glow, [w, h, d])
  }
  hoop(
    x: number,
    y: number,
    z: number,
    r: number,
    width: number,
    color: string,
    angles: V3 = origin,
    glow = false,
    div = 40
  ) {
    this.part(new T.TorusGeometry(r, width, 5, div), color, x, y, z, angles, glow)
  }
  build(shiny = false) {
    for (const data of [this.solid, this.light]) {
      if (!data.p.length) continue
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(data.p, 3))
      geo.setIndex(data.index)
      if (data === this.solid)
        geo.setAttribute(
          'normal',
          new T.Int8BufferAttribute(
            data.n.map(n => Math.round(n * 127)),
            3,
            true
          )
        )
      geo.setAttribute(
        'color',
        new T.Uint16BufferAttribute(
          data.c.map(c => Math.round(c * 65535)),
          3,
          true
        )
      )
      const material =
        data === this.light
          ? new T.MeshBasicMaterial({ vertexColors: true })
          : new T.MeshPhongMaterial({
              vertexColors: true,
              specular: shiny ? 0x52647d : 0x222a38,
              shininess: shiny ? 48 : 24
            })
      this.group.add(new T.Mesh(geo, material))
    }
    this.solid = surface()
    this.light = surface()
    return this.group
  }
}
export function paint(w: number, h: number, draw: (c: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  draw(canvas.getContext('2d')!)
  const texture = new T.CanvasTexture(canvas)
  texture.colorSpace = T.SRGBColorSpace
  return texture
}
export function glowTexture(dark = false) {
  return paint(96, 96, c => {
    const g = c.createRadialGradient(48, 48, 0, 48, 48, 48)
    const rgb = dark ? '0,6,22' : '255,255,255'
    for (const [t, a] of [
      [0, 1],
      [0.22, 0.66],
      [0.55, 0.25],
      [1, 0]
    ])
      g.addColorStop(t, 'rgba(' + rgb + ',' + a + ')')
    c.fillStyle = g
    c.fillRect(0, 0, 96, 96)
  })
}
export function lights(scene: T.Scene, tint = '#ffebcf') {
  scene.add(new T.HemisphereLight('#e1efff', '#829bca', 1.68))
  const sun = new T.DirectionalLight(tint, 2.18)
  sun.position.set(-12, 13, -8)
  const rim = new T.DirectionalLight('#91dfff', 1)
  rim.position.set(6, 4, 5)
  scene.add(sun, rim)
}
export function disposeGraph(roots: T.Object3D[]) {
  const items = new Set<T.BufferGeometry | T.Material | T.Texture>()
  for (const root of roots)
    root.traverse(object => {
      if (object instanceof T.Mesh || object instanceof T.Sprite || object instanceof T.Points) {
        if (!(object instanceof T.Sprite)) items.add(object.geometry)
        const materials = Array.isArray(object.material) ? object.material : [object.material]
        for (const m of materials) {
          items.add(m)
          if (m.map) items.add(m.map)
          if (m.lightMap) items.add(m.lightMap)
        }
      }
    })
  for (const item of items) item.dispose()
}
