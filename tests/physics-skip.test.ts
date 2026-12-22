import assert from 'node:assert/strict'
import { test } from 'node:test'
import { heightAt, RIVER_HEAD } from '../src/curiosity/geography'
import { onBridge, river, riverWidth, water } from '../src/land'
import { trailDistance } from '../src/living/specimens'
import { shelterIndex } from '../src/physics/air'
import { SKIP_ANGLE, SKIP_SPEED, stepHeavy, type Heavy } from '../src/physics/bodies'
import { fieldsOf } from '../src/physics/fields'
import { BARE } from '../src/physics/frost'
import { lobTo, throwOf, type Throw } from '../src/physics/hands'
import { eventLog, type Fact } from '../src/physics/log'
import type { Vec } from '../src/physics/num'
import { SKIP_H, SKIP_NEAR, SKIP_TAP, SKIP_UP, openWater, skimAt, skipLoft, skipThrow, skips, tapThrow, tokOf } from '../src/physics/skip'
import type { Fields, GroundKind } from '../src/physics/types'
import { BODY, H } from '../src/physics/units'

const EAST = { x: 1, y: 0 }
const STILL = { x: 0, y: 0 }

function world(o: { kind?: (x: number, y: number) => GroundKind; current?: Vec; wind?: Vec } = {}): Fields {
  const kind = o.kind ?? (() => 'water' as GroundKind)
  return {
    t: 0,
    wind: () => o.wind ?? STILL,
    rise: () => 0,
    current: () => o.current ?? STILL,
    depth: () => 1,
    ground: (x, y) => ({ kind: kind(x, y), slope: STILL, grip: 1, wet: 0 }),
  }
}
/** The river of the game itself, with its real banks, in still air. */
const VALLEY = fieldsOf({
  seed: 7,
  sim: () => 0,
  minute: () => 720,
  breeze: () => ({ windFrom: 270, windSpeed: 0 }),
  airC: () => 15,
  wet: () => 0,
  white: () => BARE,
  riverFactor: () => 1,
  water,
  walkable: (x, y) => !water(x, y) || onBridge(x, y),
  heightAt,
  onPath: (x, y) => trailDistance(x, y, 26) < 26,
  river: { centre: river, half: riverWidth, curvature: () => 0, runs: (y) => y >= RIVER_HEAD.y },
  patches: [],
  shelters: shelterIndex([]),
})

/** Throws a pebble and lets `stepHeavy` do everything else. */
function let_go(v: Throw, f: Fields = world(), from: Vec = { x: 0, y: 0 }) {
  const log = eventLog(),
    b: Heavy = {
      id: 3, kind: 'pebble', state: 'air', x: from.x, y: from.y, z: SKIP_UP, vx: v.vx, vy: v.vy, vz: v.vz,
      skips: 0, age: 0, by: 'hero', ox: from.x, oy: from.y, t0: 0,
    }
  for (let i = 0; i < 2400 && b.state !== 'rest' && b.state !== 'sunk'; i++) stepHeavy(b, H, f, log)
  const facts = log.all(),
    of = (k: Fact['kind']) => facts.filter((q) => q.kind === k)
  return { b, facts, touches: of('skipped'), bounced: of('bounced'), end: Math.hypot(b.x - from.x, b.y - from.y) }
}
/** A throw at this many m/s by the pull alone, as a key makes it. */
const at = (speed: number, dir: Vec = EAST) => skipThrow(dir, speed / 8, STILL)
const near = (v: number, want: number, by: number, what: string) => assert.ok(Math.abs(v - want) <= by, `${what}: ${v}, wanted ${want}`)

test('the harder the throw, the flatter it leaves the hand', () => {
  assert.equal(SKIP_H, 0.08)
  near(SKIP_UP, 0.08 * BODY, 1e-9, 'height')
  for (const [speed, loft] of [[0, 35], [3, 35], [4.75, 17.5], [5.5, 10], [6.5, 0], [8, 0]]) near(skipLoft(speed), loft, 1e-9, `loft at ${speed}`)
  const t = skipThrow({ x: 0, y: -4 }, 1, STILL)
  assert.deepEqual([t.speed, t.loft, t.vx, t.vz], [8, 0, 0, 0])
  near(t.vy, -8 * BODY, 1e-9, 'along the throw')
  // Pull and flick add up, and an arm has its limit.
  near(skipThrow(EAST, 0.5, { x: 0, y: 100 }).speed, 4 + 1.5, 1e-9, 'pull and flick')
  assert.equal(skipThrow(EAST, 1, { x: 900, y: 0 }).speed, 8)
  assert.equal(skipThrow(EAST, 0, { x: 0, y: 0 }).speed, 0)
})

test('a broken reading never makes a broken throw', () => {
  for (const t of [skipThrow(EAST, NaN, { x: NaN, y: 0 }), skipThrow({ x: NaN, y: 1 }, 1, STILL), skipThrow(STILL, 1, STILL)])
    assert.ok([t.vx, t.vy, t.vz, t.speed, t.loft].every(Number.isFinite), JSON.stringify(t))
})

test('on open water: how often each throw skips, and where it touches', () => {
  // [m/s, touches, where it goes under]
  for (const [speed, n, end] of [[4, 0, 84], [5, 0, 91], [5.5, 4, 150], [6, 4, 132], [6.5, 5, 114], [8, 6, 141]]) {
    const r = let_go(at(speed))
    assert.equal(r.touches.length, n, `${speed} m/s`)
    assert.equal(r.b.state, 'sunk')
    near(r.end, end, 1, `${speed} m/s goes under`)
  }
  assert.deepEqual(let_go(at(8)).touches.map((f) => Math.round(f.far!)), [61, 109, 129, 136, 139, 141])
  // It starts to skip a little over 5 m/s, when its path gets flat enough.
  assert.equal(let_go(at(5.05)).touches.length, 0)
  assert.ok(let_go(at(5.1)).touches.length >= 2)
})

test('each touch is slower and closer than the last, and each was flat and fast enough by the law of the bodies', () => {
  const r = let_go(at(8)),
    far = [0, ...r.touches.map((f) => f.far!)],
    gaps = far.slice(1).map((v, i) => v - far[i])
  for (let i = 1; i < gaps.length; i++) assert.ok(gaps[i] < gaps[i - 1], `gap ${i}`)
  for (const [i, f] of r.touches.entries()) {
    assert.ok(f.angle! < SKIP_ANGLE && f.speed! > SKIP_SPEED)
    if (!i) continue
    const was = tokOf(r.touches[i - 1].speed!),
      now = tokOf(f.speed!)
    assert.ok(now.gain < was.gain && now.rate > was.rate, `the sound of touch ${i}`)
    assert.ok(now.gain > 0.3 && now.rate < 1.6)
  }
  assert.ok(Object.values(tokOf(NaN)).every(Number.isFinite))
})

test('a key held for 0.7 s skips a stone, and before this it never could by the pull alone', () => {
  assert.ok(let_go(skipThrow(EAST, 0.7, STILL)).touches.length >= 2)
  assert.equal(let_go(skipThrow(EAST, 0.4, STILL)).touches.length, 0)
  assert.equal(throwOf(EAST, 1, STILL).speed, 5)
})

test('the current makes no difference to a stone, up the river or down, and the wind a little', () => {
  // The law of a skip reads the speed over the ground. A river at 0.6 m/s is a small part of a throw at 8.
  const still = let_go(at(8)).touches.map((f) => f.far)
  for (const x of [0.6, -0.6]) assert.deepEqual(let_go(at(8), world({ current: { x, y: 0 } })).touches.map((f) => f.far), still)
  const down = let_go(at(8), world({ wind: { x: 6, y: 0 } })),
    up = let_go(at(8), world({ wind: { x: -6, y: 0 } }))
  assert.deepEqual([down.touches.length, up.touches.length], [6, 5])
  assert.ok(down.end > up.end && down.end - up.end < 8)
})

test('straight across the real river it touches once at most places, and clacks on the far bank', () => {
  // Where the river is narrow the first touch, 61 units out, is already on the other side.
  let once = 0,
    far = 0,
    places = 0
  for (let y = -640; y < 900; y += 20)
    for (const side of [-1, 1]) {
      const from = { x: river(y) + side * (riverWidth(y) + 8), y }
      // Not where the falls, the mill race or a bridge make it something else than a plain river.
      if (water(from.x, from.y) || onBridge(from.x, from.y) || water(from.x - side * (2 * riverWidth(y) + 24), y)) continue
      const r = let_go(at(8, { x: -side, y: 0 }), VALLEY, from)
      places++
      if (r.touches.length === 1) once++
      if (r.bounced.length && (r.bounced[0].x - river(y)) * -side > riverWidth(y)) far++
    }
  assert.ok(places > 100 && once > 0.8 * places && once < places, `once at ${once} of ${places}`)
  assert.ok(far > 0.95 * places, `the far bank at ${far} of ${places}`)
})

test('along a reach of the real river it patters: all the touches there are, down the river and up it', () => {
  const along = (y: number, d: 1 | -1) => {
    const from = { x: river(y) - riverWidth(y) * 0.9, y }
    return let_go(at(8, { x: river(y + d * 40) - river(y), y: d * 40 }), VALLEY, from).touches.length
  }
  assert.deepEqual([along(60, 1), along(330, 1), along(700, 1), along(-400, -1)], [6, 6, 6, 6])
})

test('only a pebble, only with water close along the throw, and never through a wall', () => {
  const shore = (from: number) => world({ kind: (x) => (x >= from ? 'water' : 'grass') })
  assert.equal(skips('pebble', STILL, EAST, shore(30)), true)
  assert.equal(skips('pebble', STILL, EAST, shore(SKIP_NEAR)), true)
  assert.equal(skips('pebble', STILL, EAST, shore(SKIP_NEAR + 4)), false)
  assert.equal(skips('pebble', STILL, { x: -1, y: 0 }, shore(30)), false)
  for (const k of ['stick', 'cone', 'leaf', undefined] as const) assert.equal(skips(k, STILL, EAST, shore(30)), false)
  assert.equal(skips('pebble', STILL, STILL, shore(30)), false)
  assert.equal(skips('pebble', STILL, EAST, world({ kind: (x) => (x > 10 && x < 16 ? 'wall' : x >= 20 ? 'water' : 'grass') })), false)
  // The long side of a direction does not matter, only where it points.
  assert.equal(skips('pebble', STILL, { x: 0.01, y: 0 }, shore(30)), true)
})

test('the planks of a bridge are not water, once the ground can say so', () => {
  const f = { ground: (x: number) => ({ kind: 'water' as const, slope: STILL, grip: 1, wet: 0, ...(x < 100 ? { deck: true } : {}) }) }
  assert.equal(openWater(f, 0, 0), false)
  assert.equal(openWater(f, 120, 0), true)
  assert.equal(skips('pebble', STILL, EAST, f), false)
})

test('a tap far out on the water is a hard flat throw, and a nearer one still lands on the tap', () => {
  const f = world({ kind: (x) => (x >= 20 ? 'water' : 'grass') })
  const hard = tapThrow('pebble', STILL, { x: SKIP_TAP + 10, y: 0 }, f)
  assert.deepEqual([hard.skip, hard.speed, hard.loft], [true, 8, 0])
  for (const [k, x] of [['pebble', SKIP_TAP - 10], ['cone', SKIP_TAP + 10], ['pebble', -SKIP_TAP - 10]] as const) {
    const { skip, ...t } = tapThrow(k, STILL, { x, y: 0 }, f)
    assert.equal(skip, false)
    assert.deepEqual(t, lobTo(STILL, { x, y: 0 }))
  }
})

test('the throws of a friend by hand: 35 and 18 degrees plop, 8 degrees skips five times', () => {
  assert.deepEqual([35, 18, 8].map((loft) => let_go(skimAt(EAST, 6.5, loft)).touches.length), [0, 0, 5])
})
