import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame } from '../src/game'
import { skyAt } from '../src/living/almanac'
import { freshLiving } from '../src/living/state'
import { eventLog, type Fact } from '../src/physics/log'
import { EXPLAINS, LINES, steps } from '../src/physics/say'
import { SHOW_FIRST_AFTER, SHOW_FORGET, SHOW_GAP, SHOW_WAIT } from '../src/physics/shows'
import { H } from '../src/physics/units'
import { REST_GAP } from '../src/play/calm'
import { specimensOf } from '../src/living/specimens'
import { restorePlay } from '../src/play/save'
import { ASK_NEAR, ASK_WAIT, type AskRow } from '../src/play/show'
import { createPlayView, type PlayEnv, type PlayHooks } from '../src/play/view'
import { distance, river } from '../src/land'

// The companion's own small experiments as the play view runs them (src/play/show.ts), with no screen: open ground,
// the valley's real dandelions, and a steady wind from the west.

function meadow(o: { reduced?: boolean; alone?: boolean } = {}) {
  const g = Object.assign(newGame({ x: 0, y: 0 }), { living: freshLiving(42), play: restorePlay(undefined) }) as PlayHooks['game']
  g.living.t = 199280
  // The shy one is a friend already: nothing else in the grass chases the seeds.
  g.play.firsts['first-friend'] = 1
  g.team.push({ ...(g.team[0] ?? {}), id: 'pip' } as (typeof g.team)[number])
  const said: string[] = [],
    thinks: boolean[] = [],
    sketches: string[] = [],
    told: { kin: string; id: string; line: string }[] = [],
    heard: string[] = [],
    again: (string | undefined)[] = []
  let row: AskRow | null = null
  const view = createPlayView({
    game: g,
    persist: () => {},
    sound: () => {},
    befriended: () => {},
    first: (id) => sketches.push(id),
    say: (t) => said.push(t),
    told: (t) => heard.push(t),
    again: (t) => again.push(t),
    wondering: (on) => thinks.push(on),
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
  return { g, view, env, step, until, show, said, thinks, sketches, told, heard, again, clock: c, row: () => row as AskRow | null }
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
  // The child is up and about: beside one who keeps still for a minute the kin is asleep, and shows nothing.
  m.env.moving = true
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
  // Everything loud shares one budget (src/play/calm.ts): 90 seconds from start to start, and 45 of quiet after each. A
  // show leaves its whole gap after it is over besides.
  const again = m.until(() => m.show(), SHOW_GAP + 5, 'it wonders again')
  assert.ok(again > SHOW_GAP - 2 && again > REST_GAP, `${again} s after it was over`)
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

test('nothing is shown behind the child\'s back: the kin comes to the edge of the view and waits to be followed', () => {
  const m = meadow()
  assert.equal(m.view.show('show-downwind', m.env), true)
  m.step(60)
  assert.equal(m.view.answer(m.env), true)
  // The child wanders off: the clock is now out of the view, which reaches 290 units to each side.
  m.env.hero = { x: m.clock.x - 350, y: m.clock.y }
  m.step(60 * 6)
  assert.ok(!m.env.log.all().some((f) => f.tag === 'show-downwind'), 'no seed is let go where nobody can see it')
  const at = m.view.partner()!
  assert.ok(Math.abs(at.x - m.env.hero.x) < 290, `the kin is in the view, ${at.x - m.env.hero.x} units off`)
  // It is followed: it runs on ahead and does what it meant to do.
  m.env.hero = { x: m.clock.x - 60, y: m.clock.y }
  m.until(() => m.env.log.all().some((f) => f.kind === 'released' && f.tag === 'show-downwind'), 8, 'it shakes the clock')
  assert.ok(distance(m.view.partner()!, m.clock) < 48)
})

test('nobody follows: it lets the thing be, and says nothing', () => {
  const m = meadow()
  assert.equal(m.view.show('show-downwind', m.env), true)
  m.step(60)
  m.view.answer(m.env)
  m.env.hero = { x: m.clock.x - 350, y: m.clock.y }
  m.until(() => !m.show(), SHOW_FORGET + 8, 'it gives up')
  assert.deepEqual(m.said, [])
})

test('a guess that cannot be tried out still leads to the question', () => {
  const m = meadow()
  toTheQuestion(m)
  m.until(() => m.show()?.phase === 'predict', 12, 'a guess is asked for')
  m.env.moving = true
  m.step(60)
  m.env.moving = false
  m.until(() => m.show()?.why === 'guess', 4, 'it goes to shake the clock again')
  // Every clock about is emptied before it gets there.
  for (const c of m.view.debug.clocks()) if (distance(c, m.clock) < 60) m.g.play.blown[c.key] = Math.floor(m.g.living.t)
  m.until(() => m.row(), 12, 'the question comes all the same')
  assert.equal(m.env.log.all().filter((f) => f.kind === 'released' && f.tag === 'show-downwind').length, 1, 'only the first')
})

test('another companion takes the lead: the show of the first is over, and nothing is written down', () => {
  const m = meadow()
  toTheQuestion(m)
  m.until(() => m.row(), 30, 'the question')
  m.env.lead = 'dew' as PlayEnv['lead']
  m.step()
  assert.equal(m.show(), undefined)
  assert.equal(m.row(), null)
  assert.deepEqual(m.told, [])
})

test('going off on the airship takes the question away with it', () => {
  const m = meadow()
  toTheQuestion(m)
  m.until(() => m.row(), 30, 'the question')
  m.view.hush()
  assert.equal(m.row(), null)
  assert.equal(m.said.at(-1), '')
})

test('a tap on a wondering kin is a yes, even a little behind it while it trots, and only then', () => {
  const m = meadow()
  assert.equal(m.view.hail(m.env.partner, m.env), false, 'it is not wondering yet')
  assert.equal(m.view.show('show-downwind', m.env), true)
  m.step(20)
  const at = m.view.partner()!
  assert.equal(m.view.hail({ x: at.x - 60, y: at.y - 13 }, m.env), false, 'the grass beside it is only grass')
  assert.equal(m.view.hail({ x: at.x - 22, y: at.y - 13 }, m.env), true)
  assert.equal(m.show()?.phase, 'run')
  assert.equal(m.view.hail(at, m.env), false, 'it has its answer')
  assert.deepEqual(m.thinks, [true, false], 'the page is told, so that its own pictures make room for the thought')
})

test('by a tree both seeds are let go in the same wind', () => {
  const m = meadow()
  // Gusts go by every six seconds. Behind the tree there is a fifth of the wind for a hundred units.
  const tree = { x: m.env.hero.x + 60, y: m.env.hero.y - 40, r: 12, h: 9, porosity: 0.35 },
    gust = () => 4 + 1.4 * Math.sin((m.env.sim * 2 * Math.PI) / 6)
  m.env.fields = {
    ...m.env.fields,
    wind: (x, y) => ({ x: gust() * (x > tree.x && x < tree.x + 100 && Math.abs(y - tree.y) < 30 ? 0.2 : 1), y: 0 }),
  }
  m.env.ground = { trees: [tree], rocks: [], curve: () => 0, clear: () => true, route: (_, to) => [to] }
  for (const start of [0, 2, 4, 6]) {
    m.step(60 * start)
    m.until(() => m.view.show('show-lee', m.env), 12, 'there is wind enough at some time')
    m.step(60)
    m.view.answer(m.env)
    const seen = new Set<Fact>(),
      winds: number[] = []
    m.until(
      () => {
        for (const f of m.env.log.since(m.env.sim - 0.1))
          if (f.kind === 'released' && f.by === 'show' && !seen.has(f)) {
            seen.add(f)
            winds.push(gust())
          }
        return m.show()?.line
      },
      60,
      `it says what it measured (${start})`,
    )
    assert.equal(winds.length, 2)
    assert.ok(Math.abs(winds[0] - winds[1]) < winds[0] * 0.3, `the wind was ${winds} m/s in the open`)
    assert.match(m.show()!.line, /^Out there my seed flew \d+ steps\. Back here it flew \d+\.$/)
    m.until(() => m.row(), 20, 'and asks why')
    m.view.hush()
  }
})

test('what the child has met is remembered on a windy day, when the event log holds nothing but seeds of the wind', () => {
  const m = meadow()
  m.env.log.push(landed(1))
  m.step(40)
  m.env.log.push(landed(2))
  for (let s = 0; s < 40; s++) {
    m.step(60)
    for (let i = 0; i < 20; i++) m.env.log.push({ ...landed(100 + i), by: 'wind' })
  }
  assert.ok(m.env.log.all().every((f) => f.by !== 'hero'), 'the log has moved on')
  m.until(() => m.show(), SHOW_FIRST_AFTER, 'the kin still knows')
  assert.equal(m.show()!.id, 'show-downwind')
})

test('the kin thinks a seed through in the wind that is coming, not in the wind of the moment', () => {
  const m = meadow()
  const tree = { x: m.env.hero.x + 60, y: m.env.hero.y - 40, r: 12, h: 9, porosity: 0.35 },
    // Six seconds of good wind, and then three with hardly any. A seed is in the air for five.
    blows = (t: number) => t % 9 < 6,
    air = (clock: () => number): PlayEnv['fields'] => ({
      ...m.env.fields,
      wind: (x, y) => ({
        x: (blows(clock()) ? 4 : 0.3) * (x > tree.x && x < tree.x + 100 && Math.abs(y - tree.y) < 30 ? 0.2 : 1),
        y: 0,
      }),
    })
  m.env.ground = { trees: [tree], rocks: [], curve: () => 0, clear: () => true, route: (_, to) => [to], ahead: air }
  m.env.fields = air(() => m.env.sim)
  for (const start of [0, 1, 2, 3, 4, 5, 6, 7, 8]) {
    m.step(60 * start)
    m.until(() => m.view.show('show-lee', m.env), 30, 'there is a time for it')
    m.step(60)
    m.view.answer(m.env)
    const from = m.env.sim
    m.until(() => m.show()?.line, 70, 'it says what it measured')
    const shown = m.env.log.since(from).filter((f) => f.by === 'show'),
      went = shown.filter((f) => f.kind === 'released'),
      down = shown.filter((f) => f.kind === 'landed')
    assert.deepEqual([went.length, down.length], [2, 2])
    assert.match(m.show()!.line, /^Out there my seed flew \d+ steps\. Back here it flew \d+\.$/, `from ${start}`)
    m.until(() => m.row(), 20, 'and asks why')
    m.view.hush()
  }
})

test('nothing is shown on the far side of the river: the kin would have to go round by a bridge', () => {
  const m = meadow()
  const y = 300,
    tree = { x: river(y) + 40, y, r: 12, h: 9, porosity: 0.35 }
  m.env.ground = { trees: [tree], rocks: [], curve: () => 0, clear: () => true, route: (_, to) => [to] }
  m.env.hero = { x: river(y) - 60, y }
  const dry = {
    ...m.env.fields,
    wind: (x: number, wy: number) => ({ x: x > tree.x && Math.abs(wy - y) < 30 ? 0.6 : 3, y: 0 }),
  }
  m.env.fields = { ...dry, current: (x) => (Math.abs(x - river(y)) < 20 ? { x: 0, y: 0.5 } : null) }
  m.step(2)
  assert.equal(m.view.show('show-lee', m.env), false)
  // The same tree with no water in between.
  m.env.fields = dry
  assert.equal(m.view.show('show-lee', m.env), true)
})

test('seeds that warm air holds up are told as such, and nothing is asked', () => {
  const m = meadow()
  assert.equal(m.view.show('show-downwind', m.env), true)
  m.step(60 * 2)
  m.view.answer(m.env)
  m.until(() => m.env.log.last('released', (f) => f.by === 'show'), 20, 'the clock is shaken')
  // From here on the air carries every seed up, slowly, and there is no wind.
  m.env.fields = { ...m.env.fields, wind: () => ({ x: 0, y: 0 }), rise: () => 0.8 }
  m.until(() => !m.show(), 60, 'it is over')
  const lines = m.said.filter(Boolean)
  assert.ok([LINES.wentUp(3), LINES.stillUp(3)].includes(lines.at(-1)!), `it said ${lines.at(-1)}`)
  assert.equal(m.row(), null)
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

test('a question stays for as long as the child stays, and one who has gone on finds it gone, with nothing written down', () => {
  const m = meadow()
  toTheQuestion(m)
  m.until(() => m.row(), 30, 'the question')
  m.step(60 * 240)
  assert.ok(m.row(), 'four minutes of thinking are not too long')
  // A few steps to the side change nothing.
  const at = { ...m.env.hero }
  m.env.hero = { x: at.x + ASK_NEAR - 8, y: at.y }
  m.step(60 * 60)
  assert.ok(m.row(), 'the child is still there')
  m.env.hero = { x: at.x + ASK_NEAR + 20, y: at.y }
  m.step(60 * (ASK_WAIT - 5))
  assert.ok(m.row(), 'and may come back')
  m.env.hero = { ...at }
  m.step(60 * 10)
  m.env.hero = { x: at.x + ASK_NEAR + 20, y: at.y }
  const open = m.until(() => !m.row(), ASK_WAIT + 5, 'it closes')
  assert.ok(Math.abs(open - ASK_WAIT) < 0.5, `it closed after ${open} s, counted from when the child last left`)
  assert.equal(m.show(), undefined)
  assert.deepEqual(m.told, [])
  assert.equal(m.g.play.shown, undefined)
  assert.equal(m.said.at(-1), '')
  // The child is up and about: beside one who keeps still for a minute the kin is asleep, and shows nothing.
  m.env.moving = true
  m.env.log.push(landed(1))
  m.env.log.push(landed(2))
  const again = m.until(() => m.show(), SHOW_GAP + 5, 'it wonders again')
  assert.ok(again > SHOW_GAP - 2, `${again} s later`)
})

test('the kin does not ask from behind a flag', () => {
  // Where it stands when it asks, with a flag at `flag` and without one.
  const asks = (flag?: { x: number; y: number }) => {
    const m = meadow()
    if (flag) m.env.veiled = (x, y) => flag.y > y && flag.y < y + 32 && Math.abs(flag.x - x) < 26
    toTheQuestion(m)
    m.until(() => m.row(), 60, 'it asks')
    m.step(120)
    return { x: m.show()!.x, y: m.show()!.y }
  }
  const free = asks(),
    flag = { x: free.x + 4, y: free.y + 6 },
    now = asks(flag)
  assert.ok(!(flag.y > now.y && flag.y < now.y + 32 && Math.abs(flag.x - now.x) < 26), `the flag flies over its face: ${JSON.stringify([flag, now])}`)
})

test('the child may say "Later": the question goes, nothing is written down, and it may come another time', () => {
  const m = meadow()
  toTheQuestion(m)
  m.until(() => m.row(), 30, 'the question')
  m.row()!.later()
  m.step(2)
  assert.equal(m.row(), null)
  assert.equal(m.show(), undefined)
  assert.deepEqual(m.told, [])
  assert.equal(m.g.play.shown, undefined)
})

test('the question goes at once when the child begins something with its hands, and stays when it strokes the kin', () => {
  const tree = specimensOf('valley').find((s) => s.kind === 'tree')!
  const begins: Record<string, (m: ReturnType<typeof meadow>) => unknown> = {
    'picks a clock': (m) => {
      const c = m.view.debug.clocks().find((c) => c.head === 'clock' && distance(c, m.env.hero) < 180)!
      m.env.hero = { x: c.x - 12, y: c.y }
      m.view.interact(m.env, 'pick')
      return m.view.holding
    },
    'shakes a tree': (m) => m.view.touch(tree, m.env),
    'throws a pebble in the water': (m) => (m.view.lob({ x: m.env.hero.x + 40, y: m.env.hero.y }, m.env), true),
    'blows': (m) => m.view.breathe(m.env),
  }
  for (const [what, begin] of Object.entries(begins)) {
    const m = meadow()
    toTheQuestion(m)
    m.until(() => m.row(), 30, 'the question')
    // A hand laid on the kin is no other game.
    m.view.answer(m.env)
    m.view.pat(m.env)
    m.step(30)
    assert.ok(m.row(), 'still asked')
    assert.ok(begin(m), what)
    m.step()
    assert.equal(m.row(), null, what)
    assert.equal(m.show(), undefined, what)
    assert.deepEqual(m.told, [], what)
  }
})

test('a pebble in the hand since before the question ends it when it is thrown', () => {
  const m = meadow()
  toTheQuestion(m)
  // Taken up while the kin is still saying what it saw: that is before it asks.
  m.view.debug.drop('pebble', m.env.hero.x + 10, m.env.hero.y)
  m.step()
  assert.ok(m.view.interact(m.env, 'take'))
  m.until(() => m.row(), 30, 'the question')
  m.step(60)
  assert.ok(m.row(), 'a full hand is no answer')
  assert.ok(m.view.interact(m.env, 'throw'))
  m.view.interactUp?.(m.env)
  m.step(60)
  assert.equal(m.view.debug.state().holding, 'none')
  assert.equal(m.row(), null)
})

test('a tree shaken while the kin asks for a guess ends the show', () => {
  const tree = specimensOf('valley').find((s) => s.kind === 'tree')!
  const m = meadow()
  toTheQuestion(m)
  m.until(() => m.show()?.phase === 'predict', 12, 'a guess is asked for')
  m.view.touch(tree, m.env)
  m.step()
  assert.equal(m.show(), undefined)
})

test('a tap on the kin keeps the sentence the kin is saying, and with its question open gives back what was measured', () => {
  const m = meadow()
  toTheQuestion(m)
  const fact = m.show()!.line
  // Without the tap the sentence would have been gone long before.
  for (let i = 0; i < 10; i++) {
    m.step(60 * 3)
    assert.equal(m.show()!.line, fact, `still there after ${(i + 1) * 3} s`)
    assert.ok(m.view.answer(m.env))
  }
  assert.deepEqual(m.again, Array(10).fill(undefined), 'the page has nothing to add')
  m.until(() => m.row(), 40, 'the question')
  assert.ok(m.view.answer(m.env))
  assert.ok(m.row(), 'the question is still open')
  assert.equal(m.again.at(-1), fact)
  assert.deepEqual(m.heard, [fact], 'and only what is worth hearing twice is kept for later')
})

test('a child who has set off to where they think the seeds will land is not called back', () => {
  const m = meadow()
  toTheQuestion(m)
  m.until(() => m.show()?.phase === 'predict', 12, 'a guess is asked for')
  m.env.moving = true
  m.step(60 * 25)
  assert.equal(m.show()?.phase, 'predict', 'they are on their way')
  m.env.moving = false
  m.until(() => m.show()?.phase === 'run', 3, 'they stand still, and the kin tries it out')
})

test('sketches wait for a sentence of the kin, and not for an answer', () => {
  const m = meadow()
  toTheQuestion(m)
  assert.equal(m.view.talking, true)
  const tree = specimensOf('valley').find((s) => s.taxon === 'deadlog')!
  m.view.touch(tree, m.env)
  m.step(60)
  assert.deepEqual(m.sketches, [], 'the kin is in the middle of a sentence')
  m.until(() => m.row(), 30, 'the question')
  assert.equal(m.view.talking, false)
  m.step(60 * 3)
  assert.deepEqual(m.sketches, ['first-log'])
  assert.ok(m.row(), 'and the question is there yet')
})

test('for the child\'s guess the kin looks for nothing but a clock', () => {
  const m = meadow()
  let looks = 0
  m.env.ground = {
    get trees() {
      looks++
      return []
    },
    get rocks() {
      looks++
      return []
    },
    curve: () => 0,
    clear: () => true,
    route: (_, to) => [to],
  }
  toTheQuestion(m)
  m.until(() => m.show()?.phase === 'predict', 12, 'a guess is asked for')
  m.env.moving = true
  m.step(60)
  m.env.moving = false
  looks = 0
  m.until(() => m.show()?.why === 'guess', 4, 'it shakes the clock again')
  assert.equal(looks, 0)
})

test('the kin looks down the river a little at a time, and is through before a show can be due', () => {
  const m = meadow()
  let looks = 0,
    most = 0
  m.env.fields = { ...m.env.fields, current: (x, y) => (Math.abs(x - river(y)) < 20 ? { x: 0, y: 0.5 } : null) }
  m.env.ground = { trees: [], rocks: [], curve: () => (looks++, 0.02), clear: () => true, route: (_, to) => [to] }
  let all = 0,
    last = 0
  m.env.log.push({ ...landed(1), kind: 'splashed', what: 'pebble' })
  for (let i = 0; i < 60 * (SHOW_FIRST_AFTER + 10); i++) {
    looks = 0
    m.step()
    most = Math.max(most, looks)
    all += looks
    if (looks) last = m.env.sim
  }
  assert.ok(all > 30, `${all} reaches`)
  assert.equal(most, 1)
  assert.ok(last < SHOW_FIRST_AFTER, `through after ${last} s`)
})

test('a show that waits for the hands holds nothing else back', () => {
  const m = meadow()
  m.env.log.push(landed(1))
  m.env.log.push(landed(2))
  const id = m.view.debug.drop('pebble', m.env.hero.x + 10, m.env.hero.y)
  m.step()
  assert.ok(id)
  assert.ok(m.view.interact(m.env, 'take'), 'a pebble in the hand')
  let held = 0
  for (let i = 0; i < 60 * (SHOW_FIRST_AFTER + 60); i++) {
    m.step()
    if (m.view.showing()) held++
    assert.equal(m.view.atShow, false)
  }
  assert.equal(held, 0, 'the kin notices things as ever')
  assert.equal(m.show(), undefined)
  m.view.drop(m.env)
  m.until(() => m.show(), 10, 'it begins once the hand is empty')
  assert.equal(m.view.atShow, true)
})

test('a kin glad of the morning lets its show go, and never jumps', () => {
  const m = meadow()
  toTheQuestion(m)
  m.until(() => m.row(), 30, 'the question')
  const at = m.view.partner()!
  m.view.cheer('morning', at, { x: at.x + 400, y: at.y })
  assert.equal(m.row(), null)
  let was = { x: at.x, y: at.y },
    far = 0
  for (let i = 0; i < 60 * 12; i++) {
    m.step()
    const now = { x: m.env.partner.x, y: m.env.partner.y }
    far = Math.max(far, distance(now, was))
    was = now
  }
  assert.ok(far < 6, `${far} units in one step`)
})

test('a kin that is ready to grow begins no show, and lets go of the one it was only wondering about', () => {
  const m = meadow()
  assert.equal(m.view.show('show-downwind', m.env), true)
  m.step(30)
  Object.assign(m.g.team.find((x) => x.id === 'pip')!, { evolved: true, mastery: 3 })
  m.g.evolutionsSeen = []
  m.step()
  assert.equal(m.show(), undefined)
  m.env.log.push(landed(1))
  m.env.log.push(landed(2))
  // The child is up and about: beside one who keeps still for a minute the kin is asleep, and shows nothing anyway.
  m.env.moving = true
  m.step(60 * (SHOW_GAP + 20))
  assert.equal(m.show(), undefined)
  m.g.evolutionsSeen = ['pip']
  m.until(() => m.show(), 10, 'once it has grown it is curious again')
})

test('no show with seeds is offered where warm air would keep them up', () => {
  const m = meadow()
  // The draught sets in some seconds from now: long enough for the kin to get to the clock.
  const air = (clock: () => number): PlayEnv['fields'] => ({ ...m.env.fields, rise: () => (clock() > 8 ? 0.8 : 0) })
  m.env.ground = { trees: [], rocks: [], curve: () => 0, clear: () => true, route: (_, to) => [to] }
  assert.equal(m.view.show('show-downwind', m.env), true)
  m.view.hush()
  m.env.ground = { ...m.env.ground, ahead: air }
  assert.equal(m.view.show('show-downwind', m.env), false)
})
