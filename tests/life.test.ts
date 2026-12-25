import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame } from '../src/game'
import { skyAt } from '../src/living/almanac'
import { freshLiving } from '../src/living/state'
import { shelterFactor, type Shelter } from '../src/physics/air'
import { eventLog } from '../src/physics/log'
import { H } from '../src/physics/units'
import { JOINED } from '../src/play/calm'
import type { HabitId } from '../src/play/habits'
import { restorePlay } from '../src/play/save'
import { createPlayView, type PlayEnv, type PlayHooks } from '../src/play/view'
import { distance, home } from '../src/land'

// What the companion does of its own accord, as the play view runs it (src/play/life.ts), with no screen: open grass, one
// tree, a steady wind from the west, and gusts when the test says so. The place is far from the dandelions.

const SPOT = { x: 5000, y: 5000 }
const TREE: Shelter = { x: SPOT.x + 70, y: SPOT.y, r: 12, h: 25, porosity: 0.35 }

function meadow(o: { told?: HabitId[]; done?: Record<string, number>; reduced?: boolean; alone?: boolean } = {}) {
  const g = Object.assign(newGame({ ...SPOT }), { living: freshLiving(42), play: restorePlay(undefined) }) as PlayHooks['game']
  g.living.t = 199280
  g.play.firsts['first-friend'] = 1
  if (o.done) g.play.habits = o.done
  g.team.push({ ...(g.team[0] ?? {}), id: 'pip' } as (typeof g.team)[number])
  g.explained = (o.told ?? []).map((id) => ({ kin: 'pip' as const, id, line: 'Because.', t: 190000 }))
  const firsts: string[] = []
  let saves = 0,
    blow = 1
  const view = createPlayView({
    game: g,
    persist: () => saves++,
    sound: () => {},
    befriended: () => {},
    first: (id: string) => firsts.push(id),
    say: () => assert.fail('it says nothing'),
    wondering: () => {},
    choices: () => {},
    explained: () => {},
  } as unknown as PlayHooks)
  const sky = structuredClone(skyAt(199280, 42))
  Object.assign(sky.weather, { windFrom: 270, windSpeed: 5, rain: 0, fog: false, thunder: false, state: 'fair' })
  sky.daylight = true
  const east = { x: 1, y: 0 }
  const env: PlayEnv = {
    hero: { ...SPOT },
    moving: false,
    facing: 'down',
    sky,
    wall: 0,
    sim: 0,
    fields: {
      t: 0,
      wind: (x, y) => ({ x: 2.8 * blow * shelterFactor(x, y, east, TREE), y: 0 }),
      rise: () => 0,
      current: () => null,
      depth: () => 0,
      ground: () => ({ kind: 'grass', slope: { x: 0, y: 0 }, grip: 1, wet: 0 }),
    },
    log: eventLog(),
    cam: { x: SPOT.x - 290, y: SPOT.y - 200 },
    w: 580,
    h: 400,
    wet: 0,
    dewy: 0,
    reduced: o.reduced ?? false,
    open: () => true,
    clear: () => true,
    lead: o.alone ? undefined : 'pip',
    partner: { x: SPOT.x - 30, y: SPOT.y },
    partnerVel: { vx: 0, vy: 0 },
    hold: false,
    ground: { trees: [TREE], rocks: [], shelter: [TREE], curve: () => 0, clear: () => true, route: () => [] } as unknown as PlayEnv['ground'],
  }
  const trail: { x: number; y: number }[] = []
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
    }
  }
  /** A minute goes by with the child up and about: beside one who sits still that long a kin is asleep by now. */
  const about = () => {
    env.moving = true
    step((JOINED + 2) * 60)
    env.moving = false
  }
  const life = () => view.debug.state().habit
  const until = (test: () => unknown, seconds: number, what: string) => {
    for (let i = 0; i < seconds / H; i++) {
      if (test()) return i * H
      step()
    }
    return assert.fail(`${what}: ${JSON.stringify(life())}`)
  }
  return { g, view, env, step, about, until, life, firsts, trail, gust: (k: number) => (blow = k), saves: () => saves }
}

test('told: a gust comes, and it goes and sits in the still air until that has gone by', () => {
  const m = meadow({ told: ['show-lee'] })
  m.about()
  assert.equal(m.life(), undefined, 'an ordinary wind')
  m.gust(1.9)
  m.until(() => m.life(), 4, 'it goes')
  assert.deepEqual([m.life()!.id, m.life()!.first], ['show-lee', true])
  m.until(() => m.life()?.do === 'lie', 8, 'it sits down')
  assert.ok(m.env.partner.x > TREE.x + TREE.r, 'behind the tree')
  m.step(20)
  assert.ok(m.view.partner()!.pose!.sy < 0.95, 'sitting')
  m.until(() => m.g.play.habits, 8, 'it has worked')
  assert.deepEqual(m.g.play.habits, { 'pip:show-lee': 199280 })
  m.until(() => m.firsts.length, 20, 'the sketch flies')
  assert.deepEqual(m.firsts, ['first-remembered'])
  m.gust(1)
  m.until(() => !m.life(), 30, 'it gets up again')
  // Nothing jumped, at any time, and the frame after the last step of its own it still has its place.
  for (let i = 1; i < m.trail.length; i++) assert.ok(distance(m.trail[i], m.trail[i - 1]) < 5)
  // The next gust, much later, is no first time and nothing more to write down.
  const saves = m.saves()
  // (It has been following in the meantime, and stands in the wind again.)
  m.env.partner = { x: SPOT.x - 30, y: SPOT.y }
  m.step(60 * 60)
  m.gust(1.9)
  m.until(() => m.life(), 6, 'it goes again')
  assert.equal(m.life()!.first, false)
  m.step(60 * 12)
  assert.deepEqual(m.firsts, ['first-remembered'])
  assert.equal(m.saves(), saves)
})

test('told nothing: it stands where it is, low against the wind with its ears flying, and gets up when it is over', () => {
  const m = meadow()
  m.about()
  assert.equal(m.view.stance(), undefined, 'a kin with nothing the matter stands as it always did')
  m.gust(1.9)
  m.until(() => m.view.stance()?.still, 4, 'it braces')
  m.step(20)
  const s = m.view.stance()!
  assert.ok(s.pose.rot < -0.05 && s.pose.sy < 0.96, JSON.stringify(s))
  // Its ears are not bent by the pose any more: they are a spring in the real wind (src/play/look.ts), which blows east
  // here, and its eyes are half shut against it.
  const { look } = m.view.debug.state()
  assert.ok(look.x > 1 && look.ear !== 0 && look.face === 'sleepy', JSON.stringify(look))
  assert.equal(m.life(), undefined)
  assert.equal(m.view.partner(), undefined, 'the world still has the body')
  m.gust(1)
  m.until(() => !m.view.stance(), 20, 'it stands up again')
  assert.equal(m.g.play.habits, undefined)
})

test('SAFETY: in a thunderstorm it is at the side of the child, or at the door, and never by the tree', () => {
  for (const done of [undefined, { 'pip:show-lee': 1 }]) {
    const m = meadow({ told: ['show-lee'], done })
    m.env.sky.weather.thunder = true
    m.about()
    m.gust(2)
    m.step(60 * 40)
    for (const p of m.trail) assert.ok(distance(p, TREE) > 45, 'it keeps away from the tree')
    assert.ok(distance(m.env.partner, m.env.hero) < 30, 'close to the child')
  }
  // The thunder starts while it sits behind the tree: it comes out.
  const m = meadow({ told: ['show-lee'] })
  m.about()
  m.gust(1.9)
  m.until(() => m.life()?.do === 'lie', 10, 'it sits behind the tree')
  m.env.sky.weather.thunder = true
  m.until(() => m.life()?.storm && distance(m.env.partner, m.env.hero) < 30, 10, 'it comes to the child')
  // Near the cottage it is the door.
  const h = meadow({ told: ['show-lee'] })
  h.env.sky.weather.thunder = true
  h.env.hero = { x: home.x + 60, y: home.y + 120 }
  h.env.partner = { x: home.x + 40, y: home.y + 120 }
  h.env.cam = { x: h.env.hero.x - 290, y: h.env.hero.y - 200 }
  h.gust(2)
  assert.equal(h.view.habit('show-lee', h.env), true)
  h.until(() => distance(h.env.partner, home) < 45, 12, 'it goes to the door')
})

test('a battle has the body at once, and so has a child who walks away', () => {
  const m = meadow({ told: ['show-lee'] })
  m.gust(1.9)
  assert.equal(m.view.habit('show-lee', m.env), true)
  m.step(60 * 2)
  assert.ok(m.life(), 'on its way')
  m.env.hold = true
  m.step()
  assert.equal(m.life(), undefined)
  assert.equal(m.view.partner(), undefined)
  m.env.hold = false
  // Out in the wind again: where it was there was nowhere better to go.
  m.env.partner = { x: SPOT.x - 30, y: SPOT.y }
  assert.equal(m.view.habit('show-lee', m.env), true)
  m.step(60 * 2)
  assert.ok(m.life(), 'on its way again')
  m.env.hero = { x: m.env.hero.x - 260, y: m.env.hero.y }
  m.env.moving = true
  m.step(2)
  assert.equal(m.life(), undefined, 'more than 190 units off it always follows')
})

test('the same with reduced motion, step for step, and two looks at one moment are the same', () => {
  const run = (reduced: boolean) => {
    const m = meadow({ told: ['show-lee'], reduced })
    m.about()
    m.gust(1.9)
    m.step(60 * 9)
    assert.deepEqual(m.view.partner(), m.view.partner())
    return { trail: m.trail, habits: m.g.play.habits, life: m.life() }
  }
  assert.deepEqual(run(true), run(false))
})

test('nothing before there is a companion', () => {
  const m = meadow({ alone: true, told: ['show-lee'] })
  m.gust(2)
  m.step(60 * 100)
  assert.equal(m.life(), undefined)
  assert.equal(m.view.stance(), undefined)
  assert.equal(m.view.habit('show-lee', m.env), false)
  assert.equal(m.g.play.habits, undefined)
})

test('beside the child it stays, for longer than it would sit there alone', () => {
  const m = meadow({ told: ['show-lee'], done: { 'pip:show-lee': 1 } })
  m.step(60)
  m.gust(1.9)
  assert.equal(m.view.habit('show-lee', m.env), true)
  m.until(() => m.life()?.do === 'lie', 10, 'it sits down')
  m.env.hero = { ...m.life()!.best! }
  m.step(60 * 60)
  assert.equal(m.life()?.company, true, 'a minute later it still sits with the child')
  assert.equal(m.view.showing(), false, 'and hides none of the names and buttons of the page')
  assert.equal(m.view.engaged(), true, 'but has no time to notice anything')
  // The child gets up and goes, and it comes along.
  m.gust(1)
  m.env.moving = true
  m.env.hero = { x: m.env.hero.x + 60, y: m.env.hero.y }
  m.until(() => !m.life(), 10, 'it gets up')
})

test('the door is for a child who is near it: otherwise it would run off and turn back half way', () => {
  const m = meadow({ told: ['show-lee'] })
  m.env.sky.weather.thunder = true
  m.env.hero = { x: home.x + 240, y: home.y + 60 }
  m.env.partner = { x: m.env.hero.x - 20, y: m.env.hero.y }
  m.env.cam = { x: m.env.hero.x - 290, y: m.env.hero.y - 200 }
  m.gust(2)
  assert.equal(m.view.habit('show-lee', m.env), true)
  m.step(60 * 8)
  assert.ok(distance(m.env.partner, m.env.hero) < 40)
})

test('called down from a rock it hops, and does not drop through it', () => {
  const m = meadow({ told: ['rockHeat'] })
  const rock = { x: SPOT.x + 60, y: SPOT.y + 10, r: 18, top: 20 }
  Object.assign(m.env.ground!, { rocks: [rock] })
  // The rock is warmer than the grass at this minute of the valley, and the Sun is taken to be down.
  m.g.living.t = 201000
  m.env.sky.sun.elevation = -2
  assert.equal(m.view.habit('rockHeat', m.env), true)
  m.until(() => m.life()?.up, 12, 'it lies on the rock')
  m.env.noticing = true
  let last = m.view.partner()!.hop,
    most = 0
  assert.ok(last > 15)
  while (m.life()) {
    m.step()
    const hop = m.view.partner()?.hop ?? 0
    most = Math.max(most, last - hop)
    last = hop
  }
  assert.ok(most < 5, `no more than ${most} in one step`)
  assert.ok(m.env.partner.x < rock.x + rock.r + 12)
})

test('two ideas used for the first time are ten hours of the valley apart', () => {
  const at = (minute: number) => {
    const m = meadow({ told: ['show-lee'], done: { 'pip:rockHeat': minute } })
    m.about()
    m.gust(1.9)
    m.step(60 * 4)
    return m.life()?.id
  }
  assert.equal(at(199280 - 300), undefined)
  assert.equal(at(199280 - 600), 'show-lee')
})
