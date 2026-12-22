import assert from 'node:assert/strict'
import { test } from 'node:test'
import { companion } from '../src/game'
import { loadGame, saveGame } from '../src/game'
import { EXPLAINS } from '../src/physics/say'
import { SHOW_IDS } from '../src/physics/shows'
import { CALM_TEACH, GOAL_REACTIONS, MAX_EXPLAINED, TEACH, explainStep, NEXT_IDEAS, reflectStep, restoreExplained, rngFrom, type ExplainInput } from '../src/field/teach'
import { understoodBy } from '../src/curiosity/emergence'
import { REACTIONS } from '../src/field/surfaces'
import { causeLines } from '../src/field/words'
import { game } from './field-helpers'

const BANNED = ['ion', 'equilibrium', 'mixture', 'mixtures', 'vapour', 'vapor', 'dew point', 'osmosis', 'momentum', 'conditioning']
const all = [...Object.entries(TEACH), ...Object.entries(CALM_TEACH)]
const words = (s: string): string[] => s.toLowerCase().match(/[a-z']+/g) ?? []

test('every reaction has a teach entry: a right line and wrong ideas with counter-lines', () => {
  for (const id of Object.keys(REACTIONS)) assert.ok(TEACH[id], 'teach entry for ' + id)
  for (const id of Object.keys(TEACH)) assert.ok(REACTIONS[id], id + ' is a reaction')
  for (const [k, t] of all) {
    assert.ok(t.right.length > 10, k)
    assert.ok(t.wrong.length >= 1, k + ' has a misconception')
    for (const w of t.wrong) {
      assert.ok(w.line.length > 10 && w.counter.length > 10, k)
      assert.notEqual(w.line, t.right)
    }
  }
  for (const key of Object.keys(CALM_TEACH)) assert.ok(/^(hot|coldwet|fog|mud|fright):[a-z]+$/.test(key), key)
})

test('the right answer is the longest in at most a third of the entries', () => {
  let longest = 0
  for (const [, t] of all) if (t.wrong.every((w) => t.right.length > w.line.length)) longest++
  assert.ok(longest <= all.length / 3, `right is longest in ${longest} of ${all.length}`)
  // And it is not always the longest across any one entry's shuffles of two wrong ideas.
  let tell = 0
  for (const [, t] of all) if (t.right.length >= Math.max(...t.wrong.map((w) => w.line.length)) + 20) tell++
  assert.ok(tell <= 2, 'only a few are much longer: ' + tell)
})

test('plain words only: no jargon, no em dash, short lines', () => {
  for (const [k, t] of all) {
    const lines = [t.right, ...t.wrong.flatMap((w) => [w.line, w.counter])]
    for (const l of lines) {
      assert.ok(!/[—–]/.test(l), k + ': ' + l)
      assert.ok(l.length <= 110, `${k} (${l.length}): ${l}`)
      for (const b of BANNED) assert.ok(!(b.includes(' ') ? l.toLowerCase().includes(b) : words(l).includes(b)), `${k} uses "${b}": ${l}`)
    }
  }
})

const input = (o: Partial<ExplainInput>): ExplainInput => ({ goal: 'flood', happened: [], helped: [], teamActed: true, ...o })
const rnd = () => rngFrom(5)

test('a step is only offered for a reaction that really happened', () => {
  assert.equal(explainStep(input({ happened: [] }), rnd()), null, 'nothing happened')
  assert.equal(explainStep(input({ happened: ['steam', 'mud', 'ash'] }), rnd()), null, 'none of these explains a flood')
  assert.equal(explainStep(input({ happened: ['bank'], teamActed: false }), rnd()), null, 'the team did nothing')
  const s = explainStep(input({ happened: ['floodRuns', 'bank'] }), rnd())!
  assert.equal(s.reaction, 'bank', 'the one that serves the goal best is first')
  assert.ok(s.options.length >= 2 && s.options.length <= 3)
  assert.equal(s.options.filter((o) => o.id === s.right).length, 1)
  assert.equal(s.options.find((o) => o.id === s.right)!.text, TEACH.bank.right)
  for (const o of s.options) if (o.id !== s.right) assert.ok(s.counters[o.id], 'a counter-line for each wrong idea')
  // Frost: covering, when it happened.
  assert.equal(explainStep(input({ goal: 'frost', happened: ['cover'] }), rnd())!.reaction, 'cover')
  assert.equal(explainStep(input({ goal: 'frost', happened: ['steam'] }), rnd()), null)
  for (const goal of ['fire', 'flood', 'frost'] as const) for (const id of GOAL_REACTIONS[goal]) assert.ok(TEACH[id])
})

test('a calm is explained by the fix that really met its need', () => {
  assert.equal(explainStep(input({ goal: 'calm', need: 'hot', helped: [] }), rnd()), null)
  assert.equal(explainStep(input({ goal: 'calm', need: 'hot', helped: ['soothe'] }), rnd()), null, 'no entry for a fix that does not fit the need')
  const s = explainStep(input({ goal: 'calm', need: 'hot', helped: ['shade', 'drench'] }), rnd())!
  assert.equal(s.key, 'hot:shade')
  assert.equal(s.reaction, 'calm')
  assert.equal(s.options.find((o) => o.id === s.right)!.text, CALM_TEACH['hot:shade'].right)
  const mud = explainStep(input({ goal: 'calm', need: 'mud', helped: ['bank'] }), rnd())!
  assert.equal(mud.key, 'mud:bank')
})

test('the right answer moves around', () => {
  const at = new Set<number>()
  for (let seed = 1; seed < 40; seed++) {
    const s = explainStep(input({ happened: ['divert'] }), rngFrom(seed))!
    at.add(s.options.findIndex((o) => o.id === s.right))
  }
  assert.ok(at.size >= 2)
})

test('cause lines say only what happened', () => {
  assert.deepEqual(causeLines('frost', undefined, [], [], true), [], 'no covering, no claim')
  assert.deepEqual(causeLines('frost', undefined, ['cover'], [], true), [TEACH.cover.right])
  assert.deepEqual(causeLines('frost', undefined, ['cover'], [], false), [], 'the team did nothing')
  assert.deepEqual(causeLines('fire', undefined, ['steam', 'wetStops'], [], true), [TEACH.wetStops.right])
  assert.deepEqual(causeLines('calm', 'hot', [], ['drench'], true), [CALM_TEACH['hot:drench'].right])
  assert.deepEqual(causeLines('calm', 'hot', [], [], true), [])
})

test('restoreExplained drops junk and caps its length', () => {
  const good = { kin: 'pip', id: 'steam', line: 'Heat turns water into steam, and steam rises.', t: 540, at: { x: 1, y: 2 } }
  assert.deepEqual(restoreExplained([good]), [good])
  assert.deepEqual(restoreExplained('x'), [])
  assert.deepEqual(restoreExplained(null), [])
  assert.deepEqual(restoreExplained({ length: 3 }), [])
  const junk = [
    null, 7, 'a', [], {},
    { ...good, kin: '' }, { ...good, kin: 5 }, { ...good, id: 'constructor' }, { ...good, id: 'nope' }, { ...good, id: '__proto__' },
    { ...good, line: '' }, { ...good, line: 'x'.repeat(200) }, { ...good, t: NaN }, { ...good, t: '5' }, { ...good, t: Infinity },
  ]
  assert.deepEqual(restoreExplained([...junk, good, good]), [good], 'junk and repeats are dropped')
  const noAt = restoreExplained([{ ...good, at: { x: 'a', y: 2 } }])
  assert.equal(noAt.length, 1)
  assert.equal(noAt[0].at, undefined, 'a bad place is dropped, the entry stays')
  const many = Array.from({ length: MAX_EXPLAINED + 50 }, (_, i) => ({ ...good, line: good.line + ' ' + i, t: i }))
  const out = restoreExplained(many)
  assert.equal(out.length, MAX_EXPLAINED)
  assert.equal(out[out.length - 1].t, MAX_EXPLAINED + 49, 'the newest are kept')
})

test('what the child told a kin about its own show is kept, by the id of the show', () => {
  const x = EXPLAINS['show-downwind']
  const said = { kin: 'pip', id: 'show-downwind', line: x.choices[x.right], t: 700, at: { x: 3, y: 4 } }
  assert.deepEqual(restoreExplained([said]), [said])
  // Every show's right sentence fits, and an id that is no show and no reaction is still dropped.
  for (const id of SHOW_IDS) {
    const e = { kin: 'dew', id, line: EXPLAINS[id].choices[EXPLAINS[id].right], t: 1 }
    assert.deepEqual(restoreExplained([e]), [e])
  }
  assert.deepEqual(restoreExplained([{ ...said, id: 'show-nothing' }, { ...said, id: 'show-' }, { ...said, id: ['show-lee'] }]), [])
})

test('what the child explained survives a save', () => {
  const store = () => {
    const m = new Map<string, string>()
    return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
  }
  const g = game(['dew', 'pip'])
  g.explained = [{ kin: 'pip', id: 'bank', line: TEACH.bank.right, t: 600 }, { kin: 'pip', id: 'nope', line: 'x', t: 1 } as never]
  const s = store()
  assert.ok(saveGame(g, s as never))
  const back = loadGame(s as never)!
  assert.deepEqual(back.explained, [{ kin: 'pip', id: 'bank', line: TEACH.bank.right, t: 600 }])
  const none = game(['dew'])
  const s2 = store()
  saveGame(none, s2 as never)
  assert.equal(loadGame(s2 as never)?.explained, undefined)
  void companion
})

test('after a lost event the kin asks what to try next time: real ideas for what was seen, no blame, no numbers', () => {
  for (const goal of ['fire', 'flood', 'frost'] as const) {
    const seen = NEXT_IDEAS[goal][1].reaction
    const step = reflectStep(goal, [seen], rngFrom(7))!
    assert.ok(step, goal)
    assert.equal(step.options.length, 3, goal + ': three ideas')
    assert.equal(new Set(step.options.map((o) => o.text)).size, 3)
    // Every idea is one of the goal's real ways to meet the trouble, and the one for what was seen is offered.
    for (const o of step.options) assert.ok(NEXT_IDEAS[goal].some((x) => x.text === o.text), o.text)
    assert.ok(step.options.some((o) => o.text === NEXT_IDEAS[goal][1].text), 'the idea for a reaction that was seen is there')
    // Every idea ties to a reaction the game really has, and is a reaction of that goal.
    for (const x of NEXT_IDEAS[goal]) {
      assert.ok(REACTIONS[x.reaction], x.reaction)
      assert.ok(GOAL_REACTIONS[goal].includes(x.reaction), goal + ' lists ' + x.reaction)
    }
    for (const o of step.options) {
      assert.ok(!/\d/.test(o.text), 'no numbers: ' + o.text)
      assert.ok(!/\b(wrong|fail|failed|mistake|your fault|should have|lost|bad)\b/i.test(o.text), 'no blame: ' + o.text)
      assert.ok(o.text.length < 90, 'short: ' + o.text)
    }
  }
  assert.equal(reflectStep('calm', [], rngFrom(1)), null, 'a wild kin that rests is not an event')
  const none = reflectStep('fire', [], rngFrom(3))!
  assert.equal(none.options.length, 3, 'even with nothing seen there are ideas to try')
  assert.deepEqual(reflectStep('flood', ['divert'], rngFrom(9)), reflectStep('flood', ['divert'], rngFrom(9)), 'the same moment asks the same way')
})

test('the kin asks about something it does not know yet, when something new happened', () => {
  const rnd = rngFrom(3)
  const both = input({ goal: 'fire', happened: ['wetStops', 'bank'] })
  assert.equal(explainStep(both, rnd)!.reaction, 'wetStops')
  assert.equal(explainStep({ ...both, known: ['wetStops'] }, rnd)!.reaction, 'bank')
  // With nothing new it still asks about what really happened.
  assert.equal(explainStep({ ...both, known: ['wetStops', 'bank'] }, rnd)!.reaction, 'wetStops')
  const calm = input({ goal: 'calm', need: 'hot', happened: [], helped: ['drench', 'shade'] })
  assert.equal(explainStep({ ...calm, known: [CALM_TEACH['hot:drench'].right] }, rnd)!.key, 'hot:shade')
})

test('different ways to calm a kin count as different ideas toward growing, the same one twice does not', () => {
  const g = game(['pip'])
  g.linked = ['x'] as never
  const calm = (key: string) => ({ kin: 'pip', id: 'calm', line: CALM_TEACH[key].right, t: 1 })
  g.explained = [calm('hot:drench'), calm('hot:drench')]
  assert.equal(understoodBy(g, 'pip'), false)
  g.explained = [calm('hot:drench'), calm('fog:gust')]
  assert.equal(understoodBy(g, 'pip'), true)
})
