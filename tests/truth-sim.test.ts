// Truth and bug fixes in the moment simulation (alpha package p1-truth): one cooldown tick, helpers that do not die
// at work, frost that is really frost, moments nobody could win do not start, fire and flood that need the child.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { companion, maxHp } from '../src/game'
import { FROST_COLD, HURT_AT, NEED_WANTS, NEED_WHY, goalDef } from '../src/field/goals'
import { canHelp, eventPossible, finishMoment, quickFinish, startCalm, startEvent, step } from '../src/field/sim'
import { eventSpot } from '../src/field/valley'
import { PRESETS, playtestGame } from '../src/playtest'
import { COLS } from '../src/field/types'
import { restoreMoment } from '../src/field/save'
import { saveGame, loadGame } from '../src/game'
import type { Moment } from '../src/field/types'
import { cellCentre, dist } from '../src/field/surfaces'
import type { Id } from '../src/game'
import { blank, calmMoment, eventMoment, game, NIGHT, set, MORNING } from './field-helpers'

test('a wild kin\'s accident cooldown ticks down once: accidents come every 3.5 to 5.5 seconds', () => {
  const f = calmMoment(['pip'], 'volt', { need: 'fright' }) // volt's first move is a zap, so it has accidents
  blank(f, { thunder: true })
  const times: number[] = []
  for (let k = 0; k < 4000 && times.length < 6; k++) {
    f.goal.kind === 'calm' && (f.goal.calm = 20) // keep it upset
    f.events = []
    step(f, 0.05)
    if (f.events.some((e) => e.kind === 'windup' && (e as { by: string }).by === 'wild')) times.push(f.time)
  }
  assert.ok(times.length >= 4, 'accidents happen')
  for (let i = 1; i < times.length; i++) {
    const gap = times[i] - times[i - 1]
    assert.ok(gap >= 3.4 && gap <= 5.7, `gap ${gap}`)
  }
})

test('a helper is never downed by standing in its own work spot: fire and charged water, 120 seconds', () => {
  for (const team of [['dew', 'stone', 'pip'], ['dew', 'volt'], ['stone']] as const) {
    const fire = eventMoment([...team], 'fire', { sky: { rain: 0, windSpeed: 5, windFrom: 270, air: 20, fog: false } })
    blank(fire, { rain: 0, windSpeed: 5, windFrom: 270, air: 20 })
    goalDef(fire).prepare(fire)
    while (fire.time < 120 && !fire.over) step(fire, 0.5)
    assert.ok(fire.units.every((u) => !u.downed), 'fire: ' + team.join())
    // A charged puddle round the thing they must work on.
    const c = calmMoment([...team], 'ember', { need: 'hot' })
    blank(c)
    const w = c.units.find((u) => u.side === 'wild')!
    for (let dx = -40; dx <= 40; dx += 10) for (let dy = -40; dy <= 40; dy += 10) {
      const i = set(c, { x: w.pos.x + dx, y: w.pos.y + dy }, 'water')
      c.grid.charge[i] = 30
    }
    while (c.time < 120 && !c.over) {
      step(c, 0.5)
      for (let i = 0; i < c.grid.charge.length; i++) if (c.grid.charge[i] > 0) c.grid.charge[i] = 30 // never fades
    }
    assert.ok(c.units.filter((u) => u.side === 'ally').every((u) => !u.downed), 'charged: ' + team.join())
  }
})

test('a kin standing in fire steps out at once and is not stung again straight away', () => {
  const f = calmMoment(['dew'], 'ember')
  blank(f)
  const u = f.units[0]
  const i = set(f, u.pos, 'fire', 30)
  f.grid.timer[i] = 30
  u.thinkIn = 99
  u.plan = { kind: 'idle', until: 99 }
  let hits = 0
  for (let k = 0; k < 60; k++) {
    f.events = []
    step(f, 0.05)
    hits += f.events.filter((e) => e.kind === 'hit').length
  }
  assert.ok(hits <= 2, 'at most a sting or two: ' + hits)
  assert.ok(!u.downed)
})

test('frost needs a night cold enough to hurt seedlings with nobody helping', () => {
  assert.ok(FROST_COLD <= HURT_AT)
  const g = game(['dew', 'pip'], NIGHT)
  const k = { ...startEvent(g, 'frost', g.position, { force: true })!.sky, night: true, cover: 0.1, windSpeed: 5 }
  assert.ok(eventPossible(g, 'frost', g.position, { ...k, air: -0.2 }), 'at -0.2 it is not a frost night')
  assert.ok(eventPossible(g, 'frost', g.position, { ...k, air: -2 }), 'at -2 the seedlings are not yet hurt')
  assert.equal(eventPossible(g, 'frost', g.position, { ...k, air: -4 }), null)
  // At a real frost night nobody helping loses seedlings, so it is no free win.
  const f = eventMoment(['volt'], 'frost', { sky: { air: -4, night: true, cover: 0.1, windSpeed: 1 } }, NIGHT)
  assert.ok(quickFinish(f).score < 0.5)
  // The playtest frost night really is one, at its own place.
  const p = PRESETS.find((x) => x.id === 'frost')!
  const pg = playtestGame(p)
  assert.equal(eventPossible(pg, 'frost', eventSpot(pg, 'frost')), null)
  const real = startEvent(pg, 'frost', eventSpot(pg, 'frost'))!
  assert.ok(real.sky.air <= FROST_COLD, 'air ' + real.sky.air)
  assert.ok(real.goal.kind === 'frost' && real.goal.seedlings.every((s) => s.temp > real.sky.air))
})

test('a calm nobody on the team can help with does not start; the first guided moment still does', () => {
  const g = game(['pip'], MORNING, undefined, 0) // pip at mastery 0 knows only its first move, which does nothing for fog
  g.taught = ['first']
  const wild = companion('volt')
  assert.ok(!canHelp(g, NEED_WANTS.fog))
  assert.equal(startCalm(g, wild, g.position, { need: 'fog' }), null)
  assert.ok(startCalm(g, wild, g.position, { need: 'fog', force: true }), 'forced still starts')
  const fresh = game(['pip'], MORNING, undefined, 0)
  fresh.taught = []
  assert.ok(startCalm(fresh, wild, g.position, { need: 'fog' }), 'guided first moment applies')
  const strong = game(['luna'], MORNING, undefined, 3)
  strong.taught = ['first']
  assert.ok(canHelp(strong, NEED_WANTS.fog) || canHelp(strong, NEED_WANTS.hot) || canHelp(strong, NEED_WANTS.coldwet))
})

test('a valley event the team cannot help with brings a wild helper of the place; with none it is not possible, with a reason', () => {
  let t = MORNING
  const dry = (id: 'volt' | 'dew', mastery: number) => {
    // A day when the ground is dry, so only the party can be the reason.
    for (t = MORNING; t < MORNING + 60 * 1440; t += 1440) {
      const g = game([id], t, undefined, mastery)
      const k = { ...startEvent(g, 'fire', g.position, { force: true })!.sky, rain: 0, fog: false, windSpeed: 5, air: 20 }
      if (!/wet/.test(eventPossible(g, 'fire', g.position, k) ?? '')) return { g, k }
    }
    throw new Error('no dry day')
  }
  const { g, k } = dry('volt', 0)
  // volt at mastery 0 knows only its zap, so a wild Dewdrop from the water comes to help, and says so in the moment.
  assert.equal(eventPossible(g, 'fire', g.position, k), null)
  const f = startEvent(g, 'fire', g.position, { force: true, sky: k })!
  assert.equal(f.guest, 'dew')
  assert.ok(f.units.some((u) => u.side === 'ally' && u.key === 'dew'))
  assert.ok(!g.team.some((m) => m.id === 'dew'), 'the helper does not join the team')
  // A worn-out Dewdrop on the team cannot help, and no wild one comes in its place.
  const tired = game(['volt', 'dew'], t, undefined, 0)
  tired.team.find((m) => m.id === 'dew')!.hp = 0
  assert.match(eventPossible(tired, 'fire', tired.position, k) ?? '', /None of your kin/)
  const good = game(['dew', 'stone'], t)
  assert.equal(eventPossible(good, 'fire', good.position, k), null)
})

test('a gentle kin\'s company reaches the wild kin at its real distance', () => {
  const f = calmMoment(['luna', 'stone'], 'ember', { need: 'hot' })
  for (const u of f.units) if (u.side === 'ally') u.temper = 'steady'
  const w = f.units.find((u) => u.side === 'wild')!
  const a = f.units.find((u) => u.side === 'ally')!
  assert.ok(Math.hypot(a.pos.x - w.pos.x, a.pos.y - w.pos.y) > 60, 'it starts far apart')
  blank(f)
  const before = f.goal.kind === 'calm' ? f.goal.calm : 0
  for (let k = 0; k < 40; k++) {
    for (const u of f.units) if (u.side === 'ally') { u.thinkIn = 99; u.plan = { kind: 'idle', until: 99 } }
    step(f, 0.05)
  }
  assert.ok((f.goal.kind === 'calm' ? f.goal.calm : 0) > before, 'calm rose from company alone')
})

test('a moment can be ended mid-way: finishMoment hands back a result and clears it', () => {
  const g = game(['dew', 'pip'], MORNING)
  const f = startCalm(g, companion('ember'), g.position, { need: 'hot', force: true })!
  g.moment = f
  for (let k = 0; k < 6; k++) step(f, 0.5)
  f.over = 'lost'
  const r = finishMoment(g, f)
  assert.equal(r.won, false)
  assert.equal(g.moment, undefined)
  assert.ok(g.team.every((m) => m.hp > 0))
})

test('the cooling line says only what really happens', () => {
  assert.doesNotMatch(NEED_WHY.hot, /shade/i)
  assert.match(NEED_WHY.hot, /Water soaks up the heat/)
  for (const w of Object.values(NEED_WHY)) assert.ok(!/ and /.test(w.split(',')[0]) || w.length < 90, w)
})

/** The place a watchful child would send a kin: just in front of the flame that is nearest the hives, on the hives' side. */
const inFront = (f: Moment) => {
  if (f.goal.kind !== 'fire') return null
  const at = f.goal.areas[0].at,
    flames = [...f.grid.ground.keys()].filter((i) => f.grid.ground[i] === 'fire').map((i) => cellCentre(f.grid, i))
  const near = flames.sort((a, b) => dist(a, at) - dist(b, at))[0]
  if (!near || dist(near, at) < 20) return null
  const t = (dist(near, at) - 24) / dist(near, at)
  return { x: at.x + (near.x - at.x) * t, y: at.y + (near.y - at.y) * t }
}
const unaidedFire = (team: string[], salt: number, sends: boolean) => {
  const f = eventMoment(team as never, 'fire', { salt, sky: { rain: 0, windSpeed: 5, windFrom: 270, air: 20, fog: false } })
  blank(f, { rain: 0, windSpeed: 5, windFrom: 270, air: 20 })
  goalDef(f).prepare(f)
  let k = 0
  while (!f.over && f.time < 300) {
    // Every four seconds the child looks where the fire is now and sends the first kin there. (It used to call the kin once,
    // at the start, to the upwind side: kin now go round the fire by themselves, so that one call no longer changes much,
    // and picking a kin and sending it is the way a child does this.)
    const to = sends && k % 8 === 2 ? inFront(f) : null
    step(f, 0.5, to ? [{ kind: 'pick', ids: [f.units[0].key as Id] }, { kind: 'send', to }] : [])
    k++
  }
  return f.score
}
const mean = (a: number[]) => a.reduce((p, q) => p + q, 0) / a.length

test('fire: kin who cannot help lose the hives; a child who sends the kin to the right side does better', () => {
  const seeds = Array.from({ length: 12 }, (_, i) => i)
  const none = mean(seeds.map((s) => unaidedFire(['volt'], s, false)))
  assert.ok(none <= 0.6, 'kin that cannot help lose a lot of the hives: ' + none)
  const alone = mean(seeds.map((s) => unaidedFire(['stone'], s, false)))
  const sent = mean(seeds.map((s) => unaidedFire(['stone'], s, true)))
  assert.ok(sent > alone + 0.1, `sent ${sent} vs alone ${alone}`)
  const trio = mean(seeds.map((s) => unaidedFire(['dew', 'stone', 'pip'], s, false)))
  assert.ok(trio < 0.95, 'even three helpers do not save everything on their own: ' + trio)
})

test('flood: with no bank the beds are lost, and the child-built bank saves them', () => {
  const make = (bank: boolean) => {
    const f = eventMoment(['volt'], 'flood', { sky: { rain: 3 } })
    blank(f, { rain: 3 })
    for (let r = 0; r < 24; r++) f.grid.ground[r * COLS + 3] = 'water'
    const g = f.goal
    if (g.kind === 'flood') {
      g.areas = [{ name: 'the seed beds', at: { x: f.centre.x + 30, y: f.centre.y }, r: 24, hits: [], fuel: 0 }]
      g.rise = 60
    }
    if (bank) for (let r = 0; r < 24; r++) for (const c of [8, 9]) f.grid.ground[r * COLS + c] = 'bank'
    for (const u of f.units) u.pos = { x: f.centre.x - 20, y: f.centre.y }
    return f
  }
  const open = quickFinish(make(false)).score,
    walled = quickFinish(make(true)).score
  assert.ok(open < 0.5 && walled > 0.9, `open ${open} walled ${walled}`)
})

test('a damaged moment record is pinned to valid values, not fatal', () => {
  const g = game(['dew', 'pip'], MORNING)
  const f = startCalm(g, companion('ember'), g.position, { need: 'hot', force: true })!
  g.moment = f
  const store = new Map<string, string>()
  const s = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v) }
  assert.ok(saveGame(g, s))
  const raw = JSON.parse(store.get('edumon.save.v1')!)
  const m = raw.moment
  const wild = m.units.find((u: { side: string }) => u.side === 'wild')
  wild.hp = 999999
  wild.maxHp = 7
  wild.downed = true
  wild.held = 'flint'
  const ally = m.units.find((u: { side: string }) => u.side === 'ally')
  ally.hp = 0
  ally.downed = false
  const back = restoreMoment(m, g)
  assert.ok(back)
  const w = back!.units.find((u) => u.side === 'wild')!
  assert.deepEqual([w.hp, w.maxHp, w.downed, w.held], [1, 1, false, null])
  const a = back!.units.find((u) => u.side === 'ally')!
  assert.equal(a.downed, true)
  // Four allies in an event record (no wild kin): only three come back.
  const g4 = game(['dew', 'pip', 'stone', 'luna'], MORNING)
  const ev = eventMoment(['dew', 'pip', 'stone'], 'fire')
  g4.moment = ev
  const store4 = new Map<string, string>()
  assert.ok(saveGame(g4, { getItem: (k: string) => store4.get(k) ?? null, setItem: (k: string, v: string) => void store4.set(k, v) }))
  const rec = JSON.parse(store4.get('edumon.save.v1')!).moment
  const base = rec.units[0]
  const luna = g4.team[3]
  rec.units.push({ ...base, key: 'luna', species: 'luna', hp: luna.hp, maxHp: maxHp(luna) })
  assert.equal(rec.units.filter((u: { side: string }) => u.side === 'ally').length, 4)
  const r4 = restoreMoment(rec, g4)
  assert.ok(r4, 'a record with a fourth ally is repaired, not refused')
  assert.equal(r4!.units.filter((u) => u.side === 'ally').length, 3)
  void loadGame
})

test('the reason shown names what the helping move really did', async () => {
  const { whyFor } = await import('../src/field/goals')
  assert.equal(whyFor('hot', 'drench'), NEED_WHY.hot)
  assert.ok(!/water/i.test(whyFor('hot', 'shade')), 'shade does not soak anything')
  assert.match(whyFor('hot', 'shade'), /Sun/)
  assert.notEqual(whyFor('fright', 'bank'), whyFor('fright', 'soothe'))
  for (const need of Object.keys(NEED_WANTS) as (keyof typeof NEED_WANTS)[])
    for (const e of NEED_WANTS[need]) assert.ok(whyFor(need, e).length > 10)
})

test('an event that passes because nobody, not even a wild helper, can help says so, and a frost that ends is not said to be above freezing', async () => {
  const { passLine } = await import('../src/field/valley')
  const { weatherReason } = await import('../src/field/sim')
  let found = false
  for (let t = 0; t < 400 * 1440 && !found; t += 60) {
    const g = game(['volt'], t, undefined, 0)
    const at = eventSpot(g, 'fire')
    if (weatherReason(g, 'fire', at)) continue
    found = true
    // A lone Voltkit has no move for a fire, but a wild Rillip of the place would have come to help: so that is not why it passed.
    assert.doesNotMatch(passLine(g, { kind: 'fire', at, line: '', from: t, until: t + 60 }), /None of your kin/)
    // With a worn-out Rillip on the team there is no helper and no move, and the line says so.
    const tired = game(['volt', 'dew'], t, undefined, 0)
    tired.team.find((m) => m.id === 'dew')!.hp = 0
    assert.match(passLine(tired, { kind: 'fire', at, line: '', from: t, until: t + 60 }), /None of your kin/)
    const good = game(['dew', 'stone'], t)
    assert.doesNotMatch(passLine(good, { kind: 'fire', at, line: '', from: t, until: t + 60 }), /None of your kin/)
  }
  assert.ok(found, 'a day when the weather allows fire')
})
