import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ids } from '../src/game'
import { lessons } from '../src/lessons'
import {
  clips,
  coilTurns,
  drift,
  hotLength,
  orbitReading,
  reading,
  runoff,
  sugars,
  waterBalance,
} from '../src/art/experiment-model'
import { observe } from '../src/bean-model'

test('all lessons expose distinct observations with a readable control at each slider stop', () => {
  for (const id of ids)
    for (const [index, lesson] of lessons[id].entries()) {
      const readings = new Set<string>()
      for (let stop = 0; stop <= 100; stop++) {
        const { label, text } = reading(id, index, stop / 100, 1)
        assert.ok(label && text, lesson.title)
        assert.doesNotMatch(text, /NaN|Infinity|undefined/)
        readings.add(text)
      }
      assert.ok(readings.size >= 2, lesson.title)
    }
})

test('both lamps share the valley light limit, and extra CO₂ only helps under sufficient light', () => {
  for (const light of [0, 1, 2, 3]) {
    const [left, right] = sugars(2, 1, light / 3)
    assert.equal(left, observe({ light, extraCO2: false }, 1).sugar)
    assert.equal(right, observe({ light, extraCO2: true }, 1).sugar)
  }
  assert.deepEqual(sugars(2, 0.5, 1), [2, 2.5])
  assert.deepEqual(sugars(0, 0.5, 1), [0, 1])
  assert.deepEqual(sugars(1, 0.5, 1), [1, 2])
})

test('water stays accounted for across evaporation and equal rain on both slopes', () => {
  for (let i = 0; i <= 100; i++) {
    const { vapor, liquid } = waterBalance(i / 100)
    assert.equal(vapor + liquid, 100)
    const { rain, soil, soaked, stone } = runoff(i / 100)
    assert.equal(rain, soil + soaked)
    assert.equal(rain, stone)
    if (rain > 0) assert.ok(stone > soil)
  }
  assert.ok(runoff(1).soil > 0)
})

test('spoon heating, coil windings and clock offsets track their controls', () => {
  for (let i = 1; i <= 100; i++) {
    const p = i / 100
    assert.ok(hotLength(p, true) > hotLength(p, false))
    assert.ok(coilTurns(p) >= coilTurns(p - 0.01))
    assert.ok(clips(p) >= clips(p - 0.01))
    const { gain, loss, hours } = drift(p)
    assert.ok(Math.abs(gain - loss - (38 * hours) / 24) < 1e-12)
  }
  assert.deepEqual(drift(1), { hours: 24, gain: 45, loss: 7 })
  assert.equal(clips(0), 0)
  assert.equal(clips(1), 3)
})

test('the unlocked clock reading uses the circular orbit budget for the selected time', () => {
  assert.match(orbitReading(1), /45.7 − 7.2 ≈ 38.5 µs/)
  assert.match(orbitReading(0.5), /22.9 − 3.6 ≈ 19.3 µs/)
  assert.match(orbitReading(0), /0.0 − 0.0 ≈ 0.0 µs/)
})
