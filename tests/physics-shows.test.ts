import assert from 'node:assert/strict'
import { test } from 'node:test'
import { shelterFactor } from '../src/physics/air'
import type { Fact, FactBy, FactKind } from '../src/physics/log'
import { BANNED, confirmFor, EXPLAINS, lineFor, LINES, SHOW_WORDS, steps } from '../src/physics/say'
import {
  dueShow,
  isShowId,
  planShow,
  RACE,
  settles,
  SHOW_FIRST_AFTER,
  SHOW_FORGET,
  SHOW_GAP,
  SHOW_IDS,
  SHOW_WAIT,
  tagged,
  TESTABLE,
  wrongPlan,
  type ShowCtx,
  type ShowId,
  type ShowStep,
} from '../src/physics/shows'
import { STEP_UNITS } from '../src/physics/units'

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

/** A context where every place is in reach and every pacing gap has passed. */
const ctx = (more: Partial<ShowCtx> = {}): ShowCtx => ({
  t: 1000,
  joinedAt: 0,
  lastShowAt: 0,
  busy: false,
  hero: { x: 0, y: 0 },
  near: {
    clock: { x: 10, y: 10 },
    obstacle: { x: 100, y: 0, r: 14 },
    rock: { x: -80, y: 40 },
    bend: { x: 300, y: 200, half: 30, k: 1 },
  },
  down: { x: 1, y: 0 },
  guess: { x: 90, y: 10 },
  ...more,
})

/** Hero facts that earn each show. */
const EARN: Record<ShowId, Fact[]> = {
  'show-downwind': [fact('landed', 'hero', { far: 80 }), fact('landed', 'hero', { far: 90 })],
  'show-lee': [fact('released', 'hero', { wind: 1, open: 3 })],
  'show-rise': [fact('rose', 'hero', { up: 6 })],
  'show-outside': [fact('floated', 'hero', { what: 'leaf' }), fact('floated', 'hero', { what: 'leaf' })],
}
const ALL_EARNED = SHOW_IDS.flatMap((id) => EARN[id])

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
    assert.equal(dueShow(EARN[id], [], ctx()), id, id)
    assert.equal(dueShow([], [], ctx()), null)
  }
  // One landing is not two. One floating leaf is not two, but one splash is enough.
  assert.equal(dueShow([EARN['show-downwind'][0]], [], ctx()), null)
  assert.equal(dueShow([EARN['show-outside'][0]], [], ctx()), null)
  assert.equal(dueShow([fact('splashed', 'hero', { what: 'pebble' })], [], ctx()), 'show-outside')
  // A release in wind that is not sheltered enough does not earn the lee show.
  assert.equal(dueShow([fact('released', 'hero', { wind: 2, open: 3 })], [], ctx()), null)
  assert.equal(dueShow([fact('released', 'hero', { wind: 1.7, open: 3 })], [], ctx()), 'show-lee')
  assert.equal(dueShow([fact('released', 'hero', {})], [], ctx()), null)
})

test('dueShow: facts made by the kin, the wind or a show do not count', () => {
  for (const by of ['kin', 'wind', 'show'] as const) {
    const others: Fact[] = ALL_EARNED.map((f) => ({ ...f, by }))
    others.push(fact('splashed', by, { what: 'pebble' }))
    assert.equal(dueShow(others, [], ctx()), null, by)
  }
})

test('dueShow: needs the place of the show', () => {
  const place: Record<ShowId, keyof ShowCtx['near']> = {
    'show-downwind': 'clock',
    'show-lee': 'obstacle',
    'show-rise': 'rock',
    'show-outside': 'bend',
  }
  for (const id of SHOW_IDS) {
    const near = { ...ctx().near }
    delete near[place[id]]
    assert.equal(dueShow(EARN[id], [], ctx({ near })), null, id)
    // With everything earned, a missing place passes the turn to the next show in order.
    const next = dueShow(ALL_EARNED, [], ctx({ near }))
    assert.notEqual(next, id)
    assert.ok(next !== null)
  }
  assert.equal(dueShow(ALL_EARNED, [], ctx({ near: {} })), null)
})

test('dueShow: needs the companion, the join delay, the gap, and a free kin', () => {
  const log = ALL_EARNED
  assert.equal(dueShow(log, [], ctx({ joinedAt: null })), null)
  assert.equal(
    dueShow(log, [], ctx({ t: 500, joinedAt: 500 - SHOW_FIRST_AFTER + 1, lastShowAt: -1000 })),
    null,
  )
  assert.equal(
    dueShow(log, [], ctx({ t: 500, joinedAt: 500 - SHOW_FIRST_AFTER, lastShowAt: -1000 })),
    'show-downwind',
  )
  assert.equal(dueShow(log, [], ctx({ t: 500, lastShowAt: 500 - SHOW_GAP + 1 })), null)
  assert.equal(dueShow(log, [], ctx({ t: 500, lastShowAt: 500 - SHOW_GAP })), 'show-downwind')
  assert.equal(dueShow(log, [], ctx({ busy: true })), null)
  assert.equal(dueShow(log, [], ctx({ t: NaN })), null)
})

test('dueShow: offers in SHOW_IDS order and never returns a done show', () => {
  const done: ShowId[] = []
  for (const id of SHOW_IDS) {
    assert.equal(dueShow(ALL_EARNED, done, ctx()), id)
    done.push(id)
    assert.ok(!done.includes(dueShow(ALL_EARNED, done, ctx()) as ShowId))
  }
  assert.equal(dueShow(ALL_EARNED, done, ctx()), null)
  // Order of the log does not change the order of the shows.
  assert.equal(dueShow([...ALL_EARNED].reverse(), [], ctx()), 'show-downwind')
  for (const id of SHOW_IDS) assert.equal(dueShow(EARN[id], [id], ctx()), null)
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
    { do: 'shake', at: { x: 10, y: 10 }, tag: 'show-downwind' },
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

// The open seed used to be let go straight upwind of the obstacle. The wind then blew it into the wake too, and in the
// valley the two seeds came down about as far off. It is let go to one side now, where the wind passes untouched.
test('planShow lee: one seed in the open to one side, one in the lee downwind', () => {
  const plan = planShow('show-lee', ctx())!
  const [open, lee] = drops(plan)
  assert.deepEqual(open, {
    do: 'drop',
    what: 'seed',
    at: { x: 100 - 10, y: 14 + 40 },
    h: 16,
    tag: 'show-lee:open',
  })
  assert.deepEqual(lee, { do: 'drop', what: 'seed', at: { x: 100 + 20, y: 0 }, h: 16, tag: 'show-lee:lee' })
  // A wide obstacle: the kin stands just behind its edge, where the shelter is deepest.
  const wide = drops(planShow('show-lee', ctx({ near: { obstacle: { x: 100, y: 0, r: 30 } } }))!)
  assert.deepEqual(wide[1].at, { x: 100 + 30 + 6, y: 0 })
  assert.deepEqual(wide[0].at, { x: 100 - 10, y: 30 + 40 })
  // On the hero's side, unless a better side was picked with the tree.
  assert.equal(drops(planShow('show-lee', ctx({ hero: { x: 0, y: -50 } }))!)[0].at.y, -(14 + 40))
  const picked = ctx({ hero: { x: 0, y: -50 }, near: { obstacle: { x: 100, y: 0, r: 14, side: 1 } } })
  assert.equal(drops(planShow('show-lee', picked)!)[0].at.y, 14 + 40)
  assert.equal(plan.filter((s) => s.do === 'ears').length, 2)
  assert.deepEqual(until(plan), { do: 'until', fact: 'landed', tag: 'show-lee', count: 2, timeout: 25 })
  assert.equal(planShow('show-lee', ctx({ down: { x: 0, y: 0 } })), null)
})

test('planShow rise: one seed over the rock, one 60 units across the wind', () => {
  const c = ctx()
  const plan = planShow('show-rise', c)!
  const [rock, grass] = drops(plan)
  assert.equal(rock.tag, 'show-rise:rock')
  assert.deepEqual(rock.at, c.near.rock)
  assert.equal(grass.tag, 'show-rise:grass')
  const dx = grass.at.x - rock.at.x
  const dy = grass.at.y - rock.at.y
  assert.ok(Math.abs(Math.hypot(dx, dy) - 60) < 1e-9)
  assert.ok(Math.abs(dx * c.down.x + dy * c.down.y) < 1e-9, 'across the wind')
  assert.deepEqual(until(plan), { do: 'until', fact: 'landed', tag: 'show-rise', count: 2, timeout: 30 })
})

test('planShow outside: a leaf in each side lane, tagged by the bank the kin stands on', () => {
  // k = +1 curls east, so the west lane is the outside. The hero is west of the river: the outer leaf is "mine".
  const west = planShow('show-outside', ctx())!
  assert.deepEqual(gos(west)[0].to, { x: 300 - 30 - 12, y: 200 })
  // The river winds. A child far upstream can be east of the bend and still on its west bank: the kin goes there too.
  const winding = planShow('show-outside', ctx({ hero: { x: 340, y: -20 }, near: { bend: { x: 300, y: 200, half: 30, k: 1, side: -1 } } }))!
  assert.deepEqual(winding, west)
  // 40 units down the river, not the 80 of the first plan: the river's bends are about 50 units long, and a race that
  // runs on into the next bend is won by the outside leaf only one time in five.
  assert.equal(RACE, 40)
  assert.deepEqual(gos(west)[1].to, { x: 300 - 30 - 12, y: 240 })
  assert.deepEqual(
    drops(west).map((d) => [d.what, d.at.x, d.tag]),
    [
      ['leaf', 300 - 18, 'show-outside:near:out'],
      ['leaf', 300 + 18, 'show-outside:far:in'],
    ],
  )
  // From the east bank the same outer leaf is the far one.
  const east = planShow('show-outside', ctx({ hero: { x: 400, y: 200 } }))!
  assert.deepEqual(
    drops(east).map((d) => [d.at.x, d.tag]),
    [
      [300 - 18, 'show-outside:far:out'],
      [300 + 18, 'show-outside:near:in'],
    ],
  )
  // A bend the other way puts the outer lane on the east side, and it is still dropped first.
  const other = planShow('show-outside', ctx({ near: { bend: { x: 300, y: 200, half: 30, k: -1 } } }))!
  assert.deepEqual(
    drops(other).map((d) => [d.at.x, d.tag]),
    [
      [300 + 18, 'show-outside:far:out'],
      [300 - 18, 'show-outside:near:in'],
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
})

test('wrongPlan: only the three testable wrong ideas are acted out', () => {
  // The indexes point at the sentences the tests were written for.
  assert.match(EXPLAINS['show-downwind'].choices[TESTABLE['show-downwind']!], /river/)
  assert.match(EXPLAINS['show-lee'].choices[TESTABLE['show-lee']!], /stopped everywhere/)
  assert.match(EXPLAINS['show-outside'].choices[TESTABLE['show-outside']!], /near bank/)
  assert.equal(TESTABLE['show-rise'], null)
  const c = ctx({ near: { ...ctx().near, straight: { x: 320, y: 500, half: 28 } } })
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

test('wrongPlan downwind: a seed dropped with the river straight upwind', () => {
  const plan = wrongPlan('show-downwind', 1, ctx())!
  const [seed] = drops(plan)
  // Wind blows toward +x, so the kin stands east of the river: the river is upwind.
  assert.deepEqual(seed, {
    do: 'drop',
    what: 'seed',
    at: { x: 300 + 30 + 30, y: 200 },
    h: 16,
    tag: 'show-downwind',
  })
  assert.deepEqual(plan.at(-1), { do: 'say' })
  assert.equal(drops(wrongPlan('show-downwind', 1, ctx({ down: { x: -1, y: 0 } }))!)[0].at.x, 300 - 60)
  // Wind along the river, or no river in reach: no honest test.
  assert.equal(wrongPlan('show-downwind', 1, ctx({ down: { x: 0.1, y: 0.995 } })), null)
  assert.equal(wrongPlan('show-downwind', 1, ctx({ near: { clock: { x: 0, y: 0 } } })), null)
  // The downwind bank has to be the one the child is on: the kin does not go over the river for this.
  const bend = ctx().near.bend!
  assert.equal(wrongPlan('show-downwind', 1, ctx({ near: { bend: { ...bend, side: -1 } } })), null)
  assert.ok(wrongPlan('show-downwind', 1, ctx({ near: { bend: { ...bend, side: 1 } } })))
})

test('wrongPlan lee and outside', () => {
  const lee = wrongPlan('show-lee', 2, ctx())!
  assert.deepEqual(lee[0], { do: 'go', to: { x: 100 - 10, y: 14 + 40 } })
  assert.ok(lee.some((s) => s.do === 'ears'))
  assert.ok(!lee.some((s) => s.do === 'say' || s.do === 'drop'), 'the ears are the answer')
  // The leaf test needs a straight reach.
  assert.equal(wrongPlan('show-outside', 2, ctx()), null)
  const c = ctx({ near: { ...ctx().near, straight: { x: 320, y: 500, half: 30 } } })
  const leaves = wrongPlan('show-outside', 2, c)!
  assert.deepEqual(
    drops(leaves)
      .map((d) => [d.at.x, d.at.y])
      .sort(),
    [
      [302, 500],
      [338, 500],
    ],
  )
  assert.deepEqual(
    drops(leaves)
      .map((d) => d.tag)
      .sort(),
    ['show-outside:far', 'show-outside:near'],
  )
  assert.deepEqual(leaves.at(-1), { do: 'say' })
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
  // Singular.
  const one = [show('landed', 'show-downwind', { far: 30, aloft: 0.8 })]
  // One seed on its own (a wrong idea tried out) is "my seed": "they" would be one too many.
  assert.equal(lineFor('show-downwind', one), 'My seed came down 1 step that way.')
  const near = [...one, show('landed', 'show-downwind', { far: 34, aloft: 0.8 })]
  assert.equal(lineFor('show-downwind', near), 'They came down 1 step that way.')
  assert.equal(lineFor('show-downwind', [...one, show('left', 'show-downwind')]), 'They came down 1 step that way.')
  assert.equal(confirmFor('show-downwind', one), 'Yes. The wind blew that way and they rode it for 1 second.')
  // Landed facts win over left facts. Left facts alone get the honest line and no confirm.
  const lost = [show('left', 'show-downwind'), show('left', 'show-downwind')]
  assert.equal(lineFor('show-downwind', [...lost, ...facts]), 'They came down 6 steps that way.')
  assert.equal(lineFor('show-downwind', lost), 'They went up and I lost them.')
  assert.equal(confirmFor('show-downwind', lost), null)
  // A release alone is not an outcome.
  assert.equal(lineFor('show-downwind', [show('released', 'show-downwind')]), null)
  assert.equal(lineFor('show-downwind', [show('landed', 'show-downwind')]), null)
})

test('lineFor lee: two distances, or the honest fallback', () => {
  const open = show('landed', 'show-lee:open', { far: 36 * 6 })
  const lee = show('landed', 'show-lee:lee', { far: 36 })
  assert.equal(lineFor('show-lee', [open, lee]), 'Out there my seed flew 6 steps. Back here it flew 1.')
  assert.equal(
    confirmFor('show-lee', [open, lee]),
    'Yes. The tree blocks the wind, and still air cannot carry a seed far.',
  )
  // Less than two steps apart and both short: said plainly, with nothing to confirm.
  const close = [show('landed', 'show-lee:open', { far: 70 }), show('landed', 'show-lee:lee', { far: 40 })]
  assert.equal(lineFor('show-lee', close), 'Both fell close by.')
  assert.equal(confirmFor('show-lee', close), null)
  // Both far and about the same: "close by" would not be true. The two numbers are told, as they are, and there is
  // nothing to ask: this used to end with no word at all, after the child had come along to watch.
  const far = [show('landed', 'show-lee:open', { far: 400 }), show('landed', 'show-lee:lee', { far: 390 })]
  assert.equal(lineFor('show-lee', far), 'Out there my seed flew 11 steps. Back here it flew 11.')
  assert.equal(confirmFor('show-lee', far), null)
  // "Why did my seed fall so close back here?" is only asked when it did: 9 steps beside 11 is not close.
  const nearly = [show('landed', 'show-lee:open', { far: 36 * 11 }), show('landed', 'show-lee:lee', { far: 36 * 9 })]
  assert.equal(lineFor('show-lee', nearly), 'Out there my seed flew 11 steps. Back here it flew 9.')
  assert.equal(confirmFor('show-lee', nearly), null)
  // A missing seed, or one that left, says nothing.
  assert.equal(lineFor('show-lee', [open]), null)
  assert.equal(lineFor('show-lee', [lee]), null)
  assert.equal(lineFor('show-lee', [show('left', 'show-lee:open'), lee]), null)
  // The newest fact of a part is the one used.
  const again = show('landed', 'show-lee:open', { far: 36 * 9, t: 200 })
  assert.equal(
    lineFor('show-lee', [open, lee, again]),
    'Out there my seed flew 9 steps. Back here it flew 1.',
  )
})

test('lineFor rise: up over the rock, down over the grass', () => {
  const up = show('rose', 'show-rise:rock', { up: 8 })
  const grass = show('landed', 'show-rise:grass', { aloft: 4.6 })
  assert.equal(
    lineFor('show-rise', [up, grass]),
    'Over the rock my seed went up. Over the grass it fell in 5 seconds.',
  )
  assert.equal(
    confirmFor('show-rise', [up, grass]),
    'Yes. The sun warms the rock. The rock warms the air, and warm air climbs.',
  )
  const quick = show('landed', 'show-rise:grass', { aloft: 1.2 })
  assert.equal(
    lineFor('show-rise', [up, quick]),
    'Over the rock my seed went up. Over the grass it fell in 1 second.',
  )
  // A seed that rose and later landed still went up.
  assert.equal(
    lineFor('show-rise', [up, show('landed', 'show-rise:rock', { aloft: 20 }), grass]),
    'Over the rock my seed went up. Over the grass it fell in 5 seconds.',
  )
  const flat = [show('landed', 'show-rise:rock', { aloft: 5 }), grass]
  assert.equal(lineFor('show-rise', flat), 'Both came down. Nothing went up this time.')
  assert.equal(confirmFor('show-rise', flat), null)
  // The grass seed went up as well: it is told as it was, and there is nothing to ask. This used to end the show with
  // no word at all, after the child had come along to watch.
  const both = [up, show('rose', 'show-rise:grass'), grass]
  assert.equal(lineFor('show-rise', both), 'Both went up this time, over the rock and over the grass.')
  assert.equal(confirmFor('show-rise', both), null)
  const other = [show('landed', 'show-rise:rock', { aloft: 5 }), show('rose', 'show-rise:grass')]
  assert.equal(lineFor('show-rise', other), 'Over the grass my seed went up. Over the rock it came down.')
  assert.equal(confirmFor('show-rise', other), null)
  // Nothing to compare: a seed is missing.
  assert.equal(lineFor('show-rise', [up]), null)
  assert.equal(lineFor('show-rise', [grass]), null)
  assert.equal(lineFor('show-rise', [show('rose', 'show-rise:grass')]), null)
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
  // A straight reach (the acted-out wrong idea) has no outside: a line, never the reason.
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

/** Every string the kin or the choice row can ever show, with sample numbers through every template. */
function everyString(): string[] {
  const out: string[] = []
  const nums = [1, 2, 7, 14, 120]
  for (const make of Object.values(LINES) as ((...n: number[]) => string)[]) {
    if (make.length === 0) out.push(make())
    else if (make.length === 1) for (const a of nums) out.push(make(a))
    else for (const a of nums) for (const b of nums) out.push(make(a, b))
  }
  for (const id of SHOW_IDS) {
    const e = EXPLAINS[id]
    out.push(e.ask, ...e.choices)
    if (e.predict) out.push(e.predict)
    out.push(`${SHOW_WORDS[id].title}.`, SHOW_WORDS[id].saw)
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
  const cases: [ShowId, Fact[]][] = [
    ['show-downwind', [show('landed', 'show-downwind', { far: 36 * 7, aloft: 14 })]],
    ['show-downwind', [show('landed', 'show-downwind', { far: 36 * 7 }), show('landed', 'show-downwind', { far: 36 * 7 })]],
    ['show-downwind', [show('left', 'show-downwind')]],
    [
      'show-lee',
      [show('landed', 'show-lee:open', { far: 36 * 7 }), show('landed', 'show-lee:lee', { far: 36 * 2 })],
    ],
    ['show-lee', [show('landed', 'show-lee:open', { far: 36 }), show('landed', 'show-lee:lee', { far: 36 })]],
    ['show-rise', [show('rose', 'show-rise:rock'), show('landed', 'show-rise:grass', { aloft: 7 })]],
    ['show-rise', [show('landed', 'show-rise:rock'), show('landed', 'show-rise:grass', { aloft: 7 })]],
    ['show-rise', [show('rose', 'show-rise:rock'), show('rose', 'show-rise:grass')]],
    ['show-rise', [show('landed', 'show-rise:rock'), show('rose', 'show-rise:grass')]],
    ['show-outside', [far, mine]],
    [
      'show-outside',
      [
        show('floated', 'show-outside:far', { aloft: 14 }),
        show('floated', 'show-outside:near', { aloft: 2 }),
      ],
    ],
    ['show-outside', [far, show('floated', 'show-outside:near', { aloft: 2 })]],
    ['show-outside', [far, show('beached', 'show-outside:near')]],
    ['show-outside', [show('beached', 'show-outside:far'), mine]],
  ]
  const seen = new Set<string>()
  for (const [id, facts] of cases) {
    const line = lineFor(id, facts)
    assert.ok(line !== null && all.has(line), `${id}: ${line}`)
    seen.add(line)
    const yes = confirmFor(id, facts)
    if (yes !== null) {
      assert.ok(all.has(yes), yes)
      seen.add(yes)
    }
  }
  // Each template was reached through the public functions.
  assert.equal(seen.size, Object.keys(LINES).length)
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
    assert.ok(!/\b1 (steps|seconds)\b/.test(s), s)
    assert.ok(!/\b(?!1 )\d+ (step|second)\b/.test(s), s)
  }
  assert.equal(BANNED.length, 14)
  for (const b of BANNED) assert.equal(b, b.toLowerCase())
})

test('the first line never gives a reason; only the confirm line does', () => {
  for (const [name, make] of Object.entries(LINES) as [string, (...n: number[]) => string][]) {
    const s = make(3, 5)
    if (name.endsWith('Yes')) {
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
  assert.equal(lineFor('show-lee', leeFacts), 'Out there my seed flew 6 steps. Back here it flew 1.')
  assert.ok(confirmFor('show-lee', leeFacts))

  const [rock, grass] = dropsOf('show-rise')
  const riseFacts = [show('rose', rock.tag), show('landed', grass.tag, { aloft: 3.4 })]
  assert.equal(
    lineFor('show-rise', riseFacts),
    'Over the rock my seed went up. Over the grass it fell in 3 seconds.',
  )
  assert.ok(confirmFor('show-rise', riseFacts))

  // The outer leaf is dropped first. When it wins, the reason is given back, from either bank and either bend.
  for (const heroX of [0, 600])
    for (const k of [1, -1]) {
      const cc = ctx({ hero: { x: heroX, y: 200 }, near: { bend: { x: 300, y: 200, half: 30, k } } })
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
      const ob = { x: 40, y: -20, r }
      const [open, lee] = drops(planShow('show-lee', ctx({ down, near: { obstacle: ob } }))!)
      const along = (p: { x: number; y: number }) => (p.x - ob.x) * down.x + (p.y - ob.y) * down.y
      const off = (p: { x: number; y: number }) => Math.abs(-(p.x - ob.x) * down.y + (p.y - ob.y) * down.x)
      assert.ok(along(open.at) < 0, 'open spot is no farther down the wind than the obstacle')
      // A tree 12 m high has a wake of 192 units, which grows wider by 0.15 of the way it has come.
      const tree = { ...ob, h: 12, porosity: 0.35 }
      for (let fly = 0; fly <= 300; fly += 10)
        assert.equal(
          shelterFactor(open.at.x + down.x * fly, open.at.y + down.y * fly, down, tree),
          1,
          'the open seed never comes into the wake',
        )
      assert.ok(
        along(lee.at) >= 20 - 1e-9 && along(lee.at) >= r && along(lee.at) <= Math.max(20, r + 6) + 1e-9,
      )
      assert.ok(off(lee.at) < 1e-9, 'the lee seed is on the wind axis')
    }
  // The wind direction need not be handed over as a unit vector.
  const a = drops(planShow('show-lee', ctx({ down: { x: 3, y: 0 } }))!)
  const b = drops(planShow('show-lee', ctx({ down: { x: 1, y: 0 } }))!)
  assert.deepEqual(a, b)
})

test('plans and lines are pure: same input, same output, and the input is left alone', () => {
  const c = ctx({ near: { ...ctx().near, straight: { x: 320, y: 500, half: 30 } } })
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
  assert.equal(dueShow(log, [], c), dueShow(log, [], c))
  assert.equal(JSON.stringify(log), before)
})

test('dueShow edges: exact gaps, a left seed is not a landing, a lee reading needs both winds', () => {
  const log = EARN['show-downwind']
  assert.equal(dueShow(log, [], ctx({ t: 200, joinedAt: 140, lastShowAt: 110 })), 'show-downwind')
  assert.equal(dueShow(log, [], ctx({ t: 199.99, joinedAt: 140, lastShowAt: 0 })), null)
  assert.equal(dueShow(log, [], ctx({ t: 199.99, joinedAt: 0, lastShowAt: 110 })), null)
  assert.equal(dueShow(log, [], ctx({ lastShowAt: -Infinity })), 'show-downwind')
  // Seeds that left the meadow never count as landings, and a landed leaf is not a seed.
  assert.equal(dueShow([fact('left', 'hero'), fact('left', 'hero')], [], ctx()), null)
  assert.equal(
    dueShow([fact('landed', 'hero', { what: 'leaf' }), fact('landed', 'hero', { what: 'leaf' })], [], ctx()),
    null,
  )
  // Shelter: strictly less than 0.6 of the open wind, and both readings present.
  assert.equal(dueShow([fact('released', 'hero', { wind: 1.8, open: 3 })], [], ctx()), null)
  assert.equal(dueShow([fact('released', 'hero', { wind: 1.79, open: 3 })], [], ctx()), 'show-lee')
  assert.equal(dueShow([fact('released', 'hero', { wind: 1 })], [], ctx()), null)
  assert.equal(dueShow([fact('released', 'hero', { wind: 0, open: 0 })], [], ctx()), null)
  // A show already explained is skipped, and the next earned one is offered.
  const all = Object.values(EARN).flat()
  assert.equal(dueShow(all, SHOW_IDS, ctx()), null)
  assert.equal(dueShow(all, ['show-downwind', 'show-lee', 'show-rise'], ctx()), 'show-outside')
})

test('lines hold up against broken readings', () => {
  for (const bad of [NaN, Infinity, -Infinity]) {
    assert.equal(lineFor('show-downwind', [show('landed', 'show-downwind', { far: bad, aloft: 3 })]), null)
    const lee = [show('landed', 'show-lee:open', { far: bad }), show('landed', 'show-lee:lee', { far: 10 })]
    assert.equal(lineFor('show-lee', lee), null)
    const rise = [show('rose', 'show-rise:rock'), show('landed', 'show-rise:grass', { aloft: bad })]
    assert.equal(lineFor('show-rise', rise), null)
    const out = [
      show('floated', 'show-outside:far:out', { aloft: bad }),
      show('floated', 'show-outside:near:in', { aloft: 4 }),
    ]
    assert.equal(lineFor('show-outside', out), null)
  }
  // Tiny and zero readings still give whole numbers of at least 1.
  assert.equal(
    lineFor('show-downwind', [show('landed', 'show-downwind', { far: 0, aloft: 0 })]),
    'My seed came down 1 step that way.',
  )
  assert.equal(
    confirmFor('show-downwind', [show('landed', 'show-downwind', { far: 0, aloft: 0 })]),
    'Yes. The wind blew that way and they rode it for 1 second.',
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
