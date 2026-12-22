import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  airK, DRYING, FILM_MAX, heatIn, heatOf, lean, newHeat, rockFace, SOAKS_SUN, stepHeat, type Around, type HeatPlan,
} from '../src/physics/bodyheat'
import { TOUCH_K, waterK } from '../src/physics/surface'

const near = (v: number, want: number, by: number, what: string) =>
  assert.ok(Math.abs(v - want) <= by, `${what}: ${v}, wanted ${want} within ${by}`)
/** Dry, still, dark, and as warm as the ground. */
const room = (o: Partial<Around> = {}): Around => ({
  airC: 20, dewPointC: -40, wind: 0, groundC: 20, groundK: 90, waterC: 10, waterK: 220, sun: 0, sky: 0, rain: 0, ...o,
})
const part = (holds: number, o: Partial<HeatPlan['parts'][number]> = {}) => ({ name: 'p', holds, skin: 0, sole: 0, bask: 0, ...o })
/** A small four-footed body: belly, back, head, tail, two feet. */
const BODY: HeatPlan = {
  parts: [
    part(500, { skin: 0.04, sole: 0.03 }), part(500, { skin: 0.05, bask: 0.03 }), part(300, { skin: 0.03, bask: 0.01 }),
    part(200, { skin: 0.03, sole: 0.01 }), part(80, { skin: 0.01, sole: 0.004 }), part(80, { skin: 0.01, sole: 0.004 }),
  ],
  joins: [[0, 1, 2], [1, 2, 1.2], [1, 3, 0.8], [0, 4, 0.7], [0, 5, 0.7]],
}

test('two bodies meet at the shared temperature, along the closed form', () => {
  // 300 J/K at 40 C and 100 J/K at 0 C end at 30 C. The gap shrinks as exp(-G t / C), C = 300*100/400 = 75.
  const pair: HeatPlan = { parts: [part(300), part(100)], joins: [[0, 1, 0.5]] }
  for (const step of [1 / 60, 1, 5]) {
    const b = newHeat(pair, 0)
    b.t[0] = 40
    for (let k = 0; k < 5 / step - 1e-9; k++) stepHeat(b, room(), {}, step)
    const gap = 40 * Math.exp((-0.5 * 300) / 75)
    near(b.t[0] - b.t[1], gap, 1e-9, `gap after 5 minutes in steps of ${step}`)
    near(heatOf(b), 12000, 1e-8, 'heat')
  }
})

test('a leaning pair does the same, and what leaves one enters the other', () => {
  const a = newHeat({ parts: [part(300)], joins: [] }, 40),
    b = newHeat({ parts: [part(100)], joins: [] }, 0)
  let into = 0
  for (let k = 0; k < 60; k++) into += lean(a, 0, b, 0, 0.5, 1 / 60)
  const c = 75,
    e = c * 40 * (1 - Math.exp((-0.5 * 60) / c))
  near(into, -e, 1e-8, 'joules')
  near(a.flows.lean + b.flows.lean, 0, 1e-9, 'sum')
  near(heatOf(a) + heatOf(b), 12000, 1e-8, 'heat')
  assert.ok(a.t[0] < 40 && b.t[0] > 0 && a.t[0] > b.t[0])
})

test('one part cools in the wind as Newton said, at any step', () => {
  // G = 0.1 * (5.7 + 3.8 * 3) = 1.71 W/K, C = 342 J/K: 200 s, or 3 min 20 s, to lose all but 1/e.
  near(airK(3), 17.1, 1e-12, 'exchange')
  const plan: HeatPlan = { parts: [part(342, { skin: 0.1 })], joins: [] }
  for (const step of [1 / 60, 200 / 60]) {
    const b = newHeat(plan, 30)
    for (let k = 0; k < 200 / 60 / step - 1e-9; k++) stepHeat(b, room({ airC: 10, wind: 3 }), {}, step)
    near(b.t[0], 10 + 20 / Math.E, 1e-9, 'after one time constant')
  }
})

test('a rod joined to something warm at one end settles into the straight line, and warms along the closed form', () => {
  // Twenty parts of 50 J/K joined by 1 W/K. The left end is on ground of 40 C through 2 W/K (half a joint), the right end
  // on water of 0 C through 2 W/K: at rest part i is at 40 (1 - (i + 1/2) / 20).
  const N = 20,
    rod: HeatPlan = {
      parts: Array.from({ length: N }, (_, i) => part(50, i === 0 ? { sole: 0.02 } : i === N - 1 ? { skin: 0.02 } : {})),
      joins: Array.from({ length: N - 1 }, (_, i) => [i, i + 1, 1] as const),
    },
    around = room({ groundC: 40, groundK: 100, waterC: 0, waterK: 100 }),
    lie = { ground: Array.from({ length: N }, (_, i) => (i ? 0 : 1)), under: Array.from({ length: N }, (_, i) => (i === N - 1 ? 1 : 0)) }
  const b = newHeat(rod, 0)
  // Fourier's series for a bar from 0 with ends held at 40 and 0: D = 1/50 parts^2 a second.
  const series = (x: number, s: number) => {
    let v = 40 * (1 - x)
    for (let n = 1; n < 200; n++) v -= ((80 / (n * Math.PI)) * Math.sin(n * Math.PI * x)) * Math.exp((-n * n * Math.PI ** 2 * s) / 50 / N ** 2)
    return v
  }
  for (let k = 0; k < 50 * 60; k++) stepHeat(b, around, lie, 1 / 60)
  for (const i of [0, 4, 9, 14, 19]) near(b.t[i], series((i + 0.5) / N, 3000), 0.06, `part ${i} after 50 minutes`)
  for (let k = 0; k < 300; k++) stepHeat(b, around, lie, 10)
  for (let i = 0; i < N; i++) near(b.t[i], 40 * (1 - (i + 0.5) / N), 0.05, `part ${i} at rest`)
  near(heatIn(b), heatOf(b), 1e-3, 'every joule is accounted for')
})

test('every joule in a body came in from somewhere, on land, in the river, in the Sun and in the rain', () => {
  const b = newHeat(BODY, 12)
  const start = heatOf(b),
    lies = [
      { a: room({ airC: 14, dewPointC: 8, groundC: 31, wind: 2, sun: 700, sky: 50 }), l: { ground: [1, 0, 0, 1, 1, 1], sunny: [0, 0.8, 0.3, 0, 0, 0] } },
      { a: room({ airC: 14, dewPointC: 8, wind: 4, sky: 50 }), l: { under: [0.8, 0.1, 0, 0.5, 1, 1] } },
      { a: room({ airC: 9, dewPointC: 8.7, groundC: 9, wind: 5, rain: 3, sky: 20 }), l: { ground: [0, 0, 0, 0, 1, 1] } },
      { a: room({ airC: 4, dewPointC: 3.5, groundC: 0, wind: 0.5, sky: 60 }), l: { ground: [1, 0, 0, 1, 1, 1] } },
    ]
  for (const { a, l } of lies) for (let k = 0; k < 1200; k++) stepHeat(b, a, l, 1 / 60)
  near(heatOf(b) - start, heatIn(b), 1e-6 * heatOf(b), 'change of heat')
  const f = b.flows
  assert.ok(f.sun > 0 && f.sky < 0 && f.ground !== 0 && f.water < 0 && f.dew !== 0)
})

test('heat never runs uphill: nothing gets warmer than the warmest thing round it, or colder than the coldest', () => {
  const b = newHeat(BODY, 15),
    a = room({ airC: 12, groundC: 35 }),
    l = { ground: [1, 0, 0, 1, 1, 1] }
  for (const step of [1 / 60, 0.5, 30, 600]) {
    for (let k = 0; k < 40; k++) stepHeat(b, a, l, step)
    for (const t of b.t) assert.ok(t >= 12 - 1e-9 && t <= 35 + 1e-9, String(t))
  }
  // Feet first, then belly, then back, then head.
  const c = newHeat(BODY, 12)
  for (let k = 0; k < 60; k++) stepHeat(c, a, { ground: [0.3, 0, 0, 0, 1, 1] }, 1 / 60)
  assert.ok(c.t[4] > c.t[0] && c.t[0] > c.t[1] && c.t[1] > c.t[2], [...c.t].join(' '))
})

test('small steps and one long step agree', () => {
  const a = room({ airC: 12, groundC: 35, wind: 2, sky: 40, sun: 500, dewPointC: 6 }),
    l = { ground: [1, 0, 0, 1, 1, 1], sunny: [0, 1, 1, 0, 0, 0] },
    s = newHeat(BODY, 12),
    q = newHeat(BODY, 12)
  for (let k = 0; k < 600; k++) stepHeat(s, a, l, 1 / 60)
  stepHeat(q, a, l, 10)
  s.t.forEach((t, i) => near(t, q.t[i], 0.03, `part ${i}`))
})

test('the Sun, and the wind that takes it away again', () => {
  // At rest what comes in goes out: bask * sun * 0.75 = skin * (5.7 + 3.8 u) * excess.
  const plan: HeatPlan = { parts: [part(300, { skin: 0.1, bask: 0.04 })], joins: [] }
  for (const wind of [0, 5]) {
    const b = newHeat(plan, 10)
    stepHeat(b, room({ airC: 10, wind, sun: 800 }), { sunny: [1] }, 600)
    near(b.t[0] - 10, (0.04 * 800 * SOAKS_SUN) / (0.1 * airK(wind)), 1e-6, `warmer than the air in wind ${wind}`)
  }
})

test('the river cools faster than the wind, and a wet coat goes on cooling until it is dry', () => {
  const dry = newHeat(BODY, 30),
    wet = newHeat(BODY, 30),
    a = room({ airC: 15, dewPointC: 8, wind: 3, waterK: waterK(0.6) }),
    all = [1, 1, 1, 1, 1, 1]
  for (let k = 0; k < 60; k++) {
    stepHeat(dry, a, {}, 1 / 60)
    stepHeat(wet, a, { under: all }, 1 / 60)
  }
  assert.ok(heatOf(wet) < heatOf(dry))
  assert.equal(wet.film[0], FILM_MAX)
  // Out again. A wet body ends colder than the air, and once it is dry it comes back up to it.
  let least = 99
  for (let k = 0; k < 60 * 25; k++) {
    stepHeat(wet, a, {}, 1 / 60)
    least = Math.min(least, wet.t[0])
  }
  assert.ok(least < 14, `coldest ${least}`)
  stepHeat(wet, a, {}, 200)
  assert.equal(wet.film[0], 0)
  near(wet.t[0], 15, 0.05, 'dry again')
  // What dried off took its own heat with it: DRYING for each mm and m^2, for all the skin there is.
  const skin = BODY.parts.reduce((s, p) => s + p.skin, 0)
  assert.ok(-wet.flows.dew <= FILM_MAX * skin * DRYING * 1.02 && -wet.flows.dew > 0.9 * FILM_MAX * skin * DRYING, String(wet.flows.dew))
})

test('dew settles on a skin that a clear night has made colder than the dew point, and not under cloud', () => {
  const clear = newHeat(BODY, 8),
    cloud = newHeat(BODY, 8),
    night = room({ airC: 8, dewPointC: 7.2, wind: 0.5, groundC: 5, groundK: 14 })
  stepHeat(clear, { ...night, sky: 60 }, {}, 240)
  stepHeat(cloud, { ...night, sky: 20, dewPointC: 6 }, {}, 240)
  assert.ok(clear.t[1] < 7.2 && clear.film[1] > 0.02 && clear.flows.dew > 0, `${clear.t[1]} ${clear.film[1]}`)
  assert.equal(cloud.film[1], 0)
})

test('leaning on a cold rock dims the kin and warms the rock by the same heat', () => {
  const kin = newHeat(BODY, 32),
    rock = newHeat(rockFace(0.03), 9),
    before = heatOf(kin) + heatOf(rock)
  for (let k = 0; k < 20 * 60; k++) {
    stepHeat(kin, room({ airC: 32, dewPointC: -40, groundC: 32 }), {}, 1 / 60)
    stepHeat(rock, room({ airC: 9, dewPointC: -40 }), {}, 1 / 60)
    lean(kin, 0, rock, 0, 0.03 * TOUCH_K.rock, 1 / 60)
  }
  assert.ok(kin.t[0] < 28 && rock.t[0] > 11, `${kin.t[0]} ${rock.t[0]}`)
  near(heatOf(kin) + heatOf(rock) - before, kin.flows.air + rock.flows.air + kin.flows.ground + kin.flows.dew + rock.flows.dew, 1e-6 * before, 'nothing lost between them')
  near(kin.flows.lean, -rock.flows.lean, 1e-9, 'the same heat')
})

test('a step of a frame costs next to nothing', () => {
  const b = newHeat(BODY, 12),
    a = room({ airC: 14, groundC: 30, wind: 2, sky: 40 }),
    t0 = process.hrtime.bigint()
  for (let k = 0; k < 20000; k++) stepHeat(b, a, { ground: [1, 0, 0, 1, 1, 1] }, 1 / 60)
  const us = Number(process.hrtime.bigint() - t0) / 1e3 / 20000
  assert.ok(us < 60, `${us} microseconds`)
})
