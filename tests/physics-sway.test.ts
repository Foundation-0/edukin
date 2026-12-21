import { test } from 'node:test'
import assert from 'node:assert/strict'
import { H } from '../src/physics/units'
import { SWAY_CAP, SWAY_GAIN, SWAY_ZETA, staticLean, swayHz, swayPool } from '../src/physics/sway'
import { CAM_OMEGA, camOf, camSnap, camStep } from '../src/physics/camera'

test('the sway constants are the declared ones', () => {
  assert.equal(SWAY_CAP, 256)
  assert.equal(SWAY_ZETA, 0.25)
  assert.equal(SWAY_GAIN, 0.06)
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
  assert.equal(staticLean(100, 100, 1.5), 3)
  assert.equal(staticLean(-100, 100, 1.5), -3)
  // Drag grows with the square of the wind: twice the wind is four times the lean.
  assert.ok(Math.abs(staticLean(2, 2, 1) - 4 * staticLean(1, 1, 1)) < 1e-12)
  assert.ok(Math.abs(staticLean(3, 5, 1) - 0.9) < 1e-12)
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
