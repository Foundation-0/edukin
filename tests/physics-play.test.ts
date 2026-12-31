/**
 * What the play view does with the wind over minutes, not one step: the quiet start ends, thinned heads fill out
 * again, and what is written down about shelter is about shelter. The view runs here without a page: nothing draws.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame } from '../src/game'
import { water } from '../src/land'
import { skyAt } from '../src/living/almanac'
import { specimensOf } from '../src/living/specimens'
import { airAt, type Front } from '../src/physics/air'
import { eventLog } from '../src/physics/log'
import { H } from '../src/physics/units'
import { REGROW, wildClocks } from '../src/play/clocks'
import { createPlayView, type PlayEnv, type PlayHooks } from '../src/play/view'
import { breezeOf, downwind, gustAt, stepBreeze } from '../src/play/wind'

/** A dry, sunny late spring noon, when the dandelions stand as clocks. */
const NOON = (() => {
  for (let day = 110; day < 150; day++)
    for (let m = day * 1440 + 600; m < day * 1440 + 960; m += 30) {
      const s = skyAt(m, 7)
      if (s.sunny && s.weather.rain === 0 && s.weather.windSpeed < 4) return m
    }
  throw new Error('no fair noon')
})()

function meadow(over: { trust?: number; wind?: number; still?: boolean } = {}) {
  const g = newGame() as unknown as PlayHooks['game']
  g.living = { ...(g.living ?? {}), t: NOON, seed: 7 } as never
  g.play = { ...(g.play ?? {}), firsts: {}, blown: {}, sown: [], tally: {}, ...(over.trust ? { trust: over.trust } : {}) } as never
  g.team = [] as never
  const dry = (x: number, y: number) => !water(x, y),
    home = wildClocks(specimensOf('valley'), dry).find((c) => Math.hypot(c.x, c.y) < 500)!
  const sky = skyAt(NOON, 7)
  if (over.wind !== undefined) sky.weather = { ...sky.weather, windSpeed: over.wind }
  const fronts: Front[] = [],
    log = eventLog()
  let sim = 0,
    lee = 1
  const hero = { x: home.x + 60, y: home.y }
  const at = (x: number, y: number, z: number, k: number) => {
    const w = airAt({ breeze: sky.weather, t: sim, fronts }, x, y, z)
    return { x: w.x * k, y: w.y * k }
  }
  const env = (): PlayEnv =>
    ({
      hero,
      moving: false,
      facing: 'down',
      sky,
      wall: sim,
      sim,
      fields: {
        wind: (x: number, y: number, z: number) => at(x, y, z, lee),
        open: (x: number, y: number, z: number) => at(x, y, z, 1),
        rise: () => 0,
        current: () => null,
        depth: () => 0,
        ground: () => ({ kind: 'grass', slope: { x: 0, y: 0 }, grip: 1, wet: 0 }),
        fronts,
      },
      log,
      cam: { x: home.x - 150, y: home.y - 100 },
      w: 400,
      h: 250,
      wet: 0,
      dewy: 0,
      reduced: false,
      open: dry,
      clear: dry,
      lead: undefined,
      partner: { x: home.x + 90, y: home.y },
      hold: false,
      late: 0,
    }) as unknown as PlayEnv
  const view = createPlayView({
    game: g,
    persist: () => {},
    sound: () => {},
    befriended: () => {},
    first: () => {},
  })
  return {
    g,
    view,
    log,
    sky,
    hero,
    env,
    shelter: (k: number) => (lee = k),
    run(seconds: number) {
      for (let i = 0; i < seconds * 60; i++) {
        sim += H
        view.step(H, env())
      }
    },
  }
}
const stripped = (m: ReturnType<typeof meadow>) => m.log.all().filter((f) => f.kind === 'stripped')

test('a loaded game with a kin that trusts the child has wind that frees seeds from the start', () => {
  // The kin's catches are not in the save, so a game loaded again used to count as a new one, and with the opening
  // gust long gone no wind ever took a seed off a head.
  const m = meadow({ trust: 0.6, wind: 5 })
  m.run(6)
  assert.ok(stripped(m).length > 0, 'the wind has pulled seeds off')
})

test('the quiet start of a new game is over within half a minute, whatever the kin does', () => {
  const m = meadow({ wind: 5 })
  m.run(2)
  assert.equal(stripped(m).length, 0, 'it does start quiet')
  m.run(30)
  assert.ok(stripped(m).length > 0, 'and then the wind frees seeds like any other wind')
})

test('a head the wind has thinned fills out again, and does not stay thin for as long as the page is open', () => {
  const m = meadow({ trust: 0.6, wind: 4 })
  m.run(12)
  const thin = Object.entries(m.view.debug.thinned()).filter(([, n]) => n > 0)
  assert.ok(thin.length > 0, 'some heads have lost a few seeds')
  m.g.living.t += REGROW + 1
  const later = m.view.debug.thinned()
  for (const [key] of thin) assert.equal(later[key] ?? 0, 0, key + ' is whole again')
})

test('what is written down about shelter compares the same moment: a lull in the open is not shelter', () => {
  const open = meadow({ trust: 0.6, wind: 5 })
  open.run(8)
  const free = open.log.all().filter((f) => f.kind === 'released' || f.kind === 'stripped') as { wind: number; open: number }[]
  assert.ok(free.length > 2)
  for (const f of free) assert.ok(Math.abs(f.wind - f.open) < 1e-9, `in the open the two are one: ${f.wind} and ${f.open}`)
  const lee = meadow({ trust: 0.6, wind: 9 })
  lee.shelter(0.9)
  lee.run(40)
  const behind = lee.log.all().filter((f) => f.kind === 'released' || f.kind === 'stripped') as { wind: number; open: number }[]
  assert.ok(behind.length > 0)
  for (const f of behind) assert.ok(Math.abs(f.wind / f.open - 0.9) < 1e-6, 'behind a tree the shelter is what is left out')
})

test('streaks ride the wind the seeds ride: slow in a lee', () => {
  const pace = (k: number) => {
    const m = meadow({ trust: 0.6, wind: 5 })
    m.shelter(k)
    m.run(2)
    const v: number[] = []
    // Looked at over a few seconds, since at any one moment there may be only a couple of them.
    for (let i = 0; i < 8; i++) {
      const a = m.view.debug.streaksNow()
      m.run(0.25)
      const b = new Map(m.view.debug.streaksNow().map((q) => [q.id, q]))
      for (const q of a) if (b.has(q.id)) v.push(Math.hypot(b.get(q.id)!.x - q.x, b.get(q.id)!.y - q.y))
    }
    assert.ok(v.length > 16, 'there are streaks to measure')
    return v.sort((p, q) => p - q)[v.length >> 1]
  }
  assert.ok(pace(0.3) < 0.55 * pace(1), 'a streak behind a tree goes by as slowly as a seed there')
})

test('the live wind eases to the almanac and its gusts never jump', () => {
  const to = { windFrom: 350, windSpeed: 5 }
  const b = breezeOf(to)
  for (let i = 0; i < 1800 * 60; i++) stepBreeze(b, to, H)
  const spots = Array.from({ length: 40 }, (_, i) => [i * 53, i * 31] as const)
  const before = spots.map(([x, y]) => gustAt(b, x, y, 0))
  // Half an hour in, the almanac's wind changes by a tenth. The gust at a spot used to become another one at once.
  stepBreeze(b, { windFrom: 350, windSpeed: 5.1 }, H)
  spots.forEach(([x, y], i) => assert.ok(Math.abs(gustAt(b, x, y, 0) - before[i]) < 0.03, `gust at ${x}, ${y}`))
  const next = { windFrom: 10, windSpeed: 5.1 }
  for (let i = 0; i < 40 * 60; i++) {
    stepBreeze(b, next, H)
    assert.ok(b.windFrom >= 349 || b.windFrom <= 11, `it turns the short way round: ${b.windFrom}`)
  }
  assert.ok(Math.abs(b.windSpeed - 5.1) < 0.01 && Math.abs(b.windFrom - 10) < 0.1)
  stepBreeze(b, { windFrom: 200, windSpeed: 9 }, H, true)
  assert.ok(Math.abs(b.windFrom - 200) < 1e-9 && Math.abs(b.windSpeed - 9) < 1e-9, 'a clock moved by hand takes the new wind at once')
  assert.ok(downwind(200).y < 0)
})

// ---------- the hands ----------

/** A hero with a clock in the hand, picked from the ground beside them. */
const holding = () => {
  const m = meadow({ trust: 0.6, wind: 2 })
  m.run(1)
  const c = m.view.debug.clocks().find((q) => q.head === 'clock' && !m.view.debug.thinned()[q.key])!
  Object.assign(m.hero, { x: c.x - 12, y: c.y })
  m.run(0.1)
  assert.equal(m.view.reach(m.env())?.key, c.key, 'what E would pick is the clock at hand')
  assert.ok(m.view.interact(m.env(), 'pick'))
  m.run(0.6)
  assert.equal(m.view.inHand, 'clock')
  return m
}
const mine = (m: ReturnType<typeof meadow>) => m.view.debug.seeds().filter((s) => s.by === 'hero').length

test('one press of E is one whole breath: the chest fills, and then the clock in the hand is blown bare', () => {
  const m = holding()
  m.view.interact(m.env())
  m.view.interactUp(m.env())
  m.run(0.05)
  assert.ok(m.view.debug.state().blowing && m.view.holding, 'first the hero breathes in')
  m.run(0.5)
  assert.equal(m.view.holding, false)
  assert.ok(mine(m) >= 8, 'and the seeds go: ' + mine(m))
})

test('the softest pull takes only a few seeds off the clock in the hand, and a hard one takes the rest', () => {
  const m = holding(),
    blow = (pull: number) => {
      m.view.hand({ kind: 'breath', phase: 'start', dir: { x: 1, y: 0 }, pull }, m.env())
      m.run(0.6)
      m.view.hand({ kind: 'breath', phase: 'end', dir: { x: 1, y: 0 }, pull }, m.env())
      m.run(0.2)
    }
  blow(0.05)
  assert.equal(m.view.holding, true, 'most of them hold on')
  const few = mine(m)
  assert.ok(few >= 1 && few <= 6, 'a few let go: ' + few)
  m.run(1.5)
  blow(1)
  assert.equal(m.view.holding, false)
})

test('a pebble at hand is offered, taken up, thrown on letting go of E, and let fall', () => {
  const m = meadow({ trust: 0.6, wind: 2 })
  m.run(0.1)
  const put = () => m.view.debug.drop('pebble', m.hero.x + 4, m.hero.y + 2)
  const id = put()
  assert.deepEqual([m.view.looseReach(m.env())?.kind, m.view.looseReach(m.env())?.key], ['pebble', 'loose:' + id])
  assert.ok(m.view.interact(m.env(), 'take'))
  assert.deepEqual([m.view.inHand, m.view.looseHeld, m.view.holding], ['loose', 'pebble', false])
  assert.equal(m.view.reach(m.env()), undefined, 'a full hand picks nothing')
  // The arm goes back while E is down.
  m.view.interact(m.env())
  m.run(0.5)
  assert.equal(m.view.inHand, 'loose')
  m.view.interactUp(m.env())
  m.run(0.1)
  assert.equal(m.view.inHand, 'none')
  assert.equal(m.log.last('thrown')?.id, id)
  m.run(8)
  put()
  m.view.interact(m.env(), 'take')
  // A card that opens over a drawn back arm: nothing is thrown, and the hand keeps it.
  m.view.interact(m.env())
  m.view.letGo()
  m.run(0.3)
  assert.equal(m.view.inHand, 'loose')
  assert.ok(m.view.drop(m.env()))
  assert.equal(m.view.drop(m.env()), false)
  assert.equal(m.view.inHand, 'none')
})
