import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadGame, saveGame, type Game } from '../src/game'
import { restoreCalmed, restoreMoment, restoreNoticing, restoreParty, restoreReactions } from '../src/field/save'
import { quickFinish, step } from '../src/field/sim'
import { calmMoment, eventMoment, game } from './field-helpers'
import { oldStart } from './old-start'

const store = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), raw: m }
}
const roundTrip = (g: Game, mutate?: (raw: Record<string, unknown>) => void): Game | null => {
  const s = store()
  assert.ok(saveGame(g, s))
  if (mutate) {
    const raw = JSON.parse(s.raw.get('edumon.save.v1')!)
    mutate(raw)
    s.raw.set('edumon.save.v1', JSON.stringify(raw))
  }
  return loadGame(s)
}

test('old saves load unchanged: none of the field records appear', () => {
  const g = oldStart()
  const back = roundTrip(g)!
  assert.ok(back)
  for (const k of ['moment', 'reactions', 'noticing', 'party', 'calmed'] as const) assert.equal(back[k], undefined, k)
  assert.deepEqual(back.team, g.team)
})

test('the books restore strictly: unknown values are dropped', () => {
  assert.deepEqual(restoreReactions(['steam', 'nope', 'steam', 5, null, 'charged']), ['steam', 'charged'])
  assert.deepEqual(restoreReactions('x'), [])
  assert.deepEqual(restoreCalmed(['volt', 'volt', 'zzz', 7, 'ember']), ['volt', 'ember'])
  assert.deepEqual(restoreNoticing({ right: { 'who:puddle': 2, bad: -1, worse: 1.5, huge: 100000, str: 'a' }, last: 'what:puddle' }), { right: { 'who:puddle': 2 }, last: 'what:puddle' })
  assert.deepEqual(restoreNoticing(7), { right: {} })
  assert.deepEqual(restoreNoticing({ right: [1, 2], last: 5 }), { right: {} })
  const g = game(['volt', 'dew'])
  const p = restoreParty({ out: ['volt', 'volt', 'stone', 'dew', 'x'], temper: { volt: 'curious', dew: 'wild', stone: 'bold' }, held: { volt: 'flint', dew: 'sword', luna: 'wire' } }, g)!
  assert.deepEqual(p, { out: ['volt', 'dew'], temper: { volt: 'curious' }, held: { volt: 'flint' } })
  assert.equal(restoreParty(null, g), undefined)
})

test('a game with a running moment, books and a party saves and restores', () => {
  const g = game(['dew', 'pip', 'volt'])
  g.reactions = ['steam', 'charged']
  g.noticing = { right: { 'who:puddle': 1 }, last: 'who:puddle' }
  g.party = { out: ['dew', 'pip'], temper: { dew: 'curious' }, held: { pip: 'lens' } }
  g.calmed = ['ember']
  const f = calmMoment(['dew', 'pip'], 'ember', { need: 'fright' })
  for (let k = 0; k < 6; k++) step(f, 0.5)
  g.moment = f
  const back = roundTrip(g)!
  assert.deepEqual(back.reactions, g.reactions)
  assert.deepEqual(back.noticing, g.noticing)
  assert.deepEqual(back.party, g.party)
  assert.deepEqual(back.calmed, ['ember'])
  assert.ok(back.moment)
  assert.deepEqual(back.moment!.grid.ground, f.grid.ground)
  assert.equal(back.moment!.time, f.time)
  // And it can be played on to its end.
  const r = quickFinish(back.moment!)
  assert.ok(r.time > f.time)
})

test('every kind of moment restores, and damaged ones are dropped without costing the save', () => {
  for (const kind of ['fire', 'flood', 'frost'] as const) {
    const g = game(['dew', 'stone'])
    const f = eventMoment(['dew', 'stone'], kind, kind === 'frost' ? { sky: { air: -3, night: true, cover: 0.1 } } : {})
    g.moment = f
    const back = roundTrip(g)!
    assert.ok(back.moment, kind)
    assert.equal(back.moment!.goal.kind, kind)
  }
  const g = game(['dew', 'pip'])
  g.moment = calmMoment(['dew', 'pip'], 'ember')
  const damage: ((m: Record<string, any>) => void)[] = [
    (m) => (m.grid.ground = m.grid.ground.slice(1)),
    (m) => (m.grid.ground[3] = 'lava'),
    (m) => (m.units[0].hp = 99999),
    (m) => (m.units[0].species = 'dragon'),
    (m) => (m.units[0].pos = { x: 'a', y: 1 }),
    (m) => (m.goal = { kind: 'duel' }),
    (m) => (m.goal.calm = 1000),
    (m) => (m.rng = -5),
    (m) => (m.units = []),
    (m) => (m.sky.air = 'cold'),
    (m) => (m.v = 2),
    (m) => (m.units[1].key = 'pip2'),
    (m) => (m.grid.charge[0] = -3),
  ]
  for (const d of damage) {
    const back = roundTrip(g, (raw) => d((raw.moment as Record<string, any>)))!
    assert.ok(back, 'the save survives')
    assert.equal(back.moment, undefined, 'the moment is dropped')
    assert.equal(back.team.length, 2)
  }
  // Junk in the other records.
  const j = roundTrip(game(['dew']), (raw) => {
    raw.reactions = ['steam', 'x']
    raw.noticing = 'what'
    raw.party = 5
    raw.calmed = { a: 1 }
    raw.moment = 12
  })!
  assert.deepEqual(j.reactions, ['steam'])
  assert.deepEqual(j.noticing, { right: {} })
  assert.equal(j.party, undefined)
  assert.deepEqual(j.calmed, [])
  assert.equal(j.moment, undefined)
  // A moment for kin the player does not have is dropped.
  const other = game(['dew', 'pip'])
  other.moment = calmMoment(['dew', 'pip'], 'ember')
  const stripped = game(['dew'])
  assert.equal(restoreMoment(JSON.parse(JSON.stringify(other.moment)), stripped), undefined)
})

test('a valley event with a wild helper of the place survives a reload, and the helper never joins the team', () => {
  const g = game(['volt'], undefined, undefined, 0)
  const m = eventMoment(['volt'], 'flood', { guest: 'stone' })
  assert.equal(m.guest, 'stone')
  const back = restoreMoment(JSON.parse(JSON.stringify(m)), { ...g, team: g.team })!
  assert.ok(back, 'restored')
  assert.equal(back.guest, 'stone')
  assert.ok(back.units.some((u) => u.side === 'ally' && u.key === 'stone'))
  // A record that names a helper which is not in its units, or a team kin as a helper, keeps no helper.
  const odd = restoreMoment({ ...JSON.parse(JSON.stringify(m)), guest: 'volt' }, g)
  assert.equal(odd, undefined, 'a stone ally with no matching helper or team kin is refused')
})
