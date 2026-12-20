import assert from 'node:assert/strict'
import { test } from 'node:test'
import { KNACKS, NAMES, REMARKS, WONDERS } from '../src/afield/content'
import {
  CUP,
  LATENT,
  drying,
  lively,
  pots,
  pour,
  rising,
  settled,
  touch,
  weather,
  type Body,
  type Weather,
} from '../src/afield/rules'

const rock = (temp: number, dark = 0.9, mass = 40): Body => ({ temp, mass, dark, wet: 0 })
const kin = (temp: number): Body => ({ temp, mass: 6, dark: 0.7, wet: 0, bare: 0.35 })
const noon: Weather = { air: 18, sun: 0.9, clear: 1, wind: 0 }
const night: Weather = { air: 8, sun: 0, clear: 1, wind: 0 }
const close = (a: number, b: number, by = 1e-6) => assert.ok(Math.abs(a - b) <= by, `${a} is not ${b}`)

test('a touch moves warmth and makes none', () => {
  const a = rock(50),
    b = kin(10),
    before = pots(a) + pots(b)
  let moved = 0
  for (let i = 0; i < 100; i++) moved += touch(a, b, 0.1)
  close(pots(a) + pots(b), before)
  assert.ok(moved > 0)
  assert.ok(a.temp < 50 && b.temp > 10)
})

test('warmth never runs from the cooler thing to the warmer', () => {
  for (const [hot, cold] of [
    [50, 10],
    [12, 11.5],
    [-5, -20],
  ]) {
    const a = rock(cold),
      b = kin(hot)
    assert.ok(touch(a, b, 0.5) < 0, 'pots went from b to a')
    assert.ok(a.temp > cold && b.temp < hot)
    assert.ok(a.temp <= b.temp, 'they do not cross')
  }
  const same = touch(rock(20), kin(20), 5)
  assert.equal(same, 0)
})

test('a touch slows as the two come level and a long one ends level', () => {
  const a = rock(50),
    b = kin(10),
    first = touch(a, b, 1),
    later = touch(a, b, 1)
  assert.ok(later < first)
  touch(a, b, 1000)
  close(a.temp, b.temp, 1e-6)
  // The rock is the bigger of the two, so the level they reach is nearer where it began.
  assert.ok(a.temp > 40)
})

test('one long step and many short ones agree', () => {
  const a = rock(50),
    b = kin(10),
    c = rock(50),
    d = kin(10)
  touch(a, b, 4)
  for (let i = 0; i < 400; i++) touch(c, d, 0.01)
  close(a.temp, c.temp, 1e-6)
  close(b.temp, d.temp, 1e-6)
})

test('in the same Sun a dark rock ends warmer than a pale one, and shade keeps both cool', () => {
  const dark = rock(18, 0.9),
    pale = rock(18, 0.28),
    hidden: Body = { ...rock(18, 0.9), shaded: true }
  for (let i = 0; i < 2000; i++) for (const b of [dark, pale, hidden]) weather(b, noon, 1)
  assert.ok(dark.temp > pale.temp + 12, `${dark.temp} against ${pale.temp}`)
  assert.ok(hidden.temp < pale.temp)
  close(dark.temp, settled(rock(0, 0.9), noon), 0.01)
  assert.ok(dark.temp > 45 && dark.temp < 55)
})

test('the weather accounts for every pot', () => {
  const b: Body = { ...rock(30, 0.6), wet: 2 },
    before = pots(b)
  let sun = 0,
    air = 0,
    vapour = 0,
    cups = 0,
    carried = 0
  for (let i = 0; i < 300; i++) {
    const t = b.temp,
      r = weather(b, noon, 0.2)
    sun += r.sun
    air += r.air
    vapour += r.vapour
    cups += r.cups
    // The cups that left took their own warmth with them as well as the latent warmth.
    carried += r.cups * CUP * (t + (r.sun - r.air) / (b.mass + (b.wet + r.cups) * CUP))
  }
  close(pots(b), before + sun - air - vapour - carried, 1e-6)
  close(b.wet, 2 - cups, 1e-9)
})

test('a wet rock dries faster warm than cool, and drying cools it', () => {
  const still: Weather = { air: 20, sun: 0, clear: 1, wind: 0 }
  assert.ok(drying({ ...rock(45), wet: 1 }, still) > 4 * drying({ ...rock(20), wet: 1 }, still))
  assert.equal(drying(rock(45), still), 0)
  const wet: Body = { ...rock(45), wet: 3 },
    dry = rock(45)
  for (let i = 0; i < 200; i++) {
    weather(wet, still, 0.1)
    weather(dry, still, 0.1)
  }
  assert.ok(wet.temp < dry.temp - 5, `${wet.temp} against ${dry.temp}`)
  assert.ok(wet.wet < 3)
})

test('wind dries a wet thing faster', () => {
  const b = { ...rock(25), wet: 1 }
  assert.ok(drying(b, { ...noon, wind: 8 }) > drying(b, noon) * 2)
})

test('a wet thing can end cooler than the air, as a wet hand does', () => {
  const b: Body = { ...rock(20, 0.3, 6), wet: 4 },
    w: Weather = { air: 20, sun: 0, clear: 1, wind: 6 }
  for (let i = 0; i < 400; i++) weather(b, w, 0.1)
  assert.ok(b.temp < 20)
})

test('poured water and rock meet at one temperature and no warmth is lost', () => {
  const b = rock(50),
    before = pots(b) + 3 * CUP * 10,
    t = pour(b, 3, 10)
  close(pots(b), before)
  assert.ok(t < 50 && t > 10)
  assert.equal(b.wet, 3)
  // One cup takes as much warmth to evaporate as to heat it many degrees.
  assert.ok(LATENT > CUP * 20)
})

test('air rises over a warm thing only: stronger when warmer, fading out to the side and up high', () => {
  assert.equal(rising(rock(20), 18, 0, 10), 0)
  const mid = rising(rock(50), 18, 0, 10)
  assert.ok(mid > 15, 'enough to lift a kite, which sinks at 15')
  assert.ok(rising(rock(34), 18, 0, 10) < mid)
  assert.ok(rising(rock(50), 18, 30, 10) < mid)
  assert.equal(rising(rock(50), 18, 200, 10), 0)
  assert.equal(rising(rock(50), 18, 0, 500), 0)
  assert.ok(rising(rock(50), 18, 0, 300) < mid)
})

test('a kin is slow when cold and lively when warm', () => {
  assert.equal(lively(5), 0)
  assert.equal(lively(30), 1)
  assert.ok(lively(15) > lively(11))
})

test('a rock warmed all day is still warm after dark, and a kin cools sooner than a boulder', () => {
  const b = rock(50),
    k = kin(50)
  for (let i = 0; i < 120; i++) {
    weather(b, night, 1)
    weather(k, night, 1)
  }
  assert.ok(b.temp > night.air + 10, `two hours on the rock is at ${b.temp}`)
  assert.ok(k.temp > night.air + 5 && k.temp < 50)
})

// ---- The talk is fair --------------------------------------------------------------------------------

const steps = Object.values(WONDERS).flatMap((w) => w.steps.map((step) => ({ w, step })))

test('the answer that fits is the longest in at most a third of the steps, and none is far shorter', () => {
  let longest = 0
  for (const { w, step } of steps) {
    const right = step.choices.find((c) => c.fits)!.say.length,
      others = step.choices.filter((c) => !c.fits).map((c) => c.say.length)
    if (right > Math.max(...others)) longest++
    assert.ok(Math.min(...others) >= right * 0.6, `${w.id}: a wrong answer is far shorter than the right one`)
    assert.ok(right >= Math.max(...others) * 0.5, `${w.id}: the right answer is far shorter`)
  }
  assert.ok(
    longest <= Math.floor(steps.length / 3),
    `the right answer is the longest in ${longest} of ${steps.length}`,
  )
})

test('every word the child reads is plain, and none of it names a show, a company or the game by its jargon', () => {
  const banned =
    /conservation|equilibrium|thermal|molecul|kinetic|entropy|convection|refraction|dispers|absorb|radiat|conduct|energy|field journal|afield|—/i
  const words: string[] = []
  for (const w of Object.values(WONDERS))
    words.push(
      w.title,
      w.noticed,
      w.retold,
      ...w.steps.flatMap((s) => [s.ask, ...s.choices.flatMap((c) => [c.say, c.back])]),
    )
  for (const k of Object.values(KNACKS)) words.push(k.name, k.does)
  for (const r of Object.values(REMARKS)) words.push(r.say)
  words.push(...Object.values(NAMES))
  for (const t of words) assert.ok(!banned.test(t), `jargon or a dash in: ${t}`)
})

test('the downhill line is not stated as a rule about one knock', () => {
  const text = JSON.stringify(WONDERS.downhill)
  assert.ok(text.includes('Over a whole crowd it never goes the other way round.'))
  assert.ok(!text.includes('cannot knock a fast one faster'))
})

test('the first sandstone hug has an honest small answer', () => {
  assert.equal(REMARKS.coldrock.say, 'Barely warm. This one is cold too.')
  assert.equal(REMARKS.coldrock.kin, 'ember')
})
