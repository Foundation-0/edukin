import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  airAt,
  FRONT_MAX,
  frontGain,
  JET_D0,
  JET_K,
  JET_MAX,
  JET_SPREAD,
  jetAt,
  meanProfile,
  profile,
  shelterFactor,
  shelterIndex,
  Z0,
  Z_MIN,
  Z_REF,
  type Front,
  type Jet,
  type Shelter,
} from '../src/physics/air'
import { BODY, MAP } from '../src/physics/units'
import { downwind, DRIFT, windAt, type Breeze } from '../src/play/wind'

const near = (a: number, b: number, eps: number, msg = '') =>
  assert.ok(Math.abs(a - b) <= eps, `${msg} expected ${b} within ${eps}, got ${a}`)

const TREE: Shelter = { x: 0, y: 0, r: 20, h: 8, porosity: 0.35 }
const EAST = { x: 1, y: 0 }

test('constants hold the values of the spec', () => {
  assert.equal(Z0, 0.03)
  assert.equal(Z_MIN, 0.1)
  assert.equal(Z_REF, 2)
  assert.equal(FRONT_MAX, 3)
  assert.equal(JET_D0, 0.016)
  assert.equal(JET_K, 6)
  assert.equal(JET_SPREAD, 0.1)
  assert.equal(JET_MAX, 4)
})

test('profile follows the log wind law at the four pinned heights', () => {
  near(profile(0.1), 0.29, 0.01)
  near(profile(0.3), 0.55, 0.01)
  near(profile(1.29), 0.9, 0.01)
  near(profile(2.29), 1.03, 0.01)
  assert.equal(profile(Z_REF), 1)
})

test('profile never falls as height grows, is flat below Z_MIN and stops at 1.25', () => {
  let last = profile(0)
  for (let z = 0; z <= 40; z += 0.01) {
    const p = profile(z)
    assert.ok(p >= last, `profile fell at z = ${z}`)
    last = p
  }
  assert.equal(profile(0), profile(Z_MIN))
  assert.equal(profile(-3), profile(Z_MIN))
  assert.equal(profile(1000), 1.25)
  for (let z = 0.11; z < 5; z += 0.1) assert.ok(profile(z + 0.05) > profile(z), `not strictly rising at ${z}`)
})

test('meanProfile is the mean of profile from the ground up, and sits below profile', () => {
  assert.equal(meanProfile(0), profile(0))
  assert.equal(meanProfile(Z_MIN), profile(Z_MIN))
  for (const z of [0.2, 0.5, 1.29, 2, 2.29, 5, 8, 30]) {
    assert.ok(meanProfile(z) < profile(z), `mean not below profile at ${z}`)
    assert.ok(meanProfile(z) >= profile(0), `mean below the floor at ${z}`)
    // Check the closed form against a fine midpoint sum.
    const n = 20000
    let sum = 0
    for (let i = 0; i < n; i++) sum += profile(((i + 0.5) / n) * z)
    near(meanProfile(z), sum / n, 1e-4, `mean at ${z}`)
  }
  let last = meanProfile(0)
  for (let z = 0; z < 20; z += 0.05) {
    assert.ok(meanProfile(z) >= last - 1e-12, `mean fell at ${z}`)
    last = meanProfile(z)
  }
})

test('shelter: a tree in leaf cuts the wind behind it and leaves the rest alone', () => {
  const L = 8 * TREE.h * MAP
  assert.ok(shelterFactor(10, 0, EAST, TREE) < 0.6, 'not sheltered 10 units behind the tree')
  // The floor for porosity 0.35 is 0.475, and nothing goes below it.
  assert.ok(shelterFactor(0, 0, EAST, TREE) >= 0.475 - 1e-12)
  // Upwind is exactly 1.
  for (const x of [-0.001, -5, -20, -500]) assert.equal(shelterFactor(x, 0, EAST, TREE), 1)
  assert.equal(shelterFactor(-30, 12, EAST, TREE), 1)
  // At and beyond the wake length it is exactly 1.
  for (const x of [L, L + 0.001, L + 50, 5000]) assert.equal(shelterFactor(x, 0, EAST, TREE), 1)
  // Outside the wake's width it is exactly 1. At 50 units downwind the half width is 20 + 7.5.
  assert.equal(shelterFactor(50, 27.5, EAST, TREE), 1)
  assert.equal(shelterFactor(50, -40, EAST, TREE), 1)
  assert.ok(shelterFactor(50, 27, EAST, TREE) < 1)
})

test('shelter: the wind grows back steadily downwind and falls off smoothly to the side', () => {
  const L = 8 * TREE.h * MAP
  let last = shelterFactor(0, 0, EAST, TREE)
  for (let x = 1; x <= L; x++) {
    const f = shelterFactor(x, 0, EAST, TREE)
    assert.ok(f > last, `did not grow at ${x}`)
    assert.ok(f <= 1)
    last = f
  }
  // Across the wake: weakest on the axis, the same on both sides, never a jump.
  let side = shelterFactor(40, 0, EAST, TREE)
  for (let y = 0.5; y <= 30; y += 0.5) {
    const f = shelterFactor(40, y, EAST, TREE)
    assert.ok(f >= side, `fell going sideways at ${y}`)
    assert.ok(f - side < 0.03, `jumped going sideways at ${y}`)
    assert.equal(f, shelterFactor(40, -y, EAST, TREE))
    side = f
  }
  assert.equal(side, 1)
})

test('shelter: more open things shelter less, and the wake turns with the wind', () => {
  const rock: Shelter = { ...TREE, porosity: 0 },
    bare: Shelter = { ...TREE, porosity: 0.7 }
  assert.ok(shelterFactor(10, 0, EAST, rock) < shelterFactor(10, 0, EAST, TREE))
  assert.ok(shelterFactor(10, 0, EAST, TREE) < shelterFactor(10, 0, EAST, bare))
  near(shelterFactor(0, 0, EAST, rock), 0.3, 1e-12)
  for (let deg = 0; deg < 360; deg += 45) {
    const d = downwind(deg)
    near(
      shelterFactor(d.x * 10, d.y * 10, d, TREE),
      shelterFactor(10, 0, EAST, TREE),
      1e-12,
      `wind from ${deg}`,
    )
    assert.equal(shelterFactor(-d.x * 10, -d.y * 10, d, TREE), 1)
  }
})

test('shelterIndex finds the tree anywhere in its wake for eight winds, and nothing far away', () => {
  const tree: Shelter = { ...TREE, x: 333, y: -471 }
  const other: Shelter = { x: 5000, y: 5000, r: 10, h: 2, porosity: 0 }
  const L = 8 * tree.h * MAP
  for (const cell of [undefined, 32, 500]) {
    const index = cell === undefined ? shelterIndex([tree, other]) : shelterIndex([tree, other], cell)
    for (let deg = 0; deg < 360; deg += 45) {
      const d = downwind(deg)
      for (let s = 0; s < L; s += 4) {
        const half = tree.r + 0.15 * s
        for (const side of [-0.99, -0.5, 0, 0.5, 0.99]) {
          const px = tree.x + d.x * s - d.y * side * half,
            py = tree.y + d.y * s + d.x * side * half
          assert.ok(shelterFactor(px, py, d, tree) <= 1)
          assert.ok(index.near(px, py).includes(tree), `tree missed: wind ${deg}, ${s} along, ${side} across`)
        }
      }
    }
    assert.equal(index.near(tree.x + 2000, tree.y).length, 0)
    assert.equal(index.near(tree.x, tree.y - 2000).length, 0)
    assert.equal(index.near(-9000, 9000).length, 0)
    assert.ok(index.near(5000, 5000).includes(other))
    assert.ok(!index.near(5000, 5000).includes(tree))
  }
  assert.equal(shelterIndex([]).near(0, 0).length, 0)
})

test('shelterIndex lists each obstacle once, including a thin tall one at the far corner of its wake', () => {
  const pole: Shelter = { x: 0, y: 0, r: 1, h: 8, porosity: 0 }
  const index = shelterIndex([pole, TREE], 8)
  const L = 8 * pole.h * MAP
  // Just inside the far corner of the wake, which lies farther out than L + r.
  const px = L - 0.01,
    py = (pole.r + 0.15 * px) * 0.999
  assert.ok(Math.hypot(px, py) > L + pole.r)
  assert.ok(index.near(px, py).includes(pole))
  const got = index.near(5, 5)
  assert.equal(got.length, 2)
  assert.equal(new Set(got).size, 2)
})

test('front: the peak of the gain travels downwind at windSpeed * DRIFT * 0.8 units a second', () => {
  for (const breeze of [
    { windFrom: 270, windSpeed: 3 },
    { windFrom: 40, windSpeed: 5.5 },
  ] as Breeze[]) {
    const front: Front = { x: 100, y: -50, r: 70, gain: 0.8, born: 2, life: 9 }
    const d = downwind(breeze.windFrom)
    // Find the peak by a search along the wind line through the start point.
    const peakAt = (t: number): number => {
      let best = -Infinity,
        at = 0
      for (let s = -200; s <= 1500; s += 0.25) {
        const g = frontGain([front], breeze, front.x + d.x * s, front.y + d.y * s, t)
        if (g > best) {
          best = g
          at = s
        }
      }
      near(best, 1 + front.gain, 1e-4, 'peak gain in mid life')
      return at
    }
    const a = peakAt(front.born + 2),
      b = peakAt(front.born + 5)
    near((b - a) / 3, breeze.windSpeed * DRIFT * 0.8, 0.2, 'front pace')
    near(a, breeze.windSpeed * DRIFT * 0.8 * 2, 0.3, 'front place')
    // The peak does not wander sideways.
    const c = breeze.windSpeed * DRIFT * 0.8 * 2
    const on = frontGain([front], breeze, front.x + d.x * c, front.y + d.y * c, front.born + 2)
    const off = frontGain(
      [front],
      breeze,
      front.x + d.x * c - d.y * 20,
      front.y + d.y * c + d.x * 20,
      front.born + 2,
    )
    assert.ok(off < on && off > 1)
  }
})

test('front: gain is 1 outside the radius, before it is born and after its life, and fades in and out', () => {
  const breeze: Breeze = { windFrom: 270, windSpeed: 0 }
  const front: Front = { x: 0, y: 0, r: 70, gain: 0.8, born: 10, life: 9 }
  assert.equal(frontGain([], breeze, 0, 0, 12), 1)
  assert.equal(frontGain([front], breeze, 70, 0, 14), 1)
  assert.equal(frontGain([front], breeze, 0, -71, 14), 1)
  assert.equal(frontGain([front], breeze, 500, 500, 14), 1)
  assert.equal(frontGain([front], breeze, 0, 0, 9.99), 1)
  assert.equal(frontGain([front], breeze, 0, 0, 19.01), 1)
  assert.equal(frontGain([front], breeze, 0, 0, 500), 1)
  near(frontGain([front], breeze, 0, 0, 10), 1, 1e-12, 'at birth')
  near(frontGain([front], breeze, 0, 0, 19), 1, 1e-12, 'at the end')
  near(frontGain([front], breeze, 0, 0, 10.15), 1.4, 1e-9, 'half way in')
  near(frontGain([front], breeze, 0, 0, 10.3), 1.8, 1e-9, 'fully in')
  near(frontGain([front], breeze, 0, 0, 14), 1.8, 1e-12, 'mid life')
  near(frontGain([front], breeze, 0, 0, 18.7), 1.4, 1e-9, 'half way out')
  // bump(q) = (1 - q^2)^2 at half the radius.
  near(frontGain([front], breeze, 35, 0, 14), 1 + 0.8 * 0.5625, 1e-12, 'bump at half radius')
  // Two fronts add.
  near(frontGain([front, { ...front, gain: 0.5 }], breeze, 0, 0, 14), 2.3, 1e-12, 'sum of two')
})

test('jet: a breath of 10 m/s matches the round jet numbers', () => {
  const jet: Jet = { x: 40, y: 60, dir: { x: 1, y: 0 }, u0: 10, born: 1, life: 0.8 }
  const speed = (dx: number, dy = 0, t = 1.2) => {
    const v = jetAt(jet, jet.x + dx, jet.y + dy, t)
    return Math.hypot(v.x, v.y)
  }
  near(speed(18), 3.2, 3.2 * 0.05)
  near(speed(24), 2.4, 2.4 * 0.05)
  near(speed(58), 1.0, 1.0 * 0.05)
  // At the lips and through the core it is the full breath.
  assert.equal(speed(0), 10)
  near(speed(1e-9), 10, 1e-9)
  near(speed(JET_K * JET_D0 * BODY), 10, 1e-9)
  // Zero behind the mouth, before the breath and after it.
  assert.deepEqual(jetAt(jet, jet.x - 0.01, jet.y, 1.2), { x: 0, y: 0 })
  assert.deepEqual(jetAt(jet, jet.x - 30, jet.y + 3, 1.2), { x: 0, y: 0 })
  assert.deepEqual(jetAt(jet, jet.x + 18, jet.y, 0.99), { x: 0, y: 0 })
  assert.deepEqual(jetAt(jet, jet.x + 18, jet.y, 1.81), { x: 0, y: 0 })
  assert.ok(speed(18, 0, 1) > 0 && speed(18, 0, 1.8) > 0)
  // Weaker off the axis, the same on both sides, and it only falls going outward.
  let last = speed(24)
  for (let off = 0.5; off <= 12; off += 0.5) {
    const u = speed(24, off)
    assert.ok(u < last, `not weaker at ${off} off axis`)
    near(u, speed(24, -off), 1e-12)
    last = u
  }
  // One half width off the axis (0.1 * 0.4 m = 2.4 units) the speed is 1/e of the centreline.
  near(speed(24, 2.4), 2.4 / Math.E, 1e-9)
  // Weaker with distance all the way out.
  let far = speed(6)
  for (let dx = 7; dx < 300; dx++) {
    assert.ok(speed(dx) < far, `not weaker at ${dx}`)
    far = speed(dx)
  }
})

test('jet: the air moves along the way the breath points', () => {
  const dir = { x: Math.SQRT1_2, y: -Math.SQRT1_2 }
  const jet: Jet = { x: 0, y: 0, dir, u0: 8, born: 0, life: 1 }
  const v = jetAt(jet, dir.x * 30, dir.y * 30, 0.5)
  near(v.x, dir.x * 8 * ((JET_K * JET_D0) / 0.5), 1e-9)
  near(v.y, dir.y * 8 * ((JET_K * JET_D0) / 0.5), 1e-9)
  // Sideways of the mouth, off the lips, there is nothing to feel.
  near(Math.hypot(...Object.values(jetAt(jet, -dir.y * 10, dir.x * 10, 0.5))), 0, 1e-9)
})

test('airAt with no extras at head height is windAt exactly', () => {
  const breeze: Breeze = { windFrom: 225, windSpeed: 4.2 }
  for (const [x, y, t] of [
    [0, 0, 0],
    [312.5, -88, 17.25],
    [-1500, 2400, 900.5],
  ]) {
    assert.deepEqual(airAt({ breeze, t }, x, y, Z_REF), { ...windAt(breeze, x, y, t) })
    assert.deepEqual(airAt({ breeze, t, shelters: shelterIndex([]), fronts: [], jets: [] }, x, y, Z_REF), {
      ...windAt(breeze, x, y, t),
    })
  }
})

test('airAt puts the pieces together: height, fronts and the least of overlapping wakes, then jets on top', () => {
  const breeze: Breeze = { windFrom: 270, windSpeed: 4 }
  const t = 30
  const d = downwind(breeze.windFrom)
  const a: Shelter = { x: 0, y: 0, r: 20, h: 8, porosity: 0.35 }
  const b: Shelter = { x: 15, y: 4, r: 14, h: 5, porosity: 0 }
  const px = 30,
    py = 2
  const w = windAt(breeze, px, py, t)

  // Height only.
  const low = airAt({ breeze, t }, px, py, 0.3)
  near(low.x, w.x * profile(0.3), 1e-12)
  near(low.y, w.y * profile(0.3), 1e-12)

  // Overlapping wakes take the least factor, not the product.
  const fa = shelterFactor(px, py, d, a),
    fb = shelterFactor(px, py, d, b)
  assert.ok(fa < 1 && fb < 1 && fa !== fb)
  const both = airAt({ breeze, t, shelters: shelterIndex([a, b]) }, px, py, Z_REF)
  near(both.x, w.x * Math.min(fa, fb), 1e-12)
  near(both.y, w.y * Math.min(fa, fb), 1e-12)
  const onlyA = airAt({ breeze, t, shelters: shelterIndex([a]) }, px, py, Z_REF)
  near(onlyA.x, w.x * fa, 1e-12)
  // Upwind of both it is the open wind.
  assert.deepEqual(airAt({ breeze, t, shelters: shelterIndex([a, b]) }, -60, 0, Z_REF), {
    ...windAt(breeze, -60, 0, t),
  })

  // A front on top of the point multiplies the wind.
  const front: Front = { x: px, y: py, r: 70, gain: 0.8, born: t - 4, life: 9 }
  const g = frontGain([front], breeze, px, py, t)
  const gusty = airAt({ breeze, t, fronts: [front] }, px, py, Z_REF)
  near(gusty.x, w.x * g, 1e-12)
  near(gusty.y, w.y * g, 1e-12)

  // A jet is added whole: not weakened near the ground or behind the tree.
  const jet: Jet = { x: px, y: py + 18, dir: { x: 0, y: -1 }, u0: 10, born: t - 0.1, life: 1 }
  const j = jetAt(jet, px, py, t)
  near(Math.hypot(j.x, j.y), 3.2, 0.01)
  const all = airAt({ breeze, t, shelters: shelterIndex([a, b]), fronts: [front], jets: [jet] }, px, py, 0.3)
  near(all.x, w.x * g * profile(0.3) * Math.min(fa, fb) + j.x, 1e-12)
  near(all.y, w.y * g * profile(0.3) * Math.min(fa, fb) + j.y, 1e-12)
  // In still air the jet is all there is.
  const still = airAt({ breeze: { windFrom: 0, windSpeed: 0 }, t, jets: [jet, jet] }, px, py, 0.1)
  near(still.x, 2 * j.x, 1e-12)
  near(still.y, 2 * j.y, 1e-12)
})

test('everything is a pure function: the same question gets the same answer, in any order', () => {
  const breeze: Breeze = { windFrom: 135, windSpeed: 6 }
  const front: Front = { x: 10, y: 20, r: 70, gain: 0.8, born: 3, life: 9 }
  const jet: Jet = { x: 50, y: 40, dir: { x: 0, y: 1 }, u0: 9, born: 5, life: 0.25 }
  const shelters = shelterIndex([TREE, { x: 60, y: 80, r: 12, h: 3, porosity: 0.7 }])
  const ask = (t: number, x: number, y: number, z: number) =>
    airAt({ breeze, t, shelters, fronts: [front], jets: [jet] }, x, y, z)
  const spots: [number, number, number, number][] = []
  for (let i = 0; i < 200; i++) spots.push([3 + i / 60, (i * 37) % 160, (i * 53) % 190, (i % 9) * 0.3])
  const first = spots.map((s) => ask(...s))
  const again = [...spots]
    .reverse()
    .map((s) => ask(...s))
    .reverse()
  assert.deepEqual(again, first)
  for (const v of first) assert.ok(Number.isFinite(v.x) && Number.isFinite(v.y))
  // The inputs are left as they were.
  assert.deepEqual(front, { x: 10, y: 20, r: 70, gain: 0.8, born: 3, life: 9 })
  assert.deepEqual(jet, { x: 50, y: 40, dir: { x: 0, y: 1 }, u0: 9, born: 5, life: 0.25 })
})

test('a front seen step by step is where the closed form says, whatever the step size', () => {
  const breeze: Breeze = { windFrom: 300, windSpeed: 4 }
  const front: Front = { x: 0, y: 0, r: 70, gain: 0.8, born: 0, life: 9 }
  const d = downwind(breeze.windFrom)
  const pace = breeze.windSpeed * DRIFT * 0.8
  // Ride with the centre in steps of 1/60 and of 1/30: the gain there is the full gain at each step.
  for (const h of [1 / 60, 1 / 30]) {
    let cx = 0,
      cy = 0
    const n = Math.round(4 / h)
    for (let i = 1; i <= n; i++) {
      cx += d.x * pace * h
      cy += d.y * pace * h
      if (i * h > 0.3) near(frontGain([front], breeze, cx, cy, i * h), 1.8, 1e-9, `step ${h}`)
    }
    near(Math.hypot(cx, cy), pace * 4, 1e-6)
  }
})

test('jet lengths use the BODY scale and the jet fits the stated width', () => {
  const jet: Jet = { x: 0, y: 0, dir: { x: 1, y: 0 }, u0: 10, born: 0, life: 1 }
  // One metre along the axis is BODY units: 10 * 6 * 0.016 / 1 = 0.96 m/s.
  near(jetAt(jet, BODY, 0, 0.5).x, 0.96, 1e-12)
  near(jetAt(jet, 2 * BODY, 0, 0.5).x, 0.48, 1e-12)
  // The speed never tops the breath and never points backwards, anywhere.
  for (let x = -20; x <= 200; x += 1.7)
    for (let y = -40; y <= 40; y += 1.3) {
      const v = jetAt(jet, x, y, 0.5)
      assert.ok(v.x >= 0 && v.x <= 10 && v.y === 0, `at ${x}, ${y}`)
    }
  // Right beside the lips, half a lip width off the axis, the core is 1/e of the breath; well outside it is gone.
  near(jetAt(jet, 0, (JET_D0 / 2) * BODY, 0.5).x, 10 / Math.E, 1e-9)
  assert.ok(jetAt(jet, 0, 5, 0.5).x < 1e-12)
  // The speed is continuous where the core ends and where the width starts to grow.
  for (const s of [JET_K * JET_D0, JET_D0 / 2 / JET_SPREAD]) {
    const a = jetAt(jet, (s - 1e-7) * BODY, 0.3, 0.5).x,
      b = jetAt(jet, (s + 1e-7) * BODY, 0.3, 0.5).x
    near(a, b, 1e-4, `seam at ${s} m`)
  }
  // A still breath moves nothing.
  assert.deepEqual(jetAt({ ...jet, u0: 0 }, 10, 0, 0.5), { x: 0, y: 0 })
})

test('broken inputs do not hang or poison the field', () => {
  const bad: Shelter[] = [
    { x: 0, y: 0, r: 5, h: Infinity, porosity: 0 },
    { x: NaN, y: 0, r: 5, h: 4, porosity: 0 },
    { x: 0, y: 0, r: 5, h: 0, porosity: 0 },
    { x: 0, y: 0, r: 5, h: -3, porosity: 0 },
  ]
  const index = shelterIndex([...bad, TREE])
  assert.deepEqual(index.near(10, 0), [TREE])
  assert.equal(shelterFactor(NaN, 0, EAST, TREE), 1)
  assert.equal(shelterFactor(10, 0, EAST, { ...TREE, h: 0 }), 1)
  // Porosity outside 0..1 never makes the wind stronger than open, or blow backwards.
  for (const porosity of [-5, 3]) {
    const f = shelterFactor(10, 0, EAST, { ...TREE, porosity })
    assert.ok(f >= 0 && f <= 1)
  }
  const breeze: Breeze = { windFrom: 270, windSpeed: 3 }
  assert.equal(frontGain([{ x: 0, y: 0, r: 0, gain: 0.8, born: 0, life: 9 }], breeze, 0, 0, 1), 1)
  assert.equal(frontGain([{ x: 0, y: 0, r: 70, gain: 0.8, born: 0, life: 0 }], breeze, 0, 0, 0), 1)
  // A height that is not a number reads as the ground. A height without end reads as the cap.
  assert.equal(profile(NaN), profile(0))
  assert.equal(meanProfile(NaN), profile(0))
  assert.equal(profile(Infinity), 1.25)
  assert.equal(meanProfile(Infinity), 1.25)
  const v = airAt({ breeze, t: 1 }, 0, 0, NaN)
  assert.ok(Number.isFinite(v.x) && Number.isFinite(v.y))
})

test('shelterIndex works across the zero lines of the map and with a tiny or bad cell size', () => {
  const s: Shelter = { x: -3, y: -3, r: 10, h: 2, porosity: 0 }
  for (const cell of [1, 7.5, 0, -4, NaN]) {
    const index = shelterIndex([s], cell)
    for (const [x, y] of [
      [-3, -3],
      [5, 5],
      [-20, 4],
      [20, -30],
    ])
      assert.ok(index.near(x, y).includes(s), `missed at ${x}, ${y} with cell ${cell}`)
    assert.equal(index.near(400, 400).length, 0)
  }
})
