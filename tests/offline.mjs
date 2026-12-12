import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium } from 'playwright'

// Use the bytes in the signed APK, without an HTTP server or CDN.
const apk = process.argv[2] || 'build/android/astro.apk'
const temp = mkdtempSync(join(tmpdir(), 'astro-offline-'))
const root = join(temp, 'assets/game')
const appOrigin = 'https://appassets.androidplatform.net/'
const mime = {
  js: 'text/javascript',
  css: 'text/css',
  svg: 'image/svg+xml',
  webp: 'image/webp',
  woff: 'font/woff',
  woff2: 'font/woff2',
  html: 'text/html'
}
const errors = []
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
  execFileSync('unzip', ['-q', apk, '-d', temp])
  const all = readdirSync(root, { recursive: true, withFileTypes: true }).filter(d => d.isFile())
  const included = new Map()
  for (const file of all) {
    const path = join(file.parentPath, file.name)
    const suffix = path.substring(root.length + 1)
    const expected = readFileSync(join('dist', suffix))
    const bytes = readFileSync(path)
    if (suffix === 'index.html')
      assert.equal(bytes.toString(), expected.toString().replace(/<meta name="apk".+?\n/, ''))
    else assert.deepEqual(bytes, expected)
    included.set(appOrigin + suffix, bytes)
  }
  assert.equal(included.has(appOrigin + 'astro.apk'), false)
  const page = await browser.newPage({
    viewport: { width: 900, height: 450 },
    isMobile: true,
    hasTouch: true
  })
  page.on('pageerror', e => errors.push(e.message))
  page.on('console', m => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.route('**/*', async route => {
    const url = route.request().url()
    if (!included.has(url)) {
      errors.push(url)
      await route.abort()
      return
    }
    await route.fulfill({ body: included.get(url), contentType: mime[url.split('.').pop()] })
  })
  await page.goto(appOrigin + 'index.html', { waitUntil: 'networkidle' })
  assert.equal(await page.locator('#release a').count(), 0)
  assert.equal(await page.locator('[data-go=fullscreen]').isVisible(), false)
  await page.tap('#mission')
  await page.waitForFunction(() =>
    [...document.querySelectorAll('.maps img')].every(i => i.naturalWidth > 0)
  )
  await page.tap('[data-go="mode"][data-i="5"]')
  await page.tap('[data-go="back"]')
  await page.tap('#start')
  await page.waitForSelector('#blast')
  mkdirSync('build/shots', { recursive: true })
  await page.screenshot({ path: 'build/shots/offline.png' })
  await page.tap('#radar')
  await page.waitForSelector('#chart')
  assert.match(await page.innerText('.destination'), /星樱庭院/)
  await page.evaluate(() => window.dispatchEvent(new Event('astro-back')))
  await page.waitForSelector('#shade', { state: 'hidden' })
  await page.evaluate(() => window.dispatchEvent(new Event('astro-back')))
  await page.waitForSelector('#panel.pause')
  await page.tap('[data-go="quit"]')
  assert(await page.isVisible('#lobby'))
  assert.deepEqual(errors, [])
  console.log(
    'APK verified with intercepted local origin,',
    all.length,
    'embedded files and no network requests'
  )
} finally {
  await browser.close()
  rmSync(temp, { recursive: true, force: true })
  if (errors.length) console.error(errors)
}
