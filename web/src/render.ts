import * as T from 'three'
import { type Match, drones, type Effect, type Drone, type Orb, type Drop } from './match.ts'
import { arena, sky } from './arena.ts'
import { flyby } from './details.ts'
import { drone, emitter, drop } from './models.ts'
import { disposeGraph, glowTexture, lights } from './geometry.ts'
import { clamp } from './data.ts'
import type { Point } from './space.ts'

const vec = (p: Point) => new T.Vector3(p.x, p.y, p.z)
const up = new T.Vector3(0, 1, 0)
const glow = glowTexture(),
  shade = glowTexture(true)
const panorama = new T.TextureLoader().load('./orbit.webp')
panorama.colorSpace = T.SRGBColorSpace
panorama.wrapS = T.RepeatWrapping
const sprites = new Map<string, T.SpriteMaterial>()
function flare(c: string, size: number) {
  let mat = sprites.get(c)
  if (!mat) {
    mat = new T.SpriteMaterial({
      map: glow,
      color: c,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending
    })
    sprites.set(c, mat)
  }
  const sprite = new T.Sprite(mat)
  sprite.scale.setScalar(size)
  return sprite
}
function shadow() {
  const obj = new T.Mesh(
    new T.PlaneGeometry(1, 1),
    new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false, opacity: 0.86 })
  )
  obj.rotation.x = -Math.PI / 2
  return obj
}
const beam = new T.CylinderGeometry(1, 1, 1, 6)
const traceMaterials = new Map<string, T.MeshBasicMaterial>()
function rod(from: T.Vector3, to: T.Vector3, r: number, color: string) {
  let mat = traceMaterials.get(color)
  if (!mat) {
    mat = new T.MeshBasicMaterial({
      color,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending
    })
    traceMaterials.set(color, mat)
  }
  const mesh = new T.Mesh(beam, mat)
  const dir = to.clone().sub(from)
  mesh.position.lerpVectors(from, to, 0.5)
  mesh.scale.set(r, dir.length(), r)
  mesh.quaternion.setFromUnitVectors(up, dir.normalize())
  return mesh
}
const templates = new Map<string, T.Group>()
function instance(key: string, factory: () => T.Group) {
  if (!templates.has(key)) templates.set(key, factory())
  return templates.get(key)!.clone()
}
class Particles {
  private static readonly count = 460
  private positions = new Float32Array(Particles.count * 3)
  private colors = new Float32Array(Particles.count * 3)
  private velocity = new Float32Array(Particles.count * 3)
  private life = new Float32Array(Particles.count)
  private index = 0
  private geo = new T.BufferGeometry()
  points: T.Points
  constructor() {
    this.positions.fill(-999)
    this.geo.setAttribute('position', new T.BufferAttribute(this.positions, 3).setUsage(T.DynamicDrawUsage))
    this.geo.setAttribute('color', new T.BufferAttribute(this.colors, 3).setUsage(T.DynamicDrawUsage))
    this.points = new T.Points(
      this.geo,
      new T.PointsMaterial({
        vertexColors: true,
        size: 0.113,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false
      })
    )
    this.points.frustumCulled = false
  }
  burst(p: Point, c: string, n: number) {
    const color = new T.Color(c)
    for (let i = 0; i < n; i++) {
      const id = this.index++ % Particles.count,
        offset = id * 3
      this.life[id] = 0.16 + 0.42 * Math.random()
      this.positions.set([p.x, p.y, p.z], offset)
      const magnitude = n > 12 ? 11 : 4
      for (let j = 0; j < 3; j++) this.velocity[offset + j] = (Math.random() - 0.45) * magnitude
      this.colors.set(i % 3 === 0 ? [1, 0.9, 0.64] : [color.r, color.g, color.b], offset)
    }
    this.geo.attributes.color.needsUpdate = true
  }
  move(dt: number) {
    for (let id = 0; id < Particles.count; id++) {
      if (this.life[id] <= 0) continue
      this.life[id] -= dt
      const offset = id * 3
      this.velocity[offset + 1] -= dt * 8
      for (let k = 0; k < 3; k++) this.positions[offset + k] += dt * this.velocity[offset + k]
      if (this.life[id] <= 0) this.positions[offset + 1] = -999
    }
    this.geo.attributes.position.needsUpdate = true
  }
}
type Actor = Drone | Drop | Orb
type Model = { body: T.Group; ground?: T.Mesh; eye?: T.Sprite }
export class View {
  camera = new T.PerspectiveCamera(70, 1, 0.045, 180)
  private field = new T.Scene()
  private foreground = new T.Scene()
  private shuttle = flyby()
  private eye = new T.PerspectiveCamera(57, 1, 0.018, 6)
  private rig = new T.Group()
  private muzzle = new T.Sprite()
  private background: T.Mesh
  private particles = new Particles()
  private actors = new Map<Actor, Model>()
  private flashes: { mesh: T.Object3D; ttl: number }[] = []
  private weapon = -1
  private game: Match
  private renderer: T.WebGLRenderer
  constructor(game: Match, renderer: T.WebGLRenderer) {
    this.game = game
    this.renderer = renderer
    this.background = sky(panorama, game.profile.map)
    this.field.add(this.background, this.particles.points, this.shuttle)
    arena(this.field, game.walls, game.profile.map)
    lights(this.foreground)
    this.resize()
    this.equip()
  }
  resize() {
    const w = window.innerWidth,
      h = window.innerHeight,
      quality = this.game.profile.quality
    const max = [760000, 1520000, 3100000][quality]
    const factor = Math.min(window.devicePixelRatio * [0.72, 1, 1.35][quality], Math.sqrt(max / w / h))
    this.renderer.setPixelRatio(factor)
    this.renderer.setSize(w, h, false)
    this.camera.aspect = this.eye.aspect = w / h
    this.eye.updateProjectionMatrix()
  }
  private equip() {
    this.foreground.remove(this.rig)
    this.weapon = this.game.weapon
    this.rig = instance('gear' + this.weapon, () => emitter(this.weapon))
    this.muzzle = flare(this.game.config.color, 0.68)
    this.muzzle.position.set(0, 0.04, this.weapon === 3 ? -1.52 : -1.31)
    this.rig.add(this.muzzle)
    this.foreground.add(this.rig)
  }
  effect(e: Effect) {
    if (e.type === 'sparks') {
      this.particles.burst(e.p, e.color, e.amount)
      if (e.amount > 12) {
        const burst = flare(e.color, 5)
        burst.position.copy(e.p)
        this.field.add(burst)
        this.flashes.push({ mesh: burst, ttl: 0.19 })
      }
    }
    if (e.type === 'trace') {
      const from = e.from
        ? vec(e.from)
        : new T.Vector3(0.18, -0.18, -0.85)
            .applyQuaternion(this.camera.quaternion)
            .add(this.camera.position)
      const mesh = rod(from, vec(e.to), this.weapon === 3 ? 0.028 : 0.011, e.color)
      this.field.add(mesh)
      this.flashes.push({ mesh, ttl: 0.07 })
    }
  }
  private syncActors() {
    const game = this.game
    const active = new Set<Actor>([...game.enemies, ...game.projectiles, ...game.drops])
    for (const [thing, obj] of this.actors)
      if (!active.has(thing)) {
        this.field.remove(obj.body)
        if (obj.ground) {
          this.field.remove(obj.ground)
          obj.ground.geometry.dispose()
          ;(obj.ground.material as T.Material).dispose()
        }
        this.actors.delete(thing)
      }
    for (const obj of active) {
      let model = this.actors.get(obj)
      if (!model) {
        if ('hp' in obj) {
          const body = instance(obj.kind, () => drone(obj.kind))
          const eye = flare(drones[obj.kind].color, 1.5)
          eye.position.set(0, 0, 0.93)
          body.add(eye)
          model = { body, ground: shadow(), eye }
        } else if ('power' in obj) {
          const body = instance('orb' + obj.color, () => {
            const group = new T.Group()
            const core = new T.Mesh(
              new T.SphereGeometry(0.158, 10, 8),
              new T.MeshBasicMaterial({ color: '#ffeac0' })
            )
            group.add(
              core,
              flare(obj.color, 1.52),
              rod(new T.Vector3(), new T.Vector3(0, 0, -0.85), 0.055, obj.color)
            )
            return group
          })
          body.lookAt(obj.v.x, obj.v.y, obj.v.z)
          model = { body }
        } else model = { body: instance(obj.kind, () => drop(obj.kind === 'health')), ground: shadow() }
        this.actors.set(obj, model)
        this.field.add(model.body)
        if (model.ground) this.field.add(model.ground)
      }
      const { body, ground, eye } = model
      body.position.copy(obj)
      if (ground) {
        ground.position.set(obj.x, 0.014, obj.z)
        const r = 'hp' in obj ? drones[obj.kind].r : 0.68
        ground.scale.set(3.5 * r, 2.5 * r, 1)
      }
      if ('hp' in obj) {
        body.scale.setScalar(drones[obj.kind].r * Math.min(1, 0.4 + obj.age * 3))
        body.lookAt(this.camera.position)
        body.rotateZ(Math.sin(obj.age * 2 + obj.phase) * 0.102)
        eye!.scale.setScalar(obj.flash > 0 ? 3.1 : obj.fire < 0.35 ? 2.4 : 1.25)
      } else if (!('power' in obj)) {
        body.rotation.y = game.time * 1.5
        body.position.y += Math.sin(game.time * 3) * 0.137
        body.visible = obj.life > 3 || Math.sin(obj.life * 14) > 0
      }
    }
  }
  draw(dt: number) {
    const game = this.game
    if (this.weapon !== game.weapon) this.equip()
    const shake = game.profile.shake ? game.hurt * 0.026 : 0
    const bob = game.profile.shake ? Math.sin(game.walking) * 0.018 : 0
    this.camera.position.copy(game.p)
    this.camera.position.y += bob
    this.camera.rotation.set(
      game.pitch + game.kick * 0.005 + Math.sin(game.time * 77) * shake,
      -game.yaw,
      shake * Math.cos(game.time * 53),
      'YXZ'
    )
    this.camera.fov = (this.camera.aspect < 1 ? 82 : 68) - game.zoom * 22 + game.dash * 38
    this.camera.updateProjectionMatrix()
    this.background.position.copy(this.camera.position)
    this.shuttle.position.set(((game.time * 8 + 42) % 124) - 62, 12 + Math.sin(game.time * 0.37), -42)
    this.shuttle.rotation.z = 0.07 * Math.cos(game.time)
    this.syncActors()
    this.particles.move(dt)
    for (let i = this.flashes.length - 1; i >= 0; i--) {
      const fx = this.flashes[i]
      fx.ttl -= dt
      if (fx.ttl <= 0) {
        this.field.remove(fx.mesh)
        this.flashes.splice(i, 1)
      } else if (fx.mesh instanceof T.Sprite) fx.mesh.scale.multiplyScalar(Math.exp(-dt * 10))
    }
    const recharge = Math.sin((game.reloading / game.config.refill) * Math.PI)
    const swap = Math.sin((game.switching / 0.32) * Math.PI)
    const t = game.time,
      rig = this.rig
    const aspect = clamp(this.camera.aspect / 1.55, 0.4, 1)
    const scale = clamp(aspect * 1.32, 0.56, 1)
    rig.scale.setScalar(scale)
    rig.position.set(
      (0.322 * aspect + bob * 0.37) * (1 - game.zoom * 0.96),
      (-0.365 + bob * 0.5 + Math.sin(t * 2) * 0.004 - 0.158 * recharge - 0.34 * swap + game.zoom * 0.045) *
        scale,
      (-0.594 + game.kick * 0.069) * scale
    )
    rig.rotation.set(
      0.017 + game.kick * 0.045 + recharge * 0.45,
      0.087 * aspect * (1 - game.zoom) + recharge * 0.23,
      -0.035 + recharge * 0.63 + bob * 0.46
    )
    this.muzzle.visible = game.kick > 0.35
    this.muzzle.scale.setScalar(0.76 * game.kick)
    this.renderer.autoClear = false
    this.renderer.clear()
    this.renderer.render(this.field, this.camera)
    this.renderer.clearDepth()
    this.renderer.render(this.foreground, this.eye)
  }
  destroy() {
    // Keep shared geometry and textures for retries. Only the arena and per-round data are unique.
    for (const { body } of this.actors.values()) this.field.remove(body)
    for (const { mesh } of this.flashes) this.field.remove(mesh)
    disposeGraph([this.field])
    this.actors.clear()
    this.renderer.renderLists.dispose()
  }
}
export function createRenderer(canvas: HTMLCanvasElement) {
  return new T.WebGLRenderer({ canvas, alpha: false, antialias: true, powerPreference: 'high-performance' })
}
