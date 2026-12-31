import assert from 'node:assert/strict'
import test from 'node:test'
import { airFor, fly, letGo } from '../src/landing/breeze'
import { seededRandom } from '../src/audio'

const page = { w: 427, h: 267 }
const run = (ledge?: { left: number; right: number; top: number }) => {
  const air = airFor(page.w, page.h),
    seeds = letGo(20, 230, 22, seededRandom(4)),
    tops = seeds.map((s) => s.y),
    out = seeds.map(() => 0)
  let aloft = seeds.slice()
  for (let t = 0; t < 40 && aloft.some((s) => !s.rests); t += 1 / 60)
    aloft = aloft.filter((s) => {
      const i = seeds.indexOf(s)
      tops[i] = Math.min(tops[i], s.y)
      out[i] = t
      return fly(s, air, 1 / 60, page, ledge)
    })
  return { seeds, tops, out, aloft }
}

test('the seeds of the landing page go up, then along, and every one leaves or lands', () => {
  const { seeds, tops, out, aloft } = run()
  assert.equal(aloft.length, 0, 'none hangs in the air for ever')
  assert.ok(Math.max(...tops) < 150, 'all rise well above the plant')
  assert.ok(Math.min(...tops) > -20, 'and none is lost over the top of the page')
  assert.ok(seeds.every((s) => s.x > 200), 'all go the way the breeze goes')
  assert.ok(Math.max(...tops) - Math.min(...tops) > 8, 'each at its own height')
  assert.ok(Math.max(...out) < 14)
})

test('a few come to rest on the top edge of the Play card, and stay exactly there', () => {
  const ledge = { left: 83, right: 343, top: 96 },
    { seeds } = run(ledge),
    resting = seeds.filter((s) => s.rests)
  assert.ok(resting.length >= 1 && resting.length <= 8, `${resting.length} rest`)
  for (const s of resting) assert.equal(s.y, ledge.top)
})
