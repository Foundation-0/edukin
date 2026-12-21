import test from 'node:test'
import assert from 'node:assert/strict'
import { freshCuriosity, restoreCuriosity, EXPLORED_LENGTH } from '../src/curiosity/state'
import { specimensOf } from '../src/living/specimens'

test('a fresh curiosity is empty with a full-length explored string', () => {
  const c = freshCuriosity()
  assert.deepEqual(c.emerged, {})
  assert.equal(c.explored.length, 512)
  assert.equal(EXPLORED_LENGTH, 512)
  assert.deepEqual(c.places, [])
})

test('old saves: every species in the team is emerged at minute 0', () => {
  const c = restoreCuriosity(undefined, ['pip', 'luna'])
  assert.deepEqual(c.emerged, { pip: 0, luna: 0 })
  assert.equal(restoreCuriosity({ emerged: { pip: 55 } }, ['pip']).emerged.pip, 55)
})

test('junk never throws and yields a clean state', () => {
  for (const raw of [null, 1, 'x', [], { emerged: 5, signs: 'x', wonders: [], explored: 7, places: 'x', wonderings: {} }])
    assert.doesNotThrow(() => restoreCuriosity(raw, []))
  const c = restoreCuriosity(
    {
      emerged: { pip: -3, ember: NaN, dew: 'x', volt: 12, ghost: 4, stone: Infinity },
      signs: { luna: 9, nope: 1 },
      wonders: { rainbow: [1, 2, 'x', NaN, -1, 3, 4, 5, 6, 7, 8, 9, 10], nothing: [1] },
      explored: 'tooshort',
      places: ['heath', 'heath', 'mars', 3],
      wonderings: ['thunder-time', 'noon-shadow', 'bogus', 'thunder-time'],
    },
    ['pip', 'bogus' as never],
  )
  assert.deepEqual(c.emerged, { volt: 12, pip: 0 })
  assert.deepEqual(c.signs, { luna: 9 })
  // The first sighting is kept for good, then the newest seven.
  assert.deepEqual(c.wonders.rainbow, [1, 4, 5, 6, 7, 8, 9, 10])
  assert.equal((c.wonders as Record<string, unknown>).nothing, undefined)
  assert.equal(c.explored.length, 512)
  assert.equal(c.explored, 'A'.repeat(512))
  assert.deepEqual(c.places, ['heath'])
  assert.deepEqual(c.wonderings, ['thunder-time', 'noon-shadow'])
})

test('a good explored string is kept, a bad character resets it, at most 8 minutes per wonder', () => {
  const good = 'B'.repeat(512)
  assert.equal(restoreCuriosity({ explored: good }, []).explored, good)
  assert.equal(restoreCuriosity({ explored: '!' + good.slice(1) }, []).explored, 'A'.repeat(512))
  const many = Array.from({ length: 20 }, (_, i) => i)
  assert.deepEqual(restoreCuriosity({ wonders: { rainbow: many } }, []).wonders.rainbow, [0, ...many.slice(-7)])
})

test('restore is idempotent', () => {
  const c = restoreCuriosity({ emerged: { dew: 4 }, places: ['old-mill'] }, ['pip'])
  assert.deepEqual(restoreCuriosity(JSON.parse(JSON.stringify(c)), ['pip']), c)
})

test('who asked a question, and about what, is kept; damaged or made-up entries are dropped; older saves have none', () => {
  const oak = specimensOf('valley').find((s) => s.taxon === 'oak')!.id
  const c = restoreCuriosity(
    {
      wonderings: ['tree-height', 'noon-shadow', 'water-temp'],
      asked: {
        'tree-height': { who: 'pip', at: oak, t: 500 },
        'noon-shadow': { who: 'ghost', at: oak, t: 500 },
        'water-temp': { who: 'pip', at: '<b>x</b>', t: 500 },
        'tree-rings': { who: 'pip', at: oak, t: 500 },
        constructor: { who: 'pip', at: oak, t: 500 },
      },
    },
    ['pip'],
  )
  assert.deepEqual(c.asked, { 'tree-height': { who: 'pip', at: oak, t: 500 } })
  assert.deepEqual(restoreCuriosity(JSON.parse(JSON.stringify(c)), ['pip']), c)
  for (const asked of [undefined, 5, [], 'x', null])
    assert.equal(restoreCuriosity({ wonderings: ['tree-height'], asked }, ['pip']).asked, undefined)
})
