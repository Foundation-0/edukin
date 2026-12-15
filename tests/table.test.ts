// The picture table's book-keeping (src/engine/table.ts): what is kept, what is looked up, and what is let go.
// A "picture" here is only a record of how it was made, so the rules can be tested without a canvas.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { table } from '../src/engine/table'

interface Picture {
  w: number
  h: number
  painted: string
}
const blank = (w: number, h: number): Picture => ({ w, h, painted: '' })
const oak = {},
  birch = {}

test('a picture asked for twice is painted once', () => {
  const t = table(blank)
  let painted = 0
  const paint = (p: Picture) => {
    painted++
    p.painted = 'oak leaning 2'
  }
  const first = t.get(oak, 'lean 2', 40, 50, paint),
    second = t.get(oak, 'lean 2', 40, 50, paint)
  assert.equal(painted, 1)
  assert.equal(first, second)
  assert.equal(first?.painted, 'oak leaning 2')
  assert.deepEqual(t.tally(), { kept: 1, pixels: 2000, hits: 1, misses: 1, dropped: 0 })
})

test('another lean, or another plant, is another picture', () => {
  const t = table(blank)
  const made: string[] = []
  const paint = (name: string) => (p: Picture) => {
    made.push(name)
    p.painted = name
  }
  t.get(oak, 'lean 2', 10, 10, paint('oak 2'))
  t.get(oak, 'lean -2', 10, 10, paint('oak -2'))
  t.get(birch, 'lean 2', 10, 10, paint('birch 2'))
  assert.deepEqual(made, ['oak 2', 'oak -2', 'birch 2'])
  assert.equal(t.get(oak, 'lean -2', 10, 10, paint('again'))?.painted, 'oak -2')
  assert.equal(t.get(birch, 'lean 2', 10, 10, paint('again'))?.painted, 'birch 2')
  assert.equal(t.tally().kept, 3)
})

test('a picture too large to keep is not kept, and nothing is painted', () => {
  const t = table(blank, 10_000, 500)
  let painted = 0
  assert.equal(
    t.get(oak, 'huge', 30, 30, () => painted++),
    undefined,
  )
  assert.equal(
    t.get(oak, 'nothing', 0, 30, () => painted++),
    undefined,
  )
  assert.equal(painted, 0)
  assert.equal(t.tally().kept, 0)
})

test('the table never holds more than its room', () => {
  const t = table(blank, 1000, 400)
  for (let i = 0; i < 200; i++) {
    t.get(oak, 'lean ' + i, 10 + (i % 7), 10 + (i % 11), () => {})
    assert.ok(t.tally().pixels <= 1000, `after ${i + 1} pictures: ${t.tally().pixels}`)
  }
  assert.ok(t.tally().dropped > 0)
  assert.ok(t.tally().kept > 0)
})

test('when full it lets go of what has gone longest unused', () => {
  const t = table(blank, 1000, 400)
  // Ten pictures of a hundred pixels fill the room exactly.
  for (let i = 0; i < 10; i++) t.get(oak, 'lean ' + i, 10, 10, () => {})
  // The first two are used again, so they are the freshest.
  t.get(oak, 'lean 0', 10, 10, () => {})
  t.get(oak, 'lean 1', 10, 10, () => {})
  // One more does not fit: room is made by letting the oldest go.
  t.get(birch, 'lean 0', 10, 10, () => {})
  let repainted: string[] = []
  const was = (how: string) => t.get(oak, how, 10, 10, () => repainted.push(how))
  was('lean 0')
  was('lean 1')
  assert.deepEqual(repainted, [], 'the two just used are still there')
  repainted = []
  was('lean 2')
  assert.deepEqual(repainted, ['lean 2'], 'the one longest unused had gone')
})

test('painting one picture may look up another', () => {
  const t = table(blank, 1000, 400)
  const whole = t.get(oak, 'lean 3', 12, 10, (p) => {
    // The leaning picture is cut from the tree at its drawn size, itself kept.
    const sized = t.get(oak, 'size', 10, 10, (s) => (s.painted = 'sized'))
    p.painted = 'cut from ' + sized?.painted
  })
  assert.equal(whole?.painted, 'cut from sized')
  assert.deepEqual(t.tally(), { kept: 2, pixels: 220, hits: 0, misses: 2, dropped: 0 })
  // And it holds when there is hardly room for both.
  const tight = table(blank, 230, 400)
  for (let i = 0; i < 20; i++) {
    tight.get(oak, 'lean ' + i, 12, 10, () => tight.get(oak, 'size', 10, 10, () => {}))
    assert.ok(tight.tally().pixels <= 230)
  }
})

test('clearing forgets everything', () => {
  const t = table(blank)
  let painted = 0
  t.get(oak, 'lean 1', 10, 10, () => painted++)
  t.clear()
  assert.equal(t.tally().pixels, 0)
  t.get(oak, 'lean 1', 10, 10, () => painted++)
  assert.equal(painted, 2)
})
