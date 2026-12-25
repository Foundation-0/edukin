import assert from 'node:assert/strict'
import { test } from 'node:test'
import { downwind } from '../src/play/wind'
import { skyAt } from '../src/living/almanac'
import { NEW_GAME_START, freshLiving } from '../src/living/state'
import { fineStart } from '../src/play/morning'
import { STALK, headShed, numbers } from '../src/play/seeds'
import { airAt, jetAt, type Front, type Jet } from '../src/physics/air'
import { eventLog } from '../src/physics/log'
import { newGame } from '../src/game'
import { createPlayView, type PlayEnv, type PlayHooks } from '../src/play/view'
import { HEAD_SEEDS } from '../src/physics/heads'
import { AIR, H } from '../src/physics/units'
import { specimensOf } from '../src/living/specimens'
import { answerOf } from '../src/play/answers'
import { REGROW, chooseGust, gustStamp, headOf, type Air } from '../src/play/clocks'
import { FIRSTS, FIRST_ORDER, isFirst } from '../src/play/firsts'
import { FLOAT_LIFE, FLOAT_SEEN, RIVER_PACE, stepFloaters, type Floater } from '../src/play/floats'
import { chooseInteraction } from '../src/play/priority'
import { freshPlay, restorePlay } from '../src/play/save'
import {
  BOLD,
  FETCH_AFTER,
  FOLLOW,
  NUDGE_AFTER,
  STILL_CAP,
  freshShy,
  pet,
  stepShy,
  type Shy,
  type ShyEvent,
  type ShyWorld,
} from '../src/play/shy'

const dice = (seed = 7) => {
  let s = seed
  return () => (s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff
}
function live(s: Shy, seconds: number, w: Partial<ShyWorld> & { hero: ShyWorld['hero'] }, each?: (t: number) => void) {
  const world: ShyWorld = { moving: false, seeds: [], open: () => true, rand: dice(3), ...w }
  const events: ShyEvent[] = []
  for (let t = 0; t < seconds; t += 1 / 60) {
    each?.(t)
    events.push(...stepShy(s, 1 / 60, world))
  }
  return events
}
const sitting = (trust: number, hero = { x: 24, y: 0 }): Shy => ({
  ...freshShy({ x: 0, y: 0 }, trust),
  state: 'sit',
  x: 0,
  y: 0,
  home: { x: 0, y: 0 },
})

// ---------- a seed on water floats and drifts ----------

test('a seed on the river floats and is carried downstream for a few seconds, then goes', () => {
  // The air a floater reads is the water's own current in metres a second (22 drawn units for 1 m/s).
  const pace = RIVER_PACE / 22
  const air = {
    current: () => ({ x: 0, y: pace }),
    wind: () => ({ x: 0, y: 0 }),
    water: () => true,
  }
  const list: Floater[] = [{ x: 100, y: 200, age: 0, by: 'hero', n: 1 }]
  let seen = 0,
    gone = 0,
    t = 0
  const start = { ...list[0] }
  let midY = 0,
    earlyV = NaN,
    midV = NaN
  for (; t < 8 && list.length; t += 1 / 60) {
    const r = stepFloaters(list, 1 / 60, air)
    seen += r.seen.length
    gone += r.gone.length
    // `t` is the time before this step, so the floater's own age is the time to read it by.
    const f = list[0]
    if (f && Math.abs(f.age - 0.1) < 1 / 120) earlyV = f.vy!
    if (f && Math.abs(f.age - 2) < 1 / 120) {
      midY = f.y
      midV = f.vy!
    }
  }
  assert.equal(seen, 1, 'it counts as floated away once')
  assert.equal(gone, 1)
  assert.ok(t > FLOAT_LIFE - 0.1 && t < FLOAT_LIFE + 0.1, 'afloat about ' + FLOAT_LIFE + ' s: ' + t)
  assert.ok(FLOAT_SEEN < FLOAT_LIFE)
  // The water takes about a third of a second to pick a seed up (it starts at rest and is dragged up to the
  // current's speed), so in its first 2 s it covers about 1.7 times the pace, not 2.
  assert.ok(midY - start.y > RIVER_PACE * 1.6, 'it was moving downstream, not sinking where it fell: ' + (midY - start.y))
  // Drag takes time: a tenth of a second in, it has under half the water's speed.
  assert.ok(earlyV > 0 && earlyV < RIVER_PACE / 2, 'the water has only begun to take it at 0.1 s: ' + earlyV)
  // And after 2 s it rides at the water's own speed, to within 2 percent.
  assert.ok(Math.abs(midV - RIVER_PACE) < RIVER_PACE * 0.02, 'at 2 s it goes as fast as the water: ' + midV)
})

test('a floating seed that drifts off the water is gone at the bank', () => {
  const list: Floater[] = [{ x: 0, y: 0, age: 0, by: 'gust', n: 2 }]
  // Still water (no current) with a wind over it, in metres a second: the wind alone nudges it to the bank.
  const r = stepFloaters(list, 0.5, {
    current: () => null,
    wind: () => ({ x: 20, y: 0 }),
    water: (x) => x < 1,
  })
  assert.equal(r.gone.length, 1)
  assert.equal(list.length, 0)
})

// ---------- gust-puffed heads and the opening gust ----------

test('a head a gust has puffed is bare for a shorter while than one blown by hand, then a clock again', () => {
  const air: Air = { dayOfYear: 150, bright: true, damp: false }
  const c = { key: 'w:1:2', x: 0, y: 0 }
  const t0 = 1000
  const play = freshPlay()
  play.blown[c.key] = gustStamp(t0)
  assert.equal(headOf(c, play, t0 + 1, air), 'bare', 'it does not shed again at once')
  assert.equal(headOf(c, play, t0 + REGROW / 2 + 5, air), 'clock', 'and it grows back in half the time')
  const hand = freshPlay()
  hand.blown[c.key] = t0
  assert.equal(headOf(c, hand, t0 + REGROW / 2 + 5, air), 'bare', 'a head blown bare by hand takes longer')
  assert.equal(gustStamp(10), 0, 'never a negative minute (a save would drop it)')
})

test('the opening gust lifts a real ripe clock upwind of the den, or nothing at all', () => {
  const d = downwind(270) // blows east
  const den = { x: 300, y: 100 }
  const hero = { x: 200, y: 100 }
  const upwind = { key: 'w:up', x: 190, y: 110 }
  const downwindClock = { key: 'w:down', x: 420, y: 100 }
  const off = { key: 'w:off', x: 190, y: 400 }
  const rand = dice(5)
  const o = { audience: den, dir: d, opening: true, hero: { x: 200, y: -300 }, rand }
  assert.equal(chooseGust([upwind, downwindClock, off], o)?.key, 'w:up')
  assert.equal(chooseGust([downwindClock, off], o), undefined, 'no clock upwind: no seeds from thin air')
  assert.equal(chooseGust([], o), undefined)
  // A clock right beside the hero is left for the hero.
  assert.equal(chooseGust([{ key: 'w:near', x: 210, y: 100 }], { ...o, hero }), undefined)
  // Later gusts may lift any ripe clock in view.
  assert.ok(chooseGust([downwindClock], { ...o, opening: false }))
})

test('on a fine first morning a gust front by itself frees most of a head, so the helped opening is only a guarantee', () => {
  // The opening gust of a new game is helped: its chosen head lets six seeds go when the front arrives, whatever
  // their holds. This sweep shows the help is a guarantee and not the usual cause. For the first 20 fine first
  // mornings, a front like the opening one (25 units upwind, 70 across, 0.8 of the mean wind on top, 9 s long)
  // passes over heads all about the meadow, and each seed lets go only when the air beats its own hold.
  const starts: number[] = []
  for (let base = 1; starts.length < 20; base++) {
    const s = fineStart(base, NEW_GAME_START)
    if (!starts.includes(s)) starts.push(s)
  }
  const z = STALK / AIR
  const bits = (mask: number) => {
    let n = 0
    for (let m = mask; m; m &= m - 1) n++
    return n
  }
  let heads = 0,
    most = 0
  for (const seed of starts) {
    const breeze = skyAt(NEW_GAME_START, seed).weather,
      d = downwind(breeze.windFrom)
    let freed = 0,
      spots = 0
    // Where a head stands decides which part of a gust is over it when the front comes, so many spots are tried.
    for (let p = 0; p < 24; p++) {
      const x = ((p * 137) % 500) - 250,
        y = ((p * 71) % 300) - 150,
        key = `w:${p}:${seed % 7}`,
        born = 4.2,
        fronts: Front[] = [{ x: x - d.x * 25, y: y - d.y * 25, r: 70, gain: 0.8, born, life: 9 }]
      let mask = 0
      for (let t = born; t <= born + 9; t += H) {
        const w = airAt({ breeze, t, fronts }, x, y, z)
        for (const i of headShed(key, mask, Math.hypot(w.x, w.y), breeze.windSpeed)) mask |= 1 << i
      }
      freed += bits(mask)
      spots++
      heads++
      if (bits(mask) >= 6) most++
    }
    assert.ok(
      freed / spots >= 6,
      `seed ${seed}: the front frees at least 6 of ${HEAD_SEEDS} seeds a head: ${(freed / spots).toFixed(1)}`,
    )
  }
  // Not every head: one that the front reaches in a lull keeps most of its seeds. That is what the help is for.
  assert.ok(most / heads > 0.6, `most heads lose 6 seeds or more to the front alone: ${most} of ${heads}`)
  assert.ok(most < heads, 'and some do not, which is why the opening is helped')
})

test('an ordinary gust thins a head by a few seeds and hardly ever strips it', () => {
  // With no front, only the loosest seeds go: a seed holds against the wind it has already stood.
  const breeze = { windFrom: 250, windSpeed: 4 }
  let total = 0,
    heads = 0,
    stripped = 0
  for (let cx = -6; cx < 6; cx++)
    for (let cy = -2; cy < 2; cy++) {
      const x = cx * 64,
        y = cy * 64
      let mask = 0
      for (let t = 0; t <= 60; t += H) {
        const w = airAt({ breeze, t }, x, y, STALK / AIR)
        for (const i of headShed(`w:${cx}:${cy}`, mask, Math.hypot(w.x, w.y), breeze.windSpeed)) mask |= 1 << i
      }
      let n = 0
      for (let m = mask; m; m &= m - 1) n++
      heads++
      total += n
      // Seven gone is the line at which a head is drawn bare (the picture rule).
      if (n >= 7) stripped++
    }
  assert.ok(total / heads >= 1 && total / heads <= 4, 'one to three seeds a head, more or less: ' + total / heads)
  assert.ok(stripped <= heads / 10, `ordinary gusts strip a head only now and then: ${stripped} of ${heads}`)
  // Air slower than the loosest hold takes none.
  assert.deepEqual(headShed('w:1:1', 0, 0.5, 4), [])
})

// ---------- the save ----------

test("a damaged save with a first named 'constructor' is cleaned, and the field book cannot trip on it", () => {
  assert.equal(isFirst('constructor'), false)
  assert.equal(isFirst('toString'), false)
  assert.equal(isFirst('__proto__'), false)
  assert.equal(isFirst('first-puff'), true)
  const p = restorePlay({ firsts: { constructor: 5, valueof: 4, 'first-puff': 3, 'first-nothing': 9 } })
  assert.deepEqual(p.firsts, { 'first-puff': 3 })
  for (const id of Object.keys(p.firsts)) assert.ok(FIRSTS[id as keyof typeof FIRSTS].title)
  assert.ok(FIRST_ORDER.every((id) => FIRSTS[id].title && FIRSTS[id].saw))
})

test('the kin has asked at a clock once, and that is kept', () => {
  assert.equal(restorePlay({ nudged: true }).nudged, true)
  assert.equal(restorePlay({ nudged: 'yes' }).nudged, undefined)
})

test('the friendship sketch says only what every way of joining shares', () => {
  const f = FIRSTS['first-friend']
  assert.equal(f.title, 'It trusts me')
  assert.ok(!/seed/i.test(f.saw) && !/kept still/i.test(f.saw), f.saw)
})

test('the spores sketch names no shape that one of the fungi does not have', () => {
  const kinds = new Set(specimensOf('valley').filter((s) => answerOf(s) === 'spores').map((s) => s.taxon))
  assert.ok(kinds.has('bracket') && kinds.size > 1, 'brackets and stalked ones: ' + [...kinds])
  // A bracket is a shelf on a dead limb: no stalk, no cap, no toadstool.
  assert.doesNotMatch(FIRSTS['first-spores'].saw, /toadstool|mushroom|stalk|cap\b|bracket|shelf/i)
})

// ---------- a gift of seeds is not lost on a reload ----------

test('trust the kin has gained is what a reload finds (the save round trip keeps it)', () => {
  const play = freshPlay()
  const s = freshShy({ x: 10, y: 10 }, 0)
  // A gift is caught: trust jumps by a seed's worth. The view writes it as it changes.
  s.trust = 0.56
  play.trust = Math.round(s.trust * 1000) / 1000
  play.den = { x: 12, y: 14 }
  const back = restorePlay(JSON.parse(JSON.stringify(play)))
  assert.equal(back.trust, 0.56)
  assert.deepEqual(back.den, { x: 12, y: 14 })
  assert.equal(freshShy(back.den!, back.trust).trust, 0.56, 'a bold kin comes back bold')
})

// ---------- petting ----------

test('a stroke is welcome only once it has come, never wins it past bold, and not again at once', () => {
  const wild = freshShy({ x: 0, y: 0 }, 0.3)
  assert.equal(pet(wild), 'bolt')
  const bold = sitting(BOLD)
  assert.equal(pet(bold), 'purr')
  assert.ok(bold.trust <= BOLD + 1e-9, 'a stroke does not raise it past bold: ' + bold.trust)
  const high = sitting(0.7)
  pet(high)
  pet(high)
  assert.equal(high.trust, 0.7, 'and never lowers it')
  const near = sitting(0.48)
  near.state = 'sit'
  assert.equal(pet(near), 'bolt', 'below bold it is not welcome yet')
  // Four quick strokes in a row cannot do what a seed does.
  const s = sitting(0.5)
  for (let i = 0; i < 4; i++) pet(s)
  assert.ok(s.trust <= BOLD + 1e-9)
})

// ---------- the kin asks without words ----------

test('sitting by the hero, it looks from the hero to the nearest ripe clock and back', () => {
  const s = sitting(0.6)
  const hero = { x: 60, y: 0 }
  const clock = { x: -80, y: 10 }
  const faces = new Set<number>()
  const looks = new Set<string>()
  live(s, 12, { hero, clock }, () => {
    if (s.state === 'sit') {
      faces.add(s.face)
      looks.add(s.look)
    }
  })
  assert.ok(looks.has('hero') && looks.has('clock'), 'it looked both ways: ' + [...looks])
  assert.equal(faces.size, 2, 'its head turned: toward the hero (east) and toward the clock (west)')
})

test('with no clock about, it only looks at the hero', () => {
  const s = sitting(0.6)
  const looks = new Set<string>()
  live(s, 10, { hero: { x: 60, y: 0 } }, () => s.state === 'sit' && looks.add(s.look))
  assert.deepEqual([...looks], ['hero'])
})

test('after about twenty seconds of sitting with no seed sent, it hops at the clock, once', () => {
  const s = sitting(0.6)
  const hero = { x: 60, y: 0 }
  const clock = { x: -60, y: 10 }
  let at = -1
  const ev = live(s, 50, { hero, clock }, (t) => {
    if (s.state === 'nudge' && at < 0) at = t
  })
  assert.equal(ev.filter((e) => e.kind === 'nudged').length, 1, 'one nudge, and only one')
  assert.ok(at > NUDGE_AFTER - 1 && at < NUDGE_AFTER + 3, 'about 20 s in: ' + at)
  assert.ok(s.nudged)
  // It went toward the clock.
  const again = live(s, 60, { hero, clock })
  assert.ok(!again.some((e) => e.kind === 'nudged'), 'never again')
})

test('a kin that has nudged before does not do it again after a reload', () => {
  const s = freshShy({ x: 0, y: 0 }, 0.6, true)
  Object.assign(s, { state: 'sit' })
  const ev = live(s, 40, { hero: { x: 60, y: 0 }, clock: { x: -60, y: 10 } })
  assert.ok(!ev.some((e) => e.kind === 'nudged'))
})

test('a seed sent by the child while it sits sends it chasing, and the wait starts over', () => {
  const s = sitting(0.6)
  const hero = { x: 60, y: 0 }
  const clock = { x: -60, y: 10 }
  live(s, 15, { hero, clock })
  assert.ok(s.sitT > 10)
  const seed = { x: 20, y: 0, h: 8, vx: 0, vy: 0, age: 0, n: 1, by: 'hero' as const }
  live(s, 0.1, { hero, clock, seeds: [seed] })
  assert.ok(s.state === 'chase' || s.state === 'pounce', s.state)
  assert.equal(s.sitT, 0)
})

// ---------- patience gets somewhere ----------

test('at full patience for half a minute it fetches a clock and puts it in the hero hand', () => {
  const s = sitting(STILL_CAP)
  const hero = { x: 60, y: 0 }
  const clock = { x: -90, y: 20 }
  const events: ShyEvent[] = []
  const world: ShyWorld = { hero, moving: false, seeds: [], open: () => true, clock, rand: dice(2) }
  let tookAt = -1,
    gaveAt = -1
  for (let t = 0; t < 120; t += 1 / 60) {
    // The nudge comes first, as it does in play; once it has been, patience carries on.
    const e = stepShy(s, 1 / 60, world)
    events.push(...e)
    if (e.some((x) => x.kind === 'took') && tookAt < 0) tookAt = t
    if (e.some((x) => x.kind === 'gave') && gaveAt < 0) {
      gaveAt = t
      break
    }
  }
  assert.ok(tookAt >= FETCH_AFTER - 1, 'it waited its half minute: ' + tookAt)
  assert.ok(gaveAt > tookAt, 'then brought it')
  const took = events.find((e) => e.kind === 'took') as Extract<ShyEvent, { kind: 'took' }>
  assert.deepEqual(took.at, clock, 'it took the clock the child could see')
  const gave = events.find((e) => e.kind === 'gave') as Extract<ShyEvent, { kind: 'gave' }>
  assert.ok(Math.hypot(gave.at.x - hero.x, gave.at.y - hero.y) < 40, 'and put it down by the hero')
})

test('it does not fetch while the hero is walking about, or already holds a clock', () => {
  const clock = { x: -90, y: 20 }
  const a = sitting(STILL_CAP)
  const ev1 = live(a, 80, { hero: { x: 60, y: 0 }, clock, holding: true })
  assert.ok(!ev1.some((e) => e.kind === 'took'))
  const b = sitting(STILL_CAP)
  const ev2 = live(b, 80, { hero: { x: 60, y: 0 }, clock, moving: true })
  assert.ok(!ev2.some((e) => e.kind === 'took'))
  const c = sitting(0.6)
  const ev3 = live(c, 25, { hero: { x: 60, y: 0 }, clock })
  assert.ok(!ev3.some((e) => e.kind === 'took'), 'only full patience earns it')
})

// ---------- it does not follow for ever ----------

test('a bold kin does not follow across the whole valley', () => {
  const s = sitting(0.6)
  const hero = { x: 0, y: 0 }
  live(s, 5, { hero: { x: 40, y: 0 } })
  hero.x = FOLLOW + 200
  const before = { x: s.x, y: s.y }
  live(s, 20, { hero, moving: false })
  assert.ok(Math.hypot(s.x - before.x, s.y - before.y) < 60, 'it stays where it is when the hero is far off')
})

// ---------- the nearest thing wins ----------

test('a held clock is blown, whatever else is in reach', () => {
  assert.equal(chooseInteraction({ held: true, thing: 5 }), 'blow')
})
test('a ripe clock is picked when it is the nearest thing, or nothing else is in reach', () => {
  assert.equal(chooseInteraction({ held: false, clock: 10 }), 'pick')
  assert.equal(chooseInteraction({ held: false, clock: 10, thing: 30, target: 22 }), 'pick')
  assert.equal(chooseInteraction({ held: false, clock: 10, specimen: { gap: 8, patch: true } }), 'pick', 'its own patch is not a rival')
})
test('a sign, instrument, landmark, companion or specimen in reach beats a clock that is only within pick range', () => {
  assert.equal(chooseInteraction({ held: false, clock: 24, thing: 8 }), 'other')
  assert.equal(chooseInteraction({ held: false, clock: 24, target: 10 }), 'other')
  assert.equal(chooseInteraction({ held: false, clock: 24, companion: 12 }), 'other')
  assert.equal(chooseInteraction({ held: false, clock: 24, specimen: { gap: 6, patch: false } }), 'other')
  assert.equal(chooseInteraction({ held: false, thing: 8 }), 'other', 'no clock: whatever is there')
})

test('E throws what is in the hand, and takes up a loose thing only when it is the nearest thing', () => {
  assert.equal(chooseInteraction({ held: false, carrying: true, clock: 4, thing: 2, specimen: { gap: 1, patch: false } }), 'throw')
  assert.equal(chooseInteraction({ held: true, loose: 3 }), 'blow', 'a clock in the hand is for blowing')
  assert.equal(chooseInteraction({ held: false, loose: 20 }), 'take')
  assert.equal(chooseInteraction({ held: false, clock: 20, loose: 8 }), 'take', 'much nearer than the clock')
  assert.equal(chooseInteraction({ held: false, clock: 20, loose: 17 }), 'pick', 'as good as level: the clock wins')
  assert.equal(chooseInteraction({ held: false, loose: 12, thing: 9 }), 'other')
  assert.equal(chooseInteraction({ held: false, loose: 12, specimen: { gap: 12, patch: false } }), 'other', 'a level specimen wins')
  assert.equal(chooseInteraction({ held: false, loose: 6, specimen: { gap: 9, patch: false }, companion: 30 }), 'take')
})

test('a seed the wind brought does not start the waiting again', () => {
  const s = sitting(0.6)
  const hero = { x: 60, y: 0 }
  const clock = { x: -60, y: 10 }
  live(s, 15, { hero, clock })
  const before = s.sitT
  const seed = { x: 20, y: 0, h: 8, vx: 0, vy: 0, age: 0, n: 2, by: 'gust' as const }
  live(s, 0.1, { hero, clock, seeds: [seed] })
  assert.ok(s.sitT >= before, 'the wait goes on after a game with a gust seed: ' + s.sitT)
})

test('a head held up in the hand is saved and restored, and a damaged one is dropped', () => {
  const play = freshPlay()
  play.held = 'w:12:34'
  const back = restorePlay(JSON.parse(JSON.stringify(play)))
  assert.equal(back.held, 'w:12:34')
  assert.equal(restorePlay({ held: 5 }).held, undefined)
  assert.equal(restorePlay({ held: '<script>' }).held, undefined)
  assert.equal(restorePlay({}).held, undefined)
})

// ---------- hands in the world: the play view with no screen ----------

type Still = { x: number; y: number }
/** The play view in a flat dry field of its own, stepped by hand. East of `river` the ground is water. */
function field(o: { wind?: number; river?: number; reduced?: boolean } = {}) {
  const g = Object.assign(newGame({ x: 0, y: 0 }), {
    living: freshLiving(42),
    play: restorePlay(undefined),
  }) as PlayHooks['game']
  g.living.t = 199280
  const sounds: string[] = []
  const view = createPlayView({
    game: g,
    persist: () => {},
    sound: (s) => sounds.push(s),
    befriended: () => {},
    first: () => {},
  })
  const sky = structuredClone(skyAt(199280, 42))
  Object.assign(sky.weather, { windFrom: 270, windSpeed: o.wind ?? 0.5, rain: 0, fog: false, state: 'fair' })
  sky.daylight = true
  const jets: Jet[] = []
  const wet = (x: number) => x > (o.river ?? Infinity)
  const env: PlayEnv = {
    hero: { x: 0, y: 0 },
    moving: false,
    facing: 'right',
    sky,
    wall: 0,
    sim: 0,
    fields: {
      t: 0,
      jets,
      wind: (x, y) => {
        let w = { x: o.wind ?? 0.5, y: 0 }
        for (const j of jets) {
          const v = jetAt(j, x, y, env.sim)
          w = { x: w.x + v.x, y: w.y + v.y }
        }
        return w
      },
      rise: () => 0,
      current: (x) => (wet(x) ? { x: 0, y: 0.6 } : null),
      depth: (x) => (wet(x) ? 1 : 0),
      ground: (x) => ({ kind: wet(x) ? 'water' : 'grass', slope: { x: 0, y: 0 }, grip: 1, wet: 0 }),
    },
    log: eventLog(),
    cam: { x: -200, y: -140 },
    w: 400,
    h: 280,
    wet: 0,
    dewy: 0,
    reduced: o.reduced ?? false,
    open: (x) => !wet(x),
    clear: (x) => !wet(x),
    partner: { x: -32, y: 0 },
    hold: false,
    turn: (d) => {
      env.facing = Math.abs(d.x) > Math.abs(d.y) ? (d.x > 0 ? 'right' : 'left') : d.y > 0 ? 'down' : 'up'
    },
  }
  const run = (seconds: number, each?: () => void) => {
    for (let i = Math.round(seconds / H); i > 0; i--) {
      env.sim += H
      ;(env.fields as { t: number }).t = env.sim
      env.wall += H
      each?.()
      view.step(H, env)
      for (let k = jets.length - 1; k >= 0; k--) if (env.sim > jets[k].born + jets[k].life) jets.splice(k, 1)
    }
  }
  run(H)
  const facts = (kind: string) => env.log.all().filter((f) => f.kind === kind)
  const thing = (id: number) => view.debug.looseNow().find((q) => q.id === id)!
  /** Walks the hero (in one jump) to stand `off` units west of the nearest ripe clock, and gives the clock. */
  const besideClock = (off: number) => {
    const c = view.debug.clocks().filter((q) => q.head === 'clock').sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0]
    Object.assign(env.hero, { x: c.x - off, y: c.y })
    env.cam = { x: env.hero.x - 200, y: env.hero.y - 140 }
    return c
  }
  return { g, view, env, run, facts, thing, sounds, besideClock }
}
const EAST: Still = { x: 1, y: 0 }

test('a pull from the hero blows every seed off the clock in the hand within half a second', () => {
  const m = field()
  const c = m.besideClock(16)
  assert.ok(m.view.interact(m.env, 'pick'))
  assert.equal(m.view.inHand, 'clock')
  m.view.hand({ kind: 'breath', phase: 'start', dir: EAST, pull: 0.2 }, m.env)
  m.view.hand({ kind: 'breath', phase: 'move', dir: EAST, pull: 0.9 }, m.env)
  let most = 0
  m.run(0.5, () => (most = Math.max(most, m.view.debug.state().seeds)))
  assert.equal(m.view.inHand, 'none', 'the bald stalk is let fall')
  assert.ok(most >= 13, 'every seed flew: ' + most)
  assert.equal(m.g.play.blown[c.key], 199280, 'the head it came from is bare')
  assert.ok(m.g.play.firsts['first-puff'] !== undefined)
  assert.ok(m.view.debug.state().lungs < 0.8, 'and the lungs are emptier')
})

test('one tap of E is a whole breath, and holding E goes on until the lungs are empty', () => {
  const m = field()
  m.besideClock(16)
  m.view.interact(m.env, 'pick')
  assert.ok(m.view.interact(m.env))
  m.view.interactUp(m.env)
  m.run(0.6)
  assert.equal(m.view.inHand, 'none')
  assert.ok(m.view.debug.state().seeds >= 8)
  m.run(2)
  assert.equal(m.view.debug.state().lungs, 1, 'the breath ended by itself and the lungs filled again')
  // Now with nothing in the hand and nothing in reach: only the air.
  Object.assign(m.env.hero, { x: m.env.hero.x - 400 })
  assert.ok(m.view.breathe(m.env))
  m.run(1.8)
  assert.ok(m.view.debug.state().lungs < 0.02, 'a long E empties the lungs')
  m.view.interactUp(m.env)
  m.run(1.3)
  assert.equal(m.view.debug.state().lungs, 1)
})

test('empty handed, a breath pulled roughly toward a standing clock takes its seeds, and they are the child\u2019s', () => {
  const m = field()
  const c = m.besideClock(18)
  // Pulled 20 degrees wide of it: a child points, and does not measure.
  const dir = { x: Math.cos(0.35), y: Math.sin(0.35) }
  m.view.hand({ kind: 'breath', phase: 'start', dir, pull: 0.8 }, m.env)
  m.run(0.6)
  const shed = m.facts('stripped').filter((f) => f.by === 'hero')
  assert.ok(shed.length > 0 && Math.hypot(shed[0].x - c.x, shed[0].y - c.y) < 1, 'the clock it was meant for')
  assert.ok(m.view.debug.seeds().some((s) => s.by === 'hero'))
  m.view.hand({ kind: 'breath', phase: 'end', dir, pull: 0.8 }, m.env)
  m.run(0.1)
  const air = m.view.debug.state().lungs
  m.run(0.3)
  assert.ok(m.view.debug.state().lungs > air, 'letting go ends the breath')
})

test('a leaf on the ground scuds away from a breath', () => {
  const m = field({ wind: 0 })
  const id = m.view.debug.drop('leaf', 24, 1)
  m.run(0.1)
  m.view.hand({ kind: 'breath', phase: 'start', dir: EAST, pull: 1 }, m.env)
  m.run(1)
  m.view.hand({ kind: 'breath', phase: 'end', dir: EAST, pull: 1 }, m.env)
  m.run(1)
  assert.ok(m.thing(id).x > 32, 'pushed along: ' + m.thing(id).x)
  assert.equal(m.thing(id).state, 'rest')
})

test('a loose thing is picked up, one at a time, thrown by E, and a longer hold throws farther', () => {
  const reach = (hold: number) => {
    const m = field()
    const id = m.view.debug.drop('pebble', 10, 2)
    m.view.debug.drop('stick', -12, 2)
    m.run(0.1)
    assert.equal(m.view.interact(m.env, 'take'), true)
    assert.equal(m.view.debug.state().holding, 'pebble')
    assert.equal(m.view.interact(m.env, 'take'), true, 'with something in the hand E winds up instead')
    assert.equal(m.view.debug.state().holding, 'pebble', 'and never takes a second thing')
    m.run(hold)
    assert.equal(m.view.debug.state().holding, 'pebble', 'nothing flies before the key comes up')
    m.view.interactUp(m.env)
    m.run(3)
    assert.equal(m.facts('thrown').length, 1)
    // A hard throw may still be rolling, or have rolled out of the ring that is kept. A toss lies where it stopped.
    if (hold < 1) {
      assert.ok(m.facts('rested').some((f) => f.id === id))
      assert.equal(m.thing(id).state, 'rest')
    }
    return m.facts('bounced')[0].x
  }
  const toss = reach(0.05),
    half = reach(0.6),
    full = reach(1.2)
  assert.ok(toss > 25 && toss + 20 < half && half + 20 < full, `${toss} < ${half} < ${full}`)
})

test('the chip that says Throw throws just as a tap of E does', () => {
  const thrown = (by: 'chip' | 'E') => {
    const m = field()
    m.view.debug.drop('pebble', 10, 2)
    m.run(0.1)
    m.view.interact(m.env, 'take')
    m.run(0.5)
    if (by === 'chip') {
      const chip = m.view.prompt(m.env)!
      assert.equal(chip.text, 'Throw')
      chip.act()
    } else {
      m.view.interact(m.env)
      m.view.interactUp(m.env)
    }
    const { speed, angle, dir } = m.facts('thrown')[0]
    return { speed, angle, dir }
  }
  assert.deepEqual(thrown('chip'), thrown('E'))
})

test('a clock the shy kin was carrying when night came is whole again on its stalk', () => {
  const m = field()
  m.besideClock(16)
  m.g.play.trust = 0.7
  m.g.play.nudged = true
  let key: string | undefined
  for (let i = 0; i < 1200 && !key; i++) {
    m.run(0.1)
    key = m.view.debug.state().carried
  }
  assert.ok(key, 'it fetches a clock for the child')
  const head = () => m.view.debug.clocks().find((c) => c.key === key)?.head
  assert.equal(head(), 'bare', 'the head is off its stalk while the kin has it')
  m.env.sky.daylight = false
  m.run(5)
  m.env.sky.daylight = true
  m.run(0.5)
  assert.equal(m.g.play.blown[key], undefined, 'nobody blew it')
  assert.equal(head(), 'clock')
})

test('a tap somewhere lobs the thing there, a tap on the hero lets it fall, and a tap on the thing walks over to it', () => {
  const m = field()
  const id = m.view.debug.drop('cone', 90, 10)
  m.run(0.1)
  const go = m.view.tap({ x: 91, y: 8 }, m.env)
  assert.ok(typeof go === 'object', 'too far to reach: walk first')
  assert.ok(Math.hypot(go.walk.x - 90, go.walk.y - 10) < 20)
  Object.assign(m.env.hero, go.walk)
  go.then()
  assert.equal(m.view.debug.state().holding, 'cone')
  const hero = { ...m.env.hero }
  assert.equal(m.view.tap({ x: hero.x - 100, y: hero.y + 30 }, m.env), true)
  m.run(0.9)
  const hit = m.facts('bounced')[0] ?? m.facts('rolled')[0]
  assert.ok(Math.hypot(hit.x - (hero.x - 100), hit.y - (hero.y + 30)) < 14, 'it came down by the spot')
  m.run(3)
  const at = m.thing(id)
  Object.assign(m.env.hero, { x: at.x + 8, y: at.y })
  assert.equal(m.view.tap({ x: at.x, y: at.y - 2 }, m.env), true, 'in reach: straight into the hand')
  assert.equal(m.view.tap({ x: m.env.hero.x, y: m.env.hero.y - 14 }, m.env), true)
  assert.equal(m.view.inHand, 'none')
  m.run(1.5)
  assert.ok(Math.hypot(m.thing(id).x - m.env.hero.x, m.thing(id).y - m.env.hero.y) < 16, 'at the feet')
  assert.equal(m.facts('thrown').length, 1, 'letting it fall is not a throw')
})

test('a pebble flicked at the river skips, and a lob or a stick does not', () => {
  const at = (kind: 'pebble' | 'stick', act: (m: ReturnType<typeof field>) => void) => {
    const m = field({ river: 20 })
    m.view.debug.drop(kind, 6, 3)
    m.run(0.1)
    m.view.interact(m.env, 'take')
    act(m)
    m.run(3)
    return m
  }
  const flick = (m: ReturnType<typeof field>) => {
    // The hand slows as it opens: the quickest part of the flick, a moment before, is the one that counts.
    m.view.hand({ kind: 'windup', phase: 'start', dir: EAST, pull: 0.3, flick: { x: 500, y: 0 } }, m.env)
    m.run(0.05)
    m.view.hand({ kind: 'windup', phase: 'move', dir: EAST, pull: 0.9, flick: { x: 90, y: 0 } }, m.env)
    m.view.hand({ kind: 'windup', phase: 'end', dir: EAST, pull: 0.9, flick: { x: 10, y: 0 } }, m.env)
  }
  const stone = at('pebble', flick)
  assert.ok(stone.facts('skipped').length >= 2, 'skips: ' + stone.facts('skipped').length)
  assert.equal(stone.facts('sank').length, 1, 'and goes under in the end')
  const lob = at('pebble', (m) => void m.view.tap({ x: 90, y: 0 }, m.env))
  assert.equal(lob.facts('skipped').length, 0)
  assert.equal(lob.facts('sank').length, 1)
  const stick = at('stick', flick)
  assert.equal(stick.facts('skipped').length, 0)
  assert.equal(stick.facts('splashed').length, 1)
  assert.equal(stick.view.debug.looseNow().filter((q) => q.state === 'float').length, 1, 'a stick floats')
  const full = at('pebble', (m) => {
    m.view.interact(m.env, 'throw')
    m.run(1.05)
    m.view.interactUp(m.env)
  })
  assert.ok(full.facts('skipped').length >= 1, 'E held for a second can skip a stone too')
})

test('an arm let back again keeps hold of the thing', () => {
  const m = field()
  m.view.debug.drop('pebble', 6, 3)
  m.run(0.1)
  m.view.interact(m.env, 'take')
  m.view.hand({ kind: 'windup', phase: 'start', dir: EAST, pull: 0.5, flick: { x: 0, y: 0 } }, m.env)
  m.run(0.3)
  m.view.hand({ kind: 'windup', phase: 'end', dir: EAST, pull: 0.05, flick: { x: 0, y: 0 } }, m.env)
  assert.equal(m.view.debug.state().holding, 'pebble')
})

test('a thing pulled along follows on a spring, falls when let go slowly, flies when let go fast', () => {
  const m = field()
  const id = m.view.debug.drop('pebble', 20, 2)
  m.run(0.1)
  assert.equal(m.view.looseAt({ x: 21, y: 0 }, m.env), id)
  const still = { x: 0, y: 0 }
  m.view.hand({ kind: 'carry', phase: 'start', id, at: { x: 20, y: -4 }, vel: still }, m.env)
  m.view.hand({ kind: 'carry', phase: 'move', id, at: { x: 120, y: -20 }, vel: still }, m.env)
  m.run(0.02)
  assert.ok(m.thing(id).x < 27, 'it lags behind the finger')
  m.run(0.6)
  assert.ok(m.thing(id).x > 26 && m.thing(id).x < 31, 'no farther than an arm can reach: ' + m.thing(id).x)
  m.view.hand({ kind: 'carry', phase: 'end', id, at: { x: 120, y: -20 }, vel: still }, m.env)
  assert.equal(m.view.inHand, 'none')
  m.run(1.5)
  assert.equal(m.facts('thrown').length, 0)
  const lay = m.thing(id)
  assert.equal(lay.state, 'rest')
  m.view.hand({ kind: 'carry', phase: 'start', id, at: { x: lay.x, y: lay.y - 4 }, vel: still }, m.env)
  m.run(0.1)
  m.view.hand({ kind: 'carry', phase: 'end', id, at: { x: 40, y: -10 }, vel: { x: 360, y: 0 } }, m.env)
  assert.equal(m.facts('thrown').length, 1)
  m.run(3)
  assert.ok(m.thing(id).x > lay.x + 60)
  // Brought to the hero, it stays in the hand.
  const id2 = m.view.debug.drop('cone', -16, 2)
  m.run(0.1)
  m.view.hand({ kind: 'carry', phase: 'start', id: id2, at: { x: -16, y: 0 }, vel: still }, m.env)
  m.view.hand({ kind: 'carry', phase: 'move', id: id2, at: { x: 0, y: -12 }, vel: still }, m.env)
  m.run(0.5)
  m.view.hand({ kind: 'carry', phase: 'end', id: id2, at: { x: 0, y: -12 }, vel: still }, m.env)
  assert.equal(m.view.debug.state().holding, 'cone')
})

test('a moment or a card stops the hands with nothing blown and nothing thrown', () => {
  const m = field()
  m.view.debug.drop('pebble', 6, 3)
  m.run(0.1)
  m.view.interact(m.env, 'take')
  m.view.hand({ kind: 'windup', phase: 'start', dir: EAST, pull: 0.9, flick: { x: 300, y: 0 } }, m.env)
  m.env.hold = true
  m.view.hand({ kind: 'windup', phase: 'end', dir: EAST, pull: 0.9, flick: { x: 300, y: 0 } }, m.env)
  m.run(0.2)
  assert.equal(m.view.interact(m.env), false)
  assert.equal(m.view.looseAt({ x: 6, y: 0 }, m.env), undefined)
  assert.equal(m.view.sight(m.env), false)
  assert.equal(m.facts('thrown').length, 0)
  assert.equal(m.view.debug.state().holding, 'pebble')
})

test('kin sight lasts four seconds, rests two, and draws no more than 48 marks', () => {
  const m = field()
  assert.ok(m.view.sight(m.env))
  assert.equal(m.view.debug.state().tracers, 48)
  assert.equal(m.view.sight(m.env), false, 'not twice at once')
  m.run(3.9)
  assert.equal(m.view.debug.state().tracers, 48)
  m.run(0.2)
  assert.equal(m.view.debug.state().tracers, 0)
  m.run(1)
  assert.equal(m.view.sight(m.env), false, 'it rests')
  m.run(1.1)
  assert.ok(m.view.sight(m.env))
})

test('the child can turn while E is down: the throw and the breath go the way the hero looks', () => {
  const m = field()
  m.view.debug.drop('pebble', 6, 3)
  m.run(0.1)
  m.view.interact(m.env, 'take')
  m.view.interact(m.env)
  m.run(0.3)
  m.env.facing = 'up'
  m.run(0.3)
  m.view.interactUp(m.env)
  const dir = m.facts('thrown')[0].dir!
  assert.ok(Math.abs(dir.x) < 1e-6 && dir.y < -0.99, 'thrown up the screen, the way the hero turned')
  // The same for a breath: a leaf to the south stirs only once the hero looks that way.
  const n = field({ wind: 0 })
  const id = n.view.debug.drop('leaf', 0, 22)
  n.run(0.1)
  n.view.breathe(n.env)
  n.run(0.3)
  assert.equal(n.thing(id).state, 'rest')
  n.env.facing = 'down'
  n.run(0.5)
  assert.ok(n.thing(id).y > 26, 'it scuds away: ' + n.thing(id).y)
})

test('a standing clock that the breath over the clock in the hand also strips is written down as the child\u2019s', () => {
  const m = field()
  // Past the quiet start of a new game, when no wind takes a standing head yet.
  m.g.play.firsts['first-catch'] = 1
  m.besideClock(16)
  m.view.interact(m.env, 'pick')
  const ripe = m.view.debug.clocks().filter((q) => q.head === 'clock')
  // Another clock to stand a step west of, whatever it is.
  const c = ripe.sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0]
  Object.assign(m.env.hero, { x: c.x - 20, y: c.y })
  m.run(0.6)
  assert.equal(m.facts('stripped').length, 0, 'the light wind alone takes nothing')
  m.view.interact(m.env)
  m.run(0.6)
  const shed = m.facts('stripped')
  assert.ok(shed.some((f) => Math.hypot(f.x - c.x, f.y - c.y) < 1), 'the breath reaches it')
  assert.ok(shed.every((f) => f.by === 'hero'), 'and the wind is not given the credit')
})

test('less motion changes nothing about a throw or a breath', () => {
  const tell = (reduced: boolean) => {
    const m = field({ reduced, river: 60 })
    numbers.next = 0
    // The view does not follow the hero in quite the same way with less motion. Here it misses the splash, whose drops
    // are then never drawn, and that must not change where one seed goes.
    if (reduced) m.env.cam.x -= 170
    m.view.debug.drop('pebble', 6, 3)
    m.run(0.1)
    m.view.interact(m.env, 'take')
    m.view.interact(m.env)
    m.run(0.8)
    m.view.interactUp(m.env)
    m.view.hand({ kind: 'breath', phase: 'start', dir: EAST, pull: 0.5 }, m.env)
    m.run(3)
    m.view.hand({ kind: 'breath', phase: 'end', dir: EAST, pull: 0.5 }, m.env)
    assert.ok(m.facts('splashed').length > 0, 'the pebble went into the river')
    // A clock blown afterwards: its seeds use the shared dice, and fly to the same places.
    m.besideClock(16)
    m.view.interact(m.env, 'pick')
    m.run(1.5)
    m.view.interact(m.env)
    m.view.interactUp(m.env)
    m.run(1)
    assert.ok(m.view.debug.seeds().length >= 8)
    return JSON.stringify([m.env.log.all(), m.view.debug.seeds()])
  }
  assert.equal(tell(true), tell(false))
})
