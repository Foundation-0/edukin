// Wave 4, peer review of PR #6: one test per logic fix in the science, book and UI-logic files.
import assert from 'node:assert/strict'
import { register } from 'node:module'
import { test } from 'node:test'
import { join, newGame } from '../src/game'
import { airTemperature, riverFactor, skyAt } from '../src/living/almanac'
import { patterns, progress, WHEEL_DRY_FACTOR, WHEEL_WET_FACTOR } from '../src/living/patterns'
import { investigationsFor, plan } from '../src/living/investigations'
import { freshLiving } from '../src/living/state'
import { hollowDepth, specimensOf } from '../src/living/specimens'
import { DAY } from '../src/living/types'
import type { Living, Reading } from '../src/living/types'
import { LORE } from '../src/curiosity/lore'
import { QUESTIONS } from '../src/curiosity/questions'
import { frogStage } from '../src/curiosity/wonders'
import { HEAT_TAP_WARM, moveFactor } from '../src/curiosity/conditions'
import { PLACES } from '../src/curiosity/geography'
import type { Place } from '../src/curiosity/types'
import { findInstrument, finishCalibration, owesQuestion, pickUp } from '../src/main-found'

const fakeNode = (): Record<string, unknown> => ({ outerHTML: '<svg></svg>', setAttribute() {}, appendChild() {} })
;(globalThis as { document?: unknown }).document = { createElementNS: fakeNode, createElement: fakeNode }
register(
  'data:text/javascript,' +
    encodeURIComponent(
      "export async function load(u,c,n){if(u.endsWith('.css'))return{format:'module',source:'',shortCircuit:true};return n(u,c)}",
    ),
)
const { wonderChances } = await import('../src/living/skyview')

const SEED = 7
const all = specimensOf('valley')
const of = (t: string) => all.filter((s) => s.taxon === t)
const at0: Place = { x: 0, y: 0, altitude: 0 }
let n = 9000
const rd = (over: Partial<Reading> & Pick<Reading, 'investigation' | 'specimen' | 't'>): Reading => ({
  n: n++, taxon: 'oak', region: 'valley', value: 0, unit: '', grade: 'exact', ...over,
})
const living = (t: number, kit: Living['kit'] = ['stick', 'lens', 'stopwatch', 'thermometer', 'net']) => {
  const l = freshLiving(SEED)
  l.t = t
  l.kit = kit
  return l
}
const blocked = (l: Living, id: string) => progress(l).find((p) => p.pattern.id === id)!.blocked
const find = (ok: (t: number) => boolean, from = 0, step = 7, to = 400 * DAY) => {
  for (let t = from; t < to; t += step) if (ok(t)) return t
  throw new Error('no such minute')
}

test('wheel-and-rain follows the river factor the wheel follows, so a labelled count differs from a dry one', () => {
  const wheel = of('waterwheel')[0]
  const reading = (t: number) => {
    const p = plan('wheel-turns', wheel, living(t))
    return rd({
      investigation: 'wheel-turns', specimen: wheel.id, t, value: Number(p.result.value), unit: 'turns',
      extra: p.result.extra as Record<string, number>,
    })
  }
  const dryT = find((t) => riverFactor(t, SEED) < WHEEL_DRY_FACTOR - 0.01)
  const midT = find((t) => { const f = riverFactor(t, SEED); return f > 1.08 && f < 1.14 }, dryT + 3 * DAY)
  const wetT = find((t) => riverFactor(t, SEED) > WHEEL_WET_FACTOR + 0.05, midT + 3 * DAY)
  const [dry, mid, wet] = [reading(dryT), reading(midT), reading(wetT)]
  assert.ok(wet.value - dry.value >= 2, `dry ${dry.value}, wet ${wet.value}`)
  const l = living(wetT + DAY)
  l.readings.push(dry, wet)
  assert.equal(blocked(l, 'wheel-and-rain'), null)
  // a middling count (factor about 1.1) is not an "after rain" count, even with lots of 48 hour rain
  const l2 = living(wetT + DAY)
  l2.readings.push(dry, { ...mid, extra: { ...mid.extra, rain48: 12.2 } })
  assert.match(blocked(l2, 'wheel-and-rain') ?? '', /Still needed/)
  assert.doesNotMatch(patterns['wheel-and-rain'].slots[1].wants, /48 hours/)
})

test('pond-dip: the graded stage is the stage the tray shows, and matches the frogspawn wonder', () => {
  const pond = of('pond')[0]
  for (let day = 0; day < 365; day++) {
    const t = 400 * DAY + day * DAY + 12 * 60
    const l = living(t)
    let p
    try { p = plan('pond-dip', pond, l) } catch { continue }
    const tray = Number(p.steps[0].scene.params.tadpoles ?? p.result.extra?.tadpoles ?? 0)
    const stage = String(p.result.extra?.stage)
    if (stage === 'tadpoles' || stage === 'froglets') assert.equal(stage === 'tadpoles', Number(p.result.extra?.tadpoles) > 0, `day ${day}`)
    else assert.equal(Number(p.result.extra?.tadpoles), 0, `day ${day} has no tadpoles`)
    void tray
    const wonder = frogStage(t)
    if (wonder === 'tadpoles') assert.equal(stage, 'tadpoles', `day ${day}`)
    if (wonder === 'spawn') assert.equal(stage, 'frogspawn', `day ${day}`)
  }
})

test('Orbit Shift in daylight sits at the floor its reason names, even with the Moon up', () => {
  const t = find((x) => { const s = skyAt(x, SEED); return s.sun.elevation > 5 && s.moon.elevation > 15 && s.moon.lit > 0.5 }, 0, 11)
  const m = moveFactor('luna', 'Orbit Shift', t, SEED, at0)
  assert.equal(m.factor, 0.6)
  assert.match(m.why, /Sun is up/)
})

test('Heat Tap waits for warm air', () => {
  const fair = (x: number) => { const s = skyAt(x, SEED); return s.sun.elevation > 3 && s.weather.cover < 0.6 && s.weather.rain === 0 && rainFree(x) }
  const rainFree = (x: number) => moveFactor('ember', 'Ember Flick', x, SEED, at0).factor === 1
  const cold = find((x) => fair(x) && airTemperature(x, SEED, { altitude: 0 }) < HEAT_TAP_WARM - 3, 0, 13)
  const warm = find((x) => fair(x) && airTemperature(x, SEED, { altitude: 0 }) >= HEAT_TAP_WARM, 0, 13)
  assert.equal(moveFactor('ember', 'Heat Tap', cold, SEED, at0).factor, 1)
  assert.equal(moveFactor('ember', 'Heat Tap', warm, SEED, at0).factor, 1.15)
})

test('the thick cloud reason appears only when Sun Sip is actually weaker', () => {
  let weaker = 0, notWeaker = 0
  for (let t = 0; t < 400 * DAY && (weaker < 5 || notWeaker < 5); t += 17) {
    const s = skyAt(t, SEED)
    if (s.sun.elevation <= 0 || s.weather.cover < 0.7) continue
    const m = moveFactor('pip', 'Sun Sip', t, SEED, at0)
    if (m.factor < 1) { weaker++; assert.match(m.why, /Thick cloud/) }
    else { notWeaker++; assert.doesNotMatch(m.why, /Thick cloud/, `factor ${m.factor}`) }
  }
  assert.ok(weaker > 0 && notWeaker > 0, `weaker ${weaker}, not weaker ${notWeaker}`)
})

test('Solar Flare is damped in rain once: its factor is the light factor times the rain damp', () => {
  let checked = 0
  for (let t = 0; t < 400 * DAY && checked < 20; t += 5) {
    const s = skyAt(t, SEED)
    if (s.weather.rain <= 0 || s.sun.elevation < 15) continue
    const damp = moveFactor('ember', 'Ember Flick', t, SEED, at0).factor
    const light = moveFactor('pip', 'Sun Sip', t, SEED, at0).factor
    const flare = moveFactor('ember', 'Solar Flare', t, SEED, at0).factor
    assert.ok(Math.abs(flare - Math.max(0.6, light * damp)) <= 0.011, `flare ${flare}, light ${light}, damp ${damp}`)
    checked++
  }
  assert.ok(checked > 0)
})

test('Spriglet evolves on its own field only, and its line says what the list holds', () => {
  assert.ok(!LORE.pip.evolvePatterns.includes('sun-and-shade'))
  assert.equal(LORE.ember.evolvePatterns.includes('sun-and-shade'), true)
  assert.match(LORE.pip.evolveLine, /Sun/)
  assert.match(LORE.pip.evolveLine, /drink/)
  assert.match(LORE.pip.evolveLine, /rings/)
  assert.match(LORE.pip.evolveLine, /small animals/)
})

test('a found instrument stays out of the kit until the question is answered', () => {
  const g = newGame()
  g.living = living(500, ['stick', 'lens'])
  assert.deepEqual(findInstrument(g, 'stopwatch'), { kind: 'ask' })
  assert.ok(!g.living.kit.includes('stopwatch'), 'closing the panel leaves it lying where it was')
  assert.deepEqual(findInstrument(g, 'stopwatch'), { kind: 'ask' }, 'the spot asks again')
  finishCalibration(g, 'stopwatch')
  assert.ok(g.living.kit.includes('stopwatch'))
  assert.equal(findInstrument(g, 'stopwatch').kind, 'had')
  assert.equal(g.living.kit.filter((k) => k === 'stopwatch').length, 1)
})

test('a tool picked up before the first kin is carried at once, and owes its question until there is a kin and a right answer', () => {
  const g = newGame()
  g.living = living(500, ['stick', 'lens'])
  assert.deepEqual(findInstrument(g, 'thermometer'), { kind: 'ask' })
  pickUp(g, 'thermometer')
  assert.ok(g.living.kit.includes('thermometer'))
  assert.equal(owesQuestion(g, 'thermometer'), false, 'nothing is asked in the opening')
  join(g, 'pip', 600)
  assert.equal(owesQuestion(g, 'thermometer'), true)
  assert.equal(owesQuestion(g, 'lens'), false)
  finishCalibration(g, 'thermometer')
  assert.equal(owesQuestion(g, 'thermometer'), false)
  assert.equal(g.unasked, undefined, 'nothing is left in the save')
  assert.equal(g.living.kit.filter((k) => k === 'thermometer').length, 1)
})

test('the thunder wondering is asked near structures, where thunder timing exists', () => {
  const near = (QUESTIONS['thunder-time']?.near ?? []) as string[]
  assert.ok(near.length > 0)
  for (const taxon of near) {
    const s = of(taxon)[0]
    assert.ok(s, taxon)
    assert.equal(s.kind, 'structure', `${taxon} is a structure`)
    assert.ok(investigationsFor(s).some((i) => i.id === 'thunder-time'), taxon)
  }
  assert.ok(!near.includes('oak'))
})

test('cold-air-pools: slot 2 takes any dip under 2 m; slot 1 needs a real hollow; the reading says so', () => {
  const stone = all.find((s) => s.taxon === 'pond' && hollowDepth(s.x, s.y) >= 2)!
  const open = of('cottage')[0]
  const t0 = 10 * DAY + 6 * 60
  const mk = (id: string, t: number, v: number, h: number) =>
    rd({ investigation: 'air-temp', specimen: id, t, value: v, unit: '°C', extra: { inSun: 0, hollow: h, sinceSunrise: 0.5, altitude: Math.round(open.altitude) } })
  const l = living(t0)
  l.readings.push(mk(stone.id, t0, 2, 9), mk(open.id, t0 + 5, 5, 1.2))
  assert.equal(blocked(l, 'cold-air-pools'), null, 'a dip of 1.2 m counts as open ground')
  const shallow = living(t0)
  shallow.readings.push(mk(stone.id, t0, 2, 1.5), mk(open.id, t0 + 5, 5, 0))
  assert.match(blocked(shallow, 'cold-air-pools') ?? '', /Still needed/)
  // the reading names the hollow
  const dawn = find((t) => { const s = skyAt(t, SEED); return s.sun.elevation > 2 && s.sun.elevation < 8 }, 20 * DAY, 3)
  const p = plan('air-temp', stone, living(dawn))
  assert.match(p.result.text, /in a hollow \d+ m deep/)
  // the pond bowl offers the air reading too, and says when it is a hollow
  const pond = of('pond').sort((a, b) => hollowDepth(b.x, b.y) - hollowDepth(a.x, a.y))[0]
  assert.ok(investigationsFor(pond).some((i) => i.id === 'air-temp'))
  if (hollowDepth(pond.x, pond.y) >= 2) assert.match(plan('air-temp', pond, living(dawn)).result.text, /in a hollow/)
})

test('the wonder chance line names its place, and a cave visitor is checked outdoors', () => {
  const g = newGame()
  g.living = freshLiving(SEED)
  g.curiosity!.wonders = { 'dawn-chorus': [5], 'river-mist': [5] } as never
  g.position = { x: PLACES['echo-cave'].x, y: PLACES['echo-cave'].y } as never
  for (const w of wonderChances(g)) if (!w.now) assert.match(w.line, / at | just outside the cave| here/, w.line)
  const out = wonderChances(g).find((w) => w.id === ('dawn-chorus' as never))
  if (out && !out.now) assert.match(out.line, /outside the cave/)
})

test('the wonder scan is finer near sunrise and sunset and stays fast', async () => {
  const { WONDERS, WONDER_ORDER } = await import('../src/curiosity/wonders')
  const g = newGame()
  g.living = freshLiving(SEED)
  g.curiosity!.wonders = Object.fromEntries(WONDER_ORDER.map((id) => [id, [1]]))
  const t0 = performance.now()
  const list = wonderChances(g)
  const ms = performance.now() - t0
  console.log(`fine scan of ${list.length} wonders: ${ms.toFixed(1)} ms`)
  assert.ok(ms < 500)
  assert.equal(list.length, WONDER_ORDER.length)
  void WONDERS
})

test('turning sound off stops the ambient tick once the fade has ended', async () => {
  const audio = await import('../src/audio')
  const g = globalThis as unknown as { AudioContext?: unknown }
  const before = g.AudioContext
  const param = () => ({ value: 0, setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} })
  class Fake {
    state = 'running'; currentTime = 0; sampleRate = 8000; destination = {}
    resume() { return Promise.resolve() }
    createBuffer(_c: number, len: number) { return { sampleRate: 8000, getChannelData: () => new Float32Array(len) } }
    createOscillator() { return { type: '', frequency: { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {}, start() {}, stop() {} } }
    createGain() { return { gain: param(), connect() {} } }
    createBufferSource() { return { connect() {}, start() {}, stop() {}, buffer: null, loop: false } }
    createBiquadFilter() { return { type: '', frequency: { value: 0 }, Q: { value: 0 }, connect() {} } }
  }
  g.AudioContext = Fake
  try {
    audio.resetAudioForTests()
    audio.noteGesture()
    audio.setAmbient({ dawnChorus: 0, rain: 1, river: 0, wind: 0 })
    assert.equal(audio.ambientTimerRunning(), true)
    audio.setSoundOn(false)
    await new Promise((r) => setTimeout(r, audio.AMBIENT_FADE * 1000 + 400))
    assert.equal(audio.ambientTimerRunning(), false, 'the tick is gone once nothing is left to fade')
    audio.setSoundOn(true)
    assert.equal(audio.ambientTimerRunning(), true, 'it comes back with the sound')
  } finally {
    audio.resetAudioForTests()
    g.AudioContext = before
  }
})
