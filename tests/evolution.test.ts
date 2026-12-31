import test from 'node:test'
import assert from 'node:assert/strict'
import {
  awaitingEvolution,
  bindGame,
  companion,
  evolveReady,
  loadGame,
  markEvolutionSeen,
  newGame,
  nameOf,
  saveGame,
  shownEvolved,
  shownName,
  species,
  withoutEvolution,
  type Game,
  type Id,
} from '../src/game'
import { freshLiving } from '../src/living/state'
import { LORE } from '../src/curiosity/lore'
import {
  FLIPS,
  PLAN,
  formDuringChange,
  gatherPoints,
  hurried,
  landing,
  makeMotes,
  motePosition,
  phaseAt,
  zoomAt,
  ownStatic,
  shake,
} from '../src/ceremony'
import { surroundingsAt } from '../src/clash/surroundings'

const stores = new WeakMap<object, Map<string, string>>()
const store = () => {
  const m = new Map<string, string>()
  const s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }
  stores.set(s, m)
  return s
}
/** The one key a save was written under. */
const saveKeyOf = (s: object) => [...stores.get(s)!.keys()][0]
/** A game with these companions ready (three lessons and a pattern in each domain), evolved by the rules. */
function ready(...ids: Id[]): Game {
  const g = newGame()
  g.living = freshLiving(1)
  g.curiosity = { ...g.curiosity!, emerged: {} }
  for (const id of ids) {
    const m = companion(id)
    m.mastery = 3
    g.team.push(m)
    g.curiosity.emerged[id] = 0
    g.living.patterns.push(LORE[id].evolvePatterns[0])
  }
  g.lead = ids[0]
  evolveReady(g)
  return g
}

test('a companion that is ready stays in its old form and name until its evolution is watched', () => {
  const g = ready('dew', 'pip')
  const dew = g.team[0]
  assert.equal(nameOf(dew), 'Rainelle', 'the rules name')
  assert.equal(shownEvolved(dew, g), false)
  assert.equal(shownName(dew, g), 'Rillip')
  assert.equal(awaitingEvolution(g)?.id, 'dew', 'the lead goes first')
  assert.equal(markEvolutionSeen(g, 'dew'), true)
  assert.equal(markEvolutionSeen(g, 'dew'), false, 'once')
  assert.equal(shownEvolved(dew, g), true)
  assert.equal(shownName(dew, g), 'Rainelle')
  assert.equal(awaitingEvolution(g)?.id, 'pip')
  markEvolutionSeen(g, 'pip')
  assert.equal(awaitingEvolution(g), undefined)
})

test('a companion that has not evolved is never shown as evolved, and a bound game decides for pictures', () => {
  const g = newGame()
  const m = companion('pip')
  g.team.push(m)
  assert.equal(shownEvolved(m, g), false)
  assert.equal(shownEvolved({ id: 'pip' }, g), false, 'a bare id has no form')
  const r = ready('stone')
  bindGame(r)
  assert.equal(shownEvolved(r.team[0]), false)
  markEvolutionSeen(r, 'stone')
  assert.equal(shownEvolved(r.team[0]), true)
  bindGame(undefined)
  assert.equal(shownEvolved(r.team[0]), true, 'with no game bound the rules decide')
})

test('what has been watched is saved, and an unwatched evolution survives a reload', () => {
  const g = ready('dew', 'ember')
  markEvolutionSeen(g, 'ember')
  const s = store()
  assert.equal(saveGame(g, s), true)
  const back = loadGame(s)!
  assert.deepEqual(back.evolutionsSeen, ['ember'])
  assert.equal(awaitingEvolution(back)?.id, 'dew')
  assert.equal(shownEvolved(back.team.find((m) => m.id === 'dew')!, back), false)
})

test('an old save without the record counts every evolved companion as watched', () => {
  const g = ready('dew', 'ember')
  delete g.evolutionsSeen
  const s = store()
  saveGame(g, s)
  const back = loadGame(s)!
  assert.deepEqual([...back.evolutionsSeen!].sort(), ['dew', 'ember'])
  assert.equal(awaitingEvolution(back), undefined, 'no surprise replay')
})

test('a damaged record is restored strictly: only evolved companions on the team, each once', () => {
  const g = ready('dew')
  g.team.push(companion('volt'))
  const s = store()
  g.evolutionsSeen = ['dew', 'dew', 'volt', 'luna', 'nope' as Id]
  saveGame(g, s)
  assert.deepEqual(loadGame(s)!.evolutionsSeen, ['dew'], 'volt has not evolved, luna is not on the team')
  const raw = JSON.parse(s.getItem(saveKeyOf(s))!) as Record<string, unknown>
  raw.evolutionsSeen = 'dew'
  s.setItem(saveKeyOf(s), JSON.stringify(raw))
  assert.deepEqual(loadGame(s)!.evolutionsSeen, ['dew'], 'not a list: treated like an old save, so dew (evolved) counts as watched')
})

test('the rules sentence about a growth is kept out of messages so the surprise is for the ceremony', () => {
  assert.equal(withoutEvolution('Sun Sip learned! +6 XP. Spriglet evolved into Canopine!'), 'Sun Sip learned! +6 XP.')
  assert.equal(withoutEvolution('Victory! Rillip evolved into Rainelle! Sky crew restored 2 HP.'), 'Victory! Sky crew restored 2 HP.')
  assert.equal(withoutEvolution('Nothing here'), 'Nothing here')
})

test('the ceremony timeline: phases in order, taps hurry only after the first seconds', () => {
  for (const reduced of [false, true]) {
    const p = reduced ? PLAN.calm : PLAN.full
    assert.equal(phaseAt(0, reduced), 'focus')
    assert.equal(phaseAt(p.gather, reduced), 'gather')
    assert.equal(phaseAt(p.change, reduced), 'change')
    assert.equal(phaseAt(p.reveal, reduced), 'reveal')
    assert.equal(phaseAt(p.card, reduced), 'card')
  }
  assert.equal(phaseAt(PLAN.full.burst, false), 'burst')
  assert.ok(PLAN.full.card >= 7 && PLAN.full.card <= 9, 'about 7 to 9 seconds')
  assert.ok(PLAN.calm.card < PLAN.full.card, 'the calm version is shorter')
  assert.equal(hurried(1.5, false), 1.5, 'too early')
  assert.equal(hurried(2.1, false), PLAN.full.burst, 'skips to the burst')
  assert.equal(hurried(PLAN.full.burst + 0.2, false), PLAN.full.card, 'skips the reveal')
  assert.equal(hurried(PLAN.full.card + 1, false), PLAN.full.card + 1, 'the card is not skipped')
})

test('the change swaps old and new faster and faster, ending on the new outline', () => {
  assert.equal(formDuringChange(0), 'old')
  const gaps = FLIPS.slice(1).map((f, i) => f - FLIPS[i])
  assert.ok(gaps.every((g, i) => i === 0 || g <= gaps[i - 1] + 1e-9), 'each swap comes sooner')
  assert.ok(FLIPS.length % 2 === 1, 'an odd number of swaps...')
  assert.equal(formDuringChange(10), 'new', '...so the last outline before the burst is the new shape')
  assert.ok(FLIPS[FLIPS.length - 1] < PLAN.full.burst - PLAN.full.change)
})

test('the landing squashes and stretches, hops, and settles; calm and shake are off for reduced motion', () => {
  assert.deepEqual(landing(3, false), { sx: 1, sy: 1, dy: 0 })
  assert.ok(landing(0.2, false).sy > 1, 'stretched as it falls')
  assert.ok(landing(0.6, false).sy < 1, 'squashed when it lands')
  assert.ok(landing(1.35, false).dy < 0, 'a happy hop')
  assert.deepEqual(landing(0.6, true), { sx: 1, sy: 1, dy: 0 })
  assert.deepEqual(shake(PLAN.full.change + 1.5, true), { x: 0, y: 0 })
  const s = shake(PLAN.full.burst + 0.05, false)
  assert.ok(Math.abs(s.x) + Math.abs(s.y) > 0 && Math.abs(s.x) < 4 && Math.abs(s.y) < 4, 'a light shake')
  assert.deepEqual(shake(0.5, false), { x: 0, y: 0 })
})

test('the gathering light comes from what is really around the companion', () => {
  const spot = { x: 0, y: 0 }
  const rand = (() => {
    let n = 1
    return () => (n = (n * 16807) % 2147483647) / 2147483647
  })()
  const s = surroundingsAt({ x: 129, y: 0 }, 540, 7)
  const trees = [
    { x: 60, y: -20 },
    { x: -50, y: 30 },
  ]
  const rocks = [{ x: 40, y: 50 }]
  const leaves = gatherPoints('pip', spot, s, { trees, rocks }, rand)
  assert.deepEqual(leaves, trees.map((t) => ({ x: t.x, y: t.y - 34 })), 'leaves from the crowns of the nearest trees')
  assert.deepEqual(gatherPoints('stone', spot, s, { trees, rocks }, rand), rocks, 'pebbles from the nearest rock')
  // The Sun's beam: morning, Sun in the east-south-east, so the motes start on that side.
  const morning = { ...s, sky: { ...s.sky, sunElevation: 25, sunAzimuth: 90 } }
  const sun = gatherPoints('ember', spot, morning, { trees: [], rocks: [] }, rand)
  assert.ok(sun.length >= 8 && sun.every((p) => p.x > 100), 'sun motes slide in from the east')
  const dusk = { ...s, sky: { ...s.sky, sunElevation: -10 }, ground: { ...s.ground, nearRock: { x: 12, y: 9 } } }
  assert.deepEqual(gatherPoints('ember', spot, dusk, { trees: [], rocks: [] }, rand)[0], { x: 12, y: 9 }, 'at night they rise from the warm stone')
  const river = { ...s, water: { ...s.water, near: { x: 30, y: 10 }, distance: 20, kind: 'river' as const } }
  assert.ok(gatherPoints('dew', spot, river, { trees: [], rocks: [] }, rand).every((p) => Math.abs(p.x - 30) < 20), 'water threads from the river')
  const mill = { ...s, metal: { x: -40, y: 5 } }
  assert.deepEqual(gatherPoints('volt', spot, mill, { trees: [], rocks: [] }, rand)[0], { x: -40, y: 5 }, 'sparks from the iron')
  const night = { ...s, sky: { ...s.sky, night: true, moonUp: true, moonLit: 0.6, moonAzimuth: 180 } }
  assert.ok(gatherPoints('luna', spot, night, { trees: [], rocks: [] }, rand).length >= 12, 'star motes from the night sky')
  for (const id of Object.keys(species) as Id[])
    assert.ok(gatherPoints(id, spot, { ...s, plants: { ...s.plants, near: null }, water: { ...s.water, near: null, distance: Infinity }, ground: { ...s.ground, nearRock: null }, metal: null }, { trees: [], rocks: [] }, rand).length > 0, id + ' always has somewhere to come from')
})

test('motes start far, spiral in, and reach the middle; there are always some on screen while gathering', () => {
  const spot = { x: 100, y: 100 }
  const motes = makeMotes([{ x: 300, y: 100 }], spot, 40, 3)
  assert.equal(motes.length, 40)
  for (const m of motes) assert.ok(Math.hypot(m.x, m.y) <= 150.5, 'drawn from at most 150 away')
  const first = motes[0]
  assert.equal(motePosition(first, spot, first.start - 0.01), null, 'not before its turn')
  const a = motePosition(first, spot, first.start + 0.001)!
  const b = motePosition(first, spot, first.start + first.dur * 0.97)!
  assert.ok(Math.hypot(b.x - spot.x, b.y - spot.y) < Math.hypot(a.x - spot.x, a.y - spot.y) * 0.2, 'it closes in')
  for (const t of [2.5, 3.2, 3.8])
    assert.ok(motes.filter((m) => motePosition(m, spot, t)).length > 20, 'a steady stream')
  assert.deepEqual(makeMotes([{ x: 1, y: 1 }], spot, 10, 3), makeMotes([{ x: 1, y: 1 }], spot, 10, 3), 'the same every time')
})

test('the companion is drawn bigger for the ceremony, then eases back as the card opens', () => {
  assert.equal(zoomAt(0, false, 2), 1)
  assert.ok(zoomAt(2, false, 2) > 1.1 && zoomAt(2, false, 2) < 2, 'easing up during the gathering')
  assert.equal(zoomAt(PLAN.full.change, false, 2), 2)
  assert.equal(zoomAt(PLAN.full.reveal, false, 2), 2, 'held through the reveal')
  assert.equal(zoomAt(PLAN.full.card + 1, false, 2), 1, 'back to normal once the card is open')
  assert.equal(zoomAt(PLAN.full.change, false, 1.6), 1.6, 'a phone gets less')
})

test('a companion with no iron or storm near uses its own static, out from its feathers and back', () => {
  const s = surroundingsAt({ x: 129, y: 0 }, 540, 7)
  const own = { ...s, metal: null, sky: { ...s.sky, thunder: false } }
  assert.equal(ownStatic(own), true)
  assert.equal(ownStatic({ ...own, metal: { x: 1, y: 1 } }), false)
  const spot = { x: 0, y: 0 }
  const pts = gatherPoints('volt', spot, own, { trees: [], rocks: [] }, () => 0.5)
  assert.ok(pts.every((p) => Math.hypot(p.x, p.y + 17) < 90), 'they start close to the companion, not in the sky')
  const m = makeMotes(pts, spot, 20, 5, true)
  const c = { x: 0, y: -10 }
  const far = Math.max(...[0.2, 0.35, 0.5, 0.65].map((u) => Math.hypot(...[motePosition(m[0], c, m[0].start + u * m[0].dur)!].map((q) => [q.x - c.x, q.y - c.y]).flat() as [number, number])))
  const end = motePosition(m[0], c, m[0].start + m[0].dur * 0.999)!
  assert.ok(far > 25, 'swings out')
  assert.ok(Math.hypot(end.x - c.x, end.y - c.y) < 6, 'curls back in')
})

// ---- Evolution by understanding: explain two things to a kin and link a pattern ---------------------------------

/** A game with one kin that has done no lessons at all. */
function fresh(id: Id = 'pip'): Game {
  const g = newGame()
  g.living = freshLiving(1)
  g.curiosity = { ...g.curiosity!, emerged: { [id]: 0 } }
  g.team.push(companion(id))
  g.lead = id
  return g
}
const told = (g: Game, kin: string, id: string, t = 1) => {
  const list = ((g as { explained?: unknown[] }).explained ??= [])
  list.push({ kin, id, line: 'It went that way.', t })
}

test('a kin that has been told two different things, with one pattern linked, evolves with no lessons done', () => {
  const g = fresh()
  assert.equal(evolveReady(g).length, 0)
  told(g, 'pip', 'drift')
  told(g, 'pip', 'steam')
  assert.equal(evolveReady(g).length, 0, 'no pattern is linked yet')
  g.linked = ['wind-carries']
  const grown = evolveReady(g)
  assert.equal(grown.length, 1)
  const m = g.team[0]
  assert.equal(m.mastery, 3)
  assert.equal(m.evolved, true)
  assert.equal(nameOf(m), species.pip.evolution)
  assert.equal(shownEvolved(m, g), false, 'it still waits to be watched')
  assert.equal(evolveReady(g).length, 0, 'it only grows once')
})

test('understanding needs two different things told to this kin, and a linked pattern', () => {
  const g = fresh()
  g.linked = ['heavy-settles']
  told(g, 'pip', 'drift')
  told(g, 'pip', 'drift', 2)
  told(g, 'ember', 'steam')
  assert.equal(evolveReady(g).length, 0, 'the same thing twice, and a thing told to someone else, are one')
  told(g, 'pip', 'mud')
  assert.equal(evolveReady(g).length, 1)
})

test('two shows explained to one kin, and one link, are understanding too', () => {
  const g = fresh()
  told(g, 'pip', 'show-downwind')
  g.linked = ['wind-carries']
  assert.equal(evolveReady(g).length, 0, 'one show is one thing')
  told(g, 'pip', 'show-lee')
  assert.equal(evolveReady(g).length, 1)
  assert.equal(g.team[0].evolved, true)
  // The show ids come through a save, so the kin does not forget what it was told.
  const s = store()
  saveGame(g, s)
  assert.deepEqual((loadGame(s) as { explained?: { id: string }[] }).explained!.map((e) => e.id), ['show-downwind', 'show-lee'])
})

test('the slower way still works: three lessons and a pattern found in its domain', () => {
  const g = ready('dew')
  assert.equal(nameOf(g.team[0]), species.dew.evolution)
})

test('an evolution by understanding survives a save and a load, and stays unwatched until it is watched', () => {
  const g = fresh('ember')
  told(g, 'ember', 'spread')
  told(g, 'ember', 'wetStops')
  g.linked = ['fire-needs-three']
  evolveReady(g)
  const s = store()
  assert.equal(saveGame(g, s), true)
  const back = loadGame(s)!
  assert.equal(back.team[0].evolved, true)
  assert.equal(back.team[0].mastery, 3)
  assert.deepEqual(back.linked, ['fire-needs-three'])
  assert.deepEqual(awaitingEvolution(back)?.id, 'ember')
  assert.equal(markEvolutionSeen(back, 'ember'), true)
})
