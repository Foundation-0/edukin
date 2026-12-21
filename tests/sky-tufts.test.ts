import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ridges, thermalCentre, thermals } from '../src/sky/air'
import { HEAD, MOST, SINK, airAt, releaseTufts, risen, stepTufts, type Tuft } from '../src/sky/tufts'

/** A steady stream of numbers from 0 up to 1, the same every run. */
const dice = (seed = 7) => {
  let s = seed
  return () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
}
const fly = (list: Tuft[], seconds: number, wind: number, restored = true) => {
  for (let t = 0; t < seconds; t += 1 / 60) stepTufts(list, 1 / 60, wind, restored)
}
const mean = (list: Tuft[], k: 'x' | 'y') => list.reduce((sum, s) => sum + s[k], 0) / list.length
const still = { x: 0, y: 0 }
// Open sky between the islands, clear of every cliff and warm column.
const OPEN = { x: 0, y: 150 }

test('in still air a seed only sinks, and slowly', () => {
  const seeds = releaseTufts(OPEN, still, HEAD, dice(1))
  fly(seeds, 3, 0)
  assert.equal(seeds.length, HEAD)
  assert.ok(Math.abs(mean(seeds, 'x') - OPEN.x) < 12, 'it goes nowhere sideways: ' + mean(seeds, 'x'))
  const fell = mean(seeds, 'y') - OPEN.y
  assert.ok(fell > 3 && fell < SINK * 10 * 3 + 6, 'it sinks a little: ' + fell.toFixed(1))
})

test('seeds go with the wind, whichever way it blows, and faster higher up', () => {
  const east = releaseTufts(OPEN, still, HEAD, dice(2)),
    west = releaseTufts(OPEN, still, HEAD, dice(2))
  fly(east, 2, 5)
  fly(west, 2, -5)
  assert.ok(mean(east, 'x') > OPEN.x + 50, 'east with a wind toward the east')
  assert.ok(mean(west, 'x') < OPEN.x - 50, 'west with a wind toward the west')
  const low = releaseTufts({ x: 0, y: 200 }, still, HEAD, dice(3)),
    high = releaseTufts({ x: 0, y: -210 }, still, HEAD, dice(3))
  fly(low, 2, 5)
  fly(high, 2, 5)
  assert.ok(mean(high, 'x') > mean(low, 'x') * 1.3, 'the high ones have gone farther')
})

test('a seed dropped by a moving ship is soon left behind: it belongs to the air', () => {
  // The ship flies west at 15 m/s into a wind blowing east at 4.
  const seeds = releaseTufts(OPEN, { x: -15, y: 0 }, HEAD, dice(4))
  fly(seeds, 2, 4)
  const fastest = Math.max(...seeds.map((s) => Math.abs(s.vx - airAt(s.x, s.y, 4, true).x)))
  assert.ok(fastest < 1.2, 'after two seconds it moves as the air does: ' + fastest.toFixed(2))
  assert.ok(
    seeds.every((s) => s.vx > 0),
    'eastward, with the wind, not the way the ship was going',
  )
})

test('over sunny rock the seeds go up, and stay in the leaning warm column as they climb', () => {
  for (const wind of [4, -6]) {
    const th = thermals(true)[0]
    const from = { x: thermalCentre(th, th.base - 12, wind) - 14, y: th.base - 12 }
    assert.ok(airAt(from.x, from.y, wind, true).lift > 1, 'the air is rising here')
    const seeds = releaseTufts(from, still, HEAD, dice(5))
    fly(seeds, 2, wind)
    assert.ok(risen(seeds, 45), `they have climbed (wind ${wind}): ${(from.y - mean(seeds, 'y')).toFixed(0)}`)
    const inside = seeds.filter((s) => airAt(s.x, s.y, wind, true).column).length
    assert.ok(inside >= HEAD * 0.7, `most are still in the column, not blown through it: ${inside}`)
  }
  // The same place with no sun on the rock (Stormcrown before its storm lifts) has no column.
  const storm = thermals(true).find((t) => t.island === 3)!
  assert.equal(airAt(storm.x, storm.base - 20, 4, false).lift, 0, 'no warm column under the storm')
})

test('at a cliff the wind is pushed up on the side it hits, and seeds rise there', () => {
  const wind = 8,
    r = ridges(wind)[0]
  const from = { x: r.face + r.side * 34, y: r.bottom - 20 }
  const lifted = releaseTufts(from, still, HEAD, dice(6)),
    open = releaseTufts(OPEN, still, HEAD, dice(6))
  fly(lifted, 0.5, wind)
  fly(open, 0.5, wind)
  assert.ok(airAt(r.face + r.side * 10, from.y, wind, true).lift > 1, 'rising air on the windward face')
  assert.ok(from.y - mean(lifted, 'y') > OPEN.y - mean(open, 'y') + 3, 'seeds there are carried up')
})

test('seeds are lost to sight after a while, and the sky never holds too many', () => {
  const seeds = releaseTufts(OPEN, still, HEAD, dice(8))
  fly(seeds, 12, 3)
  assert.equal(seeds.length, 0, 'all gone after twelve seconds')
  const many: Tuft[] = []
  for (let i = 0; i < 20; i++) many.push(...releaseTufts(OPEN, still, HEAD, dice(i + 1)))
  stepTufts(many, 1 / 60, 3, true)
  assert.ok(many.length <= MOST)
})
