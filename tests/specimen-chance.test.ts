import test from 'node:test'
import assert from 'node:assert/strict'
import { specimensOf } from '../src/living/specimens'
import { specimensByChance } from '../tools/specimens-by-chance'

// This one ends with the land it was made for. The change that first moves a thing, a river, a path or a hill takes
// this file and tools/specimens-by-chance.ts away together. What must hold for ever is in specimen-table.test.ts.
test('the table is what chance made: every specimen, every field, the same order and the same numbers', () => {
  const table = specimensOf('valley'),
    chance = specimensByChance()
  assert.equal(table.length, chance.length)
  for (const [i, s] of chance.entries()) {
    // Strict: 0 and -0 differ, and so does a field that is there but undefined.
    assert.deepStrictEqual(table[i], s, `row ${i + 1}, ${s.id}`)
    assert.equal(JSON.stringify(table[i]), JSON.stringify(s), `row ${i + 1}, ${s.id}: order of the fields`)
  }
})
