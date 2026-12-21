import { test } from 'node:test'
import assert from 'node:assert/strict'
import { H, G_BODY } from '../src/physics/units'
import type { Vec } from '../src/physics/num'
import {
  HERO,
  KIN_FOLLOW,
  arriveSpeed,
  hopStart,
  hopStep,
  hopTime,
  slideMove,
  slopePace,
  stepWalker,
  windPace,
  type Vel,
  type WalkTune,
} from '../src/physics/walker'

const near = (a: number, b: number, tol: number, what = ''): void =>
  assert.ok(Math.abs(a - b) <= tol, `${what} got ${a}, wanted ${b} within ${tol}`)

/** Walk along x the way the game does: legs first, then the move. Returns the distance covered. */
function run(vel: Vel, wantAt: (i: number) => number, grip: number, steps: number, tune = HERO, pace = 1): number {
  let x = 0
  for (let i = 0; i < steps; i++) {
    stepWalker(vel, { x: wantAt(i), y: 0 }, tune, pace, grip, H)
    x += vel.vx * H
  }
  return x
}

test('the tunes are the declared ones', () => {
  assert.deepEqual(HERO, { top: 104, a0: 700, tau: 0.06 })
  assert.deepEqual(KIN_FOLLOW, { top: 170, a0: 1100, tau: 0.06 })
})

test('from rest on dry ground the hero reaches 95 percent of top speed in about a fifth of a second', () => {
  const vel = { vx: 0, vy: 0 }
  let t = 0
  while (vel.vx < 0.95 * HERO.top && t < 2) {
    stepWalker(vel, { x: 1, y: 0 }, HERO, 1, 1, H)
    t += H
  }
  assert.ok(t >= 0.15 && t <= 0.25, `took ${t} s`)
})

test('stopping from top speed takes about 8 units on dry ground and about 26 on frost', () => {
  const dry = run({ vx: HERO.top, vy: 0 }, () => 0, 1, 600)
  assert.ok(dry >= 7 && dry <= 8.5, `dry stop ${dry}`)
  const frost = run({ vx: HERO.top, vy: 0 }, () => 0, 0.3, 600)
  assert.ok(frost >= 24 && frost <= 28, `frost stop ${frost}`)
})

test('the push never exceeds what the ground allows', () => {
  for (const grip of [1, 0.3]) {
    const vel = { vx: 0, vy: 0 }
    for (let i = 0; i < 120; i++) {
      const before = { ...vel }
      // Turn hard a few times so that both speeding up and braking are covered.
      const a = Math.floor(i / 25) * 2.2
      stepWalker(vel, { x: Math.cos(a), y: Math.sin(a) }, HERO, 1, grip, H)
      const acc = Math.hypot(vel.vx - before.vx, vel.vy - before.vy) / H
      assert.ok(acc <= grip * HERO.a0 + 1e-6, `acceleration ${acc} at grip ${grip}`)
    }
  }
})

test('a want held for T seconds then let go covers 104 T units', () => {
  for (const T of [0.3, 1, 3]) {
    const held = Math.round(T / H)
    const dist = run({ vx: 0, vy: 0 }, (i) => (i < held ? 1 : 0), 1, held + 600)
    near(dist, HERO.top * T, 1.5, `held ${T} s`)
  }
})

test('speed never passes top times pace, and settles on it', () => {
  for (const tune of [HERO, KIN_FOLLOW]) {
    for (const pace of [0.6, 1, 1.08]) {
      for (const grip of [1, 0.3]) {
        const vel = { vx: 0, vy: 0 }
        for (let i = 0; i < 400; i++) {
          stepWalker(vel, { x: 0.6, y: 0.8 }, tune, pace, grip, H)
          assert.ok(Math.hypot(vel.vx, vel.vy) <= tune.top * pace + 1e-9)
        }
        near(Math.hypot(vel.vx, vel.vy), tune.top * pace, 1e-6, 'settled speed')
        near(vel.vx / vel.vy, 0.75, 1e-9, 'heading')
      }
    }
  }
})

test('a want longer than 1 is no faster, and a shorter want asks for less speed', () => {
  const long = { vx: 0, vy: 0 }
  const half = { vx: 0, vy: 0 }
  for (let i = 0; i < 300; i++) {
    stepWalker(long, { x: 3, y: 0 }, HERO, 1, 1, H)
    stepWalker(half, { x: 0.5, y: 0 }, HERO, 1, 1, H)
    assert.ok(long.vx <= HERO.top + 1e-9)
  }
  near(long.vx, HERO.top, 1e-6)
  near(half.vx, HERO.top / 2, 1e-6)
})

test('one long step never passes the wanted velocity, and no grip means no change', () => {
  const vel = { vx: -80, vy: 30 }
  stepWalker(vel, { x: 1, y: 0 }, HERO, 1, 1, 5)
  assert.ok(vel.vx <= HERO.top && vel.vx > HERO.top - 1e-6)
  near(vel.vy, 0, 1e-6)
  const ice = { vx: 50, vy: 0 }
  stepWalker(ice, { x: -1, y: 0 }, HERO, 1, 0, H)
  assert.deepEqual(ice, { vx: 50, vy: 0 })
  const still = { vx: 50, vy: 0 }
  stepWalker(still, { x: 1, y: 0 }, HERO, 1, 1, 0)
  assert.deepEqual(still, { vx: 50, vy: 0 })
})

test('stepWalker changes the velocity only', () => {
  const want = Object.freeze({ x: 0.3, y: -0.4 })
  const tune = Object.freeze({ ...HERO })
  stepWalker({ vx: 1, vy: 2 }, want, tune, 1, 1, H)
})

test("Tobler's slope pace", () => {
  near(slopePace(0), 1, 1e-12)
  near(slopePace(-0.05), 1.08, 1e-12, 'best grade is clamped')
  near(slopePace(-0.03), 1.08, 1e-12, 'clamp region')
  near(slopePace(0.05), 0.84, 0.01)
  near(slopePace(0.1), 0.7, 0.01)
  near(slopePace(-0.1), 1.0, 0.01)
  near(slopePace(-0.2), 0.7, 0.01)
  const steep = slopePace(0.3)
  assert.ok(steep >= 0.6 && steep <= 0.65)
  near(steep, 0.6, 0.01)
  near(slopePace(-0.5), 0.6, 1e-12)
  for (let g = -1; g <= 1; g += 0.01) {
    const p = slopePace(g)
    assert.ok(p >= 0.6 && p <= 1.08)
  }
})

test('headwind pace', () => {
  near(windPace(0), 1, 1e-12)
  near(windPace(7.5), 0.91, 0.01)
  near(windPace(20), 0.8, 1e-12)
  assert.ok(windPace(-10) <= 1.05 && windPace(-10) > 1)
  near(windPace(-30), 1.05, 1e-12)
  assert.ok(windPace(3) < 1 && windPace(3) > windPace(6))
})

/** Drive toward a spot `dist` away on x, asking for arriveSpeed each step, with the game's stop rule. */
function arrive(tune: WalkTune, grip: number, dist: number, stopRule: boolean): { x: number; max: number; v: number } {
  const vel = { vx: 0, vy: 0 }
  let x = 0
  let max = 0
  for (let i = 0; i < 1800; i++) {
    const d = dist - x
    if (stopRule && Math.abs(d) < 1.5 && Math.abs(vel.vx) < 20) break
    const s = arriveSpeed(Math.abs(d), tune, grip) / tune.top
    stepWalker(vel, { x: Math.sign(d) * s, y: 0 }, tune, 1, grip, H)
    x += vel.vx * H
    max = Math.max(max, x)
  }
  return { x, max, v: vel.vx }
}

test('arriveSpeed is zero on the spot, grows with distance and never passes top speed', () => {
  for (const tune of [HERO, KIN_FOLLOW]) {
    for (const grip of [1, 0.3]) {
      assert.equal(arriveSpeed(0, tune, grip), 0)
      assert.equal(arriveSpeed(-5, tune, grip), 0)
      let last = 0
      for (let d = 0; d <= 400; d += 0.25) {
        const s = arriveSpeed(d, tune, grip)
        assert.ok(s >= last - 1e-9 && s <= tune.top, `speed ${s} at ${d}`)
        // Never more than the plain braking curve for this grip.
        assert.ok(s <= Math.sqrt(2 * grip * tune.a0 * d) + 1e-9)
        last = s
      }
      assert.equal(arriveSpeed(400, tune, grip), tune.top)
    }
  }
  assert.ok(arriveSpeed(20, HERO, 0.3) < arriveSpeed(20, HERO, 1))
})

test('driving at arriveSpeed stops on the spot with no overshoot, on dry ground and on frost', () => {
  for (const tune of [HERO, KIN_FOLLOW]) {
    for (const grip of [1, 0.3]) {
      for (const dist of [3, 12, 40, 300]) {
        const what = `top ${tune.top} grip ${grip} dist ${dist}`
        const stopped = arrive(tune, grip, dist, true)
        assert.ok(stopped.max <= dist + 1e-6, `${what}: ran past to ${stopped.max}`)
        near(stopped.x, dist, 1.5, what)
        assert.ok(Math.abs(stopped.v) < 20, `${what}: still moving at ${stopped.v}`)
        // With no stop rule at all it still settles on the spot and never passes it.
        const free = arrive(tune, grip, dist, false)
        assert.ok(free.max <= dist + 1e-6, `${what}: ran past to ${free.max}`)
        near(free.x, dist, 0.01, what)
      }
    }
  }
})

test('a long walk to a spot spends most of the way at top speed', () => {
  const vel = { vx: 0, vy: 0 }
  let x = 0
  let t = 0
  while (300 - x >= 1.5 && t < 20) {
    stepWalker(vel, { x: arriveSpeed(300 - x, HERO, 1) / HERO.top, y: 0 }, HERO, 1, 1, H)
    x += vel.vx * H
    t += H
  }
  assert.ok(t < 300 / HERO.top + 0.5, `took ${t} s`)
})

test('slideMove moves freely in the open', () => {
  const pos: Vec = { x: 1, y: 2 }
  const vel = { vx: 60, vy: -30 }
  assert.equal(slideMove(pos, vel, 0.5, () => true), false)
  assert.deepEqual(pos, { x: 31, y: -13 })
  assert.deepEqual(vel, { vx: 60, vy: -30 })
})

test('slideMove slides along a wall and zeroes the blocked part', () => {
  // A wall across the south: nothing may go past y = 10.
  const north = (_x: number, y: number): boolean => y <= 10
  const pos: Vec = { x: 0, y: 9.9 }
  const vel = { vx: 60, vy: 60 }
  assert.equal(slideMove(pos, vel, H, north), false)
  assert.deepEqual(pos, { x: 1, y: 9.9 })
  assert.deepEqual(vel, { vx: 60, vy: 0 })
  // A wall to the east: x only is blocked, so it slides along y.
  const west = (x: number): boolean => x <= 10
  const p2: Vec = { x: 9.9, y: 0 }
  const v2 = { vx: 60, vy: -60 }
  assert.equal(slideMove(p2, v2, H, west), false)
  assert.deepEqual(p2, { x: 9.9, y: -1 })
  assert.deepEqual(v2, { vx: 0, vy: -60 })
})

test('slideMove reports a full block and stops the body', () => {
  const pos: Vec = { x: 5, y: 5 }
  const vel = { vx: 60, vy: 60 }
  assert.equal(slideMove(pos, vel, H, (x, y) => x === 5 && y === 5), true)
  assert.deepEqual(pos, { x: 5, y: 5 })
  assert.deepEqual(vel, { vx: 0, vy: 0 })
  // Running straight into a wall is a full block too.
  const p2: Vec = { x: 9.9, y: 0 }
  const v2 = { vx: 60, vy: 0 }
  assert.equal(slideMove(p2, v2, H, (x) => x <= 10), true)
  assert.deepEqual(p2, { x: 9.9, y: 0 })
  assert.deepEqual(v2, { vx: 0, vy: 0 })
})

test('hops are ballistic under body gravity', () => {
  near(hopTime(15), 0.45, 0.01)
  near(hopStart(15), Math.sqrt(2 * G_BODY * 15), 1e-12)
  near(hopTime(15), (2 * hopStart(15)) / G_BODY, 1e-12)
  for (const apex of [4, 15, 40]) {
    const hp = { z: 0, vz: hopStart(apex) }
    let peak = 0
    let t = 0
    let landed = false
    while (!landed && t < 5) {
      landed = hopStep(hp, H)
      t += H
      peak = Math.max(peak, hp.z)
      assert.ok(hp.z >= 0)
    }
    assert.ok(landed)
    near(peak, apex, 0.5, `apex ${apex}`)
    assert.ok(t >= hopTime(apex) - 1e-9 && t <= hopTime(apex) + H + 1e-9, `flight ${t} s`)
    assert.deepEqual(hp, { z: 0, vz: 0 })
  }
})
