import { Vector3, type PerspectiveCamera } from 'three'
import { type Match, type Effect, drones } from './match.ts'
import { type Point, dist, toward, wallDistance, limit, pads, gates, frontiers, sector } from './space.ts'
import { format, modes } from './data.ts'
import { mobile, el } from './menu.ts'

const accent = '#ffca4e',
  cyan = '#65ebff',
  red = '#ff624d',
  bg = '#041122c9',
  light = '#dfecff'
const tau = Math.PI * 2
export class Hud {
  private canvas = el('overlay') as HTMLCanvasElement
  private c = this.canvas.getContext('2d')!
  private numbers: { p: Point; id: number; amount: number; time: number; kill: boolean }[] = []
  private message = ''
  private timer = 0
  private damageAngle = 0
  private scale = 1
  private radius = 0
  private left = mobile ? 24 : 30
  private top = mobile ? 13 : 24
  private w = 0
  private h = 0
  private game: Match
  private camera: PerspectiveCamera
  constructor(game: Match, camera: PerspectiveCamera) {
    this.game = game
    this.camera = camera
    this.resize()
    this.info(
      modes[game.profile.mode].name +
        '  /  ' +
        [
          '第 1 波',
          '90 秒内击破 25 架敌机',
          '泰坦来袭',
          '第 1 波',
          '在光圈内累计驻守 4 秒',
          '收集四枚星核，返回广场'
        ][game.profile.mode]
    )
  }
  resize() {
    const ratio = Math.min(devicePixelRatio, mobile ? 1.6 : 2)
    this.w = innerWidth
    this.h = innerHeight
    this.scale = Math.min(1.42, Math.max(0.68, Math.min(this.w / 1230, this.h / 675)))
    this.radius = this.w < 650 ? 47 : mobile ? 58 : 67
    const size = this.radius * 2 * this.scale + 'px'
    Object.assign(el('radar').style, {
      left: this.left * this.scale + 'px',
      top: this.top * this.scale + 'px',
      width: size,
      height: size
    })
    this.canvas.width = this.w * ratio
    this.canvas.height = this.h * ratio
    this.c.setTransform(ratio, 0, 0, ratio, 0, 0)
  }
  private info(text: string) {
    this.message = text
    this.timer = 1.7
  }
  effect(event: Effect) {
    if (event.type === 'info') this.info(event.text)
    if (event.type === 'hit') {
      const previous = this.numbers.find(n => n.id === event.id)
      if (previous) {
        previous.amount += event.amount
        previous.p = event.p
        previous.kill = event.kill
        previous.time = 0.58
      } else
        this.numbers.push({ id: event.id, p: event.p, amount: event.amount, time: 0.58, kill: event.kill })
    }
    if (event.type === 'hurt')
      this.damageAngle = Math.atan2(event.from.x - this.game.p.x, this.game.p.z - event.from.z)
  }
  private text(
    str: string,
    x: number,
    y: number,
    size: number,
    col = 'white',
    align: CanvasTextAlign = 'center',
    numeric = false
  ) {
    const c = this.c
    c.fillStyle = col
    c.textBaseline = 'middle'
    c.textAlign = align
    c.font =
      (numeric ? 'bold ' : '700 ') +
      size +
      'px ' +
      (numeric ? 'Rajdhani, sans-serif' : 'Arial, "Noto Sans CJK SC", sans-serif')
    c.shadowColor = '#04122b'
    c.shadowBlur = 4
    c.shadowOffsetY = 1
    c.fillText(str, x, y)
    c.shadowBlur = c.shadowOffsetY = 0
  }
  private rect(x: number, y: number, w: number, h: number, color: string) {
    this.c.fillStyle = color
    this.c.fillRect(x, y, w, h)
  }
  private circle(x: number, y: number, r: number, col: string, fill = false) {
    const c = this.c
    c.beginPath()
    c.arc(x, y, r, 0, tau)
    if (fill) {
      c.fillStyle = col
      c.fill()
    } else {
      c.strokeStyle = col
      c.stroke()
    }
  }
  private radar(x: number, y: number, r: number) {
    const c = this.c,
      g = this.game
    c.save()
    c.translate(x, y)
    this.circle(0, 0, r, bg, true)
    c.clip()
    c.lineWidth = 1.5
    c.rotate(-g.yaw)
    const s = r / 27
    for (const wall of g.walls) {
      if (Math.abs(wall.x - g.p.x) > 33 || Math.abs(wall.z - g.p.z) > 33) continue
      this.rect(
        (wall.x - g.p.x - wall.w / 2) * s,
        (wall.z - g.p.z - wall.d / 2) * s,
        wall.w * s,
        wall.d * s,
        '#b6d5ed54'
      )
    }
    c.strokeStyle = '#8cc2db70'
    c.strokeRect((-limit - g.p.x) * s, (-limit - g.p.z) * s, 2 * limit * s, 2 * limit * s)
    c.beginPath()
    c.moveTo(0, 0)
    for (const p of g.route) {
      if (p.warp) break
      c.lineTo((p.x - g.p.x) * s, (p.z - g.p.z) * s)
    }
    c.strokeStyle = accent
    c.stroke()
    for (const gate of gates) {
      for (const p of [gate.inner, gate.outer]) {
        if (Math.abs(p.x - g.p.x) > 30 || Math.abs(p.z - g.p.z) > 30) continue
        this.circle((p.x - g.p.x) * s, (p.z - g.p.z) * s, 5.2, '#ec93ff')
      }
    }
    if (g.expedition)
      for (const [i, p] of frontiers.entries()) {
        if (!g.collected.has(i)) this.circle((p.x - g.p.x) * s, (p.z - g.p.z) * s, 4.8, accent, true)
      }
    for (const p of pads) {
      const u = (p.x - g.p.x) * s,
        v = (p.z - g.p.z) * s
      if (Math.abs(u) > r || Math.abs(v) > r) continue
      this.circle(u, v, 3.2, cyan)
    }
    for (const e of g.drops) {
      const dx = e.x - g.p.x,
        dz = e.z - g.p.z
      const factor = Math.min(s, (r - 5) / (Math.hypot(dx, dz) || 1))
      this.circle(dx * factor, dz * factor, 2.8, e.kind === 'health' ? '#62ffb7' : accent, true)
    }
    for (const e of g.enemies) {
      const dx = e.x - g.p.x,
        dz = e.z - g.p.z
      const factor = Math.min(s, (r - 5) / (Math.hypot(dx, dz) || 1))
      this.circle(dx * factor, dz * factor, e.kind === 'titan' ? 6 : 3.5, red, true)
    }
    const dest = g.route[0] ?? g.destination
    if (dest) {
      const dx = dest.x - g.p.x,
        dz = dest.z - g.p.z
      const k = Math.min(s, (r - 9) / (Math.hypot(dx, dz) || 1))
      c.lineWidth = 2.5
      this.circle(dx * k, dz * k, 6.6, accent)
    }
    c.rotate(g.yaw)
    this.circle(0, 0, r - 1, '#a8dfffaa')
    this.circle(0, 0, r * 0.54, '#95d0f22e')
    c.beginPath()
    c.moveTo(0, 0)
    c.lineTo(-r, -r)
    c.lineTo(r, -r)
    c.fillStyle = '#86caff2e'
    c.fill()
    c.beginPath()
    c.moveTo(0, -8)
    c.lineTo(5, 5)
    c.lineTo(0, 3)
    c.lineTo(-5, 5)
    c.fillStyle = cyan
    c.fill()
    c.restore()
  }
  private badge(x: number, y: number, w: number, flip: boolean) {
    const c = this.c
    c.save()
    c.translate(x + (flip ? w : 0), y)
    c.scale(flip ? -1 : 1, 1)
    c.beginPath()
    c.moveTo(-5, 0)
    c.lineTo(w - 20, 0)
    c.lineTo(w + 5, 65)
    c.lineTo(-5, 65)
    c.fillStyle = '#031124a3'
    c.fill()
    c.beginPath()
    c.moveTo(w - 15, 0)
    c.lineTo(w + 10, 65)
    c.strokeStyle = '#effaffb8'
    c.lineWidth = 2
    c.stroke()
    c.restore()
  }
  private readouts() {
    const g = this.game,
      c = this.c,
      s = this.scale,
      W = this.w / s,
      H = this.h / s
    const mode = g.profile.mode,
      compact = this.w < 650
    c.save()
    c.scale(s, s)
    const { top, left, radius } = this
    this.radar(left + radius, top + radius, radius)
    const rx = compact ? W / 2 : left + radius * 2 + 20
    const align = compact ? 'center' : 'left'
    const goal = g.expedition
      ? '星核  ' + g.collected.size + ' / 4'
      : g.objective
        ? '据点  ' + g.captured + ' / 4'
        : mode === 2
          ? '泰坦决战'
          : mode === 1
            ? '限时突袭'
            : g.rest > 0
              ? '下一波  ' + Math.ceil(g.rest) + ' s'
              : '第 ' + g.wave + ' 波' + (mode === 0 ? '  /  5' : '')
    const remain = g.expedition
      ? g.collected.size === 4
        ? '返回中央广场'
        : '寻找星核'
      : g.objective
        ? '驻守进度  ' + Math.floor(g.progress * 100) + '%'
        : mode === 1
          ? Math.ceil(90 - g.time) + 's  ·  ' + g.kills + ' / 25'
          : '剩余敌机  ' + g.remaining
    this.text(goal, rx, top + 19, 22, '#fff', align)
    this.text(remain, rx, top + 48, 16, light, align)
    const zone = sector(g.p.x, g.p.z)
    this.text(
      zone + (compact ? '' : mobile ? '  ·  点击雷达' : '  ·  M 全图'),
      rx,
      top + 75,
      16,
      cyan,
      align
    )
    const right = W - (mobile ? 110 : 100)
    this.text('得分', right, top + 9, 14, accent, 'right')
    this.text(format(g.score), right, top + 37, 30, '#fff', 'right', true)
    if (g.combo > 1) this.text('×' + g.combo + ' 连击', right, top + 70, 17, accent, 'right')
    const boss = g.enemies.find(e => e.kind === 'titan')
    if (boss) {
      const y = compact ? top + 102 : top + 8
      this.text('泰坦守卫', W / 2, y, 16, '#fff')
      this.rect(W * 0.355, y + 18, W * 0.29, 7, bg)
      this.rect(W * 0.355, y + 18, (W * 0.29 * boss.hp) / boss.max, 7, red)
    }
    if (g.destination) {
      const y = compact ? top + 112 : boss ? top + 58 : top + 24
      this.guide(W / 2, y, g.route[0] ?? g.destination)
    }
    if (this.timer > 0) {
      c.globalAlpha = Math.min(1, this.timer * 2)
      this.text(this.message, W / 2, Math.max(top + (compact ? 158 : 90), H * 0.224), 22, accent)
      c.globalAlpha = 1
    }
    const y = H - (mobile ? 47 : 56),
      bw = mobile ? 155 : 208
    const hp = g.health / g.maxHealth
    this.badge(left - 8, y - 30, bw + 16, false)
    this.rect(left, y - 10, 24, 7, cyan)
    this.rect(left + 8.5, y - 18.5, 7, 24, cyan)
    this.text(String(g.health), left + 35, y - 3, 38, hp < 0.31 ? red : 'white', 'left', true)
    this.text('/  ' + g.maxHealth, left + 99, y, 21, light, 'left', true)
    this.rect(left, y + 16, bw, 10, bg)
    this.rect(left, y + 16, bw * hp, 10, hp < 0.31 ? red : cyan)
    for (let i = 1; i < 10; i++) this.rect(left + (i * bw) / 10, y + 16, 2, 10, bg)
    const a = W - left
    this.badge(a - bw - 8, y - 30, bw + 16, true)
    this.text(g.config.name, a - bw + 4, y - 2, mobile ? 16 : 18, g.config.color, 'left')
    this.text(String(g.ammo[g.weapon]), a - 42, y - 2, 36, 'white', 'right', true)
    this.text('/ ' + g.config.capacity, a, y, 19, light, 'right', true)
    this.rect(a - bw, y + 16, bw, 6, bg)
    this.rect(
      a - bw,
      y + 16,
      bw * (g.reloading ? 1 - g.reloading / g.config.refill : g.ammo[g.weapon] / g.config.capacity),
      6,
      g.config.color
    )
    if (g.reloading) this.text('能量补充中', W / 2, H * 0.58, 16, g.config.color)
    if (g.boost > 0) this.text('超载 ' + Math.ceil(g.boost) + 's', a, y - 53, 18, accent, 'right')
    c.restore()
  }
  private guide(x: number, y: number, destination: { x: number; z: number }) {
    const g = this.game,
      c = this.c
    const dx = destination.x - g.p.x,
      dz = destination.z - g.p.z
    const title = g.route[1]?.warp ? '进入星门' : g.goalName
    const progress = g.defending
    c.save()
    c.translate(x, y)
    this.rect(-108, -20, 216, 40, bg)
    this.rect(-108, -20, 3, 40, accent)
    const distance = Math.ceil(g.route[1]?.warp ? Math.hypot(dx, dz) : g.routeLength)
    this.text(
      title + (progress ? '  ·  驻守中' : '  ·  ' + distance + ' m'),
      15,
      0,
      18,
      progress ? cyan : '#fff'
    )
    if (g.objective) this.rect(-108, 17, 216 * g.progress, 3, cyan)
    c.translate(-78, 0)
    if (progress) {
      this.circle(0, 0, 8, cyan, true)
    } else {
      c.rotate(Math.atan2(dx, -dz) - g.yaw)
      c.beginPath()
      c.moveTo(0, -12)
      c.lineTo(9, 9)
      c.lineTo(0, 5)
      c.lineTo(-9, 9)
      c.fillStyle = accent
      c.fill()
    }
    c.restore()
  }
  private project(p: Point) {
    const v = new Vector3(p.x, p.y, p.z).project(this.camera)
    return {
      visible: v.z < 1 && v.z > 0 && Math.abs(v.x) < 1 && Math.abs(v.y) < 1,
      x: (1 + v.x) * this.w * 0.5,
      y: (1 - v.y) * this.h * 0.5
    }
  }
  private labels(dt: number) {
    const g = this.game,
      s = this.scale
    for (const e of g.enemies) {
      const radius = drones[e.kind].r
      const point = this.project({ ...e, y: e.y + radius * 1.16 })
      if (
        !point.visible ||
        e.kind === 'titan' ||
        wallDistance(g.p, toward(g.p, e), g.walls) < dist(g.p, e) - radius
      )
        continue
      const w = 42 * s
      this.rect(point.x - w / 2 - 1, point.y - 5, w + 2, 5, bg)
      this.rect(point.x - w / 2, point.y - 4, (w * e.hp) / e.max, 3, drones[e.kind].color)
    }
    for (let i = this.numbers.length - 1; i >= 0; i--) {
      const n = this.numbers[i]
      n.time -= dt
      if (n.time <= 0) {
        this.numbers.splice(i, 1)
        continue
      }
      const point = this.project(n.p)
      if (!point.visible) continue
      this.c.globalAlpha = Math.min(1, n.time * 4)
      this.text(
        n.kill ? '击破' : '−' + n.amount,
        point.x + 30 * s,
        point.y - s * (28 + (0.58 - n.time) * 70),
        s * 18,
        n.kill ? accent : '#fff',
        'left'
      )
      this.c.globalAlpha = 1
    }
  }
  private reticle() {
    const g = this.game,
      c = this.c,
      s = this.scale,
      x = this.w / 2,
      y = this.h / 2
    c.save()
    c.translate(x, y)
    c.scale(s, s)
    const color = g.target() ? accent : '#fff'
    const spread = 7 + g.kick * 7 + (g.weapon === 1 ? 8 : 0)
    c.shadowColor = '#020c18'
    c.shadowBlur = 2
    this.circle(0, 0, 2, color, true)
    for (let n = 0; n < 4; n++) {
      this.rect(-1.15, spread, 2.3, 8, color)
      c.rotate(tau / 4)
    }
    if (g.hit > 0 || g.frag > 0) {
      c.rotate(tau / 8)
      for (let n = 0; n < 4; n++) {
        this.rect(-1.5, 8, 3, g.frag ? 14 : 9, g.frag ? red : cyan)
        c.rotate(tau / 4)
      }
    }
    c.restore()
  }
  draw(dt: number) {
    const c = this.c,
      g = this.game,
      x = this.w / 2,
      y = this.h / 2
    c.clearRect(0, 0, this.w, this.h)
    this.timer -= dt
    const tint =
      g.warp > 0
        ? '#c95eff'
        : g.hurt > 0
          ? '#ff1327'
          : g.shield > 0
            ? '#00ddff'
            : g.slow > 0
              ? '#7146ff'
              : g.dash > 0
                ? '#a8f6ff'
                : '#030b20'
    const vignette = c.createRadialGradient(x, y, 0, x, y, Math.hypot(x, y))
    vignette.addColorStop(0.37, tint + '00')
    vignette.addColorStop(
      1,
      tint + (g.warp > 0 ? 'ed' : g.hurt > 0 ? 'b5' : g.slow || g.shield ? '82' : '52')
    )
    c.fillStyle = vignette
    c.fillRect(0, 0, this.w, this.h)
    if (g.hurt > 0) {
      c.save()
      c.translate(x, y)
      c.rotate(this.damageAngle - g.yaw)
      c.beginPath()
      c.arc(0, 0, 75 * this.scale, -1.97, -1.17)
      c.lineWidth = 6
      c.strokeStyle = red
      c.stroke()
      c.restore()
    }
    this.labels(dt)
    this.readouts()
    this.reticle()
  }
}
