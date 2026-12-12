import './style.css'
import { load } from './data.ts'
import { Menu, el, mobile } from './menu.ts'
import { createRenderer, View } from './render.ts'
import { Match } from './match.ts'
import { AudioEngine } from './audio.ts'
import { Controls } from './input.ts'
import { Hud } from './hud.ts'
import { renderMap } from './navigation.ts'

const profile = load(mobile)
const menu = new Menu(profile)
const sound = new AudioEngine(profile)
const controls = new Controls({ pause, toggleMap, back: () => menu.back() })
const canvas = el('world') as HTMLCanvasElement
let renderer: ReturnType<typeof createRenderer> | undefined
let match: Match | undefined, view: View | undefined, hud: Hud | undefined
let frame = 0,
  last = 0

function loop(now: number) {
  if (!match || menu.page || !view || !hud) return
  const dt = Math.min(0.085, Math.max(0, (now - last) * 0.001))
  last = now
  controls.update(dt)
  match.advance(dt)
  view.draw(dt)
  hud.draw(dt)
  if (match.result) {
    controls.stop()
    sound.play(match.result === 'clear' ? 'clear' : 'down')
    sound.update(false)
    menu.finish(match.stats)
    return
  }
  frame = requestAnimationFrame(loop)
}
function quit() {
  cancelAnimationFrame(frame)
  controls.stop()
  view?.destroy()
  view = undefined
  match = undefined
  hud = undefined
  menu.game(false)
  sound.update(false)
}
function start() {
  if (match) quit()
  try {
    renderer ??= createRenderer(canvas)
    match = new Match(profile)
    menu.game(true)
    view = new View(match, renderer)
    hud = new Hud(match, view.camera)
    match.emit = e => {
      view?.effect(e)
      hud?.effect(e)
      if (e.type === 'sound') sound.play(e.name)
    }
    view.draw(0)
    hud.draw(0)
    sound.play('wave')
    resume()
  } catch (error) {
    console.error(error)
    quit()
    menu.show('error')
  }
}
function freeze(page: 'pause' | 'tactical') {
  controls.stop()
  cancelAnimationFrame(frame)
  sound.update(true, true)
  menu.show(page)
}
function pause() {
  if (!match || match.result || (menu.page && menu.page !== 'tactical')) return
  freeze('pause')
}
function toggleMap() {
  if (!match || match.result) return
  if (menu.page === 'tactical') return resume()
  if (menu.page) return
  freeze('tactical')
  renderMap(el('tactical-map'), match)
}
function resume() {
  if (!match || match.result) return
  menu.show('')
  controls.start(match)
  sound.update(true)
  last = performance.now()
  cancelAnimationFrame(frame)
  frame = requestAnimationFrame(loop)
}
function resize() {
  view?.resize()
  hud?.resize()
  if (menu.page) {
    view?.draw(0)
    hud?.draw(0)
  }
}
menu.action = action => {
  switch (action) {
    case 'click':
      sound.unlock()
      sound.play('click')
      break
    case 'start':
      start()
      break
    case 'pause':
      pause()
      break
    case 'quit':
      quit()
      break
    case 'resume':
      resume()
      break
    case 'settings':
      resize()
      sound.update(!!match, !!match && !!menu.page)
      break
  }
}
window.addEventListener('resize', resize)
window.addEventListener('blur', pause)
document.addEventListener('visibilitychange', () => {
  if (document.hidden) pause()
  sound.update(!!match, !!menu.page && !!match)
})
canvas.addEventListener('webglcontextlost', e => {
  e.preventDefault()
  pause()
})
canvas.addEventListener('webglcontextrestored', resize)
window.addEventListener('astro-back', () => menu.back())
window.addEventListener('astro-pause', pause)
