import assert from 'node:assert/strict'
import test from 'node:test'
import {
  APPROACH_AIRSPEED,
  LANDING_LIMIT,
  approachAirspeed,
  bowTop,
  RING_RADIUS,
  cloudDepth,
  cloudMist,
  draftPocket,
  flock,
  heightFactor,
  logEntries,
  logIds,
  puffs,
  rainbow,
  ridgeLift,
  ridges,
  spots,
  thermalCentre,
  thermalLift,
  thermals,
  touchdown,
  windAt,
} from '../src/sky/air'
import { freshSky, restoreSky, type Sky } from '../src/sky/state'
import { courseVelocity } from '../src/sky/flight'
import {
  PARTED,
  bloomTimeline,
  landingTimeline,
  relightTimeline,
  takeoffTimeline,
  wayTimeline,
} from '../src/sky/cine'
import { during } from '../src/sky/bloom'

test('wind grows with height and keeps the island-level wind at the middle', () => {
  assert.equal(heightFactor(0), 1)
  assert.ok(windAt(4, -200) > windAt(4, 0))
  assert.ok(windAt(4, 0) > windAt(4, 200))
  assert.equal(windAt(0, -200), 0)
  assert.equal(windAt(-4, 0), -4)
})

test('thermals rise over sunlit rock, not water, and Stormcrown only once restored', () => {
  assert.deepEqual(thermals(false).map((t) => t.island), [0, 2])
  assert.deepEqual(thermals(true).map((t) => t.island), [0, 2, 3])
  const [t] = thermals(false)
  assert.ok(thermalLift(t, t.x, t.base - 40, 0) > 3)
  assert.equal(thermalLift(t, t.x + 90, t.base - 40, 0), 0)
  assert.equal(thermalLift(t, t.x, t.base + 5, 0), 0)
  assert.equal(thermalLift(t, t.x, t.top - 5, 0), 0)
  // The column leans downwind as it rises.
  assert.ok(thermalCentre(t, t.base - 100, 6) > thermalCentre(t, t.base - 100, 0))
  assert.ok(thermalCentre(t, t.base - 100, -6) < thermalCentre(t, t.base - 100, 0))
})

test('ridge lift sits on the windward face and needs wind', () => {
  assert.deepEqual(ridges(0), [])
  const east = ridges(4)[0]
  assert.equal(east.side, -1) // wind blowing east hits the west face
  const { x, y } = spots[0]
  assert.ok(ridgeLift(east, x - 100, y - 20, 4) > 0.5)
  assert.equal(ridgeLift(east, x + 100, y - 20, 4), 0) // the lee side
  assert.equal(ridgeLift(east, x - 100, y - 190, 4), 0) // far above the ridge
  const west = ridges(-4)[0]
  assert.ok(ridgeLift(west, x + 100, y - 20, -4) > 0.5)
  assert.ok(ridgeLift(east, x - 100, y - 20, 8) > ridgeLift(east, x - 100, y - 20, 4))
})

test('the draft pocket is behind the V and the V is built from seven birds', () => {
  const f = flock(3)
  assert.equal(f.birds.length, 7)
  assert.ok(draftPocket(f, f.x - 40, f.y))
  assert.ok(!draftPocket(f, f.x + 40, f.y)) // ahead of the leader
  assert.ok(!draftPocket(f, f.x - 40, f.y + 80)) // far to the side
  assert.ok(!draftPocket(f, f.x - 200, f.y))
  const later = flock(3.5)
  assert.ok(later.x > f.x)
})

test('a rainbow needs the Sun behind the ship and rain ahead', () => {
  assert.equal(bowTop(28), 14)
  const east = rainbow(110, 0, 1)
  assert.ok(east > 0.8, 'east shower, sun behind (west), heading east')
  assert.equal(rainbow(110, 0, -1), 0, 'heading toward the Sun shows no bow')
  assert.equal(rainbow(-110, 20, -1), 0, 'the western shower is lit from the front')
  assert.equal(rainbow(110, 0, 1, 45), 0, 'a Sun above 42 degrees leaves the bow under the horizon')
  assert.equal(rainbow(-100, 0, 1), 0, 'no rain ahead')
  assert.equal(rainbow(110, 200, 1), 0, 'rain at a very different height')
})

test('clouds make a mist only inside them', () => {
  for (const p of puffs) assert.ok(cloudDepth(p.x, p.y) > 0.9)
  assert.equal(cloudDepth(0, 0), 0)
})

test('no cloud lies on the way between the two lower docks, or over any ring', () => {
  const rings = spots.map(({ x, y }) => ({ x: x - Math.sign(x) * 93, y: y - 42 }))
  const [a, b] = [rings[1], rings[2]]
  for (let k = 0; k <= 20; k++)
    for (const dy of [-RING_RADIUS, 0, RING_RADIUS])
      assert.equal(cloudDepth(a.x + ((b.x - a.x) * k) / 20, a.y + ((b.y - a.y) * k) / 20 + dy), 0)
  for (const ring of rings) assert.equal(cloudDepth(ring.x, ring.y), 0)
})

test('a cloud is misty on the way in and thins for a ship that stays in it', () => {
  assert.equal(cloudMist(0, 0), 0)
  assert.ok(cloudMist(1, 0) > 0.75, 'a thrill at first')
  assert.ok(cloudMist(1, 6) < 0.4 && cloudMist(1, 6) > 0.3, 'then the ship shows again, still in mist')
})

test('landing is soft into the wind, bumpy downwind, and never a failure state', () => {
  assert.equal(approachAirspeed(15, 200), 15)
  assert.equal(approachAirspeed(15, 30), APPROACH_AIRSPEED)
  assert.equal(approachAirspeed(6, 30), 6)
  const wind = 4
  const into = courseVelocity(-1, 0, APPROACH_AIRSPEED, wind)
  const down = courseVelocity(1, 0, 15, wind)
  const intoLanding = touchdown(Math.hypot(into.x, into.y), into.x - wind, wind)
  assert.ok(intoLanding.soft && intoLanding.into)
  assert.equal(Math.round(Math.hypot(into.x, into.y)), 6)
  const downLanding = touchdown(Math.hypot(down.x, down.y), down.x - wind, wind)
  assert.ok(!downLanding.soft && !downLanding.into)
  assert.ok(touchdown(LANDING_LIMIT, 1, 0).soft)
  assert.ok(!touchdown(LANDING_LIMIT + 0.1, 1, 0).soft)
  assert.ok(touchdown(0, 1, 0).margin === 1 && touchdown(99, 1, 0).margin === 0)
})

test('the sky log has one plain sentence each and a known id', () => {
  for (const id of logIds) {
    const [title, text] = logEntries[id]
    assert.ok(title.length > 2 && text.length > 30 && text.length < 130, id)
    assert.ok(!text.includes('—'))
  }
  assert.ok(logEntries.thermal[1].startsWith('Warm air rises over sunny rock.'))
})

test('the takeoff has islands appear one by one, and the short one is short', () => {
  const full = takeoffTimeline(true, false)
  assert.ok(full.duration >= 7.5 && full.duration <= 8.5)
  assert.ok(takeoffTimeline(false, false).duration <= 2.2)
  const at = (u: number) => full.at(u)
  assert.equal(at(0).climb, 0)
  assert.ok(at(full.duration).reveal.every((r) => r === 1))
  assert.ok(at(full.duration).mist === 0)
  // Mist peaks between the valley and the sunlight.
  const peak = Math.max(...Array.from({ length: 80 }, (_, k) => at((k / 80) * full.duration).mist))
  assert.ok(peak > 0.9)
  assert.ok(at(full.cloudStart).mist < peak)
  const reveals = [0, 1, 2, 3].map((i) => {
    for (let k = 0; k <= 400; k++) if (at((k / 400) * full.duration).reveal[i] > 0.01) return k
    return 401
  })
  assert.ok(reveals[0] < reveals[1] && reveals[1] < reveals[2] && reveals[2] < reveals[3])
  // Reduced motion: nothing climbs, it only fades.
  const calm = takeoffTimeline(true, true)
  for (let k = 0; k <= 20; k++) assert.equal(calm.at((k / 20) * calm.duration).climb, 0)
  assert.ok(calm.duration <= 3.2)
})

const solvedSky = (over: Partial<Sky>) => ({ ...freshSky(), ...over }) as Sky

test('seen restores strictly and drops unknown ids', () => {
  const sky = restoreSky(
    solvedSky({
      seen: { boarded: true, arrived: [0, 9, -1, 0, 2.5 as number], unlocked: [3, 7], log: ['thermal', 'nope', 'thermal', 5 as unknown as string] },
    }),
    false,
  )
  assert.deepEqual(sky.seen, { boarded: true, arrived: [0], unlocked: [3], log: ['thermal'] })
  const junk = restoreSky(solvedSky({ seen: 'x' as unknown as Sky['seen'] }), false)
  assert.deepEqual(junk.seen, { boarded: false, arrived: [], unlocked: [], log: [] })
})

test('old saves count solved islands as arrived and an open Stormcrown as unlocked', () => {
  const old = restoreSky(solvedSky({ solved: [0, 1, 2], crew: [0, 1, 2], lead: 2 }), false)
  assert.deepEqual(old.seen, { boarded: true, arrived: [0, 1, 2], unlocked: [3], log: [] })
  const early = restoreSky(solvedSky({ solved: [0], crew: [] }), false)
  assert.deepEqual(early.seen?.arrived, [0])
  assert.deepEqual(early.seen?.unlocked, [])
  assert.equal(early.seen?.boarded, true)
  const fresh = restoreSky(freshSky(), false)
  assert.equal(fresh.seen?.boarded, false)
})

test('a new save with three guardians but no unlock record still owes the ceremony', () => {
  const sky = restoreSky(
    solvedSky({
      solved: [0, 1, 2],
      crew: [0, 1, 2],
      seen: { boarded: true, arrived: [0, 1, 2], unlocked: [], log: [] },
    }),
    false,
  )
  assert.deepEqual(sky.seen?.unlocked, [])
})

test('steering is remembered once it is learned, and older saves simply do not say', () => {
  const learned = restoreSky(solvedSky({ seen: { boarded: true, arrived: [], unlocked: [], log: [], steered: true } }), false)
  assert.equal(learned.seen?.steered, true)
  const odd = { boarded: true, arrived: [], unlocked: [], log: [], steered: 'yes' as unknown as boolean }
  assert.equal(restoreSky(solvedSky({ seen: odd }), false).seen?.steered, undefined)
})

test('every scene fires its marks in order, inside its own length', () => {
  for (const line of [
    takeoffTimeline(true, false),
    takeoffTimeline(false, false),
    takeoffTimeline(true, true),
    landingTimeline(true, false),
    landingTimeline(false, true),
    wayTimeline(false),
    wayTimeline(true),
    relightTimeline(false),
    relightTimeline(true),
    ...[0, 1, 2].flatMap((i) => [bloomTimeline(i, false), bloomTimeline(i, true)]),
  ]) {
    const at = line.marks.map((m) => m.at)
    assert.deepEqual(at, [...at].sort((a, b) => a - b))
    assert.ok(at.every((u) => u < line.duration))
  }
  assert.ok(wayTimeline(true).marks.some((m) => m.name === 'card'), 'the calm way in still shows the chart')
  assert.ok(wayTimeline(false).marks.some((m) => m.name === 'card' && m.keep))
  assert.equal(relightTimeline(true).at(1.5).beam, null, 'no sweeping beam in reduced motion')
  assert.ok(landingTimeline(true, false).duration <= 3.2, 'even a first landing is short')
})

// The one ceremony became two, on purpose: three guardians used to light the lighthouse before the child had.
test('three guardians only part the storm, and the lighthouse stays dark until the child lights it', () => {
  for (const calm of [false, true]) {
    const way = wayTimeline(calm)
    const end = way.at(way.duration)
    assert.equal(end.roll, PARTED)
    assert.ok(end.roll < 0.6, 'the storm is still there')
    assert.deepEqual(end.threads, [1, 1, 1])
    const light = relightTimeline(calm)
    assert.ok(light.marks.some((m) => m.name === 'ready' && m.at < light.hold), 'the child is asked before the wait')
    const waiting = light.at(light.hold)
    assert.equal(waiting.lamp, 0)
    assert.equal(waiting.clear, 0)
    assert.equal(waiting.roll, PARTED, 'it starts from the storm as the last scene left it')
    assert.equal(waiting.pan, 1, 'and the lighthouse is in view')
    const lit = light.at(light.duration)
    assert.deepEqual([lit.lamp, lit.clear, lit.roll], [1, 1, 1])
  }
})

test('a repair is shown on its island: the water, the bells or the lanterns first, then the guardian', () => {
  for (const i of [0, 1, 2]) {
    const line = bloomTimeline(i, false)
    assert.equal(line.at(0).flow, 0)
    const out = line.marks.find((m) => m.name === 'guardian')!
    assert.equal(line.at(out.at).flow, 1, 'the island has answered before anyone comes out')
    assert.ok(line.duration <= 4.6)
    const end = line.at(line.duration)
    assert.deepEqual([end.flow, end.guardian, end.fade], [1, 1, 1])
    const calm = bloomTimeline(i, true)
    assert.equal(calm.at(0).flow, 1, 'reduced motion fades in the end of it')
    assert.equal(calm.at(0).fade, 0)
  }
  assert.equal(bloomTimeline(2, false).at(4).night, 1)
  assert.equal(bloomTimeline(0, false).at(4).night, 0)
  // The scene starts from the pools as they were found and ends on the numbers the child made.
  const works = { sails: 3, turns: 4, tanks: [4, 4, 4], lights: [true, true, false, true, true] }
  assert.deepEqual(during(1, works, 0).tanks, [7, 4, 1])
  assert.deepEqual(during(1, works, 1).tanks, [4, 4, 4])
  assert.deepEqual(during(2, works, 0).lights, [false, false, false, false, false])
  assert.deepEqual(during(2, works, 0.15).lights, [true, false, false, false, true])
  assert.deepEqual(during(2, works, 1).lights, works.lights)
})
