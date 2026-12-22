import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame, join, type Game } from '../src/game'
import { markExplored } from '../src/curiosity/explore'
import { BOUNDS, LANDMARKS, heightAt } from '../src/curiosity/geography'
import { mapSigns, mapView, nearestWalked, onMap, walked, WHOLE } from '../src/curiosity/mapsigns'
import { hidingSpot } from '../src/curiosity/kinpage'
import { freshCuriosity } from '../src/curiosity/state'
import { freshLiving } from '../src/living/state'
import { river, riverWidth } from '../src/land'

const game = (): Game => {
  const g = newGame()
  g.living = freshLiving(7)
  g.curiosity = freshCuriosity()
  g.position = { x: 0, y: 0 }
  join(g, 'pip', 0)
  g.curiosity.emerged.pip = 1
  return g
}
const walk = (g: Game, x0: number, x1: number, y0: number, y1: number) => {
  for (let x = x0; x <= x1; x += 25) for (let y = y0; y <= y1; y += 25) markExplored(g.curiosity!, x, y)
}

test('an empty map has no marks, and nothing is near', () => {
  const g = game()
  assert.deepEqual(mapSigns(g, mapView(g)), [])
  assert.equal(nearestWalked(g.curiosity!, { x: 0, y: 0 }), null)
})
test('a mark stands only past walked ground, on the map, on a real thing, and leads to walked ground', () => {
  const g = game()
  for (const [x0, x1, y0, y1] of [
    [-150, 60, -60, 120],
    [-500, 300, -60, 60],
    [-500, 600, -500, 500],
  ]) {
    walk(g, x0, x1, y0, y1)
    const view = mapView(g),
      signs = mapSigns(g, view)
    assert.ok(signs.length >= 1 && signs.length <= 3, `${signs.length} marks`)
    for (const s of signs) {
      assert.equal(walked(g.curiosity!, s), false, s.line)
      assert.equal(walked(g.curiosity!, s.edge), true, s.line)
      assert.ok(onMap(view, s), s.line)
      if (s.kind === 'high') assert.ok(heightAt(s.x, s.y) >= 25)
      if (s.kind === 'water')
        assert.ok(Math.abs(s.x - river(s.y)) <= riverWidth(s.y) || (s.x === LANDMARKS.pond.x && s.y === LANDMARKS.pond.y))
      if (s.kind === 'kin') assert.ok((['dew', 'stone', 'ember', 'volt', 'luna'] as const).some((id) => hidingSpot(g, id).x === s.x))
      assert.doesNotMatch(s.line, /[—–]|Cindrift|Rillip|Zipfinch|Shardle|Horolune/)
    }
    for (const a of signs) for (const b of signs) if (a !== b) assert.ok(Math.hypot(a.x - b.x, a.y - b.y) >= 0.14 * view.w)
  }
})
test('a mark makes room for a button that is already there', () => {
  const g = game()
  walk(g, -150, 60, -60, 120)
  const view = mapView(g),
    [one] = mapSigns(g, view)
  for (const s of mapSigns(g, view, [one])) assert.ok(Math.hypot(s.x - one.x, s.y - one.y) >= 0.14 * view.w)
})
test('the map starts close in, grows with the walk, and never shows past the valley', () => {
  const g = game()
  const inside = (v = mapView(g)) => {
    assert.ok(Math.abs(v.x) + v.w / 2 <= BOUNDS.halfW + 0.01 && Math.abs(v.y) + v.h / 2 <= BOUNDS.halfH + 0.01)
    assert.ok(Math.abs(v.w / v.h - WHOLE.w / WHOLE.h) < 1e-6)
    return v.w
  }
  const small = inside()
  walk(g, -900, 900, 0, 25)
  const wide = inside()
  assert.ok(small < wide && wide <= WHOLE.w)
  walk(g, -BOUNDS.halfW, BOUNDS.halfW, -BOUNDS.halfH, BOUNDS.halfH)
  assert.equal(inside(), WHOLE.w)
  assert.deepEqual(mapSigns(g, mapView(g)), [], 'a valley walked to its edges has nothing left to pencil in')
  g.position = { x: BOUNDS.halfW, y: BOUNDS.halfH }
  g.curiosity = freshCuriosity()
  inside()
})
