import test from 'node:test'
import assert from 'node:assert/strict'
import {
  LANE,
  U0,
  WHEEL_TAU,
  bankReading,
  bendK,
  currentAt,
  depthAt,
  laneSpeed,
  shape,
  shapeMax,
  wheelStep,
  type RiverGeom,
} from '../src/physics/water'
import { H } from '../src/physics/units'
import { river, riverWidth } from '../src/land'
import { RIVER_HEAD } from '../src/curiosity/geography'
import { specimensOf } from '../src/living/specimens'

/** The curvature of the centre line, written exactly as src/living/specimens.ts and src/world.ts write it. */
const curvature = (y: number) => {
  const d1 = (river(y + 2) - river(y - 2)) / 4
  const d2 = (river(y + 6) - 2 * river(y) + river(y - 6)) / 36
  return d2 / (1 + d1 * d1) ** 1.5
}
/** The real valley river. */
const real: RiverGeom = { centre: river, half: riverWidth, curvature, runs: (y) => y > RIVER_HEAD.y }
/** A dead straight channel running south, and the same channel on a steady bend. */
const flat = (c: number): RiverGeom => ({ centre: () => 100, half: () => 30, curvature: () => c, runs: () => true })

const near = (got: number, want: number, tol: number, what: string) =>
  assert.ok(Math.abs(got - want) <= tol, `${what}: got ${got}, wanted ${want} within ${tol}`)

const banks = specimensOf('valley').filter((s) => s.taxon === 'river' && s.water)
const sideOf = (s: { x: number; y: number }): 1 | -1 => (s.x > river(s.y) ? 1 : -1)

test('water: the constants are the ones the spec names', () => {
  assert.equal(U0, 0.808)
  assert.equal(LANE, 0.6)
  assert.equal(WHEEL_TAU, 1.2)
})

test('water: bend strength is 0 on a straight reach and +-1 on a full bend', () => {
  assert.equal(bendK(0), 0)
  assert.equal(bendK(0.002), 0)
  assert.equal(bendK(-0.0015), 0)
  near(bendK(0.003), 0.5, 1e-9, 'half bend')
  assert.equal(bendK(0.004), 1)
  assert.equal(bendK(0.02), 1)
  assert.equal(bendK(-0.004), -1)
  near(bendK(-0.003), -0.5, 1e-9, 'half bend the other way')
})

test('water: the bed shape is never negative and its top is 1 straight, about 1.128 on a full bend', () => {
  for (const k of [-1, -0.5, 0, 0.3, 1])
    for (let n = -1.5; n <= 1.5; n += 0.01) assert.ok(shape(n, k) >= 0, `shape(${n}, ${k})`)
  assert.equal(shapeMax(0), 1)
  near(shapeMax(1), 1.128, 0.001, 'full bend')
  near(shapeMax(-1), 1.128, 0.001, 'full bend the other way')
  // The closed form agrees with a fine scan at every bend strength.
  for (let k = -1; k <= 1; k += 0.05) {
    let top = 0
    for (let n = -1; n <= 1; n += 0.0005) top = Math.max(top, shape(n, k))
    near(shapeMax(k), top, 1e-6, `shapeMax(${k})`)
  }
})

test('water: the reference lane reads 0.6 straight, 0.78 outside a bend and 0.39 inside', () => {
  near(laneSpeed(0.6, 0, 1), 0.6, 0.002, 'straight')
  near(laneSpeed(-0.6, 0, 1), 0.6, 0.002, 'straight, west')
  near(laneSpeed(-0.6, 1, 1), 0.779, 0.002, 'outer')
  near(laneSpeed(0.6, 1, 1), 0.388, 0.002, 'inner')
  // The mirror bend swaps the banks.
  near(laneSpeed(0.6, -1, 1), 0.779, 0.002, 'outer, mirror')
  near(laneSpeed(-0.6, -1, 1), 0.388, 0.002, 'inner, mirror')
})

test('water: the speed is zero at both banks and scales with how full the river is', () => {
  for (const k of [-1, 0, 0.4, 1]) {
    assert.equal(laneSpeed(1, k, 1), 0)
    assert.equal(laneSpeed(-1, k, 1), 0)
  }
  near(laneSpeed(0.3, 0.5, 1.6), 1.6 * laneSpeed(0.3, 0.5, 1), 1e-12, 'factor')
  assert.equal(laneSpeed(0.3, 0.5, 0), 0)
})

test('water: for positive curvature the east side is slower than the west side', () => {
  for (const k of [0.1, 0.5, 1])
    for (const n of [0.1, 0.3, 0.6, 0.9])
      assert.ok(laneSpeed(n, k, 1) < laneSpeed(-n, k, 1), `k ${k}, n ${n}`)
  for (const n of [0.1, 0.3, 0.6, 0.9]) assert.ok(laneSpeed(n, -1, 1) > laneSpeed(-n, -1, 1), `mirror, n ${n}`)
})

test('water: depth stays between 0 and 1.8 m and is deepest toward the outer bank in a bend', () => {
  for (const c of [-0.05, -0.008, -0.004, -0.003, 0, 0.001, 0.003, 0.004, 0.02, 0.05]) {
    let top = 0
    let at = 0
    for (let n = -1; n <= 1.0001; n += 0.01) {
      const d = depthAt(n, c)
      assert.ok(d >= 0 && d <= 1.8 + 1e-9, `depthAt(${n}, ${c}) = ${d}`)
      if (d > top) (top = d), (at = n)
    }
    // The deepest sounding is the specimen formula.
    near(top, Math.min(1.8, Math.max(0.9, 0.9 + 25 * Math.abs(c))), 1e-3, `deepest at c ${c}`)
    if (Math.abs(c) >= 0.004) assert.ok(at * c < 0, `c ${c}: deepest at n ${at}, which is not the outer side`)
    if (Math.abs(c) < 0.002) near(at, 0, 0.011, `c ${c}: deepest in the middle`)
  }
  assert.equal(depthAt(1, 0.004), 0)
  assert.equal(depthAt(-1, 0), 0)
  near(depthAt(0, 0), 0.9, 1e-12, 'straight mid channel')
  assert.ok(depthAt(-0.5, 0.004) > depthAt(0.5, 0.004))
})

test('water: every real bank specimen reads what its card says', () => {
  assert.ok(banks.length >= 16, `only ${banks.length} bank specimens`)
  const seen = { outer: 0, inner: 0, straight: 0 }
  for (const s of banks) {
    const w = s.water!
    const side = sideOf(s)
    const c = curvature(s.y)
    const got = bankReading(real, s.y, side, 1)
    seen[w.bank]++
    if (w.bank === 'outer' || w.bank === 'inner') {
      // The sign agrees with bankKind: the bank the river curls toward is the inside.
      assert.equal(side * c > 0 ? 'inner' : 'outer', w.bank, `${s.id} is on the wrong side of the bend`)
      near(got, w.baseSpeed, 0.06, `${s.id} (${w.bank})`)
    } else if (Math.abs(c) < 0.002) {
      near(got, w.baseSpeed, 0.06, `${s.id} (straight)`)
    } else {
      assert.ok(Math.abs(c) < 0.004, `${s.id} is called straight on a full bend`)
      const lo = laneSpeed(LANE, 1, 1)
      const hi = laneSpeed(-LANE, 1, 1)
      assert.ok(got >= lo && got <= hi, `${s.id}: ${got} is not between ${lo} and ${hi}`)
    }
    // The card depth is the deepest sounding of the same reach.
    let top = 0
    for (let n = -1; n <= 1; n += 0.005) top = Math.max(top, depthAt(n, c))
    near(top, w.depth, 0.06, `${s.id} depth`)
  }
  assert.ok(seen.outer > 0 && seen.inner > 0 && seen.straight > 0, JSON.stringify(seen))
})

test('water: a bank reading scales with how full the river is', () => {
  for (const s of banks.slice(0, 6)) {
    const side = sideOf(s)
    near(bankReading(real, s.y, side, 1.5), 1.5 * bankReading(real, s.y, side, 1), 1e-12, s.id)
  }
})

test('water: the current agrees with the old bank flow rule about which side is fast', () => {
  // flowAt in src/world.ts gives 0.6 - 0.2 * side * k: the side the river curls toward is the slow one.
  let checked = 0
  for (let y = RIVER_HEAD.y + 20; y < 880; y += 7) {
    const c = curvature(y)
    if (Math.abs(c) < 0.0025) continue
    const east = bankReading(real, y, 1, 1)
    const west = bankReading(real, y, -1, 1)
    assert.ok(c > 0 ? east < west : east > west, `y ${y}, c ${c}`)
    checked++
  }
  assert.ok(checked > 20)
})

test('water: on a straight reach the current runs along the centre line and points downstream', () => {
  let checked = 0
  for (let y = RIVER_HEAD.y + 10; y < 880; y += 5) {
    if (Math.abs(curvature(y)) >= 0.002) continue
    for (const n of [-0.8, -0.3, 0, 0.5]) {
      const cur = currentAt(real, river(y) + n * riverWidth(y), y, 1)
      assert.ok(cur, `no current at y ${y}, n ${n}`)
      assert.ok(cur.v.y > 0, `y ${y}: not downstream`)
      const tangent = Math.atan2((river(y + 2) - river(y - 2)) / 4, 1)
      const got = Math.atan2(cur.v.x, cur.v.y)
      assert.ok(Math.abs(got - tangent) < (5 * Math.PI) / 180, `y ${y}, n ${n}: off the tangent`)
      near(Math.hypot(cur.v.x, cur.v.y), laneSpeed(n, 0, 1), 1e-9, `speed at y ${y}, n ${n}`)
      near(cur.n, n, 1e-9, 'n')
      checked++
    }
  }
  assert.ok(checked > 20)
})

test('water: the current points downstream everywhere in the real river', () => {
  for (let y = RIVER_HEAD.y + 1; y < 900; y += 3)
    for (const n of [-0.95, -0.5, 0, 0.5, 0.95]) {
      const cur = currentAt(real, river(y) + n * riverWidth(y), y, 1)
      assert.ok(cur && cur.v.y > 0, `y ${y}, n ${n}`)
      assert.ok(cur.depth > 0 && cur.depth <= 1.8)
      near(cur.depth, depthAt(n, curvature(y)), 1e-12, 'depth')
    }
})

test('water: on a full bend a point at n = 0.3 drifts toward the outer bank', () => {
  // Curling east: the outer bank is west, so the drift is toward -x.
  const east = currentAt(flat(0.006), 100 + 0.3 * 30, 0, 1)!
  assert.ok(east.v.x < 0, `drift ${east.v.x} is not toward the west bank`)
  near(east.v.x, -0.05 * laneSpeed(0.3, 1, 1), 1e-12, 'drift size')
  near(east.v.y, laneSpeed(0.3, 1, 1), 1e-12, 'speed along the channel')
  // Curling west: the outer bank is east.
  const west = currentAt(flat(-0.006), 100 + 0.3 * 30, 0, 1)!
  assert.ok(west.v.x > 0, `drift ${west.v.x} is not toward the east bank`)
  // A straight channel has no drift at all.
  assert.equal(currentAt(flat(0), 109, 0, 1)!.v.x, 0)
  // The same holds in the real river, measured across the real centre line.
  let checked = 0
  for (let y = RIVER_HEAD.y + 10; y < 880; y += 5) {
    const c = curvature(y)
    if (Math.abs(c) < 0.004) continue
    const cur = currentAt(real, river(y) + 0.3 * riverWidth(y), y, 1)!
    const dx = (river(y + 2) - river(y - 2)) / 4
    const len = Math.hypot(dx, 1)
    const eastward = (cur.v.x * 1 - cur.v.y * dx) / len
    assert.ok(eastward * c < 0, `y ${y}: drift ${eastward} with curvature ${c}`)
    checked++
  }
  assert.ok(checked > 10)
})

test('water: there is no current on land or north of the head', () => {
  for (let y = RIVER_HEAD.y + 5; y < 880; y += 40) {
    const w = riverWidth(y)
    assert.equal(currentAt(real, river(y) + w + 1e-6, y, 1), null, 'just past the east bank line')
    assert.equal(currentAt(real, river(y) - w - 1e-6, y, 1), null, 'just past the west bank line')
    assert.equal(currentAt(real, river(y) + w + 12, y, 1), null, 'where a bank specimen stands')
    assert.equal(currentAt(real, river(y) - 300, y, 1), null, 'far inland')
    assert.ok(currentAt(real, river(y), y, 1), 'mid channel')
  }
  for (const y of [RIVER_HEAD.y, RIVER_HEAD.y - 1, RIVER_HEAD.y - 200])
    assert.equal(currentAt(real, river(y), y, 1), null, `north of the head at y ${y}`)
  assert.equal(currentAt(real, NaN, 0, 1), null)
})

test('water: the mill wheel reaches 63 percent of a step change after 1.2 seconds', () => {
  const target = (12 * 2 * Math.PI) / 60
  let omega = 0
  for (let i = 0; i < Math.round(WHEEL_TAU / H); i++) omega = wheelStep(omega, 12, H)
  near(omega / target, 0.63, 0.02, 'share of the step after one time constant')
  // Slowing down follows the same law.
  let down = target
  for (let i = 0; i < Math.round(WHEEL_TAU / H); i++) down = wheelStep(down, 0, H)
  near(1 - down / target, 0.63, 0.02, 'share of the drop after one time constant')
  // It settles on the target and never passes it.
  for (let i = 0; i < 1200; i++) {
    const next = wheelStep(omega, 12, H)
    assert.ok(next >= omega && next <= target + 1e-12)
    omega = next
  }
  near(omega, target, 1e-6, 'settled')
  // One big step and many small ones land in the same place.
  near(wheelStep(0, 12, 0.5), [...Array(30)].reduce((o: number) => wheelStep(o, 12, 0.5 / 30), 0), 1e-12, 'step size')
})

test('water: beyond a bank there is no bed, no speed and no depth', () => {
  // Past n = 1.25 on a full bend both factors of the bed formula are negative. Their product must not read as water.
  for (const k of [-1, -0.5, 0, 0.5, 1])
    for (const n of [-3, -1.5, -1.26, -1, 1, 1.26, 1.5, 3, NaN, Infinity]) {
      assert.equal(shape(n, k), 0, `shape(${n}, ${k})`)
      assert.equal(laneSpeed(n, k, 1), 0, `laneSpeed(${n}, ${k})`)
    }
  for (const c of [-0.01, 0, 0.003, 0.01]) for (const n of [-2, -1.3, 1.3, 2]) assert.equal(depthAt(n, c), 0)
})

test('water: on a slanted reach the speed is the lane speed and a bend adds only the small cross drift', () => {
  // The centre line runs 3 east for every 4 south, so the tangent is (0.6, 0.8).
  const slant = (c: number): RiverGeom => ({ centre: (y) => 0.75 * y, half: () => 20, curvature: () => c, runs: () => true })
  for (const n of [-0.7, 0, 0.4]) {
    const y = 50
    const cur = currentAt(slant(0), 0.75 * y + n * 20, y, 1.3)!
    near(cur.v.x, 0.6 * laneSpeed(n, 0, 1.3), 1e-12, 'x on the straight slant')
    near(cur.v.y, 0.8 * laneSpeed(n, 0, 1.3), 1e-12, 'y on the straight slant')
    for (const c of [0.003, 0.006, -0.006]) {
      const k = bendK(c)
      const b = currentAt(slant(c), 0.75 * y + n * 20, y, 1.3)!
      const u = laneSpeed(n, k, 1.3)
      const along = b.v.x * 0.6 + b.v.y * 0.8
      const east = b.v.x * 0.8 - b.v.y * 0.6
      near(along, u, 1e-12, 'speed along the channel')
      // Toward the outer bank: west (minus) when the channel curls east.
      near(east, -0.05 * u * k, 1e-12, 'cross drift')
      // Depth does not change with how full the river is.
      near(b.depth, currentAt(slant(c), 0.75 * y + n * 20, y, 0.4)!.depth, 0, 'depth and factor')
    }
  }
})

test('water: the mill wheel follows the exact law at any step size', () => {
  const target = (9 * 2 * Math.PI) / 60
  for (const steps of [1, 2, 72, 144]) {
    let o = 2
    for (let i = 0; i < steps; i++) o = wheelStep(o, 9, 1.2 / steps)
    near(o, target + (2 - target) * Math.exp(-1), 1e-12, `${steps} steps`)
  }
  // Two steps of H are one step of 2H.
  near(wheelStep(wheelStep(0.3, 20, H), 20, H), wheelStep(0.3, 20, 2 * H), 1e-14, 'two steps')
  assert.equal(wheelStep(1.5, 20, 0), 1.5)
})

test('water: the same question always gets the same answer', () => {
  const a = currentAt(real, river(400) + 3, 400, 1.1)
  const b = currentAt(real, river(400) + 3, 400, 1.1)
  assert.deepEqual(a, b)
  assert.ok(a)
})
