import { readFileSync } from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame, join, maxHp } from '../src/game'
import { freshLiving } from '../src/living/state'
import { freshCuriosity } from '../src/curiosity/state'
import { alphaFrom, earnedPieces, learnedIcons, mood, newPieces, PIECES, type Piece } from '../src/screen'
import { playtestFrom } from '../src/playtest'

const game = () => {
  const g = newGame()
  g.living = freshLiving(7)
  g.curiosity = freshCuriosity()
  return g
}

test('the alpha is on unless #full or &full is in the address', () => {
  assert.equal(alphaFrom(''), true)
  assert.equal(alphaFrom('#t=540&seed=7'), true)
  assert.equal(alphaFrom('#playtest=river'), true)
  assert.equal(alphaFrom('#full'), false)
  assert.equal(alphaFrom('#skills&full'), false)
  assert.equal(alphaFrom('#t=540&seed=7&full'), false)
  assert.equal(alphaFrom('#full&playtest=river'), false)
  assert.equal(alphaFrom('#fullscreen'), true)
  assert.equal(alphaFrom('#notfull'), true)
})
test('playtest presets still parse with &full or after it', () => {
  assert.equal(playtestFrom('#playtest=river')?.id, 'river')
  assert.equal(playtestFrom('#playtest=river&full')?.id, 'river')
  assert.equal(playtestFrom('#full&playtest=river')?.id, 'river')
  assert.equal(playtestFrom('#full'), null)
})
test('a new game has earned no piece', () => {
  const e = earnedPieces(game(), 'Sunleaf Meadow')
  for (const p of PIECES) assert.equal(e[p], false, p)
})
test('the kin plate comes with the first kin, the Kin page with a second one', () => {
  const g = game()
  join(g, 'pip', 0)
  assert.equal(earnedPieces(g, 'Sunleaf Meadow').kin, true)
  assert.equal(earnedPieces(g, 'Sunleaf Meadow').team, false)
  join(g, 'dew', 0)
  assert.equal(earnedPieces(g, 'Sunleaf Meadow').team, true)
})
test('the bag is earned by picking fruit or finding a tool, not by the starting kit', () => {
  const g = game()
  join(g, 'pip', 0)
  assert.equal(earnedPieces(g, 'Sunleaf Meadow').bag, false)
  g.living!.picked['tree-1'] = 3
  assert.equal(earnedPieces(g, 'Sunleaf Meadow').bag, true)
  const h = game()
  h.living!.kit.push('thermometer' as never)
  assert.equal(earnedPieces(h, 'Sunleaf Meadow').bag, true)
})
test('the map is earned by leaving the meadow', () => {
  const g = game()
  join(g, 'pip', 0)
  assert.equal(earnedPieces(g, 'Sunleaf Meadow').map, false)
  assert.equal(earnedPieces(g, 'Willow Banks').map, true)
  g.curiosity!.places.push('crystal-grove')
  assert.equal(earnedPieces(g, 'Sunleaf Meadow').map, true)
})
// The old Journal had a button of its own, earned by a first note. The alpha now has one page about friends (Kin), so
// that button is gone, and what the child explained to a kin is what opens the page early: it is written there.
test('the Kin page also comes with the first thing explained, and nothing else opens it for one kin', () => {
  const g = game()
  join(g, 'pip', 0)
  g.play = { blown: {}, sown: [], firsts: { 'first-friend': 5, 'first-puff': 9 }, tally: {} }
  g.living!.seen.push('tree-1')
  assert.equal(earnedPieces(g, 'Sunleaf Meadow').team, false, 'a sketch or a look goes in the field book, not here')
  g.explained = [{ kin: 'pip', id: 'fire:douse', line: 'Water soaked up the heat.', t: 9 }]
  assert.equal(earnedPieces(g, 'Sunleaf Meadow').team, true)
  g.team = []
  assert.equal(earnedPieces(g, 'Sunleaf Meadow').team, false, 'with no kin there is nobody on the page')
})
test('there is no Journal piece in the alpha', () => assert.deepEqual(PIECES, ['kin', 'team', 'bag', 'map']))
test('only a piece not shown yet is new, and the order is kept', () => {
  const e = { kin: true, team: true, bag: false, map: true }
  assert.deepEqual(newPieces(e, new Set<Piece>()), ['kin', 'team', 'map'])
  assert.deepEqual(newPieces(e, new Set<Piece>(['kin'])), ['team', 'map'])
  assert.deepEqual(newPieces(e, new Set<Piece>(['kin', 'team', 'map'])), [])
})
test('the mood heart follows health, with no numbers', () => {
  const g = game()
  const m = join(g, 'pip', 0)
  m.hp = maxHp(m)
  assert.deepEqual([mood(m).mood, mood(m).hearts], ['happy', 3])
  m.hp = Math.round(maxHp(m) * 0.5)
  assert.deepEqual([mood(m).mood, mood(m).hearts], ['calm', 2])
  m.hp = 1
  assert.deepEqual([mood(m).mood, mood(m).hearts], ['tired', 1])
  assert.doesNotMatch(mood(m).label, /\d/)
})
test('learned icons are this kin only, one per idea, at most four', () => {
  const list = [
    { kin: 'pip', id: 'a', line: '' },
    { kin: 'dew', id: 'b', line: '' },
    { kin: 'pip', id: 'a', line: '' },
    ...['c', 'd', 'e', 'f'].map((id) => ({ kin: 'pip', id, line: '' })),
  ]
  assert.deepEqual(learnedIcons(list, 'pip'), ['a', 'c', 'd', 'e'])
  assert.deepEqual(learnedIcons(list, 'dew'), ['b'])
  assert.deepEqual(learnedIcons(undefined, 'pip'), [])
})

test('the arrow at the edge of the screen has one plain point: it is clearly longer than wide', () => {
  const css = readFileSync(new URL('../src/field/beacon.css', import.meta.url), 'utf8'),
    [, i] = css.match(/\.valley-arrow i \{([^}]*)\}/)!,
    side = (name: string) => Number(i.match(new RegExp(`border-${name}: (\\d+)px`))![1])
  assert.ok(side('left') >= 1.3 * (side('top') + side('bottom')), `${side('left')} long, ${side('top') + side('bottom')} wide`)
})
