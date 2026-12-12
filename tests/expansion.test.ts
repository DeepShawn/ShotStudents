import test from 'node:test'
import assert from 'node:assert/strict'
import { defaults, load, maps, modes, patrolMode, reward } from '../web/src/data.ts'
import { Match, drones, neutral } from '../web/src/match.ts'
import {
  coverHeight,
  deckSize,
  districts,
  layout,
  limit,
  pads,
  gates,
  frontiers,
  padRadius,
  pos,
  sector,
  stations,
  wallDistance,
  toward,
  dist
} from '../web/src/space.ts'

function round(map = 0, mode = 0) {
  let seed = 917
  const game = new Match(
    { ...defaults(false), map, mode },
    () => (seed = Math.imul(seed, 48271) >>> 0) / 4294967296
  )
  game.shield = 150
  return game
}

test('the expanded deck connects every corner, station and lift to the start', () => {
  assert.equal(deckSize, 160)
  assert.equal(pads.length, 20)
  assert.equal(stations.length, 4)
  for (const map of maps.keys()) {
    const blocks = layout(map)
    for (const p of pads) assert.equal(coverHeight(p.x, p.z, padRadius, blocks), 0)
    for (const [i, p] of stations.entries()) {
      assert.equal(coverHeight(p.x, p.z, 3.9, blocks), 0)
      assert.equal(sector(p.x, p.z), districts[i])
    }
    // Flood fill only through gaps wide enough to walk, without relying on jumps.
    const reachable = new Set<string>()
    const queue = [[0, 14]]
    while (queue.length) {
      const [x, z] = queue.pop()!
      if (
        Math.max(Math.abs(x), Math.abs(z)) > limit - 0.46 ||
        reachable.has(x + ',' + z) ||
        coverHeight(x, z, 0.46, blocks)
      )
        continue
      reachable.add(x + ',' + z)
      queue.push([x + 1, z], [x - 1, z], [x, z + 1], [x, z - 1])
    }
    for (const { x, z } of [...stations, ...pads, ...frontiers, ...gates.flatMap(p => [p.inner, p.outer])])
      assert.ok(reachable.has(x + ',' + z))
    for (const x of [-78, 78]) for (const z of [-78, 78]) assert.ok(reachable.has(x + ',' + z))
    assert.ok(reachable.size > 19000)
  }
})

test('each launch pad reaches above the highest structure, fires once and rearms on re-entry', () => {
  for (const p of pads) {
    const g = round()
    g.p = pos(p.x, 1.65, p.z)
    g.advance(0.84)
    assert.ok(g.launched && g.p.y > 7.65)
    g.jump()
    assert.ok(g.velocity < 1)
    g.advance(3)
    assert.equal(g.launched, false)
    assert.equal(g.p.y, 1.65)
    g.input.z = 1
    g.advance(0.4)
    g.input.z = -1
    g.advance(0.4)
    assert.ok(g.launched)
  }
})

test('one jump can reach a low roof, land, jump again, and drop off the edge', () => {
  const g = round()
  g.walls = [{ x: 0, z: 9, w: 3, h: 1.7, d: 4 }]
  g.input.z = 1
  g.jump()
  g.advance(0.7)
  g.input.z = 0
  g.advance(0.3)
  assert.equal(g.p.y, 1.65 + 1.7)
  assert.equal(g.velocity, 0)
  g.jump()
  g.advance(0.3)
  assert.ok(g.p.y > 4.8)
  g.advance(0.8)
  g.input.z = 1
  g.advance(1)
  assert.equal(g.p.y, 1.65)
  assert.ok(g.p.z < 6)
})

test('a launch from the plaza reaches the north station and cannot pass the new railing', () => {
  for (const map of maps.keys()) {
    const g = round(map)
    g.waypoint = { x: 0, z: -33 }
    g.input.z = 1
    g.advance(5.5)
    assert.ok(g.launched)
    g.advance(1.05)
    assert.ok(g.boost > 7)
    assert.equal(g.waypoint, undefined)
    g.skill(0)
    g.advance(7)
    assert.equal(g.p.z, -limit + 0.46)
  }
})

test('station supply is not spent at full health, regenerates once after 30s, never through a wall', () => {
  const g = round()
  g.p = pos(33, 1.65, 0)
  g.advance(0.1)
  assert.equal(g.drops.length, 4)
  g.health = 20
  g.advance(0.2)
  assert.equal(g.health, 55)
  assert.equal(g.drops.length, 3)
  g.p = pos(31, 1.65, 0)
  g.walls = [{ x: 32, z: 0, w: 0.5, h: 3, d: 4 }]
  g.advance(29.7)
  assert.equal(g.drops.length, 3)
  g.advance(1)
  assert.equal(g.drops.length, 4)
  assert.equal(g.health, 55)
  g.walls = []
  g.advance(0.2)
  assert.equal(g.health, 90)
  assert.equal(g.drops.length, 3)
})

test('the opening formations clear the cover on every map and mode', () => {
  for (const map of maps.keys())
    for (const mode of modes.keys()) {
      const g = round(map, mode)
      for (const e of g.enemies) {
        assert.equal(coverHeight(e.x, e.z, drones[e.kind].r, g.walls), 0)
        assert.ok(wallDistance(g.p, toward(g.p, e), g.walls) > dist(g.p, e))
      }
    }
})

test('reinforcements track the player in every corner even with a constant random source', () => {
  for (const map of maps.keys())
    for (const x of [-78, 78])
      for (const z of [-78, 78]) {
        const g = new Match({ ...defaults(false), map }, () => 0.5)
        g.p = pos(x, 1.65, z)
        g.shield = 30
        g.advance(1.005)
        const spawn = g.enemies[3]
        const range = Math.hypot(spawn.x - x, spawn.z - z)
        assert.ok(range > 12.9 && range < 24.1)
        assert.ok(spawn.y >= coverHeight(spawn.x, spawn.z, 0.6, g.walls))
        assert.ok(Math.max(Math.abs(spawn.x), Math.abs(spawn.z)) < limit)
        g.advance(23)
        assert.ok(g.enemies.every(e => dist(e, g.p) < 16))
      }
})

test('a hunter can clear a tall building and descend to meet the player', () => {
  const g = round()
  const e = g.enemies[0]
  e.kind = 'hunter'
  g.enemies = [e]
  g.left = 0
  g.walls = [{ x: 0, z: 7, w: 18, d: 5, h: 5.4 }]
  let highest = 0
  for (let n = 0; n < 100; n++) {
    g.advance(0.06)
    highest = Math.max(highest, e.y)
    assert.ok(e.y >= coverHeight(e.x, e.z, 0.47, g.walls))
  }
  assert.ok(highest > 5.8)
  assert.ok(dist(g.p, e) < 2)
})

test('patrol requires time inside each marked area and preserves partial progress', () => {
  const g = round(0, patrolMode)
  g.p = pos(33, 1.65, 0)
  g.advance(5)
  assert.equal(g.progress, 0)
  g.p = pos(0, 1.65, -33)
  g.advance(2)
  g.p = pos(0, 1.65, -27)
  g.advance(3)
  assert.ok(Math.abs(g.progress - 0.5) < 1e-8)
  g.p = pos(0, 1.65, -33)
  g.advance(2.01)
  assert.equal(g.captured, 1)
  assert.equal(g.score, 250)
  assert.equal(g.objective, stations[1])
})

test('the entire patrol is playable with movement input on all three maps', () => {
  for (const map of maps.keys()) {
    const g = round(map, patrolMode)
    g.shield = 0
    g.profile.auto = true
    const defend = () => {
      g.skill(1)
      g.advance(4.5)
    }
    const walkTo = (x: number, z: number) => {
      for (let i = 0; i < 230 && !g.result; i++) {
        const dx = x - g.p.x,
          dz = z - g.p.z
        if (Math.hypot(dx, dz) < 0.22) break
        const direction = Math.atan2(dx, -dz)
        const foe = g.enemies
          .filter(e => wallDistance(g.p, toward(g.p, e), g.walls) > dist(g.p, e))
          .sort((a, b) => dist(a, g.p) - dist(b, g.p))[0]
        if (foe) {
          const aim = toward(g.p, foe)
          g.yaw = Math.atan2(aim.x, -aim.z)
          g.pitch = Math.asin(aim.y)
        }
        g.input.x = Math.sin(direction - g.yaw)
        g.input.z = Math.cos(direction - g.yaw)
        g.advance(0.04)
      }
      assert.ok(Math.hypot(x - g.p.x, z - g.p.z) < 0.24)
      g.input = neutral()
    }
    walkTo(0, -33)
    defend()
    assert.equal(g.captured, 1)
    for (const [x, z] of [
      [38, -38],
      [38, 38],
      [-38, 38]
    ]) {
      const p = g.objective!
      walkTo(p.z ? x : 0, p.z ? 0 : z)
      // Use the outer ring past the loading bays.
      walkTo(x, z)
      walkTo(p.z ? 0 : x, p.z ? z : 0)
      walkTo(p.x, p.z)
      defend()
    }
    assert.equal(g.result, 'clear')
    assert.equal(g.stats.captured, 4)
    assert.ok(g.kills > 0 && g.stats.score > 1000)
    const pay = reward(g.profile, g.stats)
    assert.ok(pay.record && pay.coins > 0)
    assert.equal(g.profile.best[patrolMode], g.stats.score)
  }
})
test('pre-expansion saves keep their scores and gain two mission slots', () => {
  const p = { ...defaults(false), best: [26, 9, 88, 31], mode: 3, coins: 720 }
  Object.defineProperty(globalThis, 'localStorage', {
    value: { getItem: () => JSON.stringify(p) },
    configurable: true
  })
  const saved = load(true)
  assert.deepEqual(saved.best, [...p.best, 0, 0])
  assert.equal(saved.mode, p.mode)
  assert.equal(saved.coins, 720)
})
