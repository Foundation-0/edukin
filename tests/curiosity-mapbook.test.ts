import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame } from '../src/game'
import { freshLiving } from '../src/living/state'
import { specimensOf } from '../src/living/specimens'
import { PLACES } from '../src/curiosity/geography'
import { markExplored } from '../src/curiosity/explore'
import type { WonderText } from '../src/curiosity/mapbook'
import { renderMapPage, renderWonderingsPage, renderWondersPage } from '../src/curiosity/mapbook'
import type { Curiosity, WonderId } from '../src/curiosity/types'

const curiosity = (): Curiosity => ({ emerged: {}, signs: {}, wonders: {}, explored: '', places: [], wonderings: [] })
const WONDER_STUBS: Partial<Record<WonderId, WonderText>> = {
  rainbow: { name: 'Rainbow', where: 'sky', explain: 'Light splits in raindrops.', look: ['Rain clearing', 'Sun behind you'] },
  'fairy-ring': { name: 'Fairy ring', where: 'sunleaf-meadow', explain: 'Fungi grow outward.', look: ['Autumn after rain'] },
  frogspawn: { name: 'Frogspawn', where: 'reed-pond', explain: 'Frogs lay eggs in spring.', look: ['March pond'] },
}

test('the map renders for a fresh game with no curiosity state', () => {
  const g = newGame()
  const html = renderMapPage(g)
  assert.match(html, /<svg class="mb-map"/)
  assert.match(html, /0 percent of the map explored/)
  assert.match(html, /100 m/)
  assert.match(html, /How long would it take you to walk to the summit\?/)
  assert.doesNotMatch(html, /—/)
})

test('the map shows only visited place names and keeps nodes few', () => {
  const g = newGame({ x: -50, y: 20 })
  g.living = freshLiving(3)
  const c = (g.curiosity = curiosity())
  c.places = ['sunleaf-meadow', 'reed-pond']
  markExplored(c, -50, 20, 2)
  const shown = renderMapPage(g, WONDER_STUBS)
  assert.match(shown, />Sunleaf Meadow</)
  assert.match(shown, />Reed Pond</)
  for (const id of ['echo-cave', 'ridge-summit', 'old-mill', 'waterfall'] as const)
    assert.ok(!shown.includes(`>${PLACES[id].name}<`), `${id} not named before a visit`)
  assert.doesNotMatch(shown, /Echo Cave/)
  assert.match(shown, /Places you have been: Sunleaf Meadow, Reed Pond/)
})

test('pins for examined specimens and seen wonders are merged and titled', () => {
  const g = newGame()
  g.living = freshLiving(3)
  const trees = specimensOf('valley').slice(0, 40)
  g.living.seen = trees.map((s) => s.id)
  const c = (g.curiosity = curiosity())
  c.wonders = { 'fairy-ring': [500], rainbow: [100, 900], frogspawn: [] }
  const html = renderMapPage(g, WONDER_STUBS)
  assert.equal((html.match(/class="mb-pin"/g) ?? []).length, 1, 'all dots live in one path')
  assert.equal((html.match(/h0/g) ?? []).length >= 30, true)
  assert.match(html, /<title>Fairy ring<\/title>/)
  assert.doesNotMatch(html, /<title>Frogspawn<\/title>/, 'unseen wonder has no pin')
  assert.doesNotMatch(html, /<title>Rainbow<\/title>/, 'sky wonders have no place pin')
  assert.ok(html.length < 40000, `map stays light (${html.length} chars)`)
})

test('a fully fogged map is one cheap path, a revealed one has none left', () => {
  const g = newGame()
  const fog = renderMapPage(g).match(/class="mb-fog" d="([^"]*)"/)![1]
  assert.ok(fog.length > 0)
  const c = (g.curiosity = curiosity())
  for (let x = -1200; x < 1200; x += 30) for (let y = -900; y < 900; y += 30) markExplored(c, x, y)
  assert.match(renderMapPage(g), /class="mb-fog" d=""/)
})

test('wonderings page ticks answered questions and links the rest', () => {
  const g = newGame()
  g.living = freshLiving(3)
  g.curiosity = curiosity()
  const q = {
    'tree-girth': { ask: 'How old is the old oak?', near: [] },
    'thunder-distance': { ask: 'How far away is the storm?', near: [] },
  } as never
  assert.match(renderWonderingsPage(g, q), /No wonderings yet/)
  g.curiosity.wonderings = ['tree-girth', 'thunder-distance']
  g.living.patterns = ['thunder-distance']
  const html = renderWonderingsPage(g, q)
  assert.match(html, /1 of 2 wonderings answered/)
  assert.match(html, /data-tab="readings"/)
  assert.doesNotMatch(html, /data-id="thunder-distance"/, 'answered ones have no link')
})

test('wonders page lists seen wonders with their conditions and only counts the rest', () => {
  const g = newGame()
  g.curiosity = curiosity()
  const none = renderWondersPage(g, WONDER_STUBS)
  assert.match(none, /There are more out there/)
  assert.doesNotMatch(none, /Rainbow|Fairy ring|Frogspawn/)
  g.curiosity.wonders = { rainbow: [200 * 60] } as Partial<Record<WonderId, number[]>>
  const html = renderWondersPage(g, WONDER_STUBS)
  assert.match(html, /Rainbow/)
  assert.match(html, /Sun behind you/)
  assert.match(html, /2 more to find/)
  assert.doesNotMatch(html, /Fairy ring|Frogspawn/)
})
