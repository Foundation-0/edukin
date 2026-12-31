// The close look, the rules of warmth and water, the guess about two rocks, the rainbow and what carries a kite
// (src/close/): they stand on their own, so that any game can use them, on whatever map it has. How they behave in Afield is in tests/afield-*.test.ts.
import assert from 'node:assert/strict'
import { readdirSync, readFileSync } from 'node:fs'
import { test } from 'node:test'
import { BOW, bowOf, fromShadow, towards, type Vec3 } from '../src/close/bow'
import { newGuess, pairOf, sideOf, type Stone } from '../src/close/guess'
import { createLens, jiggle, type Matter } from '../src/close/lens'
import { thermal, upslope } from '../src/close/lift'
import { pots, touch, type Body, type Weather } from '../src/close/rules'

const morning: Weather = { air: 13, sun: 0.6, clear: 0.9, wind: 1 }
interface Lying extends Stone {
  x: number
  y: number
}
/** A rock as the valley has it: `x` and `y` on the map. */
const rock = (x: number, y: number, temp: number, dark: number): Lying => ({ x, y, body: { temp, mass: 40, dark, wet: 0 } })
const where = (r: Lying) => [r.x, r.y] as const

test('src/close needs nothing from outside itself', () => {
  for (const f of readdirSync('src/close')) {
    const text = readFileSync(`src/close/${f}`, 'utf8')
    for (const [, from] of text.matchAll(/(?:from|import)\s*\(?\s*['"]([^'"]+)['"]/g))
      assert.match(from, /^\.\/[a-z]+$/, `${f} takes something from ${from}`)
  }
})

test('the guess finds its two rocks on a map of x and y', () => {
  const dark = rock(100, 40, 30, 0.9),
    pale = rock(100, 100, 18, 0.3),
    farDark = rock(900, 40, 34, 0.9),
    farPale = rock(900, 100, 18, 0.3),
    p = pairOf([farPale, farDark, pale, dark], morning, where, [90, 60])
  assert.ok(p)
  assert.equal(p.dark, dark)
  assert.equal(p.pale, pale)
  assert.deepEqual(p.mid, [100, 70])
  // The rocks come back as the ones that went in, so a game finds its own things on them.
  const q = newGuess(p)
  assert.equal(q.dark.y, 40)
  assert.equal(sideOf(q, pale), 'pale')
  assert.equal(sideOf(q, farPale), undefined)
  // Too far off, too far apart, in the shade, wet, warmed by a spring, or no Sun: nothing to ask about.
  assert.equal(pairOf([pale, dark], morning, where, [600, 60], 120), undefined)
  assert.equal(pairOf([rock(100, 240, 18, 0.3), dark], morning, where, [90, 60]), undefined)
  assert.equal(pairOf([pale, { ...dark, body: { ...dark.body, shaded: true } }], morning, where, [90, 60]), undefined)
  assert.equal(pairOf([pale, { ...dark, body: { ...dark.body, wet: 1 } }], morning, where, [90, 60]), undefined)
  assert.equal(pairOf([pale, { ...dark, fed: 42 }], morning, where, [90, 60]), undefined)
  assert.equal(pairOf([pale, dark], { ...morning, clear: 0.1 }, where, [90, 60]), undefined)
})

test('what is hugged gets cooler by just as much as the kin gains', () => {
  const stone = rock(0, 0, 38, 0.9).body,
    kin: Body = { temp: 12, mass: 6, dark: 0.7, wet: 0 },
    all = pots(stone) + pots(kin),
    had = pots(kin)
  let moved = 0
  for (let i = 0; i < 120; i++) moved += touch(stone, kin, 1 / 60)
  assert.ok(stone.temp < 38 && kin.temp > 12 && kin.temp < stone.temp)
  assert.ok(Math.abs(pots(kin) - had - moved) < 1e-9)
  assert.ok(Math.abs(pots(stone) + pots(kin) - all) < 1e-9)
})

test('a bow stands opposite the Sun: with the Sun in the west it is in the east', () => {
  const sun = towards({ elevation: 15, azimuth: 270 }),
    // Drops 300 off in each direction, as high as the top of the bow: 42 degrees less the height of the Sun.
    at = (azimuth: number) => {
      const [x, y, z] = towards({ elevation: BOW - 15, azimuth })
      return { x: x * 300, y: y * 300, z: z * 300, r: 20, life: 5 }
    }
  assert.ok(bowOf([at(90)], [0, 0, 0], sun, 1).strength > 0.6)
  for (const azimuth of [0, 180, 270]) assert.equal(bowOf([at(azimuth)], [0, 0, 0], sun, 1).strength, 0)
  assert.equal(bowOf([at(90)], [0, 0, 0], sun, 0).strength, 0, 'none behind cloud')
  // One's own shadow points to the middle of the ring.
  assert.ok(fromShadow(towards({ elevation: -15, azimuth: 90 }), sun) < 1e-5)
})

test('the bow sinks as the Sun climbs, and over 42 degrees there is none above the ground', () => {
  // The highest place on the ring, looked for in a shower all round.
  const top = (elevation: number) => {
    const sun = towards({ elevation, azimuth: 180 })
    let best = -Infinity
    for (let up = -60; up <= 60; up += 0.5)
      for (let azimuth = 0; azimuth < 360; azimuth += 3) {
        const d: Vec3 = towards({ elevation: up, azimuth })
        if (Math.abs(fromShadow(d, sun) - BOW) < 0.4) best = Math.max(best, up)
      }
    return best
  }
  assert.ok(Math.abs(top(5) - (BOW - 5)) < 1)
  assert.ok(top(5) > top(20) && top(20) > top(35) && top(35) > 0)
  // The valley's own rainbow goes by the same rule (SUN_MAX_ELEVATION in src/curiosity/wonders.ts).
  assert.ok(top(43) < 0)
})

test('a kite is carried over a warm rock and up a slope that the wind meets, and nowhere else', () => {
  const hot = { x: 0, y: 0, z: 0, body: rock(0, 0, 45, 0.9).body },
    cool = { x: 0, y: 0, z: 0, body: rock(0, 0, 15, 0.9).body }
  assert.ok(thermal([hot], 15, [0, 30, 0]) > thermal([hot], 15, [30, 30, 0]))
  assert.equal(thermal([hot], 15, [200, 30, 0]), 0)
  assert.equal(thermal([cool], 15, [0, 30, 0]), 0)
  // Two warm rocks side by side carry better than one.
  assert.ok(thermal([hot, { ...hot, x: 20 }], 15, [10, 30, 0]) > thermal([hot], 15, [10, 30, 0]))
  const windy: Weather = { ...morning, wind: 6 }
  assert.ok(upslope(windy, [1, 0], [0.4, 0], 30) > 0)
  assert.equal(upslope(windy, [-1, 0], [0.4, 0], 30), 0, 'down the far side it does not')
  assert.equal(upslope({ ...windy, wind: 0 }, [1, 0], [0.4, 0], 30), 0)
  assert.ok(upslope(windy, [1, 0], [0.4, 0], 200) < upslope(windy, [1, 0], [0.4, 0], 30), 'less, the higher one is')
})

test('the bits are never still, and faster where it is warm', () => {
  assert.ok(jiggle(-40) > 0)
  for (let t = 0; t < 60; t += 5) assert.ok(jiggle(t + 5) > jiggle(t))
})

test('the lens draws every kind of thing, and nothing outside numbers', () => {
  let drawn = 0
  const seen = (...n: number[]) => {
    drawn++
    assert.ok(n.every(Number.isFinite), n.join(', '))
  }
  const ctx = { fillRect: seen, arc: seen, moveTo: seen, lineTo: seen, beginPath() {}, fill() {}, stroke() {} }
  const canvas = { width: 0, height: 0, getContext: () => ctx } as unknown as HTMLCanvasElement
  const lens = createLens(canvas),
    side = (temp: number) => ({ temp, tint: '#888888' }),
    all: Matter[] = [
      { kind: 'solid', ...side(20) },
      { kind: 'solid', ...side(30), wet: true, drying: 1 },
      { kind: 'touch', left: side(40), right: side(10) },
      { kind: 'apart', left: side(40), right: side(10) },
      { kind: 'beside', gas: 12, solid: side(30) },
      { kind: 'liquid', temp: 9 },
      { kind: 'gas', temp: 25, thin: 1 },
      { kind: 'drop' },
    ]
  for (const m of all) {
    drawn = 0
    for (let i = 0; i < 120; i++) lens.draw(m, 1 / 60)
    assert.ok(drawn > 240, `${m.kind}: ${drawn}`)
  }
})
