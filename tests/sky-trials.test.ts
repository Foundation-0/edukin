import assert from 'node:assert/strict'
import { test } from 'node:test'
import { landsAt, wave } from '../src/sky/trial-art'
import {
  available,
  balanced,
  insights,
  learningGraph,
  mirrored,
  pour,
  pumped,
  type Tanks,
} from '../src/sky/learning'

test('Skybound opens the beacon only after all three distinct island wins', () => {
  const report = learningGraph.validate()
  assert.deepEqual(report.errors, [])
  assert.equal(report.stats.invariantCount, insights.length)
  assert.equal(report.stats.hyperEdgeCount, 1)
  for (let mask = 0; mask < 8; mask++) {
    const wins = [2, 0, 1].filter((i) => mask & (1 << i))
    for (const i of [0, 1, 2]) assert.ok(available(i, wins))
    assert.equal(available(3, [...wins, ...wins, 3, 99]), mask === 7)
  }
  assert.equal(available(4, [0, 1, 2]), false)
})

test('every pump setting produces one drop per scoop per turn', () => {
  for (let scoops = 1; scoops <= 6; scoops++) {
    let expected = 0
    for (let turns = 1; turns <= 6; turns++) {
      expected += scoops
      assert.ok(pumped(scoops, turns).eq(expected))
    }
  }
})

test('every reachable aqueduct state conserves water and can return to balance', () => {
  for (const volume of [9, 12]) {
    const n = volume / 3
    const queue: Tanks[] = [[n, n, n]]
    const seen = new Set<string>()
    for (const state of queue) {
      if (seen.has(state.join())) continue
      seen.add(state.join())
      const [a, b, c] = state
      assert.equal(a + b + c, volume)
      assert.ok(state.every((x) => x >= 0 && x <= 8))
      assert.equal(balanced(state, volume), a === b && b === c)
      for (const [from, to] of [
        [0, 1],
        [1, 0],
        [1, 2],
        [2, 1],
      ]) {
        const next = pour(state, from, to)
        if (state[from] && state[to] < 8) {
          assert.equal(next[to], state[to] + 1)
          assert.deepEqual(pour(next, to, from), state)
          queue.push(next)
        } else assert.deepEqual(next, state)
      }
    }
    assert.ok(seen.has(volume === 9 ? '1,6,2' : '7,4,1'))
    assert.equal(balanced([n, n, n], volume + 1), false)
  }
})

test('the two valid beacon patterns both work, and Lantern Peak needs both pairs', () => {
  const patterns = []
  for (let mask = 0; mask < 32; mask++) {
    const row = mask.toString(2).padStart(5, '0')
    const lit = [...row].map((c) => c === '1')
    assert.equal(mirrored(lit), row === [...row].reverse().join(''))
    if (mirrored(lit) && [3, 4].includes(lit.filter(Boolean).length)) patterns.push(row)
  }
  assert.deepEqual(patterns, ['01110', '10101', '11011'])
})

test('the pump lands its drops one at a time and never keeps a child waiting long', () => {
  for (let scoops = 1; scoops <= 6; scoops++)
    for (let turns = 1; turns <= 6; turns++) {
      const at = Array.from({ length: scoops * turns }, (_, j) => landsAt(scoops, turns, j))
      for (let j = 1; j < at.length; j++) assert.ok(at[j] > at[j - 1])
      assert.ok(at.at(-1)! < 2500, `${scoops} × ${turns} ends at ${at.at(-1)}`)
    }
})

test('equal pools draw the same sound, and a fuller pool a longer wave', () => {
  assert.equal(wave(4), wave(4))
  // Each crossing of the middle line is half a wave, so fewer crossings is a longer one.
  const crossings = (level: number) => {
    const ys = wave(level).match(/ ([\d.]+)/g)!.map((y) => Number(y) - 12).filter(Boolean)
    return ys.filter((y, i) => i && Math.sign(y) !== Math.sign(ys[i - 1])).length
  }
  for (let level = 1; level <= 8; level++) assert.ok(crossings(level) <= crossings(level - 1))
  assert.ok(crossings(0) > crossings(8) * 2)
})
