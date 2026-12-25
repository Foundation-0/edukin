// The hand in the valley: what a press means, what the button says, the way walked, and a pebble in the river.
import assert from 'node:assert/strict'
import test from 'node:test'
import {
  FINGER_PX,
  HOLD,
  SLOW_TAP,
  around,
  hits,
  leads,
  press,
  wasTap,
  wayRound,
} from '../src/play/finger'
import { LOOSE_NAMES, doingWords, sameDoing } from '../src/play/doing'
import { chooseInteraction } from '../src/play/priority'
import { createLoose, skim } from '../src/play/loose'
import { createRings } from '../src/play/rings'
import { TAP_PX, lobTo, recogniser } from '../src/physics/hands'
import { Trails, river, water } from '../src/land'
import { eventLog } from '../src/physics/log'
import type { Fields } from '../src/physics/types'
import { WATER } from '../src/physics/units'

const at = (x: number, y: number) => ({ x, y })

test('a quick press is a tap, wherever it lands', () => {
  for (const bare of [true, false]) {
    const p = press(5, bare)
    assert.equal(leads(p, 5.1), false)
    assert.equal(wasTap(p, 5.1), true)
  }
})
test('holding the ground leads, and a slow tap on it is still a tap', () => {
  const p = press(5, true)
  assert.equal(leads(p, 5 + HOLD - 0.01), false)
  assert.equal(leads(p, 5 + HOLD + 0.001), true)
  assert.equal(
    wasTap(p, 5 + SLOW_TAP - 0.05),
    true,
    'the hero has a head start, and goes the rest of the way',
  )
  assert.equal(wasTap(p, 5 + SLOW_TAP + 0.05), false, 'a real lead ends where the finger lifts')
})
test('holding a thing waits for the finger to lift, however long that is', () => {
  const p = press(5, false)
  assert.equal(leads(p, 9), false)
  assert.equal(wasTap(p, 9), true)
})
test('sliding away from the hero leads, at once, and is never a tap', () => {
  const hands = recogniser(),
    w = { hero: at(0, 0), held: 'none' as const, looseAt: () => undefined, scale: 1, off: false }
  hands.down(at(80, 40), 5, w)
  assert.equal(hands.move(at(82, 43), 5.05, w), null, 'a finger that rolls a little is still tapping')
  assert.equal(hands.move(at(80 + TAP_PX, 40), 5.1, w)?.kind, 'lead')
  // Coming back to where it began does not turn it into a tap again.
  hands.move(at(80, 40), 5.15, w)
  assert.equal(hands.up(at(80, 40), 5.2, w)?.kind, 'lead')
  assert.equal(hands.swallowClick(), true)
})
test('a small box is as big as a finger for a finger, and no bigger than it is for a mouse', () => {
  const box = { x: 100, y: 100, w: 40, h: 17 }
  assert.equal(hits(at(100, 115), box), false)
  assert.equal(hits(at(100, 115), box, FINGER_PX), true)
  assert.equal(hits(at(100, 125), box, FINGER_PX), false)
  assert.equal(hits(at(119, 100), box, 10), true, 'a box wider than a finger keeps its own width')
})
test('a blunt finger looks close by first and never far', () => {
  const pts = around(at(0, 0), 6)
  assert.equal(pts.length, 24)
  const far = pts.map((p) => Math.hypot(p.x, p.y))
  for (let i = 1; i < far.length; i++) assert.ok(far[i] >= far[i - 1] - 1e-9, 'nearest first')
  assert.ok(Math.max(...far) <= 6.001)
})

/** Open ground but for a round trunk at (0, 0). */
const trunk = (r: number) => (x: number, y: number) => Math.hypot(x, y) > r
const dry = () => false
test('walking straight at a trunk goes round the nearer side of it', () => {
  const open = trunk(8)
  const up = wayRound(at(3, 12), at(0, -1), open, dry)
  assert.ok(up && up.x > 0.9, 'the hero stands to the right of its middle, so right is nearer')
  const down = wayRound(at(-3, 12), at(0, -1), open, dry)
  assert.ok(down && down.x < -0.9)
  assert.equal(wayRound(at(30, 12), at(0, -1), open, dry), undefined, 'nothing in the way, nothing to do')
  assert.equal(wayRound(at(3, 12), at(0, 0), open, dry), undefined, 'standing still')
})
test('the way round is walked to its end: the hero comes out beyond the trunk', () => {
  const open = trunk(8)
  const p = at(1, 20)
  for (let i = 0; i < 400 && p.y > -20; i++) {
    const side = wayRound(p, at(0, -1), open, dry),
      v = side ?? at(0, -1)
    if (open(p.x + v.x, p.y + v.y)) {
      p.x += v.x
      p.y += v.y
    }
  }
  assert.ok(p.y <= -20, 'past it: ' + JSON.stringify(p))
  assert.ok(Math.abs(p.x) < 20, 'and not far off the line')
})
test('a long wall has no way round, and nobody drifts along a river bank', () => {
  const wall = (_x: number, y: number) => y > 0
  assert.equal(wayRound(at(0, 4), at(0, -1), wall, dry), undefined)
  assert.equal(
    wayRound(at(3, 12), at(0, -1), trunk(8), () => true),
    undefined,
    'water ahead',
  )
  // A slanting push slides along the wall by itself (slideMove): no side step on top of it.
  assert.equal(wayRound(at(0, 4), at(0.7, -0.7), wall, dry), undefined)
})

test('a held clock is for blowing even when something else was meant; a ripe one waits for what was meant', () => {
  const near = { clock: 10, specimen: { gap: 12, patch: false } }
  assert.equal(chooseInteraction({ held: false, ...near }), 'pick')
  assert.equal(chooseInteraction({ held: false, ...near, meant: true }), 'other')
  assert.equal(chooseInteraction({ held: true, ...near, meant: true }), 'blow')
})
test('the button names what it does and what it does it to', () => {
  assert.equal(doingWords({ act: 'blow' }), 'Blow')
  assert.equal(doingWords({ act: 'touch', verb: 'Shake', name: 'Unknown tree' }), 'Shake · Unknown tree')
  assert.equal(doingWords({ act: 'touch', verb: 'Dip a hand in', name: 'River' }), 'Dip a hand in · River')
  assert.equal(doingWords({ act: 'examine', name: 'Oak' }), 'Examine · Oak')
  assert.equal(doingWords({ act: 'ask', name: 'Spriglet' }), 'Ask Spriglet')
  assert.equal(doingWords({ act: 'follow', name: "Let's look" }), "Let's look")
  assert.equal(doingWords({ act: 'take', name: 'Tally counter' }), 'Pick up · Tally counter')
  assert.equal(doingWords({ act: 'throw', name: LOOSE_NAMES.pebble }), 'Throw · Pebble')
  assert.equal(doingWords({ act: 'visit', name: 'Read sign' }), 'Read sign')
  assert.match(doingWords({ act: 'pick' }), /^Pick/)
  assert.match(doingWords({ act: 'another' }), /another/)
  assert.ok(sameDoing({ act: 'pick' }, { act: 'pick', going: false }))
  assert.ok(!sameDoing({ act: 'pick' }, { act: 'pick', going: true }))
  assert.ok(!sameDoing(undefined, { act: 'pick' }))
})

test('the way across open ground is straight, ends on the tap, and keeps off the walls', () => {
  // One tree on an otherwise open meadow, so the test does not depend on where the valley's plants stand.
  const paths = new Trails([{ x: 60, y: 14, rx: 10, ry: 10 }])
  const len = (from: { x: number; y: number }, way: { x: number; y: number }[]) =>
    way.reduce(
      (sum, p, i) => sum + Math.hypot(p.x - (i ? way[i - 1] : from).x, p.y - (i ? way[i - 1] : from).y),
      0,
    )
  const from = at(0, 0),
    clear = at(101, -39)
  const way = paths.smooth(from, paths.route(from, clear), clear)
  assert.deepEqual(way[way.length - 1], clear)
  assert.ok(len(from, way) < Math.hypot(101, 39) * 1.002, 'a straight line: ' + len(from, way))
  const past = at(120, 28),
    raw = paths.route(from, past),
    round = paths.smooth(from, raw, past)
  assert.ok(round.every((p) => paths.walkable(p.x, p.y)))
  assert.ok(len(from, round) < len(from, raw), 'shorter than the way along the grid')
  for (let i = 1; i < round.length; i++)
    assert.ok(
      Math.hypot(round[i].x - round[i - 1].x, round[i].y - round[i - 1].y) < 6.1,
      'still a step at a time',
    )
  assert.deepEqual(paths.smooth(from, [], from), [])
})
test('across the river, the way still goes over a bridge', () => {
  const paths = new Trails([])
  const y = 60,
    a = at(river(y) - 90, y),
    b = at(river(y) + 90, y)
  const way = paths.smooth(a, paths.route(a, b), b)
  assert.deepEqual(way[way.length - 1], b)
  assert.ok(way.every((p) => paths.walkable(p.x, p.y)))
})

/** Water to the right of x = 0, running south at `speed` metres a second (or standing still: null). */
const pond = (speed: number | null): Fields => ({
  t: 0,
  wind: () => at(0, 0),
  rise: () => 0,
  current: (x) => (speed !== null && x > 0 ? at(0, speed) : null),
  depth: (x) => (x > 0 ? 1 : 0),
  ground: (x) => ({ kind: x > 0 ? 'water' : x > -20 ? 'grass' : 'wall', slope: at(0, 0), grip: 1, wet: 0 }),
})
/** A pebble lobbed at a spot by a hero with empty hands, and the rings it makes. */
const throwOne = (to: { x: number; y: number }, speed: number | null, from = at(-10, 0)) => {
  const loose = createLoose(),
    rings = createRings(),
    log = eventLog(),
    f = pond(speed)
  let t = 0
  const wet: { x: number; y: number }[] = [],
    dry: { x: number; y: number }[] = []
  const world = () => ({
    seed: 1,
    sim: t,
    hero: from,
    fields: f,
    log,
    probe: () => ({ ground: 'wall' as const, underTree: false, underConifer: false, nearWater: false }),
  })
  loose.lob(world(), from, to)
  const run = (n: number) => {
    for (let i = 0; i < n; i++) {
      t += 1 / 60
      for (const q of loose.step(1 / 60, world()))
        if (q.kind === 'splashed') {
          rings.splash(q)
          wet.push(q)
        } else if (q.kind === 'bounced') dry.push(q)
      rings.step(1 / 60, f)
    }
  }
  return { loose, rings, log, run, wet, dry }
}
test('a pebble comes down where the finger pointed, and its rings ride the river', () => {
  const t = throwOne(at(50, 0), 0.6)
  t.run(60)
  assert.equal(t.wet.length, 1)
  assert.ok(Math.hypot(t.wet[0].x - 50, t.wet[0].y) < 6, JSON.stringify(t.wet[0]))
  assert.ok(t.log.last('sank'), 'the splash is a measured fact')
  const a = t.rings.list[0]
  t.run(30)
  const b = t.rings.list[0]
  assert.ok(
    Math.abs(b.y - a.y - 0.6 * WATER * 0.5) < 0.2,
    'half a second downstream at the pace of the water: ' + (b.y - a.y),
  )
  t.run(200)
  assert.deepEqual([t.loose.lobs, t.loose.list().length, t.rings.list], [0, 0, []], 'and then the water is still')
})
test('on still water the rings stay where they are', () => {
  const t = throwOne(at(50, 0), null)
  t.run(60)
  const a = t.rings.list[0]
  t.run(30)
  const b = t.rings.list[0]
  assert.deepEqual([b.x, b.y], [a.x, a.y])
})
test('a pebble flies over a bush, and one that falls short knocks on the ground', () => {
  const over = throwOne(at(30, 0), 0.6, at(-60, 0))
  over.run(90)
  assert.equal(over.wet.length, 1, 'over the walls between')
  const short = throwOne(at(-5, 0), 0.6, at(-15, 0))
  short.run(400)
  assert.equal(short.wet.length, 0)
  assert.ok(short.dry.length >= 1)
  assert.equal(short.loose.lobs, 0, 'and it is not left lying in the air')
  // It lies on the grass, to be picked up like any other.
  assert.equal(short.loose.list()[0].state, 'rest')
  assert.ok(short.loose.take(short.loose.list()[0].id))
  // One that ends among the leaves of a bush cannot be reached, so it does not stay.
  const lost = throwOne(at(-60, 0), 0.6, at(-15, 0))
  lost.run(400)
  assert.equal(lost.loose.list().length, 0)
})
test('a thing in the hand, tapped at a spot, goes over the bushes too, and a thrown one meets them', () => {
  const fly = (over: boolean) => {
    const t = throwOne(at(-5, 0), 0.6, at(-15, 0))
    t.run(400)
    const id = t.loose.list()[0].id
    t.loose.take(id)
    const w = { seed: 1, sim: 20, hero: at(-60, 0), fields: pond(0.6), log: t.log, probe: () => ({ ground: 'wall' as const, underTree: false, underConifer: false, nearWater: false }) }
    t.loose.toss(w, at(-60, 0), lobTo(at(-60, 0), at(30, 0)), 'hero', over)
    t.wet.length = 0
    t.run(90)
    return t.wet.length
  }
  assert.equal(fly(true), 1)
  assert.equal(fly(false), 0)
})
test('what comes down on a bridge lands on its planks, and what floats goes on underneath', () => {
  // A deck over the water from x = 0 to x = 40. The river runs on under it.
  const f = { ...pond(0.6), deck: (x: number) => x > 0 && x < 40 }
  const drop = (kind: 'pebble' | 'stick' | 'leaf', x: number, v?: { vx: number; vy: number; vz: number }) => {
    const loose = createLoose(),
      log = eventLog(),
      probe = () => ({ ground: 'wall' as const, underTree: false, underConifer: false, nearWater: false })
    let sim = 0
    const w = () => ({ seed: 1, sim, hero: at(20, 0), fields: f, log, probe })
    const id = loose.put(kind, x, 0, w(), v ?? { vx: 0, vy: 0, vz: 0 })
    for (let i = 0; i < 240; i++) {
      sim += 1 / 60
      loose.step(1 / 60, w())
    }
    return { t: loose.get(id), log, take: () => loose.take(id) }
  }
  for (const kind of ['pebble', 'stick', 'leaf'] as const) {
    const on = drop(kind, 20)
    assert.equal(on.t?.state, 'rest', kind + ' lies on the bridge')
    assert.equal(on.log.last('splashed'), undefined)
    assert.ok(on.take(), 'and can be picked up again')
    assert.ok(drop(kind, 60).log.last('splashed'), kind + ' let go beyond it goes in')
  }
  // Thrown flat from the bridge, a stone skips on the water and not on the planks.
  const flat = { vx: 480, vy: 0, vz: 0, speed: 8, loft: 10 }
  assert.notEqual(skim(flat, 'pebble', at(30, 0), f).loft, 10)
  assert.equal(skim(flat, 'pebble', at(-200, 0), f).loft, 10)
})
test('the river really is where the rings slide', () => assert.ok(water(river(60), 60)))
