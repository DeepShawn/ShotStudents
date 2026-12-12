import assert from 'node:assert/strict'
import test from 'node:test'
import { arsenal, defaults, purchase, reward, load, save, rank } from '../web/src/data.ts'
import { Match } from '../web/src/match.ts'
import {
  limit,
  stations,
  layout,
  pos,
  sight,
  wallDistance,
  dist,
  toward,
  sphereDistance
} from '../web/src/space.ts'

function setup(mode = 0, map = 0) {
  let seed = 3312
  const profile = defaults(false)
  profile.mode = mode
  profile.map = map
  return new Match(profile, () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
}

test('ray intersection rejects targets behind the player and behind solid cover', () => {
  const me = pos(0, 1, 0),
    forward = sight(0, 0)
  assert.equal(sphereDistance(me, forward, pos(0, 1, 3), 1), Infinity)
  assert.equal(sphereDistance(me, forward, pos(0, 1, -3), 1), 2)
  const box = { x: 0, z: -3, h: 3, w: 2, d: 2 }
  assert.equal(wallDistance(me, forward, [box]), 2)
  assert.equal(wallDistance(pos(0, 4, 0), forward, [box]), Infinity)
  const game = setup()
  game.walls = [{ ...box, z: 8 }]
  game.input.fire = true
  assert.equal(game.target(), undefined)
  game.advance(0.32)
  assert.equal(game.enemies[0].hp, game.enemies[0].max)
  assert.equal(game.ammo[0], 29)
})
test('dash stops at cover and boundaries on every map', () => {
  for (let i = 0; i < 3; i++) {
    const g = setup(0, i),
      wall = layout(i)[0]
    g.p = pos(wall.x, 1.65, wall.z + wall.d / 2 + 2)
    g.skill(0)
    g.advance(0.2)
    assert.ok(g.p.z >= wall.z + wall.d / 2 + 0.45)
    g.input.z = -1
    g.advance(8)
    assert.ok(g.p.z <= limit - 0.46)
  }
})
test('aim assist and auto fire, magazine recharge and gear restrictions', () => {
  const g = setup()
  g.profile.auto = true
  g.advance(0.35)
  assert.equal(g.kills, 1)
  assert.equal(g.ammo[0], 29)
  g.profile.auto = false
  g.refill()
  g.advance(1.5)
  assert.equal(g.ammo[0], 32)
  g.changeWeapon(3)
  assert.equal(g.weapon, 0)
  g.cycle(-1)
  assert.equal(g.weapon, 1)
  g.cycle(1)
  assert.equal(g.weapon, 0)
})
test('ability durations, invulnerability, cooldown and jump', () => {
  const g = setup()
  g.skill(1)
  g.skill(2)
  g.jump()
  g.advance(0.3)
  assert.ok(g.p.y > 2.3)
  g.skill(1)
  assert.ok(g.shield < 3.8)
  assert.ok(g.skillCD[1] > 13 && g.slow > 4.6)
  g.projectiles.push({ ...g.p, life: 1, v: pos(0, 1, 0), power: 90, color: 'red' })
  g.advance(0.7)
  assert.equal(g.health, 100)
  assert.equal(g.p.y, 1.65)
  g.advance(4.1)
  assert.equal(g.slow, 0)
  g.projectiles.push({ ...g.p, life: 1, v: pos(), power: 1000, color: 'red' })
  g.advance(0.5)
  assert.equal(g.result, 'down')
  const stats = g.stats
  g.advance(10)
  assert.deepEqual(g.stats, stats)
})
test('timer expiry ends a timed round', () => {
  const g = setup(1)
  g.shield = 95
  g.advance(90.02)
  assert.equal(g.result, 'timeout')
})
test('a pickup restores health and despawns exactly once', () => {
  const g = setup()
  g.health = 52
  g.drops.push({ ...g.p, kind: 'health', life: 10 })
  g.advance(0.05)
  assert.equal(g.health, 87)
  assert.equal(g.drops.length, stations.length)
})
test('purchasing is bounded, persistent and cannot double charge', () => {
  const p = defaults(false)
  assert.equal(purchase(p, 'gear', 3), false)
  p.coins = 10000
  assert.equal(purchase(p, 'gear', 3), true)
  assert.equal(purchase(p, 'gear', 3), false)
  assert.equal(p.coins, 10000 - arsenal[3].price)
  for (let i = 0; i < 5; i++) assert.equal(purchase(p, 'perk', 0), true)
  assert.equal(purchase(p, 'perk', 0), false)
  assert.equal(new Match(p).maxHealth, 175)
  let storage = ''
  Object.defineProperty(globalThis, 'localStorage', {
    value: { setItem: (_, value) => (storage = value), getItem: () => storage },
    configurable: true
  })
  assert.equal(save(p), true)
  assert.deepEqual(load(true), p)
  storage = '{"owned":[],"best":null,"map":-1,"weapon":22}'
  assert.equal(load(false).weapon, 0)
  assert.equal(load(false).map, 0)
  storage = '{'
  assert.deepEqual(load(false), defaults(false))
})
test('medals pay only once and best scores never decrease', () => {
  const p = defaults(false)
  const round = {
    score: 6000,
    result: 'clear' as const,
    time: 100,
    wave: 5,
    kills: 25,
    bosses: 1,
    bestCombo: 4
  }
  const first = reward(p, round)
  assert.equal(first.earned.length, 2)
  const next = reward(p, { ...round, score: 900 })
  assert.equal(first.coins - next.coins, 100)
  assert.ok(rank(p.xp) > 1)
  assert.equal(p.best[0], 6000)
  assert.equal(p.games, 2)
})

// Track visible drones with the normal camera and firing rules to verify actual clears.
function play(mode: number, map: number) {
  const g = setup(mode, map)
  g.profile.auto = true
  for (let i = 0; i < 6000 && !g.result; i++) {
    const target = g.enemies
      .filter(e => wallDistance(g.p, toward(g.p, e), g.walls) > dist(g.p, e))
      .sort((a, b) => dist(g.p, a) - dist(g.p, b))[0]
    if (target) {
      const dir = toward(g.p, target)
      g.yaw = Math.atan2(dir.x, -dir.z)
      g.pitch = Math.asin(dir.y)
    }
    if (g.enemies.length >= 2) g.skill(2)
    if (g.projectiles.some(b => dist(g.p, b) < 3)) g.skill(1)
    g.advance(0.04)
    if (mode === 3 && g.wave === 6) break
  }
  return g
}
for (const map of [0, 1, 2])
  test('survival, timed, titan and endless modes can progress on map ' + map, () => {
    const classic = play(0, map)
    assert.equal(classic.result, 'clear')
    assert.equal(classic.bosses, 1)
    const timed = play(1, map)
    assert.equal(timed.result, 'clear')
    assert.equal(timed.kills, 25)
    assert.equal(play(2, map).result, 'clear')
    const endless = play(3, map)
    assert.equal(endless.wave, 6)
    assert.equal(endless.result, null)
  })
