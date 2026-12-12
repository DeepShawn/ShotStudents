import {
  abilities,
  arsenal,
  patrolMode,
  expeditionMode,
  clamp,
  difficulties,
  type Profile,
  type Stats,
  type Outcome
} from './data.ts'
import {
  type Point,
  pos,
  sight,
  dist,
  toward,
  along,
  layout,
  limit,
  gates,
  gateRadius,
  frontiers,
  type Location,
  sector,
  pads,
  padRadius,
  stations,
  coverHeight,
  captureRadius,
  districts,
  wallDistance,
  sphereDistance,
  move
} from './space.ts'

import { Navigator, gap, type Step } from './route.ts'

const plaza = { x: 0, z: 0 }
export type DroneKind = 'scout' | 'hunter' | 'guard' | 'titan'
export const drones = {
  scout: { hp: 60, r: 0.82, speed: 2.65, rate: 2.65, power: 9, color: '#ff5438', height: 1.8 },
  hunter: { hp: 44, r: 0.64, speed: 4.8, rate: 1.4, power: 12, color: '#ff9a28', height: 1.15 },
  guard: { hp: 135, r: 1.05, speed: 1.95, rate: 2.9, power: 12, color: '#df64ff', height: 2.95 },
  titan: { hp: 1020, r: 2.35, speed: 2, rate: 1.95, power: 15, color: '#ff3b5e', height: 3.5 }
}
export interface Drone extends Point {
  id: number
  kind: DroneKind
  hp: number
  max: number
  phase: number
  fire: number
  flash: number
  age: number
}
export interface Orb extends Point {
  v: Point
  life: number
  power: number
  color: string
}
export interface Drop extends Point {
  kind: 'health' | 'boost'
  life: number
  station?: number
}
export interface Input {
  x: number
  z: number
  fire: boolean
  zoom: boolean
}
export type Effect =
  | { type: 'trace'; from: Point | null; to: Point; color: string }
  | { type: 'sparks'; p: Point; color: string; amount: number }
  | { type: 'hit'; p: Point; id: number; amount: number; kill: boolean }
  | { type: 'hurt'; from: Point }
  | { type: 'sound'; name: string }
  | { type: 'info'; text: string }
export const neutral = (): Input => ({ x: 0, z: 0, fire: false, zoom: false })

const eyeHeight = 1.65
const bodyRadius = 0.46
const maxShot = Math.ceil(Math.SQRT2 * 2 * limit) + 1
export class Match {
  profile: Profile
  walls: ReturnType<typeof layout>
  p = pos(0, eyeHeight, 14)
  yaw = 0
  pitch = 0
  velocity = 0
  launched = false
  private lastPad?: (typeof pads)[number]
  walking = 0
  zoom = 0
  health: number
  maxHealth: number
  weapon: number
  ammo = arsenal.map(w => w.capacity)
  cooldown = 0
  reloading = 0
  switching = 0
  kick = 0
  hurt = 0
  hit = 0
  frag = 0
  shield = 0
  slow = 0
  boost = 0
  dash = 0
  dashDir = pos()
  skillCD = [0, 0, 0]
  input = neutral()
  enemies: Drone[] = []
  projectiles: Orb[] = []
  drops: Drop[] = []
  private refillIn = stations.map(() => 0)
  time = 0
  wave = 1
  waypoint?: Location
  collected = new Set<number>()
  warp = 0
  private lockedGate?: Location
  private navigator?: Navigator
  private routeTarget?: Location
  private anchor: Location = { x: 0, z: 0 }
  route: Step[] = []
  private routeTimer = 0
  captured = 0
  progress = 0
  kills = 0
  bosses = 0
  score = 0
  combo = 0
  bestCombo = 0
  streakTime = 0
  result: Outcome | null = null
  rest = 0
  left = 0
  private next = 0
  private serial = 0
  private spawnIn = 0
  private rng: () => number
  emit: (event: Effect) => void = () => {}
  constructor(profile: Profile, random = Math.random) {
    this.profile = profile
    this.walls = layout(profile.map)
    this.rng = random
    this.health = this.maxHealth = 100 + 15 * profile.perks[0]
    this.weapon = profile.weapon
    stations.forEach((_, i) => this.supply(i))
    if (this.objective || this.expedition) {
      this.spawn('scout', 0, 1, true)
      this.spawn('scout', 2, -9, true)
      this.spawnIn = 3
    } else this.beginWave()
    this.navigate(0)
  }
  get expedition() {
    return this.profile.mode === expeditionMode
  }
  get destination(): Location | undefined {
    if (this.expedition) return frontiers.find((_, i) => !this.collected.has(i)) ?? plaza
    return this.objective ?? this.waypoint
  }
  get goalName() {
    if (this.expedition) return frontiers.find((_, i) => !this.collected.has(i))?.name ?? '中央广场'
    return this.objective ? districts[this.captured] : '标记点'
  }
  get routeLength() {
    let d = 0
    for (let i = 0; i < this.route.length; i++)
      if (!this.route[i].warp) d += gap(i ? this.route[i - 1] : this.p, this.route[i])
    return d
  }
  navigate(dt: number) {
    const goal = this.destination
    if (!goal) {
      this.routeTarget = undefined
      this.route.length = 0
      return
    }
    this.routeTimer -= dt
    if (
      this.routeTarget !== goal ||
      !this.route.length ||
      (this.routeTimer <= 0 && gap(this.p, this.anchor) > 4)
    ) {
      this.navigator ??= new Navigator(this.walls)
      this.route = this.navigator.path(this.p, goal)
      this.routeTarget = goal
      this.anchor = { x: this.p.x, z: this.p.z }
      this.routeTimer = 0.36
    }
    while (this.route.length > 1 && !this.route[1].warp && gap(this.p, this.route[0]) < 0.68)
      this.route.shift()
  }
  get objective() {
    return this.profile.mode === patrolMode ? stations[this.captured] : undefined
  }
  get defending() {
    const goal = this.objective
    return !!goal && this.p.y < 3.6 && Math.hypot(this.p.x - goal.x, this.p.z - goal.z) <= captureRadius
  }
  get config() {
    return arsenal[this.weapon]
  }
  get difficulty() {
    return difficulties[this.profile.difficulty]
  }
  get remaining() {
    return this.left + this.enemies.length
  }
  get stats(): Stats {
    if (!this.result) throw Error('The match is still in progress')
    return {
      result: this.result,
      kills: this.kills,
      bosses: this.bosses,
      wave: this.wave,
      captured: this.expedition ? this.collected.size : this.captured,
      score: this.score,
      time: this.time,
      bestCombo: this.bestCombo
    }
  }
  private sound(name: string) {
    this.emit({ type: 'sound', name })
  }
  private info(text: string) {
    this.emit({ type: 'info', text })
  }
  private supply(i: number) {
    this.drops.push({ ...stations[i], y: 0.95, station: i, life: Infinity })
  }
  private beginWave() {
    this.rest = 0
    this.spawnIn = 1
    const mode = this.profile.mode,
      boss = mode === 2 || this.wave % 5 === 0
    this.left =
      mode === 2
        ? 1
        : mode === 1
          ? 25
          : boss
            ? Math.min(4 + this.wave, 20)
            : Math.min(4 + 2 * this.wave, 28)
    if (boss) {
      this.spawn('titan', 0, this.profile.map === 1 ? 0 : -5)
      this.spawnIn = 2.5
    } else this.spawn('scout', 0, 1)
    if (!boss) {
      const flank = this.profile.map === 2 ? 2.2 : 4
      this.spawn('scout', -flank, -2)
      this.spawn(this.wave > 1 ? 'guard' : 'scout', flank, 2)
    }
    this.info(boss ? '泰坦来袭' : '第 ' + this.wave + ' 波')
    this.sound('wave')
  }
  private spawnPoint(kind: DroneKind) {
    const { r, height } = drones[kind]
    // A golden-angle sweep also finds valid sites when the player is in a corner.
    const start = this.rng() * Math.PI * 2
    const offset = this.rng()
    let fallback: Point | undefined
    for (let i = 0; i < 96; i++) {
      const angle = start + i * 2.399963
      const radius = 13 + ((offset + i * 0.414214) % 1) * 11
      const x = this.p.x + Math.cos(angle) * radius,
        z = this.p.z + Math.sin(angle) * radius
      if (
        Math.max(Math.abs(x), Math.abs(z)) > limit - r ||
        this.enemies.some(e => Math.hypot(e.x - x, e.z - z) < r + drones[e.kind].r + 0.6)
      )
        continue
      const floor = coverHeight(x, z, r, this.walls)
      if (!floor) return pos(x, height, z)
      // A crowded sector can still receive a drone from above a roof.
      if (!fallback || floor + height < fallback.y) fallback = pos(x, floor + height, z)
    }
    return fallback
  }
  private spawn(kind: DroneKind, x?: number, z?: number, extra = false) {
    const def = drones[kind]
    const point = this.wave === 1 && x != null && z != null ? pos(x, def.height, z) : this.spawnPoint(kind)
    if (!point) return
    const scale = 1 + Math.min(1.8, (this.wave - 1) * 0.065)
    const hp = Math.round(def.hp * scale * (this.profile.mode === 2 && kind === 'titan' ? 1.65 : 1))
    const e: Drone = {
      id: this.serial++,
      kind,
      ...point,
      hp,
      max: hp,
      phase: this.rng() * 6.28,
      fire: 1.55 + this.rng() * 1.4,
      flash: 0,
      age: 0
    }
    this.enemies.push(e)
    if (!extra) this.left--
    this.emit({ type: 'sparks', p: e, color: def.color, amount: 10 })
  }
  changeWeapon(id: number) {
    if (!this.profile.owned[id] || id === this.weapon) return
    this.weapon = id
    this.switching = 0.32
    this.reloading = 0
    this.cooldown = Math.max(this.cooldown, 0.23)
    this.sound('switch')
    if (!this.ammo[id]) this.refill()
  }
  cycle(step: number) {
    for (let i = 1; i <= arsenal.length; i++) {
      const id = (this.weapon + i * step + arsenal.length) % arsenal.length
      if (this.profile.owned[id]) {
        this.changeWeapon(id)
        break
      }
    }
  }
  refill() {
    if (this.reloading > 0 || this.ammo[this.weapon] === this.config.capacity) return
    this.reloading = this.config.refill
    this.sound('charge')
  }
  cd(i: number) {
    return abilities[i].cd * (1 - 0.06 * this.profile.perks[2])
  }
  skill(i: number) {
    if (this.result || !abilities[i] || this.skillCD[i] > 0) return
    this.skillCD[i] = this.cd(i)
    if (i === 0) {
      const dir = this.yaw + Math.atan2(this.input.x, this.input.z || (!this.input.x ? 1 : 0))
      this.dashDir = sight(dir, 0)
      this.dash = 0.18
    } else if (i === 1) this.shield = 4
    else this.slow = 5
    this.sound(abilities[i].icon)
  }
  jump() {
    if (!this.velocity) this.velocity = 8.3
  }
  look(dx: number, dy: number) {
    const s = this.profile.sensitivity * 0.01 * (1 - 0.48 * this.zoom)
    this.yaw = (this.yaw + dx * s) % (Math.PI * 2)
    this.pitch = clamp(this.pitch - dy * s, -1.38, 1.38)
  }
  // Pick a visible target in a narrow cone for touch assistance.
  target() {
    const face = sight(this.yaw, this.pitch)
    let best: Drone | undefined,
      nearest = Infinity
    for (const e of this.enemies) {
      const d = dist(this.p, e)
      const r = drones[e.kind].r
      const margin = this.profile.assist ? Math.min(d * 0.058, 1.4) : 0
      const t = sphereDistance(this.p, face, e, r + margin)
      if (t < nearest && wallDistance(this.p, toward(this.p, e), this.walls) >= d - r) {
        best = e
        nearest = t
      }
    }
    return best
  }
  private fire(target?: Drone) {
    if (this.cooldown > 0 || this.reloading > 0 || !this.ammo[this.weapon]) return
    const cfg = this.config
    this.cooldown = cfg.interval * (this.boost > 0 ? 0.65 : 1)
    this.ammo[this.weapon]--
    this.kick = 1
    this.sound('fire' + this.weapon)
    const aim = target && this.profile.assist ? toward(this.p, target) : sight(this.yaw, this.pitch)
    for (let i = 0; i < cfg.pellets; i++) {
      const spread = i ? 0.1 : 0
      const dir = spread
        ? toward(
            pos(),
            pos(
              aim.x + spread * Math.cos(i * 2.4),
              aim.y + spread * Math.sin(i * 2.4),
              aim.z + spread * Math.cos(i * 1.4)
            )
          )
        : aim
      let range = Math.min(
        maxShot,
        wallDistance(this.p, dir, this.walls),
        dir.y < 0 ? -this.p.y / dir.y : Infinity
      )
      const hits = []
      for (const e of this.enemies) {
        const t = sphereDistance(this.p, dir, e, drones[e.kind].r)
        if (t < range) hits.push({ t, e })
      }
      hits.sort((a, b) => a.t - b.t)
      for (const { t, e } of hits) {
        this.damage(e, cfg.damage)
        if (this.weapon === 2) {
          for (const link of [...this.enemies]) {
            if (
              link === e ||
              dist(e, link) > 6 ||
              wallDistance(e, toward(e, link), this.walls) < dist(e, link)
            )
              continue
            this.emit({ type: 'trace', from: { ...e }, to: { ...link }, color: cfg.color })
            this.damage(link, cfg.damage * 0.65)
          }
        }
        if (this.weapon !== 3) {
          range = t
          break
        }
      }
      const to = along(this.p, dir, range)
      this.emit({ type: 'trace', from: null, to, color: cfg.color })
      if (range < maxShot) this.emit({ type: 'sparks', p: to, color: cfg.color, amount: 4 })
    }
    if (!this.ammo[this.weapon]) this.refill()
  }
  private damage(e: Drone, base: number) {
    const amount = Math.round(base * (1 + this.profile.perks[1] * 0.08) * (this.boost > 0 ? 1.3 : 1))
    e.hp -= amount
    e.flash = 0.1
    this.hit = 0.14
    this.emit({ type: 'hit', p: { ...e }, id: e.id, amount, kill: e.hp <= 0 })
    if (e.hp > 0) return
    this.enemies.splice(this.enemies.indexOf(e), 1)
    this.kills++
    this.combo++
    this.streakTime = 4
    this.bestCombo = Math.max(this.combo, this.bestCombo)
    this.frag = 0.22
    const titan = e.kind === 'titan'
    if (titan) {
      this.bosses++
      this.projectiles = []
    }
    this.score += Math.round(
      (titan ? 1200 : e.kind === 'guard' ? 200 : 100) *
        (1 + 0.1 * Math.min(this.combo - 1, 9)) *
        this.difficulty.reward
    )
    this.sound('kill')
    this.emit({ type: 'sparks', p: { ...e }, color: drones[e.kind].color, amount: titan ? 100 : 34 })
    if (this.kills % 3 === 0 || titan)
      this.drops.push({
        x: e.x,
        y: 0.8 + coverHeight(e.x, e.z, 0.36, this.walls),
        z: e.z,
        kind: this.kills % 6 === 0 ? 'boost' : 'health',
        life: 16
      })
    if (this.profile.mode === 2 && titan) this.result = 'clear'
  }
  private take(power: number, from: Point) {
    if (this.warp > 0 || this.shield > 0 || this.dash > 0 || this.hurt > 0.1) return
    this.hurt = 0.42
    this.health = Math.max(0, this.health - Math.round(power * this.difficulty.damage))
    this.emit({ type: 'hurt', from: { ...from } })
    this.sound('hurt')
    if (!this.health) this.result = 'down'
  }
  private updateEnemies(dt: number) {
    const delta = dt * (this.slow > 0 ? 0.27 : 1) * this.difficulty.speed
    for (const e of this.enemies) {
      const def = drones[e.kind],
        boss = e.kind === 'titan',
        melee = e.kind === 'hunter'
      e.age += delta
      e.flash = Math.max(0, e.flash - dt)
      e.fire -= delta
      const d = dist(e, this.p),
        dir = toward(e, this.p)
      const blocked = wallDistance(e, dir, this.walls, 0, d) < d
      const advance = blocked || d > (melee ? 1.45 : boss ? 12 : 10) ? 1 : melee ? 0 : d < 6 ? -0.6 : 0
      const lateral = blocked || melee ? 0 : Math.cos(e.age * 1.1 + e.phase) * 0.76
      // Catch up after a long jump, then settle back to the normal combat speed.
      const speed = delta * (def.speed + clamp((d - 20) * 0.35, 0, 7))
      let dx = dir.x * advance - dir.z * lateral,
        dz = dir.z * advance + dir.x * lateral
      for (const other of this.enemies) {
        if (other === e) continue
        const sep = dist(e, other)
        if (sep < def.r + drones[other.kind].r + 0.4) {
          dx += (e.x - other.x) / (sep || 1)
          dz += (e.z - other.z) / (sep || 1)
        }
      }
      // Look ahead so even a low wall outside the sight ray won't stall a drone.
      const r = def.r * 0.75
      const floor = coverHeight(e.x, e.z, r, this.walls)
      const ahead = coverHeight(e.x + dx * 1.2, e.z + dz * 1.2, r, this.walls)
      const cruise = def.height + Math.sin(e.age * 2.4 + e.phase) * 0.24
      const height = Math.max(cruise, ahead + r + 0.32, melee ? this.p.y - 0.2 : 0, blocked ? 6.1 + r : 0)
      e.y = Math.max(floor + r, e.y + clamp(height - e.y, -delta * 4, delta * 4))
      move(e, dx * speed, dz * speed, this.walls, r, e.y - r + 1e-5)
      if (e.fire > 0 || blocked || d > 35) continue
      if (melee) {
        if (d < 2) {
          this.take(def.power, e)
          e.fire = def.rate
        }
        continue
      }
      e.fire = def.rate * (0.88 + 0.24 * this.rng()) * Math.max(0.65, 1 - this.wave * 0.025)
      for (let i = boss ? -2 : 0; i <= (boss ? 2 : 0); i++) {
        const a = i * 0.18,
          v = boss ? 11 : e.kind === 'guard' ? 14 : 10
        const velocity = pos(
          (dir.x * Math.cos(a) - dir.z * Math.sin(a)) * v,
          dir.y * v,
          (dir.z * Math.cos(a) + dir.x * Math.sin(a)) * v
        )
        this.projectiles.push({
          ...pos(e.x, e.y, e.z),
          v: velocity,
          life: 5,
          power: def.power,
          color: def.color
        })
      }
      if (d < 18) this.sound('orb')
    }
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const o = this.projectiles[i]
      const next = along(o, o.v, delta)
      o.life -= delta
      const contact = dist(next, this.p) < 0.66
      if (contact || next.y < 0 || o.life <= 0 || wallDistance(o, o.v, this.walls, 0.08, delta) < delta) {
        if (contact) this.take(o.power, o)
        this.projectiles.splice(i, 1)
        this.emit({ type: 'sparks', p: o, color: o.color, amount: 6 })
      } else Object.assign(o, next)
    }
  }
  private travel() {
    if (this.lockedGate && gap(this.p, this.lockedGate) > gateRadius + 0.5) this.lockedGate = undefined
    if (this.lockedGate) return
    for (const { inner, outer } of gates) {
      const dest =
        gap(this.p, inner) < gateRadius ? outer : gap(this.p, outer) < gateRadius ? inner : undefined
      if (!dest) continue
      this.lockedGate = dest
      this.warp = 0.42
      this.dash = 0
      this.p.x = dest.x
      this.p.z = dest.z
      this.routeTarget = undefined
      this.sound('warp')
      this.info('星门跃迁  ·  ' + sector(dest.x, dest.z))
      this.emit({ type: 'sparks', p: pos(dest.x, 0.9, dest.z), color: '#c684ff', amount: 12 })
      // Keep the active encounter nearby without resetting enemy health or wave counts.
      for (const e of this.enemies) {
        if (dist(e, this.p) < 37) continue
        const point = this.spawnPoint(e.kind)
        if (point) {
          Object.assign(e, point)
          e.fire = Math.max(1.5, e.fire)
        }
      }
      break
    }
  }
  private updatePlayer(dt: number) {
    const { x, z, zoom, fire } = this.input
    const norm = Math.max(1, Math.hypot(x, z)),
      pace = ((zoom ? 3.9 : this.launched ? 9.6 : 6.8) * dt) / norm
    const sin = Math.sin(this.yaw),
      cos = Math.cos(this.yaw)
    let dx = (x * cos + z * sin) * pace,
      dz = (x * sin - z * cos) * pace
    if (this.dash > 0) {
      dx = this.dashDir.x * dt * 32
      dz = this.dashDir.z * dt * 32
    }
    const feet = this.p.y - eyeHeight
    move(this.p, dx, dz, this.walls, bodyRadius, feet + 1e-5)
    if (!this.velocity) this.walking += Math.hypot(dx, dz) * 1.9
    const floor = coverHeight(this.p.x, this.p.z, bodyRadius, this.walls)
    this.velocity -= 18 * dt
    this.p.y += this.velocity * dt
    if (this.p.y <= floor + eyeHeight) {
      this.p.y = floor + eyeHeight
      this.velocity = 0
      this.launched = false
      const pad = floor
        ? undefined
        : pads.find(p => (this.p.x - p.x) ** 2 + (this.p.z - p.z) ** 2 < padRadius ** 2)
      if (pad && pad !== this.lastPad) {
        this.velocity = 15
        this.launched = true
        this.sound('launch')
        this.info('弹射升空  ·  移动控制落点')
        this.emit({ type: 'sparks', p: pos(this.p.x, 0.28, this.p.z), color: '#46efff', amount: 12 })
      }
      this.lastPad = pad
    }
    if (this.waypoint && Math.hypot(this.p.x - this.waypoint.x, this.p.z - this.waypoint.z) < 2) {
      this.waypoint = undefined
      this.info('已抵达标记点')
    }
    if (!this.velocity && !floor) this.travel()
    this.zoom += (Number(zoom) - this.zoom) * Math.min(1, dt * 15)
    for (const k of [
      'warp',
      'dash',
      'hurt',
      'shield',
      'slow',
      'boost',
      'hit',
      'frag',
      'streakTime',
      'cooldown',
      'switching'
    ] as const)
      this[k] = Math.max(0, this[k] - dt)
    for (let i = 0; i < 3; i++) this.skillCD[i] = Math.max(0, this.skillCD[i] - dt)
    this.kick *= Math.exp(-dt * 15)
    if (this.streakTime === 0) this.combo = 0
    if (this.reloading > 0) {
      this.reloading = Math.max(0, this.reloading - dt)
      if (!this.reloading) {
        this.ammo[this.weapon] = this.config.capacity
        this.sound('switch')
      }
    }
    for (let i = 0; i < stations.length; i++) {
      if (this.refillIn[i] > 0 && (this.refillIn[i] -= dt) <= 0) this.supply(i)
    }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const item = this.drops[i]
      item.life -= dt
      if (
        dist(this.p, item) < 2.5 &&
        (item.kind === 'boost' || this.health < this.maxHealth) &&
        wallDistance(this.p, toward(this.p, item), this.walls, 0, dist(this.p, item)) === Infinity
      ) {
        if (item.kind === 'health') {
          this.health = Math.min(this.maxHealth, this.health + 35)
          this.info('装甲修复 +35')
        } else {
          this.boost = 8
          this.info('火力超载  8s')
        }
        if (item.station != null) this.refillIn[item.station] = 30
        this.sound('pickup')
        this.drops.splice(i, 1)
      } else if (item.life <= 0) this.drops.splice(i, 1)
    }
    if (fire || this.profile.auto) {
      const target = this.target()
      if (fire || target) this.fire(target)
    }
  }
  private explore(dt: number) {
    if (this.collected.size === frontiers.length) {
      if (gap(this.p, plaza) < 4 && this.p.y < 3.6) {
        this.score += 600
        this.result = 'clear'
        return
      }
    } else {
      for (const [i, core] of frontiers.entries()) {
        if (this.collected.has(i) || gap(this.p, core) > 2.65 || this.p.y > 4) continue
        this.collected.add(i)
        this.score += 400
        this.health = Math.min(this.maxHealth, this.health + 40)
        this.skillCD.fill(0)
        this.sound('core')
        this.info(this.collected.size === 4 ? '星核集齐  ·  返回中央广场' : '获得星核  ·  技能已充能')
        this.emit({ type: 'sparks', p: pos(core.x, 1.3, core.z), color: core.color, amount: 42 })
      }
    }
    this.reinforce(dt, this.collected.size)
  }
  private patrol(dt: number) {
    if (this.defending) {
      this.progress += dt / 4
      if (this.progress >= 1 - 1e-8) {
        this.sound('wave')
        this.info(districts[this.captured] + '已守住  ·  +250')
        this.score += 250
        this.health = Math.min(this.maxHealth, this.health + 25)
        this.captured++
        this.progress = 0
        if (!this.objective) {
          this.result = 'clear'
          return
        }
      }
    }
    this.reinforce(dt, this.captured)
  }
  private reinforce(dt: number, stage: number) {
    this.spawnIn -= dt
    if (this.spawnIn <= 0 && this.enemies.length < 3 + stage) {
      const roll = this.rng()
      this.spawn(
        roll < 0.25 ? 'hunter' : stage > 0 && roll > 0.8 ? 'guard' : 'scout',
        undefined,
        undefined,
        true
      )
      this.spawnIn = 3.4 - stage * 0.35
    }
  }
  private step(dt: number) {
    this.time += dt
    this.updatePlayer(dt)
    if (this.result) return
    const mode = this.profile.mode
    if (mode === 1 && this.time >= 90) {
      this.result = 'timeout'
      return
    }
    this.updateEnemies(dt)
    if (this.result) return
    if (mode === patrolMode) return this.patrol(dt)
    if (this.expedition) return this.explore(dt)
    if (this.rest > 0) {
      this.rest -= dt
      if (this.rest <= 0) {
        this.wave++
        this.beginWave()
      }
    } else if (this.remaining === 0) {
      if (mode === 1 || (mode === 0 && this.wave === 5)) {
        this.result = 'clear'
        return
      }
      this.rest = 3.5
      this.projectiles = []
      this.health = Math.min(this.maxHealth, this.health + 25)
      this.ammo = arsenal.map(w => w.capacity)
      this.reloading = 0
      this.info('区域肃清  ·  补给完成')
    } else {
      this.spawnIn -= dt
      if (this.spawnIn <= 0 && this.left > 0 && this.enemies.length < Math.min(10, 5 + this.wave)) {
        const value = this.rng()
        this.spawn(
          value < 0.25 ? 'hunter' : value > 0.78 && (this.wave > 1 || mode === 1) ? 'guard' : 'scout'
        )
        this.spawnIn = mode === 1 ? 0.86 : this.wave % 5 === 0 ? 2.45 : 1.25
      }
      if (mode === 2 && this.time >= this.next + 6 && this.enemies.length < 5) {
        this.next = this.time
        this.spawn('scout', undefined, undefined, true)
      }
    }
  }
  advance(dt: number) {
    const elapsed = dt
    // Bound each movement step so dashes and projectiles cannot tunnel through walls.
    while (dt > 1e-8 && !this.result) {
      const step = Math.min(1 / 90, dt)
      this.step(step)
      dt -= step
    }
    this.navigate(elapsed)
  }
}
