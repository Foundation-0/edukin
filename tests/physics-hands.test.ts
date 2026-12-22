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
  overWater,
  PULL_FULL,
  recogniser as recogniserPx,
  SELF_R,
  SKIM_H,
  SLOP_PX,
  TAP_PX,
  TAP_S,
  THROW_H,
  THROW_MAX,
  throwOf,
  type Gesture,
  type HandsWorld,
  type Lungs,
  type Recogniser,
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

/**
 * The recogniser takes places on the screen. Most tests here keep the view still, with the map's corner at the
 * corner of the screen, and speak in map points: this turns them into pixels. The tests of a moving view, further
 * down, hand in pixels themselves.
 */
function recogniser(): Recogniser {
  const r = recogniserPx()
  const px = (p: Vec, w: HandsWorld): Vec => ({ x: p.x * w.scale, y: p.y * w.scale })
  return {
    ...r,
    down: (p, t, w, id) => r.down(px(p, w), t, w, id),
    move: (p, t, w, id) => r.move(px(p, w), t, w, id),
    up: (p, t, w, id) => r.up(px(p, w), t, w, id),
  }
}

function world(scale: number, over: Partial<HandsWorld> = {}): HandsWorld {
  return {
    toWorld: (px) => ({ x: px.x / scale, y: px.y / scale }),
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
  assert.equal(TAP_PX, 24)
  assert.equal(TAP_S, 0.25)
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
    // A quarter of a second in, that is a pull. Sooner it may still be a tap that slid (see TAP_S).
    const g = r.move({ x: OPEN.x + 11 / scale, y: OPEN.y }, 0.26, w)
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

  // This used to be a breath: the self zone reaches down past the hero's feet, so a stone he stood beside could
  // not be picked up. "Pull a thing to carry it" comes first when the hands are empty.
  test(`scale ${scale}: empty hands pick up a thing at the hero's feet, and full hands are used first`, () => {
    for (const below of [0, 5, 10, 14]) {
      const at = { x: HERO.x + 4, y: HERO.y + below }
      const looseAt = (p: Vec) => (Math.hypot(p.x - at.x, p.y - at.y) <= 6 ? ROCK_ID : undefined)
      const got = play(at, { x: 1, y: 0 }, world(scale, { looseAt }))
      assert.ok(got.every((g) => g.kind === 'carry' && g.id === ROCK_ID), `${below} below the feet`)
      if (below > 9) continue
      assert.equal(play(at, { x: 1, y: 0 }, world(scale, { looseAt, held: 'clock' }))[0].kind, 'breath')
      assert.equal(play(at, { x: 1, y: 0 }, world(scale, { looseAt, held: 'loose' }))[0].kind, 'windup')
    }
    // With nothing there the ground at the feet is still the hero.
    assert.equal(play({ x: HERO.x, y: HERO.y + 5 }, { x: 1, y: 0 }, world(scale))[0].kind, 'breath')
  })

  test(`scale ${scale}: a kin that stands against the hero can still be held, and a pull there is still a breath`, () => {
    const kin = { x: HERO.x + 14, y: HERO.y - 2 }
    const w = world(scale, { kin })
    const r = recogniser()
    r.down({ x: kin.x + 3, y: kin.y }, 0, w)
    assert.equal(r.tick(0.4, w), null)
    assert.deepEqual(r.tick(0.5, w), { kind: 'sight' })
    assert.equal(play({ x: kin.x + 3, y: kin.y }, { x: 1, y: 0 }, w)[0].kind, 'breath')
    // Nearer the hero's chest than the kin it is the hero, and holding still does nothing.
    const s = recogniser()
    s.down({ x: CHEST.x + 2, y: CHEST.y }, 0, w)
    assert.equal(s.tick(2, w), null)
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

  const mid = throwOf({ x: 1, y: 0 }, 1, { x: 60 / 0.9, y: 0 })
  near(mid.speed, 6, 1e-9)
  near(mid.loft, 22.5, 1e-9)

  // The flick alone: 0.9 * 200 / 60 = 3 m/s, the way the hand went. The throw used to take the flick's speed and
  // throw away its direction, so a hand that swept back sent the thing off at full speed the other way.
  const flick = throwOf({ x: 3, y: 4 }, 0, { x: -200, y: 0 })
  near(flick.speed, 3, 1e-9)
  near(flick.vx / Math.hypot(flick.vx, flick.vy), -1, 1e-9)
  near(flick.vy, 0, 1e-9)
})

/** A press on the hero with a stone in hand, the finger going through `stops` at a steady pace, and the throw. */
function swing(stops: { x: number; t: number }[]) {
  const w = world(2, { held: 'loose' })
  const r = recogniser()
  r.down(CHEST, 0, w)
  let at = { x: 0, t: 0 }
  let g: Gesture | null = null
  for (const s of stops) {
    const n = Math.max(1, Math.round((s.t - at.t) * 60))
    for (let i = 1; i <= n; i++) {
      const p = { x: CHEST.x + at.x + ((s.x - at.x) * i) / n, y: CHEST.y }
      g = r.move(p, at.t + ((s.t - at.t) * i) / n, w)
    }
    at = s
  }
  g = r.up({ x: CHEST.x + at.x, y: CHEST.y }, at.t, w)
  assert.ok(g && g.kind === 'windup')
  return throwOf(g.dir, g.pull, g.flick)
}

test('a throw goes the way the hand goes, and a hand brought back calls it off', () => {
  // Pull right, wait, and let go: along the pull.
  assert.ok(swing([{ x: 60, t: 0.3 }, { x: 60, t: 0.6 }]).vx > 200)
  // Pull right and bring the hand back to the body: the stone is put down, not thrown.
  const off = swing([{ x: 80, t: 0.3 }, { x: 6, t: 0.7 }, { x: 5, t: 0.85 }])
  assert.ok(off.speed < 0.6, `it was let go at ${off.speed} m/s`)
  // Sweep it back fast and let go just before the chest: never off to the right.
  assert.ok(swing([{ x: 80, t: 0.3 }, { x: 8, t: 0.45 }]).vx < 0)
  // Wind back to the left and swing right, letting go before the chest, at it, or past it: always to the right.
  for (const end of [-15, 0, 15]) {
    const th = swing([{ x: -60, t: 0.3 }, { x: end, t: 0.42 }])
    assert.ok(th.vx > 200, `let go at ${end} it left at ${th.vx}`)
    assert.ok(Math.abs(th.vy) < 1e-6)
  }
})

test('over water a hard throw leaves low and flat, and a soft one is the same lob as ever', () => {
  const none = { x: 0, y: 0 }
  const hard = throwOf({ x: 1, y: 0 }, 1, none, true)
  near(hard.speed, 5, 1e-9)
  assert.ok(hard.vz < 0 && hard.loft < 0)
  assert.equal(hard.h, SKIM_H)
  assert.deepEqual(throwOf({ x: 1, y: 0 }, 0.6, none, true), throwOf({ x: 1, y: 0 }, 0.6, none))
  assert.equal(throwOf({ x: 1, y: 0 }, 1, none).h, THROW_H)
  // Water has to lie where the stone will first touch.
  const river = (x: number) => x > 10 && x < 76
  assert.equal(overWater({ x: 0, y: 0 }, { x: 1, y: 0 }, river), true)
  assert.equal(overWater({ x: 0, y: 0 }, { x: 0, y: 1 }, river), false)
  assert.equal(overWater({ x: -40, y: 0 }, { x: 1, y: 0 }, river), false)
  assert.equal(overWater({ x: 0, y: 0 }, none, river), false)
})

// ---------------------------------------------------------------------------------------------------------
// A view that moves, more than one finger, and gestures switched off
// ---------------------------------------------------------------------------------------------------------

/** A walking hero with the view on him: the map slides under a still finger at 104 units a second. */
function walk(scale: number, over: Partial<HandsWorld> = {}) {
  return (t: number): HandsWorld => {
    const x = 104 * t
    return world(scale, {
      hero: { x: HERO.x + x, y: HERO.y },
      kin: undefined,
      toWorld: (px) => ({ x: px.x / scale + x, y: px.y / scale }),
      ...over,
    })
  }
}

for (const scale of SCALES) {
  const PX = { x: OPEN.x * scale, y: OPEN.y * scale }

  test(`scale ${scale}: a tap made on the walk is a tap, where the finger came down`, () => {
    const at = walk(scale)
    for (const hold of [0.06, 0.12, 0.2, 0.4, 1]) {
      const r = recogniserPx()
      r.down(PX, 0, at(0))
      for (let t = 1 / 60; t < hold; t += 1 / 60) {
        assert.equal(r.move({ x: PX.x + (Math.round(t * 60) % 2), y: PX.y }, t, at(t)), null)
        assert.equal(r.tick(t, at(t)), null)
      }
      const g = r.up({ x: PX.x + 1, y: PX.y }, hold, at(hold))
      assert.ok(g && g.kind === 'tap', `held ${hold} s`)
      near(g.at.x, OPEN.x, 1e-9)
      near(g.at.y, OPEN.y, 1e-9)
      assert.equal(r.swallowClick(), false)
    }
  })

  test(`scale ${scale}: a quick tap that slides is a tap; a longer or a slower one is a pull`, () => {
    const w = world(scale)
    const slide = (px: number, s: number): string => {
      const r = recogniserPx()
      r.down(PX, 0, w)
      const n = Math.round(s * 60)
      for (let i = 1; i <= n; i++) r.move({ x: PX.x + (px * i) / n, y: PX.y }, (s * i) / n, w)
      return r.up({ x: PX.x + px, y: PX.y }, s, w)!.kind
    }
    assert.equal(slide(20, 0.15), 'tap')
    assert.equal(slide(30, 0.15), 'lead')
    assert.equal(slide(20, 0.5), 'lead')
    assert.equal(slide(8, 0.5), 'tap')
  })

  test(`scale ${scale}: a still finger keeps leading while the view moves on under it`, () => {
    const at = walk(scale)
    const r = recogniserPx()
    r.down(PX, 0, at(0))
    const there = { x: PX.x + 60, y: PX.y }
    assert.equal(r.move(there, 0.1, at(0.1))?.kind, 'lead')
    for (let i = 7; i <= 60; i++) {
      const g = r.tick(i / 60, at(i / 60))
      assert.ok(g && g.kind === 'lead' && g.phase === 'move')
      near(g.at.x, there.x / scale + (104 * i) / 60, 1e-9)
    }
    // The hero and the view stand still again: nothing new to say.
    assert.equal(r.tick(1.1, at(1)), null)
  })

  test(`scale ${scale}: the flick is the hand's own speed, whatever the view does`, () => {
    const at = walk(scale, { held: 'loose' })
    const r = recogniserPx()
    r.down({ x: CHEST.x * scale, y: CHEST.y * scale }, 0, at(0))
    let g: Gesture | null = null
    for (let i = 1; i <= 24; i++)
      g = r.move({ x: CHEST.x * scale + 5 * i * scale, y: CHEST.y * scale }, i / 60, at(i / 60))
    assert.ok(g && g.kind === 'windup')
    near(g.flick.x, 300, 1e-6)
  })

  test(`scale ${scale}: a second finger or the palm changes nothing`, () => {
    const w = world(scale)
    const r = recogniser()
    r.down(CHEST, 0, w, 11)
    assert.equal(r.move({ x: CHEST.x + 40, y: CHEST.y }, 0.1, w, 11)?.kind, 'breath')
    assert.equal(r.down(OPEN, 0.2, w, 12), null)
    assert.equal(r.move({ x: OPEN.x + 50, y: OPEN.y }, 0.25, w, 12), null)
    assert.equal(r.active(), 'breath')
    assert.equal(r.cancel(12), null)
    assert.equal(r.up(OPEN, 0.3, w, 12), null, 'its lift is not a tap')
    assert.equal(r.active(), 'breath')
    const end = r.up({ x: CHEST.x + 40, y: CHEST.y }, 0.4, w, 11)
    assert.ok(end && end.kind === 'breath' && end.phase === 'end')
    // The next press works, with any pointer.
    r.down(OPEN, 1, w, 13)
    assert.equal(r.up(OPEN, 1.1, w, 13)?.kind, 'tap')
  })

  test(`scale ${scale}: a pull always gets its end, when gestures go off or the lift was lost`, () => {
    const w = world(scale)
    const off = { ...w, off: true }
    const p = { x: CHEST.x + 35, y: CHEST.y }
    const ways: ((r: Recogniser) => Gesture | null)[] = [
      (r) => r.tick(0.2, off),
      (r) => r.move(p, 0.2, off),
      (r) => r.up(p, 0.2, off),
      (r) => r.down(OPEN, 0.2, w),
    ]
    for (const [i, end] of ways.entries()) {
      const r = recogniser()
      r.down(CHEST, 0, w)
      assert.equal(r.move(p, 0.1, w)?.kind, 'breath')
      const g = end(r)
      assert.ok(g && g.kind === 'breath' && g.phase === 'end', `way ${i}`)
      if (i === 3) continue
      assert.equal(r.move(OPEN, 0.3, w), null)
      assert.equal(r.up(OPEN, 0.4, w), null, 'and no tap under the panel')
      assert.equal(r.swallowClick(), true)
    }
    // A press that had not become anything gives nothing when a panel opens over it.
    const r = recogniser()
    r.down(OPEN, 0, w)
    assert.equal(r.tick(0.1, off), null)
    assert.equal(r.up(OPEN, 0.2, off), null)
    assert.equal(r.swallowClick(), true)
  })
}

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

// Extra checks: the numbers the spec states in words, and inputs a real device can send.

test('the flick does not depend on how often pointer events arrive', () => {
  for (const scale of SCALES) {
    for (const hz of [240, 120, 60, 30, 8]) {
      const w = world(scale, { held: 'loose' })
      const r = recogniser()
      const v = 400 // units a second
      r.down(CHEST, 0, w)
      let g: Gesture | null = null
      const n = Math.round(0.5 * hz)
      for (let i = 1; i <= n; i++) g = r.move({ x: CHEST.x + (v * i) / hz, y: CHEST.y }, i / hz, w)
      assert.ok(g && g.kind === 'windup', `${hz} Hz`)
      near(g.flick.x, v, 1e-6 * v, `${hz} Hz flick`)
      near(g.flick.y, 0, 1e-9)
      const end = r.up({ x: CHEST.x + (v * n) / hz, y: CHEST.y }, n / hz, w)
      assert.ok(end && end.kind === 'windup')
      near(end.flick.x, v, 1e-6 * v, `${hz} Hz flick at the lift`)
    }
  }
})

test('a hand that stops and sends no more events lets go with no flick, and a short stop keeps part of it', () => {
  const w = world(2, { held: 'loose' })
  const stop = (wait: number): number => {
    const r = recogniser()
    r.down(CHEST, 0, w)
    let p = CHEST
    for (let i = 1; i <= 18; i++) {
      p = { x: CHEST.x + (300 * i) / 60, y: CHEST.y }
      r.move(p, i / 60, w)
    }
    const g = r.up(p, 0.3 + wait, w)
    assert.ok(g && g.kind === 'windup')
    return g.flick.x
  }
  near(stop(0.2), 0, 1e-9)
  near(stop(0.08), 0, 1e-6)
  // Still for 40 of the last 80 ms: the mean is half the hand speed.
  near(stop(0.04), 150, 1e-6)
  near(stop(0), 300, 1e-6)
})

test('carry velocity is the same 80 ms mean, with direction', () => {
  const w = world(1.44)
  const r = recogniser()
  r.down(ROCK, 0, w)
  let g: Gesture | null = null
  for (let i = 1; i <= 30; i++) g = r.move({ x: ROCK.x - 3 * i, y: ROCK.y + 4 * i }, i / 60, w)
  assert.ok(g && g.kind === 'carry')
  near(g.vel.x, -180, 1e-6)
  near(g.vel.y, 240, 1e-6)
  assert.equal(g.id, ROCK_ID)
})

test('two recognisers fed the same script give the same gestures', () => {
  const w = world(1.44, { held: 'loose' })
  const a = play(CHEST, { x: 0.6, y: -0.8 }, w, 500, 0.4)
  const b = play(CHEST, { x: 0.6, y: -0.8 }, w, 500, 0.4)
  assert.deepEqual(a, b)
  assert.ok(a.length > 10)
})

test('the lungs empty by the closed form, at any step size', () => {
  // d(air)/dt = -(0.4 + 0.6 air) for a full pull, so air(t) = (exp(-0.6 t) - 0.4) / 0.6.
  const exact = (t: number): number => (Math.exp(-0.6 * t) - 0.4) / 0.6
  near(Math.log(2.5) / 0.6, 1.527, 0.001, 'the closed form empties at 1.53 s')
  for (const h of [H, H / 2, 2 * H]) {
    const l: Lungs = { air: 1 }
    const n = Math.round(1 / h)
    for (let i = 0; i < n; i++) breathe(l, true, 1, h)
    near(l.air, exact(1), 0.01, `air after 1 s at h = ${h}`)
  }
  // Two half steps and one whole step agree closely.
  const one: Lungs = { air: 1 }
  const two: Lungs = { air: 1 }
  breathe(one, true, 1, H)
  breathe(two, true, 1, H / 2)
  breathe(two, true, 1, H / 2)
  near(one.air, two.air, 1e-4)
})

test('the lungs survive bad readings', () => {
  const l: Lungs = { air: 0.5 }
  assert.equal(breathe(l, true, NaN, H), 0)
  assert.equal(l.air, 0.5)
  assert.equal(breathe(l, true, -2, H), 0)
  assert.equal(l.air, 0.5)
  breathe(l, true, 1, NaN)
  assert.equal(l.air, 0.5)
  breathe(l, false, 1, -1)
  assert.equal(l.air, 0.5)
  const bad: Lungs = { air: NaN }
  assert.equal(breathe(bad, true, 1, H), 0)
  assert.equal(bad.air, 0)
  const t = throwOf({ x: 1, y: 0 }, NaN, { x: 0, y: 0 })
  assert.equal(t.speed, 0)
})

/** Flies a throw with no drag and returns the range in units and the angle it meets the ground at, degrees. */
function flight(th: { vx: number; vy: number; vz: number }): { range: number; angle: number } {
  const flat = Math.hypot(th.vx, th.vy)
  const z0 = THROW_H * BODY
  const t = (th.vz + Math.sqrt(th.vz * th.vz + 2 * G_BODY * z0)) / G_BODY
  const vzEnd = th.vz - G_BODY * t
  return { range: flat * t, angle: (Math.atan2(-vzEnd, flat) * 180) / Math.PI }
}

test('the two throws the spec describes: a flat flick and a lob', () => {
  const fast = flight(throwOf({ x: 1, y: 0 }, 1, { x: 600, y: 0 }))
  near(fast.range, 180, 6, 'full flick range')
  near(fast.angle, 17, 1, 'full flick meets the water at')
  const lob = flight(throwOf({ x: 1, y: 0 }, 0.8, { x: 0, y: 0 }))
  near(lob.range, 107, 3, 'lob range')
  near(lob.angle, 43, 1, 'lob meets the water at')
  // The stepped flight used above agrees with the closed form.
  const th = throwOf({ x: 1, y: 0 }, 0.8, { x: 0, y: 0 })
  near(land({ x: 0, y: 0 }, th).x, lob.range, 3)
})

test('lobTo is exact by the closed form, and its reach is capped', () => {
  for (const d of [1, 10, 40, 80, 150, 300]) {
    const th = lobTo({ x: 0, y: 0 }, { x: 0, y: -d })
    assert.ok(th.vy < 0 && th.vx === 0)
    near(flight(th).range, d, 1e-6 * d + 1e-9, `${d} units`)
  }
  const cap = flight(lobTo({ x: 0, y: 0 }, { x: 5000, y: 0 })).range
  const capAgain = flight(lobTo({ x: 0, y: 0 }, { x: 900, y: 0 })).range
  near(cap, capAgain, 1e-9)
  assert.ok(cap > 350 && cap < 420, `the longest lob is about 380 units, got ${cap}`)
})

test('a tap after kin sight is a tap again, and its click is not swallowed', () => {
  const w = world(1.44)
  const r = recogniser()
  r.down(KIN, 0, w)
  assert.deepEqual(r.tick(0.6, w), { kind: 'sight' })
  assert.equal(r.active(), null)
  assert.equal(r.move({ x: KIN.x + 50, y: KIN.y }, 0.7, w), null, 'a pull after sight gives nothing')
  assert.equal(r.up(KIN, 0.8, w), null)
  assert.equal(r.swallowClick(), true)
  assert.equal(r.swallowClick(), false)
  r.down(OPEN, 1, w)
  assert.deepEqual(r.up(OPEN, 1.1, w), { kind: 'tap', at: OPEN })
  assert.equal(r.swallowClick(), false)
})

test('gestures turned off in the middle of a still press do not fire sight', () => {
  const w = world(1.44)
  const r = recogniser()
  r.down(KIN, 0, w)
  assert.equal(r.tick(1, { ...w, off: true }), null)
})
