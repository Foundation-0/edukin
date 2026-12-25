/**
 * A reading that is right but never seen teaches nothing. Here every kin lives through a whole ordinary year in the real
 * valley, on one spot of the meadow, and its picture is compared from one look to the next: 25 days, four looks each.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FAMILIES, STAGES, calmSense, kinPixels, newKin, senseOf, stepKin, type Intent, type KinId, type KinSense, type Stage } from '../src/kin/index'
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
    const at: Intent = { x: -100, y: 40, vx: 0, vy: 0, facing: 2.3, still: true, settle: true }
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

// ---------- which way it goes ----------

/** The picture of one that has settled in this air. */
const settled = (id: KinId, s: KinSense, stage: Stage = 'young', facing = 2.3) => {
  const at: Intent = { x: 0, y: 0, vx: 0, vy: 0, facing, still: true, settle: true }
  const k = newKin(id, stage, 3, undefined, at, s)
  for (let i = 0; i < 100; i++) stepKin(k, 1 / 60, at, s)
  k.blink = 0
  const p = kinPixels(k, true)
  let top = p.h
  let n = 0
  let x = 0
  let light = 0
  for (let i = 0; i < p.px.length; i++) {
    const c = p.px[i]
    if (!c) continue
    top = Math.min(top, (i / p.w) | 0)
    n++
    x += (i % p.w) - p.ox
    light += (c & 255) + ((c >> 8) & 255) + ((c >> 16) & 255)
  }
  return { high: p.oy - top, n, x: x / n, light: light / n, shape: p.px.map((c) => (c ? 1 : 0)), k }
}
/** Each step goes the same way, or stands still, and all of it together goes a good way. */
const climbs = (v: number[], all: number, slack: number, what: string) => {
  for (let i = 1; i < v.length; i++) assert.ok(v[i] >= v[i - 1] - slack, `${what}: ${v.map((q) => q.toFixed(2)).join(', ')}`)
  assert.ok(v[v.length - 1] - v[0] >= all, `${what}: ${v.map((q) => q.toFixed(2)).join(', ')}`)
}

test('pip: the less water its leaves get, the lower its fern, and never higher', () => {
  for (const stage of STAGES) {
    const thirst = [0.07, 0.1, 0.13, 0.17, 0.22, 0.35].map((soil) => settled('pip', calmSense({ airC: 28, dewPointC: 9, humidity: 30, ground: { soil } }), stage).high)
    climbs(thirst, stage === 'small' ? 2 : 3, 1, `${stage}, from dry to moist, px high`)
  }
})

test('dew: the more it rained in a week, the fuller its belly, and never emptier', () => {
  const share = (rainWeek: number) => (settled('dew', calmSense({ rainWeek })).k.o as { share: number }).share
  climbs([0, 4, 9, 17, 28, 45].map(share), 0.4, 0, 'share')
  const [dry, wet] = [0, 45].map((rainWeek) => kinPixels(settled('dew', calmSense({ rainWeek })).k).px)
  assert.ok(dry.reduce((n, v, i) => n + (v !== wet[i] ? 1 : 0), 0) > 40, 'and that is seen')
})

test('ember: the warmer it is where it lies, the brighter it is', () => {
  const at = (c: number) => settled('ember', calmSense({ airC: c, ground: { surfaceC: c }, sun: { lit: 0, beam: 0 } })).light
  climbs([2, 9, 16, 23, 30, 37].map(at), 60, 6, 'light')
})

test('gale: a wind from the west lays its ears to the east, the stronger the farther, and a wind from the east the other way', () => {
  const at = (x: number) => settled('gale', calmSense({ wind: () => ({ x, y: 0 }) }), 'young', Math.PI / 2).x
  climbs([-9, -5, -2, 2, 5, 9].map(at), 4, 0.6, 'px to the east')
})

test('volt: in black and white too, wool that stands in dry air is not wool in damp air', () => {
  for (const stage of STAGES) {
    const [damp, dry] = [settled('volt', calmSense({ humidity: 90, dewPointC: 15.3, charge: 0 }), stage), settled('volt', calmSense({ humidity: 18, dewPointC: -7, charge: 1 }), stage)]
    const n = damp.shape.reduce((a, v, i) => a + (v !== dry.shape[i] ? 1 : 0), 0)
    assert.ok(n > damp.n * 0.05 && dry.n > damp.n, `${stage}: ${n} of ${damp.n} pixels of its outline`)
  }
})
