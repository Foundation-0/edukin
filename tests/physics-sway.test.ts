import { test } from 'node:test'
import assert from 'node:assert/strict'
import { newGame } from '../src/game'
import { skyAt } from '../src/living/almanac'
import { specimensOf } from '../src/living/specimens'
import { freshLiving } from '../src/living/state'
import { restorePlay } from '../src/play/save'
import { createPlayView, type PlayEnv, type PlayHooks } from '../src/play/view'
import { STALK, numbers } from '../src/play/seeds'
import { eventLog } from '../src/physics/log'
import { AIR, H } from '../src/physics/units'
import { bridges, onBridge, river, water } from '../src/land'
import { springStep } from '../src/physics/num'
import { SWAY_CAP, SWAY_GAIN, SWAY_ZETA, staticLean, swayHz, swayPool } from '../src/physics/sway'
import { profile } from '../src/physics/air'
import { windAt } from '../src/play/wind'
import { CAM_OMEGA, camOf, camSnap, camStep } from '../src/physics/camera'

test('the sway constants are the declared ones', () => {
  assert.equal(SWAY_CAP, 256)
  assert.equal(SWAY_ZETA, 0.25)
  // Twice what it was, because the push now levels off as the wind grows.
  assert.equal(SWAY_GAIN, 0.12)
  assert.equal(CAM_OMEGA, 14)
})

test('staticLean is odd in the wind along the screen and stays within 3 pixels', () => {
  for (const wx of [0, 0.5, 2, 5, 12, 40]) {
    for (const limber of [0, 0.4, 1, 1.5]) {
      const mag = Math.hypot(wx, 3)
      const lean = staticLean(wx, mag, limber)
      // Adding zero turns a minus zero into zero, so that the two sides compare as equal.
      assert.equal(staticLean(-wx, mag, limber) + 0, -lean + 0)
      assert.ok(lean >= 0 && lean <= 3)
    }
  }
  assert.ok(Math.abs(staticLean(100, 100, 1.5) - 3) < 1e-6)
  assert.ok(Math.abs(staticLean(-100, 100, 1.5) + 3) < 1e-6)
})

// It used to be the square law at every wind, cut off at 3 pixels. In the wind of an ordinary afternoon that
// pressed every flower to the stop and held it there, still, just when the air was at its liveliest.
test('the lean grows with the square of a light wind and more slowly as plants fold in a strong one', () => {
  const lean = (u: number): number => staticLean(u, u, 1)
  const power = (u: number): number => Math.log(lean(u * 1.01) / lean(u)) / Math.log(1.01)
  assert.ok(power(0.1) > 1.9 && power(0.1) <= 2)
  let last = 2
  for (const u of [0.5, 1, 2.6, 5, 8.7, 13, 20]) {
    assert.ok(power(u) < last && power(u) > 0, `power ${power(u)} at ${u} m/s`)
    last = power(u)
  }
  assert.ok(power(10) < 1)
  // Every bit more wind still bends it more.
  for (let u = 0; u < 20; u += 0.5) assert.ok(lean(u + 0.5) > lean(u))
})

test('plants toss in every wind of the valley: they are never held flat, and a gust can be seen', () => {
  // The winds between the quietest dry hours and the strongest, on stiff, middling and floppy plants.
  for (const windSpeed of [5, 8.7, 10.8, 13])
    for (const limber of [0.45, 1, 1.3]) {
      let atStop = 0
      let n = 0
      let moves = 0
      for (let k = 0; k < 4; k++) {
        const pool = swayPool()
        const at = (t: number): number => {
          const w = windAt({ windFrom: 270, windSpeed }, 137 * k, 71 * k, t)
          const p = profile(9 / AIR)
          return staticLean(w.x * p, Math.hypot(w.x, w.y) * p, limber)
        }
        let px = Math.round(at(0))
        pool.read('p', at(0), 0)
        for (let t = H; t < 60; t += H) {
          pool.step(H, t, () => at(t), () => swayHz(limber))
          const x = pool.read('p', 0, t)
          n++
          if (Math.abs(x) > 2.95) atStop++
          if (Math.round(x) !== px) moves++
          px = Math.round(x)
        }
      }
      const told = `${windSpeed} m/s, limber ${limber}`
      assert.ok(atStop < 0.02 * n, `${told}: at the stop ${Math.round((100 * atStop) / n)}% of the time`)
      // Four minutes in all: at least every ten seconds it is seen to move by a whole pixel.
      assert.ok(moves >= 24, `${told}: moved ${moves} times`)
    }
})

test('stiff plants sway faster than floppy ones', () => {
  assert.ok(Math.abs(swayHz(0) - 2.6) < 1e-12)
  assert.ok(Math.abs(swayHz(1.5) - 1.2) < 1e-12)
  assert.ok(Math.abs(swayHz(0.75) - 1.9) < 1e-12)
  assert.ok(Math.abs(swayHz(9) - 1.2) < 1e-12)
  assert.ok(Math.abs(swayHz(-1) - 2.6) < 1e-12)
  assert.ok(swayHz(0.3) > swayHz(1))
})

test('a plant with no spring reads as its steady lean, and reading twice gives the same answer', () => {
  const pool = swayPool()
  assert.equal(pool.size(), 0)
  assert.equal(pool.read('fern', 1.25, 0), 1.25)
  assert.equal(pool.size(), 1)
  // The wind has changed, but no step has run: the spring has not moved.
  assert.equal(pool.read('fern', 2.5, 0), 1.25)
  assert.equal(pool.read('fern', -1, 0.5), 1.25)
  pool.step(H, H, () => 2.5, () => 2)
  const a = pool.read('fern', 2.5, H)
  const b = pool.read('fern', 2.5, H)
  assert.equal(a, b)
  assert.ok(a > 1.25 && a < 2.5)
  assert.equal(pool.size(), 1)
})

test('a new wind makes a plant bend, swing past and settle', () => {
  const pool = swayPool()
  pool.read('reed', 0, 0)
  let peak = 0
  let t = 0
  for (let i = 0; i < 360; i++) {
    t += H
    pool.step(H, t, () => 1.5, () => swayHz(1))
    peak = Math.max(peak, pool.read('reed', 1.5, t))
  }
  assert.ok(peak > 1.8 && peak <= 3, `peak ${peak}`)
  assert.ok(Math.abs(pool.read('reed', 1.5, t) - 1.5) < 0.02)
})

test('a kick rings and dies away within four seconds', () => {
  const pool = swayPool()
  pool.read('reed', 0, 0)
  pool.kick('reed', 20)
  pool.kick('nobody', 20)
  assert.equal(pool.size(), 1)
  let flips = 0
  let last = 0
  let peak = 0
  let t = 0
  let quietFrom = Infinity
  for (let i = 0; i < 300; i++) {
    t += H
    pool.step(H, t, () => 0, () => swayHz(1))
    const x = pool.read('reed', 0, t)
    assert.ok(x >= -3 && x <= 3)
    if (last !== 0 && x !== 0 && Math.sign(x) !== Math.sign(last)) flips++
    if (x !== 0) last = x
    peak = Math.max(peak, Math.abs(x))
    if (Math.abs(x) >= 0.05) quietFrom = Infinity
    else if (quietFrom === Infinity) quietFrom = t
  }
  assert.ok(peak > 0.5, `peak ${peak}`)
  assert.ok(flips >= 2, `changed sign ${flips} times`)
  assert.ok(quietFrom <= 4, `quiet from ${quietFrom} s`)
})

test('a spring is held within 3 pixels however hard it is kicked', () => {
  const pool = swayPool()
  pool.read('reed', 0, 0)
  pool.kick('reed', 5000)
  let t = 0
  for (let i = 0; i < 120; i++) {
    t += H
    pool.step(H, t, () => 0, () => 1.5)
    const x = pool.read('reed', 0, t)
    assert.ok(x >= -3 && x <= 3)
  }
})

test('the pool never holds more than 256 springs, and plants past that read as their steady lean', () => {
  const pool = swayPool()
  for (let i = 0; i < 400; i++) assert.equal(pool.read(`p${i}`, i / 400, 0), i / 400)
  assert.equal(pool.size(), SWAY_CAP)
  pool.step(H, H, () => 2, () => 1.5)
  assert.equal(pool.size(), SWAY_CAP)
  // A plant inside the cap has moved toward the new lean. One outside reads whatever lean it is given.
  assert.ok(pool.read('p10', 2, H) > 10 / 400)
  assert.equal(pool.read('p300', 2, H), 2)
  assert.equal(pool.read('p300', -1.5, H), -1.5)
  pool.kick('p300', 50)
  assert.equal(pool.size(), SWAY_CAP)
})

test('a spring nobody reads is dropped after two seconds, and so is one whose plant is gone', () => {
  const pool = swayPool()
  pool.read('seen', 0, 0)
  pool.read('unseen', 0, 0)
  pool.read('gone', 0, 0)
  let t = 0
  for (let i = 0; i < 60; i++) {
    t += H
    pool.step(H, t, (id) => (id === 'gone' && t > 0.5 ? undefined : 1), () => 1.5)
    pool.read('seen', 1, t)
  }
  // One second in: the unread spring is still kept, the one with no plant is not.
  assert.equal(pool.size(), 2)
  for (let i = 0; i < 90; i++) {
    t += H
    pool.step(H, t, () => 1, () => 1.5)
    pool.read('seen', 1, t)
  }
  assert.equal(pool.size(), 1)
  // The dropped plant starts again from its steady lean.
  assert.equal(pool.read('unseen', 0.7, t), 0.7)
  assert.equal(pool.size(), 2)
  assert.ok(Math.abs(pool.read('seen', 1, t) - 1) < 0.2)
})

test('the camera closes on a fixed target within 0.6 s and never passes it', () => {
  const cam = camOf({ x: 10, y: -20 })
  const target = { x: 210, y: 130 }
  let at = { x: 10, y: -20 }
  for (let i = 0; i < 120; i++) {
    const next = camStep(cam, target, H)
    assert.ok(next.x >= at.x && next.x <= target.x, `x ${next.x}`)
    assert.ok(next.y >= at.y && next.y <= target.y, `y ${next.y}`)
    at = next
    if (i === 35) assert.ok(Math.hypot(at.x - target.x, at.y - target.y) < 1, `after 0.6 s at ${at.x}, ${at.y}`)
  }
  assert.deepEqual(at, { x: cam.x.x, y: cam.y.x })
})

test('the camera trails a running hero by about 15 units', () => {
  const cam = camOf({ x: 0, y: 0 })
  let x = 0
  for (let i = 0; i < 300; i++) {
    x += 104 * H
    camStep(cam, { x, y: 0 }, H)
  }
  const lag = x - cam.x.x
  assert.ok(lag > 12 && lag < 17, `lag ${lag}`)
})

test('camSnap lands exactly and at rest', () => {
  const cam = camOf({ x: 0, y: 0 })
  camStep(cam, { x: 500, y: 300 }, H)
  camStep(cam, { x: 500, y: 300 }, H)
  assert.ok(cam.x.v !== 0)
  camSnap(cam, { x: -42.5, y: 7.25 })
  assert.deepEqual(cam, { x: { x: -42.5, v: 0 }, y: { x: 7.25, v: 0 } })
  assert.deepEqual(camStep(cam, { x: -42.5, y: 7.25 }, H), { x: -42.5, y: 7.25 })
})

test('sway does not depend on how the time is cut up, and matches the spring law', () => {
  const whole = swayPool()
  const halves = swayPool()
  whole.read('reed', 0.2, 0)
  halves.read('reed', 0.2, 0)
  whole.kick('reed', 6)
  halves.kick('reed', 6)
  const ref = { x: 0.2, v: 6 }
  let t = 0
  for (let i = 0; i < 240; i++) {
    whole.step(H, t + H, () => 1.1, () => 1.7)
    halves.step(H / 2, t + H / 2, () => 1.1, () => 1.7)
    halves.step(H / 2, t + H, () => 1.1, () => 1.7)
    springStep(ref, 1.1, 2 * Math.PI * 1.7, SWAY_ZETA, H)
    t += H
    const a = whole.read('reed', 1.1, t)
    assert.ok(Math.abs(a - halves.read('reed', 1.1, t)) < 1e-9)
    assert.ok(Math.abs(a - ref.x) < 1e-9)
  }
  // It rings at the damped frequency: the first swing past the new lean comes half a damped period in.
  const pool = swayPool()
  pool.read('r', 0, 0)
  let peakAt = 0
  let peak = 0
  for (let i = 1; i <= 120; i++) {
    pool.step(H, i * H, () => 1, () => 2)
    const x = pool.read('r', 1, i * H)
    if (x > peak) {
      peak = x
      peakAt = i * H
    }
  }
  const half = 0.5 / (2 * Math.sqrt(1 - SWAY_ZETA * SWAY_ZETA))
  assert.ok(Math.abs(peakAt - half) <= H, `peak at ${peakAt}, wanted ${half}`)
  // The overshoot of a spring with damping ratio 0.25 is exp(-pi zeta / sqrt(1 - zeta^2)), about 0.44.
  assert.ok(Math.abs(peak - 1 - Math.exp((-Math.PI * 0.25) / Math.sqrt(1 - 0.0625))) < 0.01, `peak ${peak}`)
})

test('a very hard kick bends a plant to the stop once and it then swings back', () => {
  // The furthest lean is a hard stop that takes the outward speed, so the plant is not pinned there.
  const pool = swayPool()
  pool.read('reed', 0, 0)
  pool.kick('reed', 5000)
  let atStop = 0
  let t = 0
  let low = 3
  for (let i = 0; i < 240; i++) {
    t += H
    pool.step(H, t, () => 0, () => 1.5)
    const x = pool.read('reed', 0, t)
    assert.ok(x >= -3 && x <= 3)
    if (Math.abs(x) === 3) atStop++
    low = Math.min(low, x)
  }
  assert.ok(atStop >= 1 && atStop <= 3, `at the stop for ${atStop} steps`)
  assert.ok(low < -0.5 && low > -3, `swung back to ${low}`)
  assert.ok(Math.abs(pool.read('reed', 0, t)) < 0.05)
})

test('a lean or kick that is not a number never poisons a spring', () => {
  const pool = swayPool()
  pool.read('reed', 0.5, 0)
  pool.kick('reed', NaN)
  pool.step(H, H, () => NaN, () => 1.5)
  assert.equal(pool.read('reed', 0.5, H), 0.5)
  pool.step(H, 2 * H, () => 0.5, () => NaN)
  assert.equal(pool.read('reed', 0.5, 2 * H), 0.5)
  assert.equal(pool.size(), 1)
})

test('two pools fed the same things give the same numbers', () => {
  const run = (): number[] => {
    const pool = swayPool()
    const out: number[] = []
    let t = 0
    for (let i = 0; i < 200; i++) {
      t += H
      for (let k = 0; k < 5; k++) out.push(pool.read(`p${k}`, staticLean(k - 2, 3, 1), t))
      if (i === 40) pool.kick('p3', -9)
      pool.step(H, t, (id) => staticLean(Number(id.slice(1)) - 2 + Math.sin(t), 3, 1), (id) => swayHz(Number(id.slice(1)) / 3))
    }
    return out
  }
  assert.deepEqual(run(), run())
})

test('the camera does not depend on how the time is cut up and stays put on its target', () => {
  const a = camOf({ x: 0, y: 0 })
  const b = camOf({ x: 0, y: 0 })
  for (let i = 0; i < 60; i++) {
    const target = { x: 300, y: -120 }
    const pa = camStep(a, target, H)
    camStep(b, target, H / 2)
    const pb = camStep(b, target, H / 2)
    assert.ok(Math.abs(pa.x - pb.x) < 1e-9 && Math.abs(pa.y - pb.y) < 1e-9)
    // Critically damped from rest: gap = gap0 (1 + w t) e^(-w t).
    const wt = CAM_OMEGA * (i + 1) * H
    assert.ok(Math.abs(300 - pa.x - 300 * (1 + wt) * Math.exp(-wt)) < 1e-9)
  }
  const still = camOf({ x: 5, y: 6 })
  for (let i = 0; i < 10; i++) assert.deepEqual(camStep(still, { x: 5, y: 6 }, H), { x: 5, y: 6 })
  // The returned point is a fresh object, not the camera's own state.
  const p = camStep(still, { x: 5, y: 6 }, H)
  p.x = 99
  assert.equal(still.x.x, 5)
})

// ---------------------------------------------------------------------------------------------------------
// The springs, the romp and the drawn wind as play runs them (src/play/view.ts), with no screen
// ---------------------------------------------------------------------------------------------------------

/** The play view in a flat open field with a wind of our choosing, stepped by hand. */
function meadow(o: { wind?: (x: number, y: number, z: number) => { x: number; y: number }; open?: (x: number, y: number) => boolean; grip?: number; reduced?: boolean; pip?: boolean } = {}) {
  const g = Object.assign(newGame({ x: 0, y: 0 }), { living: freshLiving(42), play: restorePlay(undefined) }) as PlayHooks['game']
  g.living.t = 199280
  const firsts: string[] = []
  const view = createPlayView({
    game: g,
    persist: () => {},
    sound: () => {},
    befriended: () => {},
    first: (id) => firsts.push(id),
  })
  if (o.pip) g.team.push({ ...(g.team[0] ?? {}), id: 'pip' } as (typeof g.team)[number])
  const sky = structuredClone(skyAt(199280, 42))
  Object.assign(sky.weather, { windFrom: 270, windSpeed: 5, rain: 0, fog: false, state: 'fair' })
  sky.daylight = true
  const open = o.open ?? (() => true)
  const env: PlayEnv = {
    hero: { x: 0, y: 0 },
    moving: false,
    facing: 'down',
    sky,
    wall: 0,
    sim: 0,
    fields: {
      t: 0,
      wind: o.wind ?? (() => ({ x: 4, y: 0 })),
      rise: () => 0,
      current: () => null,
      depth: () => 0,
      ground: () => ({ kind: 'grass', slope: { x: 0, y: 0 }, grip: o.grip ?? 1, wet: 0 }),
    },
    log: eventLog(),
    cam: { x: -200, y: -140 },
    w: 400,
    h: 280,
    wet: 0,
    dewy: 0,
    reduced: o.reduced ?? false,
    open,
    clear: open,
    lead: o.pip ? ('pip' as PlayEnv['lead']) : undefined,
    partner: { x: -32, y: 0 },
    hold: false,
  }
  const step = () => {
    env.sim += H
    env.wall += H
    env.cam = { x: env.hero.x - 200, y: env.hero.y - 140 }
    view.step(H, env)
    const at = view.partner()
    if (at) env.partner = { x: at.x, y: at.y }
  }
  return { view, env, step, firsts, game: g }
}

test('drawing a plant only reads its spring: the spring moves in the step', () => {
  let blow = 3
  const { view, env, step } = meadow({ wind: () => ({ x: blow, y: 0 }) })
  const rest = staticLean(3, 3, 1)
  assert.equal(view.lean(env, 40, 40, 'fern', 1), rest)
  // The wind changes, but no step has run: twenty drawings are one picture.
  blow = 5
  for (let i = 0; i < 20; i++) assert.equal(view.lean(env, 40, 40, 'fern', 1), rest)
  assert.equal(view.debug.state().springs, 1)
  let peak = 0
  for (let i = 0; i < 40; i++) {
    step()
    peak = Math.max(peak, view.lean(env, 40, 40, 'fern', 1))
  }
  // It swings past the lean the new wind holds it at, and settles there.
  const held = staticLean(5, 5, 1)
  assert.ok(peak > held * 1.15, `swung to ${peak}, held at ${held}`)
  for (let i = 0; i < 300; i++) {
    step()
    view.lean(env, 40, 40, 'fern', 1)
  }
  assert.ok(Math.abs(view.lean(env, 40, 40, 'fern', 1) - held) < 0.02)
  // Nobody draws it any more: after two seconds its spring is let go.
  for (let i = 0; i < 130; i++) step()
  assert.equal(view.debug.state().springs, 0)
})

test('a plant is not in its own lee', () => {
  // The air is still at and behind the foot of the plant, and blows in front of it.
  const { view, env } = meadow({ wind: (x) => ({ x: x < 40 ? 4 : 0, y: 0 }) })
  assert.equal(view.lean(env, 40, 0, 'oak', 1), staticLean(4, 4, 1))
})

test('with less motion asked for no plant leans and no spring is made', () => {
  const { view, env, step } = meadow({ reduced: true })
  for (let i = 0; i < 60; i++) {
    step()
    assert.equal(view.lean(env, 40, 40, 'fern', 1), 0)
  }
  assert.equal(view.debug.state().springs, 0)
  assert.equal(view.debug.state().streaks, 0)
})

test('a hand on a plant, and a walk through flowers, push it away and it rings', () => {
  const bush = specimensOf('valley').find((s) => s.kind === 'shrub')!
  const swing = (push: (m: ReturnType<typeof meadow>) => void) => {
    const m = meadow({ wind: () => ({ x: 0, y: 0 }) })
    m.env.hero = { x: bush.x - 10, y: bush.y }
    m.view.lean(m.env, bush.x, bush.y, bush.id, 1)
    push(m)
    const out: number[] = []
    for (let i = 0; i < 120; i++) {
      m.step()
      out.push(m.view.lean(m.env, bush.x, bush.y, bush.id, 1))
    }
    return out
  }
  assert.ok(swing(() => {}).every((x) => x === 0))
  for (const out of [
    swing((m) => assert.equal(m.view.touch(bush, m.env), true)),
    // A second push at the same instant is the same push.
    swing((m) => (m.view.touch(bush, m.env), m.view.touch(bush, m.env))),
    swing((m) => (m.env.moving = true)),
  ]) {
    // Away from the hero, who stands to the west of it, then back.
    assert.ok(Math.max(...out) > 1.5 && Math.max(...out) < 3, `pushed to ${Math.max(...out)}`)
    assert.ok(Math.min(...out) < -0.6, `swung back to ${Math.min(...out)}`)
    assert.ok(Math.abs(out[119]) < 0.1)
  }
})

test('a shaken tree in leaf is still a first time', () => {
  const m = meadow()
  const oak = specimensOf('valley').find((s) => s.kind === 'tree' && s.taxon !== 'pine' && s.taxon !== 'spruce')!
  m.env.sky.dayOfYear = 200
  assert.equal(m.view.touch(oak, m.env), true)
  assert.deepEqual(m.firsts, ['first-shake'])
})

/** Runs the lead kin ahead of a hero who has just picked a clock, and gives its path. */
function sendScout(o: Parameters<typeof meadow>[0] = {}) {
  const m = meadow({ ...o, pip: true })
  // The hero stands by a ripe clock and picks it.
  const clock = (m.step(), m.view.debug.clocks().find((c) => c.head === 'clock' && !c.patch))
  assert.ok(clock, 'a ripe clock stands in the valley')
  m.env.hero = { x: clock.x + 10, y: clock.y }
  m.env.partner = { x: clock.x - 22, y: clock.y }
  m.step()
  assert.equal(m.view.interact(m.env), true)
  assert.equal(m.view.holding, true)
  const path = [{ ...m.env.partner, hop: 0, face: 1 }]
  for (let i = 0; i < 240; i++) {
    m.step()
    const at = m.view.partner()
    assert.ok(at, 'the kin is off at play')
    path.push(at)
  }
  return { m, path }
}

test('the lead kin trots ahead on real legs: no jumps, a push the ground can give, and a stop', () => {
  for (const grip of [1, 0.3]) {
    const { m, path } = sendScout({ grip })
    let vx = 0,
      vy = 0,
      top = 0,
      high = 0
    for (let i = 1; i < path.length; i++) {
      const ux = (path[i].x - path[i - 1].x) / H,
        uy = (path[i].y - path[i - 1].y) / H
      assert.ok(Math.hypot(ux - vx, uy - vy) <= 1100 * grip * H + 1e-6, `pushed ${Math.hypot(ux - vx, uy - vy) / H} at step ${i}`)
      vx = ux
      vy = uy
      top = Math.max(top, Math.hypot(ux, uy))
      high = Math.max(high, path[i].hop)
    }
    assert.ok(top > 60 && top <= 142 * 1.02, `top speed ${top}`)
    assert.ok(high > 3.5 && high <= 4 + 1e-6, `bounced to ${high}`)
    const end = path[path.length - 1]
    // Downwind of the hero (the wind blows east) and at rest there.
    assert.ok(end.x > m.env.hero.x + 30, `stopped at ${end.x - m.env.hero.x} east of the hero`)
    assert.ok(Math.hypot(vx, vy) < 1)
    assert.equal(end.face, -1)
  }
})

test('a wall in its way stops the lead kin without letting it through', () => {
  const { m, path } = sendScout()
  const wall = m.env.hero.x + 5
  assert.ok(path[path.length - 1].x > wall, 'with nothing in its way it goes past that line')
  // The same trot again, with everything from just east of the hero closed.
  const again = meadow({ pip: true, open: (x) => x < wall })
  again.step()
  again.env.hero = { ...m.env.hero }
  again.env.partner = { x: path[0].x, y: path[0].y }
  again.step()
  assert.equal(again.view.interact(again.env), true)
  for (let i = 0; i < 200; i++) {
    again.step()
    assert.ok(again.view.partner()!.x < wall)
  }
})

/** The hero walks off to the east from a kin hidden in the grass. */
function leaveBehind(walkOff: (m: ReturnType<typeof meadow>, i: number) => void, open?: (x: number, y: number) => boolean) {
  const m = meadow({ wind: () => ({ x: 0, y: 0 }), open })
  m.env.sky.weather.windSpeed = 0
  m.step()
  const path = [m.view.debug.state().shy!]
  const seen: boolean[] = [true]
  for (let i = 0; i < 60 * 40; i++) {
    walkOff(m, i)
    m.step()
    const k = m.view.debug.state().shy!
    path.push(k)
    seen.push(k.x > m.env.cam.x && k.x < m.env.cam.x + m.env.w && k.y > m.env.cam.y && k.y < m.env.cam.y + m.env.h)
  }
  return { m, path, seen }
}

test('a shy kin left far behind runs after the hero on its own legs, round what stands in the way', () => {
  // The hero goes round a long wall by its south end. The kin must go the same way: it cannot cross.
  const open = (x: number, y: number) => !(Math.abs(x - 260) < 6 && y < 150)
  const goal = [{ x: 180, y: 200 }, { x: 340, y: 200 }, { x: 340, y: 0 }, { x: 760, y: 0 }]
  const { m, path } = leaveBehind((m) => {
    const to = goal[0]
    m.env.moving = !!to
    if (!to) return
    const d = Math.hypot(to.x - m.env.hero.x, to.y - m.env.hero.y),
      s = Math.min(d, 104 * H)
    if (d < 1) goal.shift()
    else m.env.hero = { x: m.env.hero.x + ((to.x - m.env.hero.x) / d) * s, y: m.env.hero.y + ((to.y - m.env.hero.y) / d) * s }

  }, open)
  let most = 0
  for (let i = 1; i < path.length; i++) {
    most = Math.max(most, Math.hypot(path[i].x - path[i - 1].x, path[i].y - path[i - 1].y) / H)
    assert.ok(open(path[i].x, path[i].y), 'never inside the wall')
  }
  // Every unit of the way was run: 172 is its fastest gait.
  assert.ok(most > 100 && most <= 172 * 1.02, `fastest ${most}`)
  const end = path[path.length - 1]
  assert.ok(Math.hypot(end.x - m.env.hero.x, end.y - m.env.hero.y) < 240, `ended ${Math.hypot(end.x - m.env.hero.x, end.y - m.env.hero.y)} from the hero`)
})

test('a shy kin with no way to follow turns up out of sight and never pops into view', () => {
  // The hero is set down on the far side of a wall that has no end.
  const open = (x: number) => Math.abs(x - 400) > 6
  const { m, path, seen } = leaveBehind((m, i) => {
    if (i === 60) m.env.hero = { x: 900, y: 0 }
  }, open)
  const jumps = path.flatMap((p, i) => (i && Math.hypot(p.x - path[i - 1].x, p.y - path[i - 1].y) > 172 * 1.02 * H + 1e-6 ? [i] : []))
  assert.equal(jumps.length, 1, `moved unseen once: ${jumps}`)
  assert.equal(seen[jumps[0]], false, 'and nobody saw it')
  const end = path[path.length - 1]
  assert.ok(Math.hypot(end.x - m.env.hero.x, end.y - m.env.hero.y) < 240)
})

test('a shy kin that comes into view on a bridge runs on to the bank before it hides', () => {
  const b = bridges[0],
    mid = river(b),
    dry = (x: number, y: number) => !water(x, y)
  const m = meadow({ wind: () => ({ x: 0, y: 0 }), open: dry })
  m.env.sky.weather.windSpeed = 0
  m.env.hero = { x: mid - 260, y: b }
  m.step()
  // The hero crosses, and stops where the edge of the view lies on the middle of the bridge.
  let decked = 0
  for (let i = 0; i < 60 * 30; i++) {
    m.env.moving = m.env.hero.x < mid + 240
    if (m.env.moving) m.env.hero = { x: m.env.hero.x + 104 * H, y: b }
    m.step()
    const k = m.view.debug.state().shy!
    if (!dry(k.x, k.y)) {
      decked++
      assert.ok(onBridge(k.x, k.y), 'it crosses by the bridge')
    }
  }
  assert.ok(decked > 5, 'it did cross the water: ' + decked)
  const end = m.view.debug.state().shy!
  assert.ok(end.x > mid && dry(end.x, end.y), `it hid on the far bank: ${end.x - mid} from the middle of the river`)
  assert.ok(Math.hypot(end.x - m.env.hero.x, end.y - m.env.hero.y) > 30, 'and left the hero some room')
})

test('less motion changes what is drawn and nothing that happens', () => {
  const run = (reduced: boolean) => {
    // How a seed weaves goes by its number, so both runs count from the same one.
    numbers.next = 0
    const m = meadow({ reduced })
    const out: unknown[] = []
    for (let i = 0; i < 60 * 45; i++) {
      // The hero strolls out and back, so that clocks are brushed, gusts pass and the kin comes and goes.
      m.env.moving = i % 600 < 200
      if (m.env.moving) m.env.hero = { x: m.env.hero.x + (i % 1200 < 600 ? 104 : -104) * H, y: m.env.hero.y }
      if (i % 300 === 0) m.view.debug.dropSeed(m.env.hero.x + 30, m.env.hero.y)
      m.step()
      if (!reduced) m.view.lean(m.env, 40, 40, 'fern', 1)
      if (i % 30 === 0) out.push([m.view.debug.state().shy, m.view.debug.seeds()])
    }
    return JSON.stringify([out, m.env.log.all()])
  }
  const quiet = run(true)
  assert.match(quiet, /"kind":"landed"/)
  assert.match(quiet, /"state":"chase"/)
  assert.equal(quiet, run(false))
})

test('streaks ride the field: slow in a lee, quick in a gust, at the height the seeds fly at', () => {
  const heights = new Set<number>()
  // Half the wind to the north of the hero, twice as much to the south.
  const m = meadow({
    wind: (x, y, z) => {
      heights.add(z)
      return { x: y < 0 ? 2 : 8, y: 0 }
    },
  })
  const slow: number[] = [],
    fast: number[] = []
  let last = new Map<number, { x: number; y: number }>()
  for (let i = 0; i < 600; i++) {
    m.step()
    const now = m.view.debug.streaksNow()
    for (const s of now) {
      const was = last.get(s.id)
      if (was && Math.abs(s.y) > 2) (s.y < 0 ? slow : fast).push((s.x - was.x) / H)
    }
    last = new Map(now.map((s) => [s.id, s]))
  }
  assert.ok(slow.length > 50 && fast.length > 50)
  assert.ok(slow.every((v) => Math.abs(v - 2 * AIR) < 1e-6))
  assert.ok(fast.every((v) => Math.abs(v - 8 * AIR) < 1e-6))
  assert.ok(heights.has(STALK / AIR))
})

test('most streaks set off where the air moves freely, not in a lee', () => {
  // The western half of the view lies in a lee.
  const m = meadow({ wind: (x) => ({ x: x < 0 ? 1 : 5, y: 0 }) })
  const seen = new Set<number>()
  let lee = 0
  for (let i = 0; i < 1200; i++) {
    m.step()
    for (const s of m.view.debug.streaksNow())
      if (!seen.has(s.id)) {
        seen.add(s.id)
        if (s.x < 0) lee++
      }
  }
  assert.ok(seen.size > 40)
  // One in eight by chance: all three places drawn by lot lie in the lee.
  assert.ok(lee > 0 && lee / seen.size < 0.3, `${lee} of ${seen.size} set off in the lee`)
})
