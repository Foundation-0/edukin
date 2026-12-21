import assert from 'node:assert/strict'
import { test } from 'node:test'
import { paintPops, type Pop } from '../src/field/paint'

// A canvas that only records where words are drawn. A word is 10 px per letter at size 20.
function recorder() {
  const drawn: { text: string; x: number; y: number; w: number; h: number }[] = []
  let size = 16
  const ctx = {
    save() {},
    restore() {},
    set font(v: string) {
      size = parseInt(v)
    },
    measureText: (t: string) => ({ width: t.length * size * 0.5 }),
    strokeText() {},
    fillText(t: string, x: number, y: number) {
      drawn.push({ text: t, x, y, w: t.length * size * 0.5, h: size })
    },
  }
  return { ctx: ctx as unknown as CanvasRenderingContext2D, drawn }
}
const pop = (text: string, x: number, y: number, extra: Partial<Pop> = {}): Pop => ({ text, x, y, color: '#fff', age: 0.5, life: 1.5, size: 20, ...extra })
const view = { x0: 0, x1: 320, y0: 0, y1: 200 }

test('two big words made at the same place do not overlap', () => {
  const { ctx, drawn } = recorder()
  paintPops(ctx, [pop('Covering!', 100, 100), pop('Freezing gives off heat!', 100, 100)], false, view)
  assert.equal(drawn.length, 4) // fill and tint passes draw each word twice
  const [a, b] = drawn.filter((_, i) => i % 2 === 0)
  assert.ok(Math.abs(a.y - b.y) >= (a.h + b.h) / 2 - 1, 'the words are a line apart: ' + a.y + ' ' + b.y)
})

test('words stay inside the view with a margin, however near the edge they start', () => {
  const { ctx, drawn } = recorder()
  paintPops(ctx, [pop('Fire spreads!', 2, 100), pop('Fire spreads!', 318, 100, { size: 24 }), pop('High', 100, -40)], false, view, 8)
  for (const d of drawn) {
    assert.ok(d.x - d.w / 2 >= 8 - 0.01 && d.x + d.w / 2 <= 312 + 0.01, d.text + ' fits across: ' + d.x)
    assert.ok(d.y - d.h / 2 >= 7 && d.y + d.h / 2 <= 193, d.text + ' fits down: ' + d.y)
  }
})

test('a word waiting its turn (negative age) is not drawn yet, and words keep clear of an avoided box', () => {
  const { ctx, drawn } = recorder()
  paintPops(ctx, [pop('Later', 100, 100, { age: -0.3 }), pop('Now', 100, 100)], false, view, 8, [{ x: 100, y: 100, w: 60, h: 18 }])
  assert.ok(!drawn.some((d) => d.text === 'Later'))
  const now = drawn.find((d) => d.text === 'Now')!
  assert.ok(Math.abs(now.y - 100) >= (18 + now.h) / 2 - 1, 'the word moves off the prompt')
})
