// Serve the production files at the same depth as a project Pages site.
import { preview } from 'vite'
import { chromium } from 'playwright'
import { existsSync, mkdirSync } from 'node:fs'
import assert from 'node:assert/strict'
const shots = 'build/shots/'
mkdirSync(shots, { recursive: true })
const bundled = process.argv.includes('--pages')
const server = await preview({
  configFile: false,
  base: '/ShotStudents/',
  build: { outDir: bundled ? 'build/pages' : 'dist' },
  preview: { host: '127.0.0.1', port: 4188 }
})
const url = server.resolvedUrls.local[0]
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
const errors = []
async function session(mobile) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 844, height: 390 } : { width: 1280, height: 720 },
    isMobile: mobile,
    hasTouch: mobile
  })
  page.on('pageerror', e => errors.push(e.message))
  page.on('response', r => {
    if (r.status() >= 400) errors.push(r.url())
  })
  page.on('request', r => {
    if (!r.url().startsWith(url)) errors.push(r.url())
  })
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.goto(bundled && mobile ? url + '3d/' : url, { waitUntil: 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  return page
}
async function run() {
  const page = await session(false)
  await page.screenshot({ path: shots + 'lobby.png' })
  const click = (key, i) =>
    page
      .locator('[data-go="' + key + '"]' + (i === undefined ? '' : '[data-i="' + i + '"]') + ':visible')
      .first()
      .click()
  if (bundled) {
    assert.equal(await page.evaluate(() => document.baseURI), url + '3d/')
    const classic = await page.request.get(url + 'classic/')
    assert.equal(classic.status(), 200)
    assert.match(await classic.text(), /v9.8.1/)
  }
  if (bundled || existsSync('dist/astro.apk')) {
    const download = page.waitForEvent('download')
    await page.locator('#release a').click()
    assert.equal((await download).suggestedFilename(), 'AstroShooter.apk')
  }
  await click('gear')
  await click('weapon', 2)
  assert.match(await page.innerText('#toast'), /不足/)
  await click('back')
  await click('store')
  await click('perk', 1)
  assert.match(await page.innerText('#panel'), /Lv. 1/)
  await page.reload({ waitUntil: 'networkidle' })
  assert.match(await page.innerText('.credit'), /100/)
  await click('records')
  assert.equal(await page.locator('.medal').count(), 6)
  await click('back')
  await click('help')
  await click('back')
  await click('settings')
  await click('quality', 0)
  await click('music')
  await click('back')
  await click('mission')
  await click('mode', 1)
  await click('map', 1)
  await click('difficulty', 0)
  await click('back')
  assert.match(await page.innerText('#mission'), /日落熔港/)
  assert.match(await page.innerText('#release'), /V1.2.0/)
  await click('mission')
  await click('mode', 0)
  await click('map', 0)
  await click('difficulty', 1)
  await click('back')
  await click('start')
  await page.waitForSelector('#world', { state: 'visible' })
  await page.keyboard.press('m')
  await page.waitForSelector('#chart.markable')
  assert.match(await page.innerText('#tactical-map'), /160 × 160/)
  await page.click('#chart')
  await page.waitForSelector('#unmark')
  await page.screenshot({ path: shots + 'map.png' })
  await page.click('#unmark')
  assert.equal(await page.locator('#unmark').count(), 0)
  await page.keyboard.press('m')
  await page.waitForSelector('#shade', { state: 'hidden' })
  await page.keyboard.press('q')
  await page.waitForSelector('#skills button:nth-child(2).active')
  await page.keyboard.down('f')
  await page.waitForTimeout(800)
  await page.keyboard.up('f')
  await page.screenshot({ path: shots + 'desktop.png' })
  await page.keyboard.press('2')
  await page.keyboard.press('p')
  await page.waitForSelector('#panel.pause')
  await click('settings')
  await click('sound')
  await click('back')
  await click('resume')
  await page.waitForSelector('#shade', { state: 'hidden' })
  await page.evaluate(() => window.dispatchEvent(new Event('astro-pause')))
  await page.waitForSelector('#panel.pause')
  await click('quit')
  assert(await page.isVisible('#lobby'))
  await page.close()
  console.log('Desktop menus, saving, combat and pause/resume passed')
  const phone = await session(true)
  const tap = (key, i) =>
    phone
      .locator('[data-go="' + key + '"]' + (i === undefined ? '' : '[data-i="' + i + '"]') + ':visible')
      .first()
      .tap()
  await phone.screenshot({ path: shots + 'landscape.png' })
  await tap('mission')
  await tap('mode', 4)
  await tap('map', 0)
  await phone.waitForFunction(() =>
    [...document.querySelectorAll('.maps img')].every(img => img.naturalWidth > 0)
  )
  assert.ok(await phone.locator('#panel').evaluate(e => e.scrollHeight <= e.clientHeight))
  await phone.screenshot({ path: shots + 'missions.png' })
  await tap('back')
  await tap('start')
  await phone.waitForSelector('#blast')
  await phone.screenshot({ path: shots + 'patrol.png' })
  await phone.tap('#radar')
  await phone.waitForSelector('#chart')
  assert.match(await phone.innerText('.destination'), /北部船坞/)
  assert.equal(await phone.locator('#chart.markable').count(), 0)
  await phone.screenshot({ path: shots + 'tactical.png' })
  await phone.evaluate(() => window.dispatchEvent(new Event('astro-back')))
  await phone.waitForSelector('#shade', { state: 'hidden' })
  await phone.tap('#pause')
  await tap('quit')
  await tap('mission')
  await tap('mode', 5)
  await tap('back')
  await tap('start')
  await phone.waitForSelector('#blast')
  await phone.tap('#radar')
  await phone.waitForSelector('#chart')
  assert.match(await phone.innerText('.destination'), /星樱庭院/)
  assert.match(await phone.innerText('.legend'), /双向星门/)
  assert.equal(await phone.locator('#chart.markable').count(), 0)
  assert.ok((await phone.locator('#chart [stroke="#e19cff"]').count()) > 0)
  await phone.screenshot({ path: shots + 'expedition.png' })
  await phone.tap('#tactical-map .primary')
  await phone.tap('#pause')
  await tap('quit')
  await tap('mission')
  await tap('mode', 2)
  await tap('map', 2)
  await tap('back')
  await tap('start')
  await phone.waitForSelector('#blast')
  const cdp = await phone.context().newCDPSession(phone)
  const send = (type, touchPoints) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints })
  const fingers = [
    { x: 108, y: 252, id: 1 },
    { x: 751, y: 251, id: 2 }
  ]
  await send('touchStart', fingers)
  await send('touchMove', [
    { x: 132, y: 237, id: 1 },
    { x: 724, y: 241, id: 2 }
  ])
  assert.notEqual(await phone.locator('#stick i').evaluate(e => e.style.transform), '')
  await send('touchEnd', [])
  await phone.tap('[data-skill="2"]')
  await phone.waitForSelector('#skills button:nth-child(3).active')
  await phone.tap('#switch')
  await phone.screenshot({ path: shots + 'touch.png' })
  await phone.tap('#pause')
  await tap('quit')
  await phone.setViewportSize({ width: 390, height: 844 })
  await phone.screenshot({ path: shots + 'portrait.png' })
  await tap('mission')
  await tap('mode', 1)
  await tap('map', 1)
  await tap('back')
  await tap('start')
  await phone.waitForSelector('#blast')
  await phone.screenshot({ path: shots + 'vertical-game.png' })
  await phone.tap('#radar')
  await phone.tap('#chart')
  await phone.waitForSelector('#unmark')
  await phone.screenshot({ path: shots + 'portrait-map.png' })
  await phone.evaluate(() => window.dispatchEvent(new Event('astro-pause')))
  await phone.waitForSelector('#panel.pause')
  await tap('quit')
  await phone.close()
  console.log('Multitouch, equipment, skills, orientation and all arenas passed')
  assert.deepEqual(errors, [])
}
try {
  await run()
} finally {
  await browser.close()
  await server.close()
  if (errors.length) console.error(errors)
}
