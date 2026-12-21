import test from 'node:test'
import assert from 'node:assert/strict'
import { ids, species } from '../src/game'
import { skyAt } from '../src/living/almanac'
import { DAY } from '../src/living/types'
import { moveFactor } from '../src/curiosity/conditions'
import { LANDMARKS } from '../src/curiosity/geography'
import type { Place } from '../src/curiosity/types'

const MEADOW: Place = { x: 0, y: 0, altitude: 0 }
const LODE: Place = { x: LANDMARKS.lodestone.x, y: LANDMARKS.lodestone.y, altitude: 0 }
const allMoves = ids.flatMap((id) => species[id].moves.map((m) => [id, m] as const))

test('every move factor stays within 0.6 to 1.4 with one plain sentence, across a year', () => {
  for (const seed of [7, 11, 2024])
    for (let t = 0; t < 365 * DAY; t += 97)
      for (const [id, move] of allMoves)
        for (const at of [MEADOW, LODE]) {
          const f = moveFactor(id, move, t, seed, at)
          assert.ok(f.factor >= 0.6 && f.factor <= 1.4 && Number.isFinite(f.factor), `${move} ${f.factor}`)
          assert.ok(f.why.length > 10 && f.why.endsWith('.'), `${move}: ${f.why}`)
          assert.ok(!f.why.includes('—'), f.why)
        }
})

test('Shardle (and Geodane) never change, and say why', () => {
  for (let t = 0; t < 365 * DAY; t += 211)
    for (const move of species.stone.moves) {
      const f = moveFactor('stone', move, t, 7, MEADOW)
      assert.equal(f.factor, 1)
      assert.equal(f.why, 'Rocks change over thousands of years, not hours.')
    }
})

test('Sun Sip follows the Sun: strong at a clear noon, weakest at night', () => {
  let noon = 0,
    night = 0
  for (let d = 0; d < 365; d++) {
    const s = skyAt(d * DAY + 12 * 60, 7)
    if (s.weather.cover === 0) noon = Math.max(noon, moveFactor('pip', 'Sun Sip', d * DAY + 12 * 60, 7, MEADOW).factor)
    night = Math.max(night, moveFactor('pip', 'Sun Sip', d * DAY, 7, MEADOW).factor)
  }
  assert.ok(noon >= 1.15, `${noon}`)
  assert.equal(night, 0.6)
  assert.equal(moveFactor('pip', 'Sun Sip', 100 * DAY, 7, MEADOW).why, 'Plants make sugar from light. No light, no sugar.')
})

test('Magnet Lift is stronger near the lodestone', () => {
  const far: Place = { x: 900, y: 700, altitude: 0 }
  assert.ok(moveFactor('volt', 'Magnet Lift', 0, 7, LODE).factor > moveFactor('volt', 'Magnet Lift', 0, 7, far).factor)
  assert.equal(moveFactor('volt', 'Magnet Lift', 0, 7, far).factor, 0.6)
})

test('Coil Surge is stronger in a storm than in clear air; fire is weaker in rain', () => {
  let storm = -1,
    clear = -1,
    rain = -1
  for (let t = 0; t < 365 * DAY; t += 15) {
    const w = skyAt(t, 7).weather
    if (w.thunder && storm < 0) storm = t
    if (w.state === 'clear' && clear < 0) clear = t
    if (w.state === 'rain' && rain < 0) rain = t
  }
  assert.ok(storm >= 0 && clear >= 0 && rain >= 0)
  assert.ok(moveFactor('volt', 'Coil Surge', storm, 7, MEADOW).factor > moveFactor('volt', 'Coil Surge', clear, 7, MEADOW).factor)
  assert.match(moveFactor('ember', 'Ember Flick', rain, 7, MEADOW).why, /Water carries heat away fast/)
  assert.ok(moveFactor('ember', 'Ember Flick', rain, 7, MEADOW).factor < 1)
})

test('Horolune is stronger at night with the Moon up than by day', () => {
  let day = 2,
    night = 0
  for (let t = 0; t < 120 * DAY; t += 30) {
    const sky = skyAt(t, 7)
    const f = moveFactor('luna', 'Orbit Shift', t, 7, MEADOW).factor
    if (sky.daylight) day = Math.min(day, f)
    else if (sky.moon.elevation > 0 && sky.moon.lit > 0.9) night = Math.max(night, f)
  }
  assert.equal(day, 0.6)
  assert.ok(night > 1.1, `${night}`)
})

test('Flash Flood and Vapor Veil move with the river and the dew gap', () => {
  const vals = new Set<number>()
  for (let t = 0; t < 365 * DAY; t += 180) {
    vals.add(moveFactor('dew', 'Flash Flood', t, 7, MEADOW).factor)
    vals.add(moveFactor('dew', 'Vapor Veil', t, 7, MEADOW).factor)
  }
  assert.ok(vals.size > 10)
})
