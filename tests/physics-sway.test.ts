import { test } from 'node:test'
import assert from 'node:assert/strict'
import { H } from '../src/physics/units'
import { springStep } from '../src/physics/num'
import { SWAY_CAP, SWAY_GAIN, SWAY_ZETA, staticLean, swayHz, swayPool } from '../src/physics/sway'
import { profile } from '../src/physics/air'
import { AIR } from '../src/physics/units'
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
