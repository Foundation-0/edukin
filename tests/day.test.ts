import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame, type Id } from '../src/game'
import { distance, type Point } from '../src/land'
import { skyAt } from '../src/living/almanac'
import { freshLiving } from '../src/living/state'
import { eventLog } from '../src/physics/log'
import { H } from '../src/physics/units'
import { restorePlay } from '../src/play/save'
import { createPlayView, type PlayEnv, type PlayHooks } from '../src/play/view'

// The day of the companion as the play view runs it (src/play/day.ts), with no screen: open grass, far from the dandelions.

const SPOT = { x: 5000, y: 5000 }

function meadow(o: { lead?: Id; reduced?: boolean; alone?: boolean; greets?: boolean; dark?: boolean; minute?: number; w?: number } = {}) {
  const lead = o.lead ?? 'pip',
    g = Object.assign(newGame({ ...SPOT }), { living: freshLiving(42), play: restorePlay(undefined) }) as PlayHooks['game']
  g.living.t = o.minute ?? 199280
  g.play.firsts['first-friend'] = 1
  g.team.push({ ...(g.team[0] ?? {}), id: lead } as (typeof g.team)[number])
  const sounds: string[] = [],
    calls: Id[] = []
  const view = createPlayView({
    game: g,
    persist: () => {},
    sound: (s: string) => sounds.push(s),
    befriended: () => {},
    first: () => {},
    say: () => assert.fail('it says nothing'),
    wondering: () => {},
    choices: () => {},
    explained: () => {},
    call: (id: Id) => calls.push(id),
    greets: () => o.greets ?? true,
  } as unknown as PlayHooks)
  const sky = structuredClone(skyAt(199280, 42))
  Object.assign(sky.weather, { windFrom: 270, windSpeed: 3, rain: 0, fog: false, thunder: false, state: 'fair' })
  sky.daylight = !o.dark
  const w = o.w ?? 580,
    env: PlayEnv = {
      hero: { ...SPOT },
      moving: false,
      facing: 'right',
      sky,
      wall: 0,
      sim: 0,
      fields: {
        t: 0,
        wind: () => ({ x: 1.5, y: 0 }),
        rise: () => 0,
        current: () => null,
        depth: () => 0,
        ground: () => ({ kind: 'grass', slope: { x: 0, y: 0 }, grip: 1, wet: 0 }),
      },
      log: eventLog(),
      cam: { x: SPOT.x - w / 2, y: SPOT.y - 200 },
      w,
      h: 400,
      wet: 0,
      dewy: 0,
      reduced: o.reduced ?? false,
      open: () => true,
      clear: () => true,
      lead: o.alone ? undefined : lead,
      partner: { x: SPOT.x - 32, y: SPOT.y + 7 },
      partnerVel: { vx: 0, vy: 0 },
      hold: false,
      ground: { trees: [], rocks: [], shelter: [], curve: () => 0, clear: () => true, route: () => [] } as unknown as PlayEnv['ground'],
    }
  const trail: Point[] = [],
    heights: number[] = [],
    flier = lead === 'volt' || lead === 'luna'
  const step = (n = 1) => {
    for (let i = 0; i < n; i++) {
      env.sim += H
      env.wall += H
      view.step(H, env)
      const at = view.partner()
      if (at) {
        env.partner = { x: at.x, y: at.y }
        env.partnerVel = { vx: at.vx, vy: at.vy }
      }
      trail.push({ ...env.partner })
      // How high it is drawn: by whoever has its body, or by the world, where a flier hovers.
      const s = view.stance()
      heights.push(at ? at.hop : (flier ? 4 : 0) * (1 - (s?.hush ?? 0)) + (s?.up ?? 0))
    }
  }
  const day = () => view.debug.state().day!
  const until = (test: () => unknown, seconds: number, what: string) => {
    for (let i = 0; i < seconds / H; i++) {
      if (test()) return i * H
      step()
    }
    return assert.fail(`${what}: ${JSON.stringify(day())}`)
  }
  /** Puts a thing at the feet of the child, who picks it up and throws it to the east: softly, or after holding E. */
  const throws = (kind: 'cone' | 'stick' | 'pebble' = 'cone', seconds = 0) => {
    const id = view.debug.drop(kind, env.hero.x + 8, env.hero.y + 2)
    step()
    assert.ok(view.interact(env, 'take'), 'taken up')
    step(30)
    assert.equal(view.inHand, 'loose')
    if (seconds) {
      view.interact(env)
      step(Math.round(seconds / H))
      view.interactUp(env)
    } else view.prompt(env)!.act()
    return id
  }
  const smooth = () => {
    for (let i = 1; i < trail.length; i++) assert.ok(distance(trail[i], trail[i - 1]) < 4, `a jump at step ${i}: ${distance(trail[i], trail[i - 1])}`)
    // Nor up or down: a leap leaves the ground at less than 3 units a step.
    for (let i = 1; i < heights.length; i++) assert.ok(Math.abs(heights[i] - heights[i - 1]) < 5, `a jump in the air at step ${i}: ${heights[i - 1]} to ${heights[i]}`)
  }
  const thing = (id: number) => view.debug.looseNow().find((q) => q.id === id)
  return { g, view, env, step, until, day, throws, thing, trail, heights, smooth, sounds, calls }
}

test('the page opens: it is some way off in view, looks up, calls, and gallops to the child', () => {
  const m = meadow(),
    from = m.view.arrive(m.env)!
  assert.ok(distance(from, m.env.hero) >= 89 && distance(from, m.env.hero) <= 141, `${distance(from, m.env.hero)}`)
  assert.ok(from.x > m.env.cam.x + 20 && from.x < m.env.cam.x + m.env.w - 20)
  m.env.partner = { ...from }
  assert.deepEqual([m.view.partner()!.x, m.view.partner()!.y], [from.x, from.y], 'there from the first picture on')
  assert.equal(m.view.engaged(), true)
  const t = m.until(() => m.day().act !== 'greet', 9, 'it has met the child')
  assert.ok(t > 2 && t < 7, `${t} s`)
  assert.deepEqual(m.calls, ['pip'])
  assert.ok(m.sounds.includes('skid') && m.sounds.includes('purr'))
  assert.ok(distance(m.env.partner, m.env.hero) < 36)
  m.smooth()
  assert.equal(m.view.arrive(m.env), undefined, 'once')
})

test('it is the same after a minute and after a year, and on a narrow screen it is still in view', () => {
  const at = (minute: number) => {
    const m = meadow({ minute })
    m.env.partner = m.view.arrive(m.env)!
    m.step(60 * 8)
    return m.trail
  }
  assert.deepEqual(at(199280), at(199280 + 525600))
  const n = meadow({ w: 260 }),
    p = n.view.arrive(n.env)!
  assert.ok(p.x > n.env.cam.x + 20 && p.x < n.env.cam.x + 240)
})

test('nobody comes where there is nobody, in thunder, in a battle, or where the page says not to', () => {
  assert.equal(meadow({ alone: true }).view.arrive(meadow({ alone: true }).env), undefined)
  const no = meadow({ greets: false })
  assert.equal(no.view.arrive(no.env), undefined)
  const storm = meadow()
  storm.env.sky.weather.thunder = true
  assert.equal(storm.view.arrive(storm.env), undefined)
  const held = meadow()
  held.env.hold = true
  assert.equal(held.view.arrive(held.env), undefined)
  // No straight open run to the child: it is beside them as it always was.
  const shut = meadow()
  shut.env.clear = () => false
  assert.equal(shut.view.arrive(shut.env), undefined)
})

test('after dark it lies asleep near by, and trots over', () => {
  const m = meadow({ dark: true }),
    from = m.view.arrive(m.env)!
  assert.ok(Math.abs(distance(from, m.env.hero) - 34) < 2)
  m.env.partner = { ...from }
  m.step(30)
  assert.ok(m.view.partner()!.pose!.lie)
  m.until(() => m.day().act !== 'greet', 10, 'it has come')
  m.smooth()
})

test('every tap on it is a stroke: it leans and purrs, and each soon after the last makes it gladder', () => {
  const m = meadow(),
    glad = () => m.view.debug.state().glad
  m.step(60)
  assert.equal(m.view.pat(m.env), true)
  assert.ok(m.sounds.includes('purr'))
  assert.equal(glad(), 1)
  m.step(20)
  const s = m.view.stance()!
  assert.ok(s.pose.rot > 0.05 && s.still, 'it leans toward the child')
  assert.ok(distance(m.view.partner(m.env) ?? m.env.partner, m.env.partner) < 1, 'and has not gone anywhere')
  m.step(60)
  assert.equal(m.view.pat(m.env), true, 'the second one is a stroke like the first')
  assert.equal(glad(), 2)
  m.step(60)
  assert.equal(m.view.pat(m.env), true)
  assert.equal(glad(), 3)
  // Left alone for a while it is as it always was, and the next stroke is a first one again.
  m.step(60 * 8)
  assert.equal(m.view.stance(), undefined, 'and it stands as it always did')
  assert.equal(glad(), 0)
  m.view.pat(m.env)
  assert.equal(glad(), 1)
  m.step(60 * 8)
  m.env.hold = true
  assert.equal(m.view.pat(m.env), false)
})

test('a cone is thrown, and comes back', () => {
  const m = meadow()
  m.step(60)
  const id = m.throws()
  m.until(() => m.day().fetch?.got, 8, 'it has it')
  assert.equal(m.view.inHand, 'none')
  assert.equal(m.view.engaged(), true)
  m.until(() => !m.day().fetch, 10, 'it is done')
  m.step(40)
  const q = m.thing(id)!
  assert.equal(q.state, 'rest')
  assert.ok(distance(q, m.env.hero) < 36, `${distance(q, m.env.hero)} units from the child`)
  m.smooth()
})

test('however hard it was thrown, it finds the cone and brings it', () => {
  // E held for up to a second: from a toss to as far as a child can throw. One that sees a seed on the way may forget.
  for (const lead of ['pip', 'dew', 'volt'] as Id[])
    for (const held of [0, 0.5, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 1]) {
      const m = meadow({ lead })
      m.step(60)
      const id = m.throws('cone', held)
      m.until(() => !m.day().fetch, 16, `${lead} is done with a throw of ${held} s`)
      m.step(40)
      assert.ok(distance(m.thing(id)!, m.env.hero) < 36, `${lead}, ${held} s: ${distance(m.thing(id)!, m.env.hero)} units from the child`)
      m.smooth()
    }
})

test('each of the six has a way of its own with it', () => {
  // How it ends, and how long that takes to begin.
  for (const lead of ['ember', 'dew', 'volt', 'stone'] as Id[]) {
    const m = meadow({ lead })
    m.step(60)
    const id = m.throws()
    if (lead === 'ember') {
      m.until(() => m.day().fetch?.phase === 'guard', 8, 'it lies on it')
      m.step(60 * 6)
      assert.equal(m.day().fetch?.phase, 'guard')
      assert.equal(m.view.pat(m.env), true)
    }
    m.until(() => !m.day().fetch, 16, `${lead} is done`)
    m.step(90)
    assert.ok(distance(m.thing(id)!, m.env.hero) < 52, `${lead}: ${distance(m.thing(id)!, m.env.hero)}`)
    m.smooth()
  }
  const m = meadow({ lead: 'luna' })
  m.step(60)
  const id = m.throws(),
    far = () => distance(m.thing(id)!, m.env.hero)
  // The child keeps about, and does not sit for a rest.
  m.env.moving = true
  m.step(60 * 50)
  assert.equal(m.view.partner(), undefined, 'it has not stirred')
  assert.ok(far() > 40)
  m.until(() => far() < 30, 20, 'and there it is')
  m.until(() => m.thing(id)!.x < m.env.hero.x, 3, 'on the other side')
})

test('it takes nothing out of the hand, however much it would like to play', () => {
  const m = meadow()
  m.step()
  m.view.debug.drop('cone', m.env.hero.x + 8, m.env.hero.y + 2)
  m.step()
  m.view.interact(m.env, 'take')
  m.env.moving = true
  m.view.debug.day('ask')
  m.step(60 * 60)
  assert.equal(m.view.inHand, 'loose')
})

test('it asks to play with a cone that lies about, and that is one thing at a time', () => {
  const m = meadow()
  m.step()
  const id = m.view.debug.drop('cone', m.env.hero.x + 60, m.env.hero.y + 20)
  m.env.moving = true
  m.step(60 * 89)
  assert.equal(m.day().act, 'idle', 'not as long as the child has only just come')
  m.until(() => m.day().act === 'ask', 30, 'it asks')
  m.until(() => m.day().step === 4, 10, 'it bows')
  assert.ok(distance(m.thing(id)!, m.env.hero) < 30)
  m.step(15)
  assert.ok(Math.abs(m.view.partner()!.pose!.rot) > 0.2, 'a bow')
  // The child takes it up.
  m.env.moving = false
  m.env.hero = { ...m.thing(id)!, x: m.thing(id)!.x - 8 }
  m.step()
  assert.ok(m.view.interact(m.env, 'take'))
  m.step(5)
  assert.notEqual(m.day().act, 'ask')
  assert.equal(m.view.inHand, 'loose')
})

test('something above it takes the body, and what it held falls where it was', () => {
  const m = meadow()
  m.step(60)
  const id = m.throws()
  m.until(() => m.day().fetch?.phase === 'back', 9, 'on its way back')
  m.env.hold = true
  m.step(2)
  assert.equal(m.view.partner(), undefined)
  assert.equal(m.day().fetch, undefined)
  m.step(60)
  assert.equal(m.thing(id)!.state, 'rest')
  m.smooth()
})

test('while it sleeps nothing else of its own begins, and a child who moves wakes it', () => {
  const m = meadow()
  m.step()
  m.until(() => m.day().act === 'sleep' && m.day().there, 80, 'it sleeps')
  assert.ok(m.day().still >= 60)
  assert.ok(m.view.partner()!.pose!.lie)
  // A stroke does not wake it.
  assert.equal(m.view.pat(m.env), true)
  m.step(60)
  assert.equal(m.day().act, 'sleep')
  m.env.moving = true
  for (let i = 0; i < 40; i++) {
    m.env.hero = { x: m.env.hero.x + 1.7, y: m.env.hero.y }
    m.step()
  }
  assert.notEqual(m.day().act, 'sleep')
})

test('worn out, it only lifts its head for a throw', () => {
  const m = meadow()
  m.step(60)
  m.view.debug.day('tired')
  m.until(() => m.day().act === 'flop', 3, 'it flops')
  m.throws()
  m.step(30)
  assert.equal(m.day().fetch, undefined)
  assert.equal(m.day().act, 'flop')
})

test('the same with less motion, step for step, and two looks at one moment are the same', () => {
  const run = (reduced: boolean) => {
    const m = meadow({ reduced })
    m.env.partner = m.view.arrive(m.env)!
    m.step(60 * 9)
    const id = m.throws()
    m.step(60 * 12)
    m.view.pat(m.env)
    m.step(20)
    assert.deepEqual(m.view.stance(), m.view.stance())
    m.step(60 * 40)
    assert.deepEqual(m.view.partner(), m.view.partner())
    return { trail: m.trail, thing: m.thing(id), sounds: m.sounds, day: m.day() }
  }
  assert.deepEqual(run(true), run(false))
})

test('a body that changes hands up in the air comes down from there, and is not suddenly on the ground', () => {
  for (const lead of ['volt', 'luna', 'pip', 'dew'] as Id[]) {
    const m = meadow({ lead })
    m.step(60)
    m.throws('cone', 0.6)
    let most = 0
    m.until(
      () => {
        most = Math.max(most, m.heights.at(-1)!)
        return m.day().fetch?.phase === 'back' || (lead === 'luna' && m.day().fetch)
      },
      9,
      'on its way back',
    )
    m.step(20)
    // Something above it in the order wants the body, in the middle of its flight.
    m.env.noticing = true
    m.step(120)
    m.env.noticing = false
    m.step(60)
    // A flier is stroked where it hovers, and settles into the hand.
    m.view.pat(m.env)
    m.step(200)
    if (lead === 'volt') assert.ok(most > 10, `it was up at ${most}`)
    assert.ok(Math.abs(m.heights.at(-1)! - (lead === 'volt' || lead === 'luna' ? 4 : 0)) < 0.01, 'and hovers or stands as it always did')
    m.smooth()
  }
})

test('it gallops to the child from straight above and below too', () => {
  for (const y of [-120, 120]) {
    const m = meadow()
    m.env.cam = { x: SPOT.x - 290, y: SPOT.y - 300 }
    m.env.h = 600
    // Open only in a lane above or below the child, as on a narrow path.
    m.env.clear = (x, py) => Math.abs(x - SPOT.x) < 20 && (py - SPOT.y) * y > 0
    const from = m.view.arrive(m.env)!
    assert.ok(Math.abs(from.x - SPOT.x) < 20 && distance(from, SPOT) > 85, JSON.stringify(from))
    m.env.partner = { ...from }
    m.until(() => m.sounds.includes('skid'), 6, 'it brakes')
    assert.ok(distance(m.env.partner, m.env.hero) < 30, `it brakes ${distance(m.env.partner, m.env.hero)} units off`)
    m.until(() => m.day().act !== 'greet', 6, 'it has come')
    m.smooth()
  }
})

test('thunder ends a game, and nobody goes out for a stick in it', () => {
  for (const lead of ['pip', 'ember', 'luna'] as Id[]) {
    const m = meadow({ lead })
    m.step(60)
    m.throws()
    m.step(60)
    assert.ok(m.day().fetch, 'a game goes on')
    m.env.sky.weather.thunder = true
    m.step(2)
    assert.equal(m.day().fetch, undefined)
    m.step(60 * 80)
    assert.equal(m.day().act, 'press')
    assert.ok(m.trail.slice(-60 * 60).every((p) => distance(p, m.env.hero) < 20), 'it is at the side of the child')
    m.smooth()
  }
})

test('wet through, the rain stops: the fur is flung about and seen to be, where it stands by the child', () => {
  const m = meadow()
  m.env.sky.weather.rain = 4
  m.env.moving = true
  m.step(60 * 25)
  assert.ok(m.day().wet > 0.5)
  assert.equal(m.view.partner(), undefined, 'it stands by')
  m.env.sky.weather.rain = 0
  m.until(() => m.sounds.includes('shake'), 2, 'it shakes')
  let most = 0
  for (let i = 0; i < 30; i++) {
    m.step()
    most = Math.max(most, Math.abs(m.view.stance()?.pose.rot ?? 0))
  }
  assert.ok(most > 0.08, `it is seen to: ${most}`)
})

test('a kin that is ready to grow waits beside the child: no warm rock draws it off', () => {
  const basks = (ready: boolean) => {
    const m = meadow({ minute: 193740 })
    m.env.sky.sunny = true
    m.env.ground = { ...m.env.ground!, rocks: [{ x: SPOT.x - 70, y: SPOT.y + 10, r: 10 }] }
    if (ready) Object.assign(m.g.team.find((k) => k.id === 'pip')!, { mastery: 3, evolved: true })
    let lay = false
    for (let i = 0; i < 90; i++) {
      m.step(30)
      lay ||= m.day()?.act === 'bask'
    }
    return lay
  }
  assert.equal(basks(false), true, 'any other day it lies down by the stone')
  assert.equal(basks(true), false)
})

test('with less motion the kin goes where it goes without a bounce, and a flier stays in the air', () => {
  for (const [lead, height] of [['pip', 0], ['volt', 4]] as [Id, number][]) {
    const m = meadow({ lead, reduced: true })
    m.env.partner = m.view.arrive(m.env)!
    let high = 0,
      low = 99
    // From the moment it has its place in the air.
    m.step(30)
    for (let i = 0; i < 60 * 9; i++) {
      m.step()
      const at = m.view.partner(m.env)
      if (!at) continue
      high = Math.max(high, at.hop)
      low = Math.min(low, at.hop)
    }
    assert.ok(high <= height && low >= 0, `${lead} from ${low} to ${high}`)
    assert.ok(distance(m.env.partner, m.env.hero) < 40, 'and it has come all the same')
    if (height) assert.ok(low > 1, `a flier does not drop to the ground: ${low}`)
  }
})
