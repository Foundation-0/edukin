import assert from 'node:assert/strict'
import { register } from 'node:module'
import { test } from 'node:test'
import { newGame } from '../src/game'
import { freshLiving } from '../src/living/state'
import { WONDERS, WONDER_ORDER } from '../src/curiosity/wonders'
import { heightAt, PLACES } from '../src/curiosity/geography'

// skyview.ts builds icons at load time, which needs a document. A tiny stand-in is enough.
const fakeNode = (): Record<string, unknown> => ({
  outerHTML: '<svg></svg>',
  setAttribute() {},
  appendChild() {},
})
;(globalThis as { document?: unknown }).document = { createElementNS: fakeNode, createElement: fakeNode }
// skyview.ts imports a stylesheet; under node, load .css files as empty modules.
register(
  'data:text/javascript,' +
    encodeURIComponent(
      "export async function load(u,c,n){if(u.endsWith('.css'))return{format:'module',source:'',shortCircuit:true};return n(u,c)}",
    ),
)
const { wonderChances } = await import('../src/living/skyview')

function game(seed = 7) {
  const g = newGame()
  g.living = freshLiving(seed)
  return g
}

test('no wonder seen means no chances', () => {
  const g = game()
  assert.deepEqual(wonderChances(g), [])
})

test('only seen wonders are listed, with plain lines', () => {
  const g = game()
  g.curiosity!.wonders = { rainbow: [10], 'mayfly-swarm': [20] }
  const list = wonderChances(g)
  assert.deepEqual(list.map((w) => w.id).sort(), ['mayfly-swarm', 'rainbow'])
  for (const w of list) assert.doesNotMatch(w.line, /—|–/)
})

test('a seen wonder that is happening now says so', () => {
  const g = game()
  const living = g.living!
  // Find a minute and wonder that is on, at the place the scan will check.
  let found = false
  for (const id of WONDER_ORDER) {
    const def = WONDERS[id]
    const spot = def.where in PLACES ? PLACES[def.where as keyof typeof PLACES] : g.position
    const at = { x: spot.x, y: spot.y, altitude: Math.max(0, heightAt(spot.x, spot.y)) }
    for (let t = 0; t < 400 * 1440 && !found; t += 20)
      if (def.strength(t, living.seed, at) > 0) {
        living.t = t
        g.curiosity!.wonders = { [id]: [5] }
        const [w] = wonderChances(g)
        assert.equal(w.now, true)
        assert.match(w.line, /happening now/)
        found = true
      }
    if (found) break
  }
  assert.ok(found)
})

test('the scan is cheap', () => {
  const g = game()
  g.curiosity!.wonders = Object.fromEntries(WONDER_ORDER.map((id) => [id, [1]]))
  const t0 = performance.now()
  const list = wonderChances(g)
  const ms = performance.now() - t0
  console.log(`scan of ${list.length} wonders: ${ms.toFixed(1)} ms`)
  assert.equal(list.length, WONDER_ORDER.length)
  assert.ok(ms < 500)
})
