import assert from 'node:assert/strict'
import { test } from 'node:test'
import { newGame } from '../src/game'
import { distance, type Point } from '../src/land'
import { skyAt } from '../src/living/almanac'
import type { Specimen } from '../src/living/types'
import { freshLiving } from '../src/living/state'
import { FROST_GRIP, gripOf } from '../src/physics/fields'
import { BARE } from '../src/physics/frost'
import { eventLog } from '../src/physics/log'
import { H } from '../src/physics/units'
import { REST_GAP, SETTLE } from '../src/play/calm'
import { LATE, kinTap, trail } from '../src/play/doing'
import { UPRIGHT, braced, inFront } from '../src/play/kinlife'
import { nameSpot, secondSpot } from '../src/play/names'
import { SIT_DOWN } from '../src/play/rest'
import { restorePlay } from '../src/play/save'
import { leftAlone } from '../src/play/shy'
import { createPlayView, type PlayEnv, type PlayHooks } from '../src/play/view'

// Where two ways of the companion meet: its strokes and its own day, a run for joy and its greeting, a question and the
// quiet, a name and a face. Each has its own tests elsewhere. These are for the two of them at once.

const SPOT = { x: 5000, y: 5000 }

function meadow() {
  const g = Object.assign(newGame({ ...SPOT }), { living: freshLiving(42), play: restorePlay(undefined) }) as PlayHooks['game']
  g.living.t = 199280
  g.play.firsts['first-friend'] = 1
  g.team.push({ ...(g.team[0] ?? {}), id: 'pip' } as (typeof g.team)[number])
  const told: string[] = []
  const view = createPlayView({
    game: g,
    persist: () => {},
    sound: () => {},
    befriended: () => {},
    first: (id: string) => told.push(id),
    say: () => {},
    wondering: () => {},
    choices: () => {},
    explained: () => {},
    call: () => {},
    greets: () => true,
  } as unknown as PlayHooks)
  const sky = structuredClone(skyAt(199280, 42))
  Object.assign(sky.weather, { windFrom: 270, windSpeed: 3, rain: 0, fog: false, thunder: false, state: 'fair' })
  sky.daylight = true
  const env: PlayEnv = {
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
    cam: { x: SPOT.x - 290, y: SPOT.y - 200 },
    w: 580,
    h: 400,
    wet: 0,
    dewy: 0,
    reduced: false,
    open: () => true,
    clear: () => true,
    lead: 'pip',
    partner: { x: SPOT.x - 32, y: SPOT.y + 7 },
    partnerVel: { vx: 0, vy: 0 },
    hold: false,
    ground: { trees: [], rocks: [], shelter: [], curve: () => 0, clear: () => true, route: () => [] } as unknown as PlayEnv['ground'],
  }
  const trail: Point[] = []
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
  const state = () => view.debug.state()
  const throws = () => {
    const id = view.debug.drop('cone', env.hero.x + 8, env.hero.y + 2)
    step()
    assert.ok(view.interact(env, 'take'), 'taken up')
    step(30)
    view.prompt(env)!.act()
    return id
  }
  const grows = () => {
    Object.assign(g.team.find((m) => m.id === 'pip')!, { evolved: true, mastery: 3 })
    g.evolutionsSeen = []
  }
  const smooth = () => {
    for (let i = 1; i < trail.length; i++) assert.ok(distance(trail[i], trail[i - 1]) < 5, `a jump at step ${i}: ${distance(trail[i], trail[i - 1])}`)
  }
  return { g, view, env, told, step, state, throws, grows, smooth }
}

// ---------- a name on the ground ----------

const NAME = { w: 90, more: 0 }
const over = (y: number, p: Point, tall: number) => y + 5 > p.y - tall && y - 12 < p.y + 2

test('a name is over nobody: not the hero, not the kin beside them, not what the hand may come for', () => {
  const hero = { x: 0, y: 0 }
  // The kin behind the hero, beside them and in front, and the place of the name all round the two.
  for (const kin of [{ x: 4, y: -30 }, { x: 30, y: 6 }, { x: -12, y: 26 }])
    for (let x = -60; x <= 60; x += 7)
      for (let y = -70; y <= 40; y += 5) {
        const at = nameSpot({ x, y, ...NAME, hero, kin: [kin] })
        assert.ok(at <= y, 'it only moves up')
        if (Math.abs(x - hero.x) < NAME.w / 2 + 9) assert.ok(!over(at, hero, 38), `over the hero: ${JSON.stringify({ x, y, at, kin })}`)
        if (Math.abs(x - kin.x) < NAME.w / 2 + 14) assert.ok(!over(at, kin, 38), `over the kin: ${JSON.stringify({ x, y, at, kin })}`)
      }
})

test('a name that got out of the way of a face does not come to lie over a seed head, nor the other way round', () => {
  const hero = { x: 0, y: 0 },
    kin = { x: 10, y: -60 },
    // A seed head just over the hero, whose tuft reaches from -56 to -40.
    under = (b: { y: number; h: number }) => (b.y < -40 && b.y + b.h > -56 ? -56 : undefined),
    at = nameSpot({ x: 0, y: -6, ...NAME, hero, kin: [kin], under })
  assert.ok(!over(at, hero, 38) && !over(at, kin, 38) && under({ y: at - 12, h: 17 }) === undefined, `${at}`)
  // With nobody near it stays at its place.
  assert.equal(nameSpot({ x: 200, y: -6, ...NAME, hero, kin: [kin] }), -6)
})

test('nor is it over a friend in the line, however close they stand', () => {
  const hero = { x: 0, y: 0 },
    // The companion and five friends, on their way up to the hero and past them.
    kin = [{ x: 20, y: 4 }, { x: -30, y: -10 }, { x: -20, y: -34 }, { x: 5, y: -60 }, { x: 30, y: -84 }, { x: 10, y: -112 }]
  for (let x = -80; x <= 80; x += 5)
    for (let y = -140; y <= 40; y += 4) {
      const at = nameSpot({ x, y, ...NAME, hero, kin })
      for (const k of kin) if (Math.abs(x - k.x) < NAME.w / 2 + 14) assert.ok(!over(at, k, 38), `over a friend: ${JSON.stringify({ x, y, at, k })}`)
      if (Math.abs(x - hero.x) < NAME.w / 2 + 9) assert.ok(!over(at, hero, 38))
    }
})

test('friends in a row behind the hero do not carry a name far from its own thing: it goes under them instead', () => {
  const hero = { x: 0, y: 0 },
    column = [{ x: 4, y: -32 }, { x: 0, y: -64 }, { x: 6, y: -96 }, { x: 2, y: -128 }, { x: 0, y: -160 }],
    kin = [{ x: -30, y: 4 }]
  let under = 0
  for (let y = -140; y <= 30; y += 3) {
    const at = nameSpot({ x: 0, y, ...NAME, hero, kin, line: column }),
      up = nameSpot({ x: 0, y, ...NAME, hero, kin: [...kin, ...column] })
    assert.ok(Math.abs(at - y) <= Math.abs(up - y), 'never farther off than over them all')
    for (const p of [hero, ...kin, ...column]) assert.ok(!over(at, p, 38), `over somebody: ${JSON.stringify({ y, at, p })}`)
    if (at > y) under++
  }
  assert.ok(under > 5, 'by the feet of the hero it is nearer')
  // A seed head there, which a hand may come for: then it stays over them.
  const seed = (b: { y: number; h: number }) => (b.y + b.h > 6 ? 0 : undefined)
  assert.ok(nameSpot({ x: 0, y: -10, ...NAME, hero, kin, line: column, under: seed }) < -160)
  // One friend alone is made way for as ever.
  assert.ok(nameSpot({ x: 0, y: -50, ...NAME, hero, line: [{ x: 0, y: -40 }] }) < -78)
})

test('the two buttons for what is in the hand never lie on each other, whichever way the friends stand', () => {
  const hero = { x: 0, y: 0 }
  for (const more of [0, 3])
    for (const n of [0, 1, 3])
      for (let turn = 0; turn < 72; turn++) {
        const out = (r: number) => ({ x: Math.cos((turn / 72) * 2 * Math.PI) * r, y: Math.sin((turn / 72) * 2 * Math.PI) * r }),
          line = [62, 92, 122].slice(0, n).map(out),
          who = { more, hero, kin: [out(28)], line },
          throwAt = { x: 0, y: nameSpot({ x: 0, y: -44, w: 46, ...who }), w: 46 },
          at = secondSpot({ x: 0, y: 20, w: 42, ...who, first: throwAt, top: -200, bottom: 200 }),
          say = JSON.stringify({ more, n, turn, throwAt, at })
        assert.ok(Math.abs(at - throwAt.y) >= 17 + more, `they overlap: ${say}`)
        assert.ok(Math.abs(at - throwAt.y) < 260, say)
        if (Math.abs(who.kin[0].x) < 21 + 14) assert.ok(!(at + 5 > who.kin[0].y - 38 && at - 12 - more < who.kin[0].y + 2), `over the kin: ${say}`)
        assert.ok(!(at + 5 > -38 && at - 12 - more < 2), `over the hero: ${say}`)
      }
  // It has room at its own place, so it stays there.
  assert.equal(secondSpot({ x: 0, y: 20, w: 42, more: 0, hero, first: { x: 0, y: -44, w: 46 }, top: -200, bottom: 200 }), 20)
  // At the foot of the picture it goes over the first one.
  assert.ok(secondSpot({ x: 100, y: 20, w: 42, more: 0, hero, first: { x: 100, y: 22, w: 46 }, top: -200, bottom: 24 }) < 5)
})

// ---------- a tap on a kin ----------

test('a tap goes to the nearest kin: growing first, then a sign it is nearer to, then the kin, then what lies behind', () => {
  const none = { lead: Infinity, mate: Infinity, grows: false, behind: false }
  assert.equal(kinTap(none), undefined)
  assert.equal(kinTap({ ...none, lead: 5 }), 'lead')
  assert.equal(kinTap({ ...none, lead: 9, mate: 4 }), 'mate')
  assert.equal(kinTap({ ...none, lead: 4, mate: 9 }), 'lead')
  // In front of a sign or a tool.
  assert.equal(kinTap({ ...none, lead: 6, thing: 3 }), undefined)
  assert.equal(kinTap({ ...none, lead: 3, thing: 6 }), 'lead')
  assert.equal(kinTap({ ...none, mate: 3, thing: 6 }), 'mate')
  // Ready to grow, whatever else is there.
  assert.equal(kinTap({ lead: 6, mate: Infinity, grows: true, thing: 1, behind: true }), 'grow')
  // A landmark in front of the companion, or a wild kin nearer to the tap.
  assert.equal(kinTap({ ...none, lead: 6, behind: true }), undefined)
})

// ---------- a stroke, and its own day ----------

test('a stroke does not end a game: a kin on its way back with the cone brings it all the same', () => {
  const m = meadow()
  m.step(60)
  const id = m.throws()
  let i = 0
  for (; i < 60 * 9 && m.state().day!.fetch?.phase !== 'back'; i++) m.step()
  assert.equal(m.state().day!.fetch?.phase, 'back')
  assert.equal(m.view.pat(m.env), true)
  for (i = 0; i < 60 * 12 && m.state().day!.fetch; i++) m.step()
  m.step(60)
  const q = m.view.debug.looseNow().find((t) => t.id === id)!
  assert.ok(distance(q, m.env.hero) < 40, `${distance(q, m.env.hero)} units from the child`)
  m.smooth()
})

/** Three strokes, a second apart, and how high each made it go. */
function strokes(m: ReturnType<typeof meadow>, n = 3) {
  const tops: number[] = []
  for (let i = 0; i < n; i++) {
    assert.equal(m.view.pat(m.env), true)
    let top = 0
    for (let k = 0; k < 60; k++) {
      m.step()
      top = Math.max(top, m.view.partner()?.hop ?? 0)
    }
    tops.push(top)
  }
  return tops
}

test('a kin that rests is stroked quietly, gets up for a twirl at the third, and settles down again', () => {
  const m = meadow()
  m.step()
  for (let i = 0; i < 60 * 25 && !(m.state().day!.act === 'sit' && m.state().day!.there); i++) m.step()
  assert.equal(m.state().day!.act, 'sit')
  m.step(60)
  const tops = strokes(m)
  assert.ok(tops[0] < 1 && tops[1] < 1, `it leans into the hand: ${tops}`)
  assert.ok(tops[2] > 11, `and twirls: ${tops}`)
  let i = 0
  for (; i < 60 * 12 && !(m.state().day!.there && ['sit', 'lean'].includes(m.state().day!.act)); i++) m.step()
  assert.ok(i < 60 * 12, 'and then it is back beside the child')
  m.smooth()
})

test('a kin under a tree comes running through the rain to be stroked, and goes back under it', () => {
  const m = meadow()
  m.env.sky.weather.rain = 2
  Object.assign(m.env.ground!, { trees: [{ x: SPOT.x - 100, y: SPOT.y, r: 10, h: 10, porosity: 0.3 }] })
  m.step()
  for (let i = 0; i < 60 * 25 && !(m.state().day!.act === 'cover' && m.state().day!.there); i++) m.step()
  assert.equal(m.state().day!.act, 'cover')
  assert.ok(distance(m.env.partner, m.env.hero) > 60)
  assert.equal(m.view.pat(m.env), true)
  let near = Infinity,
    top = 0
  for (let i = 0; i < 60 * 3; i++) {
    m.step()
    near = Math.min(near, distance(m.env.partner, m.env.hero))
    top = Math.max(top, m.view.partner()?.hop ?? 0)
  }
  assert.ok(near < 35, `it came to ${near} units`)
  assert.ok(top > 7, 'and hopped')
  for (let i = 0; i < 60 * 20 && !(m.state().day!.act === 'cover' && m.state().day!.there); i++) m.step()
  assert.equal(m.state().day!.act, 'cover')
  m.smooth()
})

test('a stroke does not lift a kin that braces against a gust off its feet, and takes nothing from the quiet', () => {
  const m = meadow()
  let blow = 3
  m.env.fields.wind = () => ({ x: blow, y: 0 })
  m.step(60 * 8)
  blow = 11
  for (let i = 0; i < 60 * 3 && !m.view.stance()?.still; i++) m.step()
  m.step(20)
  assert.equal(m.view.pat(m.env), true)
  for (let i = 0; i < 60; i++) {
    m.step()
    assert.equal(m.view.partner(), undefined, `it stands where it is (step ${i})`)
    assert.ok((m.view.stance()?.up ?? 0) < 1)
  }
  assert.equal(m.state().glad, 1)
  // The child keeps still while it is stroked, and it sits down as soon as it would have.
  const sits = (stroked: boolean) => {
    const q = meadow()
    let t = 0
    for (; t < 60 * 30 && q.state().day?.act !== 'sit'; t++) {
      if (stroked && (t === 360 || t === 540)) q.view.pat(q.env)
      q.step()
    }
    return t / 60
  }
  assert.ok(sits(true) - sits(false) < 1, `${sits(true)} s with strokes, ${sits(false)} without`)
})

test('it is before the child when it bends to their hand or braces, and behind them when it only stands there', () => {
  assert.equal(inFront(undefined), false)
  assert.equal(inFront(UPRIGHT), false)
  assert.equal(inFront(braced(11, 11)), true)
  const m = meadow()
  m.step(60)
  m.view.pat(m.env)
  m.step(40)
  assert.equal(inFront(m.view.partner()?.pose), true)
})

test('a run for joy waits until it has met the child, and is run then', () => {
  const m = meadow()
  m.env.partner = { ...m.view.arrive(m.env)! }
  m.step(20)
  assert.equal(m.state().day!.act, 'greet')
  m.view.cheer('morning', m.env.partner, { x: SPOT.x + 300, y: SPOT.y })
  m.step(10)
  assert.equal(m.state().cheering, undefined)
  assert.equal(m.state().day!.act, 'greet', 'it comes over first')
  assert.equal(m.view.engaged(), true, 'and nothing else gets in between')
  let ran = false
  for (let i = 0; i < 60 * 12 && !ran; i++) {
    m.step()
    ran = !!m.state().cheering
  }
  assert.ok(ran, 'then it runs')
  assert.notEqual(m.state().day!.act, 'greet')
  m.step(60 * 10)
  assert.equal(m.state().cheering, undefined)
  m.smooth()
})

test('a run for joy has the body, and its own day waits', () => {
  const m = meadow()
  m.step(60)
  m.view.cheer('morning', m.env.partner, { x: SPOT.x + 300, y: SPOT.y })
  m.step(5)
  assert.ok(m.state().cheering)
  m.throws()
  assert.equal(m.state().day!.fetch, undefined, 'it does not run after a cone meanwhile')
  m.step(60 * 12)
  m.smooth()
})

test('a kin that is ready to grow stays: it runs after nothing that is thrown', () => {
  const m = meadow()
  m.grows()
  m.step(60)
  const id = m.throws()
  m.step(60 * 4)
  assert.equal(m.state().day!.fetch, undefined)
  assert.ok(distance(m.view.debug.looseNow().find((t) => t.id === id)!, m.env.hero) > 40)
  assert.ok(distance(m.env.partner, m.env.hero) < 60)
})

// ---------- one thing at a time ----------

test('a question out loud keeps the child on their feet, and the quiet begins to count when it is gone', () => {
  const m = meadow()
  const rest = (seconds: number) => {
    for (let i = 0; i < seconds * 4; i++) m.view.update(0.25, m.env)
    return m.state().rest.is
  }
  m.step()
  m.env.asked = true
  assert.equal(rest(SIT_DOWN + 10), 'up')
  m.env.asked = false
  assert.equal(rest(SIT_DOWN - 1), 'up')
  assert.equal(rest(2), 'sits')
})

test('while the companion waits for an answer the first question of the game waits as well', () => {
  const m = meadow(),
    at = { x: SPOT.x + 20, y: SPOT.y }
  m.step(60)
  m.env.sky.dayOfYear = 200
  m.env.asked = m.env.noticing = true
  // One that would come at once, and one that lets the child watch first.
  m.view.touch({ id: 'oak-x', kind: 'tree', taxon: 'oak', ...at } as unknown as Specimen, m.env)
  m.view.touch({ id: 'puff-x', kind: 'fungus', taxon: 'fly-agaric', ...at } as unknown as Specimen, m.env)
  m.step(60 * 30)
  assert.deepEqual(m.told, [])
  m.env.asked = m.env.noticing = false
  m.step(60 * 10)
  assert.deepEqual(m.told, ['first-shake', 'first-spores'])
})

test('a kin that leans on the child stays down when a sketch floats by, and gets up when something is noticed', () => {
  const m = meadow()
  m.step()
  for (let i = 0; i < 60 * 45 && !(m.state().day!.act === 'lean' && m.state().day!.there); i++) m.step()
  assert.equal(m.state().day!.act, 'lean')
  m.env.noticing = m.env.sketched = true
  m.step(60 * 4)
  assert.equal(m.state().day!.act, 'lean')
  m.env.sketched = false
  m.step(2)
  assert.equal(m.state().day!.act, 'follow')
})

test('something loud from outside holds the next notice back', () => {
  const m = meadow()
  m.step(60 * (SETTLE + 1))
  assert.equal(m.view.mayNotice(), true)
  m.view.outside()
  m.step(60)
  assert.equal(m.view.mayNotice(), false)
  m.step(60 * (REST_GAP + 1))
  assert.equal(m.view.mayNotice(), true)
})

// ---------- seeds, and the ground ----------

test('a seed let go to see where it falls is left alone, in a show and by the kin with its own idea', () => {
  const s = {},
    seed = { n: 1 }
  assert.equal(leftAlone(s, { ...seed, by: 'show' }), true)
  assert.equal(leftAlone(s, { ...seed, by: 'kin', tag: 'rise' } as never), true)
  // One it shook from a clock by itself is for running after.
  assert.equal(leftAlone(s, { ...seed, by: 'kin' }), false)
  assert.equal(leftAlone(s, { ...seed, by: 'hero' }), false)
  assert.equal(leftAlone({ tired: 1 } as never, { ...seed, by: 'hero' }), false)
})

test('the shore is sand under frost as well: slippery, and never like a path', () => {
  const white = { hoar: 1, snow: 0 }
  assert.equal(gripOf('sand', 0, BARE), 1)
  assert.equal(gripOf('sand', 0, white), FROST_GRIP)
  assert.equal(gripOf('path', 0, white), 1)
})

test('a finger that chases a running kin lands on it, and one that comes long after does not', () => {
  const ran = trail(),
    at = (x: number) => ({ x, y: 0 })
  assert.equal(ran.from(at(0), at(0)), Infinity, 'it has not been anywhere yet')
  // A gallop of 160 units a second to the right, drawn 60 times a second, over a picture that stands still.
  let t = 0
  for (; t < 1; t += 1 / 60) ran.note(at(160 * t), at(160 * t), t)
  const now = 160 * (t - 1 / 60),
    seen = (ago: number) => ran.from(at(now - 160 * ago), at(now - 160 * ago))
  assert.ok(seen(0) < 1)
  assert.ok(seen(0.2) < 2, 'where it was when the child saw it')
  assert.ok(seen(LATE + 0.3) > 40, 'and no longer than that')
  // Put down somewhere else, it was never on the way there.
  ran.note(at(900), at(900), t)
  assert.ok(ran.from(at(now), at(now)) > 700)
})

test('a kin that trots along behind the hero, or stands while they walk past, takes no tap beside it', () => {
  // The picture moves with the hero, 100 units a second.
  for (const [what, speed] of [['trots along', 100], ['stands still', 0]] as const) {
    const ran = trail()
    let t = 0
    for (; t < 1; t += 1 / 60) ran.note({ x: speed * t, y: 0 }, { x: (speed - 100) * t, y: 0 }, t)
    const last = t - 1 / 60
    for (const off of [-45, -36, -26, 26, 36, 45]) {
      const ground = { x: speed * last + off, y: 0 },
        near = ran.from(ground, { x: ground.x - 100 * last, y: 0 })
      assert.ok(near >= Math.abs(off) - 1, `one that ${what} takes a tap ${off} units off: ${near}`)
    }
  }
})
