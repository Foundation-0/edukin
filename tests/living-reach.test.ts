import test from 'node:test'
import assert from 'node:assert/strict'
import { inspectable, nearestInspectable } from '../src/living/reach'
import { specimensOf } from '../src/living/specimens'

test('the field guide skips a pine nobody can walk up to and points at one that can be examined', () => {
  const from = { x: -484, y: -428 }
  const pines = specimensOf('valley').filter((s) => s.taxon === 'pine')
  const strictlyNearest = pines.reduce((a, b) =>
    Math.hypot(a.x - from.x, a.y - from.y) <= Math.hypot(b.x - from.x, b.y - from.y) ? a : b,
  )
  assert.equal(strictlyNearest.id, 'valley:tree:2')
  assert.equal(inspectable(strictlyNearest), false)
  const found = nearestInspectable('pine', from)
  assert.ok(found)
  assert.equal(found.s.id, 'valley:tree:71')
  assert.equal(inspectable(found.s), true)
})

test('every specimen the guide can point at has a standing spot', () => {
  for (const taxon of ['pine', 'birch', 'oak']) {
    const found = nearestInspectable(taxon as never, { x: 0, y: 0 })
    if (found) assert.equal(inspectable(found.s), true)
  }
})
