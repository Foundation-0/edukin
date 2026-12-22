/**
 * A reading that is right but never seen teaches nothing. Here every kin lives through a whole ordinary year in the real
 * valley, on one spot of the meadow, and its picture is compared from one look to the next: 25 days, four looks each.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FAMILIES, calmSense, kinPixels, newKin, senseOf, stepKin, type Intent, type KinId } from '../src/kin/index'
import { valleyWorld } from '../src/kin/sense-valley'

const HOURS = [8, 11, 14, 17]
const STEP = 15
/**
 * How often, at the least, its body must look different from the last look (`by`: how many looks back), by 8 pixels or
 * more. The wind is held still for all but gale, so that this is the reading and not a waving tail. The numbers for volt
 * and stone are low because their readings are slow or rare: they only guard that things do not get worse.
 */
const LEAST: Partial<Record<KinId, { share: number; by?: number }>> = {
  ember: { share: 0.8 }, gale: { share: 0.8 }, pip: { share: 0.6 }, dew: { share: 0.45 }, volt: { share: 0.3 }, stone: { share: 0.1 },
  // Its Moon is the same all day and another one after two weeks.
  luna: { share: 0.7, by: HOURS.length },
}

for (const [id, { share, by = 1 }] of Object.entries(LEAST) as [KinId, { share: number; by?: number }][])
  test(`${id}: through an ordinary year its reading is seen to change`, () => {
    const clock = { minute: 0, sim: 0 }
    const world = valleyWorld(99, clock)
    const calm = calmSense()
    const at: Intent = { x: -100, y: 40, vx: 0, vy: 0, facing: 2.3, still: true }
    const looks: Uint32Array[] = []
    for (let day = 3; day < 365; day += STEP)
      for (const h of HOURS) {
        clock.minute = day * 1440 + h * 60
        clock.sim = day * 97 + h * 31
        const real = senseOf(world, at)
        const s = id === 'gale' ? real : { ...real, wind: calm.wind, rise: calm.rise }
        const k = newKin(id, 'young', 3, undefined, at, s)
        for (let i = 0; i < 20; i++) stepKin(k, 1 / 60, at, s)
        k.blink = 0
        looks.push(kinPixels(k, true).px.slice())
      }
    let seen = 0
    for (let i = by; i < looks.length; i++) {
      let n = 0
      for (let j = 0; j < looks[i].length; j++) if (looks[i][j] !== looks[i - by][j]) n++
      if (n >= 8) seen++
    }
    const got = seen / (looks.length - by)
    assert.ok(got >= share, `${id}: only ${Math.round(got * 100)} of 100 looks show something new`)
  })

test('hark: a sound that is there is seen, and silence is not', () => {
  assert.ok(FAMILIES.hark)
  const at: Intent = { x: 0, y: 0, vx: 0, vy: 0, facing: 2.3 }
  const film = (hz?: number) => {
    const k = newKin('hark', 'young', 3, undefined, at)
    const all: Uint32Array[] = []
    for (let i = 0; i < 90; i++) {
      const sounds = hz ? [{ bearing: 90, metres: 6, loud: 0.8, hz, age: i / 60, on: true }] : []
      stepKin(k, 1 / 60, at, calmSense({ sounds }))
      k.blink = 0
      all.push(kinPixels(k).px.slice())
    }
    return all
  }
  const quiet = film()
  const loud = film(330)
  let n = 0
  for (let i = 40; i < 90; i++) if (quiet[i].some((v, j) => v !== loud[i][j])) n++
  assert.ok(n > 40, `${n} of 50 pictures`)
})
