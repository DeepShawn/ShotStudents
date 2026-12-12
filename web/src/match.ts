import { abilities, arsenal, clamp, difficulties, type Profile, type Stats, type Outcome } from './data.ts'
import {
  type Point,
  pos,
  sight,
  dist,
  toward,
  along,
  layout,
  wallDistance,
  sphereDistance,
  move
} from './space.ts'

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

export class Match {
  profile: Profile
  walls: ReturnType<typeof layout>
  p = pos(0, 1.65, 14)
  yaw = 0
  pitch = 0
  velocity = 0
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
  time = 0
  wave = 1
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
    this.beginWave()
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
      this.spawn('titan', 0, -5)
      this.spawnIn = 2.5
    } else this.spawn('scout', 0, 1)
    if (!boss) {
      this.spawn('scout', -4, -2)
      this.spawn(this.wave > 1 ? 'guard' : 'scout', 4, 2)
    }
    this.info(boss ? '泰坦来袭' : '第 ' + this.wave + ' 波')
    this.sound('wave')
  }
  private spawn(kind: DroneKind, x?: number, z?: number, extra = false) {
    const def = drones[kind]
    if (x == null || z == null || this.wave > 1) {
      for (let i = 0; i < 60; i++) {
        x = (this.rng() - 0.5) * 32
        z = (this.rng() - 0.5) * 32
        const free = this.walls.every(
          b => Math.abs(b.x - x!) > b.w / 2 + def.r || Math.abs(b.z - z!) > b.d / 2 + def.r
        )
        if (
          free &&
          Math.hypot(this.p.x - x, this.p.z - z) > 10 &&
          this.enemies.every(e => Math.hypot(e.x - x!, e.z - z!) > def.r + drones[e.kind].r)
        )
          break
        if (i === 59) {
          x = 0
          z = this.p.z > 0 ? -9 : 9
        }
      }
    }
    const scale = 1 + Math.min(1.8, (this.wave - 1) * 0.065)
    const hp = Math.round(def.hp * scale * (this.profile.mode === 2 && kind === 'titan' ? 1.65 : 1))
    const e: Drone = {
      id: this.serial++,
      kind,
      x: x!,
      y: def.height,
      z: z!,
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
    if (this.p.y <= 1.651 && !this.velocity) this.velocity = 6.6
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
        75,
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
      if (range < 70) this.emit({ type: 'sparks', p: to, color: cfg.color, amount: 4 })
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
      this.drops.push({ x: e.x, y: 0.8, z: e.z, kind: this.kills % 6 === 0 ? 'boost' : 'health', life: 16 })
    if (this.profile.mode === 2 && titan) this.result = 'clear'
  }
  private take(power: number, from: Point) {
    if (this.shield > 0 || this.dash > 0 || this.hurt > 0.1) return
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
      const blocked = wallDistance(e, dir, this.walls) < d
      const advance = blocked || d > (melee ? 1.45 : boss ? 12 : 10) ? 1 : melee ? 0 : d < 6 ? -0.6 : 0
      const lateral = blocked
        ? (e.id % 2 ? 1 : -1) * 0.85
        : melee
          ? 0
          : Math.cos(e.age * 1.1 + e.phase) * 0.76
      const speed = delta * def.speed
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
      // Rise over cover after losing sight of the player.
      const height =
        def.height + Math.sin(e.age * 2.4 + e.phase) * 0.24 + (blocked ? Math.min(e.age, 5) : 0)
      let floor = def.r
      for (const b of this.walls)
        if (Math.abs(e.x - b.x) < b.w / 2 + def.r * 0.76 && Math.abs(e.z - b.z) < b.d / 2 + def.r * 0.76)
          floor = Math.max(floor, b.h + def.r * 0.78)
      e.y = Math.max(floor, e.y + clamp(height - e.y, -delta * 2, delta * 2))
      move(e, dx * speed, dz * speed, this.walls, def.r * 0.74, e.y - def.r * 0.75)
      if (e.fire > 0 || blocked) continue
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
      if (
        contact ||
        next.y < 0 ||
        o.life <= 0 ||
        wallDistance(o, toward(o, next), this.walls, 0.08) < dist(o, next)
      ) {
        if (contact) this.take(o.power, o)
        this.projectiles.splice(i, 1)
        this.emit({ type: 'sparks', p: o, color: o.color, amount: 6 })
      } else Object.assign(o, next)
    }
  }
  private updatePlayer(dt: number) {
    const { x, z, zoom, fire } = this.input
    const norm = Math.max(1, Math.hypot(x, z)),
      pace = ((zoom ? 3.9 : 6.8) * dt) / norm
    const sin = Math.sin(this.yaw),
      cos = Math.cos(this.yaw)
    let dx = (x * cos + z * sin) * pace,
      dz = (x * sin - z * cos) * pace
    if (this.dash > 0) {
      dx = this.dashDir.x * dt * 32
      dz = this.dashDir.z * dt * 32
    }
    move(this.p, dx, dz, this.walls, 0.46, 0)
    this.walking += Math.hypot(dx, dz) * 1.9
    this.velocity -= 18 * dt
    this.p.y += this.velocity * dt
    if (this.p.y < 1.65) {
      this.p.y = 1.65
      this.velocity = 0
    }
    this.zoom += (Number(zoom) - this.zoom) * Math.min(1, dt * 15)
    for (const k of [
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
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const item = this.drops[i]
      item.life -= dt
      if (dist(this.p, item) < 2.5 && (item.kind === 'boost' || this.health < this.maxHealth)) {
        if (item.kind === 'health') {
          this.health = Math.min(this.maxHealth, this.health + 35)
          this.info('装甲修复 +35')
        } else {
          this.boost = 8
          this.info('火力超载  8s')
        }
        this.sound('pickup')
        this.drops.splice(i, 1)
      } else if (item.life <= 0) this.drops.splice(i, 1)
    }
    if (fire || this.profile.auto) {
      const target = this.target()
      if (fire || target) this.fire(target)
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
    // Bound each movement step so dashes and projectiles cannot tunnel through walls.
    while (dt > 1e-8 && !this.result) {
      const step = Math.min(1 / 90, dt)
      this.step(step)
      dt -= step
    }
  }
}
