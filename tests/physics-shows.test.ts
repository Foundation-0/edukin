import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Fact, FactBy, FactKind } from '../src/physics/log'
import { shelterFactor } from '../src/physics/air'
import { flyLight, stepLeaf } from '../src/physics/bodies'
import { eventLog } from '../src/physics/log'
import {
  BANNED,
  confirmFor,
  explainFor,
  EXPLAINS,
  HOP_UNITS,
  lineFor,
  LINES,
  steps,
} from '../src/physics/say'
import {
  bendsNear,
  bodiesOf,
  dueShow,
  earn,
  earningLog,
  isShowId,
  nothingEarned,
  PAWFUL,
  planShow,
  RACE,
  rehearse,
  settled,
  settles,
  sheltering,
  SHOW_FIRST_AFTER,
  SHOW_FORGET,
  SHOW_GAP,
  SHOW_IDS,
  SHOW_WAIT,
  showScout,
  tagged,
  TESTABLE,
  wrongPlan,
  type Earned,
  type Reach,
  type ShowCtx,
  type ShowId,
  type ShowStep,
} from '../src/physics/shows'
import type { Fields, GroundKind } from '../src/physics/types'
import { H, STEP_UNITS } from '../src/physics/units'
import { mulberry32, type Vec } from '../src/physics/num'
import { ROCKS, RIVER, valley, walkable, type Valley } from './valley-fields'

let nextId = 1
const fact = (kind: FactKind, by: FactBy, more: Partial<Fact> = {}): Fact => ({
  kind,
  t: 100,
  id: nextId++,
  what: 'seed',
  by,
  x: 0,
  y: 0,
  ...more,
})

/** Two bends of a small river that runs down x = 300. The first curls east (its west side is quick). */
const reach = (y: number, k: 1 | -1): Reach => ({
  x: 300,
  y,
  half: 30,
  k,
  end: { x: 300, y: y + RACE, half: 30 },
})
const BENDS = [reach(200, 1), reach(320, -1)]

/**
 * A small steady world in which each show comes out: an even wind, the shelter of the obstacle, warm air over the
 * rock, and a river that is quick on the outside of its bends. A show used to be offered without a look at the
 * world at all, so the planner now needs one to look at. The shows on the real map are tested at the end.
 */
function small(
  c: Pick<ShowCtx, 'near' | 'down'>,
  over: { wind?: number; rise?: number; kind?: (x: number, y: number) => GroundKind | null } = {},
): ShowCtx['ahead'] {
  const { obstacle, rock, bends } = c.near
  const m = Math.hypot(c.down.x, c.down.y) || 1
  const d = { x: c.down.x / m, y: c.down.y / m }
  const f: Fields = {
    t: 0,
    wind: (x, y) => {
      const u = (over.wind ?? 3) * (obstacle ? shelterFactor(x, y, d, obstacle) : 1)
      return { x: d.x * u, y: d.y * u }
    },
    rise: (x, y) => (rock && Math.hypot(x - rock.x, y - rock.y) < rock.r + 12 ? (over.rise ?? 1.2) : 0),
    current: (x, y) => {
      const b = bends?.reduce((p, q) => (Math.abs(q.y - y) < Math.abs(p.y - y) ? q : p))
      return { x: 0, y: b ? 0.5 * (1 - (0.6 * b.k * (x - b.x)) / b.half) : 0 }
    },
    depth: (x) => (Math.abs(x - 300) < 30 ? 1 : 0),
    ground: (x, y) => ({
      kind: over.kind?.(x, y) ?? (Math.abs(x - 300) < 30 ? 'water' : 'grass'),
      slope: { x: 0, y: 0 },
      wet: 0,
      grip: 1,
      frost: false,
    }),
  }
  return () => f
}

const bare = (): Omit<ShowCtx, 'ahead'> => ({
  t: 1000,
  joinedAt: 0,
  lastShowAt: 0,
  busy: false,
  dry: true,
  hero: { x: 0, y: 0 },
  near: {
    clock: { x: 10, y: 10 },
    obstacle: { x: 100, y: 0, r: 14, h: 20, porosity: 0.35 },
    rock: { x: -80, y: 40, r: 16 },
    bends: BENDS,
  },
  down: { x: 1, y: 0 },
  guess: { x: 90, y: 10 },
})
/** A context where every place is in reach and every pacing gap has passed. */
const ctx = (more: Partial<ShowCtx> = {}): ShowCtx => {
  const c = { ...bare(), ...more }
  return { ...c, ahead: more.ahead ?? small(c) }
}

/** Hero facts that earn each show. */
const EARN: Record<ShowId, Fact[]> = {
  'show-downwind': [fact('landed', 'hero', { far: 80 }), fact('landed', 'hero', { far: 90 })],
  // Let go just behind the obstacle. Slow air alone does not earn it any more: it may have been a lull.
  'show-lee': [fact('released', 'hero', { x: 122, y: 0, wind: 1, open: 3 })],
  'show-rise': [fact('rose', 'hero', { up: 6 })],
  'show-outside': [fact('floated', 'hero', { what: 'leaf' }), fact('floated', 'hero', { what: 'leaf' })],
}
const ALL_EARNED = SHOW_IDS.flatMap((id) => EARN[id])

/** A place in the shelter of the obstacle. */
const LEE = { x: 122, y: 0 }

/** What a list of facts earns. */
const earnedBy = (facts: readonly Fact[]): Earned => {
  const e = nothingEarned()
  for (const f of facts) earn(e, f)
  return e
}
/** The id of the show that is due after these facts. */
const due = (facts: readonly Fact[], done: readonly ShowId[], c: ShowCtx): ShowId | null =>
  dueShow(earnedBy(facts), done, c)?.id ?? null

test('show ids and pacing constants', () => {
  assert.deepEqual(SHOW_IDS, ['show-downwind', 'show-lee', 'show-rise', 'show-outside'])
  for (const id of SHOW_IDS) assert.ok(isShowId(id))
  for (const x of ['show-skip', '', 3, null, undefined, {}]) assert.equal(isShowId(x), false)
  assert.equal(SHOW_FIRST_AFTER, 60)
  assert.equal(SHOW_GAP, 90)
  assert.equal(SHOW_WAIT, 6)
  assert.equal(SHOW_FORGET, 20)
})

test('dueShow: each show is earned by the hero facts of its trigger', () => {
  for (const id of SHOW_IDS) {
    assert.equal(due(EARN[id], [], ctx()), id, id)
    assert.equal(due([], [], ctx()), null)
  }
  // One landing is not two. One floating leaf is not two, but one splash is enough.
  assert.equal(due([EARN['show-downwind'][0]], [], ctx()), null)
  assert.equal(due([EARN['show-outside'][0]], [], ctx()), null)
  assert.equal(due([fact('splashed', 'hero', { what: 'pebble' })], [], ctx()), 'show-outside')
  // A release in wind that is not sheltered enough does not earn the lee show.
  assert.equal(due([fact('released', 'hero', { ...LEE, wind: 2, open: 3 })], [], ctx()), null)
  assert.equal(due([fact('released', 'hero', { ...LEE, wind: 1.7, open: 3 })], [], ctx()), 'show-lee')
  assert.equal(due([fact('released', 'hero', {})], [], ctx()), null)
})

test('dueShow: facts made by the kin, the wind or a show do not count', () => {
  for (const by of ['kin', 'wind', 'show'] as const) {
    const others: Fact[] = ALL_EARNED.map((f) => ({ ...f, by }))
    others.push(fact('splashed', by, { what: 'pebble' }))
    assert.equal(due(others, [], ctx()), null, by)
  }
})

test('dueShow: needs the place of the show', () => {
  const place: Record<ShowId, keyof ShowCtx['near']> = {
    'show-downwind': 'clock',
    'show-lee': 'obstacle',
    'show-rise': 'rock',
    'show-outside': 'bends',
  }
  for (const id of SHOW_IDS) {
    const near = { ...ctx().near }
    delete near[place[id]]
    assert.equal(due(EARN[id], [], ctx({ near })), null, id)
    // With everything earned, a missing place passes the turn to the next show in order.
    const next = due(ALL_EARNED, [], ctx({ near }))
    assert.notEqual(next, id)
    assert.ok(next !== null)
  }
  assert.equal(due(ALL_EARNED, [], ctx({ near: {} })), null)
})

test('dueShow: needs the companion, the join delay, the gap, and a free kin', () => {
  const log = ALL_EARNED
  assert.equal(due(log, [], ctx({ joinedAt: null })), null)
  assert.equal(due(log, [], ctx({ t: 500, joinedAt: 500 - SHOW_FIRST_AFTER + 1, lastShowAt: -1000 })), null)
  assert.equal(
    due(log, [], ctx({ t: 500, joinedAt: 500 - SHOW_FIRST_AFTER, lastShowAt: -1000 })),
    'show-downwind',
  )
  assert.equal(due(log, [], ctx({ t: 500, lastShowAt: 500 - SHOW_GAP + 1 })), null)
  assert.equal(due(log, [], ctx({ t: 500, lastShowAt: 500 - SHOW_GAP })), 'show-downwind')
  assert.equal(due(log, [], ctx({ busy: true })), null)
  assert.equal(due(log, [], ctx({ t: NaN })), null)
})

test('dueShow: offers in SHOW_IDS order and never returns a done show', () => {
  const done: ShowId[] = []
  for (const id of SHOW_IDS) {
    assert.equal(due(ALL_EARNED, done, ctx()), id)
    done.push(id)
    assert.ok(!done.includes(due(ALL_EARNED, done, ctx()) as ShowId))
  }
  assert.equal(due(ALL_EARNED, done, ctx()), null)
  // Order of the log does not change the order of the shows.
  assert.equal(due([...ALL_EARNED].reverse(), [], ctx()), 'show-downwind')
  for (const id of SHOW_IDS) assert.equal(due(EARN[id], [id], ctx()), null)
})

const drops = (plan: ShowStep[]) =>
  plan.filter((s): s is Extract<ShowStep, { do: 'drop' }> => s.do === 'drop')
const gos = (plan: ShowStep[]) => plan.filter((s): s is Extract<ShowStep, { do: 'go' }> => s.do === 'go')
const until = (plan: ShowStep[]) =>
  plan.find((s): s is Extract<ShowStep, { do: 'until' }> => s.do === 'until')

test('planShow: null without its place, and every plan ends with say', () => {
  for (const id of SHOW_IDS) {
    assert.equal(planShow(id, ctx({ near: {} })), null, id)
    const plan = planShow(id, ctx())
    assert.ok(plan && plan.length > 2, id)
    assert.deepEqual(plan.at(-1), { do: 'say' })
    assert.equal(plan.filter((s) => s.do === 'say').length, 1)
    // Every tag a plan writes belongs to its own show, and every number in it is finite.
    for (const s of plan) {
      if ('tag' in s) assert.ok(s.tag === id || s.tag.startsWith(id + ':'), `${id} ${s.tag}`)
      for (const p of 'to' in s ? [s.to] : 'at' in s ? [s.at] : [])
        assert.ok(Number.isFinite(p.x) && Number.isFinite(p.y))
    }
    assert.ok(until(plan)!.timeout > 0)
  }
})

test('planShow downwind: shake the clock, run to the guess, wait for three landings', () => {
  const plan = planShow('show-downwind', ctx())!
  assert.deepEqual(plan, [
    { do: 'go', to: { x: 10, y: 10 } },
    { do: 'shake', at: { x: 10, y: 10 }, h: 9, count: 8, tag: 'show-downwind' },
    { do: 'go', to: { x: 90, y: 10 } },
    { do: 'until', fact: 'landed', tag: 'show-downwind', count: 3, timeout: 20 },
    { do: 'point', at: { x: 90, y: 10 } },
    { do: 'say' },
  ])
  // With no guess the kin still runs downwind of the clock.
  const blind = planShow('show-downwind', ctx({ guess: undefined, down: { x: 0, y: 1 } }))!
  assert.equal(gos(blind)[1].to.x, 10)
  assert.ok(gos(blind)[1].to.y > 10)
})

// One seed told more about its own gust than about the place, so the kin now lets a pawful go at each spot. The lee
// spot is just behind the edge of any obstacle. The open spot is beside it and no longer upwind: seeds let go upwind
// flew into the very shelter they were to be compared with.
test('planShow lee: a pawful in the open beside the obstacle, a pawful just behind it', () => {
  const plan = planShow('show-lee', ctx())!
  const [open, lee] = drops(plan)
  // At 3 m/s a seed from 12 units up flies about 80 units, so that is the height.
  assert.deepEqual(open, {
    do: 'drop',
    what: 'seed',
    at: { x: 100, y: 14 + 25 },
    h: 12,
    count: PAWFUL,
    tag: 'show-lee:open',
  })
  assert.deepEqual(lee, {
    do: 'drop',
    what: 'seed',
    at: { x: 100 + 14 + 6, y: 0 },
    h: 12,
    count: PAWFUL,
    tag: 'show-lee:lee:tree',
  })
  // What stands there is in the tag: something the wind blows through is a tree.
  const rock = { x: 100, y: 0, r: 30, h: 15, porosity: 0 }
  const wide = drops(planShow('show-lee', ctx({ near: { obstacle: rock } }))!)
  assert.deepEqual(wide[1].at, { x: 100 + 30 + 6, y: 0 })
  assert.equal(wide[1].tag, 'show-lee:lee:rock')
  assert.deepEqual(wide[0].at, { x: 100, y: 30 + 25 })
  // On the hero's side. With both sides walled up it is upwind after all.
  assert.deepEqual(drops(planShow('show-lee', ctx({ hero: { x: 100, y: -90 } }))!)[0].at, {
    x: 100,
    y: -14 - 25,
  })
  const c = ctx()
  const walls = (_x: number, y: number) => (Math.abs(y) > 20 ? ('wall' as const) : null)
  assert.deepEqual(drops(planShow('show-lee', { ...c, ahead: small(c, { kind: walls }) })!)[0].at, {
    x: 100 - 14 - 25,
    y: 0,
  })
  assert.equal(plan.filter((s) => s.do === 'ears').length, 2)
  assert.deepEqual(until(plan), {
    do: 'until',
    fact: 'landed',
    tag: 'show-lee',
    count: 2 * PAWFUL,
    timeout: 25,
  })
  assert.equal(planShow('show-lee', ctx({ down: { x: 0, y: 0 } })), null)
  // The harder it blows the lower the paw, or the seeds fly right out of the shelter. Both the same, always.
  const windy = drops(planShow('show-lee', { ...c, ahead: small(c, { wind: 8 }) })!)
  assert.ok(windy.every((s) => s.what === 'seed' && s.h === 5))
})

test('planShow rise: a pawful at the upwind edge of the rock, one over real grass across the wind', () => {
  const c = ctx()
  const plan = planShow('show-rise', c)!
  const [rock, grass] = drops(plan)
  assert.equal(rock.tag, 'show-rise:rock')
  // From the upwind edge the seeds cross the whole of the warm air. From the middle they were soon past it.
  assert.deepEqual(rock.at, { x: -80 - 14, y: 40 })
  assert.equal(grass.tag, 'show-rise:grass')
  const dx = grass.at.x - c.near.rock!.x
  const dy = grass.at.y - c.near.rock!.y
  assert.ok(Math.abs(Math.hypot(dx, dy) - 60) < 1e-9)
  assert.ok(Math.abs(dx * c.down.x + dy * c.down.y) < 1e-9, 'across the wind')
  assert.deepEqual(until(plan), {
    do: 'until',
    fact: 'landed',
    tag: 'show-rise',
    count: 2 * PAWFUL,
    timeout: 30,
  })
  // Only over grass: a path on one side sends the kin to the other, and with no grass at all there is no show.
  const path = (from: number) => (_x: number, y: number) => (y > from ? ('path' as const) : null)
  const over = drops(planShow('show-rise', { ...c, ahead: small(c, { kind: path(60) }) })!)[1]
  assert.ok(over.at.y < 40)
  assert.equal(planShow('show-rise', { ...c, ahead: small(c, { kind: path(-1000) }) }), null)
})

test('planShow outside: a leaf in each side lane, tagged by the bank the kin stands on', () => {
  // k = +1 curls east, so the west lane is the outside. The hero is west of the river: the outer leaf is "mine".
  const west = planShow('show-outside', ctx())!
  assert.deepEqual(gos(west)[0].to, { x: 300 - 30 - 12, y: 200 })
  assert.deepEqual(gos(west)[1].to, { x: 300 - 30 - 12, y: 200 + RACE })
  assert.deepEqual(
    drops(west).map((d) => [d.what, d.at.x, d.tag]),
    [
      ['leaf', 300 - 15, 'show-outside:near:out'],
      ['leaf', 300 + 15, 'show-outside:far:in'],
    ],
  )
  for (const d of drops(west))
    assert.ok(d.what === 'leaf' && d.finish === 200 + RACE, 'both to the same line')
  // From the east bank the same outer leaf is the far one.
  const east = planShow('show-outside', ctx({ hero: { x: 400, y: 200 } }))!
  assert.deepEqual(
    drops(east).map((d) => [d.at.x, d.tag]),
    [
      [300 - 15, 'show-outside:far:out'],
      [300 + 15, 'show-outside:near:in'],
    ],
  )
  // A bend the other way puts the outer lane on the east side, and it is still dropped first.
  const other = planShow('show-outside', ctx({ near: { bends: [reach(200, -1)] } }))!
  assert.deepEqual(
    drops(other).map((d) => [d.at.x, d.tag]),
    [
      [300 + 15, 'show-outside:far:out'],
      [300 - 15, 'show-outside:near:in'],
    ],
  )
  // Every leaf tag still counts for the until step, which names the bare show id.
  for (const d of drops(west)) assert.ok(tagged(fact('floated', 'show', { tag: d.tag }), 'show-outside'))
  assert.deepEqual(until(west), { do: 'until', fact: 'floated', tag: 'show-outside', count: 2, timeout: 30 })
})

test('tagged and settles: how the runner counts the facts of an until step', () => {
  assert.ok(tagged(fact('landed', 'show', { tag: 'show-lee:open' }), 'show-lee'))
  assert.ok(tagged(fact('landed', 'show', { tag: 'show-lee' }), 'show-lee'))
  assert.ok(!tagged(fact('landed', 'show', { tag: 'show-leeward' }), 'show-lee'))
  assert.ok(!tagged(fact('landed', 'show'), 'show-lee'))
  assert.ok(settles('landed', 'landed') && settles('landed', 'left') && !settles('landed', 'rose'))
  assert.ok(settles('floated', 'floated') && settles('floated', 'beached') && !settles('floated', 'landed'))
  // A leaf that is soaked through on still water is not waited for either.
  assert.ok(settles('floated', 'sank'))
  // Bodies are counted, not facts: one leaf over the line and then ashore is one leaf.
  const step = { do: 'until', fact: 'floated', tag: 'show-outside', count: 2, timeout: 30 } as const
  const one = [
    { ...show('floated', 'show-outside:far:out'), id: 1 },
    { ...show('beached', 'show-outside:far:out'), id: 1 },
  ]
  assert.equal(settled(step, one), false)
  assert.equal(settled(step, [...one, { ...show('beached', 'show-outside:near:in'), id: 2 }]), true)
})

test('wrongPlan: only the three testable wrong ideas are acted out', () => {
  // The indexes point at the sentences the tests were written for.
  assert.match(EXPLAINS['show-downwind'].choices[TESTABLE['show-downwind']!], /river/)
  assert.match(EXPLAINS['show-lee'].choices[TESTABLE['show-lee']!], /stopped everywhere/)
  assert.match(EXPLAINS['show-outside'].choices[TESTABLE['show-outside']!], /near bank/)
  assert.equal(TESTABLE['show-rise'], null)
  const c = ctx()
  for (const id of SHOW_IDS) {
    for (const choice of [0, 1, 2, 3, -1]) {
      const plan = wrongPlan(id, choice, c)
      if (choice === TESTABLE[id]) assert.ok(plan && plan.length, `${id} ${choice}`)
      else assert.equal(plan, null, `${id} ${choice}`)
    }
    // The right answer is never acted out as a wrong one.
    assert.equal(wrongPlan(id, EXPLAINS[id].right, c), null)
  }
})

test('wrongPlan downwind: a pawful dropped with the river straight upwind', () => {
  const plan = wrongPlan('show-downwind', 1, ctx())!
  const [seed] = drops(plan)
  // Wind blows toward +x, so the kin stands east of the river: the river is upwind.
  assert.deepEqual(seed, {
    do: 'drop',
    what: 'seed',
    at: { x: 300 + 30 + 30, y: 200 },
    h: 9,
    count: PAWFUL,
    tag: 'show-downwind',
  })
  assert.deepEqual(plan.at(-1), { do: 'say' })
  assert.equal(drops(wrongPlan('show-downwind', 1, ctx({ down: { x: -1, y: 0 } }))!)[0].at.x, 300 - 60)
  // Wind along the river, or no river in reach: no honest test.
  assert.equal(wrongPlan('show-downwind', 1, ctx({ down: { x: 0.1, y: 0.995 } })), null)
  assert.equal(wrongPlan('show-downwind', 1, ctx({ near: { clock: { x: 0, y: 0 } } })), null)
})

test('wrongPlan lee and outside', () => {
  const lee = wrongPlan('show-lee', 2, ctx())!
  assert.deepEqual(lee[0], { do: 'go', to: { x: 100, y: 14 + 25 } })
  assert.ok(lee.some((s) => s.do === 'ears'))
  assert.ok(!lee.some((s) => s.do === 'say' || s.do === 'drop'), 'the ears are the answer')
  // "Quickest beside the near bank" is tested on a bend where the near bank is the slow inside. It used to be a
  // straight reach, where both leaves tie: that shows nothing, and this river has no straight reach anyway.
  assert.equal(wrongPlan('show-outside', 2, ctx({ near: { bends: [BENDS[0]] } })), null)
  const leaves = wrongPlan('show-outside', 2, ctx())!
  assert.deepEqual(
    drops(leaves)
      .map((d) => [d.at.x, d.at.y])
      .sort(),
    [
      [285, 320],
      [315, 320],
    ],
  )
  assert.deepEqual(
    drops(leaves)
      .map((d) => d.tag)
      .sort(),
    ['show-outside:far:out', 'show-outside:near:in'],
  )
  assert.deepEqual(leaves.at(-1), { do: 'say' })
  assert.match(lineFor('show-outside', rehearse(leaves, ctx(), { wait: 0, pace: 100 }))!, /^The far leaf won/)
})

// ---------------------------------------------------------------------------------------------------------
// Lines
// ---------------------------------------------------------------------------------------------------------

const show = (kind: FactKind, tag: string, more: Partial<Fact> = {}): Fact =>
  fact(kind, 'show', { tag, ...more })

test('steps: whole steps, at least 1', () => {
  assert.equal(steps(0), 1)
  assert.equal(steps(10), 1)
  assert.equal(steps(STEP_UNITS), 1)
  assert.equal(steps(STEP_UNITS * 1.5), 2)
  assert.equal(steps(STEP_UNITS * 7.4), 7)
  assert.equal(steps(360), 10)
})

test('lineFor and confirmFor: null with no facts, and with facts of another show', () => {
  const others = [...ALL_EARNED, show('landed', 'show-leeward', { far: 99, aloft: 3 })]
  for (const id of SHOW_IDS) {
    assert.equal(lineFor(id, []), null)
    assert.equal(confirmFor(id, []), null)
    // Untagged facts (the child's own) and facts tagged for another show say nothing.
    const foreign = others.concat(
      SHOW_IDS.filter((o) => o !== id).map((o) => show('landed', o, { far: 99, aloft: 3 })),
    )
    assert.equal(lineFor(id, foreign), null, id)
    assert.equal(confirmFor(id, foreign), null, id)
  }
})

test('lineFor downwind: the number is steps(mean far)', () => {
  const fars = [150, 190, 260]
  const facts = fars.map((far, i) => show('landed', 'show-downwind', { far, aloft: 4 + i }))
  const n = steps((150 + 190 + 260) / 3)
  assert.equal(n, 6)
  assert.equal(lineFor('show-downwind', facts), 'They came down 6 steps that way.')
  assert.equal(Number(lineFor('show-downwind', facts)!.match(/\d+/)![0]), n)
  assert.equal(
    confirmFor('show-downwind', facts),
    'Yes. The wind blew that way and they rode it for 5 seconds.',
  )
  // The child's own landings in the same log are not part of the measurement.
  assert.equal(
    lineFor('show-downwind', [...facts, fact('landed', 'hero', { far: 2000 })]),
    'They came down 6 steps that way.',
  )
  // Singular: one seed is "it".
  const one = [show('landed', 'show-downwind', { far: 30, aloft: 0.8 })]
  assert.equal(lineFor('show-downwind', one), 'It came down 1 step that way.')
  assert.equal(confirmFor('show-downwind', one), 'Yes. The wind blew that way and it rode it for 1 second.')
  assert.equal(explainFor('show-downwind', one)!.ask, 'Why did it land over there?')
  // Seeds that fell to the foot of the clock did not go "1 step that way", and nor did seeds that scattered all
  // round it: then no wind carried them, and there is nothing to explain.
  const foot = [
    show('landed', 'show-downwind', { far: 6, aloft: 3 }),
    show('landed', 'show-downwind', { far: 9, aloft: 3 }),
  ]
  assert.equal(lineFor('show-downwind', foot), 'They came straight down.')
  assert.equal(explainFor('show-downwind', foot), null)
  const round = [-40, 40].map((x) =>
    show('landed', 'show-downwind', { x, far: 40, aloft: 3, from: { x: 0, y: 0 } }),
  )
  assert.equal(confirmFor('show-downwind', round), null)
  // Landed facts win over left facts. Left facts alone get the honest line and no confirm.
  const lost = [show('left', 'show-downwind'), show('left', 'show-downwind')]
  assert.equal(lineFor('show-downwind', [...lost, ...facts]), 'They came down 6 steps that way.')
  // "They went up" is said only of seeds that were measured to rise. A strong wind also takes them out of sight.
  assert.equal(lineFor('show-downwind', lost), 'I lost sight of them.')
  const risen = lost.map((f) => ({ ...f, up: 9 }))
  assert.equal(lineFor('show-downwind', risen), 'They went up and I lost them.')
  assert.equal(lineFor('show-downwind', risen.slice(1)), 'It went up and I lost it.')
  assert.equal(lineFor('show-downwind', [lost[0], risen[1]]), 'I lost sight of them.')
  assert.equal(confirmFor('show-downwind', lost), null)
  assert.equal(confirmFor('show-downwind', risen), null)
  // A release alone is not an outcome.
  assert.equal(lineFor('show-downwind', [show('released', 'show-downwind')]), null)
  assert.equal(lineFor('show-downwind', [show('landed', 'show-downwind')]), null)
})

// Short flights are now counted in hops. In whole steps of 36 units most shelter shows came out as "1" and "1".
test('lineFor lee: two distances, or the honest fallback', () => {
  const at = (open: number, lee: number, thing = 'tree') => [
    show('landed', 'show-lee:open', { far: open }),
    show('landed', `show-lee:lee:${thing}`, { far: lee }),
  ]
  assert.equal(HOP_UNITS, 12)
  assert.equal(lineFor('show-lee', at(216, 36)), 'Out there my seed flew 18 hops. Back here it flew 3.')
  assert.equal(
    confirmFor('show-lee', at(216, 36)),
    'Yes. The tree breaks the wind, and slower air carries seeds less far.',
  )
  // The kin names what was really there, in the reason and in the choices.
  assert.equal(
    confirmFor('show-lee', at(216, 36, 'rock')),
    'Yes. The rock breaks the wind, and slower air carries seeds less far.',
  )
  assert.equal(explainFor('show-lee', at(216, 36, 'rock'))!.choices[0], 'The rock is in the way of the wind.')
  assert.equal(explainFor('show-lee', at(216, 36))!.choices[0], 'The tree is in the way of the wind.')
  // The shelter did not show. The line says what happened, with nothing to confirm and nothing to ask.
  for (const [open, lee, line] of [
    [70, 68, 'It flew about as far back here.'],
    [400, 390, 'It flew only a little less far back here.'],
    [70, 60, 'It flew only a little less far back here.'],
    [40, 70, 'This time it flew farther back here.'],
  ] as const) {
    assert.equal(lineFor('show-lee', at(open, lee)), line)
    assert.equal(confirmFor('show-lee', at(open, lee)), null)
    assert.equal(explainFor('show-lee', at(open, lee)), null)
  }
  // A missing seed says nothing. One that was lost to sight is told as lost, and compared with nothing.
  const [open, lee] = at(216, 36)
  assert.equal(lineFor('show-lee', [open]), null)
  assert.equal(lineFor('show-lee', [lee]), null)
  assert.equal(lineFor('show-lee', [show('left', 'show-lee:open'), lee]), 'I lost sight of it.')
  assert.equal(confirmFor('show-lee', [show('left', 'show-lee:open'), lee]), null)
  // The mean of a pawful is what counts, not the seed that came down last.
  assert.equal(
    lineFor('show-lee', [open, lee, show('landed', 'show-lee:open', { far: 336, t: 200 })]),
    'Out there my seeds flew 23 hops. Back here they flew 3.',
  )
})

test('lineFor rise: up over the rock, down over the grass', () => {
  const sun = 'Yes. The sun warms the rock. The rock warms the air, and warm air climbs.'
  const up = show('rose', 'show-rise:rock', { up: 8 })
  const on = (tag: string, aloft: number, ground: GroundKind = 'grass') =>
    show('landed', tag, { aloft, ground })
  const grass = on('show-rise:grass', 4.6)
  assert.equal(
    lineFor('show-rise', [up, grass]),
    'Over the rock my seed went up. Over the grass it fell in 5 seconds.',
  )
  assert.equal(confirmFor('show-rise', [up, grass]), sun)
  assert.equal(explainFor('show-rise', [up, grass])!.ask, 'Why did it go up over the rock?')
  assert.equal(
    lineFor('show-rise', [up, on('show-rise:grass', 1.2)]),
    'Over the rock my seed went up. Over the grass it fell in 1 second.',
  )
  // "Over the grass" only when it was grass.
  assert.equal(
    lineFor('show-rise', [up, on('show-rise:grass', 4.6, 'path')]),
    'Over the rock my seed went up. Away from the rock it fell in 5 seconds.',
  )
  // A seed that rose and later landed still went up.
  assert.equal(
    lineFor('show-rise', [up, { ...on('show-rise:rock', 20), id: up.id }, grass]),
    'Over the rock my seed went up. Over the grass it fell in 5 seconds.',
  )
  // Seldom does a seed climb, but warm air holds it up far longer. That is the same sun, and it can be counted.
  const long = [on('show-rise:rock', 11), grass]
  assert.equal(
    lineFor('show-rise', long),
    'Over the rock my seed stayed up 11 seconds. Over the grass, only 5.',
  )
  assert.equal(confirmFor('show-rise', long), sun)
  assert.equal(explainFor('show-rise', long)!.ask, 'Why did it stay up longer over the rock?')
  const flat = [on('show-rise:rock', 5), grass]
  assert.equal(lineFor('show-rise', flat), 'Both came down. Nothing went up this time.')
  assert.equal(confirmFor('show-rise', flat), null)
  assert.equal(explainFor('show-rise', flat), null)
  // One stray seed of a pawful is told, and is no reason for anything.
  const stray = [up, ...[1, 2, 3, 4].map(() => on('show-rise:rock', 5)), grass]
  assert.equal(
    lineFor('show-rise', stray),
    'Over the rock 1 of my seeds went up. Over the grass they fell in 5 seconds.',
  )
  assert.equal(confirmFor('show-rise', stray), null)
  // Nothing to compare with: the grass seed is missing, or went up as well. Then only what was seen is told.
  for (const facts of [[up], [up, show('rose', 'show-rise:grass'), grass]]) {
    assert.equal(lineFor('show-rise', facts), 'Over the rock my seed went up.')
    assert.equal(confirmFor('show-rise', facts), null)
  }
  assert.equal(lineFor('show-rise', [grass]), null)
})

test('lineFor outside: the winner and both times, or the honest fallback', () => {
  const yes = 'Yes. Round the outside of the bend the water is deeper and quicker.'
  const far = show('floated', 'show-outside:far:out', { what: 'leaf', aloft: 6.2 })
  const mine = show('floated', 'show-outside:near:in', { what: 'leaf', aloft: 11.7 })
  assert.equal(lineFor('show-outside', [far, mine]), 'The far leaf won. It took 6 seconds. Mine took 12.')
  assert.equal(confirmFor('show-outside', [far, mine]), yes)
  const farSlow = show('floated', 'show-outside:far:in', { what: 'leaf', aloft: 12.3 })
  const mineFast = show('floated', 'show-outside:near:out', { what: 'leaf', aloft: 1.4 })
  assert.equal(
    lineFor('show-outside', [farSlow, mineFast]),
    'My leaf won. It took 1 second. The far leaf took 12.',
  )
  assert.equal(confirmFor('show-outside', [farSlow, mineFast]), yes)

  // The inside leaf won (the outer one was held up). The line is still the measured one, but the reason
  // about the outside of the bend would be false, so it is not given.
  const inWon = [
    show('floated', 'show-outside:far:out', { what: 'leaf', aloft: 12 }),
    show('floated', 'show-outside:near:in', { what: 'leaf', aloft: 5 }),
  ]
  assert.equal(lineFor('show-outside', inWon), 'My leaf won. It took 5 seconds. The far leaf took 12.')
  assert.equal(confirmFor('show-outside', inWon), null)
  // Leaves with no word of their lane have no outside: a line, never the reason.
  const straight = [
    show('floated', 'show-outside:far', { what: 'leaf', aloft: 6 }),
    show('floated', 'show-outside:near', { what: 'leaf', aloft: 9 }),
  ]
  assert.equal(lineFor('show-outside', straight), 'The far leaf won. It took 6 seconds. Mine took 9.')
  assert.equal(confirmFor('show-outside', straight), null)
  // The same whole second: no winner is named and nothing is confirmed.
  const tie = [far, show('floated', 'show-outside:near', { what: 'leaf', aloft: 6.4 })]
  assert.equal(lineFor('show-outside', tie), 'Both leaves took 6 seconds.')
  assert.equal(confirmFor('show-outside', tie), null)
  // Nearly together: the seconds differ by rounding only, and a child saw no winner.
  const close = [
    show('floated', 'show-outside:far:out', { aloft: 5.4 }),
    show('floated', 'show-outside:near:in', { aloft: 5.6 }),
  ]
  assert.equal(lineFor('show-outside', close), 'They came in almost together.')
  assert.equal(confirmFor('show-outside', close), null)
  // Beached.
  const stuck = [far, show('beached', 'show-outside:near', { what: 'leaf' })]
  assert.equal(lineFor('show-outside', stuck), 'Mine got stuck on the bank.')
  assert.equal(confirmFor('show-outside', stuck), null)
  const farStuck = [show('beached', 'show-outside:far', { what: 'leaf' }), mine]
  assert.equal(lineFor('show-outside', farStuck), 'The far leaf got stuck on the bank.')
  assert.equal(confirmFor('show-outside', farStuck), null)
  // Neither finished.
  const both = [show('beached', 'show-outside:far'), show('beached', 'show-outside:near')]
  assert.equal(lineFor('show-outside', both), null)
  assert.equal(lineFor('show-outside', [far]), null)
})

test('confirmFor is null whenever lineFor is null', () => {
  // Every subset of a pool of facts for each show, including the partial and contradictory ones.
  const pools: Record<ShowId, Fact[]> = {
    'show-downwind': [
      show('landed', 'show-downwind', { far: 100, aloft: 5 }),
      show('landed', 'show-downwind', { aloft: 5 }),
      show('landed', 'show-downwind', { far: 100 }),
      show('left', 'show-downwind'),
      show('released', 'show-downwind'),
    ],
    'show-lee': [
      show('landed', 'show-lee:open', { far: 300 }),
      show('landed', 'show-lee:lee', { far: 30 }),
      show('landed', 'show-lee:lee', { far: 290, t: 300 }),
      show('left', 'show-lee:open'),
      show('landed', 'show-lee:open', { t: 400 }),
    ],
    'show-rise': [
      show('rose', 'show-rise:rock'),
      show('landed', 'show-rise:rock', { aloft: 9 }),
      show('rose', 'show-rise:grass'),
      show('landed', 'show-rise:grass', { aloft: 4 }),
      show('landed', 'show-rise:grass', { t: 300 }),
    ],
    'show-outside': [
      show('floated', 'show-outside:far:out', { aloft: 6 }),
      show('floated', 'show-outside:near:in', { aloft: 11 }),
      show('beached', 'show-outside:far:out'),
      show('beached', 'show-outside:near:in'),
      show('floated', 'show-outside:near:in', { t: 300 }),
    ],
  }
  let lines = 0
  let confirms = 0
  for (const id of SHOW_IDS) {
    const pool = pools[id]
    for (let mask = 0; mask < 1 << pool.length; mask++) {
      const facts = pool.filter((_, i) => mask & (1 << i))
      const line = lineFor(id, facts)
      const yes = confirmFor(id, facts)
      if (line === null) assert.equal(yes, null, `${id} ${mask}`)
      if (line !== null) lines++
      if (yes !== null) {
        confirms++
        assert.match(yes, /^Yes\. /)
      }
    }
  }
  assert.ok(lines > confirms && confirms > 4)
})

// ---------------------------------------------------------------------------------------------------------
// Wording
// ---------------------------------------------------------------------------------------------------------

/** What is asked after shows that came out in different ways. */
function everyExplain() {
  const n = (count: number, kind: FactKind, tag: string, more: Partial<Fact>) =>
    Array.from({ length: count }, () => show(kind, tag, more))
  const got = [1, 3].flatMap((c) => [
    explainFor('show-downwind', n(c, 'landed', 'show-downwind', { far: 90, aloft: 4 })),
    ...['tree', 'rock'].map((what) =>
      explainFor('show-lee', [
        ...n(c, 'landed', 'show-lee:open', { far: 90 }),
        ...n(c, 'landed', `show-lee:lee:${what}`, { far: 30 }),
      ]),
    ),
    ...(['rose', 'landed'] as const).map((kind) =>
      explainFor('show-rise', [
        ...n(c, kind, 'show-rise:rock', { aloft: 20 }),
        ...n(c, 'landed', 'show-rise:grass', { aloft: 4, ground: 'grass' }),
      ]),
    ),
    explainFor('show-outside', [
      show('floated', 'show-outside:far:out', { aloft: 3 }),
      show('floated', 'show-outside:near:in', { aloft: 5 }),
    ]),
  ])
  return [...Object.values(EXPLAINS), ...got.map((e) => e!)]
}

const NUMS = [1, 2, 7, 14, 120]
/** Every sentence of one template, with sample numbers. */
function sentencesOf(make: (...n: number[]) => string): string[] {
  let args: number[][] = [[]]
  for (let i = 0; i < make.length; i++) args = args.flatMap((a) => NUMS.map((n) => [...a, n]))
  return args.map((a) => make(...a))
}
/** The names of the templates that can make a sentence. */
const madeBy = (s: string): string[] =>
  Object.entries(LINES)
    .filter(([, make]) => sentencesOf(make).includes(s))
    .map(([name]) => name)

/** Every string the kin or the choice row can ever show, with sample numbers through every template. */
function everyString(): string[] {
  const out: string[] = []
  for (const make of Object.values(LINES)) out.push(...sentencesOf(make))
  // The questions as `explainFor` words them for one seed, for several, for a rock.
  for (const e of everyExplain()) {
    out.push(e.ask, ...e.choices)
    if (e.predict) out.push(e.predict)
  }
  return out
}

const sentences = (s: string): string[] => s.split(/(?<=[.?!])\s+/).filter((p) => p.length > 0)
const words = (s: string): number => s.split(/\s+/).filter((w) => w.length > 0).length

test('LINES is the only source of kin sentences', () => {
  // Every line the functions can return is one the wording gate below has walked.
  const all = new Set(everyString())
  // The far leaf rode the outer lane of the bend, so its win brings the confirm line with it.
  const far = show('floated', 'show-outside:far:out', { aloft: 2 })
  const mine = show('floated', 'show-outside:near:in', { aloft: 14 })
  const two = (tag: string, far: number) => [
    show('landed', tag, { far, aloft: far }),
    show('landed', tag, { far, aloft: far }),
  ]
  const down = (tag: string, aloft: number, ground: GroundKind = 'grass') =>
    show('landed', tag, { aloft, ground })
  const lee = (a: number, b: number, what = 'tree'): [ShowId, Fact[]] => [
    'show-lee',
    [...two('show-lee:open', 12 * a), ...two(`show-lee:lee:${what}`, 12 * b)],
  ]
  const up = show('rose', 'show-rise:rock')
  const cases: [ShowId, Fact[]][] = [
    ['show-downwind', [show('landed', 'show-downwind', { far: 36 * 7, aloft: 14 })]],
    ['show-downwind', [show('landed', 'show-downwind', { far: 4, aloft: 14 })]],
    ['show-downwind', [show('left', 'show-downwind')]],
    ['show-downwind', [show('left', 'show-downwind', { up: 9 })]],
    lee(7, 2),
    lee(14, 7, 'rock'),
    lee(7, 7),
    lee(14, 13),
    lee(7, 14),
    ['show-rise', [up]],
    ['show-rise', [up, down('show-rise:grass', 7)]],
    ['show-rise', [up, down('show-rise:grass', 7, 'path')]],
    ['show-rise', [down('show-rise:rock', 14), down('show-rise:grass', 7)]],
    ['show-rise', [down('show-rise:rock', 14), down('show-rise:grass', 7, 'path')]],
    ['show-rise', [down('show-rise:rock', 7), down('show-rise:grass', 7)]],
    // Warm air holds the seed up: the show has nothing to compare yet, and the kin says what it can see.
    ['show-lee', [show('landed', 'show-lee:open', { far: 60, aloft: 5 }), show('rose', 'show-lee:lee:tree')]],
    ['show-outside', [far, mine]],
    [
      'show-outside',
      [
        show('floated', 'show-outside:far', { aloft: 14 }),
        show('floated', 'show-outside:near', { aloft: 2 }),
      ],
    ],
    ['show-outside', [far, show('floated', 'show-outside:near', { aloft: 2 })]],
    [
      'show-outside',
      [
        show('floated', 'show-outside:far', { aloft: 1.4 }),
        show('floated', 'show-outside:near', { aloft: 1.6 }),
      ],
    ],
    ['show-outside', [far, show('beached', 'show-outside:near')]],
    ['show-outside', [show('beached', 'show-outside:far'), mine]],
  ]
  // Which templates were reached through the public functions.
  const seen = new Set<string>()
  for (const [id, facts] of cases) {
    const line = lineFor(id, facts)
    assert.ok(line !== null && all.has(line), `${id}: ${line}`)
    const yes = confirmFor(id, facts)
    if (yes !== null) assert.ok(all.has(yes), yes)
    for (const s of [line, yes]) if (s) for (const name of madeBy(s)) seen.add(name)
  }
  assert.deepEqual(
    Object.keys(LINES).filter((name) => !seen.has(name)),
    [],
  )
})

test('wording gate over every string a child can be shown', () => {
  const all = everyString()
  assert.ok(all.length > 100)
  for (const s of all) {
    assert.ok(!/[\u2012\u2013\u2014\u2015]/.test(s), `dash in: ${s}`)
    assert.ok(!/\d[.,]\d/.test(s), `decimal in: ${s}`)
    assert.ok(!/NaN|undefined|null|Infinity/.test(s), `bad value in: ${s}`)
    const low = s.toLowerCase()
    for (const b of BANNED) assert.ok(!low.includes(b), `"${b}" in: ${s}`)
    for (const part of sentences(s)) {
      assert.ok(words(part) <= 14, `${words(part)} words: ${part}`)
      assert.match(part, /^[A-Z].*[.?!]$/, part)
    }
    // The unit word matches its number.
    assert.ok(!/\b1 (steps|hops|seconds)\b/.test(s), s)
    assert.ok(!/\b(?!1 )\d+ (step|hop|second)\b/.test(s), s)
  }
  assert.equal(BANNED.length, 14)
  for (const b of BANNED) assert.equal(b, b.toLowerCase())
})

test('the first line never gives a reason; only the confirm line does', () => {
  for (const [name, make] of Object.entries(LINES) as [string, (...n: number[]) => string][]) {
    const s = make(3, 5, 4)
    if (/Yes(Tree|Rock)?$/.test(name)) {
      assert.match(s, /^Yes\. /, name)
      continue
    }
    assert.ok(!/\b(so|because|since|why|wind|warm|sun|block|deeper|quicker|carr)/i.test(s), `${name}: ${s}`)
  }
})

test('explains: shape, valid right index, and the right answer is rarely the longest', () => {
  assert.deepEqual(Object.keys(EXPLAINS), [...SHOW_IDS])
  let rightIsLongest = 0
  const seen = new Set<string>()
  for (const id of SHOW_IDS) {
    const e = EXPLAINS[id]
    assert.equal(e.id, id)
    assert.match(e.ask, /^Why .*\?$/)
    assert.equal(e.choices.length, 3)
    assert.ok([0, 1, 2].includes(e.right))
    assert.equal(new Set(e.choices).size, 3)
    for (const c of e.choices) {
      assert.ok(!seen.has(c))
      seen.add(c)
      assert.match(c, /\.$/)
    }
    const longest = Math.max(...e.choices.map((c) => c.length))
    if (e.choices[e.right].length === longest) rightIsLongest++
  }
  assert.ok(rightIsLongest <= 1, `the right answer is the longest in ${rightIsLongest} of 4`)
  // Two shows ask for a body prediction first.
  assert.equal(EXPLAINS['show-downwind'].predict, 'Where will the next ones land? Stand there.')
  assert.equal(EXPLAINS['show-outside'].predict, 'Which leaf will win? Stand by it.')
  assert.equal(EXPLAINS['show-lee'].predict, undefined)
  assert.equal(EXPLAINS['show-rise'].predict, undefined)
  // The choices are the spec's sentences, word for word.
  assert.equal(
    EXPLAINS['show-downwind'].choices[EXPLAINS['show-downwind'].right],
    'The wind carried them that way.',
  )
  assert.equal(
    EXPLAINS['show-lee'].choices[EXPLAINS['show-lee'].right],
    'The tree is in the way of the wind.',
  )
  assert.equal(
    EXPLAINS['show-rise'].choices[EXPLAINS['show-rise'].right],
    'The sun warms the rock, and warm air goes up.',
  )
  assert.equal(
    EXPLAINS['show-outside'].choices[EXPLAINS['show-outside'].right],
    'The water runs quicker round the outside of the bend.',
  )
})

// ---------------------------------------------------------------------------------------------------------
// The whole loop on paper: plan, facts with the plan's own tags, line, confirm
// ---------------------------------------------------------------------------------------------------------

test('the tags a plan writes are the tags the lines read', () => {
  // Facts are built with the tags taken from the plan itself, so a renamed tag on either side fails here.
  const c = ctx()
  const dropsOf = (id: ShowId) => drops(planShow(id, c)!)

  const shake = planShow('show-downwind', c)!.find((s) => s.do === 'shake') as Extract<
    ShowStep,
    { do: 'shake' }
  >
  const down = [1, 2, 3].map((i) => show('landed', shake.tag, { far: 36 * i, aloft: 4 }))
  assert.equal(lineFor('show-downwind', down), 'They came down 2 steps that way.')
  assert.equal(
    confirmFor('show-downwind', down),
    'Yes. The wind blew that way and they rode it for 4 seconds.',
  )

  const [open, lee] = dropsOf('show-lee')
  const leeFacts = [show('landed', open.tag, { far: 36 * 6 }), show('landed', lee.tag, { far: 36 })]
  assert.equal(lineFor('show-lee', leeFacts), 'Out there my seed flew 18 hops. Back here it flew 3.')
  assert.ok(confirmFor('show-lee', leeFacts))

  const [rock, grass] = dropsOf('show-rise')
  const riseFacts = [show('rose', rock.tag), show('landed', grass.tag, { aloft: 3.4, ground: 'grass' })]
  assert.equal(
    lineFor('show-rise', riseFacts),
    'Over the rock my seed went up. Over the grass it fell in 3 seconds.',
  )
  assert.ok(confirmFor('show-rise', riseFacts))

  // The outer leaf is dropped first. When it wins, the reason is given back, from either bank and either bend.
  for (const heroX of [0, 600])
    for (const k of [1, -1] as const) {
      const cc = ctx({ hero: { x: heroX, y: 200 }, near: { bends: [reach(200, k)] } })
      const [outer, inner] = drops(planShow('show-outside', cc)!)
      assert.equal(Math.sign(outer.at.x - 300), -k, 'the outer lane is west when the channel curls east')
      const win = [show('floated', outer.tag, { aloft: 5 }), show('floated', inner.tag, { aloft: 10 })]
      const lose = [show('floated', outer.tag, { aloft: 10 }), show('floated', inner.tag, { aloft: 5 })]
      assert.ok(lineFor('show-outside', win))
      assert.ok(confirmFor('show-outside', win), `outer win, hero ${heroX}, k ${k}`)
      assert.ok(lineFor('show-outside', lose))
      assert.equal(confirmFor('show-outside', lose), null, `inner win, hero ${heroX}, k ${k}`)
      // "Mine" is the leaf on the kin's own side of the river.
      const mineWon = /^My leaf won/.test(lineFor('show-outside', win)!)
      assert.equal(mineWon, Math.sign(outer.at.x - 300) === Math.sign(heroX - 300))
    }
})

test('the lee seed is let go inside the wake of the obstacle, the open seed outside it', () => {
  // The wake of the air model: straight downwind of the obstacle, `r` wide at its centre and widening.
  for (const ang of [0, 0.7, 2, 3.5, 5.1])
    for (const r of [0, 8, 14, 30, 60]) {
      const down = { x: Math.cos(ang), y: Math.sin(ang) }
      const ob = { x: 40, y: -20, r, h: 16, porosity: 0.35 }
      const [open, lee] = drops(planShow('show-lee', ctx({ down, near: { obstacle: ob } }))!)
      const along = (p: { x: number; y: number }) => (p.x - ob.x) * down.x + (p.y - ob.y) * down.y
      const off = (p: { x: number; y: number }) => Math.abs(-(p.x - ob.x) * down.y + (p.y - ob.y) * down.x)
      assert.ok(Math.abs(along(open.at)) < 1e-6 && off(open.at) > r + 24.999, 'open spot is beside it')
      assert.ok(Math.abs(along(lee.at) - (r + 6)) < 1e-6, 'just behind the edge')
      assert.ok(shelterFactor(open.at.x, open.at.y, down, ob) > 0.99)
      if (r) assert.ok(shelterFactor(lee.at.x, lee.at.y, down, ob) < 0.7, `shelter behind r ${r}`)
      assert.ok(off(lee.at) < 1e-9, 'on the wind axis')
    }
  // The wind direction need not be handed over as a unit vector.
  const a = drops(planShow('show-lee', ctx({ down: { x: 3, y: 0 } }))!)
  const b = drops(planShow('show-lee', ctx({ down: { x: 1, y: 0 } }))!)
  assert.deepEqual(a, b)
})

test('plans and lines are pure: same input, same output, and the input is left alone', () => {
  const c = ctx()
  const frozen = JSON.stringify(c)
  for (const id of SHOW_IDS) {
    assert.deepEqual(planShow(id, c), planShow(id, c))
    for (const n of [0, 1, 2, 3, -1]) assert.deepEqual(wrongPlan(id, n, c), wrongPlan(id, n, c))
    for (const step of planShow(id, c)!)
      for (const v of Object.values(step))
        if (typeof v === 'number') assert.ok(Number.isFinite(v))
        else if (v && typeof v === 'object') assert.ok(Number.isFinite(v.x) && Number.isFinite(v.y))
  }
  assert.equal(JSON.stringify(c), frozen)
  const log = Object.values(EARN).flat()
  const before = JSON.stringify(log)
  assert.equal(due(log, [], c), due(log, [], c))
  assert.equal(JSON.stringify(log), before)
})

test('dueShow edges: exact gaps, a left seed is not a landing, a lee reading needs both winds', () => {
  const log = EARN['show-downwind']
  assert.equal(due(log, [], ctx({ t: 200, joinedAt: 140, lastShowAt: 110 })), 'show-downwind')
  assert.equal(due(log, [], ctx({ t: 199.99, joinedAt: 140, lastShowAt: 0 })), null)
  assert.equal(due(log, [], ctx({ t: 199.99, joinedAt: 0, lastShowAt: 110 })), null)
  assert.equal(due(log, [], ctx({ lastShowAt: -Infinity })), 'show-downwind')
  // Seeds that left the meadow never count as landings, and a landed leaf is not a seed.
  assert.equal(due([fact('left', 'hero'), fact('left', 'hero')], [], ctx()), null)
  assert.equal(
    due([fact('landed', 'hero', { what: 'leaf' }), fact('landed', 'hero', { what: 'leaf' })], [], ctx()),
    null,
  )
  // Shelter: strictly less than 0.6 of the open wind, and both readings present.
  assert.equal(due([fact('released', 'hero', { ...LEE, wind: 1.8, open: 3 })], [], ctx()), null)
  assert.equal(due([fact('released', 'hero', { ...LEE, wind: 1.79, open: 3 })], [], ctx()), 'show-lee')
  assert.equal(due([fact('released', 'hero', { ...LEE, wind: 1 })], [], ctx()), null)
  assert.equal(due([fact('released', 'hero', { ...LEE, wind: 0, open: 0 })], [], ctx()), null)
  // A show already explained is skipped, and the next earned one is offered.
  const all = Object.values(EARN).flat()
  assert.equal(due(all, SHOW_IDS, ctx()), null)
  assert.equal(due(all, ['show-downwind', 'show-lee', 'show-rise'], ctx()), 'show-outside')
})

test('lines hold up against broken readings', () => {
  for (const bad of [NaN, Infinity, -Infinity]) {
    assert.equal(lineFor('show-downwind', [show('landed', 'show-downwind', { far: bad, aloft: 3 })]), null)
    const lee = [show('landed', 'show-lee:open', { far: bad }), show('landed', 'show-lee:lee', { far: 10 })]
    assert.equal(lineFor('show-lee', lee), null)
    // What was seen is still told. The broken time is not.
    const rise = [show('rose', 'show-rise:rock'), show('landed', 'show-rise:grass', { aloft: bad })]
    assert.equal(lineFor('show-rise', rise), 'Over the rock my seed went up.')
    assert.equal(confirmFor('show-rise', rise), null)
    const out = [
      show('floated', 'show-outside:far:out', { aloft: bad }),
      show('floated', 'show-outside:near:in', { aloft: 4 }),
    ]
    assert.equal(lineFor('show-outside', out), null)
  }
  // Tiny and zero readings still give whole numbers of at least 1.
  assert.equal(
    lineFor('show-downwind', [show('landed', 'show-downwind', { far: 0, aloft: 0 })]),
    'It came straight down.',
  )
  assert.equal(
    confirmFor('show-downwind', [show('landed', 'show-downwind', { far: 20, aloft: 0 })]),
    'Yes. The wind blew that way and it rode it for 1 second.',
  )
  // Facts of another run of the hero, with no tag, are never read.
  assert.equal(lineFor('show-downwind', [fact('landed', 'hero', { far: 400, aloft: 9 })]), null)
  // A tag that only starts with the same letters is another show.
  assert.equal(
    lineFor('show-lee', [
      show('landed', 'show-lee2:open', { far: 300 }),
      show('landed', 'show-lee:lee', { far: 3 }),
    ]),
    null,
  )
})

// ---------------------------------------------------------------------------------------------------------
// What the child's play earns
// ---------------------------------------------------------------------------------------------------------

test('what was earned outlasts the event log', () => {
  // The log keeps the newest facts only. On a windy day the wind lets seeds go all the time, and pushed the
  // child's own landings out of it before the kin was free to answer them.
  const e = nothingEarned()
  const log = earningLog(eventLog(), e)
  for (const f of ALL_EARNED) log.push(f)
  for (let i = 0; i < 5000; i++) log.push(fact('landed', 'wind', { far: 50 }))
  assert.equal(log.all().filter((f) => f.by === 'hero').length, 0)
  assert.equal(dueShow(e, [], ctx())?.id, 'show-downwind')
  // It is plain data, so it can go into a save.
  assert.deepEqual(JSON.parse(JSON.stringify(e)), e)
  // And it stays small.
  for (let i = 0; i < 500; i++) log.push(fact('released', 'hero', { ...LEE, wind: 1, open: 5 }))
  assert.ok(JSON.stringify(e).length < 400)
})

test('a lull in the open meadow does not earn the shelter show', () => {
  const lull = earnedBy([fact('released', 'hero', { x: 400, y: 300, wind: 0.5, open: 4 })])
  const list = [ctx().near.obstacle!]
  assert.equal(sheltering(lull, list, { x: 1, y: 0 }), undefined)
  assert.equal(dueShow(lull, [], ctx()), null)
  // The same slow air behind the tree does, and names the tree. With the wind from the other side it does not.
  const behind = earnedBy([fact('released', 'hero', { ...LEE, wind: 0.5, open: 4 })])
  assert.equal(sheltering(behind, list, { x: 1, y: 0 }), list[0])
  assert.equal(sheltering(behind, list, { x: -1, y: 0 }), undefined)
  assert.equal(sheltering(behind, [], { x: 1, y: 0 }), undefined)
})

test('a show that would show nothing is not offered', () => {
  const c = ctx()
  const flat: [ShowId, ShowCtx['ahead']][] = [
    // No wind to carry the seeds; a tree that breaks no wind; a rock in the shade; a river as quick on both sides.
    ['show-downwind', small(c, { wind: 0.05 })],
    ['show-lee', small({ ...c, near: { ...c.near, obstacle: undefined } })],
    ['show-rise', small(c, { rise: 0 })],
    ['show-outside', small({ ...c, near: { ...c.near, bends: [{ ...BENDS[0], half: 1e9 }] } })],
  ]
  for (const [id, ahead] of flat) {
    assert.ok(planShow(id, { ...c, ahead }), `${id} has its place`)
    assert.equal(due(EARN[id], [], { ...c, ahead }), null, id)
    assert.equal(due(EARN[id], [], c), id)
  }
  // Shut heads in the rain leave the leaf race and nothing else.
  assert.equal(due(ALL_EARNED, [], ctx({ dry: false })), 'show-outside')
})

test('the scout tries one rehearsal at a look, and offers what dueShow does', () => {
  const e = earnedBy(ALL_EARNED)
  const c = ctx()
  let reads = 0
  const counted: ShowCtx = { ...c, ahead: (sim) => (reads++, c.ahead(sim)) }
  const scout = showScout()
  let looks = 0
  for (;;) {
    reads = 0
    const got = scout.look(e, ['show-downwind'], counted)
    looks++
    // A plan looks at the ground once, and a rehearsal at the world once.
    assert.ok(reads <= 3, `${reads} at one look`)
    if (got === 'trying') continue
    assert.deepEqual(got, dueShow(e, ['show-downwind'], c))
    assert.equal(got?.id, 'show-lee')
    break
  }
  assert.ok(looks > 3 && looks < 10, `${looks} looks`)
  // The kin became busy, or the clock was blown away, in the middle of thinking: nothing stale is offered.
  const s = showScout()
  assert.equal(s.look(e, [], c), 'trying')
  assert.equal(s.look(e, [], { ...c, busy: true }), null)
  for (let i = 0; i < 4; i++) assert.equal(s.look(e, [], c), 'trying')
  const gone = { ...c, near: { ...c.near, clock: undefined } }
  assert.equal(s.look(e, [], gone), 'trying')
  assert.notEqual(s.look(e, [], gone), null)
})

// ---------------------------------------------------------------------------------------------------------
// On the real valley map, in the almanac's own weather
// ---------------------------------------------------------------------------------------------------------

/** Plays a plan the way the game will: at 60 steps a second, everything at once, waiting for what falls. */
function perform(plan: readonly ShowStep[], v: Valley, hero: Vec, t0: number, pace: number): Fact[] {
  let t = t0
  const f = v.at(() => t)
  const log = eventLog()
  let light: ReturnType<typeof bodiesOf>['light'] = []
  const leaves: ReturnType<typeof bodiesOf>['leaves'] = []
  const at = { ...hero }
  let i = 0
  let held = 0
  for (let n = 0; n < 90 / H; n++) {
    t += H
    light = light.filter((b) => flyLight(b, H, f, log) === 'air')
    for (const b of leaves) stepLeaf(b, H, f, log)
    const s = plan[i]
    if (!s || s.do === 'say') break
    held += H
    if (s.do === 'go') {
      const d = Math.hypot(s.to.x - at.x, s.to.y - at.y)
      const step = Math.min(d, pace * H)
      if (d > 0) {
        at.x += ((s.to.x - at.x) / d) * step
        at.y += ((s.to.y - at.y) / d) * step
      }
      if (d > pace * H) continue
    } else if (s.do === 'ears' && held < 0.7) continue
    else if (s.do === 'wait' && held < s.s) continue
    else if (s.do === 'until' && !settled(s, log.all()) && held < s.timeout) continue
    const b = bodiesOf(s, 1 + light.length + leaves.length + 100 * i)
    light.push(...b.light)
    leaves.push(...b.leaves)
    i++
    held = 0
  }
  return [...log.all()]
}

/** Dry days, the same ones each time. */
const DAYS = (() => {
  const r = mulberry32(11)
  const out: Valley[] = []
  while (out.length < 26) {
    const v = valley(Math.floor(r() * 1e6), Math.floor(100 + r() * 180) * 1440 + 700 + Math.floor(r() * 240))
    if (!v.sky.weather.rain && !v.sky.weather.fog) out.push(v)
  }
  return out
})()

test('real map: a show that is offered shows what it is meant to, nearly every time', () => {
  const r = mulberry32(5)
  const stand = (): Vec => {
    for (;;) {
      const p = { x: (r() - 0.5) * 2200, y: (r() - 0.5) * 1700 }
      if (walkable(p.x, p.y)) return p
    }
  }
  const score = Object.fromEntries(SHOW_IDS.map((id) => [id, { offered: 0, shown: 0 }]))
  for (const v of DAYS)
    for (const id of SHOW_IDS)
      for (let k = 0; k < (id === 'show-downwind' || id === 'show-outside' ? 1 : 4); k++) {
        const t = 100 + r() * 2000
        let hero = stand()
        const near: ShowCtx['near'] = {}
        const e = nothingEarned()
        if (id === 'show-downwind') {
          near.clock = hero
          e.landed = 2
        } else if (id === 'show-lee') {
          // Behind a tree or a rock, where the child let a seed go.
          const o = v.obstacles[Math.floor(r() * v.obstacles.length)]
          hero = { x: o.x + v.down.x * (o.r + 8), y: o.y + v.down.y * (o.r + 8) }
          if (!walkable(hero.x, hero.y)) continue
          e.lee.push(hero)
          near.obstacle = sheltering(
            e,
            v.obstacles.filter((s) => Math.hypot(s.x - hero.x, s.y - hero.y) < 200),
            v.down,
          )
        } else if (id === 'show-rise') {
          near.rock = ROCKS[Math.floor(r() * ROCKS.length)]
          hero = { x: near.rock.x, y: near.rock.y + near.rock.r + 4 }
          e.rose = true
        } else {
          const y = -650 + r() * 1450
          hero = { x: RIVER.centre(y) + (r() < 0.5 ? -1 : 1) * (RIVER.half(y) + 14), y }
          near.bends = bendsNear(RIVER, y)
          e.splashed = true
        }
        const c = {
          t,
          joinedAt: 0,
          lastShowAt: -1e9,
          busy: false,
          dry: true,
          hero,
          near,
          down: v.down,
          ahead: v.at,
        }
        const got = dueShow(e, [], c)
        if (!got) continue
        assert.equal(got.id, id)
        score[id].offered++
        // Off at once or some seconds later, quick or slow.
        const facts = perform(got.plan, v, hero, t + r() * 6, 85 + r() * 70)
        assert.ok(lineFor(id, facts), `${id} left the kin with nothing to say`)
        if (confirmFor(id, facts)) score[id].shown++
      }
  const told = JSON.stringify(score)
  const all = Object.values(score).reduce((a, b) => ({
    offered: a.offered + b.offered,
    shown: a.shown + b.shown,
  }))
  assert.ok(score['show-downwind'].offered >= 18 && score['show-outside'].offered >= 13, told)
  assert.ok(score['show-lee'].offered >= 8 && score['show-rise'].offered >= 8, told)
  assert.ok(all.shown >= 0.9 * all.offered, told)
  for (const s of Object.values(score)) assert.ok(s.shown >= 0.8 * s.offered, told)
})

test('bendsNear: every bend it gives is one full bend, with the race inside it', () => {
  const all = bendsNear(RIVER, 60, 900)
  assert.ok(all.length >= 18)
  for (const b of all) {
    for (let y = b.y; y <= b.end.y; y += 2) assert.equal(Math.sign(RIVER.curvature(y)), b.k, `y ${y}`)
    assert.equal(b.end.y - b.y, RACE)
    assert.equal(b.x, RIVER.centre(b.y))
  }
  const near = bendsNear(RIVER, 60)
  for (let i = 1; i < near.length; i++) assert.ok(Math.abs(near[i].y - 60) >= Math.abs(near[i - 1].y - 60))
  // Both kinds in reach, so the wrong idea about the near bank can be tested from either side.
  assert.equal(new Set(near.map((b) => b.k)).size, 2)
  assert.ok(near.every((b) => Math.abs(b.y - 60) <= 240))
})
