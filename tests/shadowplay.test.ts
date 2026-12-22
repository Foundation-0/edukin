import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Trails, distance, home, sign, water, type Point } from '../src/land'
import { BEANS_AT } from '../src/living/reach'
import { specimenBlocks, specimensOf, trailDistance } from '../src/living/specimens'
import { stepHeavy, type Heavy } from '../src/physics/bodies'
import { eventLog } from '../src/physics/log'
import type { Fields } from '../src/physics/types'
import { BODY, H } from '../src/physics/units'
import { sites } from '../src/sites'
import { GALLOP, freshLife } from '../src/play/kinlife'
import {
  DUSK,
  KIN_TALES,
  LAMP,
  LAMP_NEAR,
  SHEET,
  SHEET_D,
  STORY,
  TALE_HALF,
  TALE_KINDS,
  TALE_POINTS,
  TALE_S,
  TALE_TOP,
  behindSheet,
  castOn,
  danceAt,
  eveningOf,
  freshCloth,
  freshMonster,
  giantAt,
  HEM_GIVES,
  hemOut,
  hemSway,
  holdAt,
  keepTale,
  lampLit,
  mayShow,
  monsterLook,
  playTale,
  restoreShown,
  restoreTales,
  sheetLean,
  stepMonster,
  stepSheet,
  stillOf,
  storyAt,
  storySeconds,
  taleKeeper,
  taleSeconds,
  tellings,
  tonight,
  touches,
  type MonsterEvent,
  type MonsterPart,
  type MonsterWorld,
  type Tale,
  type TaleKind,
  type TalePoint,
} from '../src/play/shadowplay'

// The sheet and the lamp, as rules alone (src/play/shadowplay.ts): no screen.

const near = (a: number, b: number, by = 1e-9, what = '') =>
  assert.ok(Math.abs(a - b) <= by, `${what} ${a} is not ${b}`)
/** Somebody `d` units before the lamp. */
const body = (d: number, o: Partial<{ x: number; z: number; h: number; w: number }> = {}) => ({
  x: LAMP.x + (o.x ?? 0),
  y: LAMP.y - d,
  z: o.z ?? 0,
  h: o.h ?? 23,
  w: o.w,
})

// ---------- the shadows ----------

test('by the cloth you are your own size, half way twice, and by the lamp a giant', () => {
  assert.equal(SHEET_D, LAMP.y - SHEET.y)
  assert.equal(castOn(body(60))!.k, 1)
  assert.equal(castOn(body(30))!.k, 2)
  assert.equal(castOn(body(10))!.k, 6)
})

test('at the cloth the shadow stands where the body stands and is as tall as it is', () => {
  const c = castOn(body(60, { x: 9 }))!
  assert.deepEqual([c.x, c.bottom, c.top, c.foot], [LAMP.x + 9, 0, 23, 0])
})

test('the edge of a shadow, the edge of the body and the flame are on one line', () => {
  for (const d of [12, 25, 41, 58]) {
    const c = castOn(body(d, { x: 3, z: 6, h: 7 }))!
    // Climb per unit of ground from the flame to the body, and on from there to the cloth, are the same.
    near((13 - LAMP.z) / d, (c.foot + 7 * c.k - LAMP.z) / SHEET_D, 1e-9, 'up')
    near(3 / d, (c.x - LAMP.x) / SHEET_D, 1e-9, 'across')
  }
})

test('a shadow is cut off at the edges of the cloth, but the picture keeps its size', () => {
  const c = castOn(body(15, { h: 38 }))!
  assert.deepEqual([c.bottom, c.top], [0, SHEET.h])
  assert.equal(c.foot, -30, 'the feet are under the flame, so their shadow would fall below the hem')
})

test('nothing is cast from behind the lamp, beyond the sheet, right beside the flame or past the cloth', () => {
  for (const d of [-5, 0, LAMP_NEAR - 0.1, 60.1, 90, NaN]) assert.equal(castOn(body(d)), null, `${d}`)
  assert.ok(castOn(body(LAMP_NEAR)))
  assert.equal(castOn(body(30, { x: 15 })), null, 'its middle falls 30 from the middle of the cloth')
  assert.ok(castOn(body(30, { x: 15, w: 6 })), 'but the edge of a wide one is still on it')
  assert.equal(castOn(body(30, { z: 26, h: 5 })), null, 'over the top of it')
  assert.equal(castOn({ ...body(30), x: NaN }), null)
})

test('a thing is held where its shadow is wanted', () => {
  for (const [x, z, d] of [
    [-20, 3, 30],
    [11, 33, 30],
    [4, 12, 50],
  ]) {
    const c = castOn({ ...holdAt(x, z, d), h: 1 })!
    near(c.x - SHEET.x, x)
    near(c.foot, z)
  }
})

// ---------- the place ----------

test('the sheet and the lamp stand on clear ground, hide nothing a child needs and leave the paths free', () => {
  const ground = new Trails(specimenBlocks('valley')),
    door = { x: home.x - 16, y: home.y + 16 }
  // No path (49 wide with its faint edge) runs behind the cloth, under it or its poles, or by the lamp. No water does.
  for (let dx = -34; dx <= 34; dx += 2)
    for (let up = 0; up <= SHEET.h; up += 4) {
      assert.ok(trailDistance(SHEET.x + dx, SHEET.y - up) > 24.5, `a path at ${dx}, ${up}`)
      assert.ok(!water(SHEET.x + dx, SHEET.y - up), `water at ${dx}, ${up}`)
    }
  assert.ok(trailDistance(LAMP.x, LAMP.y) > 24.5)
  // Everywhere in the light somebody can stand, and the friend beside it where it runs after its shadows.
  for (let d = 0; d <= SHEET_D; d += 4)
    for (let dx = -12 - (16 * d) / 60; dx <= 12 + (16 * d) / 60; dx += 4)
      assert.ok(ground.walkable(LAMP.x + dx, LAMP.y - d), `${dx}, ${d}`)
  for (const side of [-1, 1]) assert.ok(ground.walkable(holdAt(side * 43, 0, 52).x, holdAt(0, 0, 52).y))
  // Nothing stands in front of the cloth or of the lamp. (The largest pictures there are: src/art/specimens.ts.)
  const size: Record<string, number[]> = {
    tree: [126, 120],
    shrub: [74, 62],
    rock: [58, 58],
    flower: [66, 46],
    fungus: [70, 28],
    water: [6, 10],
    structure: [112, 104],
  }
  for (const s of specimensOf('valley')) {
    if (s.taxon === 'bridge') continue
    const [w, h] = (size[s.kind] ?? [100, 64]).map((v) => v * s.scale)
    for (const [x, y, half] of [
      [SHEET.x, SHEET.y, SHEET.w / 2],
      [LAMP.x, LAMP.y, 8],
    ])
      assert.ok(
        s.y <= y || Math.abs(s.x - x) >= half + w / 2 || s.y - h >= y - 1,
        `${s.id} hides it from ${s.x}, ${s.y}`,
      )
  }
  // The cloth stands in front of no flag, and not of the signpost, the bean beds or the moored airship (72 wide).
  for (const [p, half] of [
    ...sites.map((q) => [q, 15] as const),
    [sign, 3],
    [BEANS_AT, 28],
    [{ x: -55, y: -43 }, 36],
  ] as const)
    assert.ok(
      Math.abs(p.x - SHEET.x) > SHEET.w / 2 + half || p.y > SHEET.y || p.y < SHEET.y - SHEET.h - 2,
      `${p.x}, ${p.y}`,
    )
  // And there is a way there from the door of the cottage: a few seconds of walking.
  const way = ground.route(door, { x: LAMP.x, y: LAMP.y - 20 })
  assert.ok(distance(way.at(-1)!, { x: LAMP.x, y: LAMP.y - 20 }) < 4)
  assert.ok(way.length * Trails.step < 104 * 4, `${way.length} steps`)
})

test('only what is close behind the cloth is hidden by it', () => {
  assert.ok(behindSheet({ x: SHEET.x + 20, y: SHEET.y - 10 }))
  assert.ok(
    !behindSheet({ x: SHEET.x + 20, y: SHEET.y + 1 }) && !behindSheet({ x: SHEET.x, y: SHEET.y - 60 }),
  )
  assert.ok(!behindSheet({ x: SHEET.x + 50, y: SHEET.y - 10 }))
})

test('there is no lamp by day, and none before there is a friend', () => {
  assert.ok(lampLit(0.4, true))
  assert.ok(!lampLit(0.4, false) && !lampLit(DUSK, true))
})

test('the wind lifts the cloth, a wet one less, and none lifts it level', () => {
  const dry = sheetLean(4, 0)
  assert.ok(dry > 0.3 && dry < 1, `${dry}`)
  assert.ok(sheetLean(4, 1) < 0.65 * dry)
  assert.equal(sheetLean(-4, 0), -dry)
  assert.ok(sheetLean(40, 0) < Math.PI / 2)
  for (const v of [0, 1e-9, NaN, Infinity]) assert.equal(sheetLean(v, 0), 0)
  // Worked by hand: at 4 m/s the push is 11.52 N on a square metre that weighs 8.83 N.
  near(11.52 * Math.cos(dry) ** 2, 8.829 * Math.sin(dry), 1e-6)
})

test('wind across the line holds the cloth out, and the same wind along it only drags at it', () => {
  const blown = (x: number, y: number, wet = 0) => {
    const c = freshCloth()
    for (let i = 0; i < 900; i++) stepSheet(c, { wind: { x, y }, wet, lit: false, reduced: false }, H)
    return { out: hemOut(c), sway: hemSway(c), c }
  }
  const south = blown(0, 3),
    north = blown(0, -3),
    east = blown(3, 0)
  assert.ok(south.out > 10 && south.sway === 0, `${south.out}`)
  // Blown away from us it is lifted and goes up the picture as well, so there it comes farther.
  assert.ok(north.out < -south.out, `${north.out}`)
  assert.ok(east.out === 0 && east.sway > 1.5 && east.sway < 4, `${east.sway}`)
  near(blown(-3, 0).sway, -east.sway, 1e-9)
  assert.ok(blown(3, 0, 1).sway < 0.5 * east.sway && blown(0, 3, 1).out < 0.7 * south.out, 'wet it is heavy')
  assert.equal(blown(40, 0).sway, HEM_GIVES)
  assert.ok(blown(NaN, NaN).c.out.x === 0 && blown(NaN, NaN).c.aside.x === 0)
})

test('it swings and comes to rest where the wind holds it, and hangs flat for the shadows', () => {
  const c = freshCloth(),
    air = { wind: { x: 0, y: 3 }, wet: 0, lit: false, reduced: false },
    aim = sheetLean(3, 0)
  let most = 0
  for (let i = 0; i < 600; i++) {
    stepSheet(c, air, H)
    most = Math.max(most, c.out.x)
  }
  assert.ok(most > aim * 1.15, 'past it, and back')
  near(c.out.x, aim, 0.001)
  for (let i = 0; i < 180; i++) stepSheet(c, { ...air, lit: true }, H)
  near(c.out.x, 0, 0.001)
  c.out.x = c.aside.x = 0.5
  stepSheet(c, { ...air, reduced: true }, H)
  assert.deepEqual(c, freshCloth())
})

// ---------- the tales ----------

const track = (p: TalePoint[], k: TaleKind = 'roll', d = 3): Tale => ({ d, k, p })
const line = (n = 5, k: TaleKind = 'roll', d = 3) =>
  track(
    Array.from({ length: n }, (_, i): TalePoint => [i * 10, 0, 0, i * 0.5]),
    k,
    d,
  )

const lake: Fields & { t: number } = {
  t: 0,
  wind: () => ({ x: 0, y: 0 }),
  rise: () => 0,
  current: () => ({ x: 0, y: 0 }),
  depth: () => 1,
  ground: () => ({ kind: 'water', slope: { x: 0, y: 0 }, grip: 1, wet: 1 }),
}
/** A real stone, thrown low over still water, with every step of it noted. */
function skipped() {
  const b: Heavy = {
      id: 1,
      kind: 'pebble',
      state: 'air',
      x: 0,
      y: 0,
      z: 0.08 * BODY,
      vx: 6 * BODY,
      vy: 0,
      vz: 0,
      skips: 0,
      age: 0,
      by: 'hero',
      ox: 0,
      oy: 0,
      t0: 40,
    },
    log = eventLog(),
    keeper = taleKeeper(),
    raw: TalePoint[] = []
  lake.t = 40
  while (b.state === 'air') {
    keeper.note('throw', b, lake.t)
    raw.push([b.x, b.y, b.z, lake.t - 40])
    const seen = log.all().length
    lake.t += H
    stepHeavy(b, H, lake, log)
    for (const f of log.all().slice(seen))
      if (f.kind === 'skipped') keeper.note('throw', { x: f.x, y: f.y, z: 0 }, lake.t)
  }
  const at = log
    .all()
    .filter((f) => f.kind === 'skipped')
    .map((f) => f.t - 40)
  return { tale: keeper.close('throw', 3)!, raw, at }
}

test('the track of a real skipping stone fits in a save and still has its skips, each at its own time', () => {
  const { tale, raw, at } = skipped()
  assert.ok(at.length >= 4 && tale.p.length <= TALE_POINTS, `${at.length}`)
  // The last few hardly leave the water (a unit is under 2 cm). Those that it can be seen to rise from are in the tale.
  const clear = at.filter((t, i) => raw.some((q) => q[3] > t && q[3] < (at[i + 1] ?? 9) && q[2] > 0.25))
  assert.ok(clear.length >= 2)
  assert.equal(touches(tale).length, clear.length)
  touches(tale).forEach((t, i) => near(t, clear[i], 0.006, 'a touch at'))
  near(taleSeconds(tale), raw.at(-1)![3], H + 0.01)
  for (const [x, , z, t] of raw) {
    // The step that touched holds the touch, not where it was a moment later.
    if (at.some((q) => Math.abs(q - t) < H / 2)) continue
    const i = Math.max(
        1,
        tale.p.findIndex((q) => q[3] >= t - 0.006),
      ),
      [a, b] = [tale.p[i - 1], tale.p[i]],
      u = (t - a[3]) / (b[3] - a[3])
    near(a[0] + (b[0] - a[0]) * u, x, 5, `along at ${t}`)
    near(a[2] + (b[2] - a[2]) * u, z, 0.6, `up at ${t}`)
  }
  assert.deepEqual(restoreTales(JSON.parse(JSON.stringify([tale]))), [tale])
})

test('the friend hops at each touch and is down again for the next', () => {
  for (const tale of [
    skipped().tale,
    track([
      [0, 0, 20, 0],
      [20, 0, 0, 0.5],
      [30, 0, 9, 0.8],
      [40, 0, 0, 1.1],
      [45, 0, 3, 1.2],
      [50, 0, 0, 1.3],
    ]),
  ]) {
    const at = touches(tale)
    assert.ok(at.length >= 2)
    for (const [i, t] of at.entries()) {
      near(danceAt(tale, t), 0, 1e-6)
      assert.ok(danceAt(tale, t + Math.min(0.14, ((at[i + 1] ?? 9) - t) / 2)) > 0.1, `it hops at ${t}`)
    }
    let was = 0
    for (let s = 0; s < taleSeconds(tale) + 1; s += 0.002) {
      const z = danceAt(tale, s)
      assert.ok(z >= 0 && z <= 6 + 1e-9 && Math.abs(z - was) < 0.4, `a jump at ${s}`)
      was = z
    }
    assert.equal(was, 0)
  }
})

test('of something long it keeps the end, and the seconds still begin at nought', () => {
  const k = taleKeeper()
  for (let i = 0; i <= 60 * 14; i++) k.note('race', { x: i, y: 0, z: 0 }, 100 + i / 60)
  const t = k.close('race', 2)!
  assert.equal(t.p[0][3], 0)
  assert.ok(taleSeconds(t) <= TALE_S && taleSeconds(t) > TALE_S - 0.1)
  assert.equal(t.p.at(-1)![0], 840)
  assert.equal(k.close('race', 2), undefined, 'told once')
})

test('nothing is told of what did not move, of one moment, or of what came to nothing', () => {
  const k = taleKeeper(),
    at = { x: 5, y: 5, z: 0 }
  assert.equal(k.close('idea', 1), undefined)
  k.note('idea', at, 1)
  assert.equal(k.close('idea', 1), undefined)
  for (let t = 0; t < 3; t += 0.1) k.note('idea', { ...at, x: 5 + Math.sin(t) }, t)
  assert.equal(k.close('idea', 1), undefined)
  for (let t = 0; t < 3; t += 0.1) k.note('catch', { ...at, x: 20 * t }, t)
  k.drop('catch')
  assert.equal(k.close('catch', 1), undefined)
})

test('a note that is no number is not kept, and after a silence it is about something new', () => {
  const k = taleKeeper()
  k.note('roll', { x: 500, y: 0, z: 0 }, 1)
  for (let t = 9; t < 10; t += 0.1) k.note('roll', { x: 10 * t, y: 0, z: 0 }, t)
  k.note('roll', { x: NaN, y: 0, z: 0 }, 9.95)
  k.note('roll', { x: 0, y: 0, z: 0 }, NaN)
  const t = k.close('roll', 1)!
  near(t.p[0][0], 90, 1e-6)
  assert.ok(taleSeconds(t) < 1.01 && t.p.flat().every(Number.isFinite))
})

test('a touch noted in the step it happened in counts, whichever of the two notes comes first', () => {
  for (const first of ['body', 'fact']) {
    const k = taleKeeper()
    for (let i = 0; i <= 60; i++) {
      const at = { x: 2 * i, y: 0, z: 0.4 * Math.abs(30 - i) + 1 },
        both = i === 30 ? [at, { ...at, z: 0 }] : [at]
      for (const q of first === 'body' ? both : both.reverse()) k.note('throw', q, i / 60)
    }
    const t = k.close('throw', 1)!
    assert.deepEqual(touches(t), [0.5], first)
    assert.ok(
      t.p.some((q) => q[2] === 0),
      first,
    )
  }
})

test('three tales a day, one of each kind, the newest, in the order they happened', () => {
  const list: Tale[] = []
  for (const k of ['throw', 'roll', 'race'] as const) keepTale(list, line(4, k))
  const two = [line(4, 'roll'), line(4, 'throw')],
    newer = line(5, 'roll')
  keepTale(two, newer)
  assert.equal(two.length, 2, 'one of a kind')
  assert.equal(two[1], newer)
  const again = line(6, 'throw')
  keepTale(list, again)
  assert.deepEqual(
    list.map((t) => t.k),
    ['roll', 'race', 'throw'],
  )
  assert.equal(list[2], again)
  keepTale(list, line(4, 'catch'))
  assert.deepEqual(
    list.map((t) => t.k),
    ['race', 'throw', 'catch'],
  )
  keepTale(list, line(4, 'idea', 4))
  assert.deepEqual(
    list.map((t) => [t.k, t.d]),
    [['idea', 4]],
    'a new day begins with nothing',
  )
  keepTale(list, line(4, 'roll', 3))
  assert.equal(list.length, 1, 'and yesterday does not come back')
})

test('a tale plays at its own pace, ends on time and stays on the cloth', () => {
  const uneven = track([
    [0, 0, 0, 0],
    [10, 0, 0, 2],
    [40, 0, 0, 3],
  ])
  const at = (s: number) => playTale(uneven, s)
  assert.ok(!at(2.99).done && at(3).done && at(99).done)
  // The first ten units take two seconds and the other thirty one.
  near((at(2).x - at(0).x) / (at(3).x - at(0).x), 0.25)
  near((at(1).x - at(0).x) * 2, at(2).x - at(0).x)
  assert.deepEqual(playTale(uneven, 99), playTale(uneven, 3))
  for (const t of [
    uneven,
    skipped().tale,
    track([
      [0, 0, 300, 0],
      [0, 900, 0, 1],
      [-900, 3, 40, 8],
    ]),
  ])
    for (let s = -1; s < 9; s += 0.05) {
      const q = playTale(t, s)
      assert.ok(Math.abs(q.x) <= TALE_HALF && q.z >= 0 && q.z <= TALE_TOP, JSON.stringify(q))
    }
})

test('what went east goes right, what went west goes left, and nothing is blown up out of its shape', () => {
  const run = (dx: number, dy: number, z = 0): Tale =>
    track([
      [0, 0, 0, 0],
      [dx / 2, dy / 2, z, 1],
      [dx, dy, 0, 2],
    ])
  const way = (t: Tale) => playTale(t, 2).x - playTale(t, 0).x
  assert.ok(way(run(100, 5)) > 40 && way(run(-100, 5)) < -40 && way(run(0, -100)) > 40)
  // As high as it is long, on the ground and on the cloth.
  const high = run(60, 0, 60)
  near(playTale(high, 1).z, way(high), 1e-9)
  // A small thing is at most doubled, as it would be half way to the lamp.
  near(way(run(8, 0)), 16)
})

test('a save gives back what it was given, and nothing that is not a tale', () => {
  const good = [line(2), line(24, 'race'), line(4, 'idea')]
  // 24 points half a second apart are more than 8 seconds long.
  good[1].p = good[1].p.map(([x, y, z, t]): TalePoint => [x, y, z, t / 2])
  assert.deepEqual(restoreTales(JSON.parse(JSON.stringify(good))), good)
  const ok = line(3)
  const bad: [string, unknown][] = [
    ['an unknown kind', { ...ok, k: 'constructor' }],
    ['no kind', { d: 3, p: ok.p }],
    ['half a day', { ...ok, d: 2.5 }],
    ['a day before the first', { ...ok, d: -1 }],
    ['one point', { ...ok, p: ok.p.slice(0, 1) }],
    ['too many points', track(Array.from({ length: 25 }, (_, i): TalePoint => [i, 0, 0, i / 4]))],
    [
      'time that stands',
      track([
        [0, 0, 0, 1],
        [20, 0, 0, 1],
      ]),
    ],
    [
      'time that falls',
      track([
        [0, 0, 0, 0],
        [20, 0, 0, 2],
        [30, 0, 0, 1],
      ]),
    ],
    [
      'too long',
      track([
        [0, 0, 0, 0],
        [20, 0, 0, 8.1],
      ]),
    ],
    [
      'no number',
      track([
        [0, 0, 0, 0],
        [NaN, 0, 0, 1],
      ]),
    ],
    [
      'a word',
      {
        ...ok,
        p: [
          [0, 0, 0, 0],
          ['20', 0, 0, 1],
        ],
      },
    ],
    [
      'a null',
      {
        ...ok,
        p: [
          [0, 0, 0, 0],
          [null, 0, 0, 1],
        ],
      },
    ],
    [
      'three numbers',
      {
        ...ok,
        p: [
          [0, 0, 0],
          [20, 0, 1],
        ],
      },
    ],
    [
      'off the map',
      track([
        [0, 0, 0, 0],
        [5000, 0, 0, 1],
      ]),
    ],
    [
      'under the ground',
      track([
        [0, 0, -3, 0],
        [20, 0, 0, 1],
      ]),
    ],
    ['a hole', { ...ok, p: [[0, 0, 0, 0], Object.assign(new Array(4), [20]), [30, 0, 0, 2]] }],
    ['no list', { ...ok, p: { length: 2 } }],
    [
      'nothing that moved',
      track([
        [0, 0, 0, 0],
        [1, 0, 0, 1],
      ]),
    ],
  ]
  for (const [what, one] of bad) {
    assert.equal(restoreTales([one]), undefined, what)
    assert.deepEqual(restoreTales([one, ok]), [ok], `${what} takes nothing else with it`)
  }
  for (const raw of [undefined, null, 7, 'x', {}, [], [null, 3, []]])
    assert.equal(restoreTales(raw), undefined)
  assert.equal(restoreTales(TALE_KINDS.map((k) => line(3, k)))!.length, 3)
  for (const raw of [undefined, null, NaN, -1, 1.5, '3', Infinity]) assert.equal(restoreShown(raw), undefined)
  assert.equal(restoreShown(12), 12)
})

// ---------- the evening ----------

test('an evening belongs to the day before it, past midnight too', () => {
  const nine = 5 * 1440 + 21 * 60
  assert.equal(eveningOf(nine), 5)
  assert.equal(eveningOf(nine + 4 * 60), 5)
  assert.equal(eveningOf(nine + 9 * 60), 6)
  assert.equal(eveningOf(0), 0)
})

test('one thing an evening: the story when there is one, and never the monster beside it', () => {
  const at = (day: number) => day * 1440 + 21 * 60
  assert.equal(tonight([line()], at(3)), 'story')
  assert.equal(tonight([line()], at(3), 3), undefined)
  assert.equal(tonight([line()], at(4)), 'monster', 'yesterday is not told')
  assert.equal(tonight(undefined, at(5), 4), 'rabbit')
  assert.equal(tonight([line()], at(3) + 5 * 60), 'story', 'past midnight it is still that evening')
})

test('on a dark winter morning nothing is shown, so the evening to come still has its story', () => {
  for (const clock of [6, 7, 8, 11.9]) {
    assert.equal(tonight(undefined, 4 * 1440 + clock * 60, 3), undefined, `${clock}`)
    assert.equal(tonight([line(5, 'roll', 4)], 4 * 1440 + clock * 60, 3), undefined, `${clock}`)
  }
  assert.equal(tonight([line(5, 'roll', 4)], 4 * 1440 + 16 * 60, 3), 'story')
  assert.equal(tonight(undefined, NaN), undefined)
})

test('it waits for a child who keeps still, with the friend there and the lamp lit', () => {
  const i = {
    lit: true,
    hero: { x: SHEET.x + 20, y: SHEET.y + 30 },
    kin: { x: SHEET.x, y: SHEET.y + 50 },
    still: 4,
  }
  assert.ok(mayShow(i))
  assert.ok(!mayShow({ ...i, hero: { x: SHEET.x, y: SHEET.y - 20 } }), 'not from behind the cloth')
  assert.ok(!mayShow({ ...i, lit: false }) && !mayShow({ ...i, still: 3.9 }))
  assert.ok(
    !mayShow({ ...i, hero: { x: SHEET.x + 71, y: SHEET.y } }) && !mayShow({ ...i, kin: { x: 0, y: 0 } }),
  )
})

test('the shadow of the story is the shadow of the thing held up, for as long as it really took', () => {
  const tales = [skipped().tale, line(5)],
    all = storySeconds(tales, false)
  // The stone is over so soon that it is told three times. Each time it takes as long as it took.
  assert.deepEqual(tales.map(tellings), [3, 1])
  near(all, STORY.show + 3 * taleSeconds(tales[0]) + 2 * STORY.again + 2 + 2 * STORY.rest + STORY.lean)
  const told = [0, 0]
  for (let s = 0; s < all; s += H) {
    const f = storyAt(tales, s, false)
    if (f.part === 'tale') told[f.i] += H
    if (f.hold) {
      const c = castOn({ ...f.hold, h: 1 })!
      near(c.x - SHEET.x, f.at!.x)
      near(c.foot, f.at!.z)
    }
  }
  near(told[0], 3 * taleSeconds(tales[0]), 0.06)
  near(told[1], 2, 0.02)
  assert.equal(storyAt(tales, all - 0.01, false).part, 'lean')
  assert.equal(storyAt(tales, all + 0.01, false).part, 'over')
})

test('in a tale of its own the friend is the shadow, and hops as high as it hopped', () => {
  assert.deepEqual(KIN_TALES, ['catch', 'idea'])
  const leap = track(
      [
        [0, 0, 0, 0],
        [30, 0, 0, 1],
        [36, 0, 14, 1.2],
        [42, 0, 0, 1.4],
      ],
      'catch',
    ),
    f = storyAt([leap], STORY.show + 1.2, false)
  assert.equal(f.hold, undefined)
  const c = castOn({ ...f.kin!, h: 23, w: 24 })!,
    stood = castOn({ ...f.kin!, z: 0, h: 23, w: 24 })!
  near(c.x - SHEET.x, f.at!.x)
  near(c.foot - stood.foot, f.at!.z)
})

test('the friend never has to run faster in its own tale than it did, or hop higher', () => {
  // A short dash at full speed, and a little hop: on the cloth it is told as large as its shadow is there, no larger.
  const dash = track(
      [
        [0, 0, 0, 0],
        [17, 0, 8, 0.1],
        [34, 0, 0, 0.2],
      ],
      'catch',
    ),
    at = (s: number) => storyAt([dash], STORY.show + s, false).kin!
  near(at(0.1).x - at(0).x, 17)
  near(at(0.1).z, 8)
})

test('with less motion each tale is one still shadow, three seconds long, and the same ones are told', () => {
  const tales = [
      skipped().tale,
      line(5),
      track(
        [
          [0, 0, 0, 0],
          [20, 0, 18, 1],
          [40, 0, 0, 2],
        ],
        'idea',
      ),
    ],
    all = storySeconds(tales, true),
    seen: string[][] = [[], [], []]
  near(all, STORY.show + 3 * (3 + STORY.rest) + STORY.lean)
  let shown = 0
  for (let s = 0; s < all; s += H) {
    const f = storyAt(tales, s, true)
    assert.equal(f.ear, 0)
    if (f.part !== 'tale') continue
    shown += H
    seen[f.i].push(JSON.stringify([f.kind, f.at, f.hold, f.kin]))
  }
  near(shown, 9, 0.06)
  for (const [i, s] of seen.entries()) assert.equal(new Set(s).size, 1, `tale ${i} moves`)
  assert.deepEqual(
    seen.map((s) => JSON.parse(s[0])[0]),
    tales.map((t) => t.k),
  )
  assert.equal(stillOf(tales[2]), 1, 'at the top of it')
  assert.equal(stillOf(tales[1]), 1, 'or half way along')
})

test('the longest evening is over in half a minute or so', () => {
  const long = (k: TaleKind) =>
    track(
      [
        [0, 0, 0, 0],
        [30, 0, 0, 8],
      ],
      k,
    )
  assert.ok(storySeconds([long('throw'), long('roll'), long('idea')], false) < 32)
  const f = storyAt([long('roll')], NaN, false)
  assert.equal(f.part, 'show')
})

test('on a day with nothing to tell there is a rabbit', () => {
  const parts = new Set<string>(),
    ears = new Set<number>()
  for (let s = 0; s < storySeconds([], false) + 0.1; s += H) {
    const f = storyAt([], s, false)
    parts.add(f.part)
    ears.add(f.ear)
  }
  assert.deepEqual([...parts], ['show', 'rabbit', 'lean', 'over'])
  assert.deepEqual([...ears].sort(), [-1, 0, 1])
})

// ---------- the monster ----------

function monster(o: Partial<MonsterWorld> = {}, from: Point = { x: LAMP.x + 30, y: LAMP.y - 40 }) {
  const m = freshMonster(),
    k = freshLife(from),
    w: MonsterWorld = {
      hero: { x: LAMP.x + 34, y: LAMP.y - 22 },
      open: () => true,
      grip: () => 1,
      tall: 23,
      reduced: false,
      ...o,
    },
    parts: MonsterPart[] = [m.part],
    events: MonsterEvent['kind'][] = [],
    rows: { part: MonsterPart; x: number; y: number; k: number; ear: number; behind: boolean }[] = []
  for (let i = 0; i < 60 * 40 && m.part !== 'over'; i++) {
    const was = { x: k.x, y: k.y }
    for (const e of stepMonster(m, k, H, w)) events.push(e.kind)
    assert.ok(distance(k, was) <= GALLOP * H * 1.02 + 1e-6, 'it moves on its legs')
    if (parts.at(-1) !== m.part) parts.push(m.part)
    rows.push({
      part: m.part,
      x: k.x,
      y: k.y,
      k: castOn({ x: k.x, y: k.y, z: k.hop, h: w.tall, w: 24 })?.k ?? 0,
      ear: monsterLook(m, w.reduced).ear,
      behind: distance(k, SHEET) > distance(w.hero, SHEET),
    })
  }
  return { parts, events, rows, w }
}

test('it backs toward the lamp until it is a giant, hides behind the child, peeps, and the monster waves back', () => {
  const { parts, events, rows } = monster()
  assert.deepEqual(parts, ['to', 'back', 'sees', 'hide', 'quiet', 'peep', 'wave', 'stare', 'again', 'over'])
  assert.deepEqual(events, ['saw', 'hid', 'peeped', 'waved', 'answered', 'over'])
  const of = (p: MonsterPart) => rows.filter((r) => r.part === p)
  // The monster is nothing but its shadow, and that grows without a jump as it goes.
  const back = of('back')
  // A kin backs away slowly: it takes its time over the last 20 units and more.
  assert.ok(back.length > 45, `${back.length} steps`)
  assert.ok(back[0].k < 1.4 && back.at(-1)!.k > 2, `${back[0].k} to ${back.at(-1)!.k}`)
  for (let i = 1; i < back.length; i++)
    assert.ok(back[i].k >= back[i - 1].k - 0.02 && back[i].k - back[i - 1].k < 0.05)
  assert.ok(
    of('quiet').every((r) => r.behind),
    'the child is between it and the sheet',
  )
  // A shadow can only wave while the one that casts it stands in the light.
  for (const p of ['wave', 'again'] as const) {
    assert.ok(
      of(p).every((r) => r.k > 1.9),
      `no monster to wave in ${p}`,
    )
    assert.ok(new Set(of(p).map((r) => r.ear)).size > 1, 'the ear goes to and fro')
  }
  assert.ok(rows.length < 60 * 25, `${rows.length / 60} s`)
})

test('with less motion the same happens at the same steps, and the ear is held up', () => {
  const a = monster(),
    b = monster({ reduced: true })
  assert.deepEqual(b.events, a.events)
  assert.deepEqual(
    b.rows.map((r) => [r.part, r.x, r.y]),
    a.rows.map((r) => [r.part, r.x, r.y]),
  )
  assert.deepEqual([...new Set(b.rows.filter((r) => r.part === 'wave').map((r) => r.ear))], [2])
})

test('the giant fills the sheet and does not stand on the lamp, whatever its size', () => {
  for (const tall of [11, 14, 18, 23, 30]) {
    const d = giantAt(tall),
      c = castOn(body(d, { h: tall }))!
    assert.ok(d >= 15 && d <= 30 && c.k >= 2, `${tall}: ${d}`)
    assert.ok(tall < 18 || c.top >= 37, `${tall}: ${c.top}`)
  }
})

test('when the child goes away the monster is over', () => {
  assert.deepEqual(monster({ hero: { x: LAMP.x + 200, y: LAMP.y } }).events, ['over'])
})

test('where there is no room behind the child it hides beside them', () => {
  const hero = { x: LAMP.x + 34, y: LAMP.y - 22 },
    { events } = monster({ hero, open: (x, y) => x < hero.x + 10 })
  assert.ok(events.includes('hid') && events.includes('answered'))
})
