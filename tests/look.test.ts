import assert from 'node:assert/strict'
import { test } from 'node:test'
import { loadGame, newGame, saveGame, type Game } from '../src/game'
import { choicesFor, classicLook, parts, randomLook, restoreLook, sameLook, type Look } from '../src/look'

const store = () => {
  const m = new Map<string, string>()
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), raw: m }
}
const roundTrip = (g: Game, mutate?: (raw: Record<string, unknown>) => void): Game | null => {
  const s = store()
  assert.ok(saveGame(g, s))
  if (mutate) {
    const raw = JSON.parse(s.raw.get('edumon.save.v1')!)
    mutate(raw)
    s.raw.set('edumon.save.v1', JSON.stringify(raw))
  }
  return loadGame(s)
}

test('the requested looks exist: pink hair, ponytails and a purple sun dress', () => {
  const has = (part: (typeof parts)[number], id: string) => choicesFor(part).some((c) => c.id === id)
  assert.ok(has('hairColor', 'pink'))
  assert.ok(has('hair', 'ponytail'))
  assert.ok(has('hair', 'pigtails'))
  assert.ok(has('outfit', 'sundress'))
  assert.ok(has('color', 'purple'))
  assert.ok(has('body', 'girl') && has('body', 'boy'))
})

test('a chosen look survives a save and load', () => {
  const look: Look = {
    body: 'girl',
    skin: 'fair',
    hair: 'ponytail',
    hairColor: 'pink',
    outfit: 'sundress',
    color: 'purple',
    hat: 'bow',
  }
  const back = roundTrip({ ...newGame(), look })!
  assert.ok(back)
  assert.deepEqual(back.look, look)
})

test('a save from before the creator keeps no look, so it draws the classic explorer', () => {
  const back = roundTrip(newGame())!
  assert.ok(back)
  assert.equal(back.look, undefined)
})

test('a damaged look never costs the save: bad parts fall back to the classic explorer', () => {
  const back = roundTrip(newGame(), (raw) => (raw.look = { hair: 'mohawk', hairColor: 'pink', outfit: 7 }))!
  assert.ok(back)
  assert.deepEqual(back.look, { ...classicLook, hairColor: 'pink' })
  const gone = roundTrip(newGame(), (raw) => (raw.look = 'pink'))!
  assert.ok(gone)
  assert.equal(gone.look, undefined)
})

test('Surprise me only picks real options', () => {
  for (let i = 0; i < 50; i++) {
    const look = randomLook()
    assert.ok(sameLook(look, restoreLook(look)!))
  }
})
