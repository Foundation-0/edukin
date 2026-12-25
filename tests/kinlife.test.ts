import assert from 'node:assert/strict'
import { test } from 'node:test'
import { distance, type Point } from '../src/land'
import { FROST_GRIP, SNOW_GRIP } from '../src/physics/fields'
import { H } from '../src/physics/units'
import { KIN_FOLLOW } from '../src/physics/walker'
import {
  ASK_GAP,
  FRESH,
  GALLOP,
  LEASH,
  SPENT,
  freshBody,
  freshLife,
  greet,
  isUpright,
  poseOf,
  prance,
  shiver,
  skidOf,
  stepBody,
  stepLife,
  wants,
  type Act,
  type Feel,
  type LifeEvent,
  type LifeWorld,
} from '../src/play/kinlife'

// The companion's body and its day, as rules alone (src/play/kinlife.ts): no screen and no valley.

const feel = (o: Partial<Feel> = {}): Feel => ({ speed: 0, top: 170, wind: 0, groundK: 0, lying: false, rain: 0, covered: false, ...o })
const seconds = (s: number) => Math.round(s / H)

function day(o: Partial<LifeWorld> = {}, at: Point = { x: -32, y: 0 }) {
  const k = freshLife(at),
    w: LifeWorld = {
      t: 0,
      id: 'pip',
      hero: { x: 0, y: 0 },
      heroSpeed: 0,
      still: 0,
      rain: 0,
      thunder: false,
      daylight: true,
      sunny: false,
      open: () => true,
      grip: () => 1,
      mayAsk: false,
      rand: () => 0.4,
      ...o,
    },
    events: (LifeEvent & { at: number })[] = [],
    acts: Act[] = [k.act],
    trail: Point[] = []
  k.playedAt = 0
  const step = (n = 1) => {
    for (let i = 0; i < n; i++) {
      w.t += H
      w.still = w.heroSpeed ? 0 : w.still + H
      stepBody(k.body, feel({ speed: Math.hypot(k.vx, k.vy), rain: w.rain, covered: w.covered }), H)
      for (const e of stepLife(k, H, w)) events.push({ ...e, at: w.t })
      if (acts.at(-1) !== k.act) acts.push(k.act)
      trail.push({ x: k.x, y: k.y })
    }
  }
  const until = (test: () => unknown, s: number, what: string) => {
    for (let i = 0; i < seconds(s); i++) {
      if (test()) return i * H
      step()
    }
    return assert.fail(`${what}: ${k.act} ${k.step} at ${k.x.toFixed(1)}, ${k.y.toFixed(1)}`)
  }
  return { k, w, events, acts, trail, step, until, kinds: () => events.map((e) => e.kind) }
}
/** Nothing it does moves it faster than its legs can: no jump from one step to the next. */
const smooth = (trail: Point[], top = GALLOP) => {
  for (let i = 1; i < trail.length; i++) assert.ok(distance(trail[i], trail[i - 1]) <= top * H * 1.02 + 1e-6, `a jump at step ${i}`)
}

// ---------- the body ----------

test('breath: a gallop spends it in twelve seconds, a rest brings it back, and a walk with the child costs nothing', () => {
  const b = freshBody()
  for (let i = 0; i < seconds(6); i++) stepBody(b, feel({ speed: 170 }), H)
  assert.ok(Math.abs(b.breath - 0.5) < 0.01, `half gone in six seconds: ${b.breath}`)
  for (let i = 0; i < seconds(12); i++) stepBody(b, feel({ speed: 170 }), H)
  assert.equal(b.breath, 0, 'and no less than none')
  for (let i = 0; i < seconds(9); i++) stepBody(b, feel(), H)
  assert.ok(Math.abs(b.breath - (1 - Math.exp(-1))) < 0.01, 'one time constant')
  // Beside a child who walks (104 units a second) it could go on all day.
  const c = freshBody()
  for (let i = 0; i < seconds(120); i++) stepBody(c, feel({ speed: 104 }), H)
  assert.equal(c.breath, 1)
  // Three quarters of the speed is a good deal cheaper than all of it.
  const d = freshBody()
  for (let i = 0; i < seconds(6); i++) stepBody(d, feel({ speed: 127.5 }), H)
  assert.ok(d.breath > 0.75 && d.breath < 0.82, `${d.breath}`)
})

test('after about five long runs in a row it flops where it is, and gets up again rested', () => {
  const m = day()
  let runs = 0
  // A long run: there and back again for a stick, two seconds or so at full speed, and a moment to put it down.
  while (m.k.body.breath >= SPENT && runs < 20) {
    for (let i = 0; i < seconds(2.4); i++) stepBody(m.k.body, feel({ speed: 170 }), H)
    if (m.k.body.breath >= SPENT) for (let i = 0; i < seconds(0.7); i++) stepBody(m.k.body, feel(), H)
    runs++
  }
  assert.ok(runs >= 4 && runs <= 6, `${runs} runs`)
  m.until(() => m.k.act === 'flop', 5, 'it flops')
  assert.ok(poseOf(m.k, false).lie)
  const rest = m.until(() => m.k.act !== 'flop', 20, 'it gets up')
  assert.ok(m.k.body.breath >= FRESH && rest > 4, `up at ${m.k.body.breath} after ${rest} s`)
})

test('out of breath it still gets up for a child who walks off', () => {
  const m = day()
  m.k.body.breath = 0.1
  m.until(() => m.k.act === 'flop', 5, 'it flops')
  m.w.heroSpeed = 104
  for (let i = 0; i < seconds(3); i++) {
    m.w.hero = { x: m.w.hero.x + 104 * H, y: 0 }
    m.step()
  }
  assert.equal(m.k.act, 'follow')
  assert.ok(distance(m.k, m.w.hero) < 130)
})

test('warm stone warms it through, rain soaks it, and wind dries it', () => {
  const b = freshBody()
  for (let i = 0; i < seconds(20); i++) stepBody(b, feel({ lying: true, groundK: 6 }), H)
  assert.ok(Math.abs(b.warm - 6 * (1 - Math.exp(-1))) < 0.05)
  for (let i = 0; i < seconds(60); i++) stepBody(b, feel(), H)
  assert.ok(b.warm < 0.3)
  for (let i = 0; i < seconds(15); i++) stepBody(b, feel({ rain: 3 }), H)
  assert.ok(Math.abs(b.wet - (1 - Math.exp(-1))) < 0.01)
  const calm = { ...b },
    windy = { ...b, felt: 4, usual: 4 }
  for (let i = 0; i < seconds(10); i++) {
    stepBody(calm, feel(), H)
    stepBody(windy, feel({ wind: 4 }), H)
  }
  assert.ok(windy.wet < 0.45 * calm.wet, `${windy.wet} in the wind, ${calm.wet} without`)
  const under = freshBody()
  for (let i = 0; i < seconds(30); i++) stepBody(under, feel({ rain: 3, covered: true }), H)
  assert.equal(under.wet, 0)
})

test('a skid is as long as the ground says: 13 units on dry grass, 44 on frost', () => {
  assert.ok(Math.abs(skidOf(GALLOP, KIN_FOLLOW.a0, 1) - 13) < 0.15 * 13)
  assert.ok(Math.abs(skidOf(GALLOP, KIN_FOLLOW.a0, 0.3) - 44) < 0.15 * 44)
  // And so it goes with real legs: from where it digs its paws in to where it stands.
  for (const [grip, want, white] of [
    [1, 13, 0],
    [FROST_GRIP, 44, 1],
    [SNOW_GRIP, 44, 1],
    // Half a coat, and what walking feet find on it.
    [1 - 0.5 * (1 - FROST_GRIP), 44, 0.5],
  ]) {
    const m = day({ grip: () => grip, white: () => white }, { x: -130, y: 0 })
    greet(m.k, m.w, false)
    m.until(() => m.k.step === 4, 8, 'it brakes')
    const from = { x: m.k.x, y: m.k.y }
    m.until(() => m.k.step !== 4, 4, 'it stands')
    const slid = distance(m.k, from)
    assert.ok(Math.abs(slid - want) < 0.15 * want, `${slid.toFixed(1)} units on grip ${grip}, and ${want} were wanted`)
    // On frost that takes it right past the child, and it looks round for them. On grass it stands beside them at once.
    assert.equal(m.k.step, grip === 1 ? 6 : 5)
    assert.equal(m.k.x > m.w.hero.x, grip !== 1)
    m.until(() => m.k.act !== 'greet', 6, 'it is done')
    assert.ok(distance(m.k, m.w.hero) < 36)
    assert.deepEqual(m.kinds().filter((q) => q !== 'shook'), ['called', 'skidded', 'arrived'])
    smooth(m.trail)
  }
})

// ---------- keeping company ----------

test('beside a child who keeps still it sits, then leans, then sleeps, and gets up with a stretch when they go', () => {
  const m = day()
  m.step(seconds(11))
  assert.deepEqual(m.acts, ['idle'], 'not at once')
  m.until(() => m.k.act === 'sit' && m.k.there, 6, 'it sits')
  assert.ok(Math.abs(distance(m.k, m.w.hero) - 14) < 5, 'touching')
  assert.ok(poseOf(m.k, false).sy < 0.95)
  m.until(() => m.k.act === 'lean', 20, 'it leans')
  assert.ok(m.w.still >= 25 && poseOf(m.k, false).rot > 0.05, 'toward the child')
  m.until(() => m.k.act === 'sleep', 60, 'it sleeps')
  assert.ok(m.w.still >= 60, `after ${m.w.still} s`)
  m.step(60)
  assert.ok(poseOf(m.k, false).lie)
  assert.deepEqual(m.kinds(), ['leaned', 'slept'])
  // It breathes once in 3.2 seconds.
  const sizes: number[] = []
  for (let i = 0; i < seconds(9.6); i++) {
    m.step()
    sizes.push(poseOf(m.k, false).sy)
  }
  let tops = 0
  for (let i = 1; i < sizes.length - 1; i++) if (sizes[i] > sizes[i - 1] && sizes[i] >= sizes[i + 1]) tops++
  assert.equal(tops, 3)
  assert.equal(new Set(Array.from({ length: 60 }, () => (m.step(), poseOf(m.k, true).sy))).size, 1, 'held still with less motion')
  m.w.heroSpeed = 104
  m.step()
  assert.equal(m.k.act, 'stretch')
  const s = m.until(() => m.k.act !== 'stretch', 2, 'it is awake')
  assert.ok(Math.abs(s - 0.5) < 0.05)
  assert.equal(m.k.act, 'follow')
  smooth(m.trail)
})

test('a tired kin rests before it can sleep, and nobody sleeps before the child has been still for a minute', () => {
  const m = day()
  for (let i = 0; i < seconds(59); i++) {
    m.step()
    assert.notEqual(m.k.act, 'sleep')
  }
  const t = day()
  t.k.body.breath = 0.2
  t.w.still = 70
  t.until(() => t.k.act === 'sleep', 40, 'it sleeps')
  assert.ok(t.k.body.breath > 0.8)
})

test('its mind changes at most once in four seconds, however the wants swing', () => {
  const m = day({ id: 'ember', crown: { x: -60, y: 10 }, rock: { x: 40, y: 20, warmer: 5 } })
  const at: number[] = []
  let was: Act = m.k.act
  for (let i = 0; i < seconds(200); i++) {
    // Sun and rain by turns, a second and a half of each, and a child who shuffles about.
    const wet = Math.floor(m.w.t / 1.5) % 2 === 0
    m.w.rain = wet ? 2 : 0
    m.w.sunny = !wet
    if (i % 1500 === 0) m.w.still = 0
    m.step()
    // Following, standing by and getting up are not changes of mind.
    if (m.k.act !== was && !['follow', 'idle', 'stretch'].includes(m.k.act)) at.push(m.w.t)
    was = m.k.act
  }
  assert.ok(at.length > 5)
  for (let i = 1; i < at.length; i++) assert.ok(at[i] - at[i - 1] >= 4 - 1e-6, `${at[i] - at[i - 1]} s`)
  smooth(m.trail)
})

test('more than 190 units off it always follows', () => {
  for (const act of ['idle', 'sit', 'sleep', 'bask', 'cover', 'press', 'ask', 'proud', 'flop'] as Act[]) {
    const m = day({ thunder: act === 'press', rain: act === 'cover' ? 2 : 0 })
    Object.assign(m.k, { act, there: true })
    m.w.hero = { x: LEASH + 40, y: 0 }
    m.step(2)
    assert.ok(m.k.act === 'follow' || m.k.act === 'stretch', `${act} became ${m.k.act}`)
    m.step(60 * 4)
    assert.ok(distance(m.k, m.w.hero) < 60, `${act}: it comes`)
    smooth(m.trail)
  }
})

// ---------- weather ----------

test('in plain rain it goes under the leaves, all but a Rillip', () => {
  const crown = { x: -70, y: 30 }
  const m = day({ rain: 2, crown })
  m.until(() => m.k.act === 'cover' && m.k.there, 8, 'under the leaves')
  assert.ok(distance(m.k, crown) < 6)
  // The rain is over: back to the child.
  m.w.rain = 0
  m.w.crown = undefined
  m.until(() => distance(m.k, m.w.hero) < 40, 8, 'it comes back')
  const dew = day({ id: 'dew', rain: 2, crown })
  dew.step(seconds(9))
  assert.ok(!dew.acts.includes('cover'))
  assert.equal(dew.k.act, 'bask')
  assert.ok(poseOf(dew.k, false).rot * dew.k.face < 0, 'its face is up')
})

test('SAFETY: under thunder nothing ever wants a tree: it is at the door, or pressed against the child', () => {
  const crown = { x: -30, y: 6 }
  for (const id of ['pip', 'ember', 'dew', 'volt', 'stone', 'luna'] as const)
    for (const rain of [0, 1, 6]) {
      const m = day({ id, rain, thunder: true, crown })
      assert.equal(wants(m.k, m.w).cover, undefined)
      for (let i = 0; i < seconds(30); i++) {
        if (i === 600) m.w.heroSpeed = 104
        if (i === 640) m.w.heroSpeed = 0
        m.step()
        assert.notEqual(m.k.act, 'cover')
      }
      assert.equal(m.k.act, 'press')
      assert.ok(distance(m.k, m.w.hero) < 16)
    }
  // Thunder begins while it sits under a tree in the rain: out it comes at once.
  const m = day({ rain: 2, crown: { x: -70, y: 30 } })
  m.until(() => m.k.act === 'cover' && m.k.there, 8, 'under the leaves')
  m.w.thunder = true
  m.step()
  assert.equal(m.k.act, 'press')
  m.until(() => distance(m.k, m.w.hero) < 16, 4, 'at the side of the child')
  // With the cottage near it is the door.
  const d = day({ thunder: true, door: { x: 120, y: -40 } })
  d.until(() => d.k.act === 'press' && d.k.there, 6, 'at the door')
  assert.ok(distance(d.k, { x: 120, y: -40 }) < 6)
})

test('it trembles under thunder by a pixel, eases with a stroke, and holds still with less motion', () => {
  const m = day({ thunder: true })
  m.step(120)
  assert.ok(m.k.body.tremble > 0.9)
  let most = 0
  for (let i = 0; i < 60; i++) {
    m.step()
    const q = shiver(m.k, false)
    most = Math.max(most, Math.abs(q?.dx ?? 0))
  }
  assert.ok(most > 0.5 && most <= 1)
  assert.equal(shiver(m.k, true), undefined)
  m.k.body.tremble /= 2
  m.k.body.tremble /= 2
  m.step(60)
  assert.ok(m.k.body.tremble < 0.35, `${m.k.body.tremble}`)
  m.w.thunder = false
  m.step(seconds(15))
  assert.equal(m.k.body.tremble, 0)
})

test('wet through and out of the rain it shakes itself, once', () => {
  const m = day({ rain: 4 })
  m.step(seconds(25))
  assert.ok(m.k.body.wet > 0.6)
  assert.ok(!m.kinds().includes('shook'), 'not while it rains on it')
  m.w.rain = 0
  m.step(seconds(20))
  assert.equal(m.kinds().filter((q) => q === 'shook').length, 1)
})

test('sun-warmed stone is worth lying on until it is warm through and through', () => {
  const rock = { x: -60, y: 20, warmer: 5 }
  const m = day({ rock, sunny: true })
  m.until(() => m.k.act === 'bask' && m.k.there, 12, 'on the warm stone')
  assert.ok(distance(m.k, rock) < 6 && poseOf(m.k, false).lie)
  m.k.body.warm = 4.5
  m.until(() => m.k.act !== 'bask', 8, 'warm enough')
})

// ---------- play ----------

test('it asks to play: brings a thing, puts it down 20 units off, backs away and bows, and not twice in five minutes', () => {
  const toy = { id: 7, x: -60, y: 24 }
  const m = day({ toy, mayAsk: true })
  m.step(seconds(80))
  assert.ok(!m.acts.includes('ask'), 'not when somebody has just played with it')
  // The child is about, and not sitting for a rest.
  m.w.still = 0
  m.k.playedAt = -200
  const askedFrom = m.w.t
  m.until(() => m.kinds().includes('took'), 10, 'it takes it')
  m.until(() => {
    if (m.k.mouth) Object.assign(toy, { x: m.k.x + m.k.face * 9, y: m.k.y })
    return m.kinds().includes('put')
  }, 10, 'it puts it down')
  assert.ok(Math.abs(distance(toy, m.w.hero) - 20) < 6, `${distance(toy, m.w.hero)} units from the child`)
  const near = distance(m.k, m.w.hero)
  m.until(() => m.kinds().includes('asked'), 3, 'it asks')
  assert.ok(distance(m.k, m.w.hero) > near + 8, 'two steps back')
  assert.ok(poseOf(m.k, false).rot * m.k.face > 0.2, 'a bow')
  // Nobody takes it up. It pushes the thing along by itself, and is done.
  m.until(() => {
    const e = m.events.at(-1)
    if (e?.kind === 'nudged') Object.assign(toy, e.to)
    return m.kinds().filter((q) => q === 'nudged').length >= 3
  }, 30, 'it plays by itself')
  m.until(() => m.k.act === 'idle', 6, 'and that is that')
  for (let i = 0; i < 100; i++) {
    m.w.still = 0
    m.step(seconds(2))
  }
  assert.equal(m.kinds().filter((q) => q === 'asked').length, 1)
  assert.ok(m.w.t - askedFrom < ASK_GAP)
  smooth(m.trail)
})

test('the thing is picked up while it bows: it hops, and is not at it any more', () => {
  const m = day({ toy: { id: 7, x: -60, y: 24 }, mayAsk: true })
  m.k.playedAt = -200
  m.until(() => m.k.act === 'ask' && m.k.step === 4, 14, 'it bows')
  m.w.toy = undefined
  m.step(3)
  assert.equal(m.k.act, 'idle')
})

test('it does not ask one that runs, a sitting child, one in the rain, or with no breath', () => {
  const toy = { id: 7, x: -60, y: 24 },
    ask = (o: Partial<LifeWorld>, breath = 1) => {
      const m = day({ toy, mayAsk: true, t: 1000, ...o })
      m.k.body.breath = breath
      return wants(m.k, m.w).ask !== undefined
    }
  assert.equal(ask({}), true)
  assert.equal(ask({ heroSpeed: 104 }), false)
  assert.equal(ask({ still: 40 }), false)
  assert.equal(ask({ rain: 1 }), false)
  assert.equal(ask({}, 0.5), false)
  assert.equal(ask({ mayAsk: false }), false)
  assert.equal(ask({ toy: { id: 7, x: 120, y: 0 } }), false)
})

test('proud: one lap round the child, on a circle of 40, and two hops where there is no room for it', () => {
  const m = day()
  prance(m.k, m.w)
  assert.equal(m.k.act, 'proud')
  let turn = 0,
    a = Math.atan2(m.k.y, m.k.x)
  m.until(() => {
    const b = Math.atan2(m.k.y, m.k.x)
    turn += Math.atan2(Math.sin(b - a), Math.cos(b - a))
    a = b
    return m.k.step !== 0
  }, 6, 'the lap')
  assert.ok(Math.abs(turn - Math.PI * 2) < 0.3, `${turn} radians`)
  assert.deepEqual(m.kinds(), ['lapped'])
  const round = m.trail.slice(40)
  for (const p of round) assert.ok(distance(p, m.w.hero) > 26 && distance(p, m.w.hero) < 56, `${distance(p, m.w.hero)}`)
  m.until(() => m.k.act === 'idle', 5, 'done')
  prance(m.k, m.w)
  assert.equal(m.k.act, 'idle', 'not again so soon')
  smooth(m.trail)
  const tight = day({ open: (x) => x < 20 })
  prance(tight.k, tight.w)
  let hops = 0,
    up = false
  tight.until(() => {
    if (tight.k.hop > 2 && !up) hops++
    up = tight.k.hop > 2
    return tight.k.act === 'idle'
  }, 5, 'done')
  assert.equal(hops, 2)
  assert.ok(!tight.kinds().includes('lapped'))
})

test('after dark it lies asleep, lifts its head, and trots over', () => {
  const m = day({ daylight: false }, { x: 34, y: 0 })
  greet(m.k, m.w, true)
  m.step(20)
  assert.ok(poseOf(m.k, false).lie)
  m.until(() => m.k.act !== 'greet', 12, 'it has come')
  assert.ok(distance(m.k, m.w.hero) < 36)
  assert.deepEqual(m.kinds(), ['called', 'arrived'])
  smooth(m.trail, 115)
})

// ---------- the same for everybody ----------

test('with less motion the same things happen at the same moments, and only the picture keeps still', () => {
  const run = (reduced: boolean) => {
    const m = day({ rock: { x: -60, y: 20, warmer: 5 }, sunny: true })
    greet(m.k, m.w, false)
    const shapes = new Set<string>()
    for (let i = 0; i < seconds(120); i++) {
      if (i === seconds(80)) m.w.thunder = true
      if (i === seconds(90)) m.w.thunder = false
      m.step()
      // Two looks at one moment are the same.
      assert.deepEqual(poseOf(m.k, reduced), poseOf(m.k, reduced))
      shapes.add(JSON.stringify([poseOf(m.k, reduced), shiver(m.k, reduced)]))
    }
    return { trail: m.trail, events: m.events, shapes: shapes.size }
  }
  const all = run(false),
    less = run(true)
  assert.deepEqual(less.events, all.events)
  assert.deepEqual(less.trail, all.trail)
  assert.ok(less.shapes < all.shapes / 5, `${less.shapes} pictures and ${all.shapes}`)
})

test('standing by, it stands as it always did', () => {
  const m = day()
  m.step(seconds(8))
  assert.ok(isUpright(poseOf(m.k, false)) && shiver(m.k, false) === undefined)
})
