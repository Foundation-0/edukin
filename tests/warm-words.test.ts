import assert from 'node:assert/strict'
import { test } from 'node:test'
import { WARM_FIRSTS } from '../src/play/calm'
import { FIRSTS, type FirstId } from '../src/play/firsts'
import { BANNED } from '../src/physics/say'

/**
 * Every string a child can read or hear in the warm layer of the game (what the kin do by themselves, and what follows
 * from it). A later part of the game adds its words to `WORDS` by where they come from, and every rule below holds for
 * them at once. The first times come in by themselves, through `WARM_FIRSTS`.
 */
const sketch = (id: FirstId): string[] => [FIRSTS[id].title, FIRSTS[id].saw, FIRSTS[id].wonder]
const WORDS: Record<string, readonly string[]> = {
  ...Object.fromEntries(WARM_FIRSTS.map((id) => [id, sketch(id)])),
}
const all = Object.entries(WORDS).flatMap(([from, said]) => said.map((text) => [from, text] as const))

/** What the kin know, what is still to come and how long a child was away are never said to the child. */
const NEVER = [
  'learned', 'habit', 'trust', 'level', 'yet', 'not ready', 'missing', 'away for', 'come back', 'while you were',
  'streak', 'score', 'points', 'collect', 'unlock', 'of 7', 'of 24',
]
const has = (text: string, words: string) => new RegExp(`\\b${words}\\b`, 'i').test(text)

test('there are words to look at, and each says something', () => {
  assert.ok(all.length >= 3)
  for (const [from, text] of all) assert.ok(text.trim() === text && text.length > 1, from)
})

test('no dashes, and no word of the laboratory', () => {
  for (const [from, text] of all) {
    assert.doesNotMatch(text, /[\u2012-\u2015]| - /, `${from}: ${text}`)
    for (const stem of BANNED) assert.ok(!text.toLowerCase().includes(stem), `${from} says ${stem}: ${text}`)
  }
})

test('nothing is counted, nothing is held over the child, and nobody was waiting for them', () => {
  for (const [from, text] of all) for (const w of NEVER) assert.ok(!has(text, w), `${from} says "${w}": ${text}`)
  // The rule bites where it should, and only there.
  assert.ok(has('You learned it!', 'learned') && !has('A pretty yeti', 'yet') && has('3 of 24', 'of 24'))
})

test('short sentences, for a reader of nine', () => {
  for (const [from, text] of all)
    for (const s of text.split(/(?<=[.!?])\s+/)) {
      const n = s.split(/\s+/).filter(Boolean).length
      assert.ok(n <= 14, `${from}: ${n} words in "${s}"`)
    }
})
