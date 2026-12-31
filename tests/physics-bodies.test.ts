import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  AWAY_AGE,
  AWAY_H,
  flyLight,
  layLeaf,
  LEAF_AFLOAT,
  LEAF_FALL,
  LOOSE,
  pawful,
  ROLL_FREE,
  ROSE_AT,
  ROUGH,
  SEED_FALL,
  SKIP_ANGLE,
  SKIP_KEEP,
  SKIP_SPEED,
  SOFT,
  stepHeavy,
  stepLeaf,
  stepLight,
  type Heavy,
  type Light,
  type LightEnd,
  isWall,
} from '../src/physics/bodies'
import { HEAD_BARE_AT, HEAD_SEEDS, HELD_SEEDS, holdOf, lettingGo } from '../src/physics/heads'
import { LITTER_CELL, litterIn, type LitterProbe } from '../src/physics/litter'
import { eventLog, type EventLog, type Fact } from '../src/physics/log'
import type { Vec } from '../src/physics/num'
import type { Fields, GroundInfo, GroundKind } from '../src/physics/types'
import { AIR, BODY, G, G_BODY, H, WATER } from '../src/physics/units'
import { RACE } from '../src/physics/shows'
import { bendK } from '../src/physics/water'
import { halfH, halfW, onBridge, water } from '../src/land'
import { mulberry32 } from '../src/physics/num'
import { lobTo, throwOf } from '../src/physics/hands'
import { HAND_UP, LOOSE_MAX, LOOSE_REACH, MOVING_MAX, SKIM_SPEED, createLoose, skim, type LooseWorld } from '../src/play/loose'
import { LANDMARKS } from '../src/curiosity/geography'
import { RIVER, valley, walkable } from './valley-fields'

// ---------------------------------------------------------------------------------------------------------
// Small stub worlds
// ---------------------------------------------------------------------------------------------------------

interface Stub {
  t?: number
  wind?: (x: number, y: number, z: number) => Vec
  rise?: (x: number, y: number, z: number) => number
  kind?: (x: number, y: number) => GroundKind
  slope?: Vec
  current?: Vec
}

function world(s: Stub = {}): Fields & { t: number } {
  const kind = s.kind ?? (() => 'grass' as GroundKind)
  return {
    t: s.t ?? 0,
    wind: s.wind ?? (() => ({ x: 0, y: 0 })),
    rise: s.rise ?? (() => 0),
    current: (x, y) => (kind(x, y) === 'water' ? (s.current ?? { x: 0, y: 0 }) : null),
    depth: (x, y) => (kind(x, y) === 'water' ? 1 : 0),
    ground: (x, y): GroundInfo => ({ kind: kind(x, y), slope: s.slope ?? { x: 0, y: 0 }, grip: 1, wet: 0 }),
  }
}

const seed = (over: Partial<Light> = {}): Light => {
  const b: Light = {
    id: 1,
    kind: 'seed',
    x: 0,
    y: 0,
    h: 9,
    vx: 0,
    vy: 0,
    vh: 0,
    age: 0,
    n: 0,
    by: 'hero',
    ox: 0,
    oy: 0,
    lo: 9,
    up: 0,
    windSum: 0,
    rose: false,
    ...over,
  }
  if (over.h !== undefined && over.lo === undefined) b.lo = b.h
  if (over.x !== undefined && over.ox === undefined) b.ox = b.x
  return b
}

/** Fly a light body until it ends, or for `maxT` seconds. */
function fly(b: Light, f: Fields, fall: number, maxT = 200): LightEnd {
  for (let i = 0; i < maxT / H; i++) {
    const end = stepLight(b, H, f, fall)
    if (end !== 'air') return end
  }
  return 'air'
}

const heavy = (over: Partial<Heavy> = {}): Heavy => {
  const b: Heavy = {
    id: 7,
    kind: 'pebble',
    state: 'air',
    x: 0,
    y: 0,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    skips: 0,
    age: 0,
    by: 'hero',
    ox: 0,
    oy: 0,
    t0: 0,
    ...over,
  }
  if (over.x !== undefined && over.ox === undefined) b.ox = b.x
  if (over.y !== undefined && over.oy === undefined) b.oy = b.y
  return b
}

/** A throw along +x at `speed` m/s and `deg` degrees above level, from `z` units up. */
const thrown = (speed: number, deg: number, z: number, over: Partial<Heavy> = {}): Heavy => {
  const a = (deg * Math.PI) / 180
  return heavy({ z, vx: speed * Math.cos(a) * BODY, vz: speed * Math.sin(a) * BODY, ...over })
}

/** Step a heavy body for `secs`, moving the world clock along. Stops early when `until` says so. */
function run(b: Heavy, f: Fields & { t: number }, log: EventLog, secs: number, until?: () => boolean): void {
  for (let i = 0; i < secs / H; i++) {
    stepHeavy(b, H, f, log)
    f.t += H
    if (until?.()) return
  }
}

const kinds = (log: EventLog): string[] => log.all().map((f) => f.kind)
const between = (v: number, lo: number, hi: number, what: string) =>
  assert.ok(v >= lo && v <= hi, `${what}: expected ${lo}..${hi}, got ${v}`)

// ---------------------------------------------------------------------------------------------------------
// Light bodies
// ---------------------------------------------------------------------------------------------------------

test('the constants of light bodies', () => {
  assert.equal(SEED_FALL, 3.4 / AIR)
  assert.equal(LEAF_FALL, 1.2)
  assert.equal(AWAY_H, 84)
  assert.equal(AWAY_AGE, 120)
})

test('a seed takes up 95 percent of the wind within 0.25 s and falls at its fall speed', () => {
  const U = 3
  const f = world({ wind: () => ({ x: U, y: 0 }) })
  const b = seed({ h: 60 })
  for (let i = 0; i < 0.25 / H; i++) assert.equal(stepLight(b, H, f, SEED_FALL), 'air')
  assert.ok(b.vx >= 0.95 * U * AIR, `vx ${b.vx}`)
  assert.ok(b.vx <= U * AIR + 1e-9, 'it never outruns the air')
  between(-b.vh, 0.95 * 3.4, 3.4 + 1e-9, 'fall speed, drawn units a second')
  assert.equal(b.vy, 0)
  // A second later it is simply riding the air: wind speed sideways, fall speed down.
  for (let i = 0; i < 60; i++) stepLight(b, H, f, SEED_FALL)
  assert.ok(Math.abs(b.vx - U * AIR) < 1e-6)
  assert.ok(Math.abs(b.vh + 3.4) < 1e-6)
  // The wind it felt, averaged over the flight, is the wind that blew.
  assert.ok(Math.abs(b.windSum / b.age - U) < 1e-9)
})

test('a leaf answers more slowly than a seed and falls faster', () => {
  const f = world({ wind: () => ({ x: 3, y: 0 }) })
  const s = seed({ h: 60 })
  const l = seed({ h: 60, kind: 'leaf' })
  for (let i = 0; i < 6; i++) {
    stepLight(s, H, f, SEED_FALL)
    stepLight(l, H, f, LEAF_FALL)
  }
  assert.ok(l.vx < s.vx)
  assert.ok(-l.vh > -s.vh)
})

test('range doubles when the wind doubles', () => {
  const reach = (U: number): number => {
    const b = seed()
    assert.equal(fly(b, world({ wind: () => ({ x: U, y: 0 }) }), SEED_FALL), 'down')
    assert.equal(b.h, 0)
    return b.x
  }
  const one = reach(2)
  const two = reach(4)
  assert.ok(one > 20, `a seed from stalk height goes somewhere: ${one}`)
  between(two / one, 1.8, 2.2, 'range ratio')
})

test('a finite patch of rising air lifts, then lets go, and every seed lands beyond it', () => {
  const EDGE = 100
  const f = world({
    wind: () => ({ x: 2, y: 0 }),
    rise: (x) => (x >= 0 && x <= EDGE ? 1.5 : 0),
  })
  for (let k = 0; k < 12; k++) {
    const b = seed({ x: 5 + k * 5, h: 6 + (k % 4) * 3 })
    const start = b.h
    assert.equal(fly(b, f, SEED_FALL), 'down', `seed ${k} lands`)
    assert.ok(b.x > EDGE, `seed ${k} lands beyond the patch, at ${b.x}`)
    assert.ok(b.up > 3, `seed ${k} was lifted: up ${b.up}`)
    assert.ok(b.up <= AWAY_H - start + 1e-9)
    assert.equal(b.h, 0)
    assert.ok(b.age < AWAY_AGE)
  }
})

test('rising air at twice the fall speed carries a seed away, and it never lands', () => {
  const f = world({ wind: () => ({ x: 1, y: 0.5 }), rise: () => 2 * SEED_FALL })
  for (let k = 0; k < 6; k++) {
    const b = seed({ h: 2 + k * 3 })
    let end: LightEnd = 'air'
    for (let i = 0; i < 200 / H && end === 'air'; i++) {
      end = stepLight(b, H, f, SEED_FALL)
      assert.notEqual(end, 'down')
    }
    assert.equal(end, 'away')
    assert.ok(b.h > AWAY_H)
  }
})

test('a seed held up by air that just matches its fall is away once it is too old', () => {
  const b = seed({ h: 20 })
  assert.equal(fly(b, world({ rise: () => SEED_FALL }), SEED_FALL), 'away')
  assert.ok(b.age > AWAY_AGE && b.age < AWAY_AGE + 2 * H)
  assert.ok(Math.abs(b.h - 20) < 1e-6)
})

test('a light body reads the wind at its own height in metres', () => {
  const seen: number[] = []
  const f = world({
    wind: (_x, _y, z) => {
      seen.push(z)
      return { x: 0, y: 0 }
    },
  })
  stepLight(seed({ h: 14 }), H, f, SEED_FALL)
  assert.equal(seen[0], 14 / AIR)
})

// ---------------------------------------------------------------------------------------------------------
// Heavy bodies
// ---------------------------------------------------------------------------------------------------------

test('the table of loose things', () => {
  assert.deepEqual(LOOSE.pebble, {
    mass: 0.05,
    radius: 0.02,
    cd: 0.5,
    e: 0.35,
    mu: 0.6,
    crr: 0.08,
    floats: false,
    rolls: true,
  })
  assert.deepEqual(LOOSE.cone, {
    mass: 0.03,
    radius: 0.03,
    cd: 0.8,
    e: 0.25,
    mu: 0.6,
    crr: 0.15,
    floats: true,
    rolls: true,
  })
  assert.deepEqual(LOOSE.stick, {
    mass: 0.04,
    radius: 0.02,
    cd: 1.0,
    e: 0.2,
    mu: 0.5,
    crr: 1,
    floats: true,
    rolls: false,
  })
  assert.equal(SKIP_ANGLE, 20)
  assert.equal(SKIP_SPEED, 2.5)
  assert.equal(SKIP_KEEP, 0.8)
})

test('a slow pebble flies the range of a thrown point mass, within 3 percent', () => {
  // At 3 m/s the drag on a pebble is tiny, so the textbook range v^2 sin(2a) / g must come out.
  for (const deg of [30, 45, 60]) {
    const log = eventLog()
    const b = thrown(3, deg, 0)
    run(b, world(), log, 3, () => log.all().length > 0)
    const first = log.all()[0]
    const want = ((3 * 3 * Math.sin((2 * deg * Math.PI) / 180)) / G) * BODY
    between(first.x / want, 0.97, 1.03, `range at ${deg} degrees (want ${want}, got ${first.x})`)
    assert.ok(Math.abs(first.angle! - deg) < 1.5, `it comes down as steeply as it went up: ${first.angle}`)
  }
})

test('the flat flick: 8 m/s at 10 degrees from 12 units up', () => {
  const log = eventLog()
  const b = thrown(8, 10, 12)
  run(b, world(), log, 3, () => log.all().length > 0)
  const first = log.all()[0]
  assert.equal(first.kind, 'bounced')
  between(first.x, 160, 200, 'travel')
  between(first.angle!, 15, 20, 'angle to the ground')
  assert.equal(first.far, first.x)
  assert.deepEqual(first.from, { x: 0, y: 0 })
  assert.equal(first.id, 7)
  assert.equal(first.what, 'pebble')
  assert.equal(first.by, 'hero')
  between(first.aloft!, 0.3, 0.45, 'seconds in the air')
})

test('the lob: 4 m/s at 35 degrees from 12 units up', () => {
  const log = eventLog()
  const b = thrown(4, 35, 12)
  run(b, world(), log, 3, () => log.all().length > 0)
  const first = log.all()[0]
  between(first.x, 95, 120, 'travel')
  between(first.angle!, 40, 46, 'angle to the ground')
})

test('over water the flat flick skips and then sinks', () => {
  const log = eventLog()
  const f = world({ kind: () => 'water' })
  const b = thrown(8, 10, 12)
  run(b, f, log, 10)
  const ks = kinds(log)
  const skips = log.all().filter((x) => x.kind === 'skipped')
  assert.ok(skips.length >= 1, `skipped at least once: ${ks}`)
  skips.forEach((s, i) => {
    assert.equal(s.count, i + 1)
    assert.ok(s.angle! < SKIP_ANGLE)
    assert.ok(s.speed! > SKIP_SPEED)
    if (i > 0) {
      assert.ok(s.x > skips[i - 1].x, 'each skip is further on')
      between(s.speed! / skips[i - 1].speed!, SKIP_KEEP - 0.03, SKIP_KEEP, 'speed kept by a skip')
    }
  })
  assert.equal(b.skips, skips.length)
  assert.deepEqual(ks.slice(-2), ['splashed', 'sank'])
  assert.equal(ks.indexOf('splashed'), ks.length - 2, 'one splash, after the last skip')
  assert.equal(b.state, 'sunk')
  // Sunk things stay put.
  const at = { x: b.x, y: b.y }
  run(b, f, log, 1)
  assert.deepEqual({ x: b.x, y: b.y }, at)
  assert.equal(log.all().length, ks.length)
})

test('over water the lob splashes and sinks with no skip', () => {
  const log = eventLog()
  const b = thrown(4, 35, 12)
  run(b, world({ kind: () => 'water' }), log, 5)
  assert.deepEqual(kinds(log), ['splashed', 'sank'])
  assert.equal(b.skips, 0)
  assert.equal(b.state, 'sunk')
  between(log.all()[0].angle!, 40, 46, 'entry angle')
})

test('only pebbles skip: a flat thrown cone splashes and floats', () => {
  const log = eventLog()
  const b = thrown(8, 10, 12, { kind: 'cone' })
  run(b, world({ kind: () => 'water' }), log, 2)
  assert.deepEqual(kinds(log), ['splashed'])
  assert.equal(b.state, 'float')
})

test('a stick floats with the current and beaches where it meets the bank', () => {
  const BANK = 260
  const log = eventLog()
  const f = world({ kind: (x) => (x < BANK ? 'water' : 'grass'), current: { x: 0.5, y: 0 } })
  const b = thrown(3, 40, 12, { kind: 'stick' })
  run(b, f, log, 1.5)
  assert.deepEqual(kinds(log), ['splashed'])
  assert.equal(b.state, 'float')
  assert.equal(b.z, 0)
  const wet = log.all()[0]
  // Give it time to take up the water's speed, then it must ride at the current, drawn at WATER scale.
  run(b, f, log, 2)
  assert.equal(b.state, 'float')
  assert.ok(Math.abs(b.vx - 0.5 * WATER) < 0.05, `drift ${b.vx}`)
  run(b, f, log, 60, () => b.state !== 'float')
  assert.equal(b.state, 'rest')
  assert.deepEqual(kinds(log), ['splashed', 'beached'])
  const beached = log.last('beached')!
  between(beached.x, BANK, BANK + 3, 'it stops at the bank')
  between(
    beached.aloft!,
    (BANK - wet.x) / (0.5 * WATER) - 2,
    (BANK - wet.x) / (0.5 * WATER) + 2,
    'seconds on the water',
  )
  assert.equal(beached.what, 'stick')
  assert.ok(beached.t > wet.t)
  // At rest it does nothing more.
  run(b, f, log, 1)
  assert.equal(kinds(log).length, 2)
})

test('wind over the water nudges a floating thing a little', () => {
  const log = eventLog()
  const f = world({ kind: () => 'water', wind: () => ({ x: 0, y: 5 }), current: { x: 0.4, y: 0 } })
  const b = heavy({ kind: 'cone', state: 'float' })
  run(b, f, log, 3)
  assert.ok(Math.abs(b.vx - 0.4 * WATER) < 0.01)
  assert.ok(Math.abs(b.vy - 0.03 * 5 * WATER) < 0.01)
})

// Rolling is checked on a path. The table's resistance is that of hard ground, and grass adds its own (`SOFT`): a
// pebble that rolled on grass as it does on stone would run away down every hill of the real valley. The ground's
// roughness (`ROUGH`) takes more the faster a thing goes, so the closed forms are those of a steady push against a
// drag that grows with the square of the speed.

/** Speed (m/s) after `t` seconds from rest, and the way gone (m), under a push `a` against the rough ground. */
const rolled = (a: number, t: number) => ({
  v: Math.sqrt(a / ROUGH) * Math.tanh(Math.sqrt(a * ROUGH) * t),
  x: Math.log(Math.cosh(Math.sqrt(a * ROUGH) * t)) / ROUGH,
})
/** How far (m) and how long (s) a thing goes from `v` m/s against a steady resistance `a` and the rough ground. */
const stopping = (a: number, v: number) => ({
  x: Math.log(1 + (ROUGH * v * v) / a) / (2 * ROUGH),
  t: Math.atan(v * Math.sqrt(ROUGH / a)) / Math.sqrt(a * ROUGH),
})
const PATH = (): GroundKind => 'path'

test('a pebble rolls down a 0.2 slope at (5/7) g slope minus rolling resistance', () => {
  const log = eventLog()
  // The slope vector points uphill, so the pebble must run toward -x.
  const f = world({ slope: { x: 0.2, y: 0 }, kind: PATH })
  const b = heavy({ state: 'roll', x: 500 })
  run(b, f, log, 1)
  const want = rolled((5 / 7) * G * 0.2 - LOOSE.pebble.crr * G, 1)
  assert.ok(b.vx < 0, 'downhill')
  between(-b.vx / BODY / want.v, 0.99, 1.01, 'speed against the law')
  between((500 - b.x) / BODY / want.x, 0.99, 1.01, 'distance in the first second')
  assert.equal(b.state, 'roll')
  assert.equal(b.vy, 0)
  assert.equal(b.z, 0)
})

test('a stick slides and does not roll: on a gentle slope it stays at rest', () => {
  const log = eventLog()
  const f = world({ slope: { x: 0.2, y: 0 } })
  const b = heavy({ kind: 'stick', state: 'roll', x: 500 })
  run(b, f, log, 0.5)
  assert.equal(b.state, 'rest')
  assert.equal(b.x, 500)
  assert.deepEqual(kinds(log), ['rested'])
  // On a slope steeper than its friction it slides at g (slope - mu).
  const steep = world({ slope: { x: 0.8, y: 0 } })
  const s = heavy({ kind: 'stick', state: 'roll', x: 500 })
  run(s, steep, eventLog(), 1)
  between(-s.vx / BODY / rolled(G * (0.8 - LOOSE.stick.mu), 1).v, 0.99, 1.01, 'sliding speed')
})

test('a rolling pebble on flat ground slows at crr g and rests', () => {
  const log = eventLog()
  const f = world({ kind: PATH })
  const v0 = 1.2
  const b = heavy({ state: 'roll', vx: v0 * BODY })
  run(b, f, log, 10, () => b.state === 'rest')
  assert.equal(b.state, 'rest')
  assert.deepEqual(kinds(log), ['rested'])
  const stop = stopping(LOOSE.pebble.crr * G, v0)
  between(b.x / BODY / stop.x, 0.97, 1.03, 'stopping distance')
  between(log.all()[0].aloft! / stop.t, 0.9, 1.1, 'stopping time')
  assert.equal(b.vx, 0)
  // Grass gives way under it and stops it sooner.
  const g = heavy({ state: 'roll', vx: v0 * BODY })
  run(g, world(), eventLog(), 10, () => g.state === 'rest')
  between(g.x / BODY / stopping((LOOSE.pebble.crr + SOFT.grass) * G, v0).x, 0.95, 1.05, 'on grass')
  assert.ok(g.x < 0.6 * b.x)
})

test('a pebble that rolls into water splashes and sinks', () => {
  const log = eventLog()
  const b = heavy({ state: 'roll', vx: 1.5 * BODY })
  run(b, world({ kind: (x) => (x > 30 ? 'water' : 'path') }), log, 3)
  assert.deepEqual(kinds(log), ['splashed', 'sank'])
  assert.equal(b.state, 'sunk')
})

test('each bounce reaches e squared of the height before', () => {
  // The cone is dropped from lower: it is light and wide, so on a long fall the air takes some of its speed,
  // and its second bounce is too small to be a bounce at all.
  for (const [kind, drop, want] of [
    ['pebble', 120, 3],
    ['cone', 30, 2],
  ] as const) {
    const e = LOOSE[kind].e
    const log = eventLog()
    const f = world()
    const b = heavy({ kind, z: drop })
    const tops: number[] = [b.z]
    let top = 0
    let seen = 0
    for (let i = 0; i < 5 / H && b.state === 'air'; i++) {
      stepHeavy(b, H, f, log)
      const n = log.all().filter((x) => x.kind === 'bounced').length
      if (n > seen) {
        if (seen > 0) tops.push(top)
        seen = n
        top = 0
      }
      top = Math.max(top, b.z)
    }
    assert.ok(tops.length >= want, `${kind} bounced enough: ${tops}`)
    for (let i = 1; i < want; i++) between(tops[i] / tops[i - 1] / (e * e), 0.9, 1.1, `${kind} bounce ${i}`)
    // In the end it stops bouncing, rolls and rests where it fell.
    run(b, f, log, 5)
    assert.equal(b.state, 'rest')
    assert.deepEqual(kinds(log).slice(-2), ['rolled', 'rested'])
    assert.equal(b.x, 0)
  }
})

test('a bounce rubs speed off along the ground: mu (1 + e) times the downward speed', () => {
  const log = eventLog()
  const b = thrown(4, 35, 12)
  let before = { vx: b.vx, vz: b.vz }
  const f = world()
  for (let i = 0; i < 200 && log.all().length === 0; i++) {
    before = { vx: b.vx, vz: b.vz }
    stepHeavy(b, H, f, log)
  }
  const { e, mu } = LOOSE.pebble
  const hit = log.all()[0]
  const down = hit.speed! * Math.tan((hit.angle! * Math.PI) / 180)
  assert.ok(Math.abs(b.vx / BODY - (hit.speed! - mu * (1 + e) * down)) < 0.05, `after ${b.vx / BODY}`)
  assert.ok(b.vx > 0 && b.vx < before.vx)
  // A steep drop with little sideways speed loses all of it and never turns round.
  const log2 = eventLog()
  const c = heavy({ z: 120, vx: 0.3 * BODY })
  run(c, world(), log2, 2, () => log2.all().length > 0)
  assert.equal(c.vx, 0)
})

test('a pebble thrown at 480 units a second never gets through a wall 4 units thick', () => {
  const WALL = 300
  const kind = (x: number): GroundKind => (x >= WALL && x < WALL + 4 ? 'wall' : 'grass')
  for (let k = 0; k < 40; k++) {
    const log = eventLog()
    const f = world({ kind })
    const tilt = ((k % 5) - 2) * 0.3
    const b = heavy({
      x: 120 + k * 0.731,
      y: k * 1.7,
      z: 20 + (k % 3) * 20,
      vx: 480 * Math.cos(tilt),
      vy: 480 * Math.sin(tilt),
      vz: (k % 4) * 60,
    })
    let bouncedBack = false
    for (let i = 0; i < 6 / H; i++) {
      stepHeavy(b, H, f, log)
      assert.ok(b.x < WALL, `throw ${k} is at ${b.x} after step ${i}`)
      if (b.vx < 0) bouncedBack = true
    }
    assert.ok(bouncedBack, `throw ${k} met the wall and came back`)
    assert.equal(b.state, 'rest')
    assert.notEqual(f.ground(b.x, b.y).kind, 'wall')
  }
})

test('a wall turns back only the blocked part, and keeps e of it', () => {
  const log = eventLog()
  const f = world({ kind: (x) => (x >= 50 && x < 54 ? 'wall' : 'grass') })
  const b = heavy({ x: 49, z: 600, vx: 120, vy: 90 })
  stepHeavy(b, H, f, log)
  assert.ok(b.vx < 0)
  between(-b.vx / 120, LOOSE.pebble.e - 0.01, LOOSE.pebble.e, 'blocked part kept')
  between(b.vy / 90, 0.99, 1, 'free part kept')
  assert.ok(b.x < 50)
})

test('the air drags a thrown thing toward the wind', () => {
  // In still air a fast pebble falls a little short of the drag-free range, never beyond it.
  const log = eventLog()
  const b = thrown(8, 10, 12)
  run(b, world(), log, 2, () => log.all().length > 0)
  const vx = 8 * Math.cos((10 * Math.PI) / 180)
  const vz = 8 * Math.sin((10 * Math.PI) / 180)
  const free = ((vx * (vz + Math.sqrt(vz * vz + 2 * G * 0.2))) / G) * BODY
  assert.ok(log.all()[0].x < free && log.all()[0].x > 0.95 * free)
  // A cone dropped in a side wind is carried downwind.
  const log2 = eventLog()
  const c = heavy({ kind: 'cone', z: 240 })
  run(c, world({ wind: () => ({ x: 0, y: 6 }) }), log2, 3, () => log2.all().length > 0)
  assert.ok(c.y > 1, `carried ${c.y}`)
  assert.ok(Math.abs(c.x) < 1e-9)
})

test('held, resting and sunk things do nothing, and the same throw always ends the same', () => {
  for (const state of ['held', 'rest', 'sunk'] as const) {
    const log = eventLog()
    const b = heavy({ state, z: 10, vx: 50, vz: 50 })
    const was = { ...b }
    run(b, world(), log, 1)
    assert.deepEqual(b, was)
    assert.equal(log.all().length, 0)
  }
  const end = (): Heavy => {
    const b = thrown(6, 25, 12, { vy: 40 })
    run(b, world({ wind: (x, y) => ({ x: Math.sin(x / 40), y: Math.cos(y / 30) }) }), eventLog(), 8)
    return b
  }
  assert.deepEqual(end(), end())
})

test('every fact carries who, what, where from, how long and how far', () => {
  const log = eventLog()
  const f = world({ t: 100 })
  const b = thrown(5, 30, 12, { id: 42, by: 'kin', x: 40, y: 60, vy: 30, t0: 100 })
  run(b, f, log, 8)
  const all = log.all()
  assert.ok(all.length >= 3)
  assert.equal(all.at(-1)!.kind, 'rested')
  let last = 100
  for (const x of all as Fact[]) {
    assert.equal(x.id, 42)
    assert.equal(x.what, 'pebble')
    assert.equal(x.by, 'kin')
    assert.deepEqual(x.from, { x: 40, y: 60 })
    assert.ok(Math.abs(x.far! - Math.hypot(x.x - 40, x.y - 60)) < 1e-9)
    assert.ok(x.aloft! > 0)
    assert.ok(x.t >= last && x.t <= 108)
    last = x.t
  }
  assert.equal(all.at(-1)!.x, b.x)
})

// ---------------------------------------------------------------------------------------------------------
// Dandelion heads
// ---------------------------------------------------------------------------------------------------------

test('holds: a gust thins a head, a gust front takes most, a full breath empties a held clock', () => {
  assert.equal(HEAD_SEEDS, 11)
  assert.equal(HELD_SEEDS, 13)
  assert.equal(HEAD_BARE_AT, 7)
  const MEAN = 4
  let gust = 0
  let front = 0
  let calm = 0
  for (let k = 0; k < 200; k++) {
    const key = 'head:' + k * 37 + ':' + (k % 9)
    calm += lettingGo(key, 0, HEAD_SEEDS, MEAN, MEAN).length
    gust += lettingGo(key, 0, HEAD_SEEDS, 1.45 * MEAN, MEAN).length
    front += lettingGo(key, 0, HEAD_SEEDS, 1.8 * 1.45 * MEAN, MEAN).length
    assert.equal(lettingGo(key, 0, HELD_SEEDS, 10, MEAN, true).length, HELD_SEEDS)
  }
  const all = 200 * HEAD_SEEDS
  assert.equal(calm, 0, 'the mean wind of the hour frees nothing')
  between(gust / all, 0.15, 0.35, 'share freed by an ordinary gust')
  assert.ok(front / all >= 0.7, `share freed by a gust front: ${front / all}`)
})

test('holdOf follows the stated rule and repeats', () => {
  for (let i = 0; i < HEAD_SEEDS; i++) {
    const calm = holdOf('a', i, 0)
    between(calm, 3.2, 4.8, 'base hold')
    assert.equal(holdOf('a', i, 0), calm)
    assert.equal(holdOf('a', i, 2), calm, 'below 3.2 / 1.3 the mean wind does not matter')
    assert.ok(Math.abs(holdOf('a', i, 6) - (calm * 1.3 * 6) / 3.2) < 1e-9)
    assert.equal(holdOf('a', i, 6, true), calm, 'a held clock uses the base hold')
  }
  const set = new Set(Array.from({ length: HEAD_SEEDS }, (_, i) => holdOf('a', i, 0)))
  assert.ok(set.size > 8, 'seeds on one head differ')
})

test('lettingGo never returns a seed that has already gone', () => {
  for (let k = 0; k < 60; k++) {
    const key = 'k' + k
    const mask = (k * 2654435761) & ((1 << HELD_SEEDS) - 1)
    const out = lettingGo(key, mask, HELD_SEEDS, 99, 4)
    for (const i of out) {
      assert.ok(i >= 0 && i < HELD_SEEDS)
      assert.equal(mask & (1 << i), 0)
    }
    let clear = 0
    for (let i = 0; i < HELD_SEEDS; i++) if (!(mask & (1 << i))) clear++
    assert.equal(out.length, clear, 'a very strong wind takes every seed that is left')
    assert.deepEqual(lettingGo(key, (1 << HELD_SEEDS) - 1, HELD_SEEDS, 99, 4), [])
    assert.deepEqual(lettingGo(key, 0, HELD_SEEDS, 0, 4), [])
  }
})

// ---------------------------------------------------------------------------------------------------------
// Litter
// ---------------------------------------------------------------------------------------------------------

const probeOf = (p: Partial<LitterProbe>) => (): LitterProbe => ({
  ground: 'grass',
  underTree: false,
  underConifer: false,
  nearWater: false,
  ...p,
})

test('litter repeats for the same seed and stays inside its cell', () => {
  assert.equal(LITTER_CELL, 128)
  const probe = probeOf({ underTree: true })
  const counts = [0, 0, 0]
  let differs = false
  for (let cx = -6; cx < 6; cx++) {
    for (let cy = -6; cy < 6; cy++) {
      const a = litterIn(cx, cy, 77, probe)
      assert.deepEqual(litterIn(cx, cy, 77, probe), a)
      assert.ok(a.length <= 2)
      counts[a.length]++
      a.forEach((it) => {
        assert.ok(it.x >= cx * LITTER_CELL && it.x < (cx + 1) * LITTER_CELL, `x ${it.x} in cell ${cx}`)
        assert.ok(it.y >= cy * LITTER_CELL && it.y < (cy + 1) * LITTER_CELL, `y ${it.y} in cell ${cy}`)
        assert.match(it.key, new RegExp(`^${it.kind}:${cx}:${cy}:[01]$`))
      })
      assert.equal(new Set(a.map((it) => it.key)).size, a.length)
      if (JSON.stringify(litterIn(cx, cy, 78, probe)) !== JSON.stringify(a)) differs = true
    }
  }
  assert.ok(counts[0] > 20 && counts[1] > 20 && counts[2] > 20, `none, one and two all happen: ${counts}`)
  assert.ok(differs, 'another world seed lays things elsewhere')
})

test('litter respects the probe', () => {
  const kindsIn = (p: Partial<LitterProbe>): Set<string> => {
    const out = new Set<string>()
    for (let cx = 0; cx < 20; cx++)
      for (let cy = 0; cy < 20; cy++) litterIn(cx, cy, 5, probeOf(p)).forEach((it) => out.add(it.kind))
    return out
  }
  assert.deepEqual([...kindsIn({ underTree: true })].sort(), ['leaf', 'stick'])
  assert.deepEqual([...kindsIn({ underConifer: true })], ['cone'])
  assert.deepEqual([...kindsIn({ underTree: true, underConifer: true })].sort(), ['cone', 'leaf', 'stick'])
  assert.deepEqual([...kindsIn({ ground: 'sand' })], ['pebble'])
  assert.deepEqual([...kindsIn({ ground: 'path' })], ['pebble'])
  assert.deepEqual([...kindsIn({ nearWater: true })], ['pebble'])
  assert.equal(kindsIn({}).size, 0, 'open grass has none')
  assert.equal(kindsIn({ ground: 'rock' }).size, 0)
  assert.equal(kindsIn({ ground: 'water', underTree: true, nearWater: true }).size, 0)
  assert.equal(kindsIn({ ground: 'wall', underConifer: true }).size, 0)
  // The probe is asked about the very place the thing is put.
  const half = (x: number): LitterProbe => ({
    ground: x < 640 ? 'water' : 'sand',
    underTree: false,
    underConifer: false,
    nearWater: true,
  })
  for (let cx = 0; cx < 10; cx++)
    for (let cy = 0; cy < 10; cy++) litterIn(cx, cy, 9, half).forEach((it) => assert.ok(it.x >= 640))
})

// ---------------------------------------------------------------------------------------------------------
// The size of the step must not change the answer
// ---------------------------------------------------------------------------------------------------------

test('a seed in a steady wind follows the closed form, whatever the step', () => {
  const U = 4
  const tau = SEED_FALL / G
  const T = 1
  for (const h of [H / 4, H, 2 * H]) {
    const b = seed({ h: 80 })
    const f = world({ wind: () => ({ x: U, y: -U / 2 }) })
    const n = Math.round(T / h)
    for (let i = 0; i < n; i++) stepLight(b, h, f, SEED_FALL)
    const t = n * h
    const lag = tau * (1 - Math.exp(-t / tau))
    assert.ok(Math.abs(b.x - U * AIR * (t - lag)) < 1e-9, `x at step ${h}: ${b.x}`)
    assert.ok(Math.abs(b.y + (U / 2) * AIR * (t - lag)) < 1e-9)
    assert.ok(Math.abs(b.h - (80 - SEED_FALL * AIR * (t - lag))) < 1e-9, `height at step ${h}: ${b.h}`)
    assert.ok(Math.abs(b.vx - U * AIR * (1 - Math.exp(-t / tau))) < 1e-9)
  }
})

test('a seed lands in the same place and at the same time at half and at double the step', () => {
  const land = (h: number): Light => {
    const b = seed()
    const f = world({ wind: () => ({ x: 3, y: 1 }) })
    let end: LightEnd = 'air'
    for (let i = 0; i < 1e5 && end === 'air'; i++) end = stepLight(b, h, f, SEED_FALL)
    assert.equal(end, 'down')
    return b
  }
  const one = land(H)
  // From stalk height (9 units) at 3.4 units a second, plus the short time to get up to speed.
  const tau = SEED_FALL / G
  between(one.age, 9 / 3.4 + tau - 0.002, 9 / 3.4 + tau + 0.002, 'seconds to land')
  between(
    one.x,
    3 * AIR * (9 / 3.4) - 0.05,
    3 * AIR * (9 / 3.4) + 0.05,
    'distance: wind speed times time, less the start',
  )
  for (const h of [H / 2, 2 * H, 0.0131]) {
    const other = land(h)
    assert.ok(Math.abs(other.x - one.x) < 0.01, `x at step ${h}: ${other.x} against ${one.x}`)
    assert.ok(Math.abs(other.y - one.y) < 0.01)
    assert.ok(Math.abs(other.age - one.age) < 0.001, `age at step ${h}`)
    assert.equal(other.h, 0)
    assert.equal(other.lo, 0)
  }
})

test('a step of no time moves nothing, and a broken wind reading counts as still air', () => {
  const b = seed({ h: 20, vx: 5 })
  const was = { ...b }
  for (const h of [0, -1, NaN])
    assert.equal(stepLight(b, h, world({ wind: () => ({ x: 3, y: 0 }) }), SEED_FALL), 'air')
  assert.deepEqual(b, was)
  const bad = world({ wind: () => ({ x: NaN, y: 1 }), rise: () => NaN })
  assert.equal(fly(b, bad, SEED_FALL), 'down')
  assert.ok(Number.isFinite(b.x) && Number.isFinite(b.y) && Number.isFinite(b.windSum))
  const log = eventLog()
  const p = thrown(6, 30, 12)
  run(p, bad, log, 20)
  assert.equal(p.state, 'rest')
  assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y))
  const c = heavy({ kind: 'cone', state: 'float' })
  run(c, world({ kind: () => 'water', wind: () => ({ x: NaN, y: NaN }), current: { x: 0.2, y: 0 } }), log, 3)
  assert.ok(Math.abs(c.vx - 0.2 * WATER) < 0.01 && c.vy === 0)
})

test('a throw with no air to speak of lands where the textbook says, at any step', () => {
  // A slow, short throw: the drag changes the answer by far less than a tenth of a unit.
  const v = 2
  const a = (50 * Math.PI) / 180
  const vx = v * Math.cos(a)
  const vz = v * Math.sin(a)
  const z0 = 12
  const t = (vz + Math.sqrt(vz * vz + 2 * G * (z0 / BODY))) / G
  for (const h of [H / 4, H, 2 * H, 0.0131]) {
    const log = eventLog()
    const b = thrown(v, 50, z0)
    for (let i = 0; i < 1e4 && log.all().length === 0; i++) stepHeavy(b, h, world(), log)
    const hit = log.all()[0]
    assert.ok(Math.abs(hit.x - vx * t * BODY) < 0.25, `x at step ${h}: ${hit.x} against ${vx * t * BODY}`)
    assert.ok(Math.abs(hit.aloft! - t) < 0.002, `time at step ${h}: ${hit.aloft} against ${t}`)
  }
  assert.equal(G_BODY, G * BODY)
})

test('the whole life of a throw, bounces and all, hardly changes with the step', () => {
  const end = (h: number): { b: Heavy; ks: string[] } => {
    const log = eventLog()
    const b = thrown(5, 37, 12)
    for (let i = 0; i < 20 / h; i++) stepHeavy(b, h, world(), log)
    return { b, ks: kinds(log) }
  }
  const one = end(H)
  assert.equal(one.b.state, 'rest')
  for (const h of [H / 2, 2 * H]) {
    const other = end(h)
    assert.deepEqual(other.ks, one.ks)
    assert.ok(Math.abs(other.b.x - one.b.x) < 0.5, `rest place at step ${h}: ${other.b.x} against ${one.b.x}`)
  }
})

test('rolling distance matches the closed form at any step', () => {
  const a = ((5 / 7) * 0.2 - LOOSE.pebble.crr) * G
  for (const h of [H / 4, H, 2 * H]) {
    const b = heavy({ state: 'roll', x: 500 })
    const n = Math.round(1.5 / h)
    for (let i = 0; i < n; i++) stepHeavy(b, h, world({ slope: { x: 0.2, y: 0 }, kind: PATH }), eventLog())
    const want = rolled(a, n * h)
    // Within a hundredth of a unit. With the drag of rough ground a step is not exact, only very close.
    assert.ok(
      Math.abs(500 - b.x - want.x * BODY) < 0.02,
      `distance at step ${h}: ${500 - b.x - want.x * BODY}`,
    )
    assert.ok(Math.abs(-b.vx - want.v * BODY) < 0.02)
  }
  // Uphill it slows, stops, and comes back down: the resistance never pushes it backwards.
  const up = heavy({ state: 'roll', x: 500, vx: 1 * BODY })
  const f = world({ slope: { x: 0.2, y: 0 }, kind: PATH })
  let top = 500
  for (let i = 0; i < 3 / H; i++) {
    stepHeavy(up, H, f, eventLog())
    top = Math.max(top, up.x)
  }
  const climb = stopping(((5 / 7) * 0.2 + LOOSE.pebble.crr) * G, 1).x * BODY
  between((top - 500) / climb, 0.97, 1.03, 'how far it climbs')
  assert.equal(up.state, 'roll')
  assert.ok(up.vx < 0 && up.x < top)
})

test('a floating thing follows the closed form, and still water keeps it afloat', () => {
  for (const h of [H / 2, H, 2 * H]) {
    const b = heavy({ kind: 'stick', state: 'float' })
    const f = world({ kind: () => 'water', current: { x: 0.5, y: 0 } })
    const n = Math.round(1 / h)
    for (let i = 0; i < n; i++) stepHeavy(b, h, f, eventLog())
    const t = n * h
    assert.ok(Math.abs(b.x - 0.5 * WATER * (t - 0.3 * (1 - Math.exp(-t / 0.3)))) < 1e-9, `x at step ${h}`)
  }
  // Ground that is water but gives no current reading is still water, not a bank.
  const log = eventLog()
  const still: Fields & { t: number } = {
    ...world({ kind: () => 'water', wind: () => ({ x: 2, y: 0 }) }),
    current: () => null,
  }
  const c = thrown(3, 40, 12, { kind: 'cone' })
  run(c, still, log, 6)
  assert.deepEqual(kinds(log), ['splashed'])
  assert.equal(c.state, 'float')
  assert.ok(Math.abs(c.vx - 0.03 * 2 * WATER) < 0.01, 'only the wind moves it')
})

test('a thing that lands right against a wall is never wound back into it', () => {
  const kind = (x: number): GroundKind => (x >= 50 && x < 54 ? 'wall' : 'grass')
  for (let k = 0; k < 400; k++) {
    const log = eventLog()
    const f = world({ kind })
    const b = heavy({
      x: 40 + (k % 97) * 0.1,
      z: 0.1 + (k % 13) * 0.3,
      vx: 100 + k * 3,
      vy: (k % 7) * 30 - 90,
      vz: -(k % 5) * 40,
    })
    for (let i = 0; i < 300; i++) {
      stepHeavy(b, H, f, log)
      assert.ok(b.x < 50, `throw ${k} is at ${b.x}`)
      assert.ok(b.z >= 0, `throw ${k} is under the ground: ${b.z}`)
    }
  }
})

test('in still air a thrown thing never gains energy', () => {
  for (let k = 0; k < 60; k++) {
    const log = eventLog()
    const b = heavy({
      kind: (['pebble', 'cone', 'stick'] as const)[k % 3],
      z: 5 + k,
      vx: k * 5,
      vy: -k * 2,
      vz: (k % 9) * 50,
    })
    let was = Infinity
    for (let i = 0; i < 600 && b.state !== 'rest'; i++) {
      stepHeavy(b, H, world(), log)
      const now = G_BODY * b.z + 0.5 * (b.vx * b.vx + b.vy * b.vy + b.vz * b.vz)
      assert.ok(now <= was * (1 + 1e-9) + 1e-6, `throw ${k} gained energy at step ${i}`)
      was = now
    }
  }
})

test('one very long step ends and leaves a sound body', () => {
  const log = eventLog()
  const b = thrown(6, 30, 12)
  stepHeavy(b, 30, world(), log)
  assert.ok(Number.isFinite(b.x) && b.z >= 0)
  assert.ok(kinds(log).includes('bounced'))
  const idle = heavy({ z: 10, vz: 5 })
  const was = { ...idle }
  for (const h of [0, -1, NaN]) stepHeavy(idle, h, world(), log)
  assert.deepEqual(idle, was)
})

test('litter numbers are spread out: places fill the cell and kinds are shared fairly', () => {
  const probe = probeOf({ underTree: true, underConifer: true })
  const seen: Record<string, number> = { cone: 0, stick: 0, leaf: 0 }
  const quarter = [0, 0, 0, 0]
  let n = 0
  for (let cx = -15; cx < 15; cx++) {
    for (let cy = -15; cy < 15; cy++) {
      for (const it of litterIn(cx, cy, 1234, probe)) {
        seen[it.kind]++
        const fx = it.x / LITTER_CELL - cx
        const fy = it.y / LITTER_CELL - cy
        quarter[(fx < 0.5 ? 0 : 1) + (fy < 0.5 ? 0 : 2)]++
        n++
      }
    }
  }
  between(n / 900, 0.8, 1.2, 'things per cell')
  for (const k of ['cone', 'stick', 'leaf']) between(seen[k] / n, 0.25, 0.42, `share of ${k}`)
  for (const q of quarter) between(q / n, 0.19, 0.31, 'share in one quarter of the cell')
})

// ---------------------------------------------------------------------------------------------------------
// On the real valley map
// ---------------------------------------------------------------------------------------------------------

/** A dry summer day after noon, with a light wind. */
const NOON = 200 * 1440 + 780
const real = (() => {
  let t = 0
  return Object.assign(
    valley(7, NOON).at(() => t),
    { set: (v: number) => (t = v) },
  )
})()
/** Steps a thing to its end on the real map, for at most `secs` seconds. */
function send(b: Heavy, log = eventLog(), secs = 60): Heavy {
  for (let i = 0; i < secs / H && !['rest', 'sunk'].includes(b.state); i++) stepHeavy(b, H, real, log)
  return b
}
/** Places a hero can stand, the same ones each time. */
function stands(n: number, seed: number, fits: (x: number, y: number) => boolean = () => true): Vec[] {
  const r = mulberry32(seed)
  const out: Vec[] = []
  while (out.length < n) {
    const p = { x: (r() - 0.5) * 2 * halfW, y: (r() - 0.5) * 2 * halfH }
    if (walkable(p.x, p.y) && fits(p.x, p.y)) out.push(p)
  }
  return out
}
const toss = (p: Vec, speed: number, way: number, kind: Heavy['kind'] = 'pebble'): Heavy => {
  const th = throwOf({ x: Math.cos(way), y: Math.sin(way) }, speed / 5, { x: 0, y: 0 })
  return heavy({ kind, x: p.x, y: p.y, z: HAND_UP, vx: th.vx, vy: th.vy, vz: th.vz })
}

test('real map: a thing let go beside a tree or a rock flies off, though the ground reads as wall there', () => {
  // The hero's wall map and the ground field do not agree to the unit: a few places he can stand read as wall.
  const tight = stands(40, 3, (x, y) => real.ground(x, y).kind === 'wall')
  let stuck = 0
  let all = 0
  for (const p of tight)
    for (let k = 0; k < 8; k++) {
      const way = (k * Math.PI) / 4
      // Only ways that are open to the hero. Thrown straight at the trunk, a stone does drop at the feet.
      const open = [4, 8, 12, 16, 20, 24, 28].every((d) =>
        [-3, 0, 3].every((e) =>
          walkable(p.x + Math.cos(way) * d - Math.sin(way) * e, p.y + Math.sin(way) * d + Math.cos(way) * e),
        ),
      )
      if (!open) continue
      all++
      const b = send(toss(p, 2.5, way))
      if (Math.hypot(b.x - p.x, b.y - p.y) < 8) stuck++
    }
  assert.ok(all > 80, `${all} open ways`)
  assert.ok(stuck <= 0.03 * all, `${stuck} of ${all} throws stuck at the hero's feet`)
})

test('real map: a thing let go inside a wall gets out, and is still turned back by the far side', () => {
  // A wall 60 units thick with the start 5 units inside its near edge.
  const f = world({ kind: (x) => (x >= 0 && x < 60 ? 'wall' : 'grass') })
  const out = thrown(4, 20, 12, { x: 5, ox: 5, vx: -200 })
  run(out, f, eventLog(), 4)
  assert.ok(out.x < -20, `it flew out to ${out.x}`)
  const into = thrown(4, 20, 12, { x: 5, ox: 5, vx: 200 })
  for (let i = 0; i < 4 / H; i++) {
    stepHeavy(into, H, f, eventLog())
    assert.ok(into.x < 20, 'never through the wall')
  }
  assert.equal(into.state, 'rest')
})

test('real map: a pebble let go on a hillside is never lost, and comes to rest', () => {
  let far = 0
  for (const kind of ['pebble', 'cone', 'stick'] as const)
    stands(200, 5).forEach((p, i) => {
      const b = toss(p, 1.5, i, kind)
      let top = 0
      for (let k = 0; k < 20 / H && !['rest', 'sunk', 'float'].includes(b.state); k++) {
        stepHeavy(b, H, real, eventLog())
        if (b.state === 'roll') top = Math.max(top, Math.hypot(b.vx, b.vy))
      }
      assert.ok(b.state !== 'roll' && b.state !== 'air', `${kind} ${i} is still going after 20 s`)
      // The hero walks at 104 units a second.
      assert.ok(top < 150, `${kind} ${i} reached ${top}`)
      if (b.state === 'rest' && Math.hypot(b.x - p.x, b.y - p.y) > 330) far++
    })
  assert.equal(far, 0, 'none is lost beyond the edge of the screen and more')
})

test('real map: a stone skips across the real river and on the pond, when it is thrown hard', () => {
  const spots: { p: Vec; way: number }[] = []
  for (let y = -740; y < 880; y += 27)
    for (const s of [-1, 1]) {
      const p = { x: RIVER.centre(y) + s * (RIVER.half(y) + 9), y }
      if (walkable(p.x, p.y) && !onBridge(p.x - s * 14, y)) spots.push({ p, way: s > 0 ? Math.PI : 0 })
    }
  const pond = LANDMARKS.pond
  for (let k = 0; k < 24; k++) {
    const a = (k * Math.PI) / 12
    const p = { x: pond.x + Math.cos(a) * (pond.rx + 9), y: pond.y + Math.sin(a) * (pond.ry + 9) }
    if (walkable(p.x, p.y)) spots.push({ p, way: a + Math.PI })
  }
  assert.ok(spots.length > 100)
  // A pull alone reaches 5 m/s and is a lob. It takes a flick on top of it to skip a stone.
  for (const speed of [SKIM_SPEED + 0.05, 6.5, 8]) {
    let skipped = 0
    for (const { p, way } of spots) {
      const dir = { x: Math.cos(way), y: Math.sin(way) }
      const hand = ((speed - 5) * BODY) / 0.9
      const th = skim(throwOf(dir, 1, { x: dir.x * hand, y: dir.y * hand }), 'pebble', p, real)
      assert.ok(Math.abs(th.speed - speed) < 1e-9)
      const b = send(heavy({ x: p.x, y: p.y, z: HAND_UP, vx: th.vx, vy: th.vy, vz: th.vz }))
      if (b.skips > 0) skipped++
    }
    assert.ok(skipped >= 0.97 * spots.length, `at ${speed} m/s ${skipped} of ${spots.length} skipped`)
  }
})

test('real map: things reach the water over the bank, and float until they meet a bank', () => {
  // The strip of bank that reads as wall beside the water must not throw things back.
  let wet = 0
  let all = 0
  for (let y = -700; y < 860; y += 13) {
    const p = { x: RIVER.centre(y) - RIVER.half(y) - 12, y }
    if (!walkable(p.x, p.y) || onBridge(p.x + 20, y)) continue
    all++
    const log = eventLog()
    const b = heavy({ x: p.x, y, z: 12, vx: 150, vz: 60, kind: 'stick' })
    for (let i = 0; i < 40 / H && b.state !== 'rest'; i++) stepHeavy(b, H, real, log)
    if (log.last('splashed')) wet++
    if (b.state === 'rest' && log.last('splashed')) assert.ok(log.last('beached'), 'it came ashore')
  }
  assert.ok(wet >= 0.97 * all, `${wet} of ${all} sticks reached the river`)
})

test('real map: a bridge holds up what is let go on it, and what floats goes under', () => {
  const y = 4
  const x = RIVER.centre(y)
  assert.equal(real.ground(x, y).kind, 'water', 'the water runs on under the bridge')
  const b = send(heavy({ x, y, z: 12 }))
  assert.equal(b.state, 'rest')
  assert.ok(Math.hypot(b.x - x, b.y - y) < 2)
  const s = heavy({ kind: 'stick', state: 'float', x: x + 6, y: y - 40 })
  for (let i = 0; i < 12 / H; i++) stepHeavy(s, H, real, eventLog())
  assert.equal(s.state, 'float')
  assert.ok(s.y > y + 30, `it floated through to ${s.y - y} past the middle of the bridge`)
})

test('real map: litter lies where a child can stand, and every loose thing of it can be thrown away', () => {
  const trees = valley(7, NOON).obstacles.filter((o) => o.kind === 'tree')
  const probe = (x: number, y: number): LitterProbe => ({
    ground: real.ground(x, y).kind,
    underTree: trees.some((o) => Math.hypot(o.x - x, o.y - y) < o.r + 16),
    underConifer: false,
    nearWater: [-14, 14].some((d) => water(x + d, y) || water(x, y + d)),
  })
  let n = 0
  for (let cx = -9; cx <= 9; cx++)
    for (let cy = -7; cy <= 7; cy++)
      for (const it of litterIn(cx, cy, 7, probe)) {
        n++
        assert.ok(!water(it.x, it.y))
        if (it.kind === 'leaf') continue
        const b = send(toss(it, 3, n, it.kind))
        assert.ok(['rest', 'sunk', 'float'].includes(b.state))
      }
  assert.ok(n > 30, `${n} things lie about`)
})

// ---------------------------------------------------------------------------------------------------------
// Show seeds and leaves on the water
// ---------------------------------------------------------------------------------------------------------

test('flyLight writes down that a seed rose, landed or left, with its tag and its maker', () => {
  const log = eventLog()
  const f = world({ wind: () => ({ x: 2, y: 0 }), rise: (x) => (x < 60 ? 1 : 0) })
  const seeds = pawful({ x: 0, y: 0 }, 9, 3, 'show', 'show-rise:rock', 40)
  for (const b of seeds) while (flyLight(b, H, f, log) === 'air');
  assert.deepEqual(kinds(log), ['rose', 'landed', 'rose', 'landed', 'rose', 'landed'])
  for (const x of log.all()) {
    assert.equal(x.tag, 'show-rise:rock')
    assert.equal(x.by, 'show')
    assert.ok(x.id >= 40 && x.id < 43)
    assert.deepEqual(x.from, { x: 0, y: 0 })
    assert.ok(x.up! >= ROSE_AT)
  }
  const down = log.last('landed')!
  assert.equal(down.ground, 'grass')
  between(down.wind!, 1.99, 2.01, 'the mean wind it felt')
  // Straight up and away is not a landing.
  const gone = eventLog()
  const lost = pawful({ x: 0, y: 0 }, 9, 1, 'hero')[0]
  while (flyLight(lost, H, world({ rise: () => 2 }), gone) === 'air');
  assert.deepEqual(kinds(gone), ['rose', 'left'])
  assert.ok(!('tag' in gone.all()[0]), 'no tag when it belongs to no show')
  // The same pawful each time.
  assert.deepEqual(pawful({ x: 5, y: 6 }, 9, 5, 'kin'), pawful({ x: 5, y: 6 }, 9, 5, 'kin'))
})

test('a thrown thing carries its show tag into every fact', () => {
  const log = eventLog()
  run(thrown(3, 30, 12, { tag: 'show-x:a' }), world(), log, 8)
  assert.ok(log.all().length > 2 && log.all().every((x) => x.tag === 'show-x:a'))
})

test('a leaf on the water is timed over the finish line, once, at any step', () => {
  const f = world({ kind: (_x, y) => (y < 90 ? 'water' : 'grass'), current: { x: 0, y: 0.5 } })
  for (const h of [H / 2, H, 3 * H]) {
    const log = eventLog()
    const b = layLeaf({ x: 0, y: 0 }, 'show', 9, { finish: 40, tag: 'show-outside:near:out' })
    for (let i = 0; i < 20 / h; i++) stepLeaf(b, h, f, log)
    assert.deepEqual(kinds(log), ['floated', 'beached'])
    const line = log.all()[0]
    assert.equal(line.what, 'leaf')
    assert.equal(line.y, 40)
    assert.equal(line.tag, 'show-outside:near:out')
    // From rest it takes up the speed u of the water with time constant 0.3 s: 40 = u (t - 0.3).
    between(line.aloft!, 40 / 11 + 0.3 - 0.02, 40 / 11 + 0.3 + 0.02, `seconds to the line at step ${h}`)
    assert.equal(b.state, 'beached')
  }
  // With no race there is no line, and still water keeps it until it is soaked through.
  const log = eventLog()
  const b = layLeaf({ x: 0, y: 0 }, 'hero', 1)
  for (let i = 0; i < (LEAF_AFLOAT + 1) / H; i++) stepLeaf(b, H, world({ kind: () => 'water' }), log)
  assert.deepEqual(kinds(log), ['sank'])
  assert.equal(b.state, 'sunk')
})

/** Every full bend of the river, with the race inside it. */
function fullBends(): { x: number; y: number; half: number; k: number }[] {
  const out: { x: number; y: number; half: number; k: number }[] = []
  let k = 0
  let from = 0
  for (let y = -960; y <= 1000; y += 2) {
    const b = RIVER.runs(y) ? bendK(RIVER.curvature(y)) : 0
    const full = Math.abs(b) === 1 ? b : 0
    if (full !== k) {
      k = full
      from = y
    }
    if (full !== 0 && y - from === RACE) out.push({ x: RIVER.centre(from), y: from, half: RIVER.half(from), k })
  }
  return out
}

test('real map: on every full bend the leaf on the outside comes in first', () => {
  const bends = fullBends()
  assert.ok(bends.length >= 18, `${bends.length} bends`)
  let races = 0
  let won = 0
  // A hard wind can blow a leaf ashore. The kin thinks that through beforehand (see the runner test), so the days here
  // are ones of light wind.
  for (const [seed, minute] of [
    [7, NOON],
    [3, 300 * 1440 + 800],
    [5, 300 * 1440 + 800],
  ]) {
    const day = valley(seed, minute)
    assert.ok(day.sky.weather.windSpeed < 6, `wind ${day.sky.weather.windSpeed}`)
    const f = day.at(() => 0)
    for (const r of bends) {
      const time = (n: number): number => {
        const log = eventLog()
        const b = layLeaf({ x: r.x + n * r.half, y: r.y }, 'show', 1, {
          finish: r.y + RACE,
          tag: 'show-outside',
        })
        for (let i = 0; i < 20 / H; i++) stepLeaf(b, H, f, log)
        return log.last('floated')?.aloft ?? Infinity
      }
      races++
      const out = time(-0.5 * r.k)
      const inside = time(0.5 * r.k)
      if (out < inside - 0.5) won++
      // It may meet the bank where the river narrows. It is never beaten on the water.
      else assert.equal(out, Infinity, `bend at ${r.y}: outside ${out}, inside ${inside}`)
    }
  }
  assert.ok(races > 50 && won >= 0.95 * races, `${won} of ${races}`)
})

test('ROLL_FREE: an ordinary roll is over before the ground starts to take hold', () => {
  const log = eventLog()
  run(thrown(5, 20, 12), world(), log, 10)
  assert.ok(log.last('rested')!.aloft! < ROLL_FREE)
})

// ---------------------------------------------------------------------------------------------------------
// The loose things about the hero (src/play/loose.ts)
// ---------------------------------------------------------------------------------------------------------

const OPEN_GROUND: LitterProbe = { ground: 'path', underTree: false, underConifer: false, nearWater: false }
const about = (hero: Vec, fields: Fields & { t: number }, log: EventLog = eventLog()): LooseWorld => ({
  seed: 42,
  sim: fields.t,
  hero,
  fields,
  log,
  probe: () => OPEN_GROUND,
})

test('loose things keep near the hero, no more than 24, each with the same id and place when the hero comes back', () => {
  const pool = createLoose()
  const hero = { x: 0, y: 0 }
  const f = world()
  for (let i = 0; i < 90; i++) pool.step(H, about(hero, f))
  const here = pool.list().map((t) => ({ id: t.id, key: t.key, x: t.x, y: t.y }))
  assert.ok(here.length > 8 && here.length <= LOOSE_MAX, 'things: ' + here.length)
  for (const t of here) assert.ok(Math.hypot(t.x, t.y) <= LOOSE_REACH)
  // One is moved, the hero goes away and comes back.
  const near = pool.nearest(hero, LOOSE_REACH)!
  assert.ok(pool.take(near.id))
  assert.equal(pool.take(here.find((t) => t.id !== near.id)!.id), false, 'one thing at a time')
  pool.drop(about(hero, f), { x: 15, y: 5 })
  for (let i = 0; i < 90; i++) pool.step(H, about(hero, f))
  hero.x = 3000
  for (let i = 0; i < 90; i++) pool.step(H, about(hero, f))
  assert.ok(pool.list().every((t) => !here.some((q) => q.id === t.id)), 'the far ones are put away')
  hero.x = 0
  for (let i = 0; i < 90; i++) pool.step(H, about(hero, f))
  for (const q of here) {
    const t = pool.list().find((r) => r.key === q.key)!
    assert.ok(t, q.key + ' is back')
    assert.equal(t.id, q.id)
    if (q.id !== near.id) assert.deepEqual({ x: t.x, y: t.y }, { x: q.x, y: q.y })
    else assert.ok(Math.hypot(t.x - 15, t.y - 5) < 6, 'the moved one lies where it was left')
  }
  // A new pool for the same seed lays them out the same.
  const again = createLoose()
  for (let i = 0; i < 90; i++) again.step(H, about({ x: 0, y: 0 }, f))
  assert.deepEqual(again.list().map((t) => t.key + t.x).sort(), here.map((t) => t.key + t.x).sort())
})

test('no more than eight things move at once: the one longest afloat goes out of sight', () => {
  const pool = createLoose()
  const f = world({ kind: () => 'water' })
  const w = about({ x: 0, y: 0 }, f)
  const ids = Array.from({ length: MOVING_MAX }, (_, i) => pool.put('stick', i * 9, 0, w, { vx: 0, vy: 0, vz: 0 }))
  for (let i = 0; i < 60; i++) pool.step(H, w)
  assert.equal(pool.list().filter((t) => t.state === 'float').length, MOVING_MAX)
  const id = pool.put('pebble', 5, 40, w)
  assert.ok(pool.take(id))
  assert.ok(pool.toss(w, { x: 0, y: 0 }, throwOf({ x: 1, y: 0 }, 0.5, { x: 0, y: 0 })))
  const moving = pool.list().filter((t) => ['air', 'roll', 'float'].includes(t.state))
  assert.equal(moving.length, MOVING_MAX)
  assert.ok(ids.filter((n) => pool.get(n)).length === MOVING_MAX - 1)
})

test('a thrown leaf goes where the wind goes, floats without soaking, and is written down as a leaf', () => {
  const pool = createLoose()
  const log = eventLog()
  const f = world({ wind: () => ({ x: 0, y: 4 }), kind: (_x, y) => (y > 10 ? 'water' : 'grass'), current: { x: 0, y: 0.5 } })
  const w = about({ x: 0, y: 0 }, f, log)
  const id = pool.put('leaf', 0, 0, w)
  pool.take(id)
  pool.toss(w, { x: 0, y: 0 }, throwOf({ x: 1, y: 0 }, 1, { x: 200, y: 0 }))
  for (let i = 0; i < 60 * 8; i++) {
    f.t += H
    pool.step(H, { ...w, sim: f.t })
  }
  const t = pool.get(id)!
  assert.ok(t.y > 40 && Math.abs(t.x) < 12, `it did not go the way it was thrown: ${t.x}, ${t.y}`)
  assert.equal(t.state, 'float', 'eight seconds on, still afloat')
  assert.deepEqual([...new Set(log.all().map((q) => q.what))], ['leaf'])
  assert.deepEqual(log.all().map((q) => q.kind), ['thrown', 'splashed'])
})

test('real map: what is tapped into the river, or beside it, is never lost at the bank', () => {
  const lost: string[] = []
  let ashore = 0
  for (const kind of ['stick', 'cone', 'pebble'] as const)
    for (const [y, side] of Array.from({ length: 80 }, (_, i) => [-700 + 39 * (i >> 1), i % 2 ? 1 : -1])) {
      const from = { x: RIVER.centre(y) + side * (RIVER.half(y) + 14), y }
      if (!walkable(from.x, from.y) || onBridge(from.x - side * 20, y)) continue
      const bank = [[8, -25], [14, 0]]
      // On the strip of bank that nobody walks on, just in the water, and in the middle of the river.
      for (const [out, down] of kind === 'pebble' ? bank : [...bank, [20, 0], [RIVER.half(y) + 14, 0]]) {
        const to = { x: from.x - side * out, y: y + down }
        const pool = createLoose()
        const w = (sim: number, hero: Vec): LooseWorld => ({
          seed: 42,
          sim,
          hero,
          fields: real,
          log: eventLog(),
          probe: () => ({ ground: 'wall', underTree: false, underConifer: false, nearWater: false }),
        })
        const id = pool.put(kind, from.x, from.y, w(0, from))
        assert.ok(pool.take(id))
        pool.toss(w(0, from), from, lobTo(from, to), 'hero', true)
        let t = pool.get(id),
          last = { ...t! }
        // The hero goes along beside it as far as the map goes, so it is never out of sight downstream.
        for (let i = 0; i < 90 / H && t && t.state !== 'rest' && t.y < halfH; i++) {
          pool.step(H, w(i * H, { x: t.x, y: t.y }))
          t = pool.get(id)
          if (t) last = { ...t }
        }
        // A pebble sinks, and what rolls into a bush or behind a rock is out of reach. The bank itself takes nothing.
        if (!t && last.state !== 'sunk' && !isWall(real, last.x, last.y)) lost.push(`${kind} from y ${y} on the ${side < 0 ? 'west' : 'east'} bank, ${Math.round(out)} units out`)
        else if (t?.state === 'rest') ashore++
      }
    }
  assert.ok(ashore > 60, `${ashore} came to rest`)
  assert.deepEqual(lost, [])
})

test('a hard pebble throw toward water leaves the hand low enough to skip, and no other throw is changed', () => {
  const river = world({ kind: (x) => (x > 12 && x < 80 ? 'water' : 'grass') })
  const from = { x: 0, y: 0 }
  for (const speed of [5.7, 6.5, 8]) {
    const t = throwOf({ x: 1, y: 0 }, 1, { x: ((speed - 5) * BODY) / 0.9, y: 0 })
    const s = skim(t, 'pebble', from, river)
    assert.ok(Math.abs(s.speed - t.speed) < 1e-9 && s.loft <= 0, 'the same speed, let go low')
    assert.ok(Math.abs(Math.hypot(s.vx, s.vy, s.vz) - Math.hypot(t.vx, t.vy, t.vz)) < 1e-6)
    const log = eventLog()
    const b: Heavy = { id: 1, kind: 'pebble', state: 'air', x: 0, y: 0, z: HAND_UP, vx: s.vx, vy: s.vy, vz: s.vz, skips: 0, age: 0, by: 'hero', ox: 0, oy: 0, t0: 0 }
    for (let i = 0; i < 200; i++) stepHeavy(b, H, river, log)
    assert.ok(log.last('skipped'), 'it skips at ' + speed)
  }
  const hard = throwOf({ x: 1, y: 0 }, 1, { x: 300, y: 0 })
  assert.equal(skim(hard, 'stick', from, river), hard)
  assert.equal(skim(hard, 'pebble', from, world()), hard, 'no water ahead')
  assert.equal(skim(hard, 'pebble', { x: 200, y: 0 }, river), hard, 'water behind')
  const soft = throwOf({ x: 1, y: 0 }, 0.6, { x: 0, y: 0 })
  assert.equal(skim(soft, 'pebble', from, river), soft)
})
