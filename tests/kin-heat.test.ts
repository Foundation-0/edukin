import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  airK, DRYING, FILM_MAX, heatIn, heatOf, lean, newHeat, rockFace, SOAKS_SUN, stepHeat, type Around, type HeatBody, type HeatPlan,
} from '../src/physics/bodyheat'
import { surfaceC, TOUCH_K, waterK } from '../src/physics/surface'
import { SURFACES } from '../src/physics/heat'
import { calmSense, newKin, newRock, rockNow, senseOf, stepKin, type Intent, type Kin, type Rock, type Touch } from '../src/kin/index'
import { shellHeat, stepShell } from '../src/kin/touch'
import { valleyWorld } from '../src/kin/sense-valley'
import { skyAt } from '../src/living/almanac'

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

// ---------- touching ----------

const warmth = (k: Kin): HeatBody => (k.o as { heat: HeatBody }).heat
const cool = calmSense({ airC: 12, dewPointC: 2, sun: { lit: 0, beam: 0, flat: 0 }, ground: { surfaceC: 12, rockC: 9 } })
const at = (x: number, touch: Touch[] = []): Intent => ({ x, y: 0, vx: 0, vy: 0, facing: 0.8, touch })
const pair = () => [
  newKin('ember', 'young', 3, { warm: new Array(14).fill(32) }, at(0), cool),
  newKin('ember', 'young', 4, { warm: new Array(14).fill(8) }, at(24), cool),
]

test('two kin that lean on each other swap heat once in a step, whether one says it or both, and nothing is lost', () => {
  const swapped = (says: [boolean, boolean], turned = false) => {
    const [a, b] = turned ? pair().reverse() : pair()
    const [warm, cold] = turned ? [b, a] : [a, b]
    for (let i = 0; i < 600; i++) {
      stepKin(warm, 1 / 60, at(0, says[0] ? [{ on: cold, way: 0 }] : []), cool)
      stepKin(cold, 1 / 60, at(24, says[1] ? [{ on: warm, way: Math.PI }] : []), cool)
    }
    near(warmth(warm).flows.lean, -warmth(cold).flows.lean, 1e-9, 'what leaves one enters the other')
    return warmth(cold).flows.lean
  }
  const both = swapped([true, true])
  assert.ok(both > 300, `${both} J from the warm one to the cold one`)
  near(swapped([true, false]), both, both * 0.01, 'only the warm one says it')
  near(swapped([false, true]), both, both * 0.01, 'only the cold one says it')
  near(swapped([true, true], true), both, both * 0.01, 'made in the other order')
  assert.equal(swapped([false, false]), 0)
  // Said twice, by mistake, it is still one flank.
  const [a, b] = pair()
  for (let i = 0; i < 600; i++) {
    stepKin(a, 1 / 60, at(0, [{ on: b, way: 0 }, { on: b, way: 0 }]), cool)
    stepKin(b, 1 / 60, at(24), cool)
  }
  near(warmth(b).flows.lean, both, both * 0.01, 'said twice')
})

test('the harder it leans the more heat goes, and in the air none does', () => {
  const given = (press: number, z = 0) => {
    const [a, b] = pair()
    for (let i = 0; i < 300; i++) {
      stepKin(a, 1 / 60, { ...at(0, [{ on: b, way: 0, press }]), z, vz: 0 }, cool)
      stepKin(b, 1 / 60, at(24), cool)
    }
    return warmth(b).flows.lean
  }
  assert.ok(given(1) > given(0.4) * 1.8 && given(0.4) > 0)
  assert.equal(given(0), 0)
  assert.equal(given(1, 20), 0)
})

test('leaning on a cold rock, ember grows darker on the end that touches, and the rock warmer by the same heat', () => {
  const lone = pair()[0]
  const k = pair()[0]
  const rock = newRock(cool)
  near(rockNow(rock, cool), 9, 1e-9, 'as cold as rock is here')
  const start = heatOf(rock.heat)
  for (let i = 1; i <= 1200; i++) {
    const s = { ...cool, minute: cool.minute + i / 60 }
    // Before its chest, as it looks to the south east.
    stepKin(k, 1 / 60, at(0, [{ on: rock, way: 0.8 }]), s)
    stepKin(lone, 1 / 60, at(0), s)
  }
  const [chest, rump] = [5, 6].map((i) => warmth(lone).t[i] - warmth(k).t[i])
  assert.ok(chest > 1.5 && chest > rump * 1.5, `chest ${chest.toFixed(1)}, rump ${rump.toFixed(1)} C colder than without the rock`)
  assert.ok(rock.heat.t[0] > 9.3, `the rock has ${rock.heat.t[0].toFixed(2)} C`)
  near(rock.heat.flows.lean, -warmth(k).flows.lean, 1e-9, 'the same heat')
  near(heatOf(rock.heat) - start, heatIn(rock.heat), 1e-6, 'every joule in the rock')
  const had = rock.heat.t[0]
  // It keeps that for a while, and by tomorrow it is a rock like any other.
  const later = (m: number) => rockNow(rock, { ...cool, minute: cool.minute + 20 + m })
  const [soon, night] = [later(5), later(2000)]
  assert.ok(soon > 9.05 && soon < had - 0.3, `${had} C, and ${soon} five minutes later`)
  near(night, 9, 1e-6, 'a day later')
})

test('a kin that slept against a rock while the clock jumped has leaned on it for all that time', () => {
  const lean = (jump: boolean) => {
    const k = pair()[0]
    const rock: Rock = newRock(cool)
    const q = at(0, [{ on: rock, way: 0.8 }])
    stepKin(k, 1 / 60, q, cool)
    if (jump) stepKin(k, 1 / 60, q, { ...cool, minute: cool.minute + 20 })
    else for (let i = 1; i <= 1200; i++) stepKin(k, 1 / 60, q, { ...cool, minute: cool.minute + i / 60 })
    return rock.heat.flows.lean
  }
  const [lived, jumped] = [lean(false), lean(true)]
  assert.ok(lived > 1000)
  near(jumped, lived, lived * 0.08, 'joules')
})

// ---------- rock is rock ----------

test('the rocks of the valley, a rock that is leaned on and a shell of rock have the same numbers', () => {
  const area = 0.05
  const { parts } = newRock(cool, area).heat.plan
  near(parts.reduce((a, p) => a + p.holds, 0), area * SURFACES.rock.capacity, 1e-6, 'a rock')
  near(shellHeat(area, 10).plan.parts[0].holds, area * SURFACES.rock.capacity, 1e-6, 'a shell')
})

test('at every hour a shell that stands in the open is as warm as the rocks round it: a moth on it, and the lens on them, agree', () => {
  const clock = { minute: 0, sim: 0 }
  const place = { x: -100, y: 40 }
  let most = 0
  let warmDusks = 0
  // And so it is under a tree, where both get only the light of the sky.
  for (const [day, shade] of [[100, 1], [149, 1], [172, 1], [230, 1], [280, 1], [172, 0], [230, 0.5]]) {
    const world = { ...valleyWorld(7, clock), sunAt: () => shade, minute: 0 }
    Object.defineProperty(world, 'minute', { get: () => clock.minute })
    clock.minute = day * 1440 + 600
    const shell = shellHeat(0.04, senseOf(world, place).ground.rockC)
    for (let m = 600; m < 1380; m += 0.5) {
      clock.minute = day * 1440 + m
      clock.sim = m * 7
      const s = senseOf(world, place)
      const off = shell.t[0] - s.ground.rockC
      most = Math.max(most, Math.abs(off))
      if (m % 60 === 0) assert.equal(s.ground.rockC, surfaceC('rock', clock.minute, 7, s.airC, skyAt(clock.minute, 7).sunny ? shade : 1))
      // Whichever of the two is warmer than the air by a degree or more, so is the other.
      const [a, b] = [shell.t[0] - s.airC, s.ground.rockC - s.airC]
      assert.ok(!(a > 2.5 && b < 0) && !(b > 2.5 && a < 0), `day ${day}, ${(m / 60).toFixed(1)} h: shell ${a.toFixed(1)}, rocks ${b.toFixed(1)} over the air`)
      if (m === 1110 && a > 1) warmDusks++
      stepShell(shell, s, 0.5)
    }
  }
  assert.ok(most < 2.5, `at most ${most.toFixed(1)} C apart`)
  assert.ok(warmDusks >= 2, 'and some evenings it is warmer than the air')
})

test('a shell that is carried from the Sun into the shade stays warm for a while, and is as cool as the rocks there in the end', () => {
  const sunny = calmSense({ ground: { rockC: 32, rockWas: 32 } })
  const shady = calmSense({ sun: { lit: 0, beam: 0, flat: 130 }, ground: { rockC: 17, rockWas: 17 } })
  const shell = shellHeat(0.04, 32)
  for (let i = 0; i < 100; i++) stepShell(shell, sunny, 0.5)
  near(shell.t[0], 32, 1e-9, 'in the Sun')
  stepShell(shell, shady, 10)
  assert.ok(shell.t[0] > 29 && shell.t[0] < 31.8, `ten minutes later ${shell.t[0]}`)
  stepShell(shell, shady, 1440)
  near(shell.t[0], 17, 0.01, 'a day later')
  near(heatIn(shell), heatOf(shell) - 32 * shell.plan.parts[0].holds, 1e-6, 'every joule')
})
