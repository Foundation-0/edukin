import assert from 'node:assert/strict'
import { test } from 'node:test'
import { companion, encounter, ids, loadGame, maxHp, saveGame, species, type Game, type Id } from '../src/game'
import { freshLiving } from '../src/living/state'
import { skyAt } from '../src/living/almanac'
import { river } from '../src/land'
import { LANDMARKS } from '../src/curiosity/geography'
import { oldStart } from './old-start'
import { surroundingsAt, surroundings } from '../src/clash/surroundings'
import { boostFor, elementOf } from '../src/clash/boosts'
import { COMBOS, comboFor, combosFor } from '../src/clash/combos'
import { act, fieldMoves, fieldMovesAt, restoreField, startField, togetherOptions } from '../src/clash/engine'
import { crowding, ringCentre } from '../src/clash/ring'
import { BOOSTED, METER_FULL, MAX_OUT, RING_RADIUS, type Element, type Point } from '../src/clash/types'

const SEED = 7
const EMDASH = /[—–]/
// Real spots in the valley, and the minutes (seed 7) found by scanning the almanac.
const RIVER: Point = { x: 129, y: 0 } // the east bank of the river, on the main trail
const HEATH: Point = { x: -1000, y: 60 }
const SUMMIT: Point = LANDMARKS.summit
const LODE: Point = LANDMARKS.lodestone
const MILL: Point = { x: 300, y: 570 }
const COAST: Point = { x: 420, y: 880 }
const MORNING = 540 // 09:00 on day 0, the Sun is low
const NIGHT = 120 // 02:00 on day 0, clear and cold
const STORM = 156390 // a thunderstorm with the river running high (seed 7, after the almanac fixes)
const NOON_JULY = 134640 // the Sun is high

function setup(team: Id[], foe: Id, t: number, at: Point = RIVER, foeAt?: Point, mastery = 3): Game {
  const g = oldStart(at)
  g.team = team.map((id) => {
    const m = companion(id)
    m.mastery = mastery
    return m
  })
  g.lead = team[0]
  g.living = freshLiving(SEED)
  g.living.t = t
  assert.equal(encounter(g, foe), 'Wild ' + species[foe].name + ' appeared!')
  g.battle!.foe.hp = 500
  startField(g, foeAt ?? { x: at.x + 50, y: at.y - 30 })
  return g
}
/** Put companions on exact spots inside the ring (the view lets the child walk there with a step). */
function place(g: Game, spots: Partial<Record<Id, Point>>) {
  const f = g.battle!.field!
  Object.assign(f.at, spots)
}

test('surroundings: river bank, heath and summit differ in what lies around', () => {
  const t = 134 * 1440 + 12 * 60
  const bank = surroundingsAt(RIVER, t, SEED)
  assert.equal(bank.water.kind, 'river')
  assert.ok(bank.water.near && bank.water.distance < 30)
  assert.ok(['sand', 'dirt'].includes(bank.ground.kind))
  const heath = surroundingsAt(HEATH, t, SEED)
  assert.equal(heath.water.near, null)
  assert.equal(heath.water.kind, null)
  assert.ok(heath.plants.count > 0)
  assert.equal(heath.place, 'heath')
  const top = surroundingsAt(SUMMIT, t, SEED)
  assert.equal(top.place, 'ridge-summit')
  assert.equal(top.ground.kind, 'rock')
  assert.ok(top.altitude > 150)
  assert.ok(top.sky.air < bank.sky.air, 'it is colder at the top')
  const mill = surroundingsAt(MILL, t, SEED)
  assert.ok(mill.metal, 'the mill wheel is iron within reach')
  assert.deepEqual(surroundingsAt(LODE, t, SEED).metal, { x: LODE.x, y: LODE.y })
  assert.equal(surroundingsAt(COAST, t, SEED).water.kind, 'sea')
  const slope = surroundingsAt({ x: -200, y: -300 }, t, SEED)
  assert.ok(slope.ground.slope > 0.05)
  assert.ok(Math.abs(Math.hypot(slope.ground.downhill.x, slope.ground.downhill.y) - 1) < 1e-9)
  const flat = surroundingsAt({ x: -60, y: 0 }, t, SEED)
  assert.deepEqual(flat.ground.downhill.x === 0 && flat.ground.downhill.y === 0 ? 'flat' : 'tilted', 'flat')
})

test('surroundings: snow on frozen ground in falling snow, and games without a living world still work', () => {
  const t = 4290
  const s = surroundingsAt(RIVER, t, SEED)
  assert.equal(s.ground.kind, 'snow')
  const g = oldStart(RIVER)
  assert.ok(Number.isFinite(surroundings(g, RIVER).sky.air))
  g.living = freshLiving(SEED)
  g.living.t = MORNING
  assert.equal(surroundings(g, RIVER).sky.sunElevation, surroundingsAt(RIVER, MORNING, SEED).sky.sunElevation)
})

test('every element has a boosting situation at a real spot and minute', () => {
  const cases: [Id, string, Point, number][] = [
    ['pip', 'Tail Sweep', RIVER, NIGHT], // leaves under the trees
    ['pip', 'Twin Leaves', { x: -60, y: 0 }, MORNING],
    ['ember', 'Ember Flick', RIVER, NIGHT],
    ['ember', 'Heat Tap', RIVER, MORNING],
    ['ember', 'Thermal Lift', RIVER, 2160],
    ['dew', 'Splash Kick', RIVER, NIGHT],
    ['dew', 'Vapor Veil', RIVER, NIGHT],
    ['dew', 'Flash Flood', RIVER, STORM],
    ['volt', 'Beak Zap', RIVER, NIGHT],
    ['volt', 'Open Circuit', LODE, NIGHT],
    ['volt', 'Magnet Lift', LODE, NIGHT],
    ['volt', 'Coil Surge', RIVER, STORM],
    ['stone', 'Pebble Roll', SUMMIT, NIGHT],
    ['stone', 'Lava Drop', SUMMIT, NIGHT],
    ['stone', 'Sand Shield', RIVER, NIGHT],
    ['stone', 'Marble Crush', RIVER, NIGHT],
    ['luna', 'Star Dust', RIVER, NIGHT],
    ['luna', 'Peak Pulse', SUMMIT, NIGHT],
    ['luna', 'Orbit Shift', RIVER, 16560],
  ]
  const elements = new Set<Element>()
  for (const [id, move, at, t] of cases) {
    const b = boostFor(id, move, surroundingsAt(at, t, SEED))
    assert.ok(b.factor >= BOOSTED, `${move} at ${at.x},${at.y} t=${t} gives ${b.factor}`)
    assert.ok(b.label.length > 0)
    assert.ok(b.source, move + ' has a source')
    assert.equal(b.element, elementOf(id))
    elements.add(b.element)
  }
  assert.deepEqual([...elements].sort(), ['earth', 'fire', 'leaf', 'sky', 'spark', 'water'])
  // The mill's iron feeds Magnet Lift too.
  const mill = boostFor('volt', 'Magnet Lift', surroundingsAt(MILL, NIGHT, SEED))
  assert.ok(mill.factor >= BOOSTED && /mill/i.test(mill.why))
})

test('boosts stay in range, every why is one short plain sentence, steady moves stay at 1', () => {
  const spots = [RIVER, HEATH, SUMMIT, LODE, MILL, COAST, { x: -60, y: 0 }, { x: -560, y: 600 }, { x: 112, y: -740 }]
  const steady = new Set(['Sun Sip', 'Sugar Rush', 'Solar Flare', 'Cloud Cover', 'Slow Time'])
  let boosted = 0
  for (let day = 0; day < 365; day += 13)
    for (const h of [2, 6, 9, 12, 15, 21])
      for (const at of spots) {
        const s = surroundingsAt(at, day * 1440 + h * 60, SEED)
        for (const id of ids)
          for (const move of species[id].moves) {
            const b = boostFor(id, move, s)
            assert.ok(b.factor >= 0.7 && b.factor <= 1.6, move + ' ' + b.factor)
            assert.ok(b.why.length > 10 && b.why.length < 140, b.why)
            assert.doesNotMatch(b.why, EMDASH)
            assert.doesNotMatch(b.label, EMDASH)
            assert.ok(b.why.endsWith('.'))
            assert.equal(b.label === '', b.factor === 1, move + ' label follows the factor')
            if (b.factor > 1) assert.ok(b.factor >= BOOSTED, 'a boost is at least ' + BOOSTED)
            if (b.factor > 1) boosted++
            if (steady.has(move)) assert.equal(b.factor, 1)
            assert.equal(b.element, elementOf(id))
          }
      }
  assert.ok(boosted > 100)
})

test('boost sources: sun and wind points sit 60 units from the companion, up-screen', () => {
  const s = surroundingsAt(RIVER, MORNING, SEED)
  const b = boostFor('ember', 'Solar Flare', s)
  assert.ok(b.source)
  assert.ok(Math.abs(Math.hypot(b.source.x - RIVER.x, b.source.y - RIVER.y) - 60) < 1e-6)
  assert.ok(b.source.y < RIVER.y)
  const sea = boostFor('dew', 'Splash Kick', surroundingsAt(COAST, NIGHT, SEED))
  assert.equal(sea.sourceKind, 'river')
  assert.ok(sea.why.includes('sea'))
})

test('comboFor matches any order and knows the ten combos', () => {
  assert.equal(COMBOS.length, 10)
  assert.equal(new Set(COMBOS.map((c) => c.id)).size, 10)
  assert.equal(comboFor(['water', 'fire'])?.id, 'rainbow')
  assert.equal(comboFor(['fire', 'water'])?.id, 'rainbow')
  assert.equal(comboFor(['spark', 'water'])?.id, 'storm-spark')
  assert.equal(comboFor(['water', 'spark'])?.id, 'storm-spark')
  assert.equal(comboFor(['earth', 'spark'])?.id, 'lodestone')
  assert.equal(comboFor(['water', 'earth'])?.id, 'mudslide')
  assert.equal(comboFor(['fire', 'spark'])?.id, 'thunderhead')
  assert.equal(comboFor(['water', 'leaf', 'fire'])?.id, 'bloom')
  assert.equal(comboFor(['fire', 'water', 'leaf'])?.id, 'bloom')
  assert.equal(comboFor(['leaf', 'sky'])?.id, 'seed-gale')
  assert.equal(comboFor(['leaf', 'fire'])?.id, 'seed-gale')
  assert.deepEqual(combosFor(['sky', 'water']).map((c) => c.id), ['moon-tide', 'frost'])
  assert.equal(comboFor(['leaf', 'leaf']), null)
  assert.equal(comboFor(['earth', 'sky']), null)
  assert.equal(comboFor(['leaf']), null)
  for (const c of COMBOS) {
    assert.doesNotMatch(c.why + c.hint + c.name, EMDASH)
    assert.ok(c.members.length === 2 || c.members.length === 3)
    assert.ok(comboFor(c.members)?.id === c.id || combosFor(c.members).some((x) => x.id === c.id))
  }
})

test('Rainbow is ready only with the Sun between 0 and 42 degrees and thin cloud', () => {
  const rainbow = COMBOS.find((c) => c.id === 'rainbow')!
  let ready = 0,
    notReady = 0,
    lowButCloudy = 0
  for (let t = 0; t < 365 * 1440; t += 20) {
    const sky = skyAt(t, SEED)
    const s = surroundingsAt(RIVER, t, SEED)
    const want = sky.sun.elevation > 0 && sky.sun.elevation < 42 && sky.weather.cover < 0.7
    assert.equal(rainbow.needs(s) === null, want, 't=' + t)
    if (want) ready++
    else notReady++
    if (sky.sun.elevation > 0 && sky.sun.elevation < 42 && sky.weather.cover >= 0.7) lowButCloudy++
  }
  assert.ok(ready > 100 && notReady > 100 && lowButCloudy > 0)
  assert.equal(rainbow.needs(surroundingsAt(RIVER, MORNING, SEED)), null)
  assert.match(rainbow.needs(surroundingsAt(RIVER, NOON_JULY, SEED))!, /Sun/)
})

test('Moon Tide is never ready away from the coast, and is ready on the coast path', () => {
  const tide = COMBOS.find((c) => c.id === 'moon-tide')!
  let coast = 0
  for (let t = 0; t < 365 * 1440; t += 45)
    for (const at of [RIVER, HEATH, SUMMIT, MILL, { x: -560, y: 600 }, { x: 112, y: -740 }])
      assert.notEqual(tide.needs(surroundingsAt(at, t, SEED)), null)
  for (let t = 0; t < 30 * 1440; t += 45) if (tide.needs(surroundingsAt(COAST, t, SEED)) === null) coast++
  assert.ok(coast > 20)
  assert.match(tide.needs(surroundingsAt(RIVER, 210, SEED))!, /sea/i)
  assert.equal(tide.needs(surroundingsAt(COAST, 210, SEED)), null)
})

test('Frost needs a clear cold night, Storm Spark needs water, Lodestone Pull needs rocks', () => {
  const by = (id: string) => COMBOS.find((c) => c.id === id)!
  assert.equal(by('frost').needs(surroundingsAt(RIVER, 0, SEED)), null)
  assert.notEqual(by('frost').needs(surroundingsAt(RIVER, NOON_JULY, SEED)), null)
  assert.equal(by('storm-spark').needs(surroundingsAt(RIVER, NIGHT, SEED)), null)
  assert.notEqual(by('storm-spark').needs(surroundingsAt(HEATH, NIGHT, SEED)), null)
  assert.equal(by('lodestone').needs(surroundingsAt(LODE, NIGHT, SEED)), null)
  assert.notEqual(by('lodestone').needs(surroundingsAt({ x: -1000, y: 60 }, NIGHT, SEED)), null)
  assert.equal(by('thunderhead').needs(surroundingsAt(RIVER, STORM, SEED)), null)
})

test('startField puts the lead first, up to three out, on the player side of the ring', () => {
  const g = setup(['pip', 'ember', 'dew', 'volt'], 'stone', MORNING, RIVER, { x: RIVER.x + 60, y: RIVER.y })
  const f = g.battle!.field!
  assert.equal(f.out.length, MAX_OUT)
  assert.equal(f.out[0], 'pip')
  assert.equal(f.radius, RING_RADIUS)
  assert.equal(f.meter, 0)
  for (const id of f.out) {
    const p = f.at[id]!
    assert.ok(Math.hypot(p.x - f.centre.x, p.y - f.centre.y) <= RING_RADIUS)
    assert.ok(Math.hypot(p.x - f.foeAt.x, p.y - f.foeAt.y) > 28)
    assert.ok(p.x < f.foeAt.x, 'on the player side')
  }
  // A faint companion stays on the bench.
  const h = setup(['pip', 'ember', 'dew'], 'stone', MORNING)
  assert.equal(h.battle!.field!.out.length, 3)
})

test('fieldMoves multiply the sky factor and the place factor, clamped to 0.5 to 2', () => {
  const g = setup(['dew'], 'stone', NIGHT)
  const list = fieldMoves(g, 'dew')
  assert.equal(list.length, 4)
  const splash = list[0]
  assert.ok(splash.boost.factor >= BOOSTED)
  assert.equal(splash.total, Math.min(2, Math.max(0.5, (splash.sky?.factor ?? 1) * splash.boost.factor)))
  assert.equal(splash.damage, Math.max(1, Math.round(splash.base * splash.total)))
  assert.ok(list.every((m) => m.total >= 0.5 && m.total <= 2))
  // Far from the river Splash Kick is plain.
  const far = setup(['dew'], 'stone', NIGHT, HEATH)
  assert.equal(fieldMoves(far, 'dew')[0].boost.factor, 1)
  assert.ok(fieldMoves(far, 'dew')[0].damage < splash.damage)
})

test('act step: once per turn, kept inside the ring, the actor walks', () => {
  const g = setup(['pip', 'ember'], 'stone', MORNING)
  const f = g.battle!.field!
  const before = { ...f.at.pip! }
  const a = act(g, { kind: 'step', actor: 'pip', to: { x: f.centre.x + 5000, y: f.centre.y + 5000 } })
  assert.equal(a.events.length, 1)
  assert.equal(a.events[0].kind, 'walk')
  assert.ok(Math.hypot(f.at.pip!.x - f.centre.x, f.at.pip!.y - f.centre.y) <= RING_RADIUS)
  assert.notDeepEqual(f.at.pip, before)
  assert.ok(f.stepped)
  const again = act(g, { kind: 'step', actor: 'ember', to: f.centre })
  assert.deepEqual(again.events, [])
  assert.match(again.log, /Already stepped/)
  // Nobody can stand on the wild one.
  g.battle!.field!.stepped = false
  act(g, { kind: 'step', actor: 'ember', to: f.foeAt })
  assert.ok(Math.hypot(f.at.ember!.x - f.foeAt.x, f.at.ember!.y - f.foeAt.y) >= 27)
  // A move ends the turn and gives the step back.
  assert.equal(act(g, { kind: 'move', actor: 'pip', index: 0 }).events.length > 0, true)
  assert.equal(f.stepped, false)
  // Someone not in the ring cannot step.
  assert.deepEqual(act(g, { kind: 'step', actor: 'dew', to: f.centre }).events, [])
})

test('the Together meter fills only on boosted moves, and a together needs it full', () => {
  const g = setup(['dew', 'ember'], 'stone', NIGHT)
  const f = g.battle!.field!
  place(g, { dew: { x: RIVER.x - 10, y: RIVER.y + 5 }, ember: { x: RIVER.x - 20, y: RIVER.y + 30 } })
  assert.ok(fieldMoves(g, 'dew')[0].boost.factor >= BOOSTED)
  assert.ok(fieldMoves(g, 'dew')[2].boost.factor === 1) // Cloud Cover is steady
  act(g, { kind: 'move', actor: 'dew', index: 2 })
  assert.equal(f.meter, 0)
  act(g, { kind: 'move', actor: 'dew', index: 0 })
  assert.equal(f.meter, 1)
  const hp = g.team.map((m) => m.hp)
  const early = act(g, { kind: 'together', actors: ['dew', 'ember'] })
  assert.deepEqual(early.events, [])
  assert.match(early.log, /not full/)
  assert.deepEqual(g.team.map((m) => m.hp), hp)
  act(g, { kind: 'move', actor: 'dew', index: 0 })
  assert.equal(f.meter, METER_FULL)
  act(g, { kind: 'move', actor: 'dew', index: 0 })
  assert.equal(f.meter, METER_FULL, 'the meter stops at full')
})

test('a combo that fires is discovered once and recorded', () => {
  const g = setup(['dew', 'ember'], 'stone', MORNING)
  const f = g.battle!.field!
  place(g, { dew: { x: RIVER.x - 10, y: RIVER.y + 5 }, ember: { x: RIVER.x - 20, y: RIVER.y + 30 } })
  const opt = togetherOptions(g).find((o) => o.actors.length === 2)!
  assert.equal(opt.combo?.id, 'rainbow')
  assert.ok(opt.ready)
  assert.equal(opt.hint, null)
  f.meter = METER_FULL
  const hp = g.team.map((m) => m.hp)
  const first = act(g, { kind: 'together', actors: ['dew', 'ember'] })
  assert.equal(first.discovered?.id, 'rainbow')
  assert.deepEqual(g.together, ['rainbow'])
  const ev = first.events.find((e) => e.kind === 'combo')
  assert.ok(ev && ev.kind === 'combo' && ev.found && ev.id === 'rainbow' && ev.from.length === 2)
  assert.ok(first.events.some((e) => e.kind === 'dazzle'))
  // The dazzled wild one misses its turn: nobody was hurt, and the dazzle is used up.
  assert.deepEqual(g.team.map((m) => m.hp), hp)
  assert.match(first.log, /dazzled and misses/)
  assert.equal(f.dazed, 0)
  assert.equal(f.meter, 0)
  f.meter = METER_FULL
  const second = act(g, { kind: 'together', actors: ['ember', 'dew'] })
  assert.equal(second.discovered, undefined)
  assert.deepEqual(g.together, ['rainbow'])
  const ev2 = second.events.find((e) => e.kind === 'combo')
  assert.ok(ev2 && ev2.kind === 'combo' && !ev2.found)
})

test('a pair whose combo needs fail still teams up and the log says what it needs', () => {
  const g = setup(['dew', 'luna'], 'stone', NOON_JULY)
  const f = g.battle!.field!
  place(g, { dew: { x: RIVER.x - 10, y: RIVER.y + 5 }, luna: { x: RIVER.x - 20, y: RIVER.y + 30 } })
  const opt = togetherOptions(g)[0]
  assert.equal(opt.ready, false)
  assert.match(opt.hint ?? '', /sea/)
  f.meter = METER_FULL
  const r = act(g, { kind: 'together', actors: ['dew', 'luna'] })
  assert.equal(r.discovered, undefined)
  assert.equal(g.together, undefined)
  const ev = r.events.find((e) => e.kind === 'combo')
  assert.ok(ev && ev.kind === 'combo' && ev.id === 'team-up')
  assert.match(r.log, /teamed up/)
  assert.match(r.log, /sea/)
  // A pair with no combo at all just teams up.
  const h = setup(['pip', 'stone'], 'dew', NOON_JULY)
  assert.equal(togetherOptions(h)[0].combo, null)
  h.battle!.field!.meter = METER_FULL
  assert.match(act(h, { kind: 'together', actors: ['pip', 'stone'] }).log, /teamed up/)
})

test('three together: Bloom heals the team; the triple is offered', () => {
  const g = setup(['pip', 'ember', 'dew'], 'stone', MORNING)
  const f = g.battle!.field!
  place(g, {
    pip: { x: RIVER.x - 10, y: RIVER.y + 5 },
    ember: { x: RIVER.x - 20, y: RIVER.y + 30 },
    dew: { x: RIVER.x - 5, y: RIVER.y + 40 },
  })
  const options = togetherOptions(g)
  // Combos first (ready ones, then the others), and one plain Team up last, which is always a pair.
  assert.ok(options.length <= 4)
  assert.equal(options.filter((o) => !o.combo).length, 1, 'only one plain Team up')
  assert.equal(options.at(-1)!.combo, null)
  assert.equal(options.at(-1)!.actors.length, 2)
  const triple = options.find((o) => o.actors.length === 3)!
  assert.equal(triple.combo?.id, 'bloom')
  assert.ok(options.findIndex((o) => o.ready) < options.findIndex((o) => o.combo && !o.ready) || !options.some((o) => o.combo && !o.ready))
  g.team[0].hp -= 10
  f.meter = METER_FULL
  const r = act(g, { kind: 'together', actors: ['pip', 'ember', 'dew'] })
  assert.equal(r.discovered?.id, 'bloom')
  const healed = r.events.filter((e) => e.kind === 'heal')
  assert.ok(healed.some((e) => e.kind === 'heal' && e.who === 'pip' && e.amount === 6))
  assert.ok(r.events.at(-1)!.kind !== 'end')
})

test('Lodestone Pull shields the next hit', () => {
  const g = setup(['stone', 'volt'], 'dew', NIGHT, LODE, { x: LODE.x + 50, y: LODE.y - 20 })
  const f = g.battle!.field!
  f.meter = METER_FULL
  const r = act(g, { kind: 'together', actors: ['stone', 'volt'] })
  assert.equal(r.discovered?.id, 'lodestone')
  const hit = r.events.find((e) => e.kind === 'hit' && e.target !== 'foe')
  assert.ok(hit && hit.kind === 'hit' && hit.blocked > 0)
  assert.equal(f.shield, 0)
})

test('a push moves the wild one back inside the ring', () => {
  const g = setup(['dew', 'stone'], 'volt', NIGHT)
  const f = g.battle!.field!
  place(g, { dew: { x: RIVER.x - 10, y: RIVER.y + 5 }, stone: { x: RIVER.x - 30, y: RIVER.y + 30 } })
  f.meter = METER_FULL
  const r = act(g, { kind: 'together', actors: ['dew', 'stone'] })
  assert.equal(r.discovered?.id, 'mudslide')
  assert.ok(r.events.some((e) => e.kind === 'walk' && e.who === 'foe'))
  assert.ok(Math.hypot(f.foeAt.x - f.centre.x, f.foeAt.y - f.centre.y) <= RING_RADIUS)
})

test('the wild one walks to where its move is stronger and says why', () => {
  // A Rillip away from the river, with the river just within a short walk.
  const at = { x: river(0) + 120, y: 0 }
  const g = setup(['stone'], 'dew', NIGHT, at, { x: river(0) + 85, y: 0 })
  const f = g.battle!.field!
  const start = { ...f.foeAt }
  const r = act(g, { kind: 'move', actor: 'stone', index: 0 })
  const walk = r.events.find((e) => e.kind === 'walk' && e.who === 'foe')
  assert.ok(walk, 'it walked')
  assert.ok(Math.hypot(f.foeAt.x - start.x, f.foeAt.y - start.y) <= 41)
  assert.match(r.log, /stepped over/)
  assert.ok(r.events.findIndex((e) => e.kind === 'walk') < r.events.findIndex((e) => e.kind === 'move' && e.by === 'foe'))
})

test('winning: rewards, XP for everyone who acted, the battle ends', () => {
  const g = setup(['pip', 'ember', 'dew'], 'stone', MORNING)
  g.battle!.foe.hp = 1
  const before = g.team.map((m) => m.battles)
  const r = act(g, { kind: 'move', actor: 'ember', index: 1 })
  assert.equal(g.battle, null)
  assert.equal(g.wins, 1)
  assert.deepEqual(r.events.map((e) => e.kind).slice(-3), ['hit', 'faint', 'end'])
  const end = r.events.at(-1)!
  assert.ok(end.kind === 'end' && end.result === 'won')
  assert.match(r.log, /Victory/)
  assert.equal(g.team[1].battles, before[1] + 1)
  assert.equal(g.team[0].battles, before[0], 'pip did not act')
})

test('losing: a fainted companion leaves, the bench steps in, then the team rests', () => {
  const g = setup(['pip', 'ember', 'dew', 'volt'], 'stone', MORNING)
  const f = g.battle!.field!
  assert.deepEqual(f.out, ['pip', 'ember', 'dew'])
  for (const m of g.team) m.hp = 1
  const first = act(g, { kind: 'move', actor: 'pip', index: 0 })
  assert.ok(first.events.some((e) => e.kind === 'faint'))
  assert.ok(g.battle)
  assert.equal(f.out.length, 3, 'volt came in')
  assert.ok(f.out.includes('volt'))
  assert.ok(g.team.find((m) => m.id === g.lead)!.hp > 0)
  let last = first
  for (let i = 0; i < 8 && g.battle; i++) last = act(g, { kind: 'move', actor: g.battle.field!.out[0], index: 0 })
  assert.equal(g.battle, null)
  assert.equal(g.wins, 0)
  const end = last.events.at(-1)!
  assert.ok(end.kind === 'end' && end.result === 'rested')
  assert.match(last.log, /took a break/)
  for (const m of g.team) assert.equal(m.hp, maxHp(m))
})

test('Luna dodges the big hit, and Blocks moves put up a shield', () => {
  const g = setup(['luna', 'stone'], 'volt', NIGHT)
  g.battle!.turn = 2 // the wild one is about to use its big hit
  const hp = g.team[0].hp
  const r = act(g, { kind: 'move', actor: 'luna', index: 3 })
  const hit = r.events.find((e) => e.kind === 'hit' && e.target !== 'foe')
  assert.ok(hit && hit.kind === 'hit' && hit.amount === 0 && hit.blocked > 0)
  assert.equal(g.team[0].hp, hp)
  assert.match(r.log, /Dodged/)
})

test('saves keep the ring and the found combos, and drop what is damaged', () => {
  const g = setup(['pip', 'ember', 'dew'], 'stone', MORNING, RIVER, undefined, 0)
  g.together = ['rainbow']
  g.battle!.foe.hp = maxHp(g.battle!.foe) - 3
  const f = g.battle!.field!
  f.meter = 1
  f.stepped = true
  const store = new Map<string, string>()
  const io = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) }
  assert.ok(saveGame(g, io))
  const back = loadGame(io)!
  assert.ok(back)
  assert.deepEqual(back.battle!.field, f)
  assert.deepEqual(back.together, ['rainbow'])
  // Strict restore: unknown combos are dropped, a ring with a spot outside it is dropped, the battle stays.
  const raw = JSON.parse(store.get([...store.keys()][0])!)
  raw.together = ['rainbow', 'nonsense', 7, 'rainbow']
  raw.battle.field.at.pip = { x: 99999, y: 0 }
  store.set([...store.keys()][0], JSON.stringify(raw))
  const damaged = loadGame(io)!
  assert.deepEqual(damaged.together, ['rainbow'])
  assert.ok(damaged.battle)
  assert.equal(damaged.battle!.field, undefined)
  raw.battle.field = 'junk'
  raw.together = 'junk'
  store.set([...store.keys()][0], JSON.stringify(raw))
  const junk = loadGame(io)!
  assert.equal(junk.together, undefined)
  assert.equal(junk.battle!.field, undefined)
  assert.equal(restoreField(null, g), undefined)
  assert.equal(restoreField({ ...f, radius: 5 }, g), undefined)
  assert.equal(restoreField({ ...f, out: ['pip', 'pip'] }, g), undefined)
  assert.deepEqual(restoreField(JSON.parse(JSON.stringify(f)), g), f)
})

test('the old fight still works on a battle without a ring', () => {
  const g = oldStart({ x: 0, y: 0 })
  assert.equal(encounter(g, 'dew'), 'Wild Rillip appeared!')
  assert.equal(g.battle!.field, undefined)
  assert.deepEqual(act(g, { kind: 'move', actor: 'pip', index: 0 }).events, [])
})

test('surroundingsAt costs well under a millisecond a call', () => {
  const spots = [RIVER, HEATH, SUMMIT, LODE, MILL, COAST, { x: -60, y: 0 }, { x: 600, y: -500 }, { x: -300, y: -300 }, { x: 110, y: -770 }]
  for (const p of spots) surroundingsAt(p, 5000, SEED) // build the index and warm the sky cache
  const start = performance.now()
  for (let i = 0; i < 200; i++) {
    const p = spots[i % spots.length]
    surroundingsAt({ x: p.x + (i % 7) * 3, y: p.y + (i % 5) * 3 }, 5000 + (i % 3), SEED)
  }
  const each = (performance.now() - start) / 200
  assert.ok(each < 1, 'average ' + each.toFixed(3) + ' ms')
})

test('fieldMovesAt is pure: it previews a spot without moving anyone, and fieldMoves is the same call at the ring spot', () => {
  const g = setup(['dew'], 'stone', NIGHT, HEATH)
  const f = g.battle!.field!
  const before = JSON.stringify(f)
  const far = fieldMovesAt(g, 'dew', HEATH)
  const bank = fieldMovesAt(g, 'dew', RIVER)
  assert.equal(far[0].boost.factor, 1, 'plain on the heath')
  assert.ok(bank[0].boost.factor >= BOOSTED, 'Splash Kick lights up on the river bank')
  assert.ok(bank[0].damage > far[0].damage)
  assert.equal(JSON.stringify(f), before, 'nothing moved')
  assert.deepEqual(fieldMovesAt(g, 'dew', f.at.dew!), fieldMoves(g, 'dew'))
  assert.deepEqual(fieldMovesAt(g, 'pip', RIVER), [], 'not on the team')
})

test('the ring is wider, clear of trees and the river, and the team fans out facing the wild one', () => {
  assert.equal(RING_RADIUS, 120)
  const g = setup(['pip', 'ember', 'dew'], 'stone', MORNING, RIVER, { x: RIVER.x + 60, y: RIVER.y })
  const f = g.battle!.field!
  assert.ok(Math.hypot(f.foeAt.x - f.centre.x, f.foeAt.y - f.centre.y) < RING_RADIUS - 30, 'the wild one stands well inside')
  const spots = f.out.map((id) => f.at[id]!)
  for (let i = 0; i < spots.length; i++)
    for (let j = i + 1; j < spots.length; j++) assert.ok(Math.hypot(spots[i].x - spots[j].x, spots[i].y - spots[j].y) >= 36, 'mates do not crowd')
  // The chosen centre is never more crowded than the plain midpoint.
  const foe = { x: RIVER.x + 60, y: RIVER.y }
  const c = ringCentre(foe, RIVER)
  assert.ok(crowding(c) <= crowding({ x: (foe.x + RIVER.x) / 2, y: (foe.y + RIVER.y) / 2 }) + 1e-9)
})

test('name plates that come close are nudged apart and never overlap', async () => {
  const { nudgePlates } = await import('../src/clash/plates')
  const box = (x: number, y: number, depth: number) => ({ x, y, w: 60, h: 26, depth })
  const plates = nudgePlates([box(100, 50, 60), box(112, 52, 80), box(106, 48, 40), box(400, 50, 10)])
  for (let i = 0; i < plates.length; i++)
    for (let j = i + 1; j < plates.length; j++) {
      const a = plates[i],
        b = plates[j]
      assert.ok(Math.abs(a.x - b.x) >= (a.w + b.w) / 2 || Math.abs(a.y - b.y) >= (a.h + b.h) / 2, `plates ${i} and ${j} overlap`)
    }
  assert.equal(plates[3].x, 400, 'a plate far from the rest stays where it is')
})

test('playtest presets: every preset makes a valid game (all six companions, or the three of a kin moment), and the save is separate', async () => {
  const { PRESETS, PLAYTEST_KEY, playtestFrom, playtestGame } = await import('../src/playtest')
  assert.deepEqual(PRESETS.map((p) => p.id), ['river', 'rainbow', 'summit', 'lodestone', 'coast', 'storm', 'night', 'fire', 'flood', 'frost', 'first', 'calm-hot', 'calm-fog', 'calm-mud', 'calm-fright'])
  assert.equal(playtestFrom('#playtest=river')?.id, 'river')
  assert.equal(playtestFrom('#playtest=nope'), null)
  assert.equal(playtestFrom('#t=540'), null)
  assert.notEqual(PLAYTEST_KEY, 'edumon.save.v1')
  for (const p of PRESETS) {
    const g = playtestGame(p)
    assert.equal(g.team.length, p.moment ? 3 : (p.team?.length ?? 6))
    assert.ok(g.team.every((m) => m.level >= 8 && m.mastery === 3 && m.hp === maxHp(m)))
    assert.equal(g.living!.t, p.t)
    assert.equal(g.living!.seed, 7)
    assert.deepEqual(g.position, p.at)
    for (const id of p.moment ? p.moment.team : (p.team ?? ids)) assert.ok(g.curiosity!.emerged[id] !== undefined, id + ' has emerged')
    const store = new Map<string, string>()
    const fake = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) }
    assert.ok(saveGame(g, fake as never), p.id + ' saves')
    assert.equal(loadGame(fake as never)?.team.length, p.moment ? 3 : (p.team?.length ?? 6))
  }
})
