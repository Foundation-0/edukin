import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { pathToFileURL } from 'node:url'
import { distance, home, onBridge, river, riverWidth, water, wild, type Point } from '../src/land'
import { specimensOf, trailDistance } from '../src/living/specimens'
import { shelterIndex, type Shelter } from '../src/physics/air'
import { fieldsOf } from '../src/physics/fields'
import { BARE } from '../src/physics/frost'
import { H, MAP } from '../src/physics/units'
import { mulberry32 } from '../src/physics/num'
import { shelterFactor } from '../src/physics/air'
import { NEW_GAP } from '../src/play/calm'
import { wildClocks } from '../src/play/clocks'
import { BESIDE, CALM_AFTER, LEE_REACH, LEE_SHARE, leeSpot } from '../src/play/habits'
import { FRESH, LEASH, SPENT, STRAY, freshLife, stepBody, type Life } from '../src/play/kinlife'
import {
  ASK_MAX,
  COPY_AFTER,
  DAY,
  DOOR_CLEAR,
  LITTLE_AFTER,
  MEADOW,
  MEADOW_R,
  OUT,
  RANGE,
  RUSHES,
  SEND_GAP,
  SIZE_MOST,
  SIZE_NOW,
  TAG_GAP,
  TAG_MAX,
  TOUCHES,
  VISIT_GAIN,
  VISIT_GAP,
  VISIT_MAX,
  WILD_AFTER,
  WILD_NEAR,
  WILD_PACE,
  WILD_SHARE,
  clockFor,
  courtNext,
  freshLittle,
  freshSuit,
  freshTag,
  isGift,
  keepLittle,
  littleDen,
  littleDue,
  littleScale,
  littleWorld,
  mayCourt,
  restoreLittle,
  smallSeat,
  stepCourt,
  stepLittle,
  stepTag,
  tagDue,
  visitOver,
  wakeLittle,
  wildTo,
  worry,
  type Court,
  type CourtEvent,
  type CourtIn,
  type Little,
} from '../src/play/little'
import { HAND, STALK, numbers, release, stepSeeds } from '../src/play/seeds'
import { BOLD, SHY_FAR, freshShy, shyRadius, stepShy, type Shy, type ShyEvent } from '../src/play/shy'
import type { Seed } from '../src/play/types'
import { downwind } from '../src/play/wind'

// Somebody small (src/play/little.ts), in the game's own air and on its own ground: whole courtships and chases are run
// here with the real `stepShy`, seeds and fields.

/** `stepShy` with its option `gift`. Until shy.ts has it, a copy of that file with just that change stands in. */
async function givenShy(): Promise<typeof stepShy> {
  const s = freshShy({ x: 0, y: 0 }, 0.3),
    seed = { ...release({ x: 0, y: 0 }, 12, 1, 'kin', () => 0.5)[0], x: 0, y: 0, vx: 0, vy: 0, age: 1, h: 12 }
  Object.assign(s, { state: 'chase', after: seed.n })
  const w = littleWorld(s, { hero: { x: 900, y: 0 }, heroMoving: false, kin: { x: 200, y: 0 }, kinSpeed: 0, seeds: [seed], open: () => true, rand: () => 0.5 })
  for (let i = 0; i < 60; i++) stepShy(s, H, w)
  assert.equal(s.caught, 1)
  if (s.trust > 0.5) return stepShy
  const at = (p: string) => pathToFileURL(join(import.meta.dirname, '..', 'src', p)).href,
    src = readFileSync(join(import.meta.dirname, '../src/play/shy.ts'), 'utf8')
      .replace("from '../land'", `from '${at('land.ts')}'`)
      .replace("from '../physics/walker'", `from '${at('physics/walker.ts')}'`)
      .replaceAll("seed.by === 'hero'", "(w.gift ?? ((by) => by === 'hero'))(seed.by)")
      .replace('  rand: () => number\n}', "  rand: () => number\n  gift?: (by: Seed['by']) => boolean\n}"),
    file = join(mkdtempSync(join(tmpdir(), 'shy-')), 'shy.mts')
  assert.equal(src.split('w.gift ??').length - 1, 2, 'both places where a gift is told from a gust')
  writeFileSync(file, src)
  return (await import(pathToFileURL(file).href)).stepShy
}

/** Open grass with a wind from the west, with the gusts and swings of the real one. */
function air(o: { wind?: number; frost?: boolean; shelters?: Shelter[] } = {}) {
  const clock = { t: 0 },
    fields = fieldsOf({
      seed: 7,
      sim: () => clock.t,
      minute: () => 600,
      breeze: () => ({ windFrom: 270, windSpeed: o.wind ?? 4 }),
      airC: () => 15,
      wet: () => 0,
      white: () => (o.frost ? { hoar: 1, snow: 0 } : BARE),
      riverFactor: () => 1,
      water: () => false,
      walkable: () => true,
      heightAt: () => 0,
      onPath: () => false,
      river: { centre: () => 5000, half: () => 1, curvature: () => 0, runs: () => false },
      patches: [],
      shelters: shelterIndex(o.shelters ?? []),
    })
  return { clock, fields, grip: (x: number, y: number) => fields.ground(x, y).grip }
}

/** A child, a kin and a small one in a meadow. */
function meadow(o: { seed?: number; trust?: number; taught?: boolean; clocks?: Point[]; hero?: Point; kin?: Point; step?: typeof stepShy; frost?: boolean } = {}) {
  const { clock, fields, grip } = air({ frost: o.frost }),
    rand = mulberry32(o.seed ?? 3),
    l: Little = { ...freshLittle({ x: 0, y: 0 }, 0), trust: o.trust ?? 0 },
    s = wakeLittle(l),
    kin = freshLife(o.kin ?? { x: -150, y: 20 }),
    suit = freshSuit(l.trust),
    seeds: Seed[] = [],
    down = downwind(270),
    m = {
      l, s, kin, suit, seeds, clock,
      clocks: o.clocks ?? [],
      hero: o.hero ?? { x: -190, y: 30 },
      moving: false,
      still: 0,
      court: true,
      said: [] as (ShyEvent | CourtEvent)[],
      parts: [] as Court[],
      open: (_x: number, _y: number) => true,
      /** Runs it for some seconds. `each` may move the child: it says whether they walk. */
      run(seconds: number, each?: (t: number) => boolean | void) {
        const all: (ShyEvent | CourtEvent)[] = []
        for (let t = 0; t < seconds; t += H) {
          clock.t += H
          m.moving = each?.(t) === true
          m.still = m.moving ? 0 : m.still + H
          stepSeeds(seeds, H, { wind: (x, y, z = 1) => fields.wind(x, y, z), lift: () => 0, ground: () => 'grass' })
          const from = { x: s.x, y: s.y }
          const happened = stepLittle(s, H, { hero: m.hero, heroMoving: m.moving, kin, kinSpeed: Math.hypot(kin.vx, kin.vy), seeds, open: m.open, grip, rand, most: m.court ? m.suit.most : undefined }, o.step)
          assert.ok(distance(from, s) < 260 * H, 'it never jumps')
          keepLittle(l, s, happened)
          all.push(...happened)
          if (!m.court) continue
          for (const e of stepCourt(
            m.suit, kin, s, H,
            { hero: m.hero, heroStill: m.still, taught: !!o.taught, down, clock: clockFor(m.clocks, s, down), open: m.open, grip, id: 'pip' },
            happened.some((q) => q.kind === 'fled'),
          )) {
            all.push(e)
            if (e.kind === 'shake') seeds.push(...release(e.at, STALK, 3, 'kin', rand))
          }
          if (m.parts.at(-1) !== m.suit.c) m.parts.push(m.suit.c)
        }
        m.said.push(...all)
        return all
      },
      /** The child has gone and come back another time. */
      again() {
        m.suit = freshSuit(l.trust)
        m.still = 0
      },
    }
  return m
}
/** Dandelion clocks all over the grass. */
const PLENTY: Point[] = []
for (let x = -720; x <= 720; x += 58) for (let y = -720; y <= 720; y += 46) PLENTY.push({ x: x + ((y / 46) % 2) * 20, y })
const kinds = (es: { kind: string }[]) => es.map((e) => e.kind)

// ---------- when, where, how big ----------

test('it comes one day after a kin first remembered something, to a child whose Spriglet leads, on a dry day', () => {
  const p = { firsts: { 'first-remembered': 5000 } as Record<string, number> },
    at = 5000 + LITTLE_AFTER
  assert.equal(LITTLE_AFTER, 1440)
  assert.equal(littleDue(p, at, 'pip', true), true)
  assert.equal(littleDue(p, at - 1, 'pip', true), false)
  assert.equal(littleDue(p, at, 'ember', true), false)
  assert.equal(littleDue(p, at, undefined, true), false)
  assert.equal(littleDue(p, at, 'pip', false), false)
  assert.equal(littleDue({ firsts: {} }, 1e6, 'pip', true), false)
  assert.equal(littleDue(p, NaN, 'pip', true), false)
  assert.equal(littleDue({ ...p, little: freshLittle({ x: 0, y: 0 }, 1) }, at, 'pip', true), false, 'there is only one')
  // Nothing else that is new has only just been: neither a sketch, nor another idea used for the first time.
  assert.ok(NEW_GAP < LITTLE_AFTER)
  assert.equal(littleDue({ ...p, habits: { 'pip:show-lee': 5000, 'pip:show-rise': at - NEW_GAP + 1 } }, at, 'pip', true), false)
  assert.equal(littleDue({ ...p, habits: { 'pip:show-lee': 5000, 'pip:show-rise': at - NEW_GAP } }, at, 'pip', true), true)
})

test('it grows by the days alone: quick at first, always a little, and never as big as its friend', () => {
  assert.ok(Math.abs(littleScale(0) - SIZE_NOW) < 1e-12 && SIZE_NOW === 0.45 && SIZE_MOST === 0.78)
  assert.ok(Math.abs(littleScale(6) - 0.6586) < 1e-4)
  for (let d = 0; d < 40; d++) assert.ok(littleScale(d + 1) > littleScale(d) && littleScale(d + 1) < SIZE_MOST)
  assert.ok(littleScale(1) - littleScale(0) > 3 * (littleScale(11) - littleScale(10)))
  assert.equal(littleScale(-5), littleScale(0))
  assert.equal(littleScale(NaN), littleScale(0))
})

test('its den is plain grass in the meadow, out of the view of the child and clear of the cottage, in the real valley', () => {
  const plants = specimensOf('valley'),
    open = (x: number, y: number) =>
      (!water(x, y) || onBridge(x, y)) && !plants.some((s) => s.block && Math.abs(s.x - x) < s.block.rx + 4 && Math.abs(s.y - y) < s.block.rx + 4),
    ripe = wildClocks(plants, open)
  let withClock = 0
  for (let n = 0; n < 24; n++) {
    const hero = { x: -60 + 160 * Math.cos(n), y: 140 * Math.sin(n) },
      down = downwind(n * 15),
      inView = (p: Point) => Math.abs(p.x - hero.x) < 290 && Math.abs(p.y - hero.y) < 200,
      den = littleDen({ hero, down, plants, ripe, clear: open, open, inView, rand: mulberry32(n) })
    assert.ok(den, `a place for it (${n})`)
    assert.ok(!inView(den) && distance(den, MEADOW) <= MEADOW_R && distance(den, home) >= DOOR_CLEAR)
    assert.ok(open(den.x, den.y) && !water(den.x, den.y) && trailDistance(den.x, den.y) > 38)
    assert.ok(!plants.some((s) => Math.abs(s.x - den.x) < 30 && Math.abs(s.y - den.y) < 24))
    assert.ok(Math.abs(den.x - river(den.y)) > riverWidth(den.y))
    assert.equal(den.x < river(den.y), hero.x < river(hero.y), 'on the bank the child is on')
    if (clockFor(ripe, { ...den, trust: 0 }, down)) withClock++
  }
  assert.ok(withClock >= 18, `nearly always there is a clock upwind of it (${withClock} of 24)`)
  const none = { hero: MEADOW, down: { x: 1, y: 0 }, plants: [], ripe: [], clear: () => true, open: () => true, rand: mulberry32(1) }
  assert.equal(littleDen({ ...none, inView: () => true }), null, 'no place out of sight: another time')
  assert.equal(littleDen({ ...none, inView: () => false, open: () => false }), null)
})

test('what is saved of it comes back whole, and anything damaged does no harm', () => {
  const l: Little = { since: 7000, trust: 1, den: { x: -40, y: 210 }, knows: { 'show-lee': 9000 } }
  assert.deepEqual(restoreLittle(JSON.parse(JSON.stringify(l))), l)
  assert.deepEqual(restoreLittle({ ...l, knows: undefined }), { ...l, knows: {} })
  for (const knows of [null, 3, [1, 2], 'show-lee', { rockHeat: 5, constructor: 5, 'show-rise': NaN, 'show-lee': -1, 'show-outside': '4' }])
    assert.deepEqual(restoreLittle({ ...l, knows }), { ...l, knows: {} })
  assert.ok(!('more' in restoreLittle({ ...l, more: 1 })!))
  for (const bad of [
    undefined, null, 4, 'little', [], {}, [l],
    { ...l, since: -1 }, { ...l, since: NaN }, { ...l, since: '7000' }, { ...l, since: Infinity },
    { ...l, trust: 1.01 }, { ...l, trust: -0.1 }, { ...l, trust: NaN }, { ...l, trust: undefined },
    { ...l, den: undefined }, { ...l, den: null }, { ...l, den: { x: 1241, y: 0 } }, { ...l, den: { x: 0, y: -937 } }, { ...l, den: { x: NaN, y: 0 } }, { ...l, den: { x: '1', y: 0 } },
  ])
    assert.equal(restoreLittle(bad), undefined, JSON.stringify(bad))
})

// ---------- whom it minds, and what a gift is ----------

test('it minds the kin, but for a child who walks inside its ring', () => {
  const s = freshShy({ x: 0, y: 0 }),
    kin = { x: -200, y: 0 },
    near = { x: SHY_FAR - 1, y: 0 },
    off = { x: SHY_FAR + 1, y: 0 }
  assert.deepEqual(worry(s, near, true, kin, false), { hero: near, moving: true })
  assert.deepEqual(worry(s, off, true, kin, false), { hero: kin, moving: false })
  assert.deepEqual(worry(s, near, false, kin, true), { hero: kin, moving: true })
  // The more it trusts the smaller the ring.
  s.trust = 0.45
  assert.ok(shyRadius(0.45) < 70)
  assert.deepEqual(worry(s, { x: 70, y: 0 }, true, kin, false), { hero: kin, moving: false })
})

test('seeds that somebody sends are gifts, and those of the wind are not', () => {
  assert.deepEqual((['hero', 'kin', 'gust', 'show'] as const).map(isGift), [true, true, false, false])
})

test('a seed the wind brought is only a game, however many it catches', () => {
  const m = meadow({ trust: 0.2, hero: { x: -900, y: 0 }, kin: { x: -800, y: 0 } })
  m.court = false
  for (let i = 0; i < 4; i++) {
    m.seeds.push(...release({ x: m.s.x - 80, y: m.s.y }, HAND, 9, 'gust', mulberry32(i)))
    m.run(12)
  }
  assert.ok(m.s.caught >= 2, `it played (${m.s.caught})`)
  assert.equal(m.s.trust, 0.2)
})

// ---------- the courtship ----------

test('the companion runs at it, and it bolts; and the companion stands and looks at the child', () => {
  const m = meadow()
  assert.equal(m.suit.c, 'rush')
  // The child walks about, so there is nothing to copy.
  const said = m.run(6, () => true)
  assert.ok(kinds(said).includes('fled'), 'a rush bolts it')
  assert.deepEqual(m.parts, ['rush', 'ask'])
  assert.ok(m.s.trust < 0.06 && distance(m.s, m.kin) > 60, `it got away (${distance(m.s, m.kin).toFixed(0)})`)
  assert.ok(Math.hypot(m.kin.vx, m.kin.vy) < 1 && m.kin.face === (m.hero.x > m.kin.x ? 1 : -1), 'it looks at the child')
  assert.ok(!kinds(said).includes('crept'))
})

test('a child who keeps still shows it how: it lies down, and the small one creeps closer by itself', () => {
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const m = meadow({ seed })
    m.run(6, () => true)
    const far = distance(m.s, m.kin)
    m.still = 0
    m.run(COPY_AFTER - 0.1)
    assert.equal(m.suit.c, 'ask', 'not before the child has kept still for three seconds')
    m.run(0.3)
    assert.equal(m.suit.c, 'flat')
    const said = m.run(40)
    assert.equal(kinds(said).filter((k) => k === 'crept').length, 1, `it creeps closer, and that is told once (${seed})`)
    assert.ok(!kinds(said).includes('fled'))
    assert.ok(distance(m.s, m.kin) < far - 15, `${far.toFixed(0)} to ${distance(m.s, m.kin).toFixed(0)}`)
    assert.ok(m.s.trust > 0.3 && m.l.trust > 0.28 && m.l.trust < BOLD)
  }
})

test('a child who walks up to it now undoes that, and the companion gets up and looks at them again', () => {
  const m = meadow({ trust: 0.2 })
  m.run(20)
  assert.equal(m.suit.c, 'flat')
  const before = m.s.trust,
    said = m.run(6, () => {
      const d = distance(m.hero, m.s)
      m.hero.x += ((m.s.x - m.hero.x) / d) * 104 * H
      m.hero.y += ((m.s.y - m.hero.y) / d) * 104 * H
      return true
    })
  assert.ok(kinds(said).includes('fled'))
  assert.ok(m.s.trust < before && m.parts.at(-1) === 'ask')
  // And a child who only sits near by does not frighten it.
  const calm = meadow({ trust: 0.2, hero: { x: -30, y: 5 } })
  assert.ok(!kinds(calm.run(20)).includes('fled'))
})

/** Visits of `seconds` each until it is won over. */
function visits(m: ReturnType<typeof meadow>, seconds: number, each: (t: number) => void) {
  const n: number[] = []
  for (; n.length < 9 && m.l.trust < 1; m.again()) {
    n.push(m.l.trust)
    for (let t = 0; t < seconds && m.l.trust < 1; t++) each(t)
  }
  return n
}

test('the companion that was not told looks from the clock to the child, and the seeds they send win it', () => {
  const m = meadow({ clocks: PLENTY, taught: false }),
    faces = new Set<number>()
  let sent = 0
  const n = visits(m, 60, () => {
    m.run(1)
    if (m.suit.c !== 'wait') return
    // It lies between the two and turns from one to the other. The child sends the seeds of that very clock.
    m.run(3, () => void faces.add(m.kin.face))
    m.seeds.push(...release(clockFor(PLENTY, m.s, { x: 1, y: 0 })!, HAND, 9, 'hero', mulberry32(sent++)))
    m.run(12)
  })
  assert.ok(!kinds(m.said).includes('shake'), 'it does not know what to do with a clock')
  assert.equal(m.l.trust, 1)
  assert.ok(sent >= 3 && sent <= 5, `three or four heads of seeds: ${sent}`)
  assert.ok(n.length >= 3 && n.length <= 4, `in ${n.length} visits`)
  assert.equal(faces.size, 2, 'it has looked at both')
})

test('the companion that was told goes upwind and shakes a clock, softly and wide of it, and never frightens it', async () => {
  const step = await givenShy()
  for (const [seed, frost] of [[1], [2], [3, true], [4], [5, true]] as [number, boolean?][]) {
    const m = meadow({ seed, taught: true, step, clocks: PLENTY, frost })
    let fastest = 0
    // The first mistake first. The child only ever keeps still.
    const n = visits(m, 90, () => m.run(1, () => void (m.suit.c === 'send' && (fastest = Math.max(fastest, Math.hypot(m.kin.vx, m.kin.vy)))))),
      said = kinds(m.said)
    assert.ok(said.includes('befriended') && m.l.trust === 1, `won over (${seed}): ${m.s.trust}`)
    assert.equal(said.filter((k) => k === 'fled').length, 1, 'only the rush scared it')
    assert.ok(fastest < RUSHES && fastest > 10, `it stalks (${fastest.toFixed(0)})`)
    assert.ok(said.indexOf('crept') < said.indexOf('shake'), 'lying still came first')
    const gifts = said.filter((k) => k === 'shake').length
    assert.ok(gifts >= 3 && gifts <= 5, `three or four gifts: ${gifts}`)
    assert.ok(n.length >= 3 && n.length <= 4, `in ${n.length} visits`)
    for (let i = 1; i < n.length; i++) assert.ok(n[i] > n[i - 1] + 0.2 && n[i] <= n[i - 1] + VISIT_GAIN + 0.001, `each brings it a good deal closer, and none all the way: ${n}`)
  }
})

test('on its way to the clock it goes round the small one, and never close by it', () => {
  // The small one lies right between the companion and the clock.
  const m = meadow({ trust: 0.3, taught: true, clocks: [{ x: -70, y: 0 }], kin: { x: 75, y: 0 }, hero: { x: 110, y: 0 } })
  Object.assign(m.suit, { c: 'send', most: 1 })
  // It has only just gone to ground, so it stays put meanwhile.
  m.s.wait = 60
  let least = Infinity,
    aside = 0
  for (let t = 0; t < 14 && m.suit.c === 'send'; t++)
    m.run(1, () => {
      least = Math.min(least, distance(m.kin, m.s))
      aside = Math.max(aside, Math.abs(m.kin.y))
      return true
    })
  assert.ok(kinds(m.said).includes('shake') && !kinds(m.said).includes('fled'))
  assert.ok(least > 0.6 * shyRadius(m.s.trust), `never nearer than ${least.toFixed(0)}`)
  assert.ok(aside > 40)
})

test('one visit has its limit, and a longer one takes nothing away', () => {
  const m = meadow({ trust: 0.1 })
  m.run(200)
  assert.ok(Math.abs(m.s.trust - 0.1 - VISIT_GAIN) < 1e-9)
  const s = freshShy({ x: 0, y: 0 }, 0.6),
    w = { hero: { x: 60, y: 0 }, heroMoving: false, kin: { x: 60, y: 0 }, kinSpeed: 0, seeds: [], open: () => true, rand: () => 0.5 }
  stepLittle(s, H, { ...w, most: 0.4 })
  assert.equal(s.trust, 0.6)
})

test('by gifts alone, with no time for patience, it takes three or four', async () => {
  const step = await givenShy(),
    s = freshShy({ x: 0, y: 0 }),
    { fields, clock } = air(),
    rand = mulberry32(9)
  let gifts = 0
  const kin = { x: -900, y: 0 }
  for (; gifts < 9 && s.trust < OUT; gifts++) {
    const seeds = release({ x: s.x - 75, y: s.y }, HAND, 6, 'kin', rand)
    for (let i = 0; i < 14 / H; i++) {
      clock.t += H
      stepSeeds(seeds, H, { wind: (x, y, z = 1) => fields.wind(x, y, z), lift: () => 0, ground: () => 'grass' })
      stepLittle(s, H, { hero: kin, heroMoving: false, kin, kinSpeed: 0, seeds, open: () => true, rand }, step)
    }
  }
  assert.ok(gifts >= 3 && gifts <= 5, `${gifts}`)
})

test('the steps of the courtship, one by one', () => {
  const at = (c: Court, i: Partial<CourtIn>) =>
    courtNext(c, { bolted: false, heroStill: 0, taught: false, clock: false, little: 'hide', t: 7, crept: false, sent: false, ...i })
  for (const c of ['rush', 'ask', 'flat', 'send', 'wait'] as const) assert.equal(at(c, { bolted: true, heroStill: 99, clock: true }), 'ask')
  assert.equal(at('rush', { heroStill: 99 }), 'rush')
  assert.equal(at('ask', { heroStill: 2.9 }), 'ask')
  assert.equal(at('ask', { heroStill: 3 }), 'flat')
  assert.equal(at('flat', { clock: true }), 'flat', 'nothing has come closer yet')
  assert.equal(at('flat', { clock: true, crept: true }), 'wait')
  assert.equal(at('flat', { clock: true, crept: true, taught: true }), 'send')
  assert.equal(at('flat', { clock: true, crept: true, taught: true, little: 'come' }), 'flat', 'it is on its way: keep still')
  assert.equal(at('flat', { crept: true, taught: true }), 'flat')
  assert.equal(at('flat', { clock: true, t: 21 }), 'wait')
  assert.equal(at('send', { clock: true, taught: true }), 'send')
  assert.equal(at('send', { clock: true, sent: true }), 'flat')
  assert.equal(at('send', {}), 'flat', 'the wind has emptied it')
  assert.equal(at('wait', { clock: true, little: 'joy' }), 'flat')
  assert.equal(at('wait', { clock: true, t: 26 }), 'flat')
  // It begins with the mistake only while the small one hardly knows it.
  assert.deepEqual([freshSuit(0).c, freshSuit(0.3).c], ['rush', 'ask'])
})

test('between two clocks it keeps still a good while', async () => {
  const m = meadow({ trust: 0.3, taught: true, step: await givenShy(), clocks: PLENTY }),
    at: number[] = []
  m.suit.most = 1
  for (let t = 0; t < 130; t++) if (kinds(m.run(1)).includes('shake')) at.push(t)
  assert.ok(at.length >= 2, `${at}`)
  for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= SEND_GAP - 1, `${at}`)
})

test('the companion gives a visit its time and no more, and the child comes first', () => {
  const m = meadow(),
    at = { little: m.l, small: m.s, apart: 100, heroAway: 40, heroStill: 5, dry: true }
  assert.equal(mayCourt(undefined, at), true)
  for (const o of [
    { little: undefined }, { little: { ...m.l, trust: 1 } }, { dry: false }, { apart: RANGE + 1 }, { apart: NaN }, { heroAway: LEASH + 1 },
    // The child walks off. One who stands there, farther away, is still with them.
    { heroAway: STRAY + 1, heroStill: 0 },
  ])
    assert.equal(mayCourt(undefined, { ...at, ...o }), false, JSON.stringify(o))
  assert.equal(mayCourt(undefined, { ...at, heroAway: STRAY + 1 }), true)
  // A child who walks about near by is looked at for a while and no longer; as soon as they keep still it is there again.
  m.run(3 + ASK_MAX, () => true)
  assert.equal(m.suit.c, 'ask')
  assert.equal(mayCourt(m.suit, { ...at, heroStill: 0 }), false)
  assert.equal(mayCourt(m.suit, { ...at, heroStill: COPY_AFTER }), true)
  m.run(COPY_AFTER + 1)
  assert.equal(m.suit.c, 'flat')
  assert.equal(mayCourt(m.suit, at), true)
  // With the small one as brave as it gets in one visit, there is no more to do.
  m.run(60)
  assert.equal(m.s.trust, m.suit.most)
  assert.equal(mayCourt(m.suit, at), false)
  assert.equal(mayCourt({ ...m.suit, most: 1 }, at), true)
  assert.equal(mayCourt({ ...m.suit, most: 1, age: VISIT_MAX }, at), false)
})

test('a visit is over when they have been far apart for a while, and not before', () => {
  const s = freshSuit(0)
  let t = 0
  for (; t < VISIT_GAP - 1; t++) assert.equal(visitOver(s, RANGE + 1, 1), false)
  assert.equal(visitOver(s, RANGE - 1, 1), false, 'back in between: it counts from the start')
  for (t = 0; t < VISIT_GAP - 1; t++) assert.equal(visitOver(s, RANGE + 1, 1), false)
  assert.equal(visitOver(s, RANGE + 1, 1), true)
})

test('driven out of the meadow it finds its way back on its own feet, once nobody is about', () => {
  const l: Little = { ...freshLittle({ x: MEADOW.x + MEADOW_R + 260, y: 0 }, 0), trust: 0.2 },
    s = wakeLittle(l),
    // Something broad is in the way.
    open = (x: number, y: number) => Math.hypot(x - (MEADOW.x + MEADOW_R + 120), y) > 30,
    w = { heroMoving: false, kinSpeed: 0, seeds: [], open, rand: mulberry32(2) }
  const go = (near: Point, seconds: number) => {
    for (let i = 0; i < seconds / H; i++) {
      const from = { x: s.x, y: s.y }
      keepLittle(l, s, stepLittle(s, H, { ...w, hero: near, kin: near }))
      assert.ok(distance(from, s) < 200 * H && open(s.x, s.y), 'on real legs, and round what is in the way')
    }
  }
  go({ x: s.x + RANGE - 20, y: 0 }, 3.5)
  assert.equal(l.den.x, MEADOW.x + MEADOW_R + 260, 'with somebody near it stays where it is')
  go({ x: MEADOW.x - 900, y: 0 }, 40)
  assert.ok(distance(s, MEADOW) <= MEADOW_R && distance(l.den, MEADOW) <= MEADOW_R)
  assert.ok(distance(s, MEADOW) > MEADOW_R - 100, 'and no farther than that')
  assert.equal(l.trust, 0.2)
})

test('the clock it goes to stands upwind, not too near and not too far', () => {
  const s = { x: 0, y: 0, trust: 0.1 },
    east = { x: 1, y: 0 }
  assert.equal(clockFor([{ x: 60, y: 0 }, { x: -20, y: 0 }, { x: -160, y: 0 }, { x: -70, y: 70 }], s, east), undefined)
  assert.deepEqual(clockFor([{ x: -120, y: 0 }, { x: -70, y: 10 }, { x: -60, y: 55 }], s, east), { x: -70, y: 10 })
  assert.deepEqual(clockFor([{ x: 0, y: 60 }], s, { x: 0, y: -1 }), { x: 0, y: 60 })
  assert.deepEqual(clockFor([{ x: -20, y: 0 }], { ...s, trust: BOLD }, east), { x: -20, y: 0 }, 'a bold one minds nobody near')
})

test('won over, it stays won over: it comes out to them, does not bolt, and keeps to its own meadow', () => {
  const m = meadow({ trust: 1, kin: { x: -90, y: 0 }, hero: { x: -100, y: 10 } })
  assert.equal(m.s.trust, OUT)
  m.court = false
  let said = m.run(12)
  assert.ok(distance(m.s, m.kin) < 40, 'it comes out to them')
  assert.ok(!kinds(said).includes('fled') && m.s.emote?.kind !== 'ask')
  // They go off to the west at a walk, for a long way.
  let farthest = 0
  said = m.run(40, () => {
    m.hero.x -= 60 * H
    m.kin.x -= 60 * H
    farthest = Math.max(farthest, distance(m.s, m.l.den))
    return true
  })
  assert.ok(distance(m.kin, m.l.den) > 2000 || m.kin.x < -2400)
  assert.ok(farthest <= RANGE + 1, `it went ${farthest.toFixed(0)} units from its den`)
  assert.ok(distance(m.s, { x: 0, y: 0 }) < 12, 'and then home, by itself')
  assert.deepEqual([m.l.trust, m.l.den], [1, { x: 0, y: 0 }])
  assert.ok(!kinds(said).includes('befriended'), 'nobody joined anybody')
  // More seeds make it happy and change nothing.
  assert.equal(restoreLittle(m.l)!.trust, 1)
})

test('a bold one has the ground of its own meadow and no more; a shy one runs wherever it must', () => {
  const at = (trust: number, x: number) => {
    const s = freshShy({ x: 0, y: 0 }, trust),
      w = littleWorld(s, { hero: s, heroMoving: false, kin: s, kinSpeed: 0, seeds: [], open: () => true, rand: () => 0.5 })
    return [w.open(x, 0), w.free!(x, 0)]
  }
  assert.deepEqual(at(OUT, RANGE - 1), [true, true])
  assert.deepEqual(at(OUT, RANGE + 1), [false, false])
  assert.deepEqual(at(0.2, RANGE + 1), [true, true])
})

test('what it feels is written down when there is something to write, and not at every step', () => {
  const l = freshLittle({ x: 0.4, y: 0 }, 100),
    s = wakeLittle(l)
  assert.equal(keepLittle(l, s, []), false)
  s.trust = 0.01
  assert.equal(keepLittle(l, s, []), false)
  s.trust = 0.024
  assert.equal(keepLittle(l, s, []), true)
  assert.equal(l.trust, 0.024)
  Object.assign(s, { x: 30, y: 4 })
  assert.equal(keepLittle(l, s, []), true)
  assert.deepEqual(l.den, { x: 30, y: 4 })
  assert.equal(keepLittle(l, s, []), false)
})

test('the same visit twice is the same visit', () => {
  const go = () => {
    // Each seed weaves in its own way, by its number.
    numbers.next = 0
    const m = meadow({ clocks: [{ x: -70, y: 0 }], taught: true, seed: 12 })
    m.run(90)
    return JSON.stringify([m.s, m.kin, m.suit, m.l])
  }
  assert.equal(go(), go())
})

// ---------- chase ----------

function chase(o: { kin?: Point; frost?: boolean; open?: (x: number, y: number) => boolean; breath?: number } = {}) {
  const { grip } = air({ frost: o.frost }),
    s = freshShy({ x: 0, y: 0 }, OUT),
    kin: Life = freshLife(o.kin ?? { x: 34, y: 6 })
  s.state = 'sit'
  if (o.breath !== undefined) kin.body.breath = o.breath
  const g = freshTag(kin, s),
    w = { open: o.open ?? (() => true), grip },
    touches: { t: number; apart: number; it: string }[] = []
  let over = -1,
    end = -1,
    widest = 0,
    hopped = 0
  for (let i = 1; i < 90 / H && end < 0; i++) {
    const r = stepTag(g, kin, s, H, w)
    stepBody(kin.body, { speed: Math.hypot(kin.vx, kin.vy), top: 170, wind: 0, groundK: 0, lying: r.over, rain: 0, covered: false }, H)
    assert.ok([s.x, s.y, s.vx, s.vy, kin.x, kin.y].every(Number.isFinite))
    if (r.touched) touches.push({ t: i * H, apart: distance(kin, s), it: g.it })
    if (touches.length && s.hop > 6 && kin.hop > 6) hopped++
    if (r.over && over < 0) over = i * H
    if (r.done) end = i * H
    widest = Math.max(widest, distance(s, g.at))
  }
  return { s, kin, g, touches, over, end, widest, hopped }
}

test('chase: they touch, both hop and swap, and it ends with both out of breath in the grass', () => {
  const c = chase()
  assert.ok(c.touches.length >= 2, `${c.touches.length} touches`)
  for (const q of c.touches) assert.ok(q.apart <= TOUCHES)
  // The one who is it goes round: first the companion, then the small one.
  assert.deepEqual(c.touches.slice(0, 2).map((q) => q.it), ['little', 'kin'])
  assert.ok(c.hopped > 0, 'both are in the air after a touch')
  assert.ok(c.over > 8 && c.over < TAG_MAX, `it lasts ${c.over.toFixed(0)} s`)
  assert.ok(c.end > c.over + 2 && c.end < c.over + 15)
  assert.ok(c.widest < 190, `near by (${c.widest.toFixed(0)})`)
  assert.ok(Math.hypot(c.s.vx!, c.s.vy!) < 1 && c.s.hop === 0 && c.s.state === 'sit')
  assert.ok(c.g.small.body.breath >= FRESH && c.kin.body.breath >= FRESH)
})

test('the chase always ends: on frost, in a small yard, by a wall, tired from the start', () => {
  const runs: Parameters<typeof chase>[0][] = [
    { frost: true },
    { open: (x, y) => Math.abs(x) < 60 && Math.abs(y) < 45 },
    { open: (x) => x < 40 },
    { open: (x, y) => Math.hypot(x - 60, y) > 25 },
    { breath: SPENT + 0.02 },
    { kin: { x: 3, y: 0 } },
    { kin: { x: -250, y: 90 } },
  ]
  for (const [n, o] of runs.entries()) {
    const c = chase(o)
    assert.ok(c.over > 0 && c.over <= TAG_MAX + H, `run ${n} stops`)
    assert.ok(c.end > 0 && c.end < TAG_MAX + 16, `run ${n} ends`)
    if (o?.open) assert.ok(o.open(c.s.x, c.s.y) && o.open(c.kin.x, c.kin.y), `run ${n}: nobody went through a wall`)
  }
  for (const a of [0, 1, 2, 3, 4, 5]) assert.ok(chase({ kin: { x: 60 * Math.cos(a), y: 60 * Math.sin(a) } }).touches.length >= 1)
})

test('they play when it is out, near, dry and there is breath to spare, and not again at once', () => {
  const ok = { little: { ...freshLittle({ x: 0, y: 0 }, 0), trust: 1 }, state: 'sit' as const, apart: 34, heroAway: 50, heroSpeed: 0, breath: 1, dry: true, since: 1e9, tender: true }
  assert.equal(tagDue(ok), true)
  for (const o of [{ little: { ...ok.little, trust: 0.9 } }, { little: undefined }, { state: 'chase' as const }, { apart: 90 }, { heroAway: 200 }, { heroSpeed: 90 }, { breath: 0.7 }, { dry: false }, { since: TAG_GAP - 1 }, { tender: false }])
    assert.equal(tagDue({ ...ok, ...o }), false, JSON.stringify(o))
})

test('after a chase the rules of a shy kin have it again, and nothing jumps', () => {
  const c = chase(),
    m = { x: c.s.x, y: c.s.y },
    w = { hero: { x: 0, y: 200 }, heroMoving: false, kin: c.kin, kinSpeed: 0, seeds: [], open: () => true, rand: mulberry32(1) }
  stepLittle(c.s, H, w)
  assert.ok(distance(m, c.s) < 1)
  for (let i = 0; i < 300; i++) stepLittle(c.s, H, w)
  assert.ok(distance(c.s, c.kin) < 60)
})

// ---------- in the lee ----------

const TREE: Shelter = { x: 60, y: 0, r: 12, h: 25, porosity: 0.35 }
const east = { x: 1, y: 0 }
const LEE = leeSpot((x, y) => 4 * shelterFactor(x, y, east, TREE), [TREE], { x: 0, y: 0 }, east, () => true)!

test('told about the lee, it sits there too in a gust, with a gap between them for the child, and never under thunder', () => {
  const l: Little = { ...freshLittle({ x: 0, y: 0 }, 0), trust: 1, knows: { 'show-lee': 5 } },
    share = (x: number, y: number) => shelterFactor(x, y, east, TREE),
    i = { gust: true, thunder: false, down: east, share, ok: () => true },
    at = smallSeat(l, LEE, i)!
  assert.ok(at && share(at.x, at.y) <= LEE_SHARE, `the air is still there (${share(at.x, at.y)})`)
  assert.ok(distance(at, LEE.best) >= BESIDE && distance(at, LEE.beside) >= BESIDE, 'and nobody sits on anybody')
  // Behind something broad there is room for all three side by side, with the child between them.
  const wide: Shelter = { x: 60, y: 0, r: 40, h: 25, porosity: 0.35 },
    lee = leeSpot((x, y) => shelterFactor(x, y, east, wide), [wide], { x: -10, y: 0 }, east, () => true)!,
    row = smallSeat(l, lee, { ...i, share: (x, y) => shelterFactor(x, y, east, wide) })!
  assert.ok(Math.abs(distance(row, lee.best) - BESIDE) < 1e-9 && Math.abs(distance(row, lee.beside) - 2 * BESIDE) < 1e-9)
  assert.equal(smallSeat(l, LEE, { ...i, thunder: true }), null)
  assert.equal(smallSeat(l, LEE, { ...i, gust: false }), null)
  assert.equal(smallSeat(l, undefined, i), null)
  assert.equal(smallSeat({ ...l, knows: {} }, LEE, i), null)
  assert.equal(smallSeat({ ...l, trust: 0.5 }, LEE, i), null)
  assert.equal(smallSeat({ ...l, den: { x: 600, y: 0 } }, LEE, i), null, 'not so far from its den')
  const other = smallSeat(l, LEE, { ...i, ok: (x, y) => distance({ x, y }, at) > 5 })!
  assert.ok(other && distance(other, at) > 5, 'where there is no room it takes another')
})

// ---------- the ones nobody told ----------

test('three days later the wild Spriglets go to the still air as well', () => {
  const little: Little = { ...freshLittle({ x: 0, y: 0 }, 0), trust: 1, knows: { 'show-lee': 1000 } }
  let asked = 0
  const i = { little, minute: 1000 + WILD_AFTER, id: 'pip' as const, home: { x: 0, y: 0 }, hero: { x: WILD_NEAR, y: 0 }, calmed: 0, thunder: false, lee: () => (asked++, LEE) }
  assert.equal(WILD_AFTER, 3 * DAY)
  assert.equal(WILD_SHARE, 0.85, 'a place hardly stiller than its own is not worth the way')
  assert.deepEqual(wildTo(i), { to: { x: LEE.beside.x, y: LEE.beside.y }, pace: WILD_PACE })
  assert.equal(asked, 1)
  assert.ok(wildTo({ ...i, calmed: CALM_AFTER - 0.1 }), 'it waits until the gust has really gone by')
  for (const o of [
    { minute: i.minute - 1 }, { id: 'dew' as const }, { hero: { x: WILD_NEAR + 1, y: 0 } }, { calmed: CALM_AFTER }, { thunder: true },
    { little: undefined }, { little: { ...little, knows: { 'show-rise': 1 } } }, { minute: NaN },
  ])
    assert.equal(wildTo({ ...i, ...o }), null, JSON.stringify(o))
  assert.equal(asked, 2, 'nobody looks for a tree when it is not time for that')
  assert.equal(wildTo({ ...i, lee: () => null }), null)
  assert.ok(wildTo({ ...i, lee: () => ({ ...LEE, share: WILD_SHARE }) }))
  assert.equal(wildTo({ ...i, lee: () => ({ ...LEE, share: WILD_SHARE + 0.01 }) }), null)
  assert.equal(wildTo({ ...i, lee: () => ({ ...LEE, share: NaN }) }), null)
  assert.equal(wildTo({ ...i, home: { x: 300, y: 0 }, hero: { x: 300, y: 0 } }), null, 'too far from its spot')
})

test('there is such a place near each wild Spriglet of the real valley, for most winds of the summer', () => {
  const plants = specimensOf('valley'),
    open = (x: number, y: number) => !water(x, y) && !plants.some((s) => s.block && Math.abs(s.x - x) < s.block.rx + 4 && Math.abs(s.y - y) < s.block.rx + 4),
    little: Little = { ...freshLittle({ x: 0, y: 0 }, 0), trust: 1, knows: { 'show-lee': 0 } },
    spots = wild.filter((w) => w.id === 'pip').map((w) => ({ x: w.x, y: w.y }))
  assert.equal(spots.length, 2)
  for (const at of spots) {
    // The trees and rocks as the world makes shelters of them, in leaf.
    const near: Shelter[] = plants
      .filter((s) => (s.kind === 'tree' || s.kind === 'rock') && distance(s, at) < 260)
      .map((s) => {
        const h = s.tree?.height ?? 8
        return s.kind === 'tree'
          ? { x: s.x, y: s.y, r: s.block?.rx ?? 0.4 * h, h, porosity: 0.35 }
          : { x: s.x, y: s.y, r: s.block?.rx ?? 10, h: (s.block?.rx ?? 10) / MAP, porosity: 0 }
      })
    let found = 0
    for (let from = 0; from < 360; from += 15) {
      const down = downwind(from),
        speed = (x: number, y: number) => Math.min(1, ...near.map((s) => shelterFactor(x, y, down, s))),
        tried = near.filter((s) => distance(s, at) - s.r <= LEE_REACH).sort((a, b) => distance(a, at) - a.r - distance(b, at) + b.r).slice(0, 9),
        to = wildTo({
          little, minute: WILD_AFTER, id: 'pip', home: at, hero: at, calmed: 0, thunder: false,
          lee: () => leeSpot(speed, tried, at, down, (x, y) => distance({ x, y }, at) <= LEE_REACH + 30 && open(x, y)),
        })
      if (!to) continue
      found++
      assert.ok(speed(to.to.x, to.to.y) <= WILD_SHARE * speed(at.x, at.y) + 1e-9, 'it really is stiller there')
    }
    assert.ok(found >= 13, `${found} of 24 winds at ${at.x}, ${at.y}`)
  }
})
