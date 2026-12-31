import assert from 'node:assert/strict'
import { test } from 'node:test'
import { windAt, type Breeze } from '../src/play/wind'
import { airAt, profile, shelterIndex, type Shelter } from '../src/physics/air'
import { LOOSE, SEED_FALL, stepHeavy, stepLight, type Heavy, type Light } from '../src/physics/bodies'
import {
  GROUND_CELL,
  GROUND_MEMO_CAP,
  SOAKED_AT,
  WET_AT,
  FROST_GRIP,
  SNOW_GRIP,
  fieldsOf,
  gripOf,
  type FieldSources,
} from '../src/physics/fields'
import { BREATH_U0, THROW_H, breathe, lobTo, type Lungs } from '../src/physics/hands'
import { HELD_SEEDS, lettingGo } from '../src/physics/heads'
import { BARE, type White } from '../src/physics/frost'
import { heatFlux, patchIndex, plumeSpeed, riseAt, type Patch } from '../src/physics/heat'
import { eventLog } from '../src/physics/log'
import { AIR, BODY, H } from '../src/physics/units'
import type { RiverGeom } from '../src/physics/water'

// ---------------------------------------------------------------------------------------------------------
// A small stub world
//
// A straight river runs south from y = 0 between x = 100 and x = 140. A still pond lies round (-300, 0).
// East of x = 400 is a wall. A path runs east to west along y = 200. A rock lies at (-100, -100).
// The land rises to the east by `tilt` metres for each map unit.
// ---------------------------------------------------------------------------------------------------------

interface Stub {
  sim: number
  minute: number
  breeze: Breeze
  airC: number
  wet: number
  white: White
  factor: number
  tilt: number
  shelters: Shelter[]
  /** How many times the land's height was asked for. */
  heights: number
}

const RIVER: RiverGeom = {
  centre: () => 120,
  half: () => 20,
  curvature: () => 0,
  runs: (y) => y >= 0,
}
const ROCK: Patch = { x: -100, y: -100, r: 16, surface: 'rock' }
const inRiver = (x: number, y: number) => y >= 0 && Math.abs(x - 120) < 20
const inPond = (x: number, y: number) => Math.hypot(x + 300, y) < 20
const onPath = (_x: number, y: number) => Math.abs(y - 200) < 10

function stub(over: Partial<Stub> = {}): { s: Stub; src: FieldSources } {
  const s: Stub = {
    sim: 0,
    minute: 0,
    breeze: { windFrom: 270, windSpeed: 3 },
    airC: 20,
    wet: 0,
    white: BARE,
    factor: 1,
    tilt: 0,
    shelters: [],
    heights: 0,
    ...over,
  }
  const src: FieldSources = {
    seed: 7,
    sim: () => s.sim,
    minute: () => s.minute,
    breeze: () => s.breeze,
    airC: () => s.airC,
    wet: () => s.wet,
    white: () => s.white,
    riverFactor: () => s.factor,
    water: (x, y) => inRiver(x, y) || inPond(x, y),
    walkable: (x) => x <= 400,
    heightAt: (x) => {
      s.heights++
      return s.tilt * x
    },
    onPath,
    river: RIVER,
    patches: [ROCK],
    shelters: shelterIndex(s.shelters),
  }
  return { s, src }
}

// ---------------------------------------------------------------------------------------------------------
// Ground
// ---------------------------------------------------------------------------------------------------------

test('ground kinds: water, wall, path, rock, sand, mud and grass', () => {
  const { s, src } = stub()
  const f = fieldsOf(src)
  assert.equal(f.ground(120, 80).kind, 'water')
  assert.equal(f.ground(-304, 0).kind, 'water')
  assert.equal(f.ground(480, -80).kind, 'wall')
  assert.equal(f.ground(-200, 200).kind, 'path')
  assert.equal(f.ground(-96, -96).kind, 'rock')
  // Within 10 units of the bank is sand; farther out is grass again.
  assert.equal(f.ground(144, 80).kind, 'sand')
  assert.equal(f.ground(96, 80).kind, 'sand')
  assert.equal(f.ground(160, 80).kind, 'grass')
  // North of the river head there is no bank, so no sand.
  assert.equal(f.ground(144, -80).kind, 'grass')
  assert.equal(f.ground(0, 0).kind, 'grass')
  // A soaked path is mud. A path that is only wet is still a path.
  s.wet = WET_AT + 0.1
  assert.equal(f.ground(-200, 200).kind, 'path')
  s.wet = SOAKED_AT + 0.1
  assert.equal(f.ground(-200, 200).kind, 'mud')
  assert.equal(f.ground(0, 0).kind, 'grass')
})

test('water wins over a wall, and a wall over a path', () => {
  const { src } = stub()
  const f = fieldsOf({ ...src, walkable: () => false })
  assert.equal(f.ground(120, 80).kind, 'water')
  assert.equal(f.ground(-200, 200).kind, 'wall')
})

test('the brink of the water is shore, and not a wall for what is thrown over it', () => {
  // Nobody can stand on the nearest point of the grid that feet go by, because it lies in the water.
  const { src } = stub(),
    water = (x: number) => x >= 99
  const f = fieldsOf({ ...src, water, walkable: (x) => !water(Math.round(x / 4) * 4) })
  assert.equal(f.ground(98.5, 80).kind, 'sand')
  assert.equal(f.ground(99.5, 80).kind, 'water')
  // A real wall there is still a wall.
  assert.equal(fieldsOf({ ...src, water, walkable: (x) => x < 90 }).ground(93, 80).kind, 'wall')
})

test('slope is metres of rise per metre along the ground', () => {
  // 0.1 m of rise for each map unit is 0.2 m for each metre, because a metre is 2 map units.
  const { src } = stub({ tilt: 0.1 })
  const f = fieldsOf(src)
  const g = f.ground(0, 0)
  assert.ok(Math.abs(g.slope.x - 0.2) < 1e-12, `slope.x ${g.slope.x}`)
  assert.equal(g.slope.y, 0)
  // A north to south fall reads on y only.
  const f2 = fieldsOf({ ...src, heightAt: (_x, y) => -0.05 * y })
  const g2 = f2.ground(40, 40)
  assert.ok(Math.abs(g2.slope.y + 0.1) < 1e-12, `slope.y ${g2.slope.y}`)
  assert.ok(Math.abs(g2.slope.x) < 1e-12)
})

test('grip table', () => {
  assert.equal(gripOf('grass', 0, BARE), 1)
  assert.equal(gripOf('path', 0, BARE), 1)
  assert.equal(gripOf('grass', 0.5, BARE), 0.7)
  assert.equal(gripOf('path', 0.5, BARE), 0.7)
  assert.equal(gripOf('mud', 0.9, BARE), 0.45)
  assert.equal(gripOf('rock', 0, BARE), 0.9)
  assert.equal(gripOf('rock', 0.5, BARE), 0.6)
  for (const k of ['grass', 'path', 'rock', 'sand', 'mud', 'water', 'wall'] as const) {
    for (const wet of [0, 0.2, 0.5, 1])
      for (const white of [BARE, { hoar: 1, snow: 0 }, { hoar: 0, snow: 1 }, { hoar: 0.5, snow: 0.5 }]) {
        const g = gripOf(k, wet, white)
        // No ground in the valley is slicker than thick frost: a slide is felt, never out of the child's hands.
        assert.ok(g >= FROST_GRIP && g <= 1, `${k} ${wet}: ${g}`)
        // Something white on the ground never makes it grip better.
        assert.ok(g <= gripOf(k, wet, BARE))
      }
  }
  // CHANGED on purpose: frost was one flag that made every kind of ground 0.3, whether or not any was drawn. Now the
  // grip follows how thick the drawn frost is, hoar frost lies on the grass and not on the path, and snow on both.
  assert.equal(gripOf('grass', 0, { hoar: 1, snow: 0 }), FROST_GRIP)
  assert.ok(gripOf('grass', 0, { hoar: 0.5, snow: 0 }) > FROST_GRIP + 0.2, 'thin frost slips less than thick')
  assert.equal(gripOf('path', 0, { hoar: 1, snow: 0 }), 1, 'the path beside frosty grass is sure ground')
  assert.equal(gripOf('path', 0, { hoar: 0, snow: 1 }), SNOW_GRIP)
})

test('ground reports grip and wetness from the world, and frost is slippery', () => {
  const { s, src } = stub()
  const f = fieldsOf(src)
  assert.deepEqual([f.ground(0, 0).grip, f.ground(0, 0).wet], [1, 0])
  assert.equal(f.ground(-96, -96).grip, 0.9)
  s.wet = 0.5
  assert.deepEqual([f.ground(0, 0).grip, f.ground(0, 0).wet], [0.7, 0.5])
  assert.equal(f.ground(-96, -96).grip, 0.6)
  s.wet = 0.9
  assert.equal(f.ground(-200, 200).grip, 0.45)
  s.wet = 0
  s.white = { hoar: 1, snow: 0 }
  assert.equal(f.ground(0, 0).grip, FROST_GRIP)
  assert.equal(f.ground(-200, 200).grip, 1)
  s.white = { hoar: 0, snow: 1 }
  assert.equal(f.ground(0, 0).grip, SNOW_GRIP)
  assert.equal(f.ground(-200, 200).grip, SNOW_GRIP)
  // A broken wetness reading counts as dry.
  s.white = BARE
  s.wet = NaN
  assert.deepEqual([f.ground(0, 0).grip, f.ground(0, 0).wet], [1, 0])
})

test('ground memo: one answer per 8 unit cell, at most 4096 held, cleared when wet or frost changes', () => {
  const { s, src } = stub({ tilt: 0.01 })
  const f = fieldsOf(src)
  const first = f.ground(0, 0)
  assert.equal(s.heights, 4)
  // The same cell again: the very same answer, and the land is not asked.
  assert.equal(f.ground(3, -3), first)
  assert.equal(s.heights, 4)
  // The next cell is new work.
  f.ground(GROUND_CELL, 0)
  assert.equal(s.heights, 8)

  // Fill the memo to its cap. Nothing is forgotten yet.
  const { s: s2, src: src2 } = stub({ tilt: 0.01 })
  const g = fieldsOf(src2)
  for (let i = 0; i < GROUND_MEMO_CAP; i++) g.ground((i % 64) * GROUND_CELL, Math.floor(i / 64) * GROUND_CELL)
  assert.equal(s2.heights, GROUND_MEMO_CAP * 4)
  g.ground(0, 0)
  assert.equal(s2.heights, GROUND_MEMO_CAP * 4)
  // One more cell than the cap: the memo starts again, so an old cell is worked out afresh.
  g.ground(-GROUND_CELL, -GROUND_CELL)
  g.ground(0, 0)
  assert.equal(s2.heights, GROUND_MEMO_CAP * 4 + 8)

  // A change in wetness or frost clears it.
  const before = s.heights
  s.wet = 0.5
  assert.equal(f.ground(0, 0).grip, 0.7)
  assert.equal(s.heights, before + 4)
  s.white = { hoar: 1, snow: 0 }
  assert.equal(f.ground(0, 0).grip, FROST_GRIP)
  assert.equal(s.heights, before + 8)
  f.ground(0, 0)
  assert.equal(s.heights, before + 8)
})

test('the water edge is exact: ground is water just where there is a current', () => {
  // The lattice would round the bank to the nearest 8 units. A floating thing beaches where the ground stops
  // being water, so the ground and the current must agree at every point, not just at cell centres.
  const f = fieldsOf(stub().src)
  for (let x = 90; x <= 150; x += 0.5)
    for (const y of [80, 83, 87]) {
      const g = f.ground(x, y)
      assert.equal(g.kind === 'water', inRiver(x, y), `at ${x}, ${y}: ${g.kind}`)
      assert.equal(f.current(x, y) !== null, g.kind === 'water', `current at ${x}, ${y}`)
      assert.equal(f.depth(x, y) > 0 || Math.abs(x - 120) >= 20, true)
    }
  // The river head and the pond edge too.
  assert.equal(f.ground(120, -1).kind, 'grass')
  assert.equal(f.ground(120, 1).kind, 'water')
  for (let x = -330; x <= -270; x += 0.5)
    assert.equal(f.ground(x, 3).kind === 'water', inPond(x, 3), `pond at ${x}`)
  // Away from the edge the remembered answer itself comes back.
  assert.equal(f.ground(120, 80), f.ground(121, 81))
})

test('remembered ground never disagrees with the ground as it is now', () => {
  // Wetness creeps over the line where grass turns slippery. Whichever cell was asked first, all agree.
  const { s, src } = stub()
  const f = fieldsOf(src)
  s.wet = WET_AT - 0.01
  assert.equal(f.ground(0, 0).grip, 1)
  s.wet = WET_AT + 0.01
  assert.equal(f.ground(0, 0).grip, 0.7)
  assert.equal(f.ground(40, 40).grip, 0.7)
  s.wet = SOAKED_AT - 0.01
  assert.equal(f.ground(-200, 200).kind, 'path')
  s.wet = SOAKED_AT + 0.01
  assert.equal(f.ground(-200, 200).kind, 'mud')
})

test('a broken minute reading keeps the last heat answer and does no work', () => {
  const { s, src } = stub()
  s.minute = warmMinute(src.seed)
  const f = fieldsOf(src)
  const q = f.dQ()
  s.minute = NaN
  assert.equal(f.dQ(), q)
})

// ---------------------------------------------------------------------------------------------------------
// Air, water, heat, tidy
// ---------------------------------------------------------------------------------------------------------

test('wind is the air field on the sim clock, with the live jets and fronts', () => {
  const tree: Shelter = { x: 0, y: 0, r: 10, h: 10, porosity: 0.35 }
  const { s, src } = stub({ shelters: [tree], sim: 12.5 })
  const f = fieldsOf(src)
  assert.equal(f.t, 12.5)
  for (const [x, y, z] of [
    [30, 0, 1.3],
    [-200, 50, 2],
    [500, -400, 0.2],
  ]) {
    const want = airAt({ breeze: s.breeze, t: 12.5, shelters: src.shelters }, x, y, z)
    assert.deepEqual(f.wind(x, y, z), want)
  }
  // Behind the tree the wind is weaker than the same spot with no tree.
  const open = fieldsOf(stub({ sim: 12.5 }).src)
  assert.ok(
    Math.hypot(f.wind(30, 0, 1.3).x, f.wind(30, 0, 1.3).y) <
      0.7 * Math.hypot(open.wind(30, 0, 1.3).x, open.wind(30, 0, 1.3).y),
  )
  // A jet pushed into the field is felt at once, and the clock moving on changes the answer.
  const calm = f.wind(-200, 50, 1.3)
  f.jets.push({ x: -200, y: 50, dir: { x: 0, y: -1 }, u0: 10, born: 12.5, life: 1 })
  assert.ok(Math.abs(f.wind(-200, 50, 1.3).y - (calm.y - 10)) < 1e-9)
  s.sim = 40
  assert.equal(f.t, 40)
  assert.notDeepEqual(f.wind(500, -400, 1.3), airAt({ breeze: s.breeze, t: 12.5 }, 500, -400, 1.3))
})

test('tidy drops jets and fronts whose life is over and keeps the live ones', () => {
  const { s, src } = stub({ sim: 10 })
  const f = fieldsOf(src)
  f.jets.push({ x: 0, y: 0, dir: { x: 1, y: 0 }, u0: 10, born: 9, life: 0.5 })
  f.jets.push({ x: 0, y: 0, dir: { x: 1, y: 0 }, u0: 10, born: 9.8, life: 0.5 })
  f.fronts.push({ x: 0, y: 0, r: 70, gain: 0.8, born: 0, life: 9 })
  f.fronts.push({ x: 0, y: 0, r: 70, gain: 0.8, born: 5, life: 9 })
  // A jet at the very end of its life still blows, so it is kept.
  f.jets.push({ x: 0, y: 0, dir: { x: 1, y: 0 }, u0: 10, born: 9.5, life: 0.5 })
  f.tidy()
  assert.deepEqual(
    f.jets.map((j) => j.born),
    [9.8, 9.5],
  )
  assert.deepEqual(
    f.fronts.map((q) => q.born),
    [5],
  )
  s.sim = 20
  f.tidy()
  assert.equal(f.jets.length + f.fronts.length, 0)
  // The lists are the same arrays all along, so a caller may hold on to them.
  const jets = f.jets
  f.tidy()
  assert.equal(f.jets, jets)
})

test('current and depth: the river runs south, the pond stands still, the land has neither', () => {
  const { s, src } = stub()
  const f = fieldsOf(src)
  const mid = f.current(120, 80)
  assert.ok(mid && mid.y > 0.7 && Math.abs(mid.x) < 1e-9, JSON.stringify(mid))
  assert.ok(f.depth(120, 80) > 0.8)
  // Slower and shallower near the bank.
  const edge = f.current(136, 80)
  assert.ok(edge && edge.y > 0 && edge.y < mid.y)
  assert.ok(f.depth(136, 80) < f.depth(120, 80))
  // A full river runs faster.
  s.factor = 1.5
  assert.ok(Math.abs(f.current(120, 80)!.y - 1.5 * mid.y) < 1e-9)
  // The pond: water, but still.
  assert.deepEqual(f.current(-300, 0), { x: 0, y: 0 })
  assert.equal(f.depth(-300, 0), 0.5)
  // Land, and the dry channel line north of the head.
  assert.equal(f.current(0, 0), null)
  assert.equal(f.depth(0, 0), 0)
  assert.equal(f.current(120, -80), null)
})

/** A game minute at which sunlit rock gives the air more heat than grass does. */
function warmMinute(seed: number): number {
  for (let day = 150; day < 240; day++) {
    const m = day * 1440 + 13 * 60
    if (
      heatFlux('rock', m, seed) - heatFlux('grass', m, seed) > 60 &&
      heatFlux('soil', m, seed) - heatFlux('grass', m, seed) > 10
    )
      return m
  }
  throw new Error('no warm minute found')
}

test('heat over grass is worked out once for each 10 minute bucket', () => {
  const { s, src } = stub()
  s.minute = warmMinute(src.seed)
  const f = fieldsOf(src)
  const q = f.dQ()
  assert.equal(q.grass, 0)
  assert.equal(q.rock, heatFlux('rock', s.minute, src.seed) - heatFlux('grass', s.minute, src.seed))
  assert.equal(q.soil, heatFlux('soil', s.minute, src.seed) - heatFlux('grass', s.minute, src.seed))
  // Inside the bucket: the same object, untouched.
  s.minute += 9
  assert.equal(f.dQ(), q)
  // The next bucket: a fresh one.
  s.minute += 1
  const next = f.dQ()
  assert.notEqual(next, q)
  assert.equal(next.grass, 0)
})

test('rising air: over warm rock and bare path, none over grass, leaning downwind with height', () => {
  const { s, src } = stub({ breeze: { windFrom: 270, windSpeed: 0 } })
  s.minute = warmMinute(src.seed)
  const f = fieldsOf(src)
  const q = f.dQ()
  // Still air: the plume stands straight over its patch.
  assert.ok(Math.abs(f.rise(-100, -100, 1.3) - plumeSpeed(q.rock, 1.3, 20)) < 1e-12)
  assert.ok(f.rise(-100, -100, 1.3) > 0.2)
  assert.ok(Math.abs(f.rise(0, 200, 1.3) - plumeSpeed(q.soil, 1.3, 20)) < 1e-12)
  assert.ok(f.rise(0, 0, 1.3) < 1e-9)
  assert.equal(f.rise(-100, -100, 0), 0)
  assert.equal(f.rise(-100, -100, 9), 0)
  // A west wind carries the plume east as it climbs, never more than 70 units (it was 20: a real plume keeps
  // drifting while it climbs, and a seed caught in it stays with it for longer).
  s.breeze = { windFrom: 270, windSpeed: 3 }
  const z = 3
  const east = f.rise(-100 + 70, -100, z)
  const west = f.rise(-100 - 16 - 20, -100, z)
  assert.ok(Math.abs(east - plumeSpeed(q.rock, z, 20)) < 1e-12, 'full strength 70 units downwind of the middle')
  assert.ok(west < 0.05 * east, 'almost nothing the same way upwind')
  // Never negative, and nothing at all when no surface is warmer than grass.
  for (let x = -200; x <= 200; x += 25) assert.ok(f.rise(x, -100, 1.3) >= 0)
})

test('rising air is zero in a bucket where rock and soil give no more heat than grass', () => {
  const { s, src } = stub()
  // Search the small hours for a settled night.
  let found = false
  for (let day = 150; day < 200 && !found; day++) {
    s.minute = day * 1440 + 4 * 60
    const f = fieldsOf(src)
    const q = f.dQ()
    if (q.rock <= 0 && q.soil <= 0) {
      found = true
      assert.equal(f.rise(-100, -100, 1.3), 0)
      assert.equal(f.rise(0, 200, 1.3), 0)
    }
  }
  assert.ok(found, 'no settled night found')
})

// ---------------------------------------------------------------------------------------------------------
// Across modules
// ---------------------------------------------------------------------------------------------------------

/** Flies one lob from `from` at `to` over the field and returns where it first touched the ground. */
function lobLanding(
  f: ReturnType<typeof fieldsOf>,
  kind: Heavy['kind'],
  from: { x: number; y: number },
  to: { x: number; y: number },
) {
  const th = lobTo(from, to)
  const log = eventLog()
  const b: Heavy = {
    id: 1,
    kind,
    state: 'air',
    x: from.x,
    y: from.y,
    z: THROW_H * BODY,
    vx: th.vx,
    vy: th.vy,
    vz: th.vz,
    skips: 0,
    age: 0,
    by: 'hero',
    ox: from.x,
    oy: from.y,
    t0: 0,
  }
  for (let i = 0; i < 900; i++) {
    stepHeavy(b, H, f, log)
    const touch = log.all().find((q) => q.kind === 'bounced' || q.kind === 'rolled' || q.kind === 'rested')
    if (touch) return { x: touch.x, y: touch.y }
  }
  throw new Error(`${kind} never came down`)
}

test('a lob aimed with lobTo and flown by stepHeavy (real drag) lands within 12 units', () => {
  // Still air, flat dry grass. lobTo aims as if there were no air, so drag always leaves the throw a little
  // short, and more so for light things thrown far. Measured misses: a pebble 0.1 units at 40 and 7.7 at 300;
  // a stick 8.2 at 200; a cone 11.9 at 160. So each kind is held to 12 units out to the range given here.
  const f = fieldsOf(stub({ breeze: { windFrom: 270, windSpeed: 0 } }).src)
  const from = { x: -200, y: -300 }
  const reach = { pebble: 360, stick: 240, cone: 160 } as const
  for (const kind of ['pebble', 'cone', 'stick'] as const)
    for (const angle of [0, 1.1, 2.6, 4.4])
      for (const share of [0.15, 0.4, 0.7, 1]) {
        const d = reach[kind] * share
        const to = { x: from.x + Math.cos(angle) * d, y: from.y + Math.sin(angle) * d }
        const hit = lobLanding(f, kind, from, to)
        const miss = Math.hypot(hit.x - to.x, hit.y - to.y)
        assert.ok(miss <= 12, `${kind} thrown ${d.toFixed(0)} units missed by ${miss.toFixed(1)}`)
        // Short, never long, and on the line.
        const along = ((hit.x - from.x) * (to.x - from.x) + (hit.y - from.y) * (to.y - from.y)) / d
        assert.ok(
          along <= d + 1e-6 && along > d - 12.001,
          `${kind} landed ${along.toFixed(1)} along a ${d.toFixed(0)} unit lob`,
        )
      }
})

test('drag is real: a light cone lobbed far falls well short, and a pebble barely does', () => {
  const f = fieldsOf(stub({ breeze: { windFrom: 270, windSpeed: 0 } }).src)
  const from = { x: -200, y: -300 },
    to = { x: -200, y: -600 }
  const cone = lobLanding(f, 'cone', from, to),
    pebble = lobLanding(f, 'pebble', from, to)
  assert.ok(to.y - cone.y < -30, `cone short by ${(cone.y - to.y).toFixed(1)}`)
  assert.ok(pebble.y - to.y < 9 && pebble.y - to.y > 0, `pebble short by ${(pebble.y - to.y).toFixed(1)}`)
  assert.ok(LOOSE.cone.mass < LOOSE.pebble.mass)
})

test('a full breath through a jet empties a held head in under 0.4 s', () => {
  const { s, src } = stub({ breeze: { windFrom: 270, windSpeed: 2 } })
  const f = fieldsOf(src)
  const lungs: Lungs = { air: 1 }
  // The lips are at the mouth and the picked head is held 3 units in front of them.
  const mouth = { x: -200, y: -300 },
    dir = { x: 0, y: -1 },
    head = { x: mouth.x, y: mouth.y - 3 }
  let mask = 0,
    emptyAt = -1
  for (let i = 0; i < 60 && emptyAt < 0; i++) {
    s.sim = i * H
    f.tidy()
    const u = breathe(lungs, true, 1, H)
    assert.ok(u > 0 && u <= BREATH_U0)
    f.jets.push({ x: mouth.x, y: mouth.y, dir, u0: u, born: s.sim, life: H / 2 })
    const w = f.wind(head.x, head.y, 1.3)
    for (const k of lettingGo('held', mask, HELD_SEEDS, Math.hypot(w.x, w.y), s.breeze.windSpeed, true))
      mask |= 1 << k
    if (mask === (1 << HELD_SEEDS) - 1) emptyAt = (i + 1) * H
    assert.ok(f.jets.length <= 2, 'old breaths are tidied away')
  }
  assert.ok(emptyAt > 0 && emptyAt < 0.4, `emptied at ${emptyAt}`)
  // The same wind with no breath takes nothing from the held head.
  const still = fieldsOf(stub({ breeze: { windFrom: 270, windSpeed: 2 } }).src)
  const w = still.wind(head.x, head.y, 1.3)
  assert.deepEqual(lettingGo('held', 0, HELD_SEEDS, Math.hypot(w.x, w.y), 2, true), [])
})

test('a seed let go in the lee of a tree lands closer than one let go in the open', () => {
  const tree: Shelter = { x: -200, y: -300, r: 10, h: 10, porosity: 0.35 }
  const fly = (shelters: Shelter[]) => {
    const { s, src } = stub({ breeze: { windFrom: 270, windSpeed: 4 }, shelters })
    const f = fieldsOf(src)
    // 20 units downwind of the trunk, from hand height.
    const b: Light = {
      id: 1,
      kind: 'seed',
      x: tree.x + 20,
      y: tree.y,
      h: 16,
      vx: 0,
      vy: 0,
      vh: 0,
      age: 0,
      n: 0,
      by: 'hero',
      ox: tree.x + 20,
      oy: tree.y,
      lo: 16,
      up: 0,
      windSum: 0,
      rose: false,
    }
    let end = 'air'
    for (let i = 0; i < 6000 && end === 'air'; i++) {
      s.sim = i * H
      end = stepLight(b, H, f, SEED_FALL)
    }
    assert.equal(end, 'down')
    return { far: Math.hypot(b.x - b.ox, b.y - b.oy), wind: b.windSum / b.age }
  }
  const lee = fly([tree]),
    open = fly([])
  assert.ok(lee.far < 0.8 * open.far, `lee ${lee.far.toFixed(1)} against open ${open.far.toFixed(1)}`)
  assert.ok(lee.wind < open.wind)
  assert.ok(open.far > AIR)
})

// ---------------------------------------------------------------------------------------------------------
// What the review of the first version found
// ---------------------------------------------------------------------------------------------------------

test('the patch index gives the same rise as asking every patch', () => {
  const patches: Patch[] = Array.from({ length: 60 }, (_, i) => ({
    x: ((i * 137) % 700) - 350,
    y: ((i * 211) % 700) - 350,
    r: 8 + (i % 5) * 6,
    surface: 'rock',
  }))
  const near = patchIndex(patches),
    q = { grass: 0, soil: 0, rock: 130 },
    still = { x: 0, y: 0 }
  let asked = 0,
    points = 0
  for (let x = -420; x <= 420; x += 17)
    for (let y = -420; y <= 420; y += 17) {
      const some = near(x, y)
      asked += some.length
      points++
      assert.ok(Math.abs(riseAt(some, q, 20, x, y, 1.3, still) - riseAt(patches, q, 20, x, y, 1.3, still)) < 1e-6)
    }
  assert.ok(asked / points < 6, `about ${(asked / points).toFixed(1)} patches are looked at, not ${patches.length}`)
})

test('the open wind is the same gust at the same spot and height, with the shelter left out', () => {
  const { s, src } = stub({ shelters: [{ x: 0, y: 0, r: 20, h: 12, porosity: 0.35 }] })
  const f = fieldsOf(src)
  for (let t = 0; t < 60; t += 3.7) {
    s.sim = t
    // Far from the tree the two are one, in a lull as in a gust: a lull must never read as shelter.
    const here = f.wind(-300, 250, 1.3),
      open = f.open!(-300, 250, 1.3)
    assert.deepEqual(here, open)
    const w = windAt(s.breeze, 30, 0, t)
    const lee = Math.hypot(f.open!(30, 0, 1.3).x, f.open!(30, 0, 1.3).y)
    assert.ok(Math.abs(lee - Math.hypot(w.x, w.y) * profile(1.3)) < 1e-12)
    assert.ok(Math.hypot(f.wind(30, 0, 1.3).x, f.wind(30, 0, 1.3).y) < 0.7 * lee, 'and behind the tree it is weaker')
  }
})
