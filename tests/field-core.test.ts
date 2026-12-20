import assert from 'node:assert/strict'
import { test } from 'node:test'
import { boostFor } from '../src/clash/boosts'
import { surroundingsAt } from '../src/clash/surroundings'
import { dodgeChance, decide, rand, betterSpot } from '../src/field/mind'
import { drainEvents, quickFinish, step } from '../src/field/sim'
import { applyEffect, surr, cellAt, cellCentre, REACTIONS, stepRolls, tickSurfaces, windToward, SIZE } from '../src/field/surfaces'
import { dodgeBase, traitsOf } from '../src/field/traits'
import { hazard } from '../src/field/goals'
import { COLS, CELL, type Moment, type Point } from '../src/field/types'
import { blank, calmMoment, game, MORNING, RIVER, set } from './field-helpers'
import { moveName } from '../src/field/moves'

const C: Point = RIVER
const run = (f: Moment, seconds: number, fn: (f: Moment) => void = () => {}) => {
  for (let k = 0; k < seconds * 20; k++) {
    f.time += 0.05
    tickSurfaces(f, 0.05)
    stepRolls(f, 0.05)
    fn(f)
  }
}
/** A calm moment with the land cleared to flat, dry, still ground, centred where the player stands. */
const bare = (sky: Partial<Moment['sky']> = {}) => {
  const f = calmMoment(['dew', 'volt'], 'ember')
  // Nobody here has a move for a fog, so the kin keep to themselves and the moment stays open.
  if (f.goal.kind === 'calm') f.goal.need = 'fog'
  blank(f, sky)
  return f
}
const at = (dx: number, dy: number): Point => ({ x: C.x + dx, y: C.y + dy })
const count = (f: Moment, kinds: string[], test: (c: Point) => boolean = () => true) => {
  let n = 0
  for (let i = 0; i < SIZE; i++) if (kinds.includes(f.grid.ground[i]) && test(cellCentre(f.grid, i))) n++
  return n
}

test('traits: Zipfinch dodges more than Shardle at the same level, and growth scales', () => {
  for (const level of [5, 7, 10]) {
    const z = dodgeBase(traitsOf('volt', level)),
      s = dodgeBase(traitsOf('stone', level))
    assert.ok(z > s + 0.2, `volt ${z} stone ${s}`)
  }
  const a = traitsOf('stone', 5),
    b = traitsOf('stone', 9, true)
  assert.ok(b.toughness > a.toughness && b.size > a.size && b.maxStamina > a.maxStamina)
  assert.ok(traitsOf('volt', 6).speed > traitsOf('stone', 6).speed * 2)
  assert.ok(traitsOf('luna', 6).reach > traitsOf('ember', 6).reach)
  assert.ok(traitsOf('stone', 6).guards && !traitsOf('volt', 6).guards)
  // Tired kin dodge less.
  assert.ok(dodgeBase(traitsOf('volt', 6), 0.2) < dodgeBase(traitsOf('volt', 6), 1))
})

test('dodging: rates in the expected bands over many seeded trials, and the ground changes them', () => {
  const f = bare()
  const z = f.units.find((u) => u.key === 'volt')!
  const trial = (u: typeof z, n = 4000) => {
    let hit = 0
    for (let k = 0; k < n; k++) if (rand(f) < dodgeChance(f, u)) hit++
    return hit / n
  }
  z.pos = at(0, 0)
  const open = trial(z)
  assert.ok(open > 0.35 && open < 0.65, 'volt open ground ' + open)
  const i = cellAt(f.grid, z.pos)
  f.grid.ground[i] = 'mud'
  const mud = trial(z)
  assert.ok(mud < open * 0.75, `mud ${mud} open ${open}`)
  f.grid.ground[i] = 'ice'
  assert.ok(trial(z) < open * 0.6)
  f.grid.ground[i] = 'bare'
  f.grid.air[i] = 'steam'
  assert.ok(trial(z) > open * 1.2, 'steam raises it')
  f.grid.air[i] = 'none'
  // Shardle: large, slow, rarely dodges.
  const g = game(['stone', 'volt'], MORNING)
  const stone = { ...z, key: 'stone', species: 'stone' as const, level: 7 }
  stone.pos = z.pos
  const s = trial(stone)
  assert.ok(s < 0.2, 'stone ' + s)
  // Out of stamina: cannot dodge.
  stone.stamina = 0
  assert.equal(dodgeChance(f, stone), 0)
  // A feather helps.
  z.held = 'feather'
  assert.ok(trial(z) > open + 0.04)
  void g
})

test('dodge rolls in a real hazard: success flag matches what happens to health', () => {
  let dodged = 0,
    stung = 0
  for (let k = 0; k < 40; k++) {
    const f = calmMoment(['volt', 'stone'], 'ember', { salt: k })
    blank(f)
    f.goal.kind === 'calm' && (f.goal.calm = 90)
    const u = f.units.find((x) => x.key === 'volt')!
    u.pos = at(0, 0)
    u.thinkIn = 99
    u.plan = { kind: 'idle', until: 99 }
    const hp = u.hp
    hazard(f, 'world', 'Falling ember', 'none', at(0, -60), at(0, 0), 14, 2, 0.9)
    step(f, 1.4)
    const ev = drainEvents(f).filter((e) => e.kind === 'dodge')
    assert.equal(ev.length, 1)
    const e = ev[0] as { success: boolean }
    if (e.success) {
      dodged++
      assert.equal(u.hp, hp)
    } else {
      stung++
      assert.ok(u.hp < hp)
    }
  }
  assert.ok(dodged > 5 && stung > 5, `dodged ${dodged} stung ${stung}`)
})

test('fire spreads downwind and barely upwind', () => {
  const f = bare({ windSpeed: 6, windFrom: 270 }) // from the west: blows east
  assert.ok(windToward(f.sky).x > 0.99)
  for (let i = 0; i < SIZE; i++) f.grid.ground[i] = 'grass'
  set(f, C, 'fire', 6)
  run(f, 8)
  const burnt = (side: 1 | -1) => count(f, ['fire', 'ash'], (c) => (c.x - C.x) * side > 8)
  assert.ok(burnt(1) >= burnt(-1) + 3, `east ${burnt(1)} west ${burnt(-1)}`)
  assert.ok(f.events.some((e) => e.kind === 'reaction' && e.id === 'spread'))
  // And the other way round for a wind from the east.
  const h = bare({ windSpeed: 6, windFrom: 90 })
  for (let i = 0; i < SIZE; i++) h.grid.ground[i] = 'grass'
  set(h, C, 'fire', 6)
  run(h, 8)
  const b2 = (side: 1 | -1) => count(h, ['fire', 'ash'], (c) => (c.x - C.x) * side > 8)
  assert.ok(b2(-1) >= b2(1) + 3)
})

test('wet ground stops fire, and rain puts it out', () => {
  const f = bare({ windSpeed: 4, windFrom: 270 })
  for (let i = 0; i < SIZE; i++) f.grid.ground[i] = 'grass'
  // A wet column to the east of the fire.
  for (let r = 0; r < 24; r++) f.grid.ground[r * COLS + cellAt(f.grid, at(40, 0)) % COLS] = 'wet'
  set(f, C, 'fire', 6)
  run(f, 12)
  const col = cellAt(f.grid, at(40, 0)) % COLS
  for (let i = 0; i < SIZE; i++) if (i % COLS > col) assert.notEqual(f.grid.ground[i], 'fire', 'nothing burns past the wet strip')
  assert.ok(f.events.some((e) => e.kind === 'reaction' && e.id === 'wetStops'))
  // Rain.
  const r = bare({ rain: 3 })
  for (let i = 0; i < SIZE; i++) r.grid.ground[i] = 'grass'
  set(r, C, 'fire', 6)
  run(r, 6)
  assert.equal(count(r, ['fire']), 0)
  assert.ok(r.events.some((e) => e.kind === 'reaction' && e.id === 'rainOut'))
  // A fire move in rain does not catch.
  const q = bare({ rain: 3 })
  for (let i = 0; i < SIZE; i++) q.grid.ground[i] = 'leaves'
  applyEffect(q, 'ignite', C, { by: 'ember' })
  assert.equal(count(q, ['fire']), 0)
})

test('fire on a puddle makes steam, which drifts with the wind and fades', () => {
  const f = bare({ windSpeed: 7, windFrom: 270 })
  const i = set(f, C, 'puddle')
  applyEffect(f, 'ignite', C, { by: 'ember' })
  assert.equal(f.grid.air[i], 'steam')
  assert.ok(f.events.some((e) => e.kind === 'reaction' && e.id === 'steam'))
  const mass = () => {
    let sx = 0,
      n = 0
    for (let k = 0; k < SIZE; k++) if (f.grid.air[k] === 'steam') (sx += cellCentre(f.grid, k).x), n++
    return n ? sx / n : null
  }
  const x0 = mass()!
  run(f, 3)
  const x1 = mass()
  assert.ok(x1 === null || x1 > x0 + 4, `steam moved east ${x0} -> ${x1}`)
  run(f, 12)
  assert.equal(mass(), null, 'steam fades')
})

test('a zap on a puddle charges it, and it stings a kin standing in it', () => {
  const f = bare()
  const i = set(f, at(0, 0), 'puddle')
  const u = f.units.find((x) => x.key === 'dew')!
  u.pos = cellCentre(f.grid, i)
  u.thinkIn = 99
  u.plan = { kind: 'idle', until: 99 }
  const hp = u.hp
  applyEffect(f, 'zap', at(0, 0), { by: 'volt' })
  assert.ok(f.grid.charge[i] > 0)
  const ev = f.events.filter((e) => e.kind === 'reaction' && e.id === 'charged')
  assert.ok(ev.length && /minerals|salts/.test((ev[0] as { why: string }).why))
  // Held in place (a kin that can move steps out at once, see truth-sim.test.ts): it is stung.
  for (let k = 0; k < 24; k++) {
    u.pos = cellCentre(f.grid, i)
    step(f, 0.05)
  }
  assert.ok(u.hp < hp, 'stung')
  // The charge fades, and dry ground never charges.
  for (let k = 0; k < 6; k++) step(f, 1)
  assert.equal(f.grid.charge[i], 0)
  const d = bare()
  applyEffect(d, 'zap', at(0, 0), { by: 'volt' })
  assert.ok(d.grid.charge.every((c) => c === 0))
})

test('ice only forms, and only stays, when the air is below 0 degrees', () => {
  const warm = bare({ air: 3 })
  applyEffect(warm, 'drench', at(0, 0), { by: 'dew' })
  assert.equal(count(warm, ['ice', 'frost']), 0)
  assert.ok(!warm.events.some((e) => e.kind === 'reaction' && e.id === 'freeze'))
  const cold = bare({ air: -3 })
  applyEffect(cold, 'drench', at(0, 0), { by: 'dew' })
  assert.ok(count(cold, ['ice', 'frost']) > 0)
  assert.ok(cold.events.some((e) => e.kind === 'reaction' && e.id === 'freeze'))
  // Puddles freeze by themselves when it is cold, and ice melts when it is not.
  set(cold, at(60, 0), 'puddle')
  run(cold, 7)
  assert.equal(cold.grid.ground[cellAt(cold.grid, at(60, 0))], 'ice')
  cold.sky.air = 2
  run(cold, 3)
  assert.equal(count(cold, ['ice', 'frost']), 0)
})

test('water on dirt makes mud that slows and lowers dodging; leaves need sun for shoots', () => {
  const f = bare()
  applyEffect(f, 'flood', at(0, 0), { by: 'dew' })
  assert.ok(f.events.some((e) => e.kind === 'reaction' && e.id === 'mud') || count(f, ['mud', 'puddle']) > 0)
  const v = bare({ sunElevation: 40, cover: 0.1 })
  applyEffect(v, 'vines', at(0, 0), { by: 'pip' })
  assert.ok(count(v, ['vines']) > 0)
  const night = bare({ sunElevation: -20, night: true })
  applyEffect(night, 'vines', at(0, 0), { by: 'pip' })
  assert.equal(count(night, ['vines']), 0)
  // Mist needs air near its dew point.
  const dry = bare({ dewGap: 8 })
  applyEffect(dry, 'mist', at(0, 0), { by: 'dew' })
  assert.ok(dry.grid.air.every((a) => a === 'none'))
  const damp = bare({ dewGap: 1 })
  applyEffect(damp, 'mist', at(0, 0), { by: 'dew' })
  assert.ok(damp.grid.air.some((a) => a === 'mist'))
})

test('rocks roll along the downhill direction of the land and splash into water', () => {
  const f = bare()
  for (let i = 0; i < SIZE; i++) {
    f.grid.slope[i] = 0.25
    f.grid.downX[i] = 0
    f.grid.downY[i] = 1 // downhill is south (down the screen)
  }
  const start = at(0, -40)
  applyEffect(f, 'roll', start, { by: 'stone' })
  assert.equal(f.rolls.length, 1)
  assert.ok(f.rolls[0].dir.y > 0.99)
  run(f, 1)
  assert.ok(f.rolls[0].pos.y > start.y + 40 && Math.abs(f.rolls[0].pos.x - start.x) < 1)
  // Into water.
  for (let c = 0; c < COLS; c++) f.grid.ground[cellAt(f.grid, at(0, 40)) - (cellAt(f.grid, at(0, 40)) % COLS) + c] = 'water'
  run(f, 2)
  assert.equal(f.rolls.length, 0)
  assert.ok(f.events.some((e) => e.kind === 'reaction' && e.id === 'rocksSplash'))
  // On flat ground the stones just lie there.
  const flat = bare()
  applyEffect(flat, 'roll', at(0, 0), { by: 'stone' })
  assert.equal(flat.rolls.length, 0)
  assert.equal(count(flat, ['rocks']), 1)
})

test('a bank of earth cannot burn and fire does not cross it', () => {
  const f = bare({ windSpeed: 5, windFrom: 270 })
  for (let i = 0; i < SIZE; i++) f.grid.ground[i] = 'grass'
  applyEffect(f, 'bank', at(40, 0), { by: 'stone' })
  const bx = cellAt(f.grid, at(40, 0)) % COLS
  // Make the bank a full-height wall, as a few banks together would.
  for (let r = 0; r < 24; r++) for (const dc of [-1, 0, 1]) f.grid.ground[r * COLS + bx + dc] = 'bank'
  set(f, C, 'fire', 6)
  run(f, 12)
  for (let i = 0; i < SIZE; i++) if (i % COLS > bx + 1) assert.notEqual(f.grid.ground[i], 'fire')
})

test('curious kin walk toward land that boosts a move; bold ones do not wander', () => {
  const f = calmMoment(['dew', 'ember'], 'ember', { need: 'hot' })
  const u = f.units.find((x) => x.key === 'dew')!
  f.sky = { ...f.sky, rain: 0, fog: false }
  // The first spot east of the river where no water is within reach, so Splash Kick has no boost.
  let spot: Point | null = null
  for (let dx = 160; dx <= 400 && !spot; dx += 10) {
    const p = { x: C.x + dx, y: C.y }
    const s = surr(f, p)
    if (s.water.near === null && boostFor('dew', 'Splash Kick', s).factor < 1.15) spot = p
  }
  assert.ok(spot, 'found a test spot')
  u.pos = { ...spot! }
  u.temper = 'curious'
  const b = betterSpot(f, u)
  assert.ok(b, 'a boosted spot is found')
  assert.ok(surr(f, b!.at).water.near !== null)
  const plan = decide(f, u, [])
  assert.equal(plan.kind, 'move')
  assert.ok(surr(f, plan.to!).water.near !== null, 'it walks toward the river')
  assert.ok(boostFor('dew', 'Splash Kick', surr(f, plan.to!)).factor >= 1.15)
  u.temper = 'bold'
  assert.notEqual(decide(f, u, []).kind, 'move')
})

test('kin get off fire and charged ground, and rest when tired', () => {
  const f = bare()
  const u = f.units.find((x) => x.key === 'dew')!
  u.pos = at(0, 0)
  set(f, at(0, 0), 'fire', 5)
  const p = decide(f, u, [])
  assert.equal(p.kind, 'move')
  const ci = cellAt(f.grid, p.to!)
  assert.notEqual(f.grid.ground[ci], 'fire')
  f.grid.ground[cellAt(f.grid, at(0, 0))] = 'bare'
  f.grid.charge[cellAt(f.grid, at(0, 0))] = 3
  assert.equal(decide(f, u, []).kind, 'move')
  f.grid.charge[cellAt(f.grid, at(0, 0))] = 0
  u.stamina = 2
  assert.equal(decide(f, u, []).kind, 'rest')
})

test('a steady large kin guards a hurt friend', () => {
  const f = calmMoment(['stone', 'volt'], 'ember')
  blank(f)
  const stone = f.units.find((x) => x.key === 'stone')!,
    volt = f.units.find((x) => x.key === 'volt')!
  volt.hp = 2
  stone.pos = at(0, 0)
  volt.pos = at(30, 0)
  const p = decide(f, stone, [])
  assert.equal(p.kind, 'guard')
  assert.equal(p.who, 'volt')
})

test('every reaction has a plain, true-length sentence; no em dashes anywhere', () => {
  for (const [id, r] of Object.entries(REACTIONS)) {
    for (const s of [r.why, r.hint, r.name]) {
      assert.ok(s.length > 2 && s.length <= 110, id + ': ' + s)
      assert.ok(!/[—–]/.test(s), id)
    }
  }
})

test('a calm moment is replayable bit for bit from the same seed, and ends in a sensible time', () => {
  const a = calmMoment(['dew', 'pip', 'volt'], 'ember', { salt: 3 })
  const b = calmMoment(['dew', 'pip', 'volt'], 'ember', { salt: 3 })
  const ra = quickFinish(a),
    rb = quickFinish(b)
  assert.deepEqual(ra, rb)
  assert.deepEqual(a.events, b.events)
  assert.deepEqual(a.units, b.units)
  assert.ok(ra.time >= 2 && ra.time <= 180, 'time ' + ra.time)
  const c = calmMoment(['dew', 'pip', 'volt'], 'ember', { salt: 4 })
  quickFinish(c)
  assert.notDeepEqual(a.events, c.events)
})
void CELL
void moveName
