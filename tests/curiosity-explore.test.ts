import test from 'node:test'
import assert from 'node:assert/strict'
import {
  EXPLORE_COLS,
  EXPLORE_ROWS,
  cellCentre,
  exploredFraction,
  isExplored,
  markExplored,
  revealAll,
} from '../src/curiosity/explore'
import { BOUNDS } from '../src/curiosity/geography'
import type { Curiosity } from '../src/curiosity/types'

const fresh = (): Curiosity => ({ emerged: {}, signs: {}, wonders: {}, explored: '', places: [], wonderings: [] })

test('the grid is 64 by 48 and starts empty', () => {
  assert.equal(EXPLORE_COLS, 64)
  assert.equal(EXPLORE_ROWS, 48)
  const c = fresh()
  assert.equal(exploredFraction(c), 0)
  assert.equal(isExplored(c, 0, 0), false)
})

test('markExplored reports new cells once and the bitset round-trips through base64', () => {
  const c = fresh()
  assert.equal(markExplored(c, 0, 0), true)
  assert.equal(markExplored(c, 0, 0), false, 'same spot is not new')
  assert.match(c.explored, /^[A-Za-z0-9+/]+=*$/)
  assert.equal(atob(c.explored).length, (EXPLORE_COLS * EXPLORE_ROWS) / 8)
  const col = Math.floor(BOUNDS.halfW / ((BOUNDS.halfW * 2) / EXPLORE_COLS))
  const row = Math.floor(BOUNDS.halfH / ((BOUNDS.halfH * 2) / EXPLORE_ROWS))
  assert.equal(isExplored(c, col, row), true)
  assert.equal(isExplored(c, col + 1, row + 1), true, 'radius of one cell covers the 3 by 3 block')
  assert.equal(isExplored(c, col + 2, row), false)
  // A copy of the saved string reads back the same, even after other state was touched.
  const other = fresh()
  markExplored(other, 1000, 800)
  const copy = fresh()
  copy.explored = c.explored
  assert.equal(isExplored(copy, col, row), true)
  assert.equal(isExplored(copy, EXPLORE_COLS - 1, EXPLORE_ROWS - 1), false)
  assert.equal(exploredFraction(copy), exploredFraction(c))
})

test('radius widens the reveal and the map edges are safe', () => {
  const small = fresh(),
    big = fresh()
  markExplored(small, 100, 100, 1)
  markExplored(big, 100, 100, 3)
  assert.ok(exploredFraction(big) > exploredFraction(small))
  const c = fresh()
  assert.equal(markExplored(c, BOUNDS.halfW + 5, 0), false, 'outside the map')
  assert.equal(markExplored(c, NaN, 0), false)
  assert.equal(markExplored(c, -BOUNDS.halfW + 1, -BOUNDS.halfH + 1), true)
  assert.equal(isExplored(c, 0, 0), true)
  assert.equal(isExplored(c, -1, 0), false)
  assert.equal(isExplored(c, EXPLORE_COLS, 0), false)
  assert.equal(markExplored(c, BOUNDS.halfW - 1, BOUNDS.halfH - 1), true)
  assert.equal(isExplored(c, EXPLORE_COLS - 1, EXPLORE_ROWS - 1), true)
})

test('cell centres land back in their own cell', () => {
  const c = fresh()
  const { x, y } = cellCentre(10, 20)
  markExplored(c, x, y, 0)
  assert.equal(isExplored(c, 10, 20), true)
  assert.equal(isExplored(c, 11, 20), false)
})

test('revealAll fills every cell and damaged saves read as empty', () => {
  const c = fresh()
  revealAll(c)
  assert.equal(exploredFraction(c), 1)
  assert.equal(markExplored(c, 0, 0), false)
  const bad = fresh()
  bad.explored = '!!!not base64'
  assert.equal(exploredFraction(bad), 0)
  assert.equal(markExplored(bad, 0, 0), true)
  const short = fresh()
  short.explored = btoa('ÿ')
  assert.equal(exploredFraction(short), 8 / (EXPLORE_COLS * EXPLORE_ROWS))
})
