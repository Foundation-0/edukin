import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame, type Game } from '../src/game'
import { answerTo, askedAbout, atRest, canTryHere, placeToTry, waysToAnswer, type AskKey } from '../src/curiosity/asks'
import { QUESTIONS } from '../src/curiosity/questions'
import { questionFor } from '../src/curiosity/worldlayer'
import { availability, investigationsFor, plan, record } from '../src/living/investigations'
import { claim, instruments, replyTo } from '../src/living/kit'
import { foundText, ownText, readingText } from '../src/living/readingwords'
import { specimen, specimensOf } from '../src/living/specimens'
import { freshLiving, restoreLiving } from '../src/living/state'
import { DAY, type InvestigationId, type Reading } from '../src/living/types'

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

/** One reading of a kind at the first thing in the valley that offers it, on the first day it can be taken there. */
function looked(id: InvestigationId): { g: Game; r: Reading } {
  const g = game(),
    living = g.living!
  living.kit = Object.keys(instruments) as typeof living.kit
  const things = specimensOf('valley').filter((s) => QUESTIONS[id]!.near.includes(s.taxon) && investigationsFor(s).some((i) => i.id === id))
  for (; living.t < NOON + 400 * DAY; living.t += 37) {
    const s = things.find((x) => availability(id, x, living).ok)
    if (!s) continue
    g.curiosity!.wonderings = [id]
    g.curiosity!.asked = { [id]: { who: 'pip', at: s.id, t: living.t } }
    return { g, r: record(living, plan(id, s, living), 'exact') }
  }
  throw new Error('never: ' + id)
}
const ONE_LOOK = ['tree-height', 'tree-girth', 'tree-rings', 'flower-look', 'fungus-look', 'rock-scratch', 'rock-acid', 'water-speed', 'compass-swing', 'wheel-turns', 'log-count', 'pond-dip', 'moss-squeeze']

test('one look settles what one look can answer; a why or an always stays open, with one more thing to look at', () => {
  const found: string[] = []
  for (const k of KEYS.filter((k) => waysToAnswer(k).includes(k as InvestigationId)) as InvestigationId[]) {
    const { g, r } = looked(k),
      living = g.living!,
      a = answerTo(living, k, r.specimen),
      s = specimen(r.specimen)!
    assert.deepEqual(a.readings.map((x) => x.n), [r.n], k)
    assert.doesNotMatch(foundText(r, living), /undefined|NaN|Mohs|°$/, k)
    if (k === 'flower-visitors') {
      assert.equal(a.done, r.value > 0, 'none came is not who came')
      r.value = 6
      assert.equal(answerTo(living, k, r.specimen).done, true)
      continue
    }
    if (a.done) found.push(k)
    else {
      assert.match(a.next ?? '', /\?$/, `${k} asks for another look`)
      const to = placeToTry(g, k)
      assert.ok(!('at' in to) || to.at.id !== s.id || k === 'thunder-time', `${k} does not send the child back to what it has just seen`)
    }
    // Neither the lens nor a kin asks it again at the very thing that was looked at a moment ago.
    assert.equal(askedAbout(g, s), null, k)
    assert.equal(canTryHere(g, k, s), false, k)
  }
  assert.deepEqual(found.sort(), [...ONE_LOOK].sort())
})

test('a question about this tree or this stone is not answered by another one', () => {
  const { g, r } = looked('tree-height'),
    other = specimensOf('valley').find((s) => s.kind === 'tree' && s.id !== r.specimen)!
  assert.equal(answerTo(g.living!, 'tree-height', other.id).done, false)
  const rock = looked('rock-scratch'),
    alike = specimensOf('valley').find((s) => s.taxon === rock.r.taxon && s.id !== rock.r.specimen)!,
    unlike = specimensOf('valley').find((s) => s.kind === 'rock' && s.taxon !== rock.r.taxon)!
  assert.equal(answerTo(rock.g.living!, 'rock-scratch', alike.id).done, true, 'the same kind of stone is as hard')
  assert.equal(answerTo(rock.g.living!, 'rock-scratch', unlike.id).done, false)
})

test('one look settles it wherever the kin asked: at the reeds by the pond, or at the race of the mill', () => {
  for (const k of ONE_LOOK as InvestigationId[]) {
    const { g, r } = looked(k)
    for (const taxon of QUESTIONS[k]!.near) {
      const s = specimensOf('valley').find((s) => s.taxon === taxon)
      if (!s || investigationsFor(s).some((i) => i.id === k)) continue
      assert.equal(answerTo(g.living!, k, s.id).done, true, `${k} asked at ${taxon} (${r.taxon})`)
    }
  }
})

test('a question with no one answer is let rest after a few kinds of thing, and is not asked again', () => {
  for (const k of ['tree-leaf', 'shrub-fruit'] as const) {
    const { g, r } = looked(k),
      living = g.living!
    const alike = specimensOf('valley').find((s) => s.taxon === r.taxon && s.id !== r.specimen)!
    assert.equal(askedAbout(g, alike), null, `${k}: not again at another of the same kind`)
    let steps = 0
    for (let a = answerTo(living, k); !a.resting; a = answerTo(living, k), steps++) {
      assert.ok(steps < 400 && a.next, k)
      const to = placeToTry(g, k)
      if ('at' in to) record(living, plan(k, to.at, living), 'exact')
      else living.t += DAY
    }
    const a = answerTo(living, k)
    assert.ok(!a.done && !a.next && a.readings.length === 2 && a.readings[0].taxon !== a.readings[1].taxon, k)
    for (const s of specimensOf('valley').filter((s) => investigationsFor(s).some((i) => i.id === k))) {
      assert.equal(askedAbout(g, s), null, k)
      assert.equal(canTryHere(g, k, s), false, k)
      // Nor when the kin has asked everything there is to ask here.
      for (let n = 0; n < 3; n++)
        assert.notEqual(questionFor(s.taxon, KEYS, 7, n, (q) => canTryHere(g, q, s), (q) => atRest(living, q)), k, `${k} at ${s.taxon}`)
    }
    if (k === 'shrub-fruit') for (const r of a.readings) assert.ok(r.value > 0 && !/No ripe/.test(foundText(r, living)), 'only fruit speaks of fruit')
  }
  const leaf = looked('tree-leaf')
  assert.match(foundText(leaf.r, leaf.g.living!), /needles|edge/)
})

test('a bush with nothing on it does not settle or tire the question about sweet fruit, whatever the month', () => {
  for (let month = 0; month < 12; month++) {
    const g = game(),
      living = g.living!
    living.t = month * 30 * DAY + 12 * 60
    g.curiosity!.wonderings = ['shrub-fruit']
    for (let i = 0; i < 5; i++) {
      const to = placeToTry(g, 'shrub-fruit')
      if (!('at' in to)) {
        assert.match(to.why, /ripe/)
        assert.ok(living.readings.length, 'the first look is always there to take')
        break
      }
      const r = record(living, plan('shrub-fruit', to.at, living), 'exact')
      assert.ok(i === 0 || r.value > 0, 'after an empty bush it leads only to a ripe one')
    }
    assert.ok(!atRest(living, 'shrub-fruit') || living.readings.filter((r) => r.value > 0).length >= 3, 'month ' + month)
    // Bare in spring, and worth a look again once the same kind is ripe.
    if (living.readings.every((r) => r.value === 0)) {
      const bush = specimen(living.readings[0].specimen)!
      assert.equal(askedAbout(g, bush), null, 'not again at a bare bush')
      for (let d = 0; d < 365 && !askedAbout(g, bush); d += 3) living.t += 3 * DAY
      assert.equal(askedAbout(g, bush)?.key, 'shrub-fruit', bush.taxon)
    }
  }
})

test('a question about change is settled by two readings that can be compared, and shows both', () => {
  // Water and air, close together. The Sun on the glass is not the air.
  const river = looked('water-temp'),
    book = river.g.living!,
    air = (t: number, inSun: number): Reading => ({ ...river.r, n: 900 + t, investigation: 'air-temp', t: river.r.t + t, value: 12, extra: { inSun, altitude: 3 } })
  const to = placeToTry(river.g, 'water-temp')
  assert.ok('at' in to && investigationsFor(to.at).some((i) => i.id === 'air-temp'), 'it goes on to the air')
  assert.equal(askedAbout(river.g, to.at)?.ways[0], 'air-temp', 'and the lens there says so')
  for (const [r, done] of [[air(5, 1), false], [air(600, 0), false], [air(30, 0), true]] as const) {
    book.readings = [river.r, r]
    assert.equal(answerTo(book, 'water-temp').done, done)
  }
  assert.equal(answerTo(book, 'water-temp').readings.length, 2)
  // A shadow: an hour apart, on one day.
  const shade = looked('shadow-bearing'),
    first = shade.r
  assert.ok('why' in placeToTry(shade.g, 'shadow-bearing'), 'it needs some time first')
  for (const [later, done] of [[20, false], [90, true], [DAY + 30, false]] as const) {
    shade.g.living!.readings = [first, { ...first, n: 2, t: first.t + later, value: first.value + 20 }]
    assert.equal(answerTo(shade.g.living!, 'shadow-bearing').done, done, `${later} minutes later`)
  }
  // Drips: the same wait twice does not say it is always the same.
  const cave = looked('drip-time')
  for (const [more, done] of [[0, false], [3, true]] as const) {
    cave.g.living!.readings = [cave.r, { ...cave.r, n: 2, t: cave.r.t + 3 * DAY, value: cave.r.value + more }]
    assert.equal(answerTo(cave.g.living!, 'drip-time').done, done)
  }
})

test('a pattern worked out answers the open question it belongs to, with its reason', () => {
  const { g } = looked('thunder-time')
  g.living!.patterns.push('thunder-distance')
  const a = answerTo(g.living!, 'thunder-time')
  assert.equal(a.done, true)
  assert.match(a.why!, /sound/)
})

test('a Moon sighting is written as the Moon, and a Sun sighting as the Sun', () => {
  const living = freshLiving(7)
  const r: Reading = { n: 1, investigation: 'stone-sight', specimen: 'x', taxon: 'standingstone', region: 'valley', t: NOON, value: 120, unit: '°', grade: 'exact', extra: { event: 'moon', moon: 1 } }
  assert.equal(readingText(r, living).note, 'The Moon, at night')
  assert.equal(readingText({ ...r, extra: { event: 'sunrise' } }, living).note, 'Sun at sunrise')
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
