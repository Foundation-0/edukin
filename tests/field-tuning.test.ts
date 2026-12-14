// The pace of the moments: a calm takes about 30 to 60 seconds of game time with the right helper and does not finish
// inside two minutes without one; events last long enough to play (about a minute or more).
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { startCalm, startEvent, step } from '../src/field/sim'
import { PRESETS, playtestGame } from '../src/playtest'
import { companion } from '../src/game'
import { eventSpot } from '../src/field/valley'
import type { Id } from '../src/game'
import type { Need } from '../src/field/types'

const base = PRESETS.find((p) => p.id === 'calm-hot')!
const team = (ids: Id[]) => {
  const g = playtestGame(base)
  g.team = ids.map((id) => {
    const m = companion(id)
    m.mastery = 3
    m.level = 8
    return m
  })
  g.lead = g.team[0].id
  return g
}
const calmTime = (need: Need, wild: Id, ids: Id[], salt = 0) => {
  const g = team(ids)
  const m = startCalm(g, companion(wild), g.position, { need, force: true, salt })!
  while (!m.over && m.time < 400) step(m, 0.5)
  return { over: m.over, time: m.time }
}

test('tuning: with the right helper a calm takes 25 to 70 seconds, for every kind of trouble', () => {
  const cases: [Need, Id, Id[]][] = [
    ['hot', 'ember', ['dew', 'pip', 'luna']],
    ['coldwet', 'dew', ['ember', 'pip', 'stone']],
    ['fog', 'volt', ['luna', 'pip', 'stone']],
    ['mud', 'dew', ['stone', 'pip', 'ember']],
    ['fright', 'volt', ['luna', 'stone', 'pip']],
  ]
  for (const [need, wild, ids] of cases) {
    const r = calmTime(need, wild, ids)
    assert.equal(r.over, 'won', need)
    assert.ok(r.time >= 25 && r.time <= 70, `${need} took ${r.time}s`)
  }
})

test('tuning: with no helper that can serve the trouble a calm does not finish inside two minutes', () => {
  const cases: [Need, Id, Id[]][] = [
    ['hot', 'ember', ['pip', 'volt', 'stone']],
    ['fog', 'volt', ['pip', 'volt', 'ember']],
    ['mud', 'dew', ['pip', 'volt', 'luna']],
  ]
  for (const [need, wild, ids] of cases) {
    const r = calmTime(need, wild, ids)
    assert.ok(r.over !== 'won' || r.time >= 120, `${need} ${r.over} at ${r.time}s`)
  }
})

test('tuning: a grass fire, a flood and a frost night each last long enough to play', () => {
  for (const [id, min] of [['fire', 40], ['flood', 55], ['frost', 60]] as const) {
    const p = PRESETS.find((x) => x.id === id)!
    const g = playtestGame(p)
    const m = startEvent(g, id, eventSpot(g, id), { force: true })!
    while (!m.over && m.time < 300) step(m, 0.5)
    assert.ok(m.time >= min && m.time <= 125, `${id} lasted ${m.time}s`)
  }
})
