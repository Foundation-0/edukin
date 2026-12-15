import assert from 'node:assert/strict'
import { register } from 'node:module'
import { test } from 'node:test'
import { newGame, type Game } from '../src/game'
import { freshLiving } from '../src/living/state'
import { DAY, type InvestigationId, type Reading } from '../src/living/types'
import { stageOf, stampReady } from '../src/curiosity/emergence'
import { freshCuriosity, restoreCuriosity } from '../src/curiosity/state'
import { unmetCompanionClues } from '../src/curiosity/companionbook'
import { PLACES, heightAt } from '../src/curiosity/geography'
import { WONDERS, WONDER_ORDER } from '../src/curiosity/wonders'
import { wheelRpm } from '../src/living/investigations'

;(globalThis as { document?: unknown }).document = {
  createElementNS: () => ({ outerHTML: '<svg></svg>', setAttribute() {}, appendChild() {} }),
  createElement: () => ({ outerHTML: '<svg></svg>', setAttribute() {}, appendChild() {} }),
}
register(
  'data:text/javascript,' +
    encodeURIComponent(
      "export async function load(u,c,n){if(u.endsWith('.css'))return{format:'module',source:'',shortCircuit:true};return n(u,c)}",
    ),
)
const { wonderChances, scanStep } = await import('../src/living/skyview')

const game = (seed = 7): Game => {
  const g = newGame()
  g.team = []
  g.living = freshLiving(seed)
  g.curiosity = freshCuriosity()
  return g
}
let n = 1
const reading = (investigation: InvestigationId, t: number): Reading => ({
  n: n++, investigation, specimen: 'valley:tree:1', taxon: 'oak', region: 'valley', t, value: 1, unit: 'x', grade: 'exact',
})

test('stampReady keeps a finished need ready after readings are trimmed away', () => {
  const g = game()
  g.living!.t = 5 * DAY
  g.living!.readings.push(reading('thunder-time', 100), reading('compass-swing', 130))
  assert.deepEqual(g.curiosity!.ready ?? {}, {}, 'nothing stamped yet, as after a lens record')
  stampReady(g)
  assert.ok(g.curiosity!.ready!.volt !== undefined)
  // Trim past the limit: the two readings fall off the log.
  g.living!.readings = Array.from({ length: 240 }, () => reading('air-temp', 200))
  assert.equal(stageOf(g, 'volt'), 'ready')
})

test('without stampReady the same trim loses the finish (the reviewer probe)', () => {
  const g = game()
  g.living!.readings.push(reading('thunder-time', 100), reading('compass-swing', 130))
  g.living!.readings = Array.from({ length: 240 }, () => reading('air-temp', 200))
  assert.notEqual(stageOf(g, 'volt'), 'ready')
})

test('the book names the place the sign was seen, and old saves fall back', () => {
  const g = game()
  const spotName = PLACES['old-wood'].name
  g.curiosity!.signs.pip = 100
  assert.doesNotMatch(unmetCompanionClues(g, 'pip', 200), new RegExp(spotName))
  g.curiosity!.signPlaces = { pip: 'old-wood' }
  assert.match(unmetCompanionClues(g, 'pip', 200), new RegExp(`near ${spotName}`))
})

test('signPlaces restore is strict', () => {
  const c = restoreCuriosity(
    { signs: { pip: 5, ember: 6 }, signPlaces: { pip: 'old-wood', ember: 'mars', luna: 'heath', nope: 'heath' } },
    [],
  )
  assert.deepEqual(c.signPlaces, { pip: 'old-wood' })
  assert.equal(restoreCuriosity({ signs: { pip: 5 } }, []).signPlaces, undefined)
  assert.doesNotThrow(() => restoreCuriosity({ signs: { pip: 5 }, signPlaces: 'x' }, []))
  assert.equal(restoreCuriosity({ signs: { pip: 5 }, signPlaces: [] }, []).signPlaces, undefined)
})

test('the scenery wheel and the wheel-turns reading share one rate', () => {
  assert.equal(wheelRpm(1), 6)
  assert.ok(Math.abs(wheelRpm(0.8) - 2.4) < 1e-9)
  assert.equal(wheelRpm(10), 14)
  for (const f of [0.5, 1, 1.4, 2, 4]) assert.equal(wheelRpm(f), Math.min(14, 6 * (1 + 3 * (f - 1))))
})

test('the wonder scan finds every window a one-minute scan finds, at most 5 minutes late (seed 7)', () => {
  const g = game(7)
  const ids = WONDER_ORDER.filter((id) => WONDERS[id].where === 'reed-pond' || id === 'moon-halo')
  assert.ok(ids.length > 0)
  g.curiosity!.wonders = Object.fromEntries(ids.map((id) => [id, [1]]))
  g.position = { x: PLACES['reed-pond'].x, y: PLACES['reed-pond'].y } as never
  const at = { x: PLACES['reed-pond'].x, y: PLACES['reed-pond'].y, altitude: Math.max(0, heightAt(PLACES['reed-pond'].x, PLACES['reed-pond'].y)) }
  let late = 0, missed = 0, checked = 0
  for (let t0 = 20 * DAY; t0 < 20 * DAY + 60 * DAY; t0 += 997) {
    g.living!.t = t0
    for (const w of wonderChances(g)) {
      const def = WONDERS[w.id]
      if (w.now) continue
      let truth: number | undefined
      for (let t = t0 + 1; t <= t0 + 3 * DAY; t++) if (def.strength(t, 7, at) > 0) { truth = t; break }
      checked++
      if (truth === undefined) assert.equal(w.next, undefined, `${w.id} false positive`)
      else if (w.next === undefined) missed++
      else late = Math.max(late, w.next - truth)
    }
  }
  assert.ok(checked > 50)
  assert.equal(missed, 0)
  assert.ok(late <= 5, `late by ${late}`)
  assert.equal(scanStep(0, 7) === 5 || scanStep(0, 7) === 20, true)
})
