import test from 'node:test'
import assert from 'node:assert/strict'
import { sweep, touches, crossesGate } from '../src/flow-model'

test('A fast swipe collects a star only on the actual path', () => {
  const start = { x: 20, y: 80 },
    end = { x: 100, y: 20 }
  assert.ok(touches(start, end, { x: 60, y: 50 }, 1))
  assert.ok(!touches(start, end, { x: 140, y: -10 }, 8))
  assert.ok(!touches(start, start, end, 8))
})

test('A ring can be traced in either direction, but backtracking and cutting across it cannot count', () => {
  const center = { x: 100, y: 80 },
    r = 60
  const points = Array.from({ length: 9 }, (_, i) => ({
    x: center.x + r * Math.cos((i * Math.PI) / 4),
    y: center.y + r * Math.sin((i * Math.PI) / 4),
  }))
  function angle(path: typeof points) {
    return path.slice(1).reduce((sum, p, i) => sum + sweep(path[i], p, center, r)!, 0)
  }
  assert.ok(Math.abs(angle(points) - 2 * Math.PI) < 1e-9)
  assert.ok(Math.abs(angle([...points].reverse()) + 2 * Math.PI) < 1e-9)
  assert.equal(angle([points[0], points[1], points[0]]), 0)
  assert.equal(sweep(points[0], points[4], center, r), null)
  assert.equal(sweep(points[0], { x: 220, y: 120 }, center, r), null)
})

test('a swipe can take either side of a wide gate, while a path between gates stays neutral', () => {
  for (const x of [57, 100, 143])
    assert.ok(crossesGate({ x, y: 10 }, { x, y: 100 }, { x: 100, y: 40 }, 90, 24))
  assert.ok(!crossesGate({ x: 0, y: 80 }, { x: 200, y: 80 }, { x: 100, y: 40 }, 90, 24))
})
