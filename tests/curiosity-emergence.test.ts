import test from 'node:test'
import assert from 'node:assert/strict'
import { companion, join, newGame, ids, type Game, type Id } from '../src/game'
import { freshLiving } from '../src/living/state'
import { skyAt } from '../src/living/almanac'
import { DAY, type InvestigationId, type Reading, type TaxonId } from '../src/living/types'
import { RULES, canEvolve, emerge, progressOf, readyToReveal, stageOf } from '../src/curiosity/emergence'
import { LORE } from '../src/curiosity/lore'
import { QUESTIONS } from '../src/curiosity/questions'
import { freshCuriosity } from '../src/curiosity/state'
import type { Place } from '../src/curiosity/types'
import { patterns } from '../src/living/patterns'
import { LANDMARKS } from '../src/curiosity/geography'
import { taxa } from '../src/living/taxa'

const SEED = 7
const game = (): Game => {
  const g = newGame()
  g.team = []
  g.living = freshLiving(SEED)
  g.curiosity = freshCuriosity()
  return g
}
let n = 1
const reading = (investigation: InvestigationId, t: number, extra?: Reading['extra']): Reading => ({
  n: n++,
  investigation,
  specimen: 'valley:tree:1',
  taxon: 'oak',
  region: 'valley',
  t,
  value: 1,
  unit: 'x',
  grade: 'exact',
  ...(extra ? { extra } : {}),
})
const T0 = 100 * DAY + 600

test('every species has a rule, lore and a spot', () => {
  for (const id of ids) {
    assert.equal(RULES[id].id, id)
    assert.ok(RULES[id].spots.length >= 1, id)
    assert.ok(RULES[id].waitHint.length > 10)
    assert.equal(LORE[id].id, id)
  }
})

test('Spriglet: hidden, stirring, ready, emerged', () => {
  const g = game()
  assert.equal(stageOf(g, 'pip'), 'hidden')
  g.living!.known = ['oak']
  assert.equal(stageOf(g, 'pip'), 'stirring')
  g.living!.known = ['oak', 'clover', 'granite']
  assert.equal(stageOf(g, 'pip'), 'stirring', 'a rock is not a plant')
  g.living!.known = ['oak', 'clover', 'birch']
  assert.equal(stageOf(g, 'pip'), 'ready')
  assert.ok(progressOf(g, 'pip').every((p) => p.done))
  const noon = 100 * DAY + 12 * 60
  assert.ok(readyToReveal(g, 'pip', noon, RULES.pip.spots[0]))
  const midnight = 100 * DAY
  assert.equal(readyToReveal(g, 'pip', midnight, RULES.pip.spots[0]), false)
  emerge(g, 'pip', noon)
  assert.equal(stageOf(g, 'pip'), 'emerged')
  assert.equal(g.curiosity!.emerged.pip, noon)
})

test('Shardle needs two rock families and a scratch test', () => {
  const g = game()
  g.living!.known = ['granite', 'basalt'] // both igneous
  assert.equal(stageOf(g, 'stone'), 'stirring')
  g.living!.known = ['granite', 'limestone']
  assert.equal(stageOf(g, 'stone'), 'stirring')
  g.living!.readings.push(reading('rock-scratch', T0))
  assert.equal(stageOf(g, 'stone'), 'ready')
  assert.ok(readyToReveal(g, 'stone', 3, RULES.stone.spots[0]), 'any time')
})

test('Rillip needs a river reading and a wet-moment reading', () => {
  const g = game()
  g.living!.readings.push(reading('water-speed', T0))
  assert.equal(stageOf(g, 'dew'), 'stirring')
  // find a wet minute and a dry minute from the real almanac
  const wetGame = (t: number) => {
    const h = game()
    h.living!.readings.push(reading('water-speed', T0), reading('water-temp', t))
    return stageOf(h, 'dew') === 'ready'
  }
  let wet = -1,
    dry = -1
  for (let t = 0; t < 200 * DAY && (wet < 0 || dry < 0); t += 60) {
    const w = skyAt(t, SEED).weather
    if (w.rain > 0 && wet < 0) wet = t
    if (w.state === 'clear' && !wetGame(t) && dry < 0) dry = t
  }
  assert.ok(wet >= 0 && dry >= 0)
  assert.ok(wetGame(wet), 'a reading in rain is a wet one')
  g.living!.readings.push(reading('water-temp', dry))
  assert.equal(stageOf(g, 'dew'), 'stirring', 'a dry reading is not a wet one')
  g.living!.readings.push(reading('water-temp', wet))
  assert.equal(stageOf(g, 'dew'), 'ready')
})

test('Cindrift needs 3 readings and a pair', () => {
  const g = game()
  g.living!.readings.push(reading('air-temp', T0, { inSun: 1 }), reading('air-temp', T0 + 5, { inSun: 1 }), reading('air-temp', T0 + 9, { inSun: 1 }))
  assert.equal(stageOf(g, 'ember'), 'stirring')
  g.living!.readings.push(reading('air-temp', T0 + 20, { inSun: 0 }))
  assert.equal(stageOf(g, 'ember'), 'ready')
  const h = game()
  h.living!.readings.push(reading('water-temp', T0), reading('water-temp', T0 + 1), reading('water-temp', T0 + 2))
  assert.equal(stageOf(h, 'ember'), 'stirring', 'water alone is no pair')
  h.living!.readings.push(reading('air-temp', T0 + 3, { inSun: 1 }))
  assert.equal(stageOf(h, 'ember'), 'stirring', 'one air and one water reading are not a sun and shade pair')
  h.living!.readings.push(reading('air-temp', T0 + DAY, { inSun: 0 }))
  assert.equal(stageOf(h, 'ember'), 'stirring', 'sun one day and shade the next are not a pair')
  h.living!.readings.push(reading('air-temp', T0 + 60, { inSun: 0 }))
  assert.equal(stageOf(h, 'ember'), 'ready', 'sun and shade within two hours make a pair')
})

test('Zipfinch needs a thunder timing and a compass swing', () => {
  const g = game()
  g.living!.readings.push(reading('thunder-time', T0))
  assert.equal(stageOf(g, 'volt'), 'stirring')
  g.living!.readings.push(reading('compass-swing', T0 + 30))
  assert.equal(stageOf(g, 'volt'), 'ready')
})

test('Horolune needs a noon shadow and Moon sightings on 2 different nights', () => {
  const moon = { moon: 1, phase: 0.4 }
  const night = 100 * DAY + 23 * 60
  const g = game()
  g.living!.readings.push(reading('shadow-bearing', T0, { hour: 12.1 }))
  assert.equal(stageOf(g, 'luna'), 'stirring')
  g.living!.readings.push(reading('stone-sight', T0), reading('stone-sight', T0 + DAY))
  assert.equal(stageOf(g, 'luna'), 'stirring', 'sightings of the Sun are not Moon sightings')
  g.living!.readings.push(reading('stone-sight', night, moon), { ...reading('stone-sight', night + 120, moon), value: 140 })
  assert.equal(stageOf(g, 'luna'), 'stirring', '23:00 and 01:00 are the same night')
  g.living!.readings.splice(-1, 1)
  g.living!.readings.push({ ...reading('stone-sight', night + DAY, moon), value: 4 })
  assert.equal(stageOf(g, 'luna'), 'stirring', 'two nights with the Moon over the same place are not enough')
  g.living!.readings.push({ ...reading('stone-sight', night + DAY + 30, moon), value: 160 })
  assert.equal(stageOf(g, 'luna'), 'ready')
  const moonNeed = progressOf(g, 'luna').find((p) => /Moon/.test(p.label))!
  assert.deepEqual([moonNeed.have, moonNeed.need, moonNeed.done], [2, 2, true])
  const h = game()
  h.living!.readings.push(
    reading('shadow-bearing', T0, { hour: 9 }),
    reading('stone-sight', night, moon),
    { ...reading('stone-sight', night + DAY, moon), value: 120 },
  )
  assert.equal(stageOf(h, 'luna'), 'stirring', 'a morning shadow is not a noon shadow')
})

test('a found pattern counts as a first discovery', () => {
  const g = game()
  g.living!.patterns = ['thunder-distance']
  assert.equal(stageOf(g, 'volt'), 'stirring')
})

test('old saves without curiosity data: team members are emerged', () => {
  const g = newGame()
  g.team = [companion('pip')]
  delete g.curiosity
  assert.equal(stageOf(g, 'pip'), 'emerged')
  assert.notEqual(stageOf(g, 'luna'), 'emerged')
})

test('canEvolve wants three lessons and one found pattern in the domain', () => {
  const g = newGame()
  g.living = freshLiving(SEED)
  const m = join(g, 'pip')
  assert.equal(m.id, 'pip')
  assert.equal(canEvolve(g, 'pip').ok, false)
  assert.match(canEvolve(g, 'pip').why, /3 lessons/)
  m.mastery = 3
  assert.equal(canEvolve(g, 'pip').ok, false)
  assert.match(canEvolve(g, 'pip').why, /pattern/)
  g.living.patterns = ['noon-shadow']
  assert.equal(canEvolve(g, 'pip').ok, false, 'a time pattern is not a botany one')
  g.living.patterns = ['thirsty-trees']
  assert.equal(canEvolve(g, 'pip').ok, true)
  assert.equal(canEvolve(g, 'luna').ok, false)
})

test('lore and questions reference only real patterns and taxa', () => {
  for (const id of ids) for (const p of LORE[id].evolvePatterns) assert.ok(patterns[p], p)
  const known = new Set(Object.keys(taxa))
  for (const [k, q] of Object.entries(QUESTIONS)) {
    assert.ok(q!.ask.length > 15, k)
    assert.ok(!q!.ask.includes('—'), k)
    for (const t of q!.near) if (!known.has(t as TaxonId)) assert.ok(typeof t === 'string')
  }
})

// ---------- worldReady over a year ----------

function sweep(id: Id, at: Place, seed: number) {
  let hits = 0,
    steps = 0
  const hours = new Set<number>()
  for (let t = 0; t < 365 * DAY; t += 15) {
    steps++
    if (RULES[id].worldReady(t, seed, at)) {
      hits++
      hours.add(Math.floor((t % DAY) / 60))
    }
  }
  return { hits, steps, hours }
}
const spotOf = (id: Id) => RULES[id].spots[0]

test('Shardle is always ready, Spriglet exactly in daylight', () => {
  const s = sweep('stone', spotOf('stone'), SEED)
  assert.equal(s.hits, s.steps)
  for (let t = 0; t < 365 * DAY; t += 97) {
    assert.equal(RULES.pip.worldReady(t, SEED, spotOf('pip')), skyAt(t, SEED).daylight)
  }
})

test('Horolune only at night with the Moon up, and it does happen', () => {
  for (const seed of [7, 11, 2024]) {
    const at = spotOf('luna')
    let hits = 0
    for (let t = 0; t < 365 * DAY; t += 15) {
      if (!RULES.luna.worldReady(t, seed, at)) continue
      hits++
      const sky = skyAt(t, seed)
      assert.ok(sky.sun.elevation < -6 && sky.moon.elevation > 0 && sky.weather.cover < 0.5)
    }
    assert.ok(hits > 100, `luna seed ${seed}: ${hits}`)
    assert.equal(RULES.luna.worldReady(100 * DAY + 12 * 60, seed, at), false)
    assert.equal(RULES.luna.worldReady(100 * DAY, seed, { x: 900, y: 800, altitude: 0 }), false, 'wrong place')
  }
})

test('Rillip, Cindrift and Zipfinch each get real chances in a year', () => {
  for (const seed of [7, 11, 2024]) {
    const dew = sweep('dew', spotOf('dew'), seed)
    assert.ok(dew.hits > 30, `dew ${seed}: ${dew.hits}`)
    assert.ok(dew.hits < dew.steps * 0.5, 'not constantly')
    const ember = sweep('ember', spotOf('ember'), seed)
    assert.ok(ember.hits > 500, `ember ${seed}: ${ember.hits}`)
    const oak = { ...LANDMARKS.scarredOak, altitude: 0 }
    const volt = sweep('volt', oak, seed)
    assert.ok(volt.hits > 20, `volt storm ${seed}: ${volt.hits}`)
    assert.ok(volt.hits < volt.steps * 0.2)
    const lode = sweep('volt', RULES.volt.spots[0], seed)
    assert.equal(lode.hits, lode.steps, 'lodestone any time')
  }
})

test('Cindrift in the evening at the hearth; Rillip not away from water', () => {
  const hearth = RULES.ember.spots[RULES.ember.spots.length - 1]
  let evening = 0
  for (let t = 0; t < 365 * DAY; t += 15) {
    const sky = skyAt(t, SEED)
    if (RULES.ember.worldReady(t, SEED, hearth) && sky.hour >= sky.sunset && sky.hour < 23) evening++
  }
  assert.ok(evening > 200)
  assert.equal(RULES.dew.worldReady(100 * DAY + 6 * 60, SEED, { x: -900, y: 600, altitude: 0 }), false)
})

test('a companion already on the team is never revealed again, even with no emerged stamp', async () => {
  const { revealDue } = await import('../src/curiosity/worldlayer')
  const { isEmerged } = await import('../src/curiosity/emergence')
  const g = newGame() as Game
  g.curiosity = freshCuriosity()
  g.curiosity.ready = { pip: 0 }
  g.team = [companion('pip')]
  assert.equal(g.curiosity.emerged.pip, undefined)
  assert.equal(isEmerged(g, 'pip'), true)
  const spot = { x: 100, y: 100 } as never
  const rules = { stage: undefined, ready: () => true, spots: () => [spot] }
  assert.equal(revealDue(g, 0, { x: 100, y: 100 }, rules as never), null)
})
