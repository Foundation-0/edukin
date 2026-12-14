import test from 'node:test'
import assert from 'node:assert/strict'
import { newGame } from '../src/game'
import { BOUNDS, LANDMARKS, PLACES, heightAt, placeAt } from '../src/curiosity/geography'
import { trailDistance, specimensOf, hollowDepth, onTrail } from '../src/living/specimens'
import { Trails, water } from '../src/land'
import { INSTRUMENT_SPOTS, foundInstrument, instruments } from '../src/living/kit'
import { freshLiving, NEW_GAME_START } from '../src/living/state'
import { availability, plan, record } from '../src/living/investigations'
import { progress } from '../src/living/patterns'
import { coldPool, nextTime, skyAt, thunderAt, waterTemperature } from '../src/living/almanac'
import { DAY } from '../src/living/types'
import type { InstrumentId, InvestigationId, Living, Reading, Specimen } from '../src/living/types'

const all = specimensOf('valley')
const of = (t: string) => all.filter((s) => s.taxon === t)
const SEED = 7
const KIT: InstrumentId[] = [
  'stick', 'lens', 'thermometer', 'stopwatch', 'compass', 'borer', 'scratch', 'dropper', 'tally', 'almanac', 'lantern', 'net',
]
const at = (t: number): Living => {
  const l = freshLiving(SEED)
  l.t = t
  l.kit = [...KIT]
  return l
}
const firstTime = (id: InvestigationId, s: Specimen, from = NEW_GAME_START, days = 400, seed = SEED) => {
  for (let t = from; t < from + days * DAY; t += 5) {
    const l = at(t)
    l.seed = seed
    if (availability(id, s, l).ok) return l
  }
  throw new Error(`${id} never available`)
}
const params = (p: ReturnType<typeof plan>) => p.steps[0].scene.params

// ---------- the wider valley ----------

test('wider valley: the named features sit where the geography says', () => {
  const hollow = all.find((s) => s.feature === 'hollow')!
  assert.deepEqual([hollow.x, hollow.y], [LANDMARKS.hollowOak.x, LANDMARKS.hollowOak.y])
  assert.equal(hollow.taxon, 'oak')
  const scar = all.find((s) => s.feature === 'scar')!
  assert.deepEqual([scar.x, scar.y], [LANDMARKS.scarredOak.x, LANDMARKS.scarredOak.y])
  const lode = of('magnetite')[0]
  assert.deepEqual([lode.x, lode.y], [LANDMARKS.lodestone.x, LANDMARKS.lodestone.y])
  const geode = all.find((s) => s.feature === 'geode')!
  assert.equal(geode.taxon, 'quartz')
  const drip = all.filter((s) => s.feature === 'stalactite')
  assert.equal(drip.length, 1)
  assert.equal(placeAt(drip[0]), 'echo-cave')
  assert.equal(drip[0].taxon, 'flowstone')
  assert.equal(placeAt(of('waterwheel')[0]), 'old-mill')
  assert.equal(placeAt(of('waterfall')[0]), 'waterfall')
  assert.ok(Math.hypot(of('steppingstones')[0].x - LANDMARKS.steppingStones.x, of('steppingstones')[0].y - LANDMARKS.steppingStones.y) < 1)
})

test('wider valley: rocks follow the ground, the bog has none, and specimens keep clear', () => {
  for (const s of of('granite').filter((r) => Math.abs(r.x) >= 620 || Math.abs(r.y) >= 468)) {
    assert.ok(['starfall-ridge', 'ridge-summit', 'waterfall'].includes(placeAt(s)) || heightAt(s.x, s.y) > 100, s.id)
  }
  for (const s of all.filter((r) => r.kind === 'rock')) {
    const q = ((s.x - LANDMARKS.bog.x) / LANDMARKS.bog.rx) ** 2 + ((s.y - LANDMARKS.bog.y) / LANDMARKS.bog.ry) ** 2
    assert.ok(q > 1, `${s.id} lies in the bog`)
  }
  for (const s of of('flowstone')) assert.equal(placeAt(s), 'echo-cave')
  for (const s of all.filter((r) => r.kind === 'rock' && placeAt(r) === 'heath')) assert.equal(s.taxon, 'sandstone')
  for (const s of all.filter((r) => r.kind === 'rock' && placeAt(r) === 'old-mill')) assert.equal(s.taxon, 'basalt')
  // new specimens beyond the first valley: inside the bounds, out of the water, off the trails
  const far = all.filter((s) => (Math.abs(s.x) >= 620 || Math.abs(s.y) >= 468) && s.kind !== 'water' && s.taxon !== 'waterlily')
  assert.ok(far.length > 800, `${far.length} specimens in the wider valley`)
  for (const s of far) {
    assert.ok(Math.abs(s.x) < BOUNDS.halfW && Math.abs(s.y) < BOUNDS.halfH, s.id)
    if (['waterwheel', 'millstone', 'deadlog', 'steppingstones', 'signpost'].includes(s.taxon)) continue
    assert.ok(!water(s.x, s.y), `${s.id} in water`)
  }
  assert.ok(trailDistance(0, 0) < 1)
  assert.ok(onTrail(0, 0))
})

test('wider valley: old ids are unchanged and the new zones have their plants', () => {
  assert.equal(all[0].id, 'valley:tree:1')
  assert.ok(of('beech').length > 0 && of('bluebell').every((s) => placeAt(s) === 'old-wood'))
  for (const s of of('waterlily')) assert.equal(placeAt(s), 'reed-pond')
  assert.ok(of('champignon').length >= 2)
  assert.ok(of('deadlog').some((s) => placeAt(s) === 'old-wood'))
  assert.ok(of('heather').length > 20 && of('sundew').length > 0)
})

test('wider valley loads fast enough', () => {
  const t0 = performance.now()
  specimensOf('valley')
  assert.ok(performance.now() - t0 < 1500)
})

test('hollowDepth: deep in the pond bowl and the gorge, none on the open meadow or the summit', () => {
  const p = PLACES['reed-pond']
  assert.ok(hollowDepth(p.x, p.y) >= 5)
  assert.ok(hollowDepth(p.x + p.rx * 2, p.y) < hollowDepth(p.x, p.y))
  assert.ok(hollowDepth(0, 0) < 1)
  assert.equal(hollowDepth(LANDMARKS.summit.x, LANDMARKS.summit.y), 0)
})

// ---------- sky ----------

test('thunderAt: a flash and a bang in a storm, 3 seconds to the kilometre, nothing in fair weather', () => {
  let storms = 0
  for (let t = 0; t < 365 * DAY; t += 7) {
    const h = thunderAt(t, SEED)
    if (!h) continue
    storms++
    assert.ok(h.flash >= t && h.flash < t + 40)
    assert.ok(h.seconds >= 3 && h.seconds <= 25.5, `${h.seconds}`)
    assert.equal(h.seconds % 1.5, 0)
    assert.deepEqual(thunderAt(t, SEED), h)
  }
  assert.ok(storms > 20, `${storms} storm samples`)
  const fair = Array.from({ length: 400 }, (_, i) => i * 31).find((t) => !thunderAt(t, SEED))
  assert.ok(fair !== undefined)
})

test('coldPool: only on a clear, still dawn, only in a hollow, and never more than 3.5 C', () => {
  let some = 0
  for (let t = 100 * DAY; t < 200 * DAY; t += 15) {
    const sky = skyAt(t, SEED)
    assert.equal(coldPool(sky, 0), 0)
    const c = coldPool(sky, 20)
    assert.ok(c >= 0 && c <= 3.5)
    if (c > 0) {
      some++
      assert.ok(sky.weather.cover < 0.35 && sky.weather.windSpeed < 3)
      assert.ok(coldPool(sky, 2) <= c)
    }
  }
  assert.ok(some > 0)
})

// ---------- instruments found in the world ----------

test('instrument spots lie inside the bounds and in the place they name', () => {
  for (const [id, spot] of Object.entries(INSTRUMENT_SPOTS)) {
    assert.ok(Math.abs(spot.x) < BOUNDS.halfW && Math.abs(spot.y) < BOUNDS.halfH, id)
    assert.equal(placeAt(spot), spot.place, id)
    assert.ok(spot.look.length > 10 && !spot.look.includes('—'), id)
  }
  assert.ok(INSTRUMENT_SPOTS.lantern && INSTRUMENT_SPOTS.net && INSTRUMENT_SPOTS.compass)
})

test('the tally counter sits off the path, in view of the start, clear of specimens and other instruments', () => {
  const tally = INSTRUMENT_SPOTS.tally!
  const start = { x: 0, y: 0 }
  const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
  assert.ok(new Trails([]).walkable(tally.x, tally.y))
  assert.ok(d(tally, start) <= 45, 'plainly visible from the start')
  assert.ok(trailDistance(tally.x, tally.y) >= 12, 'a few tiles off the path')
  assert.ok(!water(tally.x, tally.y))
  for (const s of all) assert.ok(d(s, tally) >= 30, `clear of ${s.taxon}`)
  for (const [id, spot] of Object.entries(INSTRUMENT_SPOTS))
    if (id !== 'tally') assert.ok(d(spot, tally) >= 30, `clear of ${id}`)
})

test('foundInstrument adds to the kit once; the almanac waits for the first dusk', () => {
  const g = newGame()
  g.living = freshLiving(3)
  assert.equal(g.living.t, NEW_GAME_START)
  assert.equal(foundInstrument(g, 'compass').ok, true)
  assert.ok(g.living.kit.includes('compass'))
  const again = foundInstrument(g, 'compass')
  assert.equal(again.ok, true)
  assert.equal(g.living.kit.filter((k) => k === 'compass').length, 1)
  const early = foundInstrument(g, 'almanac')
  assert.equal(early.ok, false)
  assert.ok(!g.living.kit.includes('almanac'))
  g.living.t = nextTime(NEW_GAME_START, 3, 'dusk')
  assert.equal(foundInstrument(g, 'almanac').ok, true)
  assert.ok(g.living.kit.includes('almanac'))
  for (const id of ['lantern', 'net'] as const) {
    assert.ok(instruments[id].calibration.choices.length === 3)
    assert.match(instruments[id].earnedBy, /\w/)
  }
})

// ---------- the new investigations ----------

test('thunder-time: the gap is 3 seconds a kilometre and the scene carries gap, delay and dark', () => {
  const house = of('cottage')[0]
  const l = firstTime('thunder-time', house)
  const hit = thunderAt(l.t, SEED)!
  const p = plan('thunder-time', house, l)
  const sc = params(p)
  assert.equal(sc.gap, hit.seconds)
  assert.equal(sc.delay, 2.5)
  assert.ok(typeof sc.dark === 'number' && sc.dark >= 0 && sc.dark <= 1)
  assert.equal(p.steps[0].type, 'timing')
  const calc = p.steps[1]
  assert.ok(calc.type === 'calc' && Math.abs(calc.truth - hit.seconds / 3) < 1e-9)
  assert.match(p.meaning, /tree/i)
  assert.equal(p.result.unit, 'km')
  // no storm, no investigation; and never under a tree
  assert.equal(availability('thunder-time', house, at(NEW_GAME_START)).ok, thunderAt(NEW_GAME_START, SEED) !== null)
  assert.equal(availability('thunder-time', of('oak')[0], l).ok, false)
})

test('compass-swing: a dipole falls off with the cube of distance, so the swing at 2 m is about 1/8', () => {
  const rock = of('magnetite')[0]
  const l = firstTime('compass-swing', rock)
  const p = plan('compass-swing', rock, l)
  const near = Number(p.steps[0].scene.params.deflection),
    far = Number(p.steps[1].scene.params.deflection)
  const ratio = Math.tan((near * Math.PI) / 180) / Math.tan((far * Math.PI) / 180)
  assert.ok(Math.abs(ratio - 8) < 0.4, `ratio ${ratio}`)
  assert.ok(near > 55 && near < 85 && far > 5 && far < 35)
  assert.equal(p.steps.length, 3)
  const a = p.steps[0].scene.params,
    b = p.steps[1].scene.params
  assert.deepEqual([a.distance, b.distance], [100, 200])
  assert.equal(a.deflection, near)
  assert.equal(b.deflection, far)
  assert.ok(typeof a.division === 'number')
  // other rocks are not magnetic
})

test('wheel-turns: turns in 30 s follow the river, one tap a turn', () => {
  const wheel = of('waterwheel')[0]
  const l = firstTime('wheel-turns', wheel)
  const p = plan('wheel-turns', wheel, l)
  const sc = params(p)
  assert.equal(sc.seconds, 30)
  assert.equal(sc.turns, p.result.value)
  assert.ok(Number(sc.flow) >= 0 && Number(sc.flow) <= 1)
  const st = p.steps[0]
  assert.ok(st.type === 'count' && st.truth === sc.turns)
  assert.ok(typeof p.result.extra!.rain48 === 'number')
  assert.ok(Number(sc.turns) >= 2 && Number(sc.turns) <= 10)
})

test('log-count: more woodlice on the damp side, and the scene carries lice and beetles for both sides', () => {
  const log = of('deadlog')[0]
  const l = firstTime('log-count', log)
  const p = plan('log-count', log, l)
  assert.equal(p.steps.length, 2)
  const sc = params(p)
  for (const k of ['liceDamp', 'liceDry', 'beetlesDamp', 'beetlesDry'])
    assert.ok(typeof sc[k] === 'number', k)
  assert.ok(Number(p.result.extra!.damp) > Number(p.result.extra!.dry))
  const [a, b] = [p.steps[0], p.steps[1]]
  assert.ok(a.type === 'count' && b.type === 'count')
  assert.equal(a.type === 'count' && a.truth, p.result.extra!.damp)
  assert.equal(b.type === 'count' && b.truth, p.result.extra!.dry)
  assert.equal(sc.view, 'damp')
  assert.equal(p.steps[1].scene.params.view, 'dry')
})

test('pond-dip: tadpoles only in April to June, newts in spring and summer, spawn in March', () => {
  const pond = of('pond')[0]
  const day = (d: number) => {
    const l = firstTime('pond-dip', pond, d * DAY, 40)
    return plan('pond-dip', pond, l)
  }
  const june = day(150)
  assert.ok(Number(june.steps[1].type === 'count' && june.steps[1].truth) > 0)
  assert.ok(Number(params(june).tadpoles) > 0)
  assert.equal(june.result.extra!.stage, 'tadpoles')
  const winter = day(10)
  assert.equal(params(winter).tadpoles, 0)
  assert.equal(winter.result.extra!.stage, 'none')
  const march = day(70)
  assert.equal(march.result.extra!.stage, 'frogspawn')
  const sc = params(june)
  for (const k of ['tadpoles', 'snails', 'nymphs', 'beetles', 'shrimp', 'newts', 'weed'])
    assert.ok(typeof sc[k] === 'number', k)
  assert.equal(sc.count, 'all')
  const total = ['tadpoles', 'snails', 'nymphs', 'beetles', 'shrimp', 'newts'].reduce((n, k) => n + Number(sc[k]), 0)
  assert.equal(june.result.value, total)
  const choice = june.steps[2]
  assert.ok(choice.type === 'choice' && /Tadpoles/.test(choice.choices[choice.answer]))
  assert.ok(waterTemperature(150 * DAY, SEED) > 0)
})

test('moss-squeeze: sphagnum holds 17 to 23 times its dry weight and the moss is named by the test', () => {
  const moss = of('sphagnum')[0]
  const l = firstTime('moss-squeeze', moss)
  const p = plan('moss-squeeze', moss, l)
  const sc = params(p)
  const grams = Number(p.result.extra!.grams),
    ml = Number(sc.ml)
  assert.equal(ml, p.result.extra!.ml)
  assert.ok(ml / grams >= 16 && ml / grams <= 24, `${ml / grams}`)
  assert.ok(grams >= 4 && grams <= 8)
  assert.equal(sc.jugMax, 250)
  assert.equal(sc.division, 10)
  assert.equal(sc.grams, grams)
  assert.equal(p.identifies, true)
  assert.ok(ml <= 250)
  assert.match(p.result.unit, /dry weight/)
})

test('drip-time: the drip interval follows the soil, the lantern is in the scene, 4 to 20 s', () => {
  const stal = all.find((s) => s.feature === 'stalactite')!
  const l = firstTime('drip-time', stal)
  const p = plan('drip-time', stal, l)
  const sc = params(p)
  assert.ok(Number(sc.interval) >= 4 && Number(sc.interval) <= 20)
  assert.equal(sc.lantern, 1)
  assert.equal(p.steps[0].type, 'timing')
  const dry = at(NEW_GAME_START + 300 * DAY)
  assert.ok(typeof plan('drip-time', stal, dry).steps[0].scene.params.interval === 'number')
  // a stalactite grows about a centimetre in a hundred years: the answer must say so
  const growth = p.steps[2]
  assert.ok(growth.type === 'choice' && /centimetre/i.test(growth.choices[growth.answer]))
  // flowstone elsewhere has no stalactite to time
  assert.equal(availability('drip-time', of('flowstone').find((s) => !s.feature)!, l).ok, false)
})

test('the old investigations also work on the new taxa', () => {
  const l = firstTime('rock-look', of('magnetite')[0])
  const look = plan('rock-look', of('magnetite')[0], l)
  assert.match(look.meaning, /compass/i)
  const acid = (id: string) => plan('rock-acid', of(id)[0], firstTime('rock-acid', of(id)[0]))
  assert.match(acid('flowstone').result.text, /fizz/i)
  assert.doesNotMatch(acid('magnetite').result.text, /^Fizzes/i)
  for (const id of ['beech', 'holly']) assert.equal(plan('tree-leaf', of(id)[0], firstTime('tree-leaf', of(id)[0], 150 * DAY, 120)).investigation, 'tree-leaf')
  for (const id of ['bluebell', 'sundew', 'reed'])
    assert.ok(plan('flower-look', of(id)[0], firstTime('flower-look', of(id)[0], 60 * DAY, 300)).steps.length >= 3)
  const fp = plan('fungus-look', of('champignon')[0], firstTime('fungus-look', of('champignon')[0], 150 * DAY, 200))
  assert.equal(fp.steps[0].scene.params.underside, 'gills')
  assert.ok(Number(fp.steps[0].scene.params.count) > 0 && Number(fp.steps[0].scene.params.diameter) > 0)
})

test('stone-sight at night sights the Moon: extra.moon is 1 and the phase is kept', () => {
  const centre = all.find((s) => s.taxon === 'standingstone')!
  let l: Living | null = null
  for (let t = NEW_GAME_START; t < NEW_GAME_START + 120 * DAY && !l; t += 20) {
    const sky = skyAt(t, SEED)
    const c = at(t)
    if (!sky.daylight && sky.moon.elevation > 5 && availability('stone-sight', centre, c).ok) l = c
  }
  assert.ok(l, 'a night with the Moon over the stones')
  const sky = skyAt(l!.t, SEED)
  const p = plan('stone-sight', centre, l!)
  assert.equal(p.result.extra!.moon, 1)
  const phase = Number(p.result.extra!.phase)
  assert.ok(phase >= 0 && phase <= 1)
  assert.ok(Math.abs(phase - sky.moon.phase) < 0.01)
  assert.equal(params(p).body, 'moon')
  const r = record(l!, p, 'exact')
  assert.equal(r.extra!.moon, 1)
  // daytime sightings stay Sun sightings
  const day = firstTime('stone-sight', centre)
  if (skyAt(day.t, SEED).daylight) assert.ok(plan('stone-sight', centre, day).result.extra!.moon === undefined)
})

// ---------- pattern fairness ----------

let n = 1000
const rd = (over: Partial<Reading> & Pick<Reading, 'investigation' | 'specimen' | 't'>): Reading => ({
  n: n++, taxon: 'oak', region: 'valley', value: 0, unit: '', grade: 'exact', ...over,
})
const blocked = (l: Living, id: string) => progress(l).find((p) => p.pattern.id === id)!.blocked

test('thunder-distance: two storms an hour apart, one near and one far', () => {
  const house = of('cottage')[0]
  const mk = (t: number, km: number) => rd({ investigation: 'thunder-time', specimen: house.id, t, value: km, unit: 'km' })
  const l = freshLiving(SEED)
  l.readings.push(mk(100, 2), mk(130, 6))
  assert.match(blocked(l, 'thunder-distance') ?? '', /hour/)
  const ok = freshLiving(SEED)
  ok.readings.push(mk(100, 2), mk(400, 6))
  assert.equal(blocked(ok, 'thunder-distance'), null)
  const same = freshLiving(SEED)
  same.readings.push(mk(100, 6), mk(400, 7))
  assert.ok(blocked(same, 'thunder-distance'))
})

test('cold-air-pools: same dawn, within 30 minutes, hollow colder, open ground no lower', () => {
  const hollow = all.find((s) => s.taxon === 'standingstone' && hollowDepth(s.x, s.y) >= 2)!,
    open = of('cottage')[0]
  const t0 = 10 * DAY + 6 * 60
  const mk = (s: Specimen, t: number, v: number, h: number) =>
    rd({ investigation: 'air-temp', specimen: s.id, t, value: v, unit: '°C', extra: { inSun: 0, hollow: h, sinceSunrise: 0.5, altitude: Math.round(s.altitude) } })
  const good = freshLiving(SEED)
  good.readings.push(mk(hollow, t0, 2, hollowDepth(hollow.x, hollow.y)), mk(open, t0 + 10, 5, 0))
  assert.equal(blocked(good, 'cold-air-pools'), null)
  const warm = freshLiving(SEED)
  warm.readings.push(mk(hollow, t0, 5, 20), mk(open, t0 + 10, 5, 0))
  assert.match(blocked(warm, 'cold-air-pools') ?? '', /not colder/)
  const late = freshLiving(SEED)
  late.readings.push(mk(hollow, t0, 2, 20), mk(open, t0 + 90, 5, 0))
  assert.ok(blocked(late, 'cold-air-pools'))
})

test('cooler-ridge: a low reading in a hollow does not count, and the summit must be above 150 m', () => {
  const cottage = of('cottage')[0],
    post = all.find((s) => s.taxon === 'signpost' && s.altitude > 150)!
  const mk = (s: Specimen, v: number, h: number, alt: number) =>
    rd({ investigation: 'air-temp', specimen: s.id, t: 50 * DAY + 600, value: v, unit: '°C', extra: { inSun: 0, hollow: h, altitude: alt } })
  const ok = freshLiving(SEED)
  ok.readings.push(mk(cottage, 12, 0, 0), mk(post, 11, 0, Math.round(post.altitude)))
  assert.equal(blocked(ok, 'cooler-ridge'), null)
  const pooled = freshLiving(SEED)
  pooled.readings.push(mk(cottage, 12, 5, 0), mk(post, 11, 0, Math.round(post.altitude)))
  assert.ok(blocked(pooled, 'cooler-ridge'))
  const low = freshLiving(SEED)
  low.readings.push(mk(cottage, 12, 0, 0), mk(cottage, 11, 0, 100))
  assert.ok(blocked(low, 'cooler-ridge'))
})

test('damp-and-dark: two days, each with more animals on the damp side', () => {
  const log = of('deadlog')[0]
  const mk = (t: number, damp: number, dry: number) =>
    rd({ investigation: 'log-count', specimen: log.id, t, value: damp, unit: 'animals', extra: { damp, dry } })
  const ok = freshLiving(SEED)
  ok.readings.push(mk(10 * DAY + 600, 12, 3), mk(12 * DAY + 600, 10, 4))
  assert.equal(blocked(ok, 'damp-and-dark'), null)
  const same = freshLiving(SEED)
  same.readings.push(mk(10 * DAY + 600, 12, 3), mk(10 * DAY + 700, 10, 4))
  assert.match(blocked(same, 'damp-and-dark') ?? '', /different days/)
  const wrong = freshLiving(SEED)
  wrong.readings.push(mk(10 * DAY, 3, 12), mk(12 * DAY, 4, 10))
  assert.ok(blocked(wrong, 'damp-and-dark'))
})

test('wheel-and-rain: one wheel, a dry spell and a wet one, faster when wet', () => {
  const [w, other] = [of('waterwheel')[0], of('millstone')[0]]
  const mk = (s: Specimen, t: number, turns: number, rain: number) =>
    rd({ investigation: 'wheel-turns', specimen: s.id, t, value: turns, unit: 'turns', extra: { rain48: rain } })
  const ok = freshLiving(SEED)
  ok.readings.push(mk(w, 100, 3, 0.5), mk(w, 5000, 6, 14))
  assert.equal(blocked(ok, 'wheel-and-rain'), null)
  const slower = freshLiving(SEED)
  slower.readings.push(mk(w, 100, 6, 0.5), mk(w, 5000, 3, 14))
  assert.ok(blocked(slower, 'wheel-and-rain'))
  const mixed = freshLiving(SEED)
  mixed.readings.push(mk(w, 100, 3, 0.5), mk(other, 5000, 6, 14))
  assert.ok(blocked(mixed, 'wheel-and-rain'))
})

test('the fairy ring lies in open meadow grass, clear of specimens, the start and instruments', async () => {
  const { WONDER_ANCHORS } = await import('../src/curiosity/worldlayer')
  const ring = WONDER_ANCHORS['fairy-ring']!
  const d = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y)
  assert.ok(new Trails([]).walkable(ring.x, ring.y))
  assert.equal(placeAt(ring), 'sunleaf-meadow')
  assert.ok(!water(ring.x, ring.y))
  assert.ok(d(ring, { x: 0, y: 0 }) > 60, 'something to find, not at the start')
  for (const s of all) assert.ok(d(s, ring) >= 40, `clear of ${s.taxon}`)
  for (const [id, spot] of Object.entries(INSTRUMENT_SPOTS)) assert.ok(d(spot, ring) >= 40, `clear of ${id}`)
})
