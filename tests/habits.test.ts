import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Explained } from '../src/field/teach'
import type { Id } from '../src/game'
import { shelterFactor, type Shelter } from '../src/physics/air'
import type { Fact } from '../src/physics/log'
import {
  BESIDE,
  DOOR_REACH,
  HABIT_GAP,
  HABIT_IDS,
  HABIT_SOAK,
  LEE_GAP,
  LEE_SHARE,
  habitDue,
  inReach,
  isHabitId,
  knownBy,
  leeSpot,
  planHabit,
  sunkIn,
  workedOut,
  type HabitCtx,
  type HabitId,
  type LifeStep,
} from '../src/play/habits'
import { GUST_FROM, KIN_Z, braced, easePose, freshBody, gusty, isUpright, stepBody, UPRIGHT } from '../src/play/kinlife'
import { profile } from '../src/physics/air'
import { H } from '../src/physics/units'

// What a child told a kin becomes what that kin does (src/play/habits.ts), and what a body feels (src/play/kinlife.ts).

const told = (kin: Explained['kin'], id: string, t = 0, line = 'Because.'): Explained => ({ kin, id, line, t })
const TREE = { x: 60, y: 0, r: 12 }
const tree: Shelter = { ...TREE, h: 25, porosity: 0.35 }
const east = { x: 1, y: 0 }
const wind = (s: Shelter, u = 4) => (x: number, y: number) => u * shelterFactor(x, y, east, s)
const LEE = leeSpot(wind(tree), [tree], { x: 0, y: 0 }, east, () => true)!

const ctx = (o: Partial<HabitCtx> = {}): HabitCtx => ({
  t: 1000,
  minute: 5000,
  hero: { x: 0, y: 0 },
  heroSpeed: 0,
  kin: { x: -30, y: 0 },
  inView: true,
  daylight: true,
  low: false,
  damp: false,
  thunder: false,
  gust: false,
  calmed: 100,
  down: east,
  ...o,
})
/** Everything in reach at once. */
const FULL: Partial<HabitCtx> = {
  gust: true,
  low: true,
  lee: LEE,
  clock: { x: 40, y: 10 },
  guess: { x: 110, y: 10 },
  rock: { x: 80, y: 40, rise: 0.7, warmer: 1.2 },
  bend: { x: 90, y: -20, half: 33, k: 1, side: -1 },
  floats: { id: 7, at: { x: 20, y: 5 } },
}
const all = (kin: Id = 'pip') => knownBy(HABIT_IDS.map((id) => told(kin, id)), kin)
const done = (kin = 'pip') => Object.fromEntries(HABIT_IDS.map((id) => [`${kin}:${id}`, 1]))
const does = (plan: LifeStep[] | null) => plan?.map((s) => s.do)

test('a kin knows only what it was told itself, and the newest way it was said', () => {
  const list = [
    told('pip', 'show-lee', 10, 'old words'),
    told('pip', 'show-lee', 90, 'new words'),
    told('pip', 'show-lee', 40, 'between'),
    told('ember', 'show-rise', 5),
    told('pip', 'steam', 5),
    told('pip', 'constructor', 5),
  ]
  assert.deepEqual(knownBy(list, 'pip'), { 'show-lee': { line: 'new words', t: 90 } })
  assert.deepEqual(Object.keys(knownBy(list, 'ember')), ['show-rise'])
  assert.deepEqual(knownBy(list, 'dew'), {})
  assert.deepEqual(knownBy(undefined, 'pip'), {})
  assert.ok(isHabitId('rockHeat') && !isHabitId('steam') && !isHabitId('toString') && !isHabitId(3))
})

test('an untold kin has the before form of everything, and a gust sends it nowhere', () => {
  // In a gust it braces where it stands.
  assert.deepEqual(planHabit('show-lee', false, false, ctx(FULL)), [{ do: 'ears' }])
  assert.equal(habitDue({}, {}, 'pip', {}, ctx({ gust: true, lee: LEE })), null)
  // It chases any seed anywhere, and waits half way for those of the child: there is nothing to go and do.
  assert.equal(planHabit('show-rise', false, false, ctx(FULL)), null)
  assert.equal(planHabit('show-downwind', false, false, ctx(FULL)), null)
  // It throws its stick in at its own feet, which on the inside of a bend is the slow water; and lies down wherever the
  // child is. This bend curls west, and the kin is on the west bank: the quick lane is the far one.
  const toss = (taught: boolean, k: number) =>
    planHabit('show-outside', taught, false, ctx({ ...FULL, bend: { x: 90, y: -20, half: 33, k, side: -1 } }))!.find(
      (s) => s.do === 'toss',
    )!
  assert.deepEqual([toss(false, -1).tag, toss(true, -1).tag], ['show-outside:in', 'show-outside:out'])
  assert.ok(toss(false, -1).to.x < 90 && toss(true, -1).to.x > 90)
  // It tries that only where it goes wrong: by the slow water.
  const river = { bend: { x: 90, y: -20, half: 33, k: -1, side: -1 as const }, floats: FULL.floats }
  assert.deepEqual(habitDue({}, {}, 'pip', {}, ctx(river)), { id: 'show-outside', first: false, taught: false })
  assert.equal(habitDue({}, {}, 'pip', {}, ctx({ ...river, bend: { ...river.bend, k: 1 } })), null)
  const dusk = planHabit('rockHeat', false, false, ctx(FULL))!
  assert.ok(Math.abs((dusk[0] as { to: { x: number } }).to.x) < 25, 'beside the child, and not on the rock')
})

test('what another kin was told does not count', () => {
  const known = knownBy([told('ember', 'show-lee')], 'pip')
  assert.equal(habitDue(known, {}, 'pip', {}, ctx({ gust: true, lee: LEE })), null)
  const own = knownBy([told('ember', 'show-lee')], 'ember')
  assert.equal(habitDue(own, {}, 'ember', {}, ctx({ gust: true, lee: LEE }))?.id, 'show-lee')
  // And what pip has already done says nothing about ember.
  assert.equal(habitDue(own, { 'pip:show-lee': 1 }, 'ember', {}, ctx({ gust: true, lee: LEE }))?.first, true)
})

test('an idea takes three hours of the valley to sink in', () => {
  const known = knownBy([told('pip', 'show-lee', 4000)], 'pip'),
    at = (minute: number) => habitDue(known, {}, 'pip', {}, ctx({ gust: true, lee: LEE, minute }))
  assert.equal(at(4000 + HABIT_SOAK - 1), null)
  assert.deepEqual(at(4000 + HABIT_SOAK), { id: 'show-lee', first: true, taught: true })
  assert.equal(sunkIn(known, 'show-lee', 4000), false)
  assert.equal(sunkIn(known, 'show-rise', 1e6), false)
})

test('the first time is for the child to see: near, in view, not running by, and with nothing else going on', () => {
  const at = (o: Partial<HabitCtx>, d = {}) => habitDue(all(), d, 'pip', {}, ctx({ gust: true, lee: LEE, ...o }))
  assert.equal(at({})?.first, true)
  assert.equal(at({ heroSpeed: 60 }), null)
  assert.equal(at({ inView: false }), null)
  assert.equal(at({ kin: { x: -170, y: 0 } }), null)
  assert.equal(at({ tender: false }), null)
  // Later it goes whatever the child does. The wind blows on it all the same.
  assert.deepEqual(at({ heroSpeed: 150, inView: false, tender: false }, done()), { id: 'show-lee', first: false, taught: true })
  // But it does not lie down or run after a stick while the child runs by, and goes nowhere it would turn back from.
  const dusk = { gust: false, low: true, rock: FULL.rock }
  assert.equal(at(dusk, done())?.id, 'rockHeat')
  assert.equal(at({ ...dusk, heroSpeed: 150 }, done()), null)
  assert.equal(at({ ...dusk, hero: { x: -120, y: 0 } }, done()), null)
  // It looks at the child and hops twice, the first time only.
  assert.deepEqual(does(planHabit('show-lee', true, true, ctx(FULL)))!.slice(0, 3), ['look', 'hop', 'go'])
  assert.deepEqual(does(planHabit('show-lee', true, false, ctx(FULL))), ['go', 'lie'])
})

test('two of these are three minutes apart, but a gust does not wait for that', () => {
  const last = { any: 1000, 'show-lee': 1000 } as const,
    at = (t: number, o: Partial<HabitCtx>) => habitDue(all(), done(), 'pip', last, ctx({ t, ...o }))
  const seeds = { clock: FULL.clock, guess: FULL.guess }
  assert.equal(at(1000 + HABIT_GAP - 1, seeds), null)
  assert.equal(at(1000 + HABIT_GAP, seeds)?.id, 'show-downwind')
  assert.equal(at(1000 + LEE_GAP - 1, { gust: true, lee: LEE }), null)
  assert.equal(at(1000 + LEE_GAP, { gust: true, lee: LEE })?.id, 'show-lee')
  // Of several, the one it has not done for the longest.
  const two = { ...seeds, rock: FULL.rock }
  assert.equal(habitDue(all(), done(), 'pip', { any: 0, 'show-rise': 0 }, ctx(two))?.id, 'show-downwind')
  assert.equal(habitDue(all(), done(), 'pip', { any: 0, 'show-downwind': 0 }, ctx(two))?.id, 'show-rise')
})

test('each one needs its place and its hour', () => {
  const at = (id: HabitId, o: Partial<HabitCtx>) =>
    habitDue({ [id]: { line: '', t: 0 } }, done(), 'pip', {}, ctx({ bend: undefined, floats: undefined, ...o }))?.id === id
  const rise = { clock: FULL.clock, rock: FULL.rock }
  assert.ok(at('show-rise', rise))
  assert.ok(!at('show-rise', { ...rise, daylight: false }))
  assert.ok(!at('show-rise', { ...rise, damp: true }))
  assert.ok(!at('show-rise', { ...rise, clock: undefined }))
  assert.ok(!at('show-rise', { ...rise, rock: { ...FULL.rock!, rise: 0.4 } }), 'a seed falls faster than that')
  assert.ok(!at('show-downwind', { clock: FULL.clock }), 'no open ground where the seeds would come down')
  const warm = { low: true, rock: FULL.rock }
  assert.ok(at('rockHeat', warm))
  assert.ok(!at('rockHeat', { ...warm, low: false }))
  assert.ok(!at('rockHeat', { ...warm, rock: { ...FULL.rock!, warmer: 0.2 } }), 'the rock has gone cold')
  assert.ok(!at('show-lee', { gust: true }))
  assert.ok(!at('show-lee', { gust: true, lee: { ...LEE, share: LEE_SHARE + 0.01 } }))
  assert.ok(!at('show-lee', { gust: false, lee: LEE }))
})

test('SAFETY: in a thunderstorm nobody goes to a tree', () => {
  const door = { x: -160, y: -40 }
  for (const first of [true, false])
    for (const taught of [true, false])
      for (const d of [door, undefined, { x: 5000, y: 0 }]) {
        const c = ctx({ ...FULL, thunder: true, door: d }),
          plan = planHabit('show-lee', taught, first, c)!
        for (const s of plan) {
          const p = 'to' in s ? s.to : 'at' in s && s.at !== 'hero' ? s.at : undefined
          assert.ok(p && Math.hypot(p.x - TREE.x, p.y - TREE.y) > 35, 'not by the tree')
          const near = d === door ? Math.hypot(p.x - door.x, p.y - door.y) : Math.hypot(p.x, p.y)
          assert.ok(near < 15, d === door ? 'at the cottage door' : 'against the child')
        }
      }
  // It goes there with no tree at all in reach, and that is not the first time of what it was told.
  const due = habitDue(all(), {}, 'pip', {}, ctx({ gust: true, thunder: true }))
  assert.deepEqual(due, { id: 'show-lee', first: false, taught: true })
  assert.ok(Math.hypot(door.x, door.y) < DOOR_REACH)
  // Nor does it go to a rock in the open or to the river while there is thunder about.
  for (const id of HABIT_IDS)
    if (id !== 'show-lee') assert.ok(!inReach(id, true, ctx({ ...FULL, thunder: true })), id)
})

test('the still air is behind the tree, with a seat beside it, and the best seat is left for the child', () => {
  const u = wind(tree)
  assert.ok(LEE.best.x > TREE.x + TREE.r && LEE.beside.x > TREE.x + TREE.r, 'downwind of it')
  assert.ok(Math.abs(LEE.best.y) < TREE.r)
  assert.ok(LEE.share <= 0.7, `${LEE.share}`)
  assert.ok(Math.abs(LEE.share - u(LEE.beside.x, LEE.beside.y) / 4) < 1e-9, 'the share is that of the seat of the kin')
  assert.ok(u(LEE.best.x, LEE.best.y) <= u(LEE.beside.x, LEE.beside.y))
  assert.ok(Math.abs(Math.hypot(LEE.best.x - LEE.beside.x, LEE.best.y - LEE.beside.y) - BESIDE) < 1e-9)
  // The wind has turned: the other side of the same tree.
  const back = { x: -1, y: 0 },
    west = leeSpot((x, y) => 4 * shelterFactor(x, y, back, tree), [tree], { x: 120, y: 60 }, back, () => true)!
  assert.ok(west.best.x < TREE.x - TREE.r)
  // Only on ground where a small animal can stand and be seen.
  const south = leeSpot(u, [tree], { x: 0, y: 0 }, east, (_x, y) => y > 0)!
  assert.ok(south.best.y > 0 && south.beside.y > 0)
  assert.equal(leeSpot(u, [tree], { x: 0, y: 0 }, east, () => false), null)
  // Nothing stands about, or no wind blows, or the kin is in as still a place already.
  assert.equal(leeSpot(u, [], { x: 0, y: 0 }, east, () => true), null)
  assert.equal(leeSpot(() => 0, [tree], { x: 0, y: 0 }, east, () => true), null)
  assert.equal(leeSpot(() => 2, [tree], { x: 0, y: 0 }, east, () => true), null)
  let asked = 0
  leeSpot((x, y) => (asked++, u(x, y)), Array.from({ length: 6 }, (_, i) => ({ x: i * 40, y: 50, r: 10 })), { x: 0, y: 0 }, east, () => true)
  assert.ok(asked <= 220, `${asked} looks at the wind`)
})

test('whether it worked is read off the body and the log, and a seed that fell is a seed that fell', () => {
  const fact = (kind: Fact['kind'], tag: string, by: Fact['by'] = 'kin'): Fact => ({ kind, t: 1, id: 1, what: 'seed', by, x: 0, y: 0, tag }),
    air = { felt: 2, openHere: 4, warmer: 1 }
  assert.equal(workedOut('show-lee', [], air), true)
  assert.equal(workedOut('show-lee', [], { ...air, felt: 3.1 }), false)
  assert.equal(workedOut('show-lee', [], { ...air, felt: 0, openHere: 0 }), false, 'the wind had dropped')
  assert.equal(workedOut('show-rise', [fact('landed', 'show-rise:rock')], air), false)
  assert.equal(workedOut('show-rise', [fact('rose', 'show-rise:rock')], air), true)
  assert.equal(workedOut('show-rise', [fact('rose', 'show-rise:rock', 'show')], air), false, 'that was the show')
  assert.equal(workedOut('show-downwind', [fact('released', 'show-downwind')], air), false)
  assert.equal(workedOut('show-downwind', [fact('landed', 'show-downwind')], air), true)
  assert.equal(workedOut('show-downwind', [fact('caught', 'show-downwind')], air), true)
  assert.equal(workedOut('show-outside', [fact('landed', 'show-outside:out')], air), false, 'it fell on the bank')
  assert.equal(workedOut('show-outside', [fact('splashed', 'show-outside:out')], air), true)
  assert.equal(workedOut('rockHeat', [], air), true)
  assert.equal(workedOut('rockHeat', [], { ...air, warmer: 0.1 }), false)
})

test('a gust is wind well over what the body has got used to', () => {
  const kin = (head: number) => head * profile(KIN_Z)
  const feel = (wind: number) => ({ speed: 0, top: 170, wind, groundK: 0, lying: false, rain: 0, covered: false })
  const blow = (b: ReturnType<typeof freshBody>, head: number, s: number) => {
    for (let i = 0; i < s / H; i++) stepBody(b, feel(kin(head)), H)
    return b
  }
  const hour = 5,
    b = freshBody(kin(hour))
  assert.ok(Math.abs(kin(hour) - 2.8) < 0.1, `${kin(hour)}`)
  assert.equal(gusty(blow(b, hour * 1.45, 3), hour), false, 'an ordinary swing of the wind')
  blow(b, hour, 60)
  assert.equal(gusty(blow(b, hour * 1.8, 2), hour), true, 'a front')
  assert.equal(gusty(blow(b, hour * 1.8, 60), hour), false, 'and it gets used to that')
  // A still hour: even a front is only a breeze. A gale is one long gust.
  assert.equal(gusty(blow(freshBody(kin(2)), 3.6, 5), 2), false)
  assert.equal(gusty(blow(freshBody(kin(9)), 9, 5), 9), true)
  assert.ok(GUST_FROM > 0)
  // A broken reading blows nobody away, and breath, warmth and wet fur rest where they are.
  const c = freshBody(Number.NaN)
  stepBody(c, feel(Number.NaN), H)
  assert.deepEqual(c, { felt: 0, usual: 0, breath: 1, warm: 0, wet: 0, tremble: 0 })
})

test('it leans into the wind, and comes back to upright without a jump', () => {
  assert.ok(braced(4, 4).rot < 0, 'the wind blows to the right, so it leans to the left')
  assert.ok(braced(-4, 4).rot > 0)
  assert.equal(braced(0, 0).rot, 0)
  let p = UPRIGHT
  for (let i = 0; i < 60; i++) p = easePose(p, braced(4, 4), H)
  assert.ok(Math.abs(p.sy - 0.94) < 0.005 && !isUpright(p))
  for (let i = 0; i < 60; i++) {
    const q = easePose(p, UPRIGHT, H)
    assert.ok(Math.abs(q.rot - p.rot) < 0.03)
    p = q
  }
  assert.ok(isUpright(p))
})
