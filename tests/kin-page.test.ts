import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame, join, species, type Game, type Id } from '../src/game'
import { calledKin, canEvolve, growthOf, TOLD_TO_GROW } from '../src/curiosity/emergence'
import { grewBy } from '../src/curiosity/grew'
import { growLine, HIDING, hidingKin, hidingSpot, kinAbout, kinPage, metOn } from '../src/curiosity/kinpage'
import { LORE } from '../src/curiosity/lore'
import { freshCuriosity } from '../src/curiosity/state'
import { freshLiving } from '../src/living/state'
import { DAY, START } from '../src/living/types'

const IDS = Object.keys(species) as Id[]
const look = { picture: () => '<i></i>', forward: '' }
const game = (): Game => {
  const g = newGame()
  g.living = freshLiving(7)
  g.curiosity = freshCuriosity()
  return g
}
const tell = (g: Game, kin: Id, id: string, line: string) => (g.explained = [...(g.explained ?? []), { kin, id, line, t: START }])
/** The words a child can read on a page. */
const words = (html: string) => html.replace(/<[^>]+>/g, ' ').replace(/&#(\d+);/g, (_, c) => String.fromCharCode(+c))

test('the Kin page never names a kin in hiding, and counts nothing', () => {
  const g = game()
  join(g, 'pip', START)
  g.curiosity!.emerged.pip = START
  for (const id of IDS) if (id !== 'pip') g.curiosity!.signs[id] = START + 5
  const page = words(kinPage(g, START, look))
  assert.match(page, /Spriglet/)
  for (const id of IDS) if (id !== 'pip') assert.ok(!page.includes(species[id].name), `${species[id].name} is still a secret`)
  assert.doesNotMatch(page, /\d|Lv|HP|lesson|mastered|locked/i)
})
test('what a sign looked like reads as one plain thing the child saw', () => {
  const g = game()
  join(g, 'pip', START)
  g.curiosity!.emerged.pip = START
  for (const id of IDS) if (id !== 'pip') g.curiosity!.signs[id] = START + 5
  const page = words(kinPage(g, START, look))
  assert.match(page, /You saw air that wobbles above a rock\./)
  assert.match(page, /You saw a star that is not on the star chart and will not stay still\./)
  assert.doesNotMatch(page, /embers/)
  for (const id of IDS) assert.doesNotMatch(LORE[id].sign, /, or |, and then/, id)
})
test('with no kin at all the page still leads somewhere', () => {
  const g = game()
  const html = kinPage(g, START, look)
  assert.match(html, /Nobody walks with you yet/)
  assert.match(html, /data-do="seek:pip"/)
})
test('one kin is called at a time: the river first, then the next in hiding, then none', () => {
  const g = game()
  assert.equal(calledKin(g), 'pip')
  join(g, 'pip', START)
  g.curiosity!.emerged.pip = START
  assert.equal(calledKin(g), 'dew')
  assert.deepEqual(hidingKin(g), ['dew'], 'the others wait until their sign has been seen')
  g.curiosity!.signs.volt = START
  assert.deepEqual(hidingKin(g), ['dew', 'volt'])
  for (const id of IDS) {
    if (id !== 'pip') join(g, id, START)
    g.curiosity!.emerged[id] = START
  }
  assert.equal(calledKin(g), undefined)
  assert.deepEqual(hidingKin(g), [])
})
test('every kin has a place to look and a question to look with', () => {
  for (const id of IDS) {
    assert.ok(HIDING[id].ask.includes('?'), id)
    const at = hidingSpot(game(), id)
    assert.ok(Number.isFinite(at.x + at.y), id)
    for (const line of [HIDING[id].where, HIDING[id].ask, LORE[id].loves, LORE[id].grows]) assert.doesNotMatch(line, /[—–]/)
  }
})
test('a row quotes the newest thing the child said, and it is safe to show', () => {
  const g = game()
  join(g, 'pip', START)
  tell(g, 'pip', 'a', 'The first thing.')
  tell(g, 'pip', 'b', 'Hot <b>air</b> rises.')
  const html = kinPage(g, START, look)
  assert.ok(!html.includes('<b>air'))
  assert.match(words(html), /Hot <b>air<\/b> rises\./)
  assert.ok(!html.includes('The first thing.'))
})
test('the line about growing follows the growing rule itself', () => {
  const g = game()
  const pip = join(g, 'pip', START)
  assert.match(growLine(g, pip), /Help with something/)
  tell(g, 'pip', 'fire:douse', 'Water soaked up the heat.')
  tell(g, 'pip', 'fire:douse', 'Water soaked up the heat.')
  assert.equal(growthOf(g, 'pip').told, 1, 'the same idea twice is one idea')
  assert.match(growLine(g, pip), /one more thing/)
  tell(g, 'pip', 'hot:cool', 'The warmth moved.')
  assert.equal(growthOf(g, 'pip').told, TOLD_TO_GROW)
  assert.match(growLine(g, pip), /same idea in two different places/)
  assert.equal(canEvolve(g, 'pip').ok, false)
  assert.doesNotMatch(words(kinAbout(g, pip)), /\b\d+ (of|\/) \d+\b/)
})
test('the day you met is only told when the save knows it', () => {
  const g = game()
  join(g, 'pip', START)
  delete g.curiosity!.emerged.pip // as in a save from before the day was kept
  assert.equal(metOn(g, 'pip'), '')
  assert.doesNotMatch(kinAbout(g, g.team[0]), /You met on/)
  g.curiosity!.emerged.pip = START
  assert.match(metOn(g, 'pip'), /^\d+ [A-Z][a-z]+$/)
  g.curiosity!.emerged.pip = START + DAY
  assert.notEqual(metOn(g, 'pip'), '')
})
test('the grown card says what this child told this kin, and claims no pattern that was not found', () => {
  const g = game()
  join(g, 'pip', START)
  tell(g, 'dew', 'x', 'This was for someone else.')
  tell(g, 'pip', 'fire:douse', 'Water soaked up the heat.')
  tell(g, 'pip', 'fire:douse', 'Water soaked up the heat again.')
  tell(g, 'pip', 'hot:cool', 'The warmth moved.')
  tell(g, 'pip', 'late', 'This came after it grew.')
  assert.deepEqual(grewBy(g, 'pip').told, ['Water soaked up the heat.', 'The warmth moved.'])
  assert.equal(grewBy(g, 'pip').story, undefined)
  assert.equal(grewBy(g, 'pip').close, LORE.pip.grows)
  g.living!.patterns = [...LORE.pip.evolvePatterns]
  assert.equal(grewBy(g, 'pip').story, LORE.pip.evolveLine)
  const old = newGame()
  assert.deepEqual(grewBy(old, 'pip').told, [], 'an old save with nothing told still has a card')
})
