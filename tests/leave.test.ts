/** A wild kin that is met looks at the hero, holds a beat, goes its own way, and looks back once before it is gone. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { LOOK, comeBack, leave, looking, stepLeave, type Leave } from '../src/play/leave'

const DT = 1 / 60
const hero = { x: -30, y: 0 }
/** A bent way of about 130 units, away from the hero. */
const way = [
  ...Array.from({ length: 16 }, (_, i) => ({ x: (i + 1) * 4, y: 0 })),
  ...Array.from({ length: 16 }, (_, i) => ({ x: 64, y: -(i + 1) * 4 })),
]
/** Steps it to the end of its way, and says what was seen of it on each step. */
function watch(k: Leave, at: (t: number) => { x: number; y: number } = () => hero, still = false) {
  const seen: { t: number; x: number; y: number; hop: number; face: number }[] = []
  for (let i = 1; i < 60 * 30; i++) {
    const on = stepLeave(k, DT, at(i * DT), still)
    seen.push({ t: i * DT, x: k.x, y: k.y, hop: k.hop, face: k.face })
    if (!on) return seen
  }
  assert.fail('it never got there')
}
const far = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)

test('it looks at the hero and holds still for a beat before it goes anywhere', () => {
  const seen = watch(leave({ x: 0, y: 0 }, hero, way)),
    beat = seen.filter((q) => q.t < LOOK - DT)
  assert.ok(beat.length > 60, 'long enough for a child to see')
  assert.ok(beat.every((q) => q.x === 0 && q.y === 0 && q.face === -1), 'where it stood, facing the hero')
  assert.ok(Math.max(...beat.map((q) => q.hop)) > 4, 'with one small hop')
})

test('it walks its whole way with no jump, and stops once to look back just before the end', () => {
  // Six points from the end, 24 units: there it can still be seen whole.
  const seen = watch(leave({ x: 0, y: 0 }, hero, way, 6))
  for (let i = 1; i < seen.length; i++) assert.ok(far(seen[i], seen[i - 1]) < 2.5, 'step ' + i)
  assert.deepEqual([seen.at(-1)!.x, seen.at(-1)!.y], [64, -64])
  const back = seen.filter((q) => q.t > LOOK + 0.5 && q.face === -1)
  assert.ok(back.length > 45 && back.length < 75, 'about a second: ' + back.length)
  assert.ok(back.every((q) => far(q, back[0]) === 0 && Math.abs(64 + q.y - 24) < 2), 'near the end: ' + back[0].y)
})

test('with somebody at its heels it hurries on and does not stop to look', () => {
  const calm = watch(leave({ x: 0, y: 0 }, hero, way, 6)).at(-1)!.t,
    k = leave({ x: 0, y: 0 }, hero, way, 6),
    chased = watch(k, () => ({ x: k.x - 12, y: k.y })).at(-1)!.t
  assert.ok(chased < calm - 1.5, `${chased} against ${calm}`)
})

test('it comes back the way it went, at a stroll, to where it was met', () => {
  const k = leave({ x: 0, y: 0 }, hero, way, 6)
  watch(k)
  const again = comeBack(k)
  assert.equal(looking(again), false)
  const seen = watch(again)
  assert.deepEqual([seen.at(-1)!.x, seen.at(-1)!.y], [0, 0])
  assert.ok(far(seen[0], { x: 64, y: -64 }) < 2, 'from where it had got to')
  assert.ok(seen.at(-1)!.t > 3.5, 'in no hurry')
})

test('with reduced motion it still turns and goes, without a hop', () => {
  const seen = watch(leave({ x: 0, y: 0 }, hero, way), undefined, true)
  assert.ok(seen.every((q) => q.hop === 0))
  assert.deepEqual([seen.at(-1)!.x, seen.at(-1)!.y], [64, -64])
})
