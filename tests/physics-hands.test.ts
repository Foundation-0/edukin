import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  breathe,
  BREATH_U0,
  HAND_REACH,
  LIP_A,
  lobTo,
  LONG_PRESS,
  LUNG_FILL,
  LUNG_V,
  PULL_FULL,
  recogniser,
  SELF_R,
  SLOP_PX,
  THROW_H,
  THROW_MAX,
  throwOf,
  type Gesture,
  type HandsWorld,
  type Lungs,
} from '../src/physics/hands'
import type { Vec } from '../src/physics/num'
import { BODY, G_BODY, H } from '../src/physics/units'

const HERO: Vec = { x: 200, y: 300 }
const CHEST: Vec = { x: 200, y: 288 }
const KIN: Vec = { x: 260, y: 300 }
const ROCK: Vec = { x: 225, y: 310 }
const ROCK_ID = 7
const OPEN: Vec = { x: 420, y: 150 }
/** Phone and desktop, in CSS pixels per world unit. */
const SCALES = [1.44, 2.5]

function world(scale: number, over: Partial<HandsWorld> = {}): HandsWorld {
  return {
    hero: HERO,
    held: 'none',
    kin: KIN,
    looseAt: (p) => (Math.hypot(p.x - ROCK.x, p.y - ROCK.y) <= 8 ? ROCK_ID : undefined),
    scale,
    off: false,
    ...over,
  }
}

/** A straight pull scripted in CSS pixels: `px` pixels a second along `dir`, one pointer event every 1/60 s. */
function script(from: Vec, dir: Vec, pxPerS: number, seconds: number, scale: number): { p: Vec; t: number }[] {
  const out: { p: Vec; t: number }[] = []
  const n = Math.round(seconds * 60)
  for (let i = 1; i <= n; i++) {
    const t = i / 60
    const d = (pxPerS * t) / scale
    out.push({ p: { x: from.x + dir.x * d, y: from.y + dir.y * d }, t })
  }
  return out
}

/** Runs a whole press and returns every gesture that came out, in order. */
function play(from: Vec, dir: Vec, w: HandsWorld, pxPerS = 300, seconds = 0.5): Gesture[] {
  const r = recogniser()
  const out: Gesture[] = []
  r.down(from, 0, w)
  const pts = script(from, dir, pxPerS, seconds, w.scale)
  for (const { p, t } of pts) {
    const g = r.move(p, t, w)
    if (g) out.push(g)
    const k = r.tick(t, w)
    if (k) out.push(k)
  }
  const end = pts[pts.length - 1]
  const g = r.up(end.p, end.t, w)
  if (g) out.push(g)
  return out
}

const near = (a: number, b: number, tol: number, msg?: string): void =>
  assert.ok(Math.abs(a - b) <= tol, `${msg ?? ''} got ${a}, wanted ${b} within ${tol}`)

test('the numbers are the ones in the spec', () => {
  assert.equal(SLOP_PX, 10)
  assert.equal(LONG_PRESS, 0.5)
  assert.equal(SELF_R, 22)
  assert.equal(HAND_REACH, 30)
  assert.equal(PULL_FULL, 70)
  assert.equal(BREATH_U0, 10)
  assert.equal(LUNG_V, 2.0e-3)
  assert.equal(LIP_A, 2.0e-4)
  assert.equal(LUNG_FILL, 1.2)
  assert.equal(THROW_MAX, 8)
  assert.equal(THROW_H, 0.2)
})

for (const scale of SCALES) {
  test(`scale ${scale}: press and lift without moving is a tap, however long`, () => {
    const w = world(scale)
    const r = recogniser()
    r.down(OPEN, 0, w)
    for (let i = 1; i <= 180; i++) assert.equal(r.tick(i / 60, w), null)
    assert.equal(r.active(), null)
    assert.deepEqual(r.up(OPEN, 3, w), { kind: 'tap', at: OPEN })
    assert.equal(r.swallowClick(), false)
  })

  test(`scale ${scale}: a press that moved 5 px is still a tap, at the start point`, () => {
    const w = world(scale)
    const r = recogniser()
    r.down(OPEN, 0, w)
    const p = { x: OPEN.x + 5 / scale, y: OPEN.y }
    assert.equal(r.move(p, 0.05, w), null)
    assert.equal(r.active(), null)
    assert.deepEqual(r.up(p, 0.1, w), { kind: 'tap', at: OPEN })
    assert.equal(r.swallowClick(), false)
  })

  test(`scale ${scale}: slop is 10 CSS pixels, so 9 px is nothing and 11 px is a pull`, () => {
    const w = world(scale)
    const r = recogniser()
    r.down(OPEN, 0, w)
    assert.equal(r.move({ x: OPEN.x + 9 / scale, y: OPEN.y }, 0.05, w), null)
    const g = r.move({ x: OPEN.x + 11 / scale, y: OPEN.y }, 0.1, w)
    assert.equal(g?.kind, 'lead')
  })

  test(`scale ${scale}: a long still press on the companion is kin sight, once, and the lift gives nothing`, () => {
    const w = world(scale)
    const r = recogniser()
    r.down({ x: KIN.x + 6, y: KIN.y - 5 }, 1, w)
    assert.equal(r.tick(1.3, w), null)
    assert.equal(r.tick(1.49, w), null)
    assert.deepEqual(r.tick(1.5, w), { kind: 'sight' })
    for (let i = 1; i <= 60; i++) assert.equal(r.tick(1.5 + i / 60, w), null)
    assert.equal(r.move({ x: KIN.x + 80, y: KIN.y }, 2.6, w), null, 'the press is used up')
    assert.equal(r.up({ x: KIN.x + 80, y: KIN.y }, 2.7, w), null)
    assert.equal(r.swallowClick(), true)
    assert.equal(r.swallowClick(), false)
  })

  test(`scale ${scale}: a long still press anywhere but the companion never fires sight`, () => {
    for (const p of [OPEN, CHEST, ROCK]) {
      const w = world(scale)
      const r = recogniser()
      r.down(p, 0, w)
      for (let i = 1; i <= 180; i++) assert.equal(r.tick(i / 60, w), null)
      assert.deepEqual(r.up(p, 3, w), { kind: 'tap', at: p })
    }
  })

  test(`scale ${scale}: a short press on the companion is a tap`, () => {
    const w = world(scale)
    const r = recogniser()
    r.down(KIN, 0, w)
    assert.equal(r.tick(0.3, w), null)
    assert.deepEqual(r.up(KIN, 0.3, w), { kind: 'tap', at: KIN })
    assert.equal(r.swallowClick(), false)
  })

  test(`scale ${scale}: a pull from yourself with empty hands or a clock is a breath`, () => {
    for (const held of ['none', 'clock'] as const) {
      const out = play({ x: CHEST.x + 10, y: CHEST.y + 5 }, { x: 1, y: 0 }, world(scale, { held }))
      assert.ok(out.length > 3)
      assert.ok(out.every((g) => g.kind === 'breath'))
      const phases = out.map((g) => (g.kind === 'breath' ? g.phase : ''))
      assert.equal(phases[0], 'start')
      assert.equal(phases[phases.length - 1], 'end')
      assert.ok(phases.slice(1, -1).every((p) => p === 'move'))
    }
  })

  test(`scale ${scale}: breath dir points from the chest to the finger and pull is distance over 70`, () => {
    const w = world(scale)
    const r = recogniser()
    r.down(CHEST, 0, w)
    const a = r.move({ x: CHEST.x + 21, y: CHEST.y + 28 }, 0.1, w)
    assert.ok(a && a.kind === 'breath')
    assert.equal(a.phase, 'start')
    near(a.dir.x, 0.6, 1e-9)
    near(a.dir.y, 0.8, 1e-9)
    near(a.pull, 0.5, 1e-9)
    const b = r.move({ x: CHEST.x - 200, y: CHEST.y }, 0.2, w)
    assert.ok(b && b.kind === 'breath')
    assert.equal(b.phase, 'move')
    near(b.dir.x, -1, 1e-9)
    near(b.dir.y, 0, 1e-9)
    assert.equal(b.pull, 1, 'a pull past 70 units is a full pull')
    assert.equal(r.active(), 'breath')
    const c = r.up({ x: CHEST.x, y: CHEST.y - 7 }, 0.3, w)
    assert.ok(c && c.kind === 'breath')
    assert.equal(c.phase, 'end')
    near(c.dir.y, -1, 1e-9)
    near(c.pull, 0.1, 1e-9)
    assert.equal(r.active(), null)
  })

  test(`scale ${scale}: the self zone is 22 units around the chest, not the feet`, () => {
    const w = world(scale)
    const inside = play({ x: CHEST.x, y: CHEST.y - 21 }, { x: 0, y: -1 }, w)
    assert.equal(inside[0].kind, 'breath')
    const outside = play({ x: CHEST.x, y: CHEST.y - 23 }, { x: 0, y: -1 }, w)
    assert.equal(outside[0].kind, 'lead')
    // 23 units below the chest is only 11 below the feet: near the hero, yet outside the zone.
    const below = play({ x: HERO.x, y: HERO.y + 11 }, { x: 0, y: 1 }, w)
    assert.equal(below[0].kind, 'lead')
  })

  test(`scale ${scale}: a pull from yourself with a loose thing in hand is a wind up with the scripted flick`, () => {
    const w = world(scale, { held: 'loose' })
    const px = 600
    const out = play(CHEST, { x: 0.8, y: 0.6 }, w, px, 0.4)
    assert.ok(out.every((g) => g.kind === 'windup'))
    const first = out[0]
    const end = out[out.length - 1]
    assert.ok(first.kind === 'windup' && end.kind === 'windup')
    assert.equal(first.phase, 'start')
    assert.equal(end.phase, 'end')
    near(end.dir.x, 0.8, 1e-9)
    near(end.dir.y, 0.6, 1e-9)
    near(end.pull, Math.min(1, (px * 0.4) / scale / PULL_FULL), 1e-9)
    const v = px / scale
    for (const g of out.slice(6)) {
      assert.ok(g.kind === 'windup')
      near(g.flick.x, 0.8 * v, 0.1 * v, 'flick x')
      near(g.flick.y, 0.6 * v, 0.1 * v, 'flick y')
    }
  })

  test(`scale ${scale}: the flick is the last 80 ms only, so a hand that stops lets go with none`, () => {
    const w = world(scale, { held: 'loose' })
    const r = recogniser()
    r.down(CHEST, 0, w)
    let last = CHEST
    for (const { p, t } of script(CHEST, { x: 1, y: 0 }, 600, 0.3, scale)) {
      r.move(p, t, w)
      last = p
    }
    for (let i = 1; i <= 12; i++) r.move(last, 0.3 + i / 60, w)
    const g = r.up(last, 0.52, w)
    assert.ok(g && g.kind === 'windup')
    near(Math.hypot(g.flick.x, g.flick.y), 0, 1e-9)
  })

  test(`scale ${scale}: a pull that starts on a loose thing carries it and reports its id`, () => {
    const w = world(scale)
    const px = 450
    const out = play({ x: ROCK.x + 3, y: ROCK.y - 2 }, { x: 0, y: -1 }, w, px, 0.4)
    assert.ok(out.length > 3)
    const v = px / scale
    for (const g of out) {
      assert.ok(g.kind === 'carry')
      assert.equal(g.id, ROCK_ID)
    }
    const end = out[out.length - 1]
    assert.ok(end.kind === 'carry')
    assert.equal(end.phase, 'end')
    near(end.at.x, ROCK.x + 3, 1e-9)
    near(end.at.y, ROCK.y - 2 - v * 0.4, 1e-6)
    near(end.vel.x, 0, 0.1 * v)
    near(end.vel.y, -v, 0.1 * v)
  })

  test(`scale ${scale}: a loose thing inside the self zone still counts as yourself`, () => {
    const w = world(scale, { looseAt: () => ROCK_ID })
    assert.equal(play(CHEST, { x: 1, y: 0 }, w)[0].kind, 'breath')
  })

  test(`scale ${scale}: a pull that starts anywhere else, or on the companion, leads`, () => {
    for (const from of [OPEN, KIN]) {
      const w = world(scale)
      const out = play(from, { x: -0.6, y: 0.8 }, w, 300, 0.3)
      assert.ok(out.length > 3)
      assert.ok(out.every((g) => g.kind === 'lead'))
      const first = out[0]
      const end = out[out.length - 1]
      assert.ok(first.kind === 'lead' && end.kind === 'lead')
      assert.equal(first.phase, 'start')
      assert.equal(end.phase, 'end')
      near(end.at.x, from.x - (0.6 * 300 * 0.3) / scale, 1e-6)
      near(end.at.y, from.y + (0.8 * 300 * 0.3) / scale, 1e-6)
    }
  })

  test(`scale ${scale}: a pull that began on the companion never turns into sight`, () => {
    const w = world(scale)
    const r = recogniser()
    r.down(KIN, 0, w)
    assert.equal(r.move({ x: KIN.x + 30, y: KIN.y }, 0.1, w)?.kind, 'lead')
    for (let i = 1; i <= 120; i++) assert.equal(r.tick(0.1 + i / 60, w), null)
    assert.equal(r.up({ x: KIN.x + 30, y: KIN.y }, 2.2, w)?.kind, 'lead')
  })

  test(`scale ${scale}: the gesture is fixed for the whole press`, () => {
    const w = world(scale)
    const r = recogniser()
    r.down(OPEN, 0, w)
    assert.equal(r.move({ x: OPEN.x + 20, y: OPEN.y }, 0.1, w)?.kind, 'lead')
    // The finger crosses the hero and the rock, and the hands fill; it is still a lead.
    assert.equal(r.move(CHEST, 0.2, w)?.kind, 'lead')
    assert.equal(r.move(ROCK, 0.3, { ...w, held: 'loose' })?.kind, 'lead')
    assert.equal(r.active(), 'lead')
    // Back at the start point: still a lead, not a tap.
    assert.equal(r.up(OPEN, 0.4, w)?.kind, 'lead')
  })

  test(`scale ${scale}: the click is swallowed once after a pull and not after a tap`, () => {
    const w = world(scale)
    const r = recogniser()
    assert.equal(r.swallowClick(), false)
    r.down(OPEN, 0, w)
    r.move({ x: OPEN.x + 40, y: OPEN.y }, 0.1, w)
    r.up({ x: OPEN.x + 40, y: OPEN.y }, 0.2, w)
    assert.equal(r.swallowClick(), true)
    assert.equal(r.swallowClick(), false)
    r.down(OPEN, 1, w)
    r.up(OPEN, 1.1, w)
    assert.equal(r.swallowClick(), false)
  })

  test(`scale ${scale}: a swallow nobody collected does not eat the next tap`, () => {
    const w = world(scale)
    const r = recogniser()
    r.down(OPEN, 0, w)
    r.move({ x: OPEN.x + 40, y: OPEN.y }, 0.1, w)
    r.up({ x: OPEN.x + 40, y: OPEN.y }, 0.2, w)
    r.down(OPEN, 1, w)
    assert.deepEqual(r.up(OPEN, 1.1, w), { kind: 'tap', at: OPEN })
    assert.equal(r.swallowClick(), false)
  })

  test(`scale ${scale}: while gestures are off the whole press gives nothing and the click is left alone`, () => {
    const off = world(scale, { off: true })
    const on = world(scale)
    const r = recogniser()
    r.down(KIN, 0, off)
    // Gestures come back on mid press: this press still gives nothing.
    assert.equal(r.move({ x: KIN.x + 50, y: KIN.y }, 0.1, on), null)
    assert.equal(r.tick(2, on), null)
    assert.equal(r.active(), null)
    assert.equal(r.cancel(), null)
    assert.equal(r.up({ x: KIN.x + 50, y: KIN.y }, 2.1, on), null)
    assert.equal(r.swallowClick(), false)
    // The next press works as usual.
    r.down(OPEN, 3, on)
    assert.deepEqual(r.up(OPEN, 3.1, on), { kind: 'tap', at: OPEN })
  })

  test(`scale ${scale}: cancel ends the pull with its last values and swallows the click`, () => {
    const w = world(scale)
    const r = recogniser()
    r.down(CHEST, 0, w)
    r.move({ x: CHEST.x + 35, y: CHEST.y }, 0.1, w)
    const g = r.cancel()
    assert.deepEqual(g, { kind: 'breath', phase: 'end', dir: { x: 1, y: 0 }, pull: 0.5 })
    assert.equal(r.active(), null)
    assert.equal(r.move({ x: CHEST.x + 60, y: CHEST.y }, 0.2, w), null)
    assert.equal(r.up({ x: CHEST.x + 60, y: CHEST.y }, 0.3, w), null)
    assert.equal(r.swallowClick(), true)
    assert.equal(r.swallowClick(), false)
  })

  test(`scale ${scale}: cancel before any pull gives nothing, and the lift is not a tap`, () => {
    const w = world(scale)
    const r = recogniser()
    assert.equal(r.cancel(), null)
    assert.equal(r.swallowClick(), false, 'cancel with no press arms nothing')
    r.down(OPEN, 0, w)
    assert.equal(r.cancel(), null)
    assert.equal(r.up(OPEN, 0.2, w), null)
    assert.equal(r.swallowClick(), true)
  })
}

test('move, up and tick with no press give nothing', () => {
  const w = world(1.44)
  const r = recogniser()
  assert.equal(r.move(OPEN, 0, w), null)
  assert.equal(r.tick(5, w), null)
  assert.equal(r.up(OPEN, 0, w), null)
  assert.equal(r.active(), null)
})

test('a world with no companion never fires sight', () => {
  const w = world(1.44, { kin: undefined })
  const r = recogniser()
  r.down(KIN, 0, w)
  for (let i = 1; i <= 120; i++) assert.equal(r.tick(i / 60, w), null)
  assert.deepEqual(r.up(KIN, 2, w), { kind: 'tap', at: KIN })
})

test('a full pull empties the lungs in 1.53 s and they refill in 1.2 s', () => {
  const l: Lungs = { air: 1 }
  assert.equal(breathe(l, true, 1, 0), BREATH_U0, 'full lungs, full pull: 10 m/s')
  let t = 0
  let prev = Infinity
  while (l.air > 0 && t < 5) {
    const u = breathe(l, true, 1, H)
    assert.ok(u > 0 && u <= prev, 'the breath weakens as the lungs empty')
    prev = u
    t += H
  }
  near(t, 1.53, 0.05, 'time to empty')
  assert.equal(l.air, 0)
  assert.equal(breathe(l, true, 1, H), 0, 'empty lungs blow nothing')
  assert.equal(l.air, 0)

  t = 0
  while (l.air < 1 && t < 5) {
    assert.equal(breathe(l, false, 1, H), 0)
    t += H
  }
  near(t, 1.2, 0.05, 'time to refill')
  assert.equal(l.air, 1)
  breathe(l, false, 1, H)
  assert.equal(l.air, 1, 'never over full')
})

test('breath speed follows the pull and the air left', () => {
  near(breathe({ air: 1 }, true, 0.5, H), 5, 1e-12)
  near(breathe({ air: 0.5 }, true, 1, H), 7, 1e-12)
  near(breathe({ air: 1 }, true, 3, H), 10, 1e-12, 'pull is clamped to 1')
  const l: Lungs = { air: 0.8 }
  assert.equal(breathe(l, true, 0, H), 0)
  assert.equal(l.air, 0.8, 'a pull of nothing spends no air')
  const m: Lungs = { air: 1 }
  breathe(m, true, 1, H)
  near(m.air, 1 - ((LIP_A * 10) / LUNG_V) * H, 1e-12, 'flow is lip area times speed')
  // A half pull lasts twice as long.
  const half: Lungs = { air: 1 }
  let t = 0
  while (half.air > 0 && t < 10) {
    breathe(half, true, 0.5, H)
    t += H
  }
  near(t, 3.05, 0.1)
})

test('throwOf: speed from flick and pull, capped at 8 m/s, flatter when faster', () => {
  const none = { x: 0, y: 0 }
  const full = throwOf({ x: 1, y: 0 }, 1, { x: 600, y: 0 })
  assert.equal(full.speed, THROW_MAX)
  near(full.loft, 10, 1e-9)
  near(Math.hypot(full.vx, full.vy, full.vz), 8 * BODY, 1e-6)
  near(full.vz, 8 * BODY * Math.sin((10 * Math.PI) / 180), 1e-6)
  assert.equal(full.vy, 0)

  const lob = throwOf({ x: 0, y: -1 }, 0.8, none)
  near(lob.speed, 4, 1e-12)
  near(lob.loft, 35, 1e-9)
  near(lob.vy, -4 * BODY * Math.cos((35 * Math.PI) / 180), 1e-6)
  near(lob.vx, 0, 1e-9)

  const soft = throwOf({ x: 1, y: 0 }, 0.3, none)
  near(soft.speed, 1.5, 1e-12)
  near(soft.loft, 35, 1e-9)

  const mid = throwOf({ x: 1, y: 0 }, 1, { x: 0, y: 60 / 0.9 })
  near(mid.speed, 6, 1e-9)
  near(mid.loft, 22.5, 1e-9)

  // The flick alone: 0.9 * 200 / 60 = 3 m/s. Its direction does not steer the throw.
  const flick = throwOf({ x: 3, y: 4 }, 0, { x: -200, y: 0 })
  near(flick.speed, 3, 1e-9)
  near(flick.vx / Math.hypot(flick.vx, flick.vy), 0.6, 1e-9)
  near(flick.vy / Math.hypot(flick.vx, flick.vy), 0.8, 1e-9)
})

/** Flies a throw under plain gravity (no drag) from the release height and returns where it meets the ground. */
function land(from: Vec, th: { vx: number; vy: number; vz: number }): Vec {
  let x = from.x
  let y = from.y
  let z = THROW_H * BODY
  let vz = th.vz
  for (let i = 0; i < 60 * 20; i++) {
    vz -= G_BODY * H
    const nz = z + vz * H
    if (nz <= 0) {
      const f = z / (z - nz)
      return { x: x + th.vx * H * f, y: y + th.vy * H * f }
    }
    x += th.vx * H
    y += th.vy * H
    z = nz
  }
  throw new Error('never landed')
}

test('lobTo lands on targets 40, 80 and 150 units away', () => {
  const from = { x: 100, y: 200 }
  for (const d of [40, 80, 150]) {
    for (const dir of [
      { x: 1, y: 0 },
      { x: -0.6, y: 0.8 },
    ]) {
      const to = { x: from.x + dir.x * d, y: from.y + dir.y * d }
      const th = lobTo(from, to)
      assert.equal(th.loft, 35)
      assert.ok(th.speed > 0 && th.speed < THROW_MAX)
      near(Math.hypot(th.vx, th.vy, th.vz), th.speed * BODY, 1e-6)
      const hit = land(from, th)
      const miss = Math.hypot(hit.x - to.x, hit.y - to.y)
      assert.ok(miss <= 6, `${d} units: missed by ${miss}`)
    }
  }
})

test('lobTo is capped at 8 m/s and falls short along the same line', () => {
  const from = { x: 0, y: 0 }
  const to = { x: 480, y: 640 }
  const th = lobTo(from, to)
  assert.equal(th.speed, THROW_MAX)
  assert.equal(th.loft, 35)
  const hit = land(from, th)
  const reach = Math.hypot(hit.x, hit.y)
  assert.ok(reach < 800 - 100, `it should fall well short, reached ${reach}`)
  assert.ok(reach > 300, `8 m/s at 35 degrees still goes a long way, reached ${reach}`)
  near(hit.x / reach, 0.6, 1e-6)
  near(hit.y / reach, 0.8, 1e-6)
})

test('lobTo onto your own feet is a drop', () => {
  const th = lobTo({ x: 5, y: 5 }, { x: 5, y: 5 })
  assert.deepEqual([th.vx, th.vy, th.vz, th.speed], [0, 0, 0, 0])
})
