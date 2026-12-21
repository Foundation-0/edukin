import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame, type Game } from '../src/game'
import { answerTo, askedAbout, canTryHere, placeToTry, waysToAnswer, type AskKey } from '../src/curiosity/asks'
import { QUESTIONS } from '../src/curiosity/questions'
import { questionFor } from '../src/curiosity/worldlayer'
import { availability, investigationsFor, plan, record } from '../src/living/investigations'
import { claim, instruments, replyTo } from '../src/living/kit'
import { ownText } from '../src/living/readingwords'
import { specimen, specimensOf } from '../src/living/specimens'
import { freshLiving, restoreLiving } from '../src/living/state'
import { DAY } from '../src/living/types'

const KEYS = Object.keys(QUESTIONS) as AskKey[]
/** A sunny noon in early summer, so there are shadows to measure. */
const NOON = (() => {
  for (let d = 140; d < 200; d++) {
    const living = freshLiving(7)
    living.t = d * DAY + 12 * 60
    if (specimensOf('valley').some((s) => s.kind === 'tree' && availability('tree-height', s, living).ok)) return living.t
  }
  throw new Error('no sunny noon')
})()
function game(): Game {
  const g = newGame()
  g.living = freshLiving(7)
  g.living.t = NOON
  return g
}

test('every question a kin can ask has something the child can do about it', () => {
  for (const k of KEYS) assert.ok(waysToAnswer(k).length > 0, k)
})

test('an open question leads somewhere real: a thing it can be tried on now, or plain words for why not yet', () => {
  const g = game()
  let places = 0
  for (const k of KEYS) {
    const to = placeToTry(g, k)
    if ('at' in to) {
      places++
      assert.ok(specimen(to.at.id), k)
      assert.ok(
        waysToAnswer(k).some((id) => investigationsFor(to.at).some((i) => i.id === id) && availability(id, to.at, g.living!).ok),
        `${k} can be tried at ${to.at.id}`,
      )
    } else {
      assert.ok(to.why.length > 10 && /[.?!]$/.test(to.why), `${k}: ${to.why}`)
      if ('tool' in to) assert.ok(!g.living!.kit.includes(to.tool), k)
    }
  }
  assert.ok(places > 0, 'some can be tried with the first tools')
})

test('it goes back to the very thing the kin asked about, when it can be tried there', () => {
  const g = game()
  const trees = specimensOf('valley').filter((s) => s.kind === 'tree' && canTryHere(g, 'tree-height', s))
  const far = trees.sort((a, b) => Math.hypot(b.x, b.y) - Math.hypot(a.x, a.y))[0]
  g.curiosity!.wonderings.push('tree-height')
  g.curiosity!.asked = { 'tree-height': { who: 'pip', at: far.id, t: NOON } }
  const to = placeToTry(g, 'tree-height')
  assert.ok('at' in to && to.at.id === far.id)
  assert.equal(askedAbout(g, far)?.key, 'tree-height')
  const rock = specimensOf('valley').find((x) => x.kind === 'rock')!
  assert.equal(askedAbout(g, rock), null, 'not at a thing that cannot help')
})

test("a reading of the child's own answers it, and a measuring question stops being open", () => {
  const g = game(),
    living = g.living!
  const tree = specimensOf('valley').find((s) => s.kind === 'tree' && canTryHere(g, 'tree-height', s))!
  assert.deepEqual(answerTo(living, 'tree-height'), { done: false, readings: [] })
  record(living, plan('tree-height', tree, living), 'exact')
  const a = answerTo(living, 'tree-height', tree.id)
  assert.equal(a.done, true)
  assert.equal(a.readings[0].specimen, tree.id)
  assert.equal(canTryHere(g, 'tree-height', tree), false, 'found out, so it is not asked again as if it were open')
})

test('a kin asks something the child can try right there, whenever there is such a question', () => {
  for (const s of specimensOf('valley').filter((_, i) => i % 40 === 0)) {
    const all = [...new Set(Array.from({ length: 60 }, (_, n) => questionFor(s.taxon, [], 7, n)).filter((k) => !!k))]
    for (const only of all)
      for (let n = 0; n < 4; n++) assert.equal(questionFor(s.taxon, [], 7, n, (k) => k === only), only)
    if (all.length) assert.ok(questionFor(s.taxon, [], 7, 0, () => false), 'and still asks when there is none')
  }
})

test("the child's own number is kept beside the logged one, shown as theirs, and checked when a save loads", () => {
  const living = freshLiving(7)
  living.t = NOON
  const tree = specimensOf('valley').find((s) => s.kind === 'tree' && availability('tree-height', s, living).ok)!
  const r = record(living, plan('tree-height', tree, living), 'close')
  const plain = ownText(r, living)
  r.mine = '12 metres'
  const own = ownText(r, living)
  assert.match(own.value, /12 metres/)
  assert.notEqual(own.value, plain.value)
  assert.equal(restoreLiving(JSON.parse(JSON.stringify(living))).readings[0].mine, '12 metres')
  for (const mine of [5, '', 'x'.repeat(200), null, {}]) {
    const bad = JSON.parse(JSON.stringify(living))
    bad.readings[0].mine = mine
    const back = restoreLiving(bad).readings
    assert.equal(back.length, 1, 'the reading itself is kept')
    assert.equal(back[0].mine, undefined)
  }
})

test('a wrong idea about a tool gets a reply to that idea, and never the answer', () => {
  for (const ins of Object.values(instruments)) {
    const said = new Set<string>()
    ins.calibration.choices.forEach((_, i) => {
      if (i === ins.calibration.answer) return
      const reply = replyTo(ins.id, i)
      assert.ok(reply.length > 20 && !reply.includes(ins.calibration.why), ins.id)
      said.add(reply)
    })
    assert.equal(said.size, ins.calibration.choices.length - 1, `${ins.id}: each idea has its own reply`)
  }
  const g = game()
  assert.equal(claim(g, 'net', 0).ok, false)
})
