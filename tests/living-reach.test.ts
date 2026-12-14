import test from 'node:test'
import assert from 'node:assert/strict'
import { Trails } from '../src/land'
import { stampBoxes } from '../src/curiosity/worldlayer'
import { BEANS_AT, Reach, nearestInspectable } from '../src/living/reach'
import { specimenBlocks, specimensOf } from '../src/living/specimens'
import type { Specimen } from '../src/living/types'

// The walking grid built the way the world builds it: empty, then every box stamped in.
const paths = new Trails([])
stampBoxes(paths, [...specimenBlocks('valley'), { x: BEANS_AT.x, y: BEANS_AT.y - 7, rx: 27, ry: 6 }])
const reach = new Reach(paths, { x: 0, y: 0 })
const all = specimensOf('valley')
const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)

test('the field guide skips a tree nobody can walk up to and points at one that can be examined', () => {
  // A tree past the walkable edge, and a walkable spot near it from which it is still the closest of its kind.
  let checked = 0
  for (const s of all) {
    if (!s.tree || reach.inspectable(s)) continue
    const spot = reach.standNear({ ...s, block: undefined } as Specimen, s, -200)
    if (!spot) continue
    const kin = all.filter((k) => k.taxon === s.taxon)
    const nearest = kin.reduce((a, b) => (dist(a, spot) <= dist(b, spot) ? a : b))
    if (nearest.id !== s.id) continue
    const found = nearestInspectable(s.taxon, spot, reach)
    assert.ok(found, `some ${s.taxon} can be examined`)
    assert.notEqual(found.s.id, s.id)
    assert.equal(reach.inspectable(found.s), true)
    if (++checked >= 5) break
  }
  assert.ok(checked > 0, 'the wider valley still has border trees nobody can reach')
})

test('every specimen the guide can point at has a standing spot', () => {
  for (const taxon of ['pine', 'birch', 'oak', 'beech', 'holly'] as const) {
    const found = nearestInspectable(taxon, { x: 0, y: 0 }, reach)
    if (found) assert.equal(reach.inspectable(found.s), true)
  }
})

test('without a running world the guide still answers, from every specimen', () => {
  const found = nearestInspectable('oak', { x: 0, y: 0 }, undefined)
  assert.ok(found)
})
