import test from 'node:test'
import assert from 'node:assert/strict'
import { register } from 'node:module'
import { shadowOf, skyAt } from '../src/living/almanac'
import { DAY, START } from '../src/living/types'

// skyview.ts draws icons and imports a stylesheet; under node give it a small document and an empty stylesheet.
const fakeNode = () => ({ outerHTML: '', setAttribute() {}, appendChild() {} })
;(globalThis as { document?: unknown }).document = { createElementNS: fakeNode, createElement: fakeNode }
register(
  'data:text/javascript,' +
    encodeURIComponent(
      "export async function load(u,c,n){if(u.endsWith('.css'))return{format:'module',source:'',shortCircuit:true};return n(u,c)}",
    ),
)
const { clearSkyAt, heightWords, plainSky, shadowWords } = await import('../src/living/skyview')

const day = Math.floor(START / DAY) * DAY

test('the plain sentences are true to the sky and hold no degrees', () => {
  for (let t = day; t < day + 40 * DAY; t += 97) {
    const sky = skyAt(t, 7),
      said = plainSky(sky)
    assert.equal(/not up yet|has set/.test(said.sun), sky.sun.elevation <= 0, said.sun)
    assert.equal(/below the edge/.test(said.moon), sky.moon.elevation <= 0, said.moon)
    for (const line of Object.values(said)) assert.doesNotMatch(line, /[°—–]|undefined|NaN/)
  }
})
test('a Moon behind cloud or fog is said to be there, and nothing is said of what cannot be seen', () => {
  let hidden = 0
  for (let t = day; t < day + 60 * DAY; t += 61) {
    const sky = skyAt(t, 7),
      { fog, cover } = sky.weather
    if (sky.moon.elevation <= 0) continue
    const said = plainSky(sky).moon
    if (!fog && cover <= 0.8) assert.doesNotMatch(said, /behind/)
    else {
      hidden++
      assert.match(said, fog ? /, behind the fog\.$/ : /, behind the cloud\.$/)
    }
  }
  assert.ok(hidden > 0)
})
test('height words climb with the Sun', () => {
  assert.notEqual(heightWords(5), heightWords(35))
  assert.notEqual(heightWords(35), heightWords(75))
})
test('the pulled Sun is the real Sun of that minute with the cloud taken away', () => {
  for (const hour of [7, 9, 12, 15, 18]) {
    const t = day + hour * 60
    assert.deepEqual(clearSkyAt(t, 7).sun, skyAt(t, 7).sun)
    assert.ok(shadowOf(1, clearSkyAt(t, 7)), `a stick has a shadow at ${hour}:00`)
  }
  assert.equal(shadowWords(clearSkyAt(day + 60, 7)), 'no shadow', 'no Sun, no shadow, clear or not')
})
test('the shadow is shortest near the middle of the day, and points away from the Sun', () => {
  const size = (hour: number) => shadowOf(1, clearSkyAt(day + hour * 60, 7))!.length
  assert.ok(size(12) < size(9) && size(12) < size(15))
  assert.match(shadowWords(clearSkyAt(day + 12 * 60, 7)), /pointing north$/)
  assert.match(shadowWords(clearSkyAt(day + 8 * 60, 7)), /west/)
  assert.match(shadowWords(clearSkyAt(day + 17 * 60, 7)), /east/)
})
