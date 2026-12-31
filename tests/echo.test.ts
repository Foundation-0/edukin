import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { heightAt } from '../src/curiosity/geography'
import { Trails, distance, type Point } from '../src/land'
import { specimenBlocks } from '../src/living/specimens'
import { H } from '../src/physics/units'
import { GALLOP, freshLife } from '../src/play/kinlife'
import {
  ECHO_FAR,
  ECHO_LEASH,
  ECHO_NEAR,
  SOONER,
  answers,
  echoes,
  freshEcho,
  planEcho,
  quiet,
  stepEcho,
  type Crag,
  type EchoEvent,
  type EchoPart,
  type EchoWorld,
} from '../src/play/echo'

// The cliff that answers, as rules alone (src/play/echo.ts): no sound and no screen.

const near = (a: number, b: number, by = 1e-9, what = '') =>
  assert.ok(Math.abs(a - b) <= by, `${what} ${a} is not ${b}`)
const ROCK: Crag = [0, 0, 40, 12]
/** So far from the face of the rock, to the east of it. */
const off = (d: number): Point => ({ x: 40 + d, y: 0 })

test('a sound is back after as long as it takes to go there and return', () => {
  near(echoes(off(122), [ROCK])[0].delay, 0.36, 0.01)
  near(echoes(off(300), [ROCK])[0].delay, 0.87, 0.01)
  // The same in metres: 122 units are 61 m, there and back 122 m, at 343 m a second.
  near(echoes(off(122), [ROCK])[0].delay, (2 * 61) / 343)
})

test('it is measured to the face of the rock, not to its middle', () => {
  near(answers(off(100), [ROCK])[0].d, 100)
  near(answers({ x: 100, y: 0 }, [[0, 0, 20, 9]])[0].d, 80)
})

test('too close there is no echo, and too far there is none', () => {
  for (const d of [-20, 0, ECHO_NEAR - 1, ECHO_FAR + 1, 900])
    assert.deepEqual(echoes(off(d), [ROCK]), [], `${d}`)
  assert.equal(echoes(off(ECHO_NEAR), [ROCK]).length, 1)
  assert.equal(echoes(off(ECHO_FAR), [ROCK]).length, 1)
  assert.deepEqual(echoes({ x: NaN, y: 0 }, [ROCK]), [])
  assert.deepEqual(echoes(off(100), []), [])
})

test('the nearest answers first, at most two do, and the farther the softer', () => {
  const back = echoes({ x: 0, y: 0 }, [
    [400, 0, 40, 9],
    [0, 160, 40, 9],
    [-290, 0, 40, 9],
    [0, -240, 40, 9],
  ])
  assert.equal(back.length, 2)
  near(back[0].delay, 120 / 343)
  near(back[1].delay, 200 / 343)
  near(back[0].gain, (0.35 * 40) / 120)
  assert.ok(back[1].gain < back[0].gain)
  near(echoes(off(40), [ROCK])[0].gain, 0.35)
})

test('a rock high on the hill is as far off as it really is', () => {
  // The face is 60 m higher, which is 120 units, and 90 along: 150 as the sound goes.
  const hill = (x: number) => (x <= 41 ? 60 : 0)
  near(answers(off(90), [ROCK], hill)[0].d, 150)
})

test('only quiet weather carries a small voice', () => {
  assert.ok(quiet({ windSpeed: 2, rain: 0, thunder: false }))
  assert.ok(!quiet({ windSpeed: 6, rain: 0, thunder: false }))
  assert.ok(
    !quiet({ windSpeed: 2, rain: 1, thunder: false }) && !quiet({ windSpeed: 2, rain: 0, thunder: true }),
  )
})

// ---------- the scene ----------

/** Round the rock, at a little distance from it. */
const round = (a: Point, b: Point): Point[] => {
  const from = Math.atan2(a.y, a.x),
    turn = Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y),
    way: Point[] = []
  for (let i = 1; i < 12; i++)
    way.push({ x: 58 * Math.cos(from + (turn * i) / 12), y: 58 * Math.sin(from + (turn * i) / 12) })
  return [...way, b]
}
const world = (o: Partial<EchoWorld> = {}): EchoWorld => ({
  hero: off(100),
  // The rock itself is not ground.
  open: (x, y) => Math.hypot(x, y) > 48,
  grip: () => 1,
  crags: [ROCK],
  route: round,
  ...o,
})

function scene(w: EchoWorld, from: Point, each?: (part: EchoPart, i: number) => void, high = 0) {
  const plan = planEcho(from, w)!
  assert.ok(plan, 'there is a scene to play here')
  const s = freshEcho(plan),
    k = freshLife(from),
    events: (EchoEvent & { step: number; at: Point; high: number })[] = [],
    parts: EchoPart[] = [s.part]
  k.hop = high
  let i = 0
  for (; i < 60 * 60 && s.part !== 'over'; i++) {
    each?.(s.part, i)
    const was = { x: k.x, y: k.y }
    for (const e of stepEcho(s, k, H, w)) events.push({ ...e, step: i, at: { x: k.x, y: k.y }, high: k.hop })
    assert.ok(distance(k, was) <= GALLOP * H * 1.02 + 1e-6, 'it moves on its legs')
    if (parts.at(-1) !== s.part) parts.push(s.part)
  }
  return { plan, s, k, events, parts, seconds: i * H }
}
const arc = (from: Point, to: Point) =>
  Math.abs(Math.atan2(from.x * to.y - from.y * to.x, from.x * to.x + from.y * to.y))

test('it calls, freezes, calls again, runs closer, looks behind the rock, and comes back to sit down', () => {
  const w = world(),
    { events, parts, k, plan, seconds } = scene(w, off(90))
  assert.deepEqual(parts, [
    'call',
    'freeze',
    'again',
    'stare',
    'run',
    'closer',
    'wonder',
    'round',
    'look',
    'back',
    'sit',
    'over',
  ])
  assert.deepEqual(
    events.map((e) => e.kind),
    ['called', 'answered', 'froze', 'called', 'answered', 'called', 'answered', 'looked', 'sat', 'over'],
  )
  assert.ok(distance(k, w.hero) < 20)
  const looked = events.find((e) => e.kind === 'looked')!
  assert.ok(distance(looked.at, plan.behind) < 6 && arc(looked.at, off(1)) > 2, 'it looked on the far side')
  assert.ok(seconds < 40, `${seconds}`)
})

test('each wait is the time the sound is under way from where it stands, to the step', () => {
  const { events, s } = scene(world(), off(90)),
    waits: number[] = []
  let called: (typeof events)[number] | undefined
  for (const e of events) {
    if (e.kind === 'called') called = e
    if (e.kind !== 'answered') continue
    const real = (Math.hypot(called!.at.x, called!.at.y) - 40) / 343,
      took = (e.step - called!.step) * H
    near(e.delay, real, 1e-9)
    assert.ok(took >= real - 1e-6 && took < real + H + 1e-6, `${took} for ${real}`)
    waits.push(took)
    assert.ok(called!.kind === 'called' && called!.back[0].delay === e.delay)
  }
  assert.equal(waits.length, 3)
  assert.ok(
    events.every((e) => e.kind !== 'answered' || e.heard),
    'the child is near enough to hear it too',
  )
  near(waits[0], waits[1], H + 1e-9, 'from the same place it takes as long')
  assert.ok(waits[2] < SOONER * waits[0] + H, `closer it is sooner: ${waits}`)
  assert.equal(s.waits.length, 3)
})

test('a kin that flies comes down and calls as soon as one that runs', () => {
  const heights: number[] = [],
    { events } = scene(world({ id: 'volt' }), off(90), undefined, 8)
  for (const e of events) if (e.kind === 'called') heights.push(e.high)
  assert.equal(heights.length, 3)
  assert.ok(heights.every((z) => z <= 0.5))
  assert.ok(events[0].step * H < 1 && events.at(-1)!.kind === 'over' && events.some((e) => e.kind === 'sat'))
})

test('from farther off it waits longer', () => {
  const first = (d: number) => {
    const { events } = scene(world({ hero: off(d) }), off(d))
    return (events[1].step - events[0].step) * H
  }
  near(first(110) - first(65), 45 / 343, H + 1e-9)
})

test('no scene where nothing answers, where there is no closer place, or where the child is too far from it', () => {
  assert.equal(planEcho(off(500), world({ hero: off(500) })), null)
  assert.equal(planEcho(off(50), world({ hero: off(50) })), null, 'closer it would hear nothing')
  assert.equal(planEcho(off(300), world({ hero: off(300) })), null)
  assert.equal(planEcho(off(90), world({ open: (x) => x > 110 })), null)
  // No way there: every road ends where it begins.
  assert.equal(planEcho(off(90), world({ route: () => [] })), null)
})

test('it never goes farther from the child than it would follow, and when they go on it is over', () => {
  const { plan } = scene(world(), off(90))
  for (const p of [plan.near, plan.behind]) assert.ok(distance(p, off(100)) <= ECHO_LEASH)
  const w = world(),
    { events } = scene(w, off(90), (part) => {
      if (part === 'round') w.hero = off(600)
    })
  assert.deepEqual(events.at(-1)!.kind, 'over')
  assert.ok(!events.some((e) => e.kind === 'sat'))
})

test('there are places in the real valley where it can be played, on ground that can be walked', () => {
  // CRAGS is not exported yet: read as it stands in the file, so the test fails when it is moved or changed.
  const text = readFileSync(new URL('../src/curiosity/geography.ts', import.meta.url), 'utf8'),
    list = /const CRAGS[^=]*= (\[[\s\S]*?\n\])/.exec(text)
  assert.ok(list)
  const crags = JSON.parse(list[1].replace(/,\s*\]/g, ']')) as Crag[]
  assert.equal(crags.length, 4)
  const paths = new Trails(specimenBlocks('valley')),
    open = (x: number, y: number) => paths.walkable(x, y)
  let played = 0
  for (const crag of crags)
    for (const [dx, dy] of Array.from({ length: 16 }, (_, i) => [
      Math.cos(i * 0.3927) * 125,
      Math.sin(i * 0.3927) * 125,
    ])) {
      const at = { x: crag[0] + dx, y: crag[1] + dy }
      if (!open(at.x, at.y)) continue
      const w = world({ hero: at, open, crags, height: heightAt, route: (a, b) => paths.route(a, b) })
      const plan = planEcho(at, w)
      if (!plan) continue
      const { events } = scene(w, at)
      assert.ok(
        events.some((e) => e.kind === 'sat'),
        `at ${at.x}, ${at.y}: ${events.map((e) => e.kind)}`,
      )
      played++
    }
  assert.ok(played >= 3, `${played} places`)
})
