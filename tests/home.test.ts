import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ids, type Id } from '../src/game'
import { Trails, blocked, distance, home, type Point } from '../src/land'
import { airTemperature, dewPoint, rainSince, skyAt } from '../src/living/almanac'
import { specimenBlocks, specimensOf } from '../src/living/specimens'
import { BANNED } from '../src/physics/say'
import { H } from '../src/physics/units'
import {
  BARREL,
  HOME_IN,
  HOME_OUT,
  HOME_PACE,
  HOME_WAIT,
  JOINED,
  VANE_WAIT,
  atHome,
  barrelBlocks,
  freshHoming,
  freshVane,
  homeSpots,
  homerAt,
  homerLook,
  housed,
  houseShade,
  settle,
  stepHomer,
  stepVane,
  strokeAtHome,
  type HomeSky,
  type HomeSpot,
  type HomeWorld,
  type Homer,
} from '../src/play/homestead'
import {
  KEPT_KIN,
  KEPT_MAX,
  STEP_AT,
  STEP_R,
  bringsHome,
  coneBlocks,
  coneOpen,
  humid,
  keep,
  nightLine,
  nightOf,
  onStep,
  putDownAt,
  relativeHumidity,
  restorePorch,
  unkeep,
  type Homeward,
  type Kept,
} from '../src/play/porch'

// Home as rules alone (src/play/porch.ts, src/play/homestead.ts): no screen, but the real map and the real almanac.

const DAY = 1440
const blocks = specimenBlocks('valley')
const free = (x: number, y: number) => !blocked(x, y, blocks)
const seconds = (s: number) => Math.round(s / H)

// ---------- the step ----------

const thing = (i: number, o: Partial<Kept> = {}): Kept => ({ k: 'cone', x: STEP_AT.x + (i % 8) * 4, y: STEP_AT.y + 4 * Math.floor(i / 8), t: i, ...o })

test('what the child puts down on the step stays, and what lies farther off does not', () => {
  const list: Kept[] = []
  assert.equal(keep(list, { k: 'pebble', x: -171, y: -45, t: 5 }), true)
  assert.equal(keep(list, { k: 'pebble', x: -171 + STEP_R + 1, y: -45, t: 6 }), false)
  assert.equal(keep(list, { k: 'pebble', x: NaN, y: -45, t: 6 }), false)
  assert.equal(keep(list, { k: 'pebble', x: -171, y: -45, t: NaN }), false)
  assert.deepEqual(list, [{ k: 'pebble', x: -171, y: -45, t: 5 }])
})

test('a full step gives up the oldest thing a friend brought, and never one of the child', () => {
  const list: Kept[] = []
  // The friend's things are neither first nor in order, so the oldest has to be looked for.
  for (let i = 0; i < KEPT_MAX; i++) assert.ok(keep(list, thing(i, i === 5 ? { by: 'kin', t: 90 } : i === 9 ? { by: 'kin', t: 40 } : {})))
  assert.equal(KEPT_MAX, 24)
  assert.equal(keep(list, thing(30)), true)
  assert.equal(list.length, KEPT_MAX)
  assert.deepEqual(list.filter((q) => q.by).map((q) => q.t), [90])
  assert.equal(keep(list, thing(31)), true)
  // Now all are the child's own.
  const before = structuredClone(list)
  assert.equal(keep(list, thing(32)), false)
  assert.equal(keep(list, thing(33, { by: 'kin' })), false)
  assert.deepEqual(list, before)
})

test('friends bring seven things at most', () => {
  const list: Kept[] = []
  for (let i = 0; i < 9; i++) keep(list, thing(i, { by: 'kin' }))
  assert.equal(list.length, 7)
  assert.equal(KEPT_KIN, 7)
  assert.ok(keep(list, thing(12)))
})

test('a thing that is picked up is not kept any more', () => {
  const list: Kept[] = [thing(0), thing(0, { k: 'pebble' }), thing(1)]
  assert.equal(unkeep(list, { k: 'pebble', x: STEP_AT.x + 0.04, y: STEP_AT.y })?.k, 'pebble')
  assert.equal(list.length, 2)
  assert.equal(unkeep(list, { k: 'pebble', x: STEP_AT.x, y: STEP_AT.y }), undefined)
  assert.equal(unkeep(list, { k: 'cone', x: STEP_AT.x + 30, y: STEP_AT.y }), undefined)
  assert.equal(list.length, 2)
})

test('the step out of a save: good things stay, damaged ones are left out by themselves', () => {
  const good = [thing(1), thing(2, { by: 'kin', k: 'leaf' })]
  assert.deepEqual(restorePorch(JSON.parse(JSON.stringify(good))), good)
  const bad: unknown[] = [
    null, 7, 'cone', [], {},
    { ...good[0], k: 'gold' }, { ...good[0], k: 'constructor' }, { ...good[0], k: ['cone'] },
    { ...good[0], x: 0 }, { ...good[0], x: '−171' }, { ...good[0], x: NaN }, { ...good[0], y: Infinity }, { ...good[0], y: null },
    { ...good[0], t: -1 }, { ...good[0], t: '3' }, { ...good[0], t: NaN },
    { ...good[0], by: 'hero' }, { ...good[0], by: null }, { ...good[0], by: 1 },
  ]
  assert.deepEqual(restorePorch([...bad, good[0], ...bad]), [good[0]])
  for (const raw of [undefined, null, 3, 'x', {}, { length: 2 }]) assert.deepEqual(restorePorch(raw), [])
  assert.equal(restorePorch(Array.from({ length: 60 }, (_, i) => thing(i % 30))).length, KEPT_MAX)
  assert.equal(restorePorch(Array.from({ length: 20 }, (_, i) => thing(i, { by: 'kin' }))).length, KEPT_KIN)
  // Nothing else that was in the save comes along.
  assert.deepEqual(Object.keys(restorePorch([{ ...good[0], extra: 1 }])[0]).sort(), ['k', 't', 'x', 'y'])
})

test('a friend carries home what the two played with today, once, on the way to the door with the child', () => {
  const at: Homeward = {
    minute: 3 * DAY + 700,
    hero: { x: -20, y: -45 },
    vel: { vx: -100, vy: 0 },
    kin: { x: 0, y: -45 },
    toy: { x: 40, y: -45, played: 3 * DAY + 300 },
  }
  assert.equal(bringsHome([], at), true)
  assert.equal(bringsHome([], { ...at, toy: undefined }), false)
  assert.equal(bringsHome([], { ...at, toy: { ...at.toy!, played: 3 * DAY - 10 } }), false, 'played with yesterday')
  assert.equal(bringsHome([], { ...at, toy: { ...at.toy!, x: 95 } }), false, 'too far to fetch')
  assert.equal(bringsHome([], { ...at, vel: { vx: 100, vy: 0 } }), false, 'going away')
  assert.equal(bringsHome([], { ...at, vel: { vx: 0, vy: 0 } }), false, 'standing')
  assert.equal(bringsHome([], { ...at, hero: { x: 60, y: -45 } }), false, 'a long way off')
  assert.equal(bringsHome([thing(0, { by: 'kin', t: 3 * DAY + 5 })], at), false, 'it did so today')
  assert.equal(bringsHome([], { ...at, last: 3 * DAY + 5 }), false, 'it did so today, and the child took it away')
  assert.equal(bringsHome([thing(0, { by: 'kin', t: 2 * DAY + 5 })], { ...at, last: 2 * DAY + 5 }), true)
  assert.equal(bringsHome(Array.from({ length: 7 }, (_, i) => thing(i, { by: 'kin' })), at), false)
})

test('it puts things down side by side on open ground of the step', () => {
  const list: Point[] = []
  for (let i = 0; i < KEPT_KIN; i++) {
    const p = putDownAt(list, free)
    assert.ok(p, `no room for thing ${i}`)
    assert.ok(onStep(p) && free(p.x, p.y))
    for (const q of list) assert.ok(distance(p, q) >= 11)
    list.push(p)
  }
  assert.equal(putDownAt([], () => false), undefined)
})

// ---------- the air and the cones ----------

const middle = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1]

test('the dampness of the air is that of the real formula', () => {
  // 20 degrees with a dew point of 9.3 is half as much water as the air could hold (standard tables).
  assert.ok(Math.abs(relativeHumidity(20, 9.3) - 50) < 0.5)
  assert.equal(relativeHumidity(12, 12), 100)
  assert.ok(relativeHumidity(-5, -8) > 70 && relativeHumidity(-5, -8) < 85)
})

test('on dry days the air is damp at six in the morning and dry at two, so a cone shuts and opens', () => {
  for (const seed of [42]) {
    const early: number[] = [],
      late: number[] = []
    let both = 0
    for (let d = 0; d < 365; d += 2) {
      for (let h = 0; h < 24; h += 6) {
        const v = humid(d * DAY + h * 60, seed)
        assert.ok(v >= 0 && v <= 100, `${v} on day ${d}`)
      }
      if (rainSince(d * DAY + 1439, seed, 48) > 0) continue
      const a = humid(d * DAY + 360, seed),
        b = humid(d * DAY + 840, seed)
      early.push(a)
      late.push(b)
      if (coneOpen(a) === 0 && coneOpen(b) === 2) both++
    }
    assert.ok(middle(early) > 80, `${middle(early)} at 06:00`)
    assert.ok(middle(late) < 60, `${middle(late)} at 14:00`)
    assert.ok(both / early.length > 0.6, `${both} of ${early.length} dry days`)
  }
})

test('a cone answers the air of the last three hours, not that of the moment', () => {
  // Late in the morning of a dry summer day the air dries by the hour.
  let day = 160
  while (rainSince(day * DAY + 660, 42, 48) > 0 || !skyAt(day * DAY + 660, 42).sunny) day++
  const t = day * DAY + 660
  let sum = 0
  for (let i = 0; i <= 180; i++) sum += relativeHumidity(airTemperature(t - i, 42, { altitude: 0 }), dewPoint(t - i, 42))
  assert.ok(Math.abs(humid(t, 42) - sum / 181) < 0.5, `${humid(t, 42)} and ${sum / 181}`)
  const now = relativeHumidity(airTemperature(t, 42, { altitude: 0 }), dewPoint(t, 42))
  assert.ok(humid(t, 42) - now > 3, `${humid(t, 42)} is that of now, ${now}`)
})

test('the same for ten minutes at a time, and never not a number', () => {
  assert.equal(humid(5000, 3), humid(5009, 3))
  assert.notEqual(humid(5000, 3), humid(5300, 3))
  for (const m of [NaN, Infinity, -400]) assert.ok(Number.isFinite(humid(m, 3)))
})

test('a cone is wide open under 60, shut above 80 and half open between', () => {
  assert.deepEqual([0, 59.9, 60, 80, 80.1, 100].map(coneOpen), [2, 2, 1, 1, 0, 0])
  assert.equal(coneOpen(NaN), 1)
})

test('the three cones differ in outline: the more open, the wider, and all fit their picture', () => {
  const wide = ([0, 1, 2] as const).map((o) => {
    const b = coneBlocks(o)
    for (const [x, y, w, h] of b) assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 19 && y + h <= 19)
    return Math.max(...b.map(([x, , w]) => x + w)) - Math.min(...b.map(([x]) => x))
  })
  assert.ok(wide[0] < wide[1] && wide[1] < wide[2], wide.join())
})

// ---------- the morning ----------

test('one line about the night, and only a true one', () => {
  const night = { rained: 0, dewy: 0, frosty: false, clear: false }
  assert.equal(nightLine(night), '')
  assert.equal(nightLine({ ...night, rained: 2, dewy: 1, clear: true }), 'It rained in the night.')
  assert.equal(nightLine({ ...night, frosty: true, dewy: 1 }), 'Mind the frost.')
  assert.equal(nightLine({ ...night, dewy: 0.4, clear: true }), 'There is dew on everything.')
  assert.equal(nightLine({ ...night, clear: true }), 'It is a bright one.')
  const seen = new Set<string>()
  for (let d = 0; d < 365; d += 4) {
    const from = d * DAY + 1300,
      to = (d + 1) * DAY + 360,
      line = nightLine(nightOf(from, to, 7))
    seen.add(line)
    let fell = 0
    for (let t = from; t < to; t += 4) if (!skyAt(t, 7).daylight) fell += skyAt(t, 7).weather.rain / 15
    if (/rained|snowed/.test(line)) assert.ok(fell > 0.05, `day ${d}: nothing fell`)
    else assert.ok(fell < 0.3, `day ${d}: ${fell} mm fell and it says "${line}"`)
    if (/bright/.test(line)) assert.ok(skyAt(to, 7).daylight && skyAt(to, 7).weather.cover < 0.5)
  }
  assert.equal(seen.size, 5 + (seen.has('Mind the frost.') ? 1 : 0))
  for (const line of seen) {
    assert.doesNotMatch(line, /[\u2012-\u2015]| - /)
    for (const stem of BANNED) assert.ok(!line.toLowerCase().includes(stem))
    assert.ok(line.split(/\s+/).length <= 14)
  }
})

test('a child who goes to bed at noon is not told that the shower of the afternoon fell in the night', () => {
  let showers = 0
  for (let d = 0; d < 365 && showers < 4; d++) {
    const from = d * DAY + 720,
      to = (d + 1) * DAY + 360
    let day = 0,
      dark = 0
    for (let t = from; t < to; t += 20) {
      const s = skyAt(t, 7)
      if (s.daylight) day += s.weather.rain / 3
      else dark += s.weather.rain / 3
    }
    if (day < 0.5 || dark > 0) continue
    showers++
    assert.doesNotMatch(nightLine(nightOf(from, to, 7)), /night/, `day ${d}`)
  }
  assert.equal(showers, 4)
})

test('drops that a shower left are not called dew', () => {
  let wet = 0,
    dewy = 0
  for (let d = 0; d < 365 && (wet < 3 || dewy < 3); d++) {
    const rise = d * DAY + Math.round(skyAt(d * DAY + 360, 7).sunrise * 60)
    // A dawn at which the air has cooled to its dew point.
    if (airTemperature(rise, 7, { altitude: 0 }) - dewPoint(rise, 7) >= 1.5) continue
    const rained = rainSince(rise + 30, 7, 3) > 0
    if (rained) wet++
    else dewy++
    assert.equal(nightOf(rise + 25, rise + 30, 7).dewy > 0, !rained, `day ${d}`)
  }
  assert.ok(wet >= 3 && dewy >= 3, `${wet} wet and ${dewy} dewy`)
})

// ---------- places ----------

const sky = (o: Partial<HomeSky> = {}): HomeSky => ({
  sun: { azimuth: 180, elevation: 50 },
  sunny: true,
  rain: 0,
  thunder: false,
  daylight: true,
  clear: true,
  windFrom: 270,
  stepWarm: 5,
  ...o,
})
const NIGHT: Partial<HomeSky> = { sun: { azimuth: 0, elevation: -30 }, sunny: false, daylight: false, stepWarm: -1 }
const RAIN: Partial<HomeSky> = { rain: 2, sunny: false, clear: false }
const spotOf = (id: Id, o: Partial<HomeSky> = {}) => homeSpots([id], sky(o))[0]
/** Where a place is on the picture of the cottage: its column, and its row from the top. */
const onPicture = (s: HomeSpot) => ({ u: s.x - home.x + 60, v: s.y - s.z - home.y + 104 })
const near = (s: HomeSpot, u: [number, number], v: [number, number], why: string) => {
  const p = onPicture(s)
  assert.ok(p.u >= u[0] && p.u <= u[1] && p.v >= v[0] && p.v <= v[1], `${why}: ${p.u.toFixed(1)}, ${p.v.toFixed(1)}`)
}

test('one place for each kin, in the order asked, drawn in front of the cottage', () => {
  for (const o of [{}, NIGHT, RAIN, { ...RAIN, thunder: true }]) {
    const spots = homeSpots(ids, sky(o))
    assert.deepEqual(spots.map((s) => s.id), ids)
    for (const s of spots) {
      assert.ok(s.y > home.y && s.z >= 0 && s.show > 0 && s.show <= 1 && s.alpha > 0 && s.alpha <= 1)
      for (const q of spots)
        if (q !== s) assert.ok(Math.hypot(q.x - s.x, q.y - q.z - s.y + s.z) > 14, `${s.id} sits on ${q.id}`)
    }
  }
  assert.deepEqual(homeSpots([], sky()), [])
})

/** Rows and columns read off the picture in src/art/village.ts, and looked at in the game with the kin on them. */
test('each place is where the picture has a ridge, a hip, a gable, an eave, a lamp, a step and a wall', () => {
  // The ridge is the line from (38, 16) to (89, 16), and the chimney stands on it from column 76.
  near(spotOf('volt'), [40, 74], [15, 19], 'ridge')
  // East of the chimney the edge of the roof runs from (95, 19) down to (118, 54).
  const east = onPicture(spotOf('volt', { windFrom: 140 }))
  assert.ok(Math.abs(east.u - (95 + ((east.v - 19) * 23) / 35)) < 3 && east.u > 95, `hip: ${east.u}, ${east.v}`)
  near(spotOf('luna', NIGHT), [36, 41], [32, 38], 'the top of the gable')
  // The wall under the long eave: columns 67 to 109, rows 63 to 97.
  near(spotOf('luna'), [70, 109], [80, 97], 'under the eave')
  near(spotOf('volt', RAIN), [55, 62], [77, 81], 'the lamp')
  near(spotOf('ember'), [29, 58], [100, 104], 'the stone of the step')
  near(spotOf('stone'), [67, 109], [97, 104], 'the foundation')
  near(spotOf('pip', RAIN), [58, 109], [100, 105], 'the foot of the wall')
  // The water in the barrel is inside the barrel.
  const dew = spotOf('dew')
  assert.ok(Math.abs(dew.x - BARREL.x) < 1 && dew.z < BARREL.h && dew.z > BARREL.h - 5)
})

test('a place is on open ground or has open ground to hop up from, and none is under a tree', () => {
  for (const o of [{}, { sun: { azimuth: 65, elevation: 8 } }, NIGHT, RAIN, { windFrom: 140 }])
    for (const s of homeSpots(ids, sky(o))) {
      if (s.id === 'volt' || s.id === 'luna') continue
      const foot = s.from ?? s
      assert.ok(free(foot.x, foot.y), `${s.id} at ${foot.x}, ${foot.y}`)
      assert.ok(distance(foot, s) < 12, s.id)
    }
  const trees = specimensOf('valley').filter((s) => s.kind === 'tree')
  for (const s of homeSpots(ids, sky(RAIN))) for (const t of trees) assert.ok(distance(s, t) > 30, `${s.id} under a tree`)
})

test('Spriglet is in the Sun when either side of the steps is, and gets up only when its place is in shade', () => {
  assert.equal(houseShade({ azimuth: 180, elevation: 50 }, home.x, home.y + 20), false)
  assert.equal(houseShade({ azimuth: 180, elevation: 50 }, home.x, home.y - 90), true, 'behind the house at noon')
  assert.equal(houseShade({ azimuth: 180, elevation: -5 }, home.x, home.y + 20), true)
  // The Sun low in the north-east lays the shadow of the house over the west side of the grass.
  const early = { sun: { azimuth: 62, elevation: 8 } },
    west = spotOf('pip'),
    east = spotOf('pip', early)
  assert.equal(houseShade(early.sun, west.x, west.y), true)
  assert.equal(houseShade(early.sun, east.x, east.y), false)
  assert.ok(east.x > west.x + 30)
  assert.equal(east.look.face, 'glad')
  // By noon both are in the Sun: it stays where it is.
  assert.equal(homeSpots(['pip'], sky({ was: [east] }))[0].x, east.x)
  // Through a whole summer day it is never in shade while the other place is not.
  let was: HomeSpot[] | undefined
  for (let t = 160 * DAY; t < 161 * DAY; t += 5) {
    const s = skyAt(t, 1)
    was = homeSpots(['pip'], sky({ sun: s.sun, sunny: s.sunny, daylight: s.daylight, was }))
    if (s.sunny && houseShade(s.sun, was[0].x, was[0].y))
      for (const p of [west, east]) assert.equal(houseShade(s.sun, p.x, p.y), true)
  }
  assert.equal(spotOf('pip', NIGHT).look.stance, 'asleep')
})

test('Zipfinch sits upwind of the chimney smoke, and comes off the roof in rain and in thunder', () => {
  const chimney = home.x + 25
  for (let from = 0; from < 360; from += 15) {
    const across = -Math.sin((from * Math.PI) / 180),
      s = spotOf('volt', { windFrom: from })
    if (Math.abs(across) < 0.1) continue
    // The smoke goes the way of `across`; the bird is on the other side, with its beak to the wind.
    assert.ok((s.x - chimney) * across < 0, `wind from ${from}`)
    assert.equal(s.face, -Math.sign(across))
  }
  assert.ok(spotOf('volt').z > 70)
  for (const o of [RAIN, { thunder: true }, { ...NIGHT, ...RAIN }]) assert.ok(spotOf('volt', o).z < 40)
  assert.ok(spotOf('luna', { ...NIGHT, thunder: true }).z < 40)
})

test('it gets up for a wind that has turned a long way and stays there for a minute, not for a gust', () => {
  const v = freshVane(260)
  for (let i = 0; i < seconds(300); i++) assert.equal(stepVane(v, 210, H), 260)
  // It swings right round and back in half a minute.
  for (let i = 0; i < seconds(30); i++) stepVane(v, 140, H)
  stepVane(v, 250, H)
  for (let i = 0; i < seconds(VANE_WAIT - 1); i++) assert.equal(stepVane(v, 140, H), 260)
  for (let i = 0; i < seconds(2); i++) stepVane(v, 140, H)
  assert.equal(v.from, 140)
  // Across north the short way round counts.
  const n = freshVane(350)
  for (let i = 0; i < seconds(90); i++) stepVane(n, 20, H)
  assert.equal(n.from, 350)
  assert.equal(stepVane(n, NaN, H), 350)
})

test('the others answer the hour and the weather', () => {
  assert.notEqual(spotOf('ember').look.stance, 'sit')
  assert.equal(spotOf('ember', { stepWarm: -1 }).look.stance, 'sit', 'cold stone by day: it sits')
  assert.ok(spotOf('dew', RAIN).show > spotOf('dew').show + 0.15, 'its head is up in the rain')
  assert.ok(spotOf('luna').alpha < 0.8 && spotOf('luna').look.face === 'shut')
  assert.ok(spotOf('luna', NIGHT).z > 60 && spotOf('luna', NIGHT).alpha === 1)
  assert.ok(spotOf('luna', { ...NIGHT, clear: false }).z < 40, 'no stars: it stays under the eave')
  const stone = spotOf('stone')
  assert.equal(stone.look.face, 'shut')
  assert.equal(spotOf('stone', { hero: { x: stone.x, y: stone.y + 30 } }).look.face, 'open')
  assert.equal(spotOf('stone', { hero: { x: stone.x, y: stone.y + 90 } }).look.face, 'shut')
  for (const s of homeSpots(ids, sky({ tired: ids }))) assert.deepEqual([s.look.stance, s.look.face], ['asleep', 'shut'])
})

test('under thunder nobody is in the water: Rillip sits before its barrel, and goes back in when it is over', () => {
  for (const o of [{ thunder: true }, { ...RAIN, thunder: true }, { ...NIGHT, ...RAIN, thunder: true }]) {
    const s = spotOf('dew', o)
    assert.ok(s.z === 0 && s.show === 1 && free(s.x, s.y))
    assert.ok(s.y > BARREL.y + 2, 'in front of the barrel')
  }
  assert.ok(spotOf('dew', RAIN).z > 10, 'rain without thunder is what it likes best')
})

test('one that needs rest is left where it lies when the wind turns and the night comes, but not on a roof in the rain', () => {
  const day = homeSpots(ids, sky({ tired: ids }))
  for (const o of [{ ...NIGHT }, { windFrom: 140 }, { sun: { azimuth: 62, elevation: 8 } }])
    for (const [i, s] of homeSpots(ids, sky({ ...o, tired: ids, was: day })).entries())
      assert.deepEqual([s.x, s.y, s.z, s.look.stance], [day[i].x, day[i].y, day[i].z, 'asleep'], s.id)
  assert.ok(homeSpots(['volt'], sky({ ...RAIN, tired: ids, was: day }))[0].z < 40)
})

test('the barrel fits its picture', () => {
  for (const [x, y, w, h] of barrelBlocks())
    assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= BARREL.w && y + h <= BARREL.h)
})

// ---------- home, or away ----------

test('a child who walks by is not at home, one who stays is, and between the two rings nothing changes', () => {
  const walk = (from: number, to: number, speed: number, s = freshHoming({ x: STEP_AT.x + from, y: STEP_AT.y })) => {
    let turns = 0,
      was = s.home
    const n = Math.abs(to - from) / speed / H
    for (let i = 0; i <= n; i++) {
      const now = atHome(s, { x: STEP_AT.x + from + ((to - from) * i) / n, y: STEP_AT.y }, H)
      if (now !== was) turns++
      was = now
    }
    return { s, turns }
  }
  assert.equal(walk(-200, 200, 104).turns, 0, 'straight through at a walk')
  const { s } = walk(200, 20, 104)
  assert.equal(s.home, false)
  for (let i = 0; i < seconds(HOME_WAIT); i++) atHome(s, STEP_AT, H)
  assert.equal(s.home, true)
  assert.equal(walk(0, HOME_OUT - 2, 60, s).s.home, true)
  assert.equal(walk(HOME_OUT - 2, HOME_IN + 2, 60, s).turns, 0)
  assert.equal(walk(HOME_IN + 2, HOME_OUT + 2, 60, s).s.home, false)
  // To and fro over either ring: it turns at most once.
  for (let i = 0; i < 20; i++) assert.equal(walk(HOME_IN + 5, HOME_OUT + 5, 90, s).s.home, false)
  assert.equal(atHome(s, { x: NaN, y: 0 }, H), false)
  assert.equal(freshHoming(STEP_AT).home, true, 'the page opens at home')
  assert.ok(HOME_OUT - HOME_IN >= 40)
})

// ---------- the way between ----------

const paths = new Trails(blocks)
/** Steps a kin and checks at every step that it moves as a body does: no jump, no speed that legs or wings have not. */
function follow(k: Homer, w: HomeWorld, until: () => boolean, most: number, each: () => void = () => {}) {
  const b = k.body
  let event: string | undefined,
    n = 0
  for (; n < seconds(most) && !until(); n++) {
    const was = { x: b.x, y: b.y, hop: b.hop, show: k.show, alpha: k.alpha }
    event = stepHomer(k, H, w) ?? event
    const moved = Math.hypot(b.x - was.x, b.y - was.y) / H,
      rose = Math.abs(b.hop - was.hop) / H
    assert.ok(moved < 172, `${k.id} went at ${moved.toFixed(0)} while ${k.going}`)
    assert.ok(rose < 200, `${k.id} rose at ${rose.toFixed(0)} while ${k.going}`)
    assert.ok(Math.abs(k.show - was.show) < 0.07 && Math.abs(k.alpha - was.alpha) < 0.03)
    assert.ok([b.x, b.y, b.hop, b.vx, b.vy, b.vz].every(Number.isFinite) && b.hop >= 0)
    each()
    if (event) break
  }
  return { event, seconds: n * H }
}
const world = (id: Id, o: Partial<HomeWorld> = {}, s: Partial<HomeSky> = {}): HomeWorld => ({
  home: true,
  spot: spotOf(id, s),
  line: { x: STEP_AT.x + 60, y: STEP_AT.y + 40 },
  tired: false,
  open: free,
  grip: () => 1,
  route: (a, b) => paths.route(a, b) ?? [],
  ...o,
})
const never = () => false

test('from the line each goes to its own place on legs or wings, and ends exactly on it', () => {
  for (const s of [{}, NIGHT, RAIN])
    ids.forEach((id, i) => {
      const w = world(id, { order: i }, s),
        k = settle(id, { x: -100 + 14 * i, y: 10, vx: -80, vy: 0, hop: 3 }, i),
        way = distance(k.body, w.spot),
        run = follow(k, w, never, 12)
      assert.equal(run.event, 'settled', id)
      assert.equal(k.going, 'home')
      assert.ok(run.seconds > way / 130, `${id} was there in ${run.seconds.toFixed(1)} s`)
      assert.ok(run.seconds < way / HOME_PACE + 4, `${id} took ${run.seconds.toFixed(1)} s`)
      follow(k, w, never, 2)
      const b = k.body
      assert.ok(Math.hypot(b.x - w.spot.x, b.y - w.spot.y, b.hop - w.spot.z) < 0.05, `${id} is beside its place`)
      assert.ok(Math.abs(k.show - w.spot.show) < 0.01)
    })
})

test('nobody hurries home: a kin on paws keeps to a trot', () => {
  const w = world('pip'),
    k = settle('pip', { x: -20, y: 40 })
  let top = 0
  follow(k, w, never, 12, () => (top = Math.max(top, Math.hypot(k.body.vx, k.body.vy))))
  assert.ok(top <= HOME_PACE + 1 && top > HOME_PACE * 0.8, String(top))
})

test('a hop into the barrel is a throw under gravity, clears the rim, and sinks in to the frills', () => {
  const w = world('dew'),
    k = settle('dew', { x: -120, y: 0 })
  let top = 0,
    up = 0
  follow(k, w, never, 12, () => {
    if (k.going !== 'leap') return
    up++
    top = Math.max(top, k.body.hop)
  })
  assert.ok(top > BARREL.h, `${top} is not over the rim`)
  // Up 23 units and down 7: 0.28 s and 0.15 s.
  assert.ok(up * H > 0.35 && up * H < 0.52, `${up * H} s in the air`)
  follow(k, w, never, 1.5)
  const at = homerAt(k, 26)
  assert.ok(Math.abs(at.dip - 26 * (1 - w.spot.show)) < 0.5 && Math.abs(at.y - (w.spot.y - w.spot.z)) < 0.1)
})

test('when the child walks off they come along, one after the other, and join the line at its pace', () => {
  for (const s of [{}, NIGHT, RAIN])
    ids.forEach((id, i) => {
      const w = world(id, { home: false, order: i }, s),
        k = housed(w.spot),
        line = { x: STEP_AT.x + 60, y: STEP_AT.y + 50, vx: 104, vy: 0 }
      w.line = line
      const run = follow(k, w, never, 14, () => {
        // The child goes east for a while and then stands, as children do.
        if (line.x < 500) line.x += line.vx * H
        else line.vx = 0
      })
      assert.equal(run.event, 'joined', id)
      assert.ok(distance(k.body, line) <= JOINED + 3)
      assert.ok(run.seconds < 9, `${id} took ${run.seconds.toFixed(1)} s`)
      assert.ok(k.body.hop < 12, `${id} joins from ${k.body.hop} up`)
    })
  // The way round a fence is not looked for afresh at every step of the child.
  let asked = 0
  const w = world('dew', { home: false, route: (a, b) => (asked++, paths.route(a, b)) }),
    k = housed(w.spot),
    line = { x: STEP_AT.x - 40, y: STEP_AT.y + 60, vx: -104, vy: 0 }
  w.line = line
  const run = follow(k, w, never, 14, () => (line.x > -500 ? (line.x += line.vx * H) : (line.vx = 0)))
  assert.equal(run.event, 'joined')
  assert.ok(asked > 0 && asked < 3 * run.seconds + 2, `${asked} times in ${run.seconds.toFixed(1)} s`)
  // The later in the line, the later it gets up.
  const up = [0, 3].map((order) => {
    const w = world('pip', { home: false, order }),
      k = housed(w.spot)
    return follow(k, w, () => k.going === 'coming', 5).seconds
  })
  assert.ok(up[1] - up[0] > 0.8 && up[0] > 0.3, up.join())
})

test('everyone catches up with a child who walks on and on, on paws and on wings', () => {
  // On ground without anything in the way, so that only legs and wings count.
  for (const id of ids)
    for (const speed of [50, 104]) {
      const w = world(id, { home: false, open: () => true, route: undefined }),
        k = housed(w.spot),
        line = { x: STEP_AT.x + HOME_OUT, y: 0, vx: speed, vy: 0 }
      w.line = line
      const run = follow(k, w, never, 10, () => (line.x += speed * H))
      assert.equal(run.event, 'joined', `${id} behind a child at ${speed}`)
      assert.ok(run.seconds < 7, `${id} took ${run.seconds.toFixed(1)} s`)
      assert.ok(k.body.vx > speed * 0.9 && k.body.hop < 12, `${id} joins in step with the others`)
    }
})

test('a child who turns back at the gate turns them too, without a jump', () => {
  for (const id of ids) {
    const w = world(id),
      k = settle(id, { x: 0, y: 0 })
    follow(k, w, never, 0.8)
    w.home = false
    w.line = { x: 200, y: 0 }
    follow(k, w, never, 0.6)
    w.home = true
    assert.equal(follow(k, w, never, 12).event, 'settled', id)
  }
})

test('one that needs rest stays at home asleep, and comes along again when it is well', () => {
  const w = world('ember', { home: false, tired: true, line: { x: 300, y: 0 } }),
    k = housed(w.spot)
  follow(k, w, never, 20)
  assert.equal(k.going, 'home')
  assert.ok(distance(k.body, w.spot) < 0.1)
  assert.equal(homerLook(k, w, false).stance, 'asleep')
  // A hand on its back: one eye, and it stays where it is.
  strokeAtHome(k, true)
  assert.deepEqual([homerLook(k, w, false).stance, homerLook(k, w, false).face], ['asleep', 'sleepy'])
  follow(k, w, never, 2)
  assert.equal(k.bounce.z, 0)
  assert.equal(homerLook(k, w, false).face, 'shut')
  // Tired on the way home, it still gets there.
  const t = settle('ember', { x: 0, y: 0 })
  assert.equal(follow(t, w, never, 10).event, 'settled')
  w.tired = false
  assert.equal(follow(k, w, never, 12).event, 'joined')
})

test('a stroke makes it glad, and it hops where it sits', () => {
  const w = world('volt'),
    k = housed(w.spot)
  strokeAtHome(k, false)
  assert.equal(homerLook(k, w, false).face, 'glad')
  let high = 0
  follow(k, w, never, 1, () => (high = Math.max(high, w.spot.y - w.spot.z - homerAt(k, 30).y)))
  assert.ok(high > 4 && high < 8, String(high))
  follow(k, w, never, 1)
  assert.deepEqual(homerLook(k, w, false), w.spot.look)
})

test('when its place moves it gets up and goes there: the wind turns, the night comes, it rains', () => {
  const moves: [Id, Partial<HomeSky>, Partial<HomeSky>][] = [
    ['volt', {}, { windFrom: 140 }],
    ['volt', {}, RAIN],
    ['luna', {}, NIGHT],
    ['pip', {}, RAIN],
    ['pip', RAIN, {}],
  ]
  for (const [id, a, b] of moves) {
    const w = world(id, {}, a),
      k = housed(w.spot)
    follow(k, w, never, 1)
    w.spot = spotOf(id, b)
    assert.equal(follow(k, w, never, 10).event, 'settled', `${id} did not move`)
    follow(k, w, never, 2)
    assert.ok(Math.hypot(k.body.x - w.spot.x, k.body.y - w.spot.y, k.body.hop - w.spot.z) < 0.05)
  }
})

test('on a way with no end it stands and tries again, and never leaps from far off', () => {
  const w = world('stone', { open: (x) => x > -60, route: undefined }),
    k = settle('stone', { x: 0, y: 0 })
  assert.equal(follow(k, w, never, 15).event, undefined)
  assert.ok(k.body.x > -62)
  // The gate opens.
  w.open = free
  assert.equal(follow(k, w, never, 15).event, 'settled')
})

test('only a very long way that nobody sees is cut short', () => {
  const far = { x: 700, y: 400 }
  const at = (seen: boolean, x = far.x) => {
    const k = settle('pip', { x, y: far.y })
    return stepHomer(k, H, world('pip', { seen: () => seen }))
  }
  assert.equal(at(false), 'settled')
  assert.equal(at(true), undefined)
  assert.equal(at(false, 200), undefined)
  assert.equal(stepHomer(settle('pip', far), H, world('pip')), undefined, 'nobody has said that it is out of sight')
})

test('the same steps give the same way, and less motion only stills the breath', () => {
  const run = () => {
    const w = world('luna', { order: 2 }),
      k = settle('luna', { x: 40, y: 20 }, 2)
    follow(k, w, never, 10)
    follow(k, w, never, 3)
    return k
  }
  assert.deepEqual(run(), run())
  const k = run(),
    w = world('luna'),
    seen = new Set<number>(),
    still = new Set<number>()
  follow(k, w, never, 7, () => {
    seen.add(homerLook(k, w, false).breath)
    still.add(homerLook(k, w, true).breath)
  })
  assert.deepEqual([[...seen].sort(), [...still]], [[0, 1], [0]])
})
