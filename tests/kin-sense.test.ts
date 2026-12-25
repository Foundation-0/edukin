import assert from 'node:assert/strict'
import { test } from 'node:test'
import { aroundOf, calmSense, dewAt, senseOf, sunOn, type SenseWorld } from '../src/kin/sense'
import { valleyLies, valleyRocks, valleyWorld } from '../src/kin/sense-valley'
import { onBridge, bridges, river } from '../src/land'
import { airTemperature, dewPoint, skyAt, soilMoisture, waterTemperature } from '../src/living/almanac'
import { chargeOf, dryCharge, HALF_RH, stormNear, STORM_COMES } from '../src/physics/charge'
import { compassAt, LODESTONE, needleOff, needleStep, newNeedle, NEEDLE_HZ, swingAt } from '../src/physics/compass'
import { excessAt, forcingAt, replay, SURFACES, type Surface } from '../src/physics/heat'
import { bedExcess, bedOf, replayOf, SAND, surfaceC, TOUCH_K, waterK } from '../src/physics/surface'
import { BODY, H } from '../src/physics/units'
import { relativeHumidity } from '../src/play/porch'

const near = (v: number, want: number, by: number, what: string) =>
  assert.ok(Math.abs(v - want) <= by, `${what}: ${v}, wanted ${want} within ${by}`)
const DAY = 1440
const NOON = 172 * DAY + 780

// ---------- ground ----------

test('the ground is the air plus the very excess that makes the air rise', () => {
  for (const bed of ['grass', 'soil', 'rock'] as Surface[]) {
    assert.equal(surfaceC(bed, NOON, 7), airTemperature(NOON, 7, { altitude: 0 }) + excessAt(bed, NOON, 7))
    // The second copy of the budget, for sand, gives the numbers of the first for what both know.
    near(replayOf(SURFACES[bed], (m) => forcingAt(m, 7), NOON), replay(bed, (m) => forcingAt(m, 7), NOON), 1e-9, bed)
  }
  assert.equal(surfaceC('water', NOON + 0.7, 7), waterTemperature(NOON, 7))
  assert.equal(surfaceC('rock', NOON, 7, 3), 3 + excessAt('rock', NOON, 7))
})

test('on a clear summer day rock is the warmest, sand between soil and rock, grass the coolest; before dawn it is turned round', () => {
  let day = 160
  while (skyAt(day * DAY + 780, 7).weather.state !== 'clear' || skyAt(day * DAY + 1740, 7).weather.cover > 0.2) day++
  const at = (h: number) => (['grass', 'soil', 'sand', 'rock'] as const).map((b) => bedExcess(b, day * DAY + h * 60, 7))
  const noon = at(14)
  assert.ok(noon[3] > noon[2] && noon[2] > noon[0] && noon[3] > noon[1] && noon[0] > 0, noon.join(' '))
  for (const v of at(28)) assert.ok(v < 0, 'colder than the air at the end of the night')
  assert.ok(SAND.capacity > SURFACES.soil.capacity && SAND.capacity < SURFACES.rock.capacity)
})

test('each kind of ground is made of something, and rock takes heat faster than grass', () => {
  assert.deepEqual((['path', 'mud', 'rock', 'sand', 'water', 'grass', 'wall'] as const).map(bedOf), ['soil', 'soil', 'rock', 'sand', 'water', 'grass', 'grass'])
  assert.ok(TOUCH_K.rock > TOUCH_K.sand && TOUCH_K.sand > TOUCH_K.soil && TOUCH_K.soil > TOUCH_K.grass)
  assert.ok(waterK(0.6) > waterK(0) && waterK(0) > TOUCH_K.rock)
})

// ---------- compass ----------

test('the needle: 72 degrees at 1 m, 21 at 2 m, under 3 at 4 m, and north far away', () => {
  // By hand: atan 3 = 71.57, atan 3/8 = 20.56, atan 3/64 = 2.68.
  for (const [m, d] of [[1, 71.57], [2, 20.56], [4, 2.68]]) {
    near(swingAt(m), d, 0.01, `${m} m`)
    // West of the stone it swings east, to the stone, and east of it west.
    const w = compassAt(LODESTONE.x - m * BODY, LODESTONE.y),
      e = compassAt(LODESTONE.x + m * BODY, LODESTONE.y)
    near(w.swing, d, 0.01, 'west of it')
    near(e.swing, -d, 0.01, 'east of it')
    near(e.bearing, 360 - d, 0.01, 'bearing')
    near(w.metres, m, 1e-9, 'metres')
  }
  near(compassAt(-155, -61).swing, 0, 1.3, 'by the cottage, 5 m off')
  const s = compassAt(LODESTONE.x, LODESTONE.y + 60)
  near(s.swing, 0, 1e-9, 'due south the stone lies north, and nothing swings')
  near(s.pull, 4, 1e-9, 'but the needle is held four times as hard')
  assert.ok(Number.isFinite(compassAt(LODESTONE.x, LODESTONE.y).swing))
})

test('a needle let go swings at its own pace, quicker in a stronger field, and comes to rest whatever its owner does', () => {
  const beat = (pull: number) => {
    const n = newNeedle(4)
    let was = n.a,
      last = 0,
      first = 0,
      c = 0
    for (let i = 1; i < 600; i++) {
      needleStep(n, { bearing: 0, pull }, H)
      if (was > 0 && n.a <= 0) {
        last = i
        if (!c++) first = i
      }
      was = n.a
      if (Math.abs(n.a) < 1e-5 && Math.abs(n.v) < 1e-4) break
    }
    return ((c - 1) * 60) / (last - first)
  }
  // The drag slows it by sqrt(1 - zeta^2), 1.3 percent. Four times the pull, twice the pace.
  near(beat(1), NEEDLE_HZ * Math.sqrt(1 - 0.16 ** 2), 0.03, 'swings a second')
  near(beat(4), 2 * NEEDLE_HZ, 0.05, 'in four times the pull')
  const n = newNeedle(170)
  for (let i = 0; i < 60 * 12; i++) needleStep(n, compassAt(LODESTONE.x - 60, LODESTONE.y), H)
  near((n.a * 180) / Math.PI, 71.57, 0.1, 'at rest')
  near(needleOff(n, { bearing: 71.57 }), 0, 0.1, 'off')
})

// ---------- charge ----------

test('dry air lifts the wool and damp air lays it flat; the leak grows ten times for 12 percent', () => {
  assert.equal(dryCharge(HALF_RH), 0.5)
  // By hand: 38 percent, leak 0.1, 1 / 1.1 = 0.909. 62 percent, leak 10, 1 / 11 = 0.0909.
  near(dryCharge(38), 1 / 1.1, 1e-12, 'dry')
  near(dryCharge(62), 1 / 11, 1e-12, 'damp')
  assert.ok(dryCharge(95) < 0.001)
  assert.equal(chargeOf(95, 0.7), 0.7)
})

test('a storm is felt before it breaks, and only then', () => {
  let t = 0
  while (!skyAt(t, 7).weather.thunder) t++
  assert.equal(stormNear(t, 7), 1)
  near(stormNear(t - 5, 7), 1 - 5 / STORM_COMES, 1e-9, 'five minutes before')
  assert.equal(stormNear(t - STORM_COMES - 1, 7), 0)
})

// ---------- the whole ----------

const clock = { minute: NOON + 0.5, sim: 12 }
const W: SenseWorld = valleyWorld(7, clock)

test('a kin is told what the world is told, reading for reading', () => {
  const at = { x: -100, y: 40 },
    s = senseOf(W, at),
    m = NOON,
    sky = skyAt(m, 7),
    lies = valleyLies(at.x, at.y)
  assert.deepEqual(s.wind(0.6), W.fields.wind(at.x, at.y, 0.6))
  assert.deepEqual(s.wind(0.6, 5, -3), W.fields.wind(at.x + 5, at.y - 3, 0.6))
  assert.equal(s.rise(0.6), W.fields.rise(at.x, at.y, 0.6))
  assert.equal(s.airC, airTemperature(m, 7, lies))
  assert.equal(s.humidity, relativeHumidity(s.airC, s.dewPointC))
  assert.equal(s.ground.surfaceC, surfaceC(s.ground.bed, m, 7, s.airC))
  assert.equal(s.ground.soil, soilMoisture(m, 7))
  assert.deepEqual(s.compass, compassAt(at.x, at.y))
  assert.equal(s.moon.phase, sky.moon.phase)
  assert.equal(s.sun.bearing, sky.sun.azimuth)
  assert.equal(s.dayOfYear, 172)
  assert.deepEqual(senseOf(W, at).ground, s.ground, 'asked twice, the same')
})

test('wind is stronger at the ear of a grown one than of a young one', () => {
  const s = senseOf(W, { x: -100, y: 40 }),
    speed = (z: number) => Math.hypot(s.wind(z).x, s.wind(z).y)
  // ln(0.9 / 0.03) / ln(0.6 / 0.03) = 1.135.
  near(speed(0.9) / speed(0.6), 1.135, 0.001, 'ratio')
})

test('in the river there is water, on the bridge over it there is not, and on a rock there is rock', () => {
  const x = river(100),
    s = senseOf(W, { x, y: 100 })
  assert.equal(s.ground.bed, 'water')
  assert.ok(s.water.depth > 0.3 && s.water.flow.y > 0.3)
  assert.equal(s.ground.surfaceC, s.water.tempC)
  const b = { x: river(bridges[1]), y: bridges[1] }
  assert.ok(onBridge(b.x, b.y))
  const p = senseOf(W, { ...b, on: 'plank' })
  assert.equal(p.water.depth, 0)
  assert.equal(p.ground.bed, 'soil')
  const rock = valleyRocks()[3],
    r = senseOf(W, { x: rock.x, y: rock.y, on: 'rock' })
  assert.equal(r.ground.bed, 'rock')
  assert.equal(r.ground.surfaceC, surfaceC('rock', NOON, 7, r.airC))
})

test('dew: with the morning rule of the world after sunrise, settling before it, none by day', () => {
  let dewy = 0
  for (let d = 0; d < 120; d++) {
    const rise = d * DAY + Math.round(skyAt(d * DAY, 7).sunrise * 60),
      wet = airTemperature(rise, 7, { altitude: 0 }) - dewPoint(rise, 7) < 1.5
    if (wet) dewy++
    assert.equal(dewAt(rise + 5, 7) > 0.9, wet, `day ${d}`)
    assert.equal(dewAt(d * DAY + 780, 7), 0)
    if (wet) assert.ok(dewAt(rise - 60, 7) > dewAt(rise - 180, 7))
  }
  assert.ok(dewy > 60 && dewy < 100, `${dewy} of 120 mornings`)
})

test('every reading is a number and in its range, all year and all over', () => {
  for (let k = 0; k < 500; k++) {
    clock.minute = k * 1051.3
    clock.sim = k * 17
    const s = senseOf(W, { x: -900 + ((k * 137) % 1800), y: -800 + ((k * 211) % 1500) })
    for (const v of [s.charge, s.dew, s.cover, s.ground.wet, s.ground.soil, s.sun.lit, s.sun.day, s.moon.lit, s.storm])
      assert.ok(v >= 0 && v <= 1, String(v))
    assert.ok(s.humidity > 20 && s.humidity <= 100 && s.dewPointC <= s.airC)
    assert.ok(s.ground.surfaceC > -12 && s.ground.surfaceC < 48, String(s.ground.surfaceC))
    assert.ok(s.sun.beam >= 0 && s.sun.beam < 910)
    assert.ok(s.rain >= 0 && s.rainLately >= 0)
    for (const v of Object.values(aroundOf(s))) assert.ok(Number.isFinite(v))
    if (s.sun.height <= 0) assert.equal(s.sun.beam, 0)
  }
  clock.minute = NOON + 0.5
})

test('a portrait has a calm noon, and any one reading can be changed', () => {
  const s = calmSense({ humidity: 30, ground: { soil: 0.1 }, moon: { phase: 0.6 } })
  assert.equal(s.humidity, 30)
  assert.equal(s.ground.soil, 0.1)
  assert.equal(s.ground.bed, 'grass')
  assert.equal(s.moon.phase, 0.6)
  assert.deepEqual(Object.keys(calmSense()).sort(), Object.keys(senseOf(W, { x: 0, y: 0 })).sort())
  near(calmSense().humidity, relativeHumidity(17, 8.5), 1, 'humidity fits its temperatures')
  near(calmSense().charge, dryCharge(calmSense().humidity), 0.1, 'charge')
})

test('eight kin ask at next to no cost', () => {
  senseOf(W, { x: 0, y: 0 })
  const t0 = process.hrtime.bigint()
  for (let i = 0; i < 8000; i++) {
    clock.sim += H
    clock.minute += H
    senseOf(W, { x: -100 + (i % 60), y: 0 }).wind(0.6)
  }
  const us = Number(process.hrtime.bigint() - t0) / 8e6
  assert.ok(us < 60, `${us} microseconds`)
})

test('two valleys are not one: with another seed the weather is another, also in the same minute', () => {
  const clock = { minute: NOON, sim: 0 }
  const [a, b] = [valleyWorld(7, clock), valleyWorld(8, clock)]
  const at = { x: -100, y: 40 }
  const read = (w: SenseWorld) => {
    const s = senseOf(w, at)
    return [s.rainWeek, s.ground.soil, s.dew, s.sun.beam, s.cover, s.breeze]
  }
  const first = read(a)
  assert.notDeepEqual(read(b), first)
  assert.deepEqual(read(a), first)
})

test('cloud and shade are in the light once: the ready numbers are what the ground gets', () => {
  let cloudy = 0
  for (let day = 150; day < 200; day++) {
    const clock = { minute: day * DAY + 720, sim: 0 }
    const w = valleyWorld(7, clock)
    const s = senseOf(w, { x: -100, y: 40 })
    const sky = skyAt(clock.minute, 7)
    if (!sky.sunny) continue
    const flat = forcingAt(clock.minute, 7).sun
    near(s.sun.flat, flat, 1e-9, 'in the open')
    // The same light on a face that lies level: whoever works it out from the beam gets what the ground gets.
    near(sunOn(s, 0, 0, 1), flat, flat * 0.02 + 1, 'the beam on a level face')
    if (sky.weather.cover > 0.25) cloudy++
    const deep = senseOf({ ...w, minute: clock.minute, fields: w.fields, seed: 7, sunAt: () => 0 }, { x: -100, y: 40 })
    assert.equal(sunOn(deep, 0, 0, 1), 0, 'no beam in the shade')
    assert.ok(deep.sun.flat > flat * 0.17 && deep.sun.flat <= flat, 'but some light from the sky')
  }
  assert.ok(cloudy > 3, `${cloudy} days with some cloud`)
  // The slanting faces: the south side of a stone at noon gets more than its top in winter, the north side none.
  const low = calmSense({ sun: { bearing: 180, height: 20, beam: 500 } })
  assert.ok(sunOn(low, 0, 1, 0) > sunOn(low, 0, 0, 1) * 2)
  assert.equal(sunOn(low, 0, -1, 0), 0)
  assert.equal(sunOn(calmSense({ sun: { bearing: 90, height: 5, beam: 500 } }), -1, 0, 0), 0)
  assert.equal(sunOn(calmSense({ sun: { height: -5, beam: 500 } }), 0, 0, 1), 0)
})
