// Keep GitHub Pages' existing branch-root configuration. Both entry points load the same build.
import { access, copyFile, cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'

await Promise.all(['dist/index.html', 'dist/astro.apk', 'classic/index.html'].map(path => access(path)))
const source = await readFile('dist/index.html', 'utf8')
const home = source.replace('<head>', '<head>\n  <base href="./3d/">')
if (home === source) throw new Error('Cannot find the entry point in dist/index.html')

const destination = '3d'
const manifest = '.astro-generated'
await mkdir(destination, { recursive: true })
const files = await readdir(destination)
if (files.length && !files.includes(manifest))
  throw new Error('Refusing to replace an unmanaged 3d directory')
await rm(destination, { recursive: true })
await cp('dist', destination, { recursive: true })
await writeFile(destination + '/' + manifest, 'Produced by npm run pages\n')
await writeFile('index.html', home)
const bundle = 'build/pages'
await rm(bundle, { recursive: true, force: true })
await mkdir(bundle, { recursive: true })
for (const name of ['index.html', '.nojekyll']) await copyFile(name, bundle + '/' + name)
for (const name of ['3d', 'classic']) await cp(name, bundle + '/' + name, { recursive: true })
console.log('Pages bundle ready in ' + bundle)
