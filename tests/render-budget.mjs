// Deterministic submission counts, not a simulated Android frame rate.
import { createServer } from 'vite'
import { chromium } from 'playwright'
import { existsSync } from 'node:fs'
import assert from 'node:assert/strict'
const server = await createServer({ root: 'web', server: { host: '127.0.0.1', port: 4192, hmr: false } })
await server.listen()
const browser = await chromium.launch({
  executablePath:
    process.env.CHROME_BIN || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
  args: [
    '--enable-unsafe-swiftshader',
    '--use-angle=swiftshader',
    '--ignore-gpu-blocklist',
    '--disable-dev-shm-usage'
  ]
})
try {
  const page = await browser.newPage({
    viewport: { width: 844, height: 390 },
    deviceScaleFactor: 2.5,
    hasTouch: true,
    isMobile: true
  })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(server.resolvedUrls.local[0], { waitUntil: 'networkidle' })
  const { frames: samples, checks } = await page.evaluate(async () => {
    const { View, createRenderer } = await import('/src/render.ts')
    const { Match } = await import('/src/match.ts')
    const { defaults } = await import('/src/data.ts')
    const canvas = document.querySelector('#world')
    const renderer = createRenderer(canvas)
    renderer.info.autoReset = false
    const frames = [],
      checks = []
    for (let map = 0; map < 3; map++) {
      const game = new Match({ ...defaults(true), map }, () => 0.5)
      const view = new View(game, renderer)
      for (const [x, z, yaw] of [
        [0, 14, 0],
        [0, -15, 0],
        [38, 38, -Math.PI / 4]
      ]) {
        game.p.x = x
        game.p.z = z
        game.yaw = yaw
        renderer.info.reset()
        view.draw(0)
        const { calls, triangles } = renderer.info.render
        frames.push({ map, x, z, calls, triangles, pixels: canvas.width * canvas.height })
      }
      if (map === 0) {
        const initial = canvas.width
        const orbs = n => {
          game.projectiles = Array.from({ length: n }, (_, i) => ({
            x: 38 - i * 0.26,
            z: 29,
            y: 2,
            color: '#ffc651'
          }))
          renderer.info.reset()
          view.draw(0)
          return renderer.info.render.calls
        }
        checks.push({ one: orbs(1), many: orbs(96) })
        // Exercise the controller with synthetic slow then fast frame windows.
        const tick = (dt, n) => {
          for (let i = 0; i < n; i++) view.adjustResolution(dt)
        }
        tick(0.05, 80)
        const reduced = canvas.width
        tick(1 / 60, 80)
        const held = canvas.width
        tick(1 / 60, 960)
        const partial = canvas.width
        tick(1 / 60, 960)
        checks.push({ initial, reduced, held, partial, recovered: canvas.width })
      }
      view.destroy()
    }
    renderer.dispose()
    return { frames, checks }
  })
  console.table(samples)
  const mean = key => Math.round(samples.reduce((n, s) => n + s[key], 0) / samples.length)
  console.log(
    JSON.stringify({ meanTriangles: mean('triangles'), meanCalls: mean('calls'), pixels: mean('pixels') })
  )
  const [batch, quality] = checks
  console.log({ batch, quality })
  assert.equal(batch.one, batch.many)
  assert.ok(quality.reduced < quality.initial)
  assert.equal(quality.reduced, quality.held)
  assert.ok(quality.partial > quality.held && quality.partial < quality.initial)
  assert.equal(quality.initial, quality.recovered)
  assert.ok(mean('triangles') < 45000 && mean('calls') <= 45 && mean('pixels') <= 960000)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
  await server.close()
}
