import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadGame, saveGame, type Game } from '../src/game'
import { home, Trails, water } from '../src/land'
import { restoreValley } from '../src/field/save'
import { CUTTINGS, FLOOD_SPOT, FROST_SPOT, HIVES, NESTS, HIVE_SKEPS, NEST_TREES, inHollow } from '../src/field/places'
import { NEXT_AFTER, REACH, WAIT, brew, eventSpot, passLine, resetValleyClock, rise, tickValley } from '../src/field/valley'
import { eventPossible, startEvent, coldPool, weatherReason } from '../src/field/sim'
import { TEACH } from '../src/field/teach'
import { FROZE, TRACE_TIMES, addTrace, traceOf, traceStage } from '../src/field/traces'
import { game } from './field-helpers'
import { PRESETS, playtestGame } from '../src/playtest'
import { endWords, goalWords } from '../src/field/words'
import type { Point } from '../src/field/types'

const store = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), raw: m }
}
const roundTrip = (g: Game, mutate?: (raw: Record<string, unknown>) => void): Game | null => {
  const s = store()
  assert.ok(saveGame(g, s))
  if (mutate) {
    const raw = JSON.parse(s.raw.get('edumon.save.v1')!)
    mutate(raw)
    s.raw.set('edumon.save.v1', JSON.stringify(raw))
  }
  return loadGame(s)
}
const preset = (id: string) => PRESETS.find((p) => p.id === id)!
const far = (p: Point) => Math.hypot(p.x - home.x, p.y - home.y)

test('every event place is far from home, on dry walkable ground, and in the place that suits it', () => {
  const paths = new Trails([])
  const places: [string, Point][] = [['hives', HIVES], ['nests', NESTS], ['flood spot', FLOOD_SPOT], ['frost spot', FROST_SPOT], ...HIVE_SKEPS.map((p, i): [string, Point] => ['skep ' + i, p]), ...NEST_TREES.map((p, i): [string, Point] => ['willow ' + i, p]), ...CUTTINGS.map((p, i): [string, Point] => ['cutting ' + i, p])]
  for (const [name, p] of places) {
    assert.ok(paths.walkable(p.x, p.y) && !water(p.x, p.y), name + ' is dry, walkable ground')
    assert.ok(far(p) >= 600, name + ' is at least 600 units from home: ' + far(p))
  }
  for (const id of ['fire', 'flood', 'frost'] as const) {
    const g = playtestGame(preset(id))
    const at = eventSpot(g, id)
    assert.ok(paths.walkable(at.x, at.y), id + ' spot is walkable')
    assert.ok(far(at) >= 600, id + ' spot is far from home')
    assert.equal(eventPossible(g, id, at), null, id + ' preset sky allows it at its place')
  }
  assert.ok(Math.hypot(HIVES.x + 1000, HIVES.y - 60) < 200, 'the hives are on the heath')
  assert.ok(inHollow(CUTTINGS[0]) || Math.hypot(CUTTINGS[0].x + 560, CUTTINGS[0].y - 640) < 200, 'the cuttings are by the pond')
})

test('the fire protects the beehives whatever way the wind has turned; flood the willow nests; frost the cuttings', () => {
  const g = playtestGame(preset('fire'))
  const at = eventSpot(g, 'fire')
  const f = startEvent(g, 'fire', at, { force: true, sky: { windFrom: 90 } })!
  assert.equal(f.goal.kind === 'fire' && f.goal.areas[0].name, 'the beehives')
  assert.deepEqual(f.goal.kind === 'fire' && f.goal.areas[0].at, HIVES)
  const fl = startEvent(playtestGame(preset('flood')), 'flood', eventSpot(playtestGame(preset('flood')), 'flood'), { force: true })!
  assert.equal(fl.goal.kind === 'flood' && fl.goal.areas[0].name, 'the willow nests')
  const fr = startEvent(playtestGame(preset('frost')), 'frost', FROST_SPOT, { force: true })!
  assert.deepEqual(fr.goal.kind === 'frost' && fr.goal.seedlings.map((s) => s.at), CUTTINGS)
  assert.match(goalWords(fr.goal as never, 1).title, /^Cuttings 4 of 4$/)
  assert.match(endWords(fl.goal as never, true, 0.9).title, /willow nests/)
})

test('cold air pools in the hollow on a still clear night, which is real, and nowhere else', () => {
  const calm = { windSpeed: 0.5, cover: 0.1 } as never
  assert.ok(coldPool(calm, FROST_SPOT) > 0)
  assert.equal(coldPool({ windSpeed: 5, cover: 0.1 } as never, FROST_SPOT), 0)
  assert.equal(coldPool({ windSpeed: 0.5, cover: 0.9 } as never, FROST_SPOT), 0)
  assert.equal(coldPool(calm, HIVES), 0)
})

test('an event rises, waits, starts when the player comes, and passes by itself with a true line', () => {
  resetValleyClock()
  const g = playtestGame(preset('fire'))
  const said: string[] = []
  const say = (l: string) => said.push(l)
  const away = { x: -300, y: 0 }
  g.valley = { day: -1, brewing: rise(g, 'fire', away, g.living!.t) }
  assert.match(g.valley.brewing!.line, /heath\. Look west\.$/)
  assert.equal(tickValley(g, away, say), null, 'it waits for the player')
  // Walking within reach starts it, once.
  const at = g.valley.brewing!.at
  const hit = tickValley(g, { x: at.x + REACH - 5, y: at.y }, say)
  assert.equal(hit?.kind, 'fire')
  assert.equal(g.valley.brewing, null)
  // If nobody comes it passes after a few hours, with one line about the weather then.
  g.valley = { day: 5, brewing: rise(g, 'fire', away, g.living!.t) }
  g.living!.t += WAIT + 1
  assert.equal(tickValley(g, away, say), null)
  assert.equal(g.valley.brewing, null)
  assert.equal(said.length, 1)
  assert.equal(said[0], passLine(g, { kind: 'fire', at, line: '', from: 0, until: 1 }))
  assert.ok(said[0].length < 80)
})

test('one event a game day: once today has had its event, no hour of today brews another', () => {
  resetValleyClock()
  const g = playtestGame(preset('fire'))
  const day = Math.floor(g.living!.t / 1440)
  g.valley = { day, brewing: null }
  g.living!.t = day * 1440
  tickValley(g, { x: 0, y: 0 }, () => {})
  for (let h = 1; h < 24; h++) {
    g.living!.t = day * 1440 + h * 60
    tickValley(g, { x: 0, y: 0 }, () => {})
    assert.equal(g.valley.brewing, null, 'no second event on hour ' + h)
  }
  // And a brewing event is the one event anywhere: brew() is only asked when nothing is brewing.
  const b = brew(g, { x: 0, y: 0 }, g.living!.t)
  if (b) assert.equal(b.until - b.from, WAIT)
})

test('the brewing event is saved, and a damaged one is dropped without costing the save', () => {
  const g = playtestGame(preset('flood'))
  g.valley = { day: 12, brewing: rise(g, 'flood', { x: 0, y: 0 }, g.living!.t) }
  const back = roundTrip(g)!
  assert.deepEqual(back.valley, g.valley, 'a reload keeps it, so a second event cannot start the same day')
  for (const bad of [
    { day: 'x', brewing: null },
    { day: 12, brewing: { ...g.valley.brewing, kind: 'rockslide' } },
    { day: 12, brewing: { ...g.valley.brewing, at: { x: 0, y: 0 } } },
    { day: 12, brewing: { ...g.valley.brewing, until: g.valley.brewing!.from - 1 } },
    { day: 12, brewing: { ...g.valley.brewing, until: g.valley.brewing!.from + 1e6 } },
    { day: 12, brewing: { ...g.valley.brewing, line: 'x'.repeat(500) } },
    { day: 12, brewing: { ...g.valley.brewing, at: { x: NaN, y: 1 } } },
  ]) {
    const r = roundTrip(g, (raw) => (raw.valley = bad))!
    assert.ok(r, 'the save loads')
    assert.deepEqual(r.team, g.team)
    assert.equal(r.valley?.brewing ?? null, null, JSON.stringify(bad).slice(0, 60))
  }
  assert.equal(restoreValley('nope'), undefined)
  assert.equal(restoreValley([]), undefined)
  assert.deepEqual(roundTrip(g, (raw) => (raw.valley = 5))!.valley, undefined)
})

test('once a kin understands one idea, the next event comes sooner: another kind first, and only in weather that allows it', () => {
  const gaps: Record<string, number[]> = { idea: [], none: [] }
  for (const mode of ['idea', 'none'] as const)
    for (let i = 0; i < 12; i++) {
      resetValleyClock()
      const g = game(['pip'])
      g.living!.seed = 1000 + i * 37
      const from = g.living!.t
      if (mode === 'idea') g.explained = [{ kin: 'pip', id: 'wetStops', line: TEACH.wetStops.right, t: from }]
      g.valley = { day: Math.floor(from / 1440), brewing: null, last: { kind: 'fire', t: from } }
      for (let t = from; t < from + 1440 * 4; t += 10) {
        g.living!.t = t
        tickValley(g, { x: 0, y: 0 }, () => {})
        if (!g.valley.brewing) continue
        assert.equal(weatherReason(g, g.valley.brewing.kind, g.valley.brewing.at), null, 'the weather really allows it')
        assert.ok(t - from >= NEXT_AFTER)
        assert.deepEqual(g.valley.last, { kind: g.valley.brewing.kind, t })
        gaps[mode].push(t - from)
        break
      }
    }
  const mid = (a: number[]) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]
  assert.ok(mid(gaps.idea) < mid(gaps.none), `${mid(gaps.idea)} before ${mid(gaps.none)}`)
})

test('burnt and flooded ground is remembered: it greens over, goes, and survives a save; junk is dropped', () => {
  const g = playtestGame(preset('fire'))
  const f = startEvent(g, 'fire', eventSpot(g, 'fire'), { force: true })!
  assert.equal(traceOf(f, [], 100), null, 'nothing burned, nothing is left')
  const x = traceOf(f, [5, 7, 5], 100)!
  assert.deepEqual(x.cells, [5, 7])
  assert.deepEqual([0, TRACE_TIMES.tips, TRACE_TIMES.green, TRACE_TIMES.gone].map((d) => traceStage(x, 100 + d)), ['ash', 'tips', 'green', null])
  g.valley = { day: 3, brewing: null, last: { kind: 'fire', t: 90 }, traces: addTrace([{ ...x, t: 1 }], x) }
  assert.equal(g.valley.traces!.length, 1, 'the newer fire takes the place of the older')
  assert.deepEqual(roundTrip(g)!.valley, g.valley)
  for (const bad of [{ ...x, kind: 'moon' }, { ...x, cells: [9999] }, { ...x, cells: [] }, { ...x, origin: null }, { ...x, t: 'now' }, 4]) {
    const r = roundTrip(g, (raw) => ((raw.valley as Record<string, unknown>).traces = [bad]))!
    assert.equal(r.valley!.traces, undefined)
    assert.equal(r.valley!.day, 3)
  }
  assert.equal(roundTrip(g, (raw) => ((raw.valley as Record<string, unknown>).last = { kind: 'moon', t: 5 }))!.valley!.last, undefined)
})

test('after a frost night the covers stay on the cuttings for half a day, and one that froze hangs brown', () => {
  const g = playtestGame(preset('frost'))
  const f = startEvent(g, 'frost', eventSpot(g, 'frost'), { force: true })!
  assert.ok(f.goal.kind === 'frost')
  if (f.goal.kind !== 'frost') return
  f.goal.seedlings.forEach((s, i) => ((s.cover = i < 2 ? 20 : 0), (s.lost = i === 3)))
  const x = traceOf(f, [], 50)!
  assert.deepEqual([x.kind, x.cells], ['frost', [0, 1, FROZE + 3]], 'only what was really covered or really froze')
  assert.deepEqual([0, TRACE_TIMES.covers, TRACE_TIMES.gone].map((d) => traceStage(x, 50 + d)), ['covers', 'bare', null])
  g.valley = { day: 3, brewing: null, traces: addTrace(undefined, x) }
  assert.deepEqual(roundTrip(g)!.valley, g.valley)
})
