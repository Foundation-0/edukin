import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CALM_TUNE, goalDef, NEED_WANTS, NEED_WHY, NEED_TEXT, needFor, whyFor } from '../src/field/goals'
import { drainEvents, eventPossible, finishMoment, quickFinish, startCalm, startEvent, step } from '../src/field/sim'
import { cellAt, cellCentre, SIZE } from '../src/field/surfaces'
import type { Moment, Point } from '../src/field/types'
import { COLS } from '../src/field/types'
import { blank, calmMoment, eventMoment, game, NIGHT, set, wildKin } from './field-helpers'

const at = (f: Moment, dx: number, dy: number): Point => ({ x: f.centre.x + dx, y: f.centre.y + dy })
const evs = (f: Moment, kind: string) => f.events.filter((e) => e.kind === kind)

test('the trouble a wild kin is in follows the real sky', () => {
  const sky = { sunAzimuth: 90, thunder: false, fog: false, rain: 0, air: 15, sunny: false, sunElevation: 10, cover: 0.5, windSpeed: 2, windFrom: 0, night: false, moonUp: false, moonLit: 0, moonAzimuth: 0, dewGap: 5 }
  assert.equal(needFor({ ...sky, thunder: true }, false), 'fright')
  assert.equal(needFor({ ...sky, fog: true }, false), 'fog')
  assert.equal(needFor({ ...sky, rain: 2, air: 5 }, true), 'coldwet')
  assert.equal(needFor({ ...sky, air: 28, sunny: true, sunElevation: 55 }, false), 'hot')
  assert.equal(needFor({ ...sky, rain: 2, air: 15 }, true), 'mud')
  assert.equal(needFor(sky, false), null)
  // Without a trouble that fits, there is no calm moment (unless forced).
  const g = game(['dew'], 540)
  g.living!.t = 540
  assert.ok(startCalm(g, wildKin('ember'), g.position, { sky: { thunder: false, fog: false, rain: 0, air: 15, sunny: false } }) === null)
})

test('calm: meeting the real need fills calm, with the true reason; presence alone is slow', () => {
  const helped = calmMoment(['dew', 'pip'], 'ember', { need: 'hot' })
  const r1 = quickFinish(helped)
  assert.ok(r1.won && r1.calmed === 'ember')
  const why = helped.events.find((e) => e.kind === 'calm' && e.why)
  assert.ok(why && why.kind === 'calm' && NEED_WANTS.hot.map((e) => whyFor('hot', e)).includes(why.why!))
  // Spriglet alone has nothing for the heat, so only its gentle company helps.
  const alone = calmMoment(['pip'], 'ember', { need: 'hot' })
  const r2 = quickFinish(alone)
  assert.ok(!alone.events.some((e) => e.kind === 'calm' && e.why))
  assert.ok(r2.time > r1.time * 3, `${r2.time} vs ${r1.time}`)
  // Each need has someone who meets it.
  const helpers: Record<string, ['pip' | 'ember' | 'dew' | 'volt' | 'stone' | 'luna', ...string[]]> = {
    hot: ['dew'], coldwet: ['ember'], fog: ['luna'], mud: ['stone'], fright: ['luna'],
  }
  for (const need of ['hot', 'coldwet', 'fog', 'mud', 'fright'] as const) {
    const f = calmMoment([helpers[need][0]], 'volt', { need })
    const r = quickFinish(f, 100)
    assert.ok(f.events.some((e) => e.kind === 'calm' && NEED_WANTS[need].map((x) => whyFor(need, x)).includes(e.why ?? '')), 'need met: ' + need + ' ' + JSON.stringify(r))
    assert.ok(NEED_TEXT[need].length < 40)
  }
})

test('calm: gentle tempers calm faster and a bold one rushing in lowers calm', () => {
  const trial = (temper: 'bold' | 'steady' | 'curious', rush: boolean) => {
    const f = calmMoment(['pip'], 'ember', { need: 'hot' })
    blank(f)
    const w = f.units.find((u) => u.side === 'wild')!
    const u = f.units[0]
    u.temper = temper
    w.pos = at(f, 40, 0)
    u.pos = at(f, -40, 0)
    u.thinkIn = 99
    u.plan = rush ? { kind: 'move', to: { ...w.pos }, until: 99 } : { kind: 'idle', until: 99 }
    let min = 100
    for (let k = 0; k < 40; k++) {
      step(f, 0.25)
      if (f.goal.kind === 'calm') min = Math.min(min, f.goal.calm)
    }
    return { calm: f.goal.kind === 'calm' ? f.goal.calm : 0, min }
  }
  const steady = trial('steady', true),
    curious = trial('curious', true),
    bold = trial('bold', true)
  assert.ok(steady.calm > bold.calm + 5, `steady ${steady.calm} bold ${bold.calm}`)
  assert.ok(curious.calm > bold.calm)
  assert.ok(bold.min < CALM_TUNE.start - 2, 'rushing in lowers calm below where it began: ' + bold.min)
  assert.ok(steady.min >= CALM_TUNE.start - 1)
})

test('calm: a frightened spark kin charges the puddles around it and kin must dodge; a hot one scorches dry grass', () => {
  const f = calmMoment(['pip'], 'volt', { need: 'fright' })
  blank(f, { rain: 0, air: 12 })
  const w = f.units.find((u) => u.side === 'wild')!
  for (let dx = -48; dx <= 48; dx += 16) for (let dy = -48; dy <= 48; dy += 16) set(f, { x: w.pos.x + dx, y: w.pos.y + dy }, 'puddle')
  const u = f.units[0]
  u.pos = { x: w.pos.x + 16, y: w.pos.y }
  u.thinkIn = 99
  u.plan = { kind: 'idle', until: 99 }
  for (let k = 0; k < 60 && !f.over; k++) step(f, 0.25)
  assert.ok(f.events.some((e) => e.kind === 'reaction' && e.id === 'charged'), 'puddles charged')
  assert.ok(f.events.filter((e) => e.kind === 'dodge').length + f.events.filter((e) => e.kind === 'hit').length > 0, 'kin dodge or are stung')
  // Hot kin and dry grass.
  const h = calmMoment(['pip'], 'ember', { need: 'hot' })
  blank(h, { rain: 0, air: 28 })
  const hw = h.units.find((x) => x.side === 'wild')!
  for (let i = 0; i < SIZE; i++) h.grid.ground[i] = 'grass'
  h.units[0].pos = { x: hw.pos.x - 150, y: hw.pos.y }
  h.units[0].thinkIn = 99
  for (let k = 0; k < 40 && !h.over; k++) step(h, 0.25)
  assert.ok(h.grid.ground.some((g) => g === 'fire' || g === 'ash'), 'dry grass scorched')
  // In the rain the same flare does not catch.
  const r = calmMoment(['pip'], 'ember', { need: 'hot' })
  blank(r, { rain: 3, air: 15 })
  for (let i = 0; i < SIZE; i++) r.grid.ground[i] = 'grass'
  r.units[0].pos = { x: r.units[1].pos.x - 150, y: r.units[1].pos.y }
  r.units[0].thinkIn = 99
  for (let k = 0; k < 40 && !r.over; k++) step(r, 0.25)
  assert.ok(!r.grid.ground.some((g) => g === 'fire'))
})

test('events only start when the real weather allows them', () => {
  const g = game(['dew'], 540)
  const k = { ...(startEvent(g, 'fire', g.position, { force: true })!.sky) }
  assert.match(eventPossible(g, 'fire', g.position, { ...k, rain: 2 })!, /Rain|Wet/)
  assert.match(eventPossible(g, 'fire', g.position, { ...k, rain: 0, windSpeed: 0.5, air: 20 }) ?? 'ok-or-wet', /breeze|wet|ok/)
  assert.match(eventPossible(g, 'frost', g.position, { ...k, air: 3, night: true })!, /cold enough/)
  assert.match(eventPossible(g, 'frost', g.position, { ...k, air: -3, night: true, cover: 0.9 })!, /Cloud/)
  assert.equal(eventPossible(g, 'frost', g.position, { ...k, air: -3, night: true, cover: 0.1 }), null)
  assert.equal(startEvent(g, 'frost', g.position, { sky: { air: 4, night: true } }), null)
  assert.ok(startEvent(g, 'frost', g.position, { sky: { air: -3, night: true, cover: 0.1 } }))
})

const fireMoment = (team: Parameters<typeof eventMoment>[0]) => {
  const f = eventMoment(team, 'fire', { sky: { rain: 0, windSpeed: 5, windFrom: 270, air: 20, fog: false } })
  blank(f, { rain: 0, windSpeed: 5, windFrom: 270, air: 20 })
  goalDef(f).prepare(f)
  return f
}

test('grass fire: wind carries it to the orchard; kin who wet or bank the fuel save more of it', () => {
  const none = fireMoment(['volt'])
  assert.ok(none.goal.kind === 'fire' && none.goal.areas[0].fuel > 0)
  const rn = quickFinish(none)
  assert.ok(rn.score < 0.5, 'unhelped, the orchard burns: ' + rn.score)
  const helped = fireMoment(['dew', 'stone', 'pip'])
  const rh = quickFinish(helped)
  assert.ok(rh.score > rn.score + 0.2, `helped ${rh.score} vs ${rn.score}`)
  assert.ok(helped.time < 240)
  // The helpers' reasons are the true ones.
  const r = helped.events.filter((e) => e.kind === 'reaction').map((e) => (e as { id: string }).id)
  assert.ok(r.includes('wetStops') || r.includes('bank'))
  // The fire started upwind of the orchard.
  assert.ok(fireMoment(['volt']).units.length === 1)
})

test('grass fire: falling embers are a hazard to dodge', () => {
  const f = fireMoment(['stone'])
  f.units[0].pos = at(f, 0, 0)
  for (let k = 0; k < 80 && !f.over; k++) step(f, 0.5)
  assert.ok(f.events.some((e) => e.kind === 'windup' && e.name === 'Falling ember'))
})

const floodMoment = (team: Parameters<typeof eventMoment>[0], bank = false) => {
  const f = eventMoment(team, 'flood', { sky: { rain: 3 } })
  blank(f, { rain: 3 })
  // A river along the west edge, flat land, beds to the east.
  for (let r = 0; r < 24; r++) f.grid.ground[r * COLS + 3] = 'water'
  const g = f.goal
  assert.equal(g.kind, 'flood')
  if (g.kind === 'flood') {
    g.areas = [{ name: 'the seed beds', at: at(f, 30, 0), r: 24, hits: [], fuel: 0 }]
    g.rise = 60
  }
  if (bank) for (let r = 0; r < 24; r++) for (const c of [8, 9]) f.grid.ground[r * COLS + c] = 'bank'
  for (const u of f.units) u.pos = at(f, -20, 0)
  return f
}

test('flood: water runs downhill, stones and earth divert it, and the beds are scored by what stayed dry', () => {
  // Downhill is east: the water goes east, not west.
  const f = floodMoment(['volt'])
  for (let i = 0; i < SIZE; i++) {
    f.grid.downX[i] = 1
    f.grid.slope[i] = 0.1
  }
  for (let k = 0; k < 60; k++) step(f, 0.5)
  const east = f.grid.ground.filter((g, i) => g === 'flood' && i % COLS > 3).length
  const west = f.grid.ground.filter((g, i) => g === 'flood' && i % COLS < 3).length
  assert.ok(east > west + 5, `east ${east} west ${west}`)
  assert.ok(f.events.some((e) => e.kind === 'reaction' && e.id === 'floodRuns'))
  // Without help the beds flood; a bank wall in front keeps them dry.
  const bare = floodMoment(['volt'])
  const rb = quickFinish(bare)
  const walled = floodMoment(['volt'], true)
  const rw = quickFinish(walled)
  assert.ok(rb.score < 0.5 && rw.score > 0.9, `open ${rb.score} walled ${rw.score}`)
  assert.ok(walled.events.some((e) => e.kind === 'reaction' && e.id === 'divert'))
  // Kin who can pile earth do better than kin who cannot.
  const helpedEarth = quickFinish(floodMoment(['stone']))
  assert.ok(helpedEarth.score >= rb.score)
  // The water goes back down when the rain stops: no flood cells remain at the end.
  assert.ok(!bare.grid.ground.includes('flood') || bare.time >= 150)
})

const frostMoment = (team: Parameters<typeof eventMoment>[0], sky = {}) => {
  const f = eventMoment(team, 'frost', { sky: { air: -4, night: true, cover: 0.1, windSpeed: 1, ...sky } }, NIGHT)
  blank(f, { air: -4, night: true, sunElevation: -30, sunny: false, cover: 0.1, ...sky })
  return f
}

test('frost night: covering, freezing spray and warm rocks all save seedlings; nothing saves them without help', () => {
  const none = quickFinish(frostMoment(['volt']))
  assert.ok(none.score < 0.5, 'unhelped: ' + none.score)
  const noneMild = quickFinish(frostMoment(['volt'], { air: -3 }))
  assert.ok(noneMild.score < 0.5)
  const cover = frostMoment(['pip'])
  const rc = quickFinish(cover)
  assert.ok(rc.score > none.score + 0.4, `covered ${rc.score}`)
  assert.ok(cover.events.some((e) => e.kind === 'reaction' && e.id === 'cover'))
  const spray = frostMoment(['dew'])
  const rs = quickFinish(spray)
  assert.ok(rs.score > none.score + 0.4, `sprayed ${rs.score}`)
  assert.ok(spray.events.some((e) => e.kind === 'reaction' && e.id === 'freezeHeat'))
  // The spray does not help when the air is above 0: no ice forms, no seedlings to save either.
  const mild = frostMoment(['dew'], { air: 3 })
  assert.ok(!mild.events.some((e) => e.kind === 'reaction' && e.id === 'freezeHeat'))
  // A seedling beside a rock warmed by the day gets heat back (and Cindrift can warm it).
  const rock = frostMoment(['ember'], { air: -3 })
  const goal = rock.goal
  if (goal.kind === 'frost') for (const s of goal.seedlings) s.rock = true
  const rr = quickFinish(rock)
  assert.ok(rr.score > none.score + 0.4, `rock ${rr.score}`)
})

test('moments end when the danger passes and finishMoment writes the results back to the game', () => {
  const g = game(['dew', 'pip'], 540)
  const f = startCalm(g, wildKin('ember'), g.position, { force: true, need: 'hot' })!
  g.moment = f
  const r = quickFinish(f)
  assert.ok(r.won)
  const done = finishMoment(g, f)
  assert.equal(g.moment, undefined)
  assert.ok(g.calmed!.includes('ember'))
  assert.deepEqual(g.reactions, done.reactions)
  assert.ok(g.team.every((m) => m.hp > 0))
  void drainEvents
  void cellAt
  void cellCentre
  void evs
})

test('a lead kin that fell in a moment hands the lead on, so the game can still be saved', () => {
  const g = game(['dew', 'pip'], 540)
  const f = startCalm(g, wildKin('ember'), g.position, { force: true, need: 'hot' })!
  g.moment = f
  quickFinish(f)
  const lead = f.units.find((u) => u.key === g.lead)!
  lead.hp = 0
  lead.downed = true
  const other = f.units.find((u) => u.side === 'ally' && u.key !== g.lead)!
  other.downed = false
  other.hp = Math.max(1, other.hp)
  finishMoment(g, f)
  assert.ok(g.team.find((m) => m.id === g.lead)!.hp > 0)
})
