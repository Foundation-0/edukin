import test from 'node:test'
import assert from 'node:assert/strict'
import { loadGame, newGame, saveGame, type Game } from '../src/game'
import { freshLiving } from '../src/living/state'
import { REACTIONS } from '../src/field/surfaces'
import { FIRSTS } from '../src/play/firsts'
import { WONDERS } from '../src/curiosity/wonders'
import { patterns as living } from '../src/living/patterns'
import { KINDS } from '../src/field/places'
import {
  EVENT_TAGS,
  FIELD_NAMES,
  FIRST_TAGS,
  LIVING_TAGS,
  NEED_TAGS,
  PATTERNS,
  PATTERN_KEYS,
  REACTION_TAGS,
  UNPAIRED,
  WONDER_TAGS,
  allTags,
  fieldLens,
  fieldsOf,
  isPattern,
  patternInvariant,
  patternInvariants,
  tagOf,
  UNTAGGED,
  thingOf,
} from '../src/patterns/tags'
import { EDUMON_INVARIANT_IDS, getFeynmanTeachBackTriggerForEvent, listEdumonFeynmanTeachBackTriggers } from '../src/backend/edumon-bridge'
import { SHOW_IDS } from '../src/physics/shows'
import { restoreLinked, restoreSightings, tagOfSource } from '../src/patterns/save'
import {
  APART,
  byField,
  choicesFor,
  link,
  readyPair,
  recordSightings,
  sightingLine,
  sightingTitle,
  sightingsOf,
  tryPair,
} from '../src/patterns/sightings'
import { ids as companionIds } from '../src/game'
import { lessons } from '../src/lessons'
import { origins } from '../src/origin-rules'

const keysOf = (o: object) => Object.keys(o).sort()

test('every reaction, wonder, living pattern, calm need and valley event has a tag, and every first time that shows a pattern', () => {
  assert.deepEqual(keysOf(REACTION_TAGS), keysOf(REACTIONS))
  // Tagged plus untagged is every first time. Some of them (a friend that remembers what it was told) show none of the
  // patterns, and a tag would claim a likeness that is not there. Each is in one list or the other, never in both.
  assert.deepEqual([...Object.keys(FIRST_TAGS), ...UNTAGGED].sort(), keysOf(FIRSTS))
  for (const id of UNTAGGED) assert.equal(tagOf('first', id), null, id)
  assert.deepEqual(keysOf(WONDER_TAGS), keysOf(WONDERS))
  assert.deepEqual(keysOf(LIVING_TAGS), keysOf(living))
  assert.deepEqual(keysOf(NEED_TAGS), ['coldwet', 'fog', 'fright', 'hot', 'mud'])
  assert.deepEqual(keysOf(EVENT_TAGS), [...KINDS].sort())
  for (const { tag } of allTags()) {
    assert.ok(isPattern(tag.pattern), tag.pattern)
    assert.ok(Object.hasOwn(FIELD_NAMES, tag.field), tag.field)
  }
  // Inherited keys are not tags.
  assert.equal(tagOf('first', 'constructor'), null)
})

test('every pattern shows up in at least two fields', () => {
  for (const p of PATTERN_KEYS) assert.ok(fieldsOf(p).length >= 2, `${p}: ${fieldsOf(p)}`)
})

test('every pattern has a real invariant with a projection into each field it is seen in', () => {
  const nodes = patternInvariants()
  assert.equal(new Set(nodes.map((n) => n.id)).size, PATTERN_KEYS.length)
  const existing = new Set<string>(Object.values(EDUMON_INVARIANT_IDS))
  for (const p of PATTERN_KEYS) {
    const node = patternInvariant(p),
      lenses = new Set((node.projections ?? []).map((x) => x.lens))
    assert.equal(node.kind, 'invariant')
    assert.ok(node.structuralStatement.length > 10)
    for (const f of fieldsOf(p)) assert.ok(lenses.has(fieldLens(f)), `${p} has no projection into ${f}`)
    // Each projection says what in the game it is, and every one of those is a tagged source.
    for (const proj of node.projections ?? []) assert.ok(proj.observables.length > 0)
    const related = PATTERNS[p].relatedInvariantId
    if (related) assert.ok(existing.has(related), `${p} names an invariant the bridge does not have`)
  }
})

function fixture(): Game {
  const g = newGame()
  g.living = freshLiving(1)
  g.living.t = 600
  return g
}

test('a bank or mud is never paired: the same thing works by a different mechanism in each place, or by none of the patterns', () => {
  const g = fixture()
  g.reactions = ['bank', 'mud', 'spread', 'rockslide']
  ;(g as { explained?: unknown[] }).explained = [{ kin: 'stone', id: 'bank', line: 'Earth cannot burn, and water has to go around it.', t: 50 }]
  recordSightings(g, 'Willow Banks')
  assert.deepEqual(g.sightings!.map((s) => s.source).sort(), ['reaction:rockslide', 'reaction:spread'])
  for (const { kind, id } of allTags()) assert.ok(!(kind === 'reaction' && (id === 'bank' || id === 'mud')), kind + ':' + id)
  // The fast outside of a bend is found by the slow inside dropping its sand: heavy grains settle, not a difference driving a flow.
  assert.equal(LIVING_TAGS['fast-outside'].pattern, 'heavy-settles')
})

test('sightings are recorded once, from what the game already saves, with the hero\'s place', () => {
  const g = fixture()
  g.play = { blown: {}, sown: [], firsts: { 'first-puff': 100, bogus: 5 }, tally: {} }
  g.reactions = ['drift', 'nope']
  g.curiosity!.wonders = { rainbow: [300, 400] }
  assert.equal(recordSightings(g, 'Sunleaf Meadow'), true)
  assert.deepEqual(
    g.sightings!.map((s) => s.source).sort(),
    ['first:first-puff', 'reaction:drift', 'wonder:rainbow'],
  )
  const puff = g.sightings!.find((s) => s.source === 'first:first-puff')!
  assert.deepEqual(puff, { pattern: 'wind-carries', field: 'plants', source: 'first:first-puff', place: 'Sunleaf Meadow', t: 100 })
  assert.equal(g.sightings!.find((s) => s.source === 'wonder:rainbow')!.t, 300)
  // Nothing new: nothing added, and the place of the old ones does not change.
  assert.equal(recordSightings(g, 'Willow Banks'), false)
  assert.equal(g.sightings!.length, 3)
  g.reactions.push('mist')
  assert.equal(recordSightings(g, 'Willow Banks'), true)
  assert.equal(g.sightings!.find((s) => s.source === 'reaction:mist')!.place, 'Willow Banks')
})

test('a kin explained a reaction: it counts as a sighting, read structurally', () => {
  const g = fixture()
  ;(g as { explained?: unknown }).explained = [
    { kin: 'pip', id: 'steam', line: 'Fire boils water.', t: 50 },
    { kin: 'pip', id: 'not-a-thing', line: 'x', t: 51 },
    { kin: 'Bad Kin', id: 'steam', line: 'x', t: 52 },
  ]
  recordSightings(g, 'Reed Pond')
  assert.deepEqual(g.sightings!.map((s) => s.source), ['told:pip:steam'])
  assert.equal(g.sightings![0].pattern, 'states-change')
})

test('a show explained to a kin is a sighting of its pattern, with a title, a sentence and a sketch of its own', () => {
  const g = fixture()
  ;(g as { explained?: unknown }).explained = SHOW_IDS.map((id, i) => ({ kin: 'pip', id, line: 'It went that way.', t: 50 + i }))
  recordSightings(g, 'Sunleaf Meadow')
  assert.deepEqual(
    g.sightings!.map((s) => [s.source, s.pattern, s.field]),
    [
      ['told:pip:show-downwind', 'wind-carries', 'air'],
      ['told:pip:show-lee', 'wind-carries', 'plants'],
      ['told:pip:show-rise', 'heat-hot-to-cold', 'air'],
      ['told:pip:show-outside', 'difference-moves', 'water'],
    ],
  )
  assert.deepEqual(restoreSightings(g.sightings), g.sightings, 'and it survives a save')
  for (const s of g.sightings!) {
    assert.ok(!sightingTitle(s).includes('show-'), sightingTitle(s))
    assert.ok(sightingLine(s).length > 10)
  }
  assert.equal(tagOfSource('told:pip:show-nothing'), null)
})

test('a pattern seen in a second field is ready; the same field twice is not', () => {
  const g = fixture()
  g.reactions = ['floodRuns', 'divert']
  recordSightings(g, 'Willow Banks')
  assert.equal(readyPair(g), null, 'two water sightings are one field')
  g.reactions.push('rockslide')
  recordSightings(g, 'Starfall Ridge')
  const pair = readyPair(g)!
  assert.equal(pair.pattern, 'heavy-settles')
  assert.notEqual(pair.a.field, pair.b.field)
  assert.deepEqual(byField(g, 'heavy-settles').map((s) => s.field), ['water', 'rock'])
  assert.equal(sightingsOf(g, 'heavy-settles').length, 3)
  assert.equal(readyPair(g, new Set(['heavy-settles'])), null, 'set aside for later')
})

test('the question has one right answer and two surface likenesses, in a pattern-dependent order', () => {
  const orders = new Set<number>()
  for (const p of PATTERN_KEYS) {
    const c = choicesFor(p)
    assert.equal(c.length, 3)
    assert.equal(c.filter((x) => x.right).length, 1)
    assert.equal(new Set(c.map((x) => x.text)).size, 3)
    orders.add(c.findIndex((x) => x.right))
  }
  assert.ok(orders.size > 1, 'the right answer is not always in the same place')
})

test('two fields seen in the same place at the same time are one thing seen, not "seen before"', () => {
  const g = fixture()
  g.play = { blown: {}, sown: [], firsts: { 'first-puff': 590 }, tally: {} }
  g.reactions = ['drift']
  recordSightings(g, 'Sunleaf Meadow')
  assert.equal(readyPair(g), null, 'same place')
  // Saved before this visit (no place): an hour apart counts as before, a few minutes does not.
  for (const s of g.sightings!) s.place = ''
  assert.equal(readyPair(g), null, 'ten minutes apart')
  g.sightings!.find((s) => s.source === 'first:first-puff')!.t = 600 - APART
  assert.equal(readyPair(g)?.pattern, 'wind-carries', 'an hour apart')
})

test('a right answer links the pattern once, and the pair is not offered again', () => {
  const g = fixture()
  g.play = { blown: {}, sown: [], firsts: { 'first-puff': 100 }, tally: {} }
  recordSightings(g, 'Sunleaf Meadow')
  g.reactions = ['drift']
  recordSightings(g, 'Willow Banks')
  const pair = readyPair(g)!
  assert.equal(pair.pattern, 'wind-carries')
  assert.equal(link(g, pair.pattern), true)
  assert.equal(link(g, pair.pattern), false)
  assert.deepEqual(g.linked, ['wind-carries'])
  assert.equal(readyPair(g), null)
  assert.equal(link(g, 'constructor' as never), false)
})

test('sightings and links survive a save and load, and damaged ones are dropped', () => {
  const g = fixture()
  g.team.push({ id: 'pip', level: 5, xp: 0, hp: 20, mastery: 0, battles: 0 })
  g.play = { blown: {}, sown: [], firsts: { 'first-puff': 100 }, tally: {} }
  g.reactions = ['drift']
  recordSightings(g, 'Sunleaf Meadow')
  link(g, 'wind-carries')
  const store = new Map<string, string>()
  const s = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) }
  assert.equal(saveGame(g, s), true)
  const back = loadGame(s)!
  assert.deepEqual(back.sightings, g.sightings)
  assert.deepEqual(back.linked, ['wind-carries'])
  // Damage: wrong pattern for a source, unknown field, unknown source, an inherited key, a duplicate.
  const bad = restoreSightings([
    { pattern: 'wind-carries', field: 'plants', source: 'first:first-puff', place: 'Here', t: 1 },
    { pattern: 'wind-carries', field: 'plants', source: 'first:first-puff', place: 'Again', t: 2 },
    { pattern: 'heavy-settles', field: 'plants', source: 'first:first-puff', place: 'Here', t: 1 },
    { pattern: 'wind-carries', field: 'air', source: 'reaction:drift', place: 'Here', t: -4 },
    { pattern: 'wind-carries', field: 'air', source: 'reaction:constructor', place: 'Here', t: 4 },
    { pattern: 'x', field: 'y', source: 'z', place: 'Here', t: 4 },
    null,
    7,
  ])
  assert.equal(bad.length, 1)
  assert.equal(bad[0].place, 'Here')
  assert.deepEqual(restoreLinked(['wind-carries', 'wind-carries', 'constructor', 5]), ['wind-carries'])
  assert.deepEqual(restoreSightings('nope'), [])
  // A save with junk in both fields still loads.
  const junk = JSON.parse(JSON.stringify(g)) as Game
  ;(junk as { sightings: unknown }).sightings = [{ pattern: 1 }]
  ;(junk as { linked: unknown }).linked = 'all'
  store.clear()
  assert.equal(saveGame(junk, s), true)
  const clean = loadGame(s)!
  assert.equal(clean.sightings, undefined)
  assert.equal(clean.linked, undefined)
})

test('a clock that shuts in the wet is not living where its needs are met, so it is never paired with a friend', () => {
  const g = fixture()
  g.play = { blown: {}, sown: [], firsts: { 'first-friend': 100 }, tally: {} }
  recordSightings(g, 'Sunleaf Meadow')
  g.play.firsts['first-damp'] = 400
  recordSightings(g, 'Willow Banks')
  assert.deepEqual(g.sightings!.map((s) => s.source), ['first:first-friend'])
  assert.equal(readyPair(g), null)
  // Three measured patterns stand on another cause than the one they sit by, so they are kept out as well.
  for (const id of ['cooler-ridge', 'fizzing-stone', 'thunder-distance']) assert.ok(UNPAIRED.has('living:' + id), id)
})

test('the same thing seen twice is not a pair: a dandelion seed is one thing in the meadow and by the river', () => {
  const g = fixture()
  g.play = { blown: {}, sown: [], firsts: { 'first-puff': 100 }, tally: {} }
  recordSightings(g, 'Sunleaf Meadow')
  g.play.firsts['first-far'] = 400
  recordSightings(g, 'Willow Banks')
  assert.equal(thingOf('first:first-puff'), thingOf('first:first-far'))
  assert.equal(readyPair(g), null, 'seeds and seeds')
  g.play.firsts['first-shake'] = 500
  recordSightings(g, 'Reed Pond')
  const pair = readyPair(g)!
  assert.equal(pair.pattern, 'wind-carries')
  assert.notEqual(thingOf(pair.a.source), thingOf(pair.b.source), 'seeds and leaves')
})

test('a story told to a kin is the thing it tells of, not a second thing', () => {
  assert.equal(thingOf('told:pip:steam'), thingOf('reaction:steam'))
  assert.notEqual(thingOf('reaction:drift'), thingOf('reaction:steam'))
  // The seeds a kin lets go in a show of its own are the dandelion seeds the child has blown.
  for (const id of ['show-downwind', 'show-lee']) assert.equal(thingOf('told:pip:' + id), thingOf('first:first-puff'), id)
  assert.equal(thingOf('told:pip:show-outside'), thingOf('show:show-outside'))
  assert.notEqual(thingOf('told:pip:show-outside'), thingOf('told:pip:show-lee'))
})

test('every wrong idea gets its own short reply, which tests the idea and does not hand over the answer', () => {
  const seen = new Set<string>()
  for (const p of PATTERN_KEYS)
    for (const c of choicesFor(p)) {
      if (c.right) {
        assert.equal(c.reply, '')
        continue
      }
      assert.ok(!seen.has(c.reply), 'its own words: ' + c.reply)
      seen.add(c.reply)
      const n = c.reply.split(/[.?!](?:\s|$)/).filter(Boolean).length
      assert.ok(n >= 1 && n <= 3 && c.reply.length > 20 && c.reply.length <= 170, c.reply)
      assert.ok(!c.reply.toLowerCase().includes(PATTERNS[p].name.toLowerCase()), 'gives it away: ' + c.reply)
      assert.doesNotMatch(c.reply, /not quite|wrong|does not fit|—/i)
    }
})

test('picking an idea: a wrong one replies and links nothing, the right one links', () => {
  const g = fixture()
  const c = choicesFor('wind-carries')
  const wrong = c.findIndex((x) => !x.right),
    right = c.findIndex((x) => x.right)
  assert.equal(tryPair(g, 'wind-carries', wrong).reply, c[wrong].reply)
  assert.equal(g.linked, undefined)
  assert.equal(tryPair(g, 'wind-carries', 9).right, false, 'no such idea')
  assert.equal(tryPair(g, 'wind-carries', right).right, true)
  assert.deepEqual(g.linked, ['wind-carries'])
})

// ---- Plain words in every prompt the player can see -----------------------------------------------------------------

const JARGON = ['ion', 'ions', 'equilibrium', 'mixture', 'mixtures', 'hoop', 'co-current', 'coordinates', 'rescaled', 'nash', 'payoff', 'payoffs', 'preconditioning', 'conditioning', 'osmosis', 'entropy', 'duality', 'catalysis', 'resonance', 'momentum']
const hasWord = (text: string, word: string) => new RegExp(`(^|[^a-z])${word}([^a-z]|$)`, 'i').test(text)

test('every teach-back prompt a player can see is plain: no banned jargon token, none of the known jargon words', () => {
  const triggers = [...listEdumonFeynmanTeachBackTriggers()]
  for (const id of companionIds)
    for (let i = 0; i < lessons[id].length; i++)
      triggers.push(getFeynmanTeachBackTriggerForEvent({ type: 'lesson_answered', companionId: id, lessonIndex: i, choiceIndex: lessons[id][i].answer })!)
  triggers.push(getFeynmanTeachBackTriggerForEvent({ type: 'battle_completed', participantIds: ['pip'] } as never)!)
  assert.ok(triggers.length >= 6)
  for (const t of triggers) {
    assert.ok(t.prompt.length > 20)
    for (const word of [...t.bannedJargonTokens, ...JARGON])
      assert.ok(!hasWord(t.prompt, word), `"${word}" in: ${t.prompt}`)
  }
  assert.ok(Object.keys(origins).length > 0)
})
