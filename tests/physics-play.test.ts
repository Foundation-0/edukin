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
  const at = (x: number, y: number, z: number, k: number) => {
    const w = airAt({ breeze: sky.weather, t: sim, fronts }, x, y, z)
    return { x: w.x * k, y: w.y * k }
  }
  const env = (): PlayEnv =>
    ({
      hero: { x: home.x + 60, y: home.y },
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
    m.run(3)
    const a = m.view.debug.streaksNow()
    m.run(0.25)
    const b = new Map(m.view.debug.streaksNow().map((q) => [q.id, q]))
    const v = a.filter((q) => b.has(q.id)).map((q) => Math.hypot(b.get(q.id)!.x - q.x, b.get(q.id)!.y - q.y))
    assert.ok(v.length > 2, 'there are streaks to measure')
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
