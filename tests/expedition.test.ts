import test from 'node:test'
import assert from 'node:assert/strict'
import { defaults, expeditionMode, maps, load, reward } from '../web/src/data.ts'
import { Match } from '../web/src/match.ts'
import { coverHeight, frontiers, gates, layout, move, pos, sector, wallDistance } from '../web/src/space.ts'
import { gap } from '../web/src/route.ts'

function game(map = 0) {
  const g = new Match({ ...defaults(false), map, mode: expeditionMode }, () => 0.5)
  g.shield = 100
  return g
}
test('all gate endpoints are clear, paired, and require leaving before returning', () => {
  for (const map of maps.keys()) {
    const g = game(map)
    for (const [i, { inner, outer }] of gates.entries()) {
      for (const p of [inner, outer]) assert.equal(coverHeight(p.x, p.z, 1.65, g.walls), 0)
      Object.assign(g.p, inner)
      g.advance(0.02)
      assert.equal(gap(g.p, outer), 0)
      assert.equal(sector(g.p.x, g.p.z), frontiers[i].name)
      assert.ok(g.warp > 0)
      g.advance(1)
      assert.equal(gap(g.p, outer), 0)
      g.p.x += 2.5
      g.advance(0.02)
      Object.assign(g.p, outer)
      g.advance(0.02)
      assert.equal(gap(g.p, inner), 0)
    }
  }
})

test('each core is awarded once, in any order, with a separate return objective', () => {
  const g = game()
  g.health = 20
  g.skillCD = [5, 6, 7]
  for (const [k, i] of [3, 2, 0, 1].entries()) {
    Object.assign(g.p, { x: frontiers[i].x, z: frontiers[i].z })
    g.advance(0.1)
    assert.deepEqual(g.skillCD, [0, 0, 0])
    assert.equal(g.health, Math.min(100, 20 + (k + 1) * 40))
    assert.equal(g.collected.size, k + 1)
    assert.equal(g.score, 400 * (k + 1))
    assert.ok(!g.result)
  }
  assert.equal(g.goalName, '中央广场')
  g.p = pos(0, 1.65, 0)
  g.advance(0.1)
  assert.equal(g.result, 'clear')
  assert.equal(g.stats.captured, 4)
  assert.equal(g.score, 2200)
  reward(g.profile, g.stats)
  assert.equal(g.profile.best[expeditionMode], g.stats.score)
})
test('a pilot following the guidance can finish the expedition on every deck', () => {
  for (const map of maps.keys()) {
    const g = game(map)
    assert.ok(g.route.some(s => s.warp))
    assert.ok(g.routeLength < gap(g.p, g.destination!))
    let transits = 0
    for (let i = 0; i < 2500 && !g.result; i++) {
      const goal = g.route[0]
      g.yaw = Math.atan2(goal.x - g.p.x, g.p.z - goal.z)
      g.input.z = 1
      const before = { ...g.p }
      g.advance(0.034)
      if (gap(g.p, before) > 30) transits++
    }
    assert.ok(transits >= 4)
    assert.equal(g.result, 'clear', JSON.stringify({ map, p: g.p, next: g.route[0] }))
    assert.equal(g.collected.size, 4)
  }
})
test('indexed movement, elevation and short line tests agree with a full scan', () => {
  let seed = 3524
  const random = () => (seed = Math.imul(seed, 16807) >>> 0) / 2 ** 32
  for (const map of maps.keys()) {
    const walls = layout(map),
      all = walls.slice()
    for (let i = 0; i < 3000; i++) {
      const p = pos(random() * 156 - 78, random() * 7, random() * 156 - 78)
      const r = 0.4 + random(),
        d = pos(random() * 2 - 1, random() - 0.5, random() * 2 - 1)
      assert.equal(coverHeight(p.x, p.z, r, walls), coverHeight(p.x, p.z, r, all))
      assert.equal(wallDistance(p, d, walls, r, 3), wallDistance(p, d, all, r, 3))
      if (coverHeight(p.x, p.z, r, walls)) continue
      const copy = { ...p }
      move(copy, d.x, d.z, all, r, 0)
      move(p, d.x, d.z, walls, r, 0)
      assert.deepEqual(p, copy)
    }
  }
})
test('v1.1 saves retain patrol scores and open an empty expedition record', () => {
  const p = { ...defaults(false), best: [2, 7, 0, 6, 1800], mode: 4, coins: 521 }
  Object.defineProperty(globalThis, 'localStorage', {
    value: { getItem: () => JSON.stringify(p) },
    configurable: true
  })
  const saved = load(true)
  assert.deepEqual(saved.best, [...p.best, 0])
  assert.equal(saved.mode, 4)
  assert.equal(saved.coins, 521)
})
