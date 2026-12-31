import assert from 'node:assert/strict'
import { test } from 'node:test'
import { distance, type Point } from '../src/land'
import type { Id } from '../src/game'
import { stepHeavy, type Heavy, type HeavyState, type LooseKind } from '../src/physics/bodies'
import { HAND_UP } from '../src/play/loose'
import { eventLog } from '../src/physics/log'
import { throwOf } from '../src/physics/hands'
import type { Fields } from '../src/physics/types'
import { H } from '../src/physics/units'
import { freshLife } from '../src/play/kinlife'
import { GIVE, KEEP_FOR, LATER, WAYS, comesDown, fetchPose, freshFetch, stepFetch, type Fetch, type FetchEvent, type Way } from '../src/play/romp'

// What a throw does to each of the six (src/play/romp.ts), with the real flight of the thing (src/physics/bodies.ts).

const seconds = (s: number) => Math.round(s / H)
const RIVER = 150

/** Open grass, and east of `RIVER` a river that runs south. */
function fieldsOf(o: { wind?: number; river?: boolean } = {}): Fields {
  const wet = (x: number) => !!o.river && x > RIVER
  return {
    t: 0,
    wind: () => ({ x: 0, y: o.wind ?? 0 }),
    rise: () => 0,
    current: (x) => (wet(x) ? { x: 0, y: 0.6 } : null),
    depth: (x) => (wet(x) ? 0.8 : 0),
    ground: (x) => ({ kind: wet(x) ? 'water' : 'grass', slope: { x: 0, y: 0 }, grip: 1, wet: 0 }),
  }
}

function game(id: Id, o: { kind?: LooseKind; pull?: number; river?: boolean; dir?: Point; kin?: Point; seedAt?: number; hand?: boolean; leave?: boolean } = {}) {
  const f = fieldsOf(o),
    hero = { x: 0, y: 0 },
    k = freshLife(o.kin ?? { x: -28, y: 6 }),
    way: Way = WAYS[id],
    t = throwOf(o.dir ?? { x: 1, y: 0.1 }, o.pull ?? 0.8, { x: 0, y: 0 }),
    log = eventLog(),
    b: Heavy = {
      id: 5, kind: o.kind ?? 'cone', state: 'air', x: 6, y: 0, z: HAND_UP, vx: t.vx, vy: t.vy, vz: t.vz,
      skips: 0, age: 0, by: 'hero', ox: 6, oy: 0, t0: 0,
    } as Heavy
  let state: HeavyState = o.hand ? 'held' : 'air',
    mouth = false,
    time = 0
  const fetch: Fetch = freshFetch(5),
    events: (FetchEvent & { at: number; t: number })[] = [],
    trail: Point[] = [],
    phases: Fetch['phase'][] = ['run'],
    things: { x: number; y: number; z: number; state: HeavyState }[] = []
  const w = () => ({
    id,
    thing: { x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, state },
    hero,
    open: (x: number, _y: number) => !(o.river && x > RIVER),
    water: (x: number, _y: number) => !!o.river && x > RIVER,
    grip: () => 1,
    seedNear: o.seedAt !== undefined && time > o.seedAt,
    leave: () => !!o.leave,
    rand: () => 0.4,
  })
  const step = (n = 1) => {
    for (let i = 0; i < n; i++) {
      time += H
      if (state !== 'held') {
        b.state = state
        stepHeavy(b, H, f, log)
        state = b.state
      }
      for (const e of stepFetch(fetch, k, way, H, w())) {
        events.push({ ...e, at: distance(k, hero), t: time } as never)
        if (e.kind === 'took') {
          assert.notEqual(o.hand, true, 'never out of a hand')
          mouth = true
          state = 'held'
        } else if (e.kind === 'gave') {
          assert.ok(mouth, 'it can only give what it has')
          mouth = false
          Object.assign(b, { x: e.at.x, y: e.at.y, z: Math.max(5, k.hop), vx: 0, vy: 0, vz: 0, skips: 0 })
          state = 'air'
        } else if (e.kind === 'tossed') {
          assert.ok(!mouth)
          // Straight there, for the test.
          const d = distance(b, e.to)
          Object.assign(b, { z: 4, vx: ((e.to.x - b.x) / d) * d * 2.2, vy: ((e.to.y - b.y) / d) * d * 2.2, vz: 110, skips: 0 })
          state = 'air'
        } else if (mouth) {
          mouth = false
          Object.assign(b, { x: k.x, y: k.y, z: 5, vx: 0, vy: 0, vz: 0 })
          state = 'air'
        }
      }
      if (mouth) Object.assign(b, { x: k.x + k.face * 9, y: k.y, z: 7 + k.hop })
      if (phases.at(-1) !== fetch.phase) phases.push(fetch.phase)
      trail.push({ x: k.x, y: k.y })
      things.push({ x: b.x, y: b.y, z: b.z, state })
    }
  }
  const until = (test: () => unknown, s: number, what: string) => {
    for (let i = 0; i < seconds(s); i++) {
      if (test()) return time
      step()
    }
    return assert.fail(`${id} ${what}: ${fetch.phase} got ${fetch.got} lost ${fetch.lost}, at ${k.x.toFixed(0)}, ${k.y.toFixed(0)}, the thing ${state} at ${b.x.toFixed(0)}, ${b.y.toFixed(0)}`)
  }
  const smooth = () => {
    for (let i = 1; i < trail.length; i++) assert.ok(distance(trail[i], trail[i - 1]) <= 172 * H + 1e-6, `${id}: a jump at step ${i}`)
  }
  return { k, b, hero, fetch, events, phases, trail, things, step, until, smooth, way, kinds: () => events.map((e) => e.kind), state: () => state }
}

test('it guesses where a throw comes down by gravity alone, within 10 units in still air', () => {
  const f = fieldsOf(),
    log = eventLog()
  for (const kind of ['pebble', 'stick', 'cone'] as LooseKind[])
    for (const pull of [0.3, 0.5, 0.7]) {
      const t = throwOf({ x: 0.8, y: -0.6 }, pull, { x: 0, y: 0 }),
        b = { id: 1, kind, state: 'air', x: 0, y: 0, z: HAND_UP, vx: t.vx, vy: t.vy, vz: t.vz, skips: 0, age: 0, by: 'hero', ox: 0, oy: 0, t0: 0 } as Heavy,
        guess = comesDown(b)
      let down: Point | undefined
      for (let i = 0; i < 600 && !down; i++) {
        const was = b.vz
        stepHeavy(b, H, f, log)
        if (b.state !== 'air' || (was < 0 && b.vz > 0)) down = { x: b.x, y: b.y }
      }
      assert.ok(down && distance(down, guess) < 10, `${kind} at ${pull}: ${distance(down!, guess).toFixed(1)} units out`)
    }
  // From a hand that is still, it is straight below.
  assert.deepEqual(comesDown({ x: 3, y: 4, z: 30, vx: 0, vy: 0, vz: 0 }), { x: 3, y: 4 })
})

test('pip runs, picks it up and brings it to the feet of the child', () => {
  const m = game('pip')
  m.until(() => m.fetch.phase === 'done', 14, 'brings it')
  assert.deepEqual(m.kinds(), ['took', 'gave'])
  m.step(60)
  assert.equal(m.state(), 'rest')
  assert.ok(distance(m.b, m.hero) < 34, `${distance(m.b, m.hero)} units from the child`)
  assert.ok(distance(m.b, m.hero) > 8)
  m.smooth()
})

test('a seed floats by, and pip forgets what it was doing', () => {
  const m = game('pip', { seedAt: 1.2 })
  m.until(() => m.fetch.phase === 'done', 4, 'lets it be')
  assert.deepEqual(m.kinds().at(-1), 'gaveUp')
  // Nobody else is taken in by one.
  const e = game('ember', { seedAt: 1.2 })
  e.until(() => e.fetch.phase === 'guard', 8, 'has it')
})

test('ember lies down on it and gives it up for a stroke, and for nothing less', () => {
  const m = game('ember')
  m.until(() => m.fetch.phase === 'guard', 8, 'lies on it')
  m.step(seconds(20))
  assert.equal(m.fetch.phase, 'guard', 'it is very comfortable')
  assert.ok(fetchPose(m.fetch, m.k, m.way, false).lie)
  assert.deepEqual(m.kinds(), ['took'])
  m.fetch.stroked = true
  m.until(() => m.fetch.phase === 'done', 10, 'gives it')
  assert.deepEqual(m.kinds(), ['took', 'gave'])
  m.step(60)
  assert.ok(distance(m.b, m.hero) < 34)
  m.smooth()
  // Nobody strokes it: after a while it has had enough of that, and leaves it there.
  const n = game('ember')
  n.until(() => n.fetch.phase === 'done', KEEP_FOR + 12, 'gets up')
  assert.equal(n.kinds().at(-1), 'gaveUp')
})

test('dew swims for it and noses it in, where the others stop at the bank', () => {
  const o = { kind: 'stick' as const, river: true, pull: 0.95, kin: { x: 60, y: 0 }, dir: { x: 1, y: 0 } }
  const m = game('dew', { ...o, kin: { x: 80, y: 6 } })
  Object.assign(m.b, { x: 120 })
  m.until(() => m.state() === 'float', 4, 'it floats')
  m.until(() => m.fetch.phase === 'done', 20, 'brings it')
  assert.deepEqual(m.kinds(), ['took', 'gave'])
  assert.ok(m.trail.some((p) => p.x > RIVER + 4), 'it swam')
  assert.ok(m.k.x < RIVER, 'and came out again')
  assert.ok(distance(m.k, m.hero) < 40)
  assert.ok((fetchPose(m.fetch, m.k, m.way, true).dip ?? 0) > 6, 'low in the water')
  m.smooth()
  for (const id of ['pip', 'ember', 'volt', 'stone'] as Id[]) {
    const n = game(id, { ...o, kin: { x: 80, y: 6 } })
    Object.assign(n.b, { x: 120 })
    // A Zipfinch may have it out of the air before it is ever wet: this one is behind it, and too late.
    if (id === 'volt') Object.assign(n.b, { x: 175 })
    n.until(() => n.fetch.phase === 'done', 20, 'lets it go')
    assert.equal(n.kinds().at(-1), 'gaveUp', id)
    assert.ok(!n.kinds().includes('took'), id)
    if (id !== 'volt') assert.ok(n.trail.every((p) => p.x <= RIVER + 1), `${id} stays out of the water`)
  }
})

test('what the river takes is watched, and then it looks round at the child', () => {
  const m = game('pip', { kind: 'stick', river: true, kin: { x: 80, y: 6 } })
  Object.assign(m.b, { x: 120 })
  m.until(() => m.fetch.lost, 8, 'it stops at the bank')
  m.step(30)
  assert.equal(m.k.face, 1, 'it looks after it')
  m.until(() => m.k.face === -1, 4, 'then at the child')
  assert.notEqual(m.fetch.phase, 'done')
  m.until(() => m.fetch.phase === 'done', 3, 'and that was that')
  assert.deepEqual(m.kinds(), ['gaveUp'])
  // A pebble sinks: there is nothing to run for.
  const p = game('stone', { kind: 'pebble', river: true, kin: { x: 80, y: 6 } })
  Object.assign(p.b, { x: 170, z: 4, vz: -40, vx: 20 })
  p.until(() => p.fetch.phase === 'done', 9, 'lets it be')
  assert.deepEqual(p.kinds(), ['gaveUp'])
})

test('volt takes it out of the air and lets it fall from up there', () => {
  // Thrown over its head.
  const m = game('volt', { kin: { x: 60, y: 8 } })
  m.until(() => m.kinds().includes('took'), 4, 'has it')
  assert.equal((m.events[0] as { air?: boolean }).air, true, 'before it came down')
  m.until(() => m.kinds().includes('gave'), 8, 'lets go')
  assert.ok(m.b.z > 14, `from ${m.b.z} up`)
  m.step(90)
  assert.equal(m.state(), 'rest')
  assert.ok(distance(m.b, m.hero) < 50)
  m.until(() => m.fetch.phase === 'done', 4, 'is done')
  // One that has come down is picked up from the ground: that will do as well.
  const n = game('volt', { kin: { x: -140, y: 30 } })
  n.until(() => n.fetch.phase === 'done', 12, 'brings it')
  assert.deepEqual(n.kinds(), ['took', 'gave'])
})

test('stone: a long pause, and then back it comes, off the forehead', () => {
  const m = game('stone')
  m.until(() => m.fetch.phase === 'hold', 10, 'gets there')
  const from = m.events.length,
    t0 = m.until(() => m.fetch.phase === 'back', 8, 'has thought about it')
  assert.ok(t0 > 2)
  m.until(() => m.events.length > from && m.events.at(-1)!.kind === 'tossed', 6, 'gives it a push')
  const to = (m.events.at(-1) as unknown as { to: Point }).to
  assert.ok(Math.abs(distance(to, m.hero) - GIVE) < 1, 'to the feet of the child')
  assert.ok(!m.kinds().includes('took'), 'it never takes it in its mouth')
  m.until(() => m.fetch.phase === 'done', 5, 'done')
  m.smooth()
  // One that hits it on the way bounces off, once, and it has not moved.
  const n = game('stone', { kin: { x: 70, y: 6 }, pull: 0.55 })
  Object.assign(n.b, { x: 56, z: 14, vz: 0, vx: 60, vy: 8 })
  n.until(() => n.kinds().includes('tossed'), 2, 'tok')
  assert.equal(n.fetch.bumped, true)
  n.until(() => n.fetch.phase === 'done', 20, 'and then the rest')
  assert.equal(n.kinds().filter((q) => q === 'tossed').length, 2)
})

test('luna never moves. A minute later it sets the thing down, from the other side', () => {
  const m = game('luna', { kin: { x: -28, y: 6 } })
  m.step(seconds(LATER - 1))
  assert.deepEqual(m.kinds(), [])
  assert.ok(distance(m.k, { x: -28, y: 6 }) < 0.01, 'not a step')
  m.until(() => m.fetch.phase === 'done', 12, 'has set it down')
  assert.deepEqual(m.kinds(), ['took', 'gave'])
  assert.ok(m.events[1].t > LATER)
  m.step(60)
  assert.ok(m.b.x < -4, 'thrown east, back in the west')
  assert.ok(distance(m.b, m.hero) < 40)
  // Somebody has picked it up in the meantime: then there is nothing to bring.
  const n = game('luna', { hand: true })
  n.step(5)
  assert.equal(n.fetch.phase, 'done')
})

test('never out of a hand, whoever it is, and never what must be left', () => {
  for (const id of Object.keys(WAYS) as Id[]) {
    const m = game(id, { hand: true })
    m.step(seconds(20))
    assert.equal(m.fetch.phase, 'done')
    assert.ok(!m.kinds().includes('took') && !m.kinds().includes('tossed'), id)
    if (id === 'luna' || id === 'volt') continue
    const n = game(id, { leave: true })
    n.until(() => n.fetch.phase === 'done', 12, 'leaves it')
    assert.deepEqual(n.kinds(), ['gaveUp'], id)
  }
})

test('every way comes to its end, whichever way the throw goes', () => {
  for (const id of Object.keys(WAYS) as Id[])
    for (const pull of [0.3, 0.6, 1])
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2,
          m = game(id, { pull, dir: { x: Math.cos(a), y: Math.sin(a) }, kind: i % 2 ? 'stick' : 'cone' })
        m.until(() => m.fetch.phase === 'done', KEEP_FOR + LATER, `pull ${pull}, way ${i}`)
        m.smooth()
      }
})
