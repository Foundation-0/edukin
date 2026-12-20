import assert from 'node:assert/strict'
import { test } from 'node:test'
import { courseVelocity } from '../src/sky/flight'
import { ridges } from '../src/sky/air'
import { airAt } from '../src/sky/tufts'

test('a crosswind stronger than the airspeed gives a finite velocity', () => {
  const v = courseVelocity(0, 1, 4.5, 5.2)
  assert.ok(Number.isFinite(v.x) && Number.isFinite(v.y), JSON.stringify(v))
  for (let a = 0; a < 360; a += 7)
    for (const wind of [-10, -5.2, 0, 3, 5.2, 10]) {
      const r = courseVelocity(Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180), 4.5, wind)
      assert.ok(Number.isFinite(r.x) && Number.isFinite(r.y), `${a} ${wind}`)
    }
})

test('Stormcrown ridge lift waits for the storm to be solved', () => {
  const wind = 8
  const r = ridges(wind).find((q) => q.island === 3)!
  const x = r.face + r.side * 10,
    y = r.top + 40
  assert.equal(airAt(x, y, wind, false).lift, 0)
  assert.ok(airAt(x, y, wind, true).lift > 0)
})
