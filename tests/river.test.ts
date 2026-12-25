import assert from 'node:assert/strict'
import { test } from 'node:test'
import { heightAt, RIVER_HEAD } from '../src/curiosity/geography'
import { Trails, bridges, distance, onBridge, river, riverWidth, water, type Point } from '../src/land'
import { specimenBlocks, specimensOf, trailDistance } from '../src/living/specimens'
import { shelterIndex } from '../src/physics/air'
import { stepHeavy, type Heavy } from '../src/physics/bodies'
import { fieldsOf } from '../src/physics/fields'
import { BARE } from '../src/physics/frost'
import { lobTo } from '../src/physics/hands'
import { eventLog, type Fact } from '../src/physics/log'
import { SKIP_UP, skipThrow } from '../src/physics/skip'
import { H } from '../src/physics/units'
import { bendK } from '../src/physics/water'
import { HAND_UP } from '../src/play/loose'
import {
  ADRIFT_MAX, DECK, KIN_GAP, OUT_Y, OVER_THE_SIDE, RAIL_LANE, RAIL_UP, ROW, SEA_Y, TOGETHER, TOO_LATE,
  afterItsOwn, afterSeeing, atSea, barkBoat, bridgeAt, canSee, deckOver, freshRace, joinRace, kinAtBridge, kinFinds, kinLane, kinLoft, kinMayThrow,
  kinRail, kinStand, nextSix, overSide, raceOver, restoreAdrift, restoreSkips, seenFirst, setAdrift, stepRace, tidier, underDeck, washedUp,
  watchStone, type Drift, type Lying, type Watched,
} from '../src/play/river'

const paths = new Trails(specimenBlocks('valley'))
const open = (x: number, y: number) => paths.walkable(x, y)
/** The bend of the river, as the world reads it. */
const curve = (y: number) => {
  const d1 = (river(y + 2) - river(y - 2)) / 4,
    d2 = (river(y + 6) - 2 * river(y) + river(y - 6)) / 36
  return d2 / (1 + d1 * d1) ** 1.5
}
/** The fields of the real valley, with this wind. */
const valley = (windSpeed = 0, windFrom = 270) =>
  fieldsOf({
    seed: 7,
    sim: () => 0,
    minute: () => 720,
    breeze: () => ({ windFrom, windSpeed }),
    airC: () => 15,
    wet: () => 0,
    white: () => BARE,
    riverFactor: () => 1,
    water,
    walkable: open,
    heightAt,
    onPath: (x, y) => trailDistance(x, y, 26) < 26,
    river: { centre: river, half: riverWidth, curvature: curve, runs: (y) => y >= RIVER_HEAD.y },
    patches: [],
    shelters: shelterIndex([]),
  })
const STILL = valley()
const body = (kind: Heavy['kind'], p: Point, z: number, v = { vx: 0, vy: 0, vz: 0 }, id = 1): Heavy => ({
  id, kind, state: 'air', x: p.x, y: p.y, z, vx: v.vx, vy: v.vy, vz: v.vz, skips: 0, age: 0, by: 'kin', ox: p.x, oy: p.y, t0: 0,
})

// ---------- learning to skip ----------

test('its throw gets flatter each time it has seen how it is done, and no flatter than that', () => {
  assert.deepEqual([0, 1, 2, 3].map(kinLoft), [35, 18, 8, 8])
  assert.equal(afterSeeing(undefined, 0, true), undefined)
  assert.equal(afterSeeing(undefined, 1, true), undefined)
  assert.equal(afterSeeing(undefined, 2, true), 1)
  assert.equal(afterSeeing(1, 1, true), 1)
  assert.equal(afterSeeing(1, 5, true), 2)
  assert.equal(afterSeeing(2, 6, true), 2)
  assert.equal(afterSeeing(1, NaN, true), 1)
})

test('however many stones the child skips in between, the friend is seen to throw at 35, then 18, then 8 degrees', () => {
  for (const between of [1, 2, 7]) {
    let seen: 1 | 2 | undefined,
      tried = false
    const lofts: number[] = []
    for (let turn = 0; turn < 4; turn++) {
      for (let i = 0; i < between; i++) {
        const n = afterSeeing(seen, 4, tried)
        if (n !== seen) tried = false
        seen = n
      }
      lofts.push(kinLoft(seen ?? 0))
      tried = true
    }
    assert.deepEqual(lofts, [35, 18, 8, 8], `${between} in between`)
  }
})

test('it hops once for each touch it sees, and learns only from what it saw of a stone of the child', () => {
  const fact = (kind: Fact['kind'], o: Partial<Fact> = {}): Fact => ({ kind, t: 0, id: 4, what: 'pebble', by: 'hero', x: 0, y: 0, ...o })
  const watch = (facts: [Fact, boolean][]) => {
    let w: Watched | undefined,
      hops = 0,
      over: number | undefined
    for (const [f, sees] of facts) {
      const r = watchStone(w, f, 'hero', sees)
      w = r.w
      hops += Number(r.hop)
      over = r.over ?? over
    }
    return { hops, over, w }
  }
  const three = [fact('skipped'), fact('skipped'), fact('skipped')]
  assert.deepEqual(watch([...three, fact('splashed'), fact('sank')].map((f) => [f, true])), { hops: 3, over: 3, w: undefined })
  // It looked round only for the last one.
  assert.deepEqual(watch([[three[0], false], [three[1], false], [three[2], true], [fact('sank'), true]]), { hops: 1, over: 1, w: undefined })
  // Not a stick, and not a stone somebody else threw.
  assert.equal(watch([[fact('skipped', { by: 'kin' }), true], [fact('skipped', { what: 'stick' }), true]]).hops, 0)
  // A stone that ends on the bank has ended too, and the next one starts from nothing.
  assert.equal(watch([[three[0], true], [fact('bounced'), true], [fact('rested'), true], [fact('skipped', { id: 9 }), true]]).w?.touches, 1)
  assert.equal(watch([[three[0], true], [fact('skipped', { id: 9 }), true]]).w?.touches, 1)
})

test('a stone that ends on the bank is over there and then, once, however long it rolls on', () => {
  const fact = (kind: Fact['kind'], count?: number): Fact => ({ kind, t: 0, id: 4, what: 'pebble', by: 'hero', x: 0, y: 0, count })
  const overs = (facts: Fact[]) => {
    let w: Watched | undefined
    return facts.map((f) => {
      const r = watchStone(w, f, 'hero', true)
      w = r.w
      return r.over
    })
  }
  const _ = undefined
  assert.deepEqual(overs([fact('skipped', 1), fact('skipped', 2), fact('bounced'), fact('bounced'), fact('rolled'), fact('rested')]), [_, _, 2, _, _, _])
  // The same pebble again, taken up before it lay still.
  assert.deepEqual(overs([fact('skipped', 1), fact('bounced'), fact('skipped', 1), fact('skipped', 2), fact('sank')]), [_, 1, _, _, 2])
  // One that only fell on the ground has not been in the water, and is over when it lies still.
  assert.deepEqual(overs([fact('bounced'), fact('rolled'), fact('rested')]), [_, _, 0])
  // With the real bodies: along the river and out on the bank. The lesson is there long before the stone lies still.
  let lessons = 0
  for (let y = -600; y < 860; y += 20) {
    const from = { x: river(y) - riverWidth(y) * 0.9, y },
      b = { ...body('pebble', from, SKIP_UP, skipThrow({ x: river(y + 40) - river(y), y: 40 }, 1, { x: 0, y: 0 })), by: 'hero' as const },
      log = eventLog()
    let w: Watched | undefined,
      n = 0,
      told = 0
    for (let i = 0; i < 180; i++) {
      stepHeavy(b, H, STILL, log)
      for (const f of log.all().slice(n)) {
        const r = watchStone(w, f, 'hero', true)
        w = r.w
        if (r.over !== undefined) {
          told++
          assert.equal(r.over, b.skips)
        }
      }
      n = log.all().length
    }
    if (b.skips >= 2) {
      lessons++
      assert.equal(told, 1, `at ${y}`)
    }
  }
  assert.ok(lessons > 20, `${lessons}`)
})

test('it does not see in its sleep, or from far off', () => {
  assert.equal(canSee({ x: 40, y: 0 }, { x: 0, y: 0 }, false), true)
  assert.equal(canSee({ x: 40, y: 0 }, { x: 0, y: 0 }, true), false)
  assert.equal(canSee({ x: 400, y: 0 }, { x: 0, y: 0 }, false), false)
})

test('its throws come only after one of the child, and at most once a minute', () => {
  assert.equal(kinMayThrow(100, undefined, undefined), false)
  assert.equal(kinMayThrow(100, 99.5, undefined), false, 'the child is still looking at the ring')
  assert.equal(kinMayThrow(100, 96, undefined), true)
  assert.equal(kinMayThrow(100, 40, undefined), false, 'that was long ago')
  assert.equal(kinMayThrow(100, 96, 100 - KIN_GAP), true)
  assert.equal(kinMayThrow(100, 96, 60), false)
  assert.equal(kinMayThrow(200, 190, 195), false, 'not twice for one throw')
})

test('all along the real river: the first two throws plop in sight, and the third skips', () => {
  const f = STILL
  for (const seen of [0, 1, 2]) {
    let tried = 0,
      skipped = 0
    for (let y = -640; y < 880; y += 40)
      for (const side of [-1, 1]) {
        const hero = { x: river(y) + side * (riverWidth(y) + 12), y }
        if (!open(hero.x, hero.y)) continue
        const s = kinStand(seen, hero, open, f)
        if (!s) continue
        tried++
        assert.ok(open(s.at.x, s.at.y) && distance(s.at, hero) <= 51 && distance(s.at, hero) >= 23)
        assert.ok(s.v.speed <= 6.5 && s.v.loft === kinLoft(seen))
        const b = body('pebble', s.at, SKIP_UP, s.v),
          log = eventLog()
        for (let i = 0; i < 2400 && b.state !== 'sunk' && b.state !== 'rest'; i++) stepHeavy(b, H, f, log)
        const first = log.all()[0]
        assert.ok(first.kind === 'skipped' || first.kind === 'splashed', `seen ${seen} at ${y}: ${first.kind}`)
        assert.ok(distance(first, s.at) <= 135, 'where it can be seen')
        if (seen < 2) assert.equal(b.skips, 0, `seen ${seen} at ${y}`)
        else if (b.skips >= 4) skipped++
      }
    assert.ok(tried > 60, `${tried} places`)
    if (seen === 2) assert.equal(skipped, tried)
  }
  // From a bridge or beside one, the ring is never under the planks, where nobody could see it.
  for (const b of bridges)
    for (const seen of [0, 1, 2])
      for (const dy of [-140, -100, 0, 100, 140]) {
        const s = kinStand(seen, { x: river(b + dy) + (dy ? riverWidth(b + dy) + 12 : 0), y: b + dy }, open, f)
        assert.ok(s, `bridge ${b} ${dy}`)
        const q = body('pebble', s.at, SKIP_UP, s.v),
          log = eventLog()
        for (let i = 0; i < 300 && !log.all().length; i++) stepHeavy(q, H, f, log)
        const ring = log.all()[0]
        assert.ok(water(ring.x, ring.y) && !(ring.y > b - 29 && ring.y < b + DECK.down), `seen ${seen}, ${b} ${dy}: ring at ${ring.y - b}`)
      }
  // Away from the water there is nothing to throw at.
  assert.equal(kinStand(2, { x: -60, y: 0 }, open, f), null)
})

test('it looks at the ring, and is proud only of a stone that skipped', () => {
  const plop = afterItsOwn(0, { x: 5, y: 6 })
  assert.equal(plop.proud, false)
  assert.deepEqual(plop.steps[0], { do: 'look', at: { x: 5, y: 6 }, s: 1.4 })
  const yes = afterItsOwn(5, { x: 5, y: 6 })
  assert.equal(yes.proud, true)
  assert.deepEqual(yes.steps[0], { do: 'look', at: 'hero', s: 0.9 })
})

// ---------- off the bridge ----------

test('from the deck a thing goes over the upstream rail, into open water that can be seen', () => {
  for (const b of bridges) {
    for (const dy of [-15, 0, 15]) {
      const p = overSide({ x: river(b), y: b + dy })!
      assert.deepEqual(p, { x: river(b), y: b - RAIL_UP })
      assert.ok(water(p.x, p.y) && !onBridge(p.x, p.y) && !underDeck(p))
    }
    // Over the land at the ends of the deck there is nothing to drop it into, and beside the bridge it is no bridge.
    assert.equal(overSide({ x: river(b) - 60, y: b }), null)
    assert.equal(overSide({ x: river(b) + 60, y: b }), null)
    assert.equal(overSide({ x: river(b), y: b + 20 }), null)
    assert.equal(bridgeAt({ x: river(b), y: b }), b)
    assert.ok(underDeck({ x: river(b), y: b }) && !underDeck({ x: river(b), y: b + DECK.down }))
  }
  assert.equal(OVER_THE_SIDE, 'Drop over the side')
  assert.equal(kinAtBridge({ ready: false, has: false, there: false }), null)
})

test('tossed from anywhere on the deck to that place, it flies there by itself and falls in where it can be seen', () => {
  let n = 0
  for (const b of bridges)
    for (const kind of ['stick', 'cone'] as const)
      for (const f of [STILL, valley(5, 270), valley(5, 0), valley(5, 180)])
        for (let dx = -20; dx <= 20; dx += 10)
          for (const dy of [-14, 0, 14]) {
            const from = { x: river(b) + dx, y: b + dy },
              to = overSide(from)
            if (!to) continue
            const v = lobTo(from, to),
              q = body(kind, from, HAND_UP, v),
              log = eventLog()
            for (let i = 0; i < 300 && q.state === 'air'; i++) stepHeavy(q, H, f, log)
            n++
            assert.equal(q.state, 'float')
            assert.ok(distance(q, to) < 6 && !underDeck(q), `${kind} at ${b} ${dx} ${dy}: ${distance(q, to)}`)
          }
  assert.ok(n > 300, `${n}`)
})

test('the deck and its rail cover what floats under them, and nothing of the splash or of the far side', () => {
  for (const b of bridges) {
    for (let y = b - DECK.up; y <= b + DECK.down; y += 2)
      for (const x of [river(b) - 30, river(b), river(b) + 30]) {
        const box = deckOver({ x, y })!
        assert.ok(x > box.x && x < box.x + box.w && y >= box.y && y <= box.y + box.h, `${b} ${y}`)
      }
    // A floating thing is drawn 3 above its place and at most 9 round that: all of it shows where it falls in, and its
    // lower half when it is at the far side.
    const box = deckOver({ x: river(b), y: b - RAIL_UP })!
    assert.ok(b - RAIL_UP + 6 <= box.y)
    assert.equal(box.y + box.h, b + DECK.down)
    assert.equal(deckOver({ x: river(b), y: b - 60 }), null)
    assert.equal(deckOver({ x: river(b), y: b + 60 }), null)
    assert.equal(deckOver({ x: river(b) + 90, y: b }), null)
  }
})

test('a friend leans over on its own side, or goes for the outside of the bend once it has the idea', () => {
  assert.deepEqual([kinLane(false, 1, 1), kinLane(false, 1, -1)], [RAIL_LANE, -RAIL_LANE])
  assert.deepEqual([kinLane(true, 1, 1), kinLane(true, -1, -1)], [-RAIL_LANE, RAIL_LANE])
  assert.equal(kinLane(true, 0, 1), RAIL_LANE, 'a straight reach has no outside')
  // Clear of what the child lets go, and never at the brink.
  for (const b of bridges)
    for (const lane of [-RAIL_LANE, RAIL_LANE])
      for (let n = -0.8; n <= 0.8; n += 0.1) {
        const y = b - RAIL_UP,
          child = river(y) + n * riverWidth(y),
          p = kinRail(b, lane, child)
        assert.ok(Math.abs(p.x - child) >= 8.9, `${b} ${lane} ${n}: ${Math.abs(p.x - child)}`)
        assert.ok(Math.abs(p.x - river(y)) <= 0.41 * riverWidth(y))
        assert.equal(p.y, y)
      }
})

test('of what lies about it takes something that floats, near, and rather not the same as the child', () => {
  const lying = (id: number, kind: Lying['kind'], x: number, state: Lying['state'] = 'rest'): Lying => ({ id, kind, x, y: 0, state })
  const kin = { x: 0, y: 0 }
  assert.equal(kinFinds([lying(1, 'pebble', 5), lying(2, 'stick', 60)], kin, 'cone')?.id, 2)
  assert.equal(kinFinds([lying(1, 'stick', 20), lying(2, 'cone', 40)], kin, 'stick')?.id, 2)
  assert.equal(kinFinds([lying(1, 'stick', 20), lying(2, 'cone', 90)], kin, 'stick')?.id, 1)
  assert.equal(kinFinds([lying(1, 'stick', 130), lying(2, 'cone', 10, 'float'), lying(3, 'leaf', 10, 'held')], kin, 'stick'), undefined)
  assert.equal(kinFinds([lying(1, 'leaf', 20)], kin, 'stick', (p) => p.x < 30), undefined)
})

test('it fetches while the child holds theirs, waits, lets go when they do, and runs across', () => {
  assert.equal(kinAtBridge({ ready: true, has: false, there: false }), 'fetch')
  assert.equal(kinAtBridge({ ready: true, has: true, there: false }), 'rail')
  assert.equal(kinAtBridge({ ready: true, has: true, there: true }), 'wait')
  assert.equal(kinAtBridge({ ready: false, dropped: 0.1, has: true, there: true }), 'drop')
  assert.equal(kinAtBridge({ ready: false, dropped: 0.1, has: false, there: false }), 'cross')
  assert.equal(kinAtBridge({ ready: false, dropped: TOO_LATE + 0.1, has: true, there: true }), 'cross')
})

/** Two sticks off one bridge in the same moment, until both are out. */
function race(b: number, laneA: number, laneB: number, f = STILL, late = 0) {
  const y = b - RAIL_UP,
    at = (n: number) => ({ x: river(y) + n * riverWidth(y), y }),
    a = body('stick', at(laneA), HAND_UP, undefined, 1),
    c = body('cone', at(laneB), HAND_UP, undefined, 2),
    log = eventLog(),
    r = freshRace(b, 0),
    get = (id: number) => (id === 1 ? a : c)
  joinRace(r, 1, 'hero', a.y)
  joinRace(r, 2, 'kin', c.y)
  let came: string[] = [],
    t = 0
  while (!raceOver(r, t, get) && t < 40) {
    stepHeavy(a, H, f, log)
    if (t >= late) stepHeavy(c, H, f, log)
    t += H
    came = came.concat(stepRace(r, t, H, get).map((d) => d.by))
  }
  return { r, came, t, a, c }
}

test('the quick outer lane comes out first at every bridge, and nothing sticks under the planks', () => {
  for (const b of bridges) {
    const k = bendK(curve(b))
    assert.notEqual(k, 0)
    for (const f of [STILL, valley(5, 270), valley(5, 90), valley(5, 180)]) {
      const m = race(b, kinLane(true, k, 1), -kinLane(true, k, 1), f)
      assert.deepEqual(m.came, ['hero', 'kin'], `bridge ${b}`)
      assert.equal(seenFirst(m.r)?.by, 'hero')
      assert.ok(m.t > 3 && m.t < 8, `${m.t.toFixed(1)} s to wait at the rail`)
    }
  }
})

test('what is seen first is measured from the bodies: the same lane later comes out later by as much', () => {
  const m = race(4, 0, 0, STILL, 1)
  assert.deepEqual(m.came, ['hero', 'kin'])
  assert.ok(Math.abs(m.r.drops[1].out! - m.r.drops[0].out! - 1) < 0.03)
  // As good as together is not first.
  const same = race(4, 0, 0, STILL, TOGETHER / 2)
  assert.equal(same.came.length, 2)
  assert.equal(seenFirst(same.r), null)
  assert.equal(seenFirst(freshRace(4, 0)), null)
})

test('the moment something comes out does not depend on where the steps fall, and what sticks never comes', () => {
  const r = freshRace(0, 0),
    at = { 1: { y: DECK.down - 0.75, state: 'float' as const }, 2: { y: DECK.down - 0.25, state: 'float' as const } } as Record<number, { y: number; state: Heavy['state'] }>
  joinRace(r, 1, 'hero', at[1].y)
  joinRace(r, 2, 'kin', at[2].y)
  at[1].y += 1
  at[2].y += 1
  assert.deepEqual(stepRace(r, 5, 0.1, (id) => at[id]).map((d) => d.id), [2, 1])
  assert.ok(Math.abs(r.drops[0].out! - 4.975) < 1e-9 && Math.abs(r.drops[1].out! - 4.925) < 1e-9)
  assert.deepEqual(stepRace(r, 5.1, 0.1, (id) => at[id]), [], 'each comes out once')
  const s = freshRace(0, 0)
  joinRace(s, 1, 'hero', -30)
  assert.equal(raceOver(s, 1, () => ({ y: 0, state: 'float' })), false)
  assert.equal(raceOver(s, 1, () => ({ y: DECK.down + 40, state: 'air' })), false)
  assert.equal(raceOver(s, 1, () => ({ y: 0, state: 'rest' })), true)
  assert.equal(raceOver(s, 1, () => undefined), true)
  assert.equal(raceOver(s, 60, () => ({ y: 0, state: 'float' })), true)
  // The wind took it right over the bridge: it never comes out from under it, and nobody waits half a minute for that.
  const blown = { y: DECK.down + 5, state: 'air' as Heavy['state'] }
  assert.deepEqual(stepRace(s, 1, H, () => blown), [])
  blown.state = 'float'
  assert.deepEqual(stepRace(s, 1.1, H, () => blown), [])
  assert.equal(raceOver(s, 1.1, () => blown), true)
})

// ---------- the beach ----------

test('in calm air what goes in from the middle of a bridge comes to the sea in about a minute', () => {
  const took = bridges.map((b) => {
    const p = { x: river(b - RAIL_UP), y: b - RAIL_UP },
      q = body('stick', p, HAND_UP),
      log = eventLog()
    let t = 0
    while (!atSea(q) && t < 200) {
      stepHeavy(q, H, STILL, log)
      t += H
    }
    return Math.round(t)
  })
  for (const [i, want] of [80, 60, 44].entries()) assert.ok(Math.abs(took[i] - want) <= 2, `${took}`)
  assert.equal(SEA_Y, 918)
  // Out at sea the water carries it on, off the foot of the picture, where it can be let go unseen.
  const q = body('stick', { x: river(SEA_Y), y: SEA_Y }, 0),
    log = eventLog()
  let t = 0
  while (q.y < OUT_Y && t < 20) {
    stepHeavy(q, H, STILL, log)
    t += H
  }
  assert.ok(OUT_Y > 936 + 9 && q.state === 'float' && t < 6, `${q.state} after ${t.toFixed(1)} s`)
  assert.equal(atSea({ kind: 'pebble', state: 'float', y: 930 }), false)
  assert.equal(atSea({ kind: 'leaf', state: 'rest', y: 930 }), false)
  assert.equal(atSea({ kind: 'leaf', state: 'float', y: 917 }), false)
})

const DAY = 1440
const list: Drift[] = [
  { k: 'stick', t: DAY + 600 },
  { k: 'cone', t: DAY + 640 },
  { k: 'leaf', t: DAY + 650 },
  { k: 'cone', t: DAY + 610 },
]

test('nothing lies there before the next six in the morning, and then all of it does', () => {
  assert.equal(nextSix(DAY + 600), 2 * DAY + 360)
  assert.equal(nextSix(DAY + 100), DAY + 360)
  assert.equal(nextSix(DAY + 360), 2 * DAY + 360)
  assert.deepEqual(washedUp(list, 2 * DAY + 359), [])
  assert.equal(washedUp(list, 2 * DAY + 360).length, 4)
  assert.deepEqual(washedUp(list, NaN), [])
  assert.deepEqual(washedUp([], 9 * DAY), [])
  // What goes out during the day waits for its own morning.
  assert.equal(washedUp([...list, { k: 'leaf', t: 2 * DAY + 400 }], 2 * DAY + 900).length, 4)
})

test('a neat row, smallest first, the same every time, with a boat at its end that is not in the list', () => {
  const row = washedUp(list, 9 * DAY)
  assert.deepEqual(row.map((q) => q.k), ['cone', 'cone', 'leaf', 'stick'])
  assert.deepEqual(row.map((q) => q.i), [3, 1, 2, 0], 'what went first lies first, and each knows its place in the list')
  for (let i = 1; i < row.length; i++) assert.ok(Math.abs(row[i].x - row[i - 1].x - ROW.step) < 1e-9 && row[i].y === row[0].y)
  assert.deepEqual(washedUp(list, 9 * DAY), row)
  const boat = barkBoat(row)!
  assert.ok(boat.x > row[3].x + ROW.step && boat.y === ROW.y)
  assert.equal(barkBoat([]), null)
  assert.equal(tidier(row, false), null, 'nobody is there')
  assert.equal(tidier([], true), null)
  const who = tidier(row, true)!
  assert.ok(who.x > boat.x && open(who.x, who.y))
})

test('the longest row there can be lies on open sand: a child can walk there, off the path, clear of plants and trees', () => {
  const row = washedUp(Array.from({ length: 30 }, (_, i): Drift => ({ k: 'stick', t: i })), 9 * DAY)
  assert.equal(row.length, ADRIFT_MAX)
  assert.deepEqual(row.map((q) => q.i), Array.from({ length: ADRIFT_MAX }, (_, i) => 18 + i), 'the newest')
  for (const p of [...row, barkBoat(row)!]) {
    assert.ok(open(p.x, p.y), `feet at ${p.x}`)
    assert.ok(!water(p.x, p.y))
    assert.ok(!['path', 'water', 'wall'].includes(STILL.ground(p.x, p.y).kind), `ground at ${p.x}`)
    assert.ok(trailDistance(p.x, p.y) > 26)
    assert.ok(p.y < SEA_Y)
    // Nothing stands on it, or so near to the south that it would be drawn over it.
    for (const s of specimensOf('valley')) assert.ok(!(Math.abs(s.x - p.x) < 60 && s.y > p.y - 12), `${s.id} at ${p.x}`)
  }
})

test('and it is sand in the painting too, with the sea below it', () => {
  // The painter runs on a canvas that only keeps the pixels it is given.
  type Tile = { img: { width: number; height: number; data: Uint8ClampedArray }; x: number; y: number }
  const kept: Tile[][] = []
  const canvas = () => {
    const tiles: Tile[] = [],
      image = (w: number, h: number) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }),
      own: Record<PropertyKey, unknown> = {
        canvas: {},
        createImageData: image,
        getImageData: (_x: number, _y: number, w: number, h: number) => image(w, h),
        putImageData: (img: Tile['img'], x: number, y: number) => tiles.push({ img, x, y }),
      }
    kept.push(tiles)
    const ctx = new Proxy(own, { get: (t, k) => (k in t ? t[k] : () => {}), set: (t, k, v) => ((t[k] = v), true) })
    return { width: 0, height: 0, getContext: () => ctx }
  }
  const g = globalThis as { document?: unknown; Path2D?: unknown },
    was = { document: g.document, Path2D: g.Path2D }
  g.document = { createElement: canvas }
  g.Path2D = class {}
  return import('../src/art/terrain')
    .then(({ groundPainter }) => {
      const ground = groundPainter()
      ground.ensure('spring', 370, 880, 520, 935)
      const colour = (x: number, y: number) => {
        const px = Math.round(x) + 1240,
          py = Math.round(y) + 936,
          t = kept[0].find((q) => px >= q.x && py >= q.y && px < q.x + q.img.width && py < q.y + q.img.height)!,
          o = ((py - t.y) * t.img.width + px - t.x) * 4
        return [...t.img.data.slice(o, o + 3)]
      }
      for (let x = 378; x <= 512; x += 2) {
        for (let y = 896; y <= ROW.y + 2; y += 2) {
          const [r, green, b] = colour(x, y)
          assert.ok(r > green && green > b && r - b > 40, `sand at ${x}, ${y}: ${[r, green, b]}`)
        }
        const [r, , b] = colour(x, SEA_Y + 16)
        if (x < 480) assert.ok(b > r + 60, `sea at ${x}`)
      }
    })
    .finally(() => Object.assign(g, was))
})

test('the list keeps the newest twelve, and leaves the old one as it was', () => {
  let l: Drift[] | undefined
  for (let i = 0; i < 15; i++) l = setAdrift(l, 'leaf', i)
  assert.deepEqual(l!.map((d) => d.t), [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14])
  const more = setAdrift(l, 'cone', 20)
  assert.equal(l!.length, 12)
  assert.equal(more[0], l![1], 'the same objects, so one can be found again and taken out')
})

// ---------- the save ----------

test('a damaged save never throws and lets nothing false through', () => {
  for (const bad of [undefined, null, 0, 3, 1.5, -1, NaN, Infinity, '1', true, [], {}, [1]]) assert.equal(restoreSkips(bad), undefined)
  assert.deepEqual([restoreSkips(1), restoreSkips(2)], [1, 2])
  for (const bad of [undefined, null, 5, 'x', {}, [], [null, 1, 'stick', [], {}]]) assert.equal(restoreAdrift(bad), undefined)
  assert.deepEqual(
    restoreAdrift([
      { k: 'cone', t: 50, x: 1, evil: 'y' },
      { k: 'pebble', t: 1 },
      { k: 'constructor', t: 1 },
      { k: 'stick', t: NaN },
      { k: 'stick', t: -1 },
      { k: 'stick', t: Infinity },
      { k: 'stick', t: 1e300 },
      { k: 'stick', t: '7' },
      { k: 'leaf' },
      { k: 'leaf', t: 7 },
    ]),
    [{ k: 'leaf', t: 7 }, { k: 'cone', t: 50 }],
  )
  const many = restoreAdrift(Array.from({ length: 40 }, (_, i) => ({ k: 'leaf', t: i })))!
  assert.deepEqual([many.length, many[0].t, many[11].t], [ADRIFT_MAX, 28, 39])
  assert.deepEqual(restoreAdrift(JSON.parse(JSON.stringify(list))), [...list].sort((a, b) => a.t - b.t))
})
