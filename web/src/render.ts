import * as T from 'three'
import { type Match, drones, type Effect, type Drone, type Orb, type Drop } from './match.ts'
import { arena, sky } from './arena.ts'
import { flyby } from './details.ts'
import { drone, emitter, drop } from './models.ts'
import { disposeGraph, glowTexture, lights } from './geometry.ts'
import { clamp } from './data.ts'
import { type Point, coverHeight, captureRadius } from './space.ts'

const touch =
  navigator.maxTouchPoints > 0 ||
  matchMedia('(pointer:coarse)').matches ||
  location.hostname === 'appassets.androidplatform.net'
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
function objectiveRing() {
  const group = new T.Group()
  const ring = new T.Mesh(
    new T.RingGeometry(captureRadius - 0.17, captureRadius, 64),
    new T.MeshBasicMaterial({ color: 0xffdb5f, side: T.DoubleSide })
  )
  ring.rotation.x = -Math.PI / 2
  const glow = new T.Mesh(
    new T.CylinderGeometry(captureRadius, captureRadius, 1.8, 64, 1, true),
    new T.ShaderMaterial({
      vertexShader: `varying float strength;
        void main(){
          strength=1.-uv.y;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `varying float strength;
        void main(){
          gl_FragColor=vec4(1.,.67,.09,strength*strength*.63);
        }`,
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
      blending: T.AdditiveBlending
    })
  )
  glow.position.y = 0.9
  group.add(ring, glow)
  return group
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
  private ttl = 0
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
    this.ttl = 0.59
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
    this.points.visible = this.ttl > 0
    if (!this.points.visible) return
    this.ttl -= dt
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
// Billboard all energy orbs together. Only live positions and colors cross the CPU/GPU boundary.
class OrbBatch {
  private capacity = 0
  private positions!: T.BufferAttribute
  private colors!: T.BufferAttribute
  private color = new T.Color()
  private geometry = new T.BufferGeometry()
  readonly mesh = new T.Points(
    this.geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexColors: true,
      blending: T.AdditiveBlending,
      uniforms: { height: { value: 1 } },
      vertexShader: `uniform float height;
   varying vec3 tint;
   void main(){
     tint=color;
     gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
     gl_PointSize=clamp(.76*height*projectionMatrix[1][1]/gl_Position.w,3.,128.);
   }`,
      fragmentShader: `varying vec3 tint;
   void main(){
     float r=length(gl_PointCoord-.5)*2.;
     float halo=max(0.,1.-r);
     float core=1.-smoothstep(.13,.23,r);
     gl_FragColor=vec4(mix(tint,vec3(1.,.88,.5),core),min(1.,halo*halo+core));
     #include <colorspace_fragment>
   }`
    })
  )
  constructor() {
    this.mesh.frustumCulled = false
  }
  update(orbs: Orb[], height: number) {
    this.mesh.visible = orbs.length > 0
    if (!this.mesh.visible) return
    if (orbs.length > this.capacity) {
      this.geometry.dispose()
      this.capacity = Math.max(64, orbs.length * 2)
      const buffer = () =>
        new T.BufferAttribute(new Float32Array(this.capacity * 3), 3).setUsage(T.DynamicDrawUsage)
      this.geometry.setAttribute('position', (this.positions = buffer()))
      this.geometry.setAttribute('color', (this.colors = buffer()))
    }
    for (let i = 0; i < orbs.length; i++) {
      const orb = orbs[i]
      this.positions.setXYZ(i, orb.x, orb.y, orb.z)
      this.color.set(orb.color)
      this.colors.setXYZ(i, this.color.r, this.color.g, this.color.b)
    }
    this.positions.needsUpdate = this.colors.needsUpdate = true
    this.geometry.setDrawRange(0, orbs.length)
    this.mesh.material.uniforms.height.value = height
  }
}
type Actor = Drone | Drop
type Model = { body: T.Group; ground?: T.Mesh; eye?: T.Sprite }
export class View {
  camera = new T.PerspectiveCamera(70, 1, 0.045, 320)
  private field = new T.Scene()
  private foreground = new T.Scene()
  private shuttle = flyby()
  private eye = new T.PerspectiveCamera(57, 1, 0.018, 6)
  private rig = new T.Group()
  private muzzle = new T.Sprite()
  private objective?: T.Group
  private background: T.Mesh
  private particles = new Particles()
  private actors = new Map<Actor, Model>()
  private flashes: { mesh: T.Object3D; ttl: number }[] = []
  private weapon = -1
  private game: Match
  private renderer: T.WebGLRenderer
  private renderScale = 1
  private scenery: ReturnType<typeof arena>
  private orbs = new OrbBatch()
  private active = new Set<Actor>()
  private fastSamples = 0
  private sampleTime = 0
  private frames = 0
  constructor(game: Match, renderer: T.WebGLRenderer) {
    this.game = game
    this.renderer = renderer
    this.background = sky(panorama, game.profile.map)
    this.field.add(this.background, this.particles.points, this.shuttle)
    this.field.add(this.orbs.mesh)
    this.scenery = arena(this.field, game.walls, game.profile.map)
    if (game.objective || game.expedition) {
      this.objective = objectiveRing()
      this.field.add(this.objective)
    }
    lights(this.foreground)
    this.resize()
    this.equip()
  }
  resize() {
    const w = window.innerWidth,
      h = window.innerHeight,
      quality = this.game.profile.quality
    const max = (touch ? [530000, 960000, 2200000] : [760000, 1520000, 3100000])[quality]
    const factor = Math.min(window.devicePixelRatio * [0.72, 1, 1.35][quality], Math.sqrt(max / w / h))
    this.renderer.setDrawingBufferSize(w, h, factor * (quality === 1 ? this.renderScale : 1))
    this.camera.aspect = this.eye.aspect = w / h
    this.eye.updateProjectionMatrix()
  }
  // Only the balanced preset adapts. The HUD and controls stay at a separate, stable resolution.
  private adjustResolution(dt: number) {
    if (this.game.profile.quality !== 1 || !dt) return
    this.frames++
    this.sampleTime += dt
    if (this.sampleTime < (touch ? 1.25 : 2.5)) return
    const fps = this.frames / this.sampleTime
    this.frames = this.sampleTime = 0
    this.fastSamples = fps > 56 ? this.fastSamples + 1 : 0
    const change = fps < 32 ? -0.15 : touch && fps < 45 ? -0.08 : this.fastSamples >= 3 ? 0.055 : 0
    if (change) this.fastSamples = 0
    const next = clamp(this.renderScale + change, touch ? 0.64 : 0.72, 1)
    if (Math.abs(this.renderScale - next) > 0.01) {
      this.renderScale = next
      this.resize()
    }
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
    const active = this.active
    active.clear()
    for (const item of game.enemies) active.add(item)
    for (const item of game.drops) active.add(item)
    this.orbs.update(game.projectiles, this.renderer.domElement.height)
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
        } else model = { body: instance(obj.kind, () => drop(obj.kind === 'health')), ground: shadow() }
        this.actors.set(obj, model)
        this.field.add(model.body)
        if (model.ground) this.field.add(model.ground)
      }
      const { body, ground, eye } = model
      body.position.copy(obj)
      if (ground) {
        ground.position.set(obj.x, coverHeight(obj.x, obj.z, 0, game.walls) + 0.035, obj.z)
        const r = 'hp' in obj ? drones[obj.kind].r : 0.68
        ground.scale.set(3.5 * r, 2.5 * r, 1)
      }
      if ('hp' in obj) {
        body.scale.setScalar(drones[obj.kind].r * Math.min(1, 0.4 + obj.age * 3))
        body.lookAt(this.camera.position)
        body.rotateZ(Math.sin(obj.age * 2 + obj.phase) * 0.102)
        eye!.scale.setScalar(obj.flash > 0 ? 3.1 : obj.fire < 0.35 ? 2.4 : 1.25)
      } else {
        body.rotation.y = game.time * 1.5
        body.position.y += Math.sin(game.time * 3) * 0.137
        body.visible = obj.life > 3 || Math.sin(obj.life * 14) > 0
      }
    }
  }
  draw(dt: number) {
    const game = this.game
    this.adjustResolution(dt)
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
    this.camera.fov =
      (this.camera.aspect < 1 ? 82 : 68) -
      game.zoom * 22 +
      game.dash * 38 +
      (game.launched ? 4 * Math.sin((game.p.y - 1.65) * 0.245) : 0)
    this.camera.updateProjectionMatrix()
    this.background.position.copy(this.camera.position)
    this.shuttle.position.set(((game.time * 8 + 42) % 124) - 62, 17 + Math.sin(game.time * 0.37), -36)
    this.shuttle.rotation.z = 0.07 * Math.cos(game.time)
    if (this.objective) {
      const dest = game.expedition ? game.destination : game.objective
      this.objective.visible = !!dest
      if (dest) this.objective.position.set(dest.x, 0.055, dest.z)
      this.objective.scale.y = 1 + 0.14 * Math.sin(game.time * 3.6)
    }
    this.scenery.update(game)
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
    this.field.traverse(o => {
      if (o instanceof T.InstancedMesh) o.dispose()
    })
    this.actors.clear()
    this.renderer.renderLists.dispose()
  }
}
export function createRenderer(canvas: HTMLCanvasElement) {
  return new T.WebGLRenderer({
    canvas,
    alpha: false,
    antialias: !touch,
    powerPreference: 'high-performance'
  })
}
