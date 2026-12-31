import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  excessAt,
  excessMemoSize,
  forcingAt,
  heatFlux,
  type Forcing,
  type Patch,
  type Surface,
  PLUME_GAIN,
  plumeSpeed,
  replay,
  riseAt,
  SURFACES,
  Z_TOP,
} from '../src/physics/heat'

const SEED_FALL = 0.49
const RAD = Math.PI / 180

/** The fixed test forcing of the spec: dry, wind 3 m/s, air 20 C. */
const fixed = (elevation: number, cover = 0): Forcing => ({
  sun: Math.max(0, 910 * Math.sin(elevation * RAD) - 30) * (1 - 0.75 * Math.pow(cover, 3.4)),
  airC: 20,
  wind: 3,
  wet: 0,
  cover,
})
const NIGHT: Forcing = { sun: 0, airC: 20, wind: 3, wet: 0, cover: 0 }
const HC = 5.7 + 3.8 * 3

/** Steady state: the forcing held for 600 minutes. */
const steady = (s: Surface, f: Forcing) => replay(s, () => f, 600, 600)
const flux = (s: Surface, f: Forcing) => HC * steady(s, f)
const rise = (s: Surface, f: Forcing, z = 1.3) => plumeSpeed(flux(s, f) - flux('grass', f), z, f.airC)
const within = (v: number, lo: number, hi: number, what: string) =>
  assert.ok(v >= lo && v <= hi, `${what}: ${v} is outside ${lo}..${hi}`)

test('the surface table and the two game choices hold the recorded values', () => {
  assert.deepEqual(SURFACES.grass, { albedo: 0.23, capacity: 2.0e4, bDry: 0.35, bWet: 0.25, deep: 4 })
  assert.deepEqual(SURFACES.soil, { albedo: 0.3, capacity: 6.5e4, bDry: 0.5, bWet: 0.25, deep: 6 })
  assert.deepEqual(SURFACES.rock, { albedo: 0.25, capacity: 2.0e5, bDry: 1, bWet: 0.4, deep: 12 })
  // CHANGED on purpose, from 4.8: there a seed only just climbed, and a child who aimed well saw it about one time in
  // nine (tests/physics-rise.test.ts counts it).
  assert.equal(PLUME_GAIN, 7)
  assert.equal(Z_TOP, 8)
})

test('midday steady state: rock heat, rock warmth and the rise over rock, path and grass', () => {
  const f = fixed(60)
  within(flux('rock', f), 250, 420, 'rock QH')
  within(steady('rock', f), 12, 28, 'rock theta')
  within(rise('rock', f), 0.85, 1.1, 'rise over rock')
  within(rise('soil', f), 0.5, 0.7, 'rise over a path')
  assert.equal(rise('grass', f), 0)
  // Hand checks from the spec.
  within(flux('rock', f), 295, 301, 'rock QH hand check')
  within(steady('rock', f), 17.3, 17.6, 'rock theta hand check')
  within(rise('rock', f), 0.97, 0.99, 'rock rise hand check')
  within(rise('soil', f), 0.6, 0.63, 'path rise hand check')
  // A seed climbs well over rock, and about holds its height over a path at midday.
  assert.ok(rise('rock', f) > SEED_FALL * 1.8)
  assert.ok(rise('soil', f) - SEED_FALL < 0.3 * (rise('rock', f) - SEED_FALL))
})

test('the replay reaches the closed form steady state', () => {
  const f = fixed(60)
  for (const s of ['grass', 'soil', 'rock'] as const) {
    const p = SURFACES[s]
    const ss = ((1 - p.albedo) * f.sun - 60) / (HC / p.bDry + p.deep)
    assert.ok(Math.abs(steady(s, f) - ss) < 0.15, `${s}: ${steady(s, f)} against ${ss}`)
  }
})

test('a morning sun at 35 degrees: a seed climbs over caught-up rock, more slowly than at midday', () => {
  within(rise('rock', fixed(35)), 0.7, 0.9, 'morning rise over rock')
  assert.ok(rise('rock', fixed(35)) < rise('rock', fixed(60)))
})

test('from a cold start the morning rock has not caught up', () => {
  const f = fixed(35)
  const cold = replay('rock', () => f, 30, 30)
  assert.ok(cold < 0.5 * steady('rock', f))
})

test('night gives no rise anywhere, and a fully overcast midday hardly lifts a seed', () => {
  for (const s of ['grass', 'soil', 'rock'] as const) {
    assert.equal(rise(s, NIGHT), 0, s)
    for (const z of [0.1, 1.3, 4, 7.9]) assert.equal(rise(s, NIGHT, z), 0)
  }
  const over = rise('rock', fixed(60, 1))
  // Daylight through cloud still warms dry rock. The climb left over from the fall is a quarter of a sunny one.
  assert.ok(over > 0 && over - SEED_FALL < 0.3 * (rise('rock', fixed(60)) - SEED_FALL), `overcast rise ${over}`)
})

test('plumeSpeed has a finite top and is finite for every height', () => {
  assert.equal(plumeSpeed(130, Z_TOP, 20), 0)
  assert.equal(plumeSpeed(130, Z_TOP + 0.001, 20), 0)
  assert.equal(plumeSpeed(130, 20, 20), 0)
  assert.equal(plumeSpeed(130, 0, 20), 0)
  for (let z = 0; z <= 20; z += 0.05) {
    for (const dQ of [-50, 0, 1, 130, 600]) {
      const w = plumeSpeed(dQ, z, 20)
      assert.ok(Number.isFinite(w) && w >= 0, `dQ ${dQ} z ${z}: ${w}`)
      if (z >= Z_TOP || dQ <= 0) assert.equal(w, 0)
    }
  }
  assert.ok(plumeSpeed(130, 1.3, 20) > 0)
  assert.ok(Number.isFinite(plumeSpeed(130, -1, 20)))
  // Cube root of the heat: eight times the heat doubles the speed.
  assert.ok(Math.abs(plumeSpeed(800, 1.3, 20) / plumeSpeed(100, 1.3, 20) - 2) < 1e-9)
})

test('lag: rock keeps its warmth after the sun is cut, grass does not', () => {
  const day = fixed(60)
  // Sun until minute 600, then none. The replay starts 600 minutes before the sun is cut.
  const cut = (m: number): Forcing => (m < 600 ? day : NIGHT)
  const at = (s: Surface, after: number) => replay(s, cut, 600 + after, 600 + after)
  const rock = at('rock', 0)
  const grass = at('grass', 0)
  assert.ok(Math.abs(rock - steady('rock', day)) < 1e-9)
  assert.ok(at('rock', 30) > 0.5 * rock, `rock after 30 min: ${at('rock', 30)} of ${rock}`)
  assert.ok(at('rock', 240) < 0.25 * rock, `rock after 240 min: ${at('rock', 240)} of ${rock}`)
  assert.ok(at('grass', 30) < 0.1 * grass, `grass after 30 min: ${at('grass', 30)} of ${grass}`)
})

test('replay steps are aligned to multiples of 10 and use the forcing at the start of each step', () => {
  const asked: number[] = []
  const f = fixed(60)
  replay('rock', (m) => (asked.push(m), f), 137, 40)
  assert.deepEqual(asked, [90, 100, 110, 120])
  assert.equal(replay('rock', () => f, 130, 40), replay('rock', () => f, 139.9, 40))
  assert.equal(replay('rock', () => f, 500, 0), 0)
  // One exact step by hand.
  const p = SURFACES.rock
  const loss = HC / p.bDry + p.deep
  const ss = ((1 - p.albedo) * f.sun - 60) / loss
  const one = ss * (1 - Math.exp((-600 * loss) / p.capacity))
  assert.ok(Math.abs(replay('rock', () => f, 10, 10) - one) < 1e-12)
})

test('wet ground sends less of its heat into the air', () => {
  const dry = fixed(60)
  const wet = { ...dry, wet: 1 }
  for (const s of ['grass', 'soil', 'rock'] as const) assert.ok(steady(s, wet) < steady(s, dry), s)
})

test('excessAt is the same cold, after other calls, and inside one 10 minute bucket', () => {
  const minute = 172 * 1440 + 13 * 60 + 20
  const want = replay('rock', (m) => forcingAt(m, 7), minute)
  assert.equal(excessAt('rock', minute, 7), want)
  // Other calls in between, enough to empty the memo more than once.
  for (let k = 0; k < 150; k++) excessAt(k % 2 ? 'grass' : 'soil', minute + 10 * k, 1 + (k % 3))
  assert.equal(excessAt('rock', minute, 7), want)
  assert.equal(excessAt('rock', minute, 7), want)
  for (const off of [0, 1, 4.5, 9, 9.99]) assert.equal(excessAt('rock', minute + off, 7), want)
  assert.ok(Number.isFinite(want))
})

test('the memo never holds more than 64 replays', () => {
  const minute = 200 * 1440
  for (let k = 0; k < 200; k++) {
    excessAt((['grass', 'soil', 'rock'] as const)[k % 3], minute + 10 * k, 2)
    assert.ok(excessMemoSize() <= 64, `memo grew to ${excessMemoSize()}`)
  }
  assert.ok(excessMemoSize() > 0)
})

test('heatFlux is the wind exchange times the excess, the same across one bucket', () => {
  const minute = 172 * 1440 + 14 * 60
  for (const s of ['grass', 'soil', 'rock'] as const) {
    const hc = 5.7 + 3.8 * forcingAt(minute, 3).wind
    assert.equal(heatFlux(s, minute, 3), hc * excessAt(s, minute, 3))
    assert.equal(heatFlux(s, minute + 7, 3), heatFlux(s, minute, 3))
    assert.ok(Number.isFinite(heatFlux(s, minute, 3)))
  }
})

test('riseAt is 0 far from any patch, full over a patch and falls off outside the edge', () => {
  const patches: Patch[] = [
    { x: 100, y: 100, r: 20, surface: 'rock' },
    { x: 300, y: 100, r: 15, surface: 'soil' },
    { x: 200, y: 300, r: 30, surface: 'grass' },
  ]
  const dQ = { grass: 0, soil: 31, rock: 130 }
  const still = { x: 0, y: 0 }
  const full = plumeSpeed(130, 1.3, 20)
  assert.equal(riseAt(patches, dQ, 20, 100, 100, 1.3, still), full)
  assert.equal(riseAt(patches, dQ, 20, 119, 100, 1.3, still), full)
  let last = full
  for (const out of [2, 5, 10, 20, 30]) {
    const v = riseAt(patches, dQ, 20, 120 + out, 100, 1.3, still)
    assert.ok(v < last && v >= 0, `${out} units outside: ${v}`)
    assert.ok(Math.abs(v - full * Math.exp(-((out / 10) ** 2))) < 1e-12)
    last = v
  }
  assert.ok(riseAt(patches, dQ, 20, 100, 1000, 1.3, still) < 1e-12)
  assert.equal(riseAt(patches, dQ, 20, 5000, 5000, 1.3, still), 0)
  assert.equal(riseAt([], dQ, 20, 100, 100, 1.3, still), 0)
  // Grass never lifts, the path lifts less than rock, and nothing rises above the top.
  assert.ok(riseAt(patches, dQ, 20, 200, 300, 1.3, still) < 1e-12)
  assert.equal(riseAt(patches, dQ, 20, 300, 100, 1.3, still), plumeSpeed(31, 1.3, 20))
  assert.equal(riseAt(patches, dQ, 20, 100, 100, Z_TOP, still), 0)
  // No heat over grass, no rise.
  assert.equal(riseAt(patches, { grass: 0, soil: -5, rock: 0 }, 20, 100, 100, 1.3, still), 0)
})

test('riseAt leans downwind: the patch is looked up at the point minus the lean', () => {
  const patches: Patch[] = [{ x: 100, y: 100, r: 10, surface: 'rock' }]
  const dQ = { grass: 0, soil: 0, rock: 130 }
  const lean = { x: 20, y: 0 }
  const full = plumeSpeed(130, 1.3, 20)
  assert.equal(riseAt(patches, dQ, 20, 120, 100, 1.3, lean), full)
  assert.ok(riseAt(patches, dQ, 20, 100, 100, 1.3, lean) < full)
  assert.equal(
    riseAt(patches, dQ, 20, 100, 100, 1.3, lean),
    riseAt(patches, dQ, 20, 80, 100, 1.3, { x: 0, y: 0 }),
  )
})

test('forcingAt never returns NaN over 2000 minutes for seeds 1 to 3', () => {
  let sunlit = 0
  for (let seed = 1; seed <= 3; seed++) {
    for (let m = 0; m < 2000; m++) {
      const f = forcingAt(172 * 1440 + m, seed)
      for (const [k, v] of Object.entries(f)) assert.ok(Number.isFinite(v), `${k} at ${m} seed ${seed}: ${v}`)
      assert.ok(f.sun >= 0 && f.sun < 1000)
      assert.ok(f.wind >= 0)
      assert.ok(f.wet >= 0 && f.wet <= 1)
      assert.ok(f.cover >= 0 && f.cover <= 1)
      if (f.sun > 0) sunlit++
    }
  }
  assert.ok(sunlit > 0, 'the sun shines at some minute of the scan')
})

test('the almanac heat is finite and rock runs warmer than grass on some sunlit minute', () => {
  let warmer = 0
  for (let m = 0; m < 1440; m += 30) {
    const minute = 172 * 1440 + m
    const rock = heatFlux('rock', minute, 1)
    const grass = heatFlux('grass', minute, 1)
    assert.ok(Number.isFinite(rock) && Number.isFinite(grass))
    if (rock > grass) warmer++
  }
  assert.ok(warmer > 0)
})

test('two exact steps match the closed form, and the split of the time makes no difference', () => {
  // The update is the exact answer for a held forcing, so 2 steps of 10 minutes equal 1 step of 20 minutes
  // worked out by hand, and 60 steps equal 1 step of 600 minutes. A stepping error would show here.
  const f = fixed(60)
  for (const s of ['grass', 'soil', 'rock'] as const) {
    const p = SURFACES[s]
    const loss = HC / p.bDry + p.deep
    const ss = ((1 - p.albedo) * f.sun - 60) / loss
    for (const minutes of [20, 70, 600]) {
      const exact = ss * (1 - Math.exp((-minutes * 60 * loss) / p.capacity))
      const got = replay(s, () => f, minutes, minutes)
      assert.ok(Math.abs(got - exact) < 1e-9, `${s} after ${minutes} min: ${got} against ${exact}`)
    }
  }
})

test('the slab time constants are C over the loss, in seconds', () => {
  // After one time constant a cold slab has covered 1 - 1/e of the way. Rock: 2.0e5 / 29.1 W/m^2/K = 6873 s,
  // so after 110 minutes (6600 s) it sits just under that mark, and after 120 minutes just over.
  const f = fixed(60)
  const mark = (1 - Math.exp(-1)) * (((1 - 0.25) * f.sun - 60) / (HC + 12))
  assert.ok(replay('rock', () => f, 110, 110) < mark)
  assert.ok(replay('rock', () => f, 120, 120) > mark)
})

test('signs: sun warms, night cools below the air, wind and cloud act the right way', () => {
  const day = fixed(60)
  for (const s of ['grass', 'soil', 'rock'] as const) {
    assert.ok(steady(s, day) > 0, s)
    assert.ok(steady(s, NIGHT) < 0, `${s} at night loses heat to the sky`)
    // More wind carries the heat off faster, so the ground sits closer to the air.
    assert.ok(steady(s, { ...day, wind: 9 }) < steady(s, day), s)
    // Cloud at night keeps the ground warmer than a clear night.
    assert.ok(steady(s, { ...NIGHT, cover: 1 }) > steady(s, NIGHT), s)
  }
  // Rock gives the most heat, grass the least.
  assert.ok(flux('rock', day) > flux('soil', day) && flux('soil', day) > flux('grass', day))
})

test('rock still gives a small rise in the first hour after sunset, and none once the night has settled', () => {
  const day = fixed(60)
  const cut = (m: number): Forcing => (m < 600 ? day : NIGHT)
  const riseAfter = (after: number) => {
    const th = (s: Surface) => replay(s, cut, 600 + after, 600 + after)
    return plumeSpeed(HC * th('rock') - HC * th('grass'), 1.3, 20)
  }
  // Grass cools in minutes and rock in hours, so the gap between them stays open for a while after dark.
  // (Right after a sudden cut the gap is even wider than at midday, because the grass drops away at once.)
  assert.ok(riseAfter(60) > 0)
  assert.ok(riseAfter(60) < 1.2)
  assert.ok(riseAfter(240) < riseAfter(60))
  assert.equal(riseAfter(600), 0)
})

test('a broken forcing reading never turns the heat into NaN, and a wild span cannot hang', () => {
  const bad: Forcing[] = [
    { sun: NaN, airC: NaN, wind: NaN, wet: NaN, cover: NaN },
    { sun: -500, airC: 20, wind: -4, wet: 7, cover: 9 },
    { sun: Infinity, airC: 20, wind: Infinity, wet: -3, cover: -2 },
  ]
  for (const f of bad) {
    for (const s of ['grass', 'soil', 'rock'] as const) {
      const v = replay(s, () => f, 600, 600)
      assert.ok(Number.isFinite(v), `${s}: ${v}`)
    }
  }
  const f = fixed(60)
  assert.equal(replay('rock', () => f, 500, Infinity), replay('rock', () => f, 500))
  assert.equal(replay('rock', () => f, 500, NaN), replay('rock', () => f, 500))
  assert.equal(replay('rock', () => f, 500, -30), 0)
  for (const m of [NaN, -55, 1e9]) assert.ok(Number.isFinite(excessAt('rock', m, 1)), `minute ${m}`)
  // A missing or broken number never gives a rise.
  assert.equal(plumeSpeed(NaN, 1.3, 20), 0)
  assert.equal(plumeSpeed(130, NaN, 20), 0)
  assert.equal(plumeSpeed(130, 1.3, NaN), 0)
  assert.equal(plumeSpeed(130, 1.3, -300), 0)
  const patches: Patch[] = [{ x: 0, y: 0, r: 10, surface: 'rock' }]
  assert.equal(riseAt(patches, { grass: 0, soil: 0, rock: 130 }, 20, 0, 0, 1.3, { x: NaN, y: 0 }), 0)
})

test('the almanac rise over rock is finite, never negative, and reaches seed fall speed on some summer day', () => {
  let best = 0
  for (let m = 0; m < 1440 * 6; m += 10) {
    const t = 172 * 1440 + m
    const w = plumeSpeed(heatFlux('rock', t, 1) - heatFlux('grass', t, 1), 1.3, forcingAt(t, 1).airC)
    assert.ok(Number.isFinite(w) && w >= 0)
    if (w > best) best = w
  }
  assert.ok(best > SEED_FALL && best < 1.2, `best rise ${best}`)
})

test('forcingAt reads the sun in degrees: high at midsummer noon, zero at midnight', () => {
  const noon = forcingAt(172 * 1440 + 12 * 60, 1)
  const midnight = forcingAt(172 * 1440, 1)
  assert.equal(midnight.sun, 0)
  // Clear sky ceiling at this sun height is under 880; full cloud leaves a quarter of it.
  assert.ok(noon.sun > 100 && noon.sun < 880, `noon sun ${noon.sun}`)
})
