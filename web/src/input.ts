import { abilities } from './data.ts'
import { type Match, neutral } from './match.ts'
import { el, mobile } from './menu.ts'
import { icon } from './icons.ts'

interface Actions {
  pause: () => void
  back: () => void
  toggleMap: () => void
}
export class Controls {
  private canvas = el('world')
  private game?: Match
  private keys = new Set<string>()
  private touches = new Map<number, { kind: string; x: number; y: number }>()
  private drag = false
  private zoom = false
  private stick = { x: 0, z: 0 }
  private justShot = false
  private lockTime = 0
  private wasLocked = false
  private skills: { button: HTMLButtonElement; label: HTMLSpanElement }[] = []
  private callbacks: Actions
  constructor(callbacks: Actions) {
    this.callbacks = callbacks
    const controls = el('controls')
    controls.className = mobile ? 'touch' : 'desktop'
    controls.innerHTML = `<button id="radar" aria-label="战术地图" title="战术地图 (M)"></button>
      <button id="pause" aria-label="暂停">${icon('pause')}</button>
      <div id="skills">${abilities.map((a, i) => `<button data-skill="${i}" aria-label="${a.name}">${icon(a.icon)}<span></span><small>${mobile ? a.name : a.key}</small></button>`).join('')}</div>
      ${
        mobile
          ? `<div id="stick"><i></i></div>
      <button id="blast" aria-label="开火">${icon('aim')}</button>
      <button id="jump" aria-label="跳跃">${icon('jump')}</button>
      <button id="refill" aria-label="充能">${icon('refresh')}</button>
      <button id="switch" aria-label="切换装备"></button>`
          : ''
      }`
    el('pause').onclick = callbacks.pause
    el('radar').onclick = callbacks.toggleMap
    controls.querySelectorAll<HTMLButtonElement>('[data-skill]').forEach((b, i) => {
      this.skills.push({ button: b, label: b.querySelector('span')! })
      b.onpointerdown = e => {
        e.preventDefault()
        this.game?.skill(i)
      }
    })
    if (mobile) {
      el('jump').onpointerdown = () => this.game?.jump()
      el('refill').onpointerdown = () => this.game?.refill()
      el('switch').onpointerdown = () => this.game?.cycle(1)
      el('blast').onpointerdown = e => this.press(e, 'blast')
      el('stick').onpointerdown = e => this.press(e, 'stick')
    }
    this.canvas.onpointerdown = e => this.press(e, mobile && e.clientX < innerWidth * 0.4 ? 'stick' : 'aim')
    this.canvas.oncontextmenu = e => e.preventDefault()
    window.addEventListener('pointermove', e => this.pointer(e))
    for (const event of ['pointerup', 'pointercancel'] as const)
      window.addEventListener(event, e => {
        if (e.pointerType === 'mouse') {
          if (e.button === 0) this.drag = false
          if (e.button === 2) this.zoom = false
        }
        if (this.touches.get(e.pointerId)?.kind === 'stick') this.resetStick()
        this.touches.delete(e.pointerId)
      })
    window.addEventListener('keydown', e => this.key(e))
    window.addEventListener('keyup', e => this.keys.delete(e.code))
    this.canvas.addEventListener('wheel', e => this.game?.cycle(e.deltaY > 0 ? 1 : -1))
    document.addEventListener('pointerlockchange', () => {
      const locked = !!document.pointerLockElement
      if (!locked && this.game && this.wasLocked) this.callbacks.pause()
      this.wasLocked = locked
    })
  }
  private key(e: KeyboardEvent) {
    if (e.code === 'KeyM' && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) {
      this.callbacks.toggleMap()
      return
    }
    if (
      (e.code === 'Escape' ||
        (e.code === 'KeyP' && document.querySelector('#panel.pause') && !el('shade').hidden)) &&
      !e.repeat
    ) {
      e.preventDefault()
      this.callbacks.back()
      return
    }
    if (!this.game) return
    if (e.ctrlKey || e.altKey || e.metaKey) return
    e.preventDefault()
    if (e.repeat) return
    this.keys.add(e.code)
    switch (e.code) {
      case 'KeyP':
        this.callbacks.pause()
        break
      case 'KeyR':
        this.game.refill()
        break
      case 'Space':
        this.game.jump()
        break
      case 'ShiftLeft':
      case 'ShiftRight':
        this.game.skill(0)
        break
      case 'KeyQ':
        this.game.skill(1)
        break
      case 'KeyE':
        this.game.skill(2)
        break
      case 'KeyF':
        this.justShot = true
        break
      default:
        if (/^Digit[1-4]$/.test(e.code)) this.game.changeWeapon(Number(e.code[5]) - 1)
    }
  }
  private press(e: PointerEvent, kind: string) {
    if (!this.game) return
    e.preventDefault()
    if (e.pointerType === 'mouse' && !mobile) {
      if (e.button === 0) {
        this.drag = true
        this.justShot = true
        if (!document.pointerLockElement && performance.now() - this.lockTime > 1000) this.lock()
      }
      if (e.button === 2) this.zoom = true
      return
    }
    if (kind === 'stick' && [...this.touches.values()].some(t => t.kind === 'stick')) return
    const t = { kind, x: e.clientX, y: e.clientY }
    this.touches.set(e.pointerId, t)
    if (kind === 'blast') this.justShot = true
    if (kind === 'stick') {
      const base = el('stick'),
        box = base.getBoundingClientRect()
      if (e.target === this.canvas) {
        base.style.left = t.x - box.width / 2 + 'px'
        base.style.top = t.y - box.height / 2 + 'px'
      } else {
        t.x = box.left + box.width / 2
        t.y = box.top + box.height / 2
        this.pointer(e)
      }
    }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  private pointer(e: PointerEvent) {
    if (!this.game) return
    const finger = this.touches.get(e.pointerId)
    if (finger) {
      const dx = e.clientX - finger.x,
        dy = e.clientY - finger.y
      if (finger.kind === 'stick') {
        const radius = el('stick').offsetWidth * 0.38
        const scale = Math.max(radius, Math.hypot(dx, dy))
        this.stick = { x: dx / scale, z: -dy / scale }
        el('stick').firstElementChild!.setAttribute(
          'style',
          `transform:translate(${(dx / scale) * radius}px,${(dy / scale) * radius}px)`
        )
      } else {
        const factor = 3.75 / Math.max(innerWidth, innerHeight)
        this.game.look(dx * factor, dy * factor)
        finger.x = e.clientX
        finger.y = e.clientY
      }
    } else if (
      e.pointerType === 'mouse' &&
      (this.drag || this.zoom || document.pointerLockElement === this.canvas)
    ) {
      this.game.look(e.movementX * 0.0022, e.movementY * 0.0022)
    }
  }
  private resetStick() {
    this.stick = { x: 0, z: 0 }
    if (mobile) {
      el('stick').removeAttribute('style')
      el('stick').firstElementChild!.removeAttribute('style')
    }
  }
  private lock() {
    this.lockTime = performance.now()
    try {
      this.canvas.requestPointerLock?.()?.catch(() => {})
    } catch {
      /* Drag controls remain available in an iframe. */
    }
  }
  start(game: Match) {
    this.game = game
    if (!mobile) this.lock()
  }
  stop() {
    if (this.game) this.game.input = neutral()
    this.game = undefined
    this.resetStick()
    this.touches.clear()
    this.keys.clear()
    this.drag = this.zoom = this.justShot = false
    this.wasLocked = false
    if (document.pointerLockElement) document.exitPointerLock()
  }
  update(dt: number) {
    const game = this.game
    if (!game) return
    const key = (code: string) => Number(this.keys.has(code))
    game.look(
      (key('ArrowRight') - key('ArrowLeft')) * dt * 2.05,
      (key('ArrowDown') - key('ArrowUp')) * dt * 1.5
    )
    game.input.x = this.stick.x + key('KeyD') - key('KeyA')
    game.input.z = this.stick.z + key('KeyW') - key('KeyS')
    game.input.fire = this.justShot || this.drag || this.keys.has('KeyF')
    for (const t of this.touches.values()) if (t.kind === 'blast') game.input.fire = true
    game.input.zoom = this.zoom
    this.justShot = false
    for (let i = 0; i < this.skills.length; i++) {
      const { button, label } = this.skills[i],
        time = game.skillCD[i]
      const active = i === 0 ? game.dash : i === 1 ? game.shield : game.slow
      const text = time > 0 && !active ? String(Math.ceil(time)) : ''
      const state = active ? 'active' : time > 0 ? 'cool' : ''
      if (label.textContent !== text) label.textContent = text
      if (button.className !== state) button.className = state
    }
  }
}
