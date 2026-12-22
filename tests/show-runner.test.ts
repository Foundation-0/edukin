import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame } from '../src/game'
import { skyAt } from '../src/living/almanac'
import { freshLiving } from '../src/living/state'
import { eventLog, type Fact } from '../src/physics/log'
import { EXPLAINS, LINES, steps } from '../src/physics/say'
import { SHOW_FIRST_AFTER, SHOW_FORGET, SHOW_GAP, SHOW_WAIT } from '../src/physics/shows'
import { H } from '../src/physics/units'
import { restorePlay } from '../src/play/save'
import type { AskRow } from '../src/play/show'
import { createPlayView, type PlayEnv, type PlayHooks } from '../src/play/view'
import { distance } from '../src/land'

// The companion's own small experiments as the play view runs them (src/play/show.ts), with no screen: open ground,
// the valley's real dandelions, and a steady wind from the west.

function meadow(o: { reduced?: boolean; alone?: boolean } = {}) {
  const g = Object.assign(newGame({ x: 0, y: 0 }), { living: freshLiving(42), play: restorePlay(undefined) }) as PlayHooks['game']
  g.living.t = 199280
  // The shy one is a friend already: nothing else in the grass chases the seeds.
  g.play.firsts['first-friend'] = 1
  g.team.push({ ...(g.team[0] ?? {}), id: 'pip' } as (typeof g.team)[number])
  const said: string[] = [],
    told: { kin: string; id: string; line: string }[] = []
  let row: AskRow | null = null
  const view = createPlayView({
    game: g,
    persist: () => {},
    sound: () => {},
    befriended: () => {},
    first: () => {},
    say: (t) => said.push(t),
    choices: (r) => (row = r),
    explained: (e) => told.push(e),
  })
  const sky = structuredClone(skyAt(199280, 42))
  Object.assign(sky.weather, { windFrom: 270, windSpeed: 4, rain: 0, fog: false, state: 'fair' })
  sky.daylight = true
  const env: PlayEnv = {
    hero: { x: 0, y: 0 },
    moving: false,
    facing: 'down',
    sky,
    wall: 0,
    sim: 0,
    fields: {
      t: 0,
      wind: () => ({ x: 3, y: 0 }),
      rise: () => 0,
      current: () => null,
      depth: () => 0,
      ground: () => ({ kind: 'grass', slope: { x: 0, y: 0 }, grip: 1, wet: 0 }),
    },
    log: eventLog(),
    cam: { x: -290, y: -200 },
    w: 580,
    h: 400,
    wet: 0,
    dewy: 0,
    reduced: o.reduced ?? false,
    open: () => true,
    clear: () => true,
    lead: o.alone ? undefined : 'pip',
    partner: { x: -32, y: 0 },
    hold: false,
  }
  const step = (n = 1) => {
    for (let i = 0; i < n; i++) {
      env.sim += H
      env.wall += H
      env.cam = { x: env.hero.x - 290, y: env.hero.y - 200 }
      view.step(H, env)
      const at = view.partner()
      if (at) env.partner = { x: at.x, y: at.y }
    }
  }
  /** Steps until something holds. */
  const until = (test: () => unknown, seconds: number, what: string) => {
    for (let i = 0; i < seconds / H; i++) {
      if (test()) return i * H
      step()
    }
    assert.fail(`${what}: ${JSON.stringify(show())}`)
  }
  const show = () => view.debug.state().show
  view.step(0, env)
  // Beside the ripe clock nearest the middle of the valley.
  const c = view.debug
    .clocks()
    .filter((c) => c.head === 'clock')
    .sort((a, b) => distance(a, env.hero) - distance(b, env.hero))[0]
  env.hero = { x: c.x - 50, y: c.y + 30 }
  env.partner = { x: env.hero.x - 30, y: env.hero.y }
  return { g, view, env, step, until, show, said, told, clock: c, row: () => row as AskRow | null }
}
const landed = (n = 1): Fact => ({ kind: 'landed', t: 1, id: n, what: 'seed', by: 'hero', x: 0, y: 0, far: 60 })

test('nothing begins until a minute after the companion joined, and never without the child having earned it', () => {
  const m = meadow({ alone: true })
  m.step(60 * 80)
  m.env.log.push(landed(1))
  m.env.log.push(landed(2))
  m.step(60 * 20)
  assert.equal(m.view.showing(), false, 'no companion, no show')
  m.env.lead = 'pip' as PlayEnv['lead']
  const wait = m.until(() => m.show(), SHOW_FIRST_AFTER + 3, 'a show begins')
  assert.ok(wait >= SHOW_FIRST_AFTER, `it waited ${wait} s`)
  assert.deepEqual([m.show()!.id, m.show()!.phase], ['show-downwind', 'wonder'])
  assert.deepEqual(m.said, [], 'a wondering kin says nothing')

  const bare = meadow()
  bare.step(60 * (SHOW_FIRST_AFTER + 60))
  assert.equal(bare.view.showing(), false, 'the child has blown nothing yet')
})

test('a notice holds a due show back, and a due show holds the next notice back', () => {
  const m = meadow()
  m.env.log.push(landed(1))
  m.env.log.push(landed(2))
  m.env.noticing = true
  m.step(60 * (SHOW_FIRST_AFTER + 5))
  assert.equal(m.show(), undefined)
  assert.equal(m.view.showing(), true, 'it is due, and the world is told so')
  m.env.noticing = false
  m.until(() => m.show(), 3, 'it begins once the notice is over')
})

test('a wonder nobody answers fades, is not counted, and comes back after the gap', () => {
  const m = meadow()
  // The child keeps walking about near by.
  m.env.moving = true
  assert.equal(m.view.show('show-downwind', m.env), true)
  const faded = m.until(() => !m.show(), SHOW_FORGET + 10, 'it fades')
  assert.ok(faded >= SHOW_FORGET, `after ${faded} s`)
  assert.equal(m.g.play.shown, undefined)
  assert.deepEqual(m.said, [])
  m.env.log.push(landed(1))
  m.env.log.push(landed(2))
  const again = m.until(() => m.show(), SHOW_GAP + 5, 'it wonders again')
  assert.ok(again > SHOW_GAP - 2, `${again} s later`)
  // Walking off ends it at once.
  m.env.hero = { x: m.env.hero.x + 260, y: m.env.hero.y }
  m.step(2)
  assert.equal(m.show(), undefined)
})

/** From a wondering kin to its question, with the child standing by. */
function toTheQuestion(m: ReturnType<typeof meadow>) {
  assert.equal(m.view.show('show-downwind', m.env), true)
  m.step(60 * 2)
  assert.equal(m.view.answer(m.env), true, 'a tap is a yes')
  m.until(() => m.show()?.phase === 'said' && m.show()?.line, 40, 'the kin has something to say')
}

test('the whole of a show: what is said is what was measured, a wrong idea costs nothing, the right one is kept', () => {
  const m = meadow()
  toTheQuestion(m)
  const facts = m.env.log.all().filter((f) => f.tag === 'show-downwind')
  assert.ok(facts.every((f) => f.by === 'show'))
  assert.equal(facts.find((f) => f.kind === 'released')!.count, 3)
  const down = facts.filter((f) => f.kind === 'landed')
  assert.equal(down.length, 3)
  const far = down.reduce((n, f) => n + f.far!, 0) / 3
  assert.equal(m.said.filter(Boolean).at(-1), LINES.downwind(steps(far)))
  assert.equal(m.g.play.sown.length, 0, 'a seed of a show never takes root')
  assert.ok(!('first-landing' in m.g.play.firsts) && !('first-puff' in m.g.play.firsts), 'and is no first time')

  // It asks for a guess. The child does not walk, so after a while it asks why.
  m.until(() => m.show()?.phase === 'predict', 12, 'a guess is asked for')
  assert.equal(m.said.filter(Boolean).at(-1), EXPLAINS['show-downwind'].predict)
  m.until(() => m.row(), 20, 'the question comes with its answers')
  const x = EXPLAINS['show-downwind']
  assert.equal(m.row()!.ask, x.ask)
  assert.deepEqual([...m.row()!.choices].sort(), [...x.choices].sort())

  const wrong = m.row()!.choices.indexOf(x.choices[2])
  m.row()!.pick(wrong)
  m.step(2)
  assert.equal(m.row(), null)
  assert.equal(m.told.length, 0)
  assert.equal(m.g.play.shown, undefined)
  m.until(() => m.row(), 5, 'the other two are offered')
  assert.equal(m.row()!.choices.length, 2)
  assert.ok(!m.row()!.choices.includes(x.choices[2]))

  m.row()!.pick(m.row()!.choices.indexOf(x.choices[x.right]))
  m.step(2)
  assert.deepEqual(m.told.map((e) => [e.kin, e.id, e.line]), [['pip', 'show-downwind', x.choices[x.right]]])
  assert.deepEqual(m.g.play.shown, ['show-downwind'])
  assert.match(m.said.at(-1)!, /^Yes\. The wind blew that way and they rode it for \d+ seconds?\.$/)
  m.until(() => !m.show(), 10, 'and it is over')
  assert.equal(m.said.at(-1), '', 'the bubble is empty again')
  // Explained once, it is not offered again.
  m.env.log.push(landed(1))
  m.env.log.push(landed(2))
  m.step(60 * (SHOW_GAP + 10))
  assert.equal(m.show(), undefined)
})

test('the child answers with its feet: standing where the seeds come down makes the kin hop', () => {
  const m = meadow()
  toTheQuestion(m)
  const at = m.env.log.all().filter((f) => f.kind === 'landed' && f.tag === 'show-downwind')
  m.until(() => m.show()?.phase === 'predict', 12, 'a guess is asked for')
  m.env.moving = true
  m.env.hero = { x: at[0].x, y: at[0].y }
  m.step(60)
  m.env.moving = false
  m.until(() => m.show()?.why === 'guess' && m.show()?.phase === 'run', 4, 'it shakes the clock again')
  let high = 0
  m.until(
    () => {
      high = Math.max(high, m.view.partner()?.hop ?? 0)
      return m.row()
    },
    30,
    'then it asks',
  )
  assert.equal(m.env.log.all().filter((f) => f.kind === 'landed' && f.tag === 'show-downwind').length, 6)
  // Its glad hop is twice as high as any bounce of its trot.
  for (let i = 0; i < 40; i++) {
    m.step()
    high = Math.max(high, m.view.partner()?.hop ?? 0)
  }
  assert.ok(high > 9, `hopped ${high}`)
})

test('walking away closes the question with nothing written down', () => {
  const m = meadow()
  toTheQuestion(m)
  m.until(() => m.row(), 30, 'the question')
  m.env.hero = { x: m.env.hero.x - 300, y: m.env.hero.y }
  m.step(2)
  assert.equal(m.row(), null)
  assert.equal(m.show(), undefined)
  assert.deepEqual(m.told, [])
  assert.equal(m.g.play.shown, undefined)
})

test('a moment or a battle ends a show at once, and standing still beside a wondering kin is a yes', () => {
  const m = meadow()
  assert.equal(m.view.show('show-downwind', m.env), true)
  m.step(60)
  const at = m.view.partner()!
  m.env.hero = { x: at.x - 30, y: at.y }
  const yes = m.until(() => m.show()?.phase === 'run', SHOW_WAIT + 3, 'it takes the company for a yes')
  assert.ok(yes > SHOW_WAIT - 1.1, `after ${yes} s`)
  m.env.hold = true
  m.step()
  assert.equal(m.show(), undefined)
  assert.equal(m.view.show('show-downwind', m.env), false)
})

test('less motion changes nothing that happens', () => {
  const run = (reduced: boolean) => {
    const m = meadow({ reduced })
    toTheQuestion(m)
    return m.env.log.all().filter((f) => f.tag === 'show-downwind')
  }
  const calm = run(true),
    full = run(false)
  // The same things at the same moments. Seeds are numbered on through the whole run and each number has a flutter of
  // its own, so the places may differ by a step at most.
  assert.deepEqual(calm.map((f) => [f.kind, f.t, f.aloft]), full.map((f) => [f.kind, f.t, f.aloft]))
  calm.forEach((f, i) => assert.ok(distance(f, full[i]) < 8, `${distance(f, full[i])} units apart`))
})
