import test from 'node:test'
import assert from 'node:assert/strict'
import { badgeFor, bare, choiceKey } from '../src/living/lenshelp'

test('bare drops closing full stops so a sentence adds one', () => {
  assert.equal(bare('Each seed hangs under a parachute.'), 'Each seed hangs under a parachute')
  assert.equal(bare('Done..'), 'Done')
  assert.equal(bare('12 rings'), '12 rings')
})

test('letter and number keys pick the choice the badge shows', () => {
  assert.equal(choiceKey('a', 4), 0)
  assert.equal(choiceKey('D', 4), 3)
  assert.equal(choiceKey('e', 4), null)
  assert.equal(choiceKey('2', 4), 1)
  assert.equal(choiceKey('5', 4), null)
  assert.equal(choiceKey('Enter', 4), null)
})

test('only measured runs wear an exact or close badge', () => {
  assert.equal(badgeFor([{ type: 'gauge' }, { type: 'calc' }], 'exact', false), 'Exact reading')
  assert.equal(badgeFor([{ type: 'count' }], 'close', false), 'Close reading')
  assert.equal(badgeFor([{ type: 'choice' }, { type: 'apply' }], 'exact', false), null)
  // It used to say "Done with a hint", which reads like a mark taken off. Looking again is what the child did.
  assert.equal(badgeFor([{ type: 'choice' }], 'exact', true), 'Looked twice')
})
