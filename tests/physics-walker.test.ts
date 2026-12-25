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
  routeWant,
  slideMove,
  slopePace,
  followWant,
  HILL_FELT,
  stepWalker,
  windPace,
  type Vel,
  type WalkTune,
} from '../src/physics/walker'

const near = (a: number, b: number, tol: number, what = ''): void =>
  assert.ok(Math.abs(a - b) <= tol, `${what} got ${a}, wanted ${b} within ${tol}`)

/** Walk along x the way the game does: legs first, then the move. Returns the distance covered. */
function run(
  vel: Vel,
  wantAt: (i: number) => number,
  grip: number,
  steps: number,
  tune = HERO,
  pace = 1,
): number {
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
  const vel = { vx: 1, vy: 2 }
  stepWalker(vel, want, tune, 1, 1, H)
  assert.deepEqual(want, { x: 0.3, y: -0.4 })
  assert.deepEqual(tune, HERO)
  assert.deepEqual(Object.keys(vel), ['vx', 'vy'])
  assert.ok(vel.vx !== 1 && vel.vy !== 2)
})

test("Tobler's slope pace", () => {
  near(slopePace(0), 1, 1e-12)
  // CHANGED on purpose: the legs feel a quarter of a drawn slope and never go below 0.8. The valley's hills are drawn
  // so steep that at full strength the northern third of the map was all one slog, down as well as up.
  const felt = (g: number) => Math.exp(-3.5 * Math.abs(g * HILL_FELT + 0.05)) / Math.exp(-0.175)
  for (const g of [0.05, 0.1, 0.2, -0.4, -0.5]) near(slopePace(g), felt(g), 1e-12)
  assert.ok(slopePace(0.1) < 0.95 && slopePace(0.2) < slopePace(0.1), 'uphill is slower going')
  near(slopePace(-0.2), 1.12, 1e-12, 'a gentle way down is clearly quicker')
  near(slopePace(0.5), 0.8, 1e-12, 'and the steepest climb is still a walk')
  // The middle slope of the ground north of the meadow is 0.39: down it no slower than on the flat.
  assert.ok(slopePace(-0.39) >= 1, 'an ordinary northern way down: ' + slopePace(-0.39))
  assert.ok(slopePace(-0.9) < 1, 'only a very steep one holds the hero back')
  for (let g = -1; g <= 1; g += 0.01) {
    const p = slopePace(g)
    assert.ok(p >= 0.8 && p <= 1.12)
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
function arrive(
  tune: WalkTune,
  grip: number,
  dist: number,
  stopRule: boolean,
): { x: number; max: number; v: number } {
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
  assert.equal(
    slideMove(pos, vel, 0.5, () => true),
    false,
  )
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
  assert.equal(
    slideMove(pos, vel, H, (x, y) => x === 5 && y === 5),
    true,
  )
  assert.deepEqual(pos, { x: 5, y: 5 })
  assert.deepEqual(vel, { vx: 0, vy: 0 })
  // Running straight into a wall is a full block too.
  const p2: Vec = { x: 9.9, y: 0 }
  const v2 = { vx: 60, vy: 0 }
  assert.equal(
    slideMove(p2, v2, H, (x) => x <= 10),
    true,
  )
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

test('two half steps of the legs equal one whole step, also across the grip limit and while turning', () => {
  // The step is the exact answer for a steady want, so it must not depend on how the time is cut up.
  for (const tune of [HERO, KIN_FOLLOW]) {
    for (const grip of [1, 0.7, 0.3]) {
      for (const start of [
        { vx: 0, vy: 0 },
        { vx: tune.top, vy: 0 },
        { vx: -60, vy: 45 },
        { vx: 30, vy: -20 },
      ]) {
        const whole = { ...start }
        const halves = { ...start }
        const tenths = { ...start }
        for (let i = 0; i < 30; i++) {
          const want = { x: 0.6, y: 0.8 }
          stepWalker(whole, want, tune, 1, grip, H)
          stepWalker(halves, want, tune, 1, grip, H / 2)
          stepWalker(halves, want, tune, 1, grip, H / 2)
          for (let k = 0; k < 10; k++) stepWalker(tenths, want, tune, 1, grip, H / 10)
          near(halves.vx, whole.vx, 1e-9, 'half steps vx')
          near(halves.vy, whole.vy, 1e-9, 'half steps vy')
          near(tenths.vx, whole.vx, 1e-9, 'tenth steps vx')
          near(tenths.vy, whole.vy, 1e-9, 'tenth steps vy')
        }
      }
    }
  }
})

test('one step matches the law written out: limit push, then relaxing', () => {
  // From rest the gap is 104, the edge is a0 * tau = 42, so the first step is all at the limit.
  const v = { vx: 0, vy: 0 }
  stepWalker(v, { x: 1, y: 0 }, HERO, 1, 1, H)
  near(v.vx, 700 * H, 1e-12)
  // Inside the edge it is the plain relaxation.
  const w = { vx: 84, vy: 0 }
  stepWalker(w, { x: 1, y: 0 }, HERO, 1, 1, H)
  near(w.vx, 104 - 20 * Math.exp(-H / 0.06), 1e-12)
  // Braking at the limit takes speed off at the same rate, and frost gives 0.3 of it.
  const b = { vx: 104, vy: 0 }
  stepWalker(b, { x: 0, y: 0 }, HERO, 1, 0.3, H)
  near(b.vx, 104 - 210 * H, 1e-12)
  // A sideways want turns the push toward the wanted velocity, not along an axis.
  const t = { vx: 104, vy: 0 }
  stepWalker(t, { x: 0, y: 1 }, HERO, 1, 1, H)
  near(Math.hypot(t.vx - 104, t.vy), 700 * H, 1e-9)
  near(t.vx - 104, -t.vy, 1e-9)
})

test('a want or pace that is not a number leaves the velocity alone', () => {
  const v = { vx: 12, vy: -3 }
  stepWalker(v, { x: NaN, y: 0 }, HERO, 1, 1, H)
  stepWalker(v, { x: 1, y: 0 }, HERO, NaN, 1, H)
  stepWalker(v, { x: 1, y: 0 }, HERO, 1, 1, NaN)
  assert.deepEqual(v, { vx: 12, vy: -3 })
  // A pace below zero is no speed at all, never a walk backwards.
  const back = { vx: 0, vy: 0 }
  for (let i = 0; i < 60; i++) stepWalker(back, { x: 1, y: 0 }, HERO, -2, 1, H)
  assert.deepEqual(back, { vx: 0, vy: 0 })
})

test('the plain braking curve would run past the spot, which is why arriveSpeed allows for the lag', () => {
  // This pins the reason arriveSpeed is not sqrt(2 a d): the legs answer late by tau.
  const vel = { vx: 0, vy: 0 }
  let x = 0
  let max = 0
  for (let i = 0; i < 1800; i++) {
    const d = 300 - x
    const s = Math.min(HERO.top, Math.sqrt(2 * HERO.a0 * Math.abs(d))) / HERO.top
    stepWalker(vel, { x: Math.sign(d) * s, y: 0 }, HERO, 1, 1, H)
    x += vel.vx * H
    max = Math.max(max, x)
  }
  assert.ok(max > 300 + 2, `plain curve ran past by ${max - 300}`)
})

test('arriving on a slope or in wind: dividing by the pace keeps the stop clean in two dimensions', () => {
  for (const tune of [HERO, KIN_FOLLOW]) {
    for (const grip of [1, 0.7, 0.45, 0.3]) {
      for (const pace of [0.6, 0.85, 1.08]) {
        const goal = { x: 180, y: -240 }
        const pos = { x: 0, y: 0 }
        const vel = { vx: 0, vy: 0 }
        let closest = Infinity
        let past = 0
        let top = 0
        for (let i = 0; i < 2400; i++) {
          const dx = goal.x - pos.x
          const dy = goal.y - pos.y
          const d = Math.hypot(dx, dy)
          const s = d > 0 ? Math.min(1, arriveSpeed(d, tune, grip) / (tune.top * pace)) / d : 0
          stepWalker(vel, { x: dx * s, y: dy * s }, tune, pace, grip, H)
          pos.x += vel.vx * H
          pos.y += vel.vy * H
          top = Math.max(top, Math.hypot(vel.vx, vel.vy))
          closest = Math.min(closest, d)
          // How far beyond the goal along the line of approach (0.6, -0.8).
          past = Math.max(past, (pos.x - goal.x) * 0.6 + (pos.y - goal.y) * -0.8)
        }
        const what = `top ${tune.top} grip ${grip} pace ${pace}`
        assert.ok(past <= 1e-6, `${what}: ran past by ${past}`)
        near(Math.hypot(pos.x - goal.x, pos.y - goal.y), 0, 0.01, what)
        // arriveSpeed is capped at the flat top speed, so a walk to a spot gets no extra speed from a downhill.
        near(top, tune.top * Math.min(1, pace), 1e-6, `${what}: cruise speed`)
      }
    }
  }
})

test('arriveSpeed is continuous where its two parts meet and is the lagged braking curve far out', () => {
  for (const tune of [HERO, KIN_FOLLOW]) {
    for (const grip of [1, 0.3]) {
      const a = grip * tune.a0
      const meet = 4 * a * tune.tau * tune.tau
      near(arriveSpeed(meet - 1e-9, tune, grip), arriveSpeed(meet + 1e-9, tune, grip), 1e-6)
      near(arriveSpeed(meet, tune, grip), a * tune.tau, 1e-9)
      // Far out (and under top speed) the body, running a * tau above the ask, is on v^2 = 2 a (d - 2 a tau^2).
      const d = meet * 1.5
      const body = arriveSpeed(d, tune, grip) + a * tune.tau
      near(body * body, 2 * a * (d - 2 * a * tune.tau * tune.tau), 1e-6)
    }
  }
})

test('a hop takes the same path whatever the step, and follows the parabola', () => {
  for (const apex of [4, 15, 40]) {
    const v0 = hopStart(apex)
    const a = { z: 0, vz: v0 }
    const b = { z: 0, vz: v0 }
    // Stop a few steps short of the ground so both are still in the air.
    const steps = Math.floor(hopTime(apex) / H) - 2
    for (let i = 1; i <= steps; i++) {
      assert.equal(hopStep(a, H), false)
      assert.equal(hopStep(b, H / 2), false)
      assert.equal(hopStep(b, H / 2), false)
      const t = i * H
      near(a.z, v0 * t - 0.5 * G_BODY * t * t, 1e-9, 'height')
      near(a.vz, v0 - G_BODY * t, 1e-9, 'speed')
      near(b.z, a.z, 1e-9, 'half steps')
    }
  }
  // A body at rest on the ground stays there.
  const rest = { z: 0, vz: 0 }
  assert.equal(hopStep(rest, H), true)
  assert.deepEqual(rest, { z: 0, vz: 0 })
})

test('slideMove tries the whole move first, then x, then y, and never leaves a body in a wall', () => {
  // An outside corner: only the cell straight along x is open.
  const asked: string[] = []
  const pos: Vec = { x: 0, y: 0 }
  const vel = { vx: 60, vy: 60 }
  const free = (x: number, y: number): boolean => {
    asked.push(`${x},${y}`)
    return y === 0
  }
  assert.equal(slideMove(pos, vel, 0.1, free), false)
  assert.deepEqual(asked, ['6,6', '6,0'])
  assert.deepEqual(pos, { x: 6, y: 0 })
  assert.deepEqual(vel, { vx: 60, vy: 0 })
  // Walking along a wall for a second: the body ends on open ground every step.
  const open = (x: number, y: number): boolean => y <= 10 && x <= 50
  const p: Vec = { x: 0, y: 9 }
  const v = { vx: 104, vy: 0 }
  for (let i = 0; i < 60; i++) {
    v.vy = 80
    slideMove(p, v, H, open)
    assert.ok(open(p.x, p.y), `in the wall at ${p.x}, ${p.y}`)
  }
  // The step toward the wall never fits, so the body keeps its distance from it and runs on to the corner.
  assert.ok(p.x > 48 && p.x <= 50, `x ${p.x}`)
  assert.equal(p.y, 9)
  // A body that is not moving is not blocked.
  const still: Vec = { x: 3, y: 3 }
  assert.equal(
    slideMove(still, { vx: 0, vy: 0 }, H, () => true),
    false,
  )
  assert.deepEqual(still, { x: 3, y: 3 })
})

// ---- following a route ----

/** A route of points 4 units apart, as the game's path finder makes them: `legs` are [dx, dy, count] in cells. */
function routeOf(legs: [number, number, number][]): Vec[] {
  const out: Vec[] = []
  let x = 0
  let y = 0
  for (const [dx, dy, n] of legs)
    for (let i = 0; i < n; i++) {
      x += dx * 4
      y += dy * 4
      out.push({ x, y })
    }
  return out
}

/** How far `p` is from the line through the route's points (starting at the origin). */
function offRoute(p: Vec, line: Vec[]): number {
  let best = Infinity
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1]
    const b = line[i]
    const vx = b.x - a.x
    const vy = b.y - a.y
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / (vx * vx + vy * vy)))
    best = Math.min(best, Math.hypot(p.x - a.x - vx * t, p.y - a.y - vy * t))
  }
  return best
}

/** Walks a route the way the game does, inside a corridor `wall` units either side of it. */
function follow(legs: [number, number, number][], grip: number, pace = 1, wall = 6) {
  const whole = routeOf(legs)
  const line = [{ x: 0, y: 0 }, ...whole]
  const route = whole.map((p) => ({ ...p }))
  const pos: Vec = { x: 0, y: 0 }
  const vel: Vel = { vx: 0, vy: 0 }
  let length = 0
  for (let i = 1; i < line.length; i++)
    length += Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y)
  let steps = 0
  let off = 0
  let bumps = 0
  let fastest = 0
  while (route.length && steps < 60 * 60) {
    const want = routeWant(pos, vel, route, HERO, pace, grip)
    assert.ok(Math.hypot(want.x, want.y) <= 1 + 1e-9, 'the want is never longer than 1')
    stepWalker(vel, want, HERO, pace, grip, H)
    const vx = vel.vx
    const vy = vel.vy
    slideMove(pos, vel, H, (x, y) => offRoute({ x, y }, line) <= wall)
    if (vx !== vel.vx || vy !== vel.vy) bumps++
    off = Math.max(off, offRoute(pos, line))
    fastest = Math.max(fastest, Math.hypot(vel.vx, vel.vy))
    steps++
  }
  const end = whole[whole.length - 1]
  return {
    done: route.length === 0,
    time: steps * H,
    ideal: length / (HERO.top * Math.min(1, pace)),
    off,
    bumps,
    fastest,
    miss: Math.hypot(pos.x - end.x, pos.y - end.y),
    vel,
  }
}

const SHAPES: Record<string, [number, number, number][]> = {
  straight: [[1, 0, 40]],
  corner: [
    [1, 0, 30],
    [0, 1, 30],
  ],
  hairpin: [
    [1, 0, 30],
    [0, 1, 4],
    [-1, 0, 30],
  ],
  slant: [
    [1, 0, 20],
    [1, 1, 20],
    [1, 0, 10],
  ],
  stairs: Array.from({ length: 40 }, (_, i): [number, number, number] => [1, i % 2, 1]),
}

test('a route is walked to its end at any grip: on the spot, at rest, without touching the sides', () => {
  for (const [name, legs] of Object.entries(SHAPES))
    for (const grip of [1, 0.7, 0.3])
      for (const pace of [0.6, 1, 1.08]) {
        const r = follow(legs, grip, pace)
        const what = `${name} at grip ${grip} and pace ${pace}: ${JSON.stringify(r)}`
        assert.ok(r.done, 'the walk ends, ' + what)
        assert.ok(r.miss <= 1.5, 'within 1.5 units of the last point, ' + what)
        assert.deepEqual(r.vel, { vx: 0, vy: 0 }, 'standing still, ' + what)
        assert.equal(r.bumps, 0, 'it never runs into the side of a 12 unit wide way, ' + what)
        assert.ok(r.off <= 5, 'and stays within 5 units of the route, ' + what)
        assert.ok(
          r.fastest <= HERO.top * Math.max(1, pace) + 1e-6,
          'never faster than its top speed, ' + what,
        )
      }
})

test('bends cost little time on dry ground, and frost slows a walker for them instead of sliding it wide', () => {
  // Dry: a straight walk loses only the start and the stop; one right angle costs well under half a second.
  const flat = follow(SHAPES.straight, 1)
  assert.ok(flat.time - flat.ideal < 0.35, `straight and dry: ${flat.time} against ${flat.ideal}`)
  const dry = follow(SHAPES.corner, 1)
  assert.ok(dry.time - dry.ideal < 0.5, `one corner, dry: ${dry.time} against ${dry.ideal}`)
  // The path finder's stair steps (one across, one on the slant) are not bends: a dry walker keeps its pace.
  const stairs = follow(SHAPES.stairs, 1)
  assert.ok(stairs.time - stairs.ideal < 0.35, `stairs, dry: ${stairs.time} against ${stairs.ideal}`)
  // Frost: the same corner takes longer than on dry ground (it has to be taken slowly), but not much more
  // than a second longer, and with no walls at all the walker still holds the line.
  const frost = follow(SHAPES.corner, 0.3)
  assert.ok(
    frost.time > dry.time + 0.3,
    `frost is slower round the corner: ${frost.time} against ${dry.time}`,
  )
  assert.ok(frost.time - frost.ideal < 1.4, `but not lost: ${frost.time} against ${frost.ideal}`)
  const open = follow(SHAPES.corner, 0.3, 1, Infinity)
  assert.ok(open.off <= 5, `on open frost it stays within 5 units of the route (${open.off})`)
  assert.ok(open.time - open.ideal < 1.4, `and takes no longer (${open.time} against ${open.ideal})`)
})

test('routeWant drops the points behind it, stops on the last one, and asks nothing of an empty route', () => {
  const vel: Vel = { vx: 0, vy: 0 }
  assert.deepEqual(routeWant({ x: 0, y: 0 }, vel, [], HERO, 1, 1), { x: 0, y: 0 })
  // Reached (within 3 units) and passed (behind, within 7) points go; the one still ahead is headed for.
  const route: Vec[] = [
    { x: 2, y: 0 },
    { x: 6, y: 0 },
    { x: 10, y: 0 },
    { x: 60, y: 0 },
  ]
  const want = routeWant({ x: 7, y: 1 }, vel, route, HERO, 1, 1)
  assert.deepEqual(route, [
    { x: 10, y: 0 },
    { x: 60, y: 0 },
  ])
  assert.ok(want.x > 0.5 && want.y < 0, 'it heads for the next point ahead: ' + JSON.stringify(want))
  // Far from the end on a straight way it asks for full speed, whatever the pace.
  for (const pace of [0.6, 1, 1.08]) {
    const far = routeWant({ x: 0, y: 0 }, vel, routeOf([[1, 0, 60]]), HERO, pace, 1)
    near(Math.hypot(far.x, far.y), Math.min(1, 1 / pace), 1e-9, 'full speed at pace ' + pace)
  }
  // A zero pace or a zero grip asks for nothing and does not divide by zero.
  for (const [pace, grip] of [
    [0, 1],
    [1, 0],
  ]) {
    const none = routeWant({ x: 0, y: 0 }, vel, routeOf([[1, 0, 60]]), HERO, pace, grip)
    assert.ok(Number.isFinite(none.x) && Number.isFinite(none.y), 'finite at pace ' + pace + ' grip ' + grip)
  }
  // On the last point but still fast: not stopped yet. Slow: stopped, the route emptied, the speed zeroed.
  const last: Vec[] = [{ x: 1, y: 0 }]
  const fast: Vel = { vx: 30, vy: 0 }
  routeWant({ x: 0, y: 0 }, fast, last, HERO, 1, 1)
  assert.equal(last.length, 1)
  assert.equal(fast.vx, 30)
  const slow: Vel = { vx: 10, vy: 0 }
  assert.deepEqual(routeWant({ x: 0, y: 0 }, slow, last, HERO, 1, 1), { x: 0, y: 0 })
  assert.equal(last.length, 0)
  assert.deepEqual(slow, { vx: 0, vy: 0 })
})

test('a follower keeps its distance behind a walking hero and does not trail far off it', () => {
  // It used to ask only for the speed that closes the gap, and so ran 51 units behind a walking hero, not 32.
  for (const grip of [1, 0.7, 0.45]) {
    const pos = { x: 0, y: 0 },
      vel = { vx: 0, vy: 0 },
      lead = { x: 32, y: 0 }
    const go = (vx: number, seconds: number) => {
      let most = 0,
        least = Infinity
      for (let i = 0; i < seconds * 60; i++) {
        lead.x += vx * H
        stepWalker(vel, followWant(pos, lead, { vx, vy: 0 }, 32, KIN_FOLLOW, grip), KIN_FOLLOW, 1, grip, H)
        pos.x += vel.vx * H
        pos.y += vel.vy * H
        most = Math.max(most, lead.x - pos.x)
        least = Math.min(least, lead.x - pos.x)
      }
      return { gap: lead.x - pos.x, most, least }
    }
    const walk = go(HERO.top, 4)
    near(walk.gap, 32, 3, `grip ${grip}: the gap while walking`)
    // The hero stops: the follower stops behind it and does not run into it.
    const stop = go(0, 2)
    assert.ok(stop.least > 16, `grip ${grip}: it stops short of the hero (${stop.least.toFixed(1)})`)
    assert.ok(Math.hypot(vel.vx, vel.vy) < 0.5, 'and it stands still')
    // The hero turns and walks back through it: it is not chased off.
    const before = pos.x
    go(-HERO.top, 0.3)
    assert.ok(pos.x >= before - 1, 'a hero that comes toward it is let come')
  }
})
