import assert from 'node:assert/strict'
import { test } from 'node:test'
import { distance, river, riverWidth, water, type Point } from '../src/land'
import { shelterIndex, type Shelter } from '../src/physics/air'
import { LEAF_FALL, stepHeavy, stepLight, type Heavy, type Light } from '../src/physics/bodies'
import { fieldsOf } from '../src/physics/fields'
import { BARE } from '../src/physics/frost'
import type { Fact, FactKind } from '../src/physics/log'
import { eventLog } from '../src/physics/log'
import { mulberry32 } from '../src/physics/num'
import { BANNED, EXPLAINS, confirmFor } from '../src/physics/say'
import { LANE, RACE, SHOW_IDS, planShow, type ShowCtx, type ShowId } from '../src/physics/shows'
import { AIR, H } from '../src/physics/units'
import { bendK } from '../src/physics/water'
import type { Known } from '../src/play/habits'
import { freshLife } from '../src/play/kinlife'
import { DAY, OUT, freshLittle, type Little } from '../src/play/little'
import {
  AGAIN_MAX,
  LULL,
  PASS_MAX,
  PASS_NEAR,
  PASS_SEEN,
  endPass,
  freshPass,
  passDue,
  passFits,
  passLine,
  planAgain,
  planPass,
  stepPass,
  type PassEvent,
  type PassStep,
} from '../src/play/passing'
import { STALK, numbers, release, stepSeeds } from '../src/play/seeds'
import { freshShy } from '../src/play/shy'
import type { Seed } from '../src/play/types'

// A kin tells the small one what the child told it (src/play/passing.ts): when, who does what, and the exact words.

const ctx = (more: Partial<ShowCtx> = {}): ShowCtx => ({
  t: 1000, joinedAt: 0, lastShowAt: 0, busy: false,
  hero: { x: 0, y: 0 },
  near: { clock: { x: 10, y: 10 }, obstacle: { x: 100, y: 0, r: 14 }, rock: { x: -80, y: 40 }, bend: { x: 300, y: 200, half: 30, k: 1 } },
  down: { x: 1, y: 0 },
  guess: { x: 90, y: 10 },
  ...more,
})
const WORDS: Known = { line: EXPLAINS['show-lee'].choices[0], t: 100 }
const known = Object.fromEntries(SHOW_IDS.map((id) => [id, { line: EXPLAINS[id].choices[0], t: 100 }])) as Record<ShowId, Known>
const bold: Little = { ...freshLittle({ x: 0, y: 0 }, 0), trust: 1 }

// ---------- when ----------

const due = (o: Partial<Parameters<typeof passDue>[0]> = {}) =>
  passDue({ little: bold, known, done: Object.fromEntries(SHOW_IDS.map((id) => [`pip:${id}`, 200])), kinId: 'pip', minute: 9000, near: ctx().near, apart: 40, calm: true, fresh: true, ...o })

test('it is told when the small one is out, the kin has done it by itself, all is calm and the place is there', () => {
  assert.equal(due(), 'show-downwind')
  assert.equal(due({ little: undefined }), null)
  assert.equal(due({ little: { ...bold, trust: 0.99 } }), null)
  assert.equal(due({ calm: false }), null, 'none while anybody sleeps')
  assert.equal(due({ thunder: true }), null, 'nobody goes out to a tree')
  assert.equal(due({ apart: PASS_NEAR + 1 }), null)
  assert.equal(due({ apart: NaN }), null)
  assert.equal(due({ near: {} }), null)
  // Only what this kin was told, and has done.
  assert.equal(due({ known: { 'show-lee': WORDS } }), 'show-lee')
  assert.equal(due({ done: { 'pip:show-rise': 3, 'ember:show-lee': 3 } }), 'show-rise')
  assert.equal(due({ kinId: 'ember' }), null)
  assert.equal(due({ known: { rockHeat: WORDS }, done: { 'pip:rockHeat': 3 } }), null, 'there is no show of that')
  // The first of them is something new for the child. Later ones are not.
  assert.equal(due({ fresh: false }), null)
  assert.equal(due({ fresh: false, little: { ...bold, knows: { 'show-downwind': 1 } } }), 'show-lee')
})

test('one a day, whether or not it worked, and nothing twice', () => {
  const knows = { 'show-downwind': 9000 - DAY + 1 }
  assert.equal(due({ little: { ...bold, knows } }), null)
  assert.equal(due({ little: { ...bold, knows }, minute: 9001 }), 'show-lee')
  assert.equal(due({ tried: 9000 - DAY + 1 }), null)
  assert.equal(due({ tried: 9000 - DAY }), 'show-downwind')
  assert.equal(due({ little: { ...bold, knows: Object.fromEntries(SHOW_IDS.map((id) => [id, 1])) } }), null)
})

test('nobody looks for a tree or a bend when it is not time for that', () => {
  const near = { get clock(): never { throw new Error('looked') } }
  assert.equal(due({ near, calm: false }), null)
  assert.equal(due({ near, tried: 8999 }), null)
  assert.equal(due({ near, known: {} }), null)
})

test('it is begun only where the child can see all of it', () => {
  const by = (x: number) => ctx({ near: { obstacle: { x, y: 0, r: 14 }, rock: { x: 20, y: 30 } } }),
    // Behind the trunk is 20 units farther on.
    far = by(PASS_SEEN - 19),
    small = freshShy({ x: 0, y: 0 }, OUT)
  assert.equal(passFits('show-lee', by(PASS_SEEN - 21)), true)
  assert.equal(passFits('show-lee', far), false)
  assert.equal(passFits('show-outside', far), false, 'and not where there is no river')
  assert.equal(freshPass('show-lee', far, small), null)
  assert.ok(freshPass('show-lee', by(60), small))
  assert.equal(due({ near: far.near }), 'show-lee')
  assert.equal(due({ near: far.near, ctx: far }), 'show-rise', 'the next one gets its turn')
  assert.ok(PASS_SEEN < PASS_NEAR)
})

// ---------- who does what ----------

const drops = (plan: PassStep[]) => plan.flatMap((p) => (p.step.do === 'drop' ? [{ who: p.who, tag: p.step.tag, at: p.step.at, h: p.step.h }] : []))

test('the part that does not work comes first and is the small one\'s, and the kin does the part that does', () => {
  const pick = (id: ShowId) => drops(planPass(id, ctx())!).map((d) => [d.who, d.tag])
  assert.deepEqual(pick('show-lee'), [['small', 'show-lee:open'], ['kin', 'show-lee:lee']])
  assert.deepEqual(pick('show-rise'), [['small', 'show-rise:grass'], ['kin', 'show-rise:rock']])
  // This bend curls east, so the quick lane is the west one; the child is on the west bank.
  assert.deepEqual(pick('show-outside'), [['small', 'show-outside:far:in'], ['kin', 'show-outside:near:out']])
  const wind = planPass('show-downwind', ctx())!,
    small = wind.find((p) => p.who === 'small' && p.step.do === 'go')!.step as { to: Point },
    kin = wind.filter((p) => p.who === 'kin')
  assert.equal(wind[0].who, 'small')
  assert.deepEqual(small.to, { x: -70, y: 10 }, 'it runs to the wrong side of the clock, as far as the right place is on the other')
  assert.deepEqual(kin.map((p) => p.step.do), ['go', 'shake', 'go', 'say'])
  assert.deepEqual((kin[0].step as { to: Point }).to, { x: -5, y: 10 }, 'the kin stands beside the clock and not on it')
})

test('places, heights and tags are those of the show the child saw, so the log is read as ever', () => {
  for (const id of SHOW_IDS) {
    const show = planShow(id, ctx())!,
      plan = planPass(id, ctx())!
    const things = (steps: readonly { do: string }[]) =>
      steps.filter((s) => s.do === 'drop' || s.do === 'shake').map((s) => JSON.stringify(s)).sort()
    assert.deepEqual(things(plan.map((p) => p.step)), things(show), id)
    assert.ok(plan.some((p) => p.who === 'small' && p.step.do === 'look' && p.step.at === 'other'), 'the small one looks at the kin')
    assert.deepEqual(plan.at(-1), { who: 'kin', step: { do: 'say' } }, 'and one thing is said, at the end')
    assert.equal(plan.filter((p) => p.step.do === 'say').length, 1)
    assert.equal(planPass(id, ctx({ near: {} })), null, 'no place, no plan')
    assert.equal(planAgain(id, ctx({ near: {} })), null)
  }
  assert.equal(planPass('show-lee', ctx({ down: { x: 0, y: 0 } })), null)
  assert.ok(planPass('show-rise', ctx())!.some((p) => p.step.do === 'gape'))
})

test('then the small one does the part that works', () => {
  assert.deepEqual(drops(planAgain('show-lee', ctx())!).map((d) => [d.who, d.tag]), [['small', 'show-lee:lee']])
  assert.deepEqual(drops(planAgain('show-rise', ctx())!).map((d) => [d.who, d.tag]), [['small', 'show-rise:rock']])
  assert.deepEqual(drops(planAgain('show-outside', ctx())!).map((d) => [d.who, d.tag]), [['small', 'show-outside:near:out']])
  const wind = planAgain('show-downwind', ctx())!
  assert.deepEqual((wind[0].step as { to: Point }).to, { x: 90, y: 10 }, 'now it runs to where they come down')
  for (const id of SHOW_IDS) assert.deepEqual(planAgain(id, ctx())!.at(-1), { who: 'both', step: { do: 'hop', n: 2 } })
})

// ---------- the words ----------

const fact = (kind: FactKind, tag: string, more: Partial<Fact> = {}): Fact => ({ kind, t: 1, id: 1, what: 'seed', by: 'show', x: 0, y: 0, tag, ...more })
const LEE = [fact('landed', 'show-lee:open', { far: 200 }), fact('landed', 'show-lee:lee', { far: 40 })]

test('what is said is the sentence of the child, to the letter', () => {
  const odd: Known = { line: '  The  tree is in the way, of the WIND!? ', t: 4 }
  assert.equal(passLine('show-lee', odd, LEE), odd.line)
  assert.equal(passLine('show-lee', WORDS, LEE), 'The tree is in the way of the wind.')
})

test('nothing is said that this run did not show', () => {
  const none: [ShowId, Fact[]][] = [
    ['show-lee', []],
    ['show-lee', LEE.slice(0, 1)],
    ['show-lee', [LEE[0], fact('landed', 'show-lee:lee', { far: 190 })]],
    ['show-lee', [fact('landed', 'show-lee:open', { far: 60 }), fact('landed', 'show-lee:lee', { far: 50 })]],
    ['show-rise', LEE],
    ['show-rise', [fact('landed', 'show-rise:grass', { aloft: 5 }), fact('landed', 'show-rise:rock', { aloft: 6 })]],
    ['show-rise', [fact('rose', 'show-rise:grass'), fact('rose', 'show-rise:rock')]],
    ['show-outside', [fact('floated', 'show-outside:near:in', { aloft: 3 }), fact('floated', 'show-outside:far:out', { aloft: 5 })]],
    ['show-downwind', [fact('left', 'show-downwind')]],
  ]
  for (const [id, facts] of none) {
    assert.equal(confirmFor(id, facts), null)
    assert.equal(passLine(id, known[id], facts), null, `${id}: ${JSON.stringify(facts)}`)
  }
})

test('the words a kin can say here are plain ones', () => {
  for (const id of SHOW_IDS) {
    const line = known[id].line
    assert.doesNotMatch(line, /[\u2012-\u2015]/)
    for (const stem of BANNED) assert.ok(!line.toLowerCase().includes(stem))
  }
})

// ---------- the two of them doing it, in real air and water ----------

const TREE: Shelter = { x: 100, y: 0, r: 14, h: 12, porosity: 0.35 }
/** The curl of the real river, as the world works it out. */
const curl = (y: number) => {
  const d1 = (river(y + 2) - river(y - 2)) / 4
  return (river(y + 6) - 2 * river(y) + river(y - 6)) / 36 / (1 + d1 * d1) ** 1.5
}

/** Lets a passing run in the valley's own fields, and lets go what it says, as the play view does. */
function run(id: ShowId, c: ShowCtx, o: { wind?: number; minute?: number; seconds?: number; hero?: (t: number) => Point; river?: boolean; deaf?: boolean; fair?: boolean; line?: string } = {}) {
  numbers.next = 1
  let sim = 0
  const log = eventLog(400),
    rand = mulberry32(5),
    fields = fieldsOf({
      seed: 7,
      sim: () => sim,
      minute: () => o.minute ?? 600,
      breeze: () => ({ windFrom: 270, windSpeed: o.wind ?? 5 }),
      airC: () => 18,
      wet: () => 0,
      white: () => BARE,
      riverFactor: () => 1,
      water: (x, y) => !!o.river && water(x, y),
      walkable: () => true,
      heightAt: () => 0,
      onPath: () => false,
      river: { centre: river, half: riverWidth, curvature: curl, runs: () => !!o.river },
      patches: c.near.rock ? [{ x: c.near.rock.x + 10, y: c.near.rock.y, r: 40, surface: 'rock' as const }] : [],
      shelters: shelterIndex(c.near.obstacle ? [TREE] : []),
    }),
    seeds: Seed[] = [],
    leaves: { id: number; tag: string; light?: Light; heavy?: Heavy; goal: number; done?: boolean }[] = [],
    // By the river they are on the side of the child away from the water.
    way = o.river ? -1 : 1,
    kin = freshLife({ x: c.hero.x + way * 30, y: c.hero.y }),
    small = freshShy({ x: c.hero.x + way * 60, y: c.hero.y + 10 }, OUT),
    p = freshPass(id, c, small)!,
    events: (PassEvent & { t: number })[] = [],
    open = (x: number, y: number) => !o.river || !water(x, y),
    back: number[] = []
  let wet = false
  assert.ok(p)
  // An older show left a seed in the air that comes down in the middle of this one, with the same tag.
  log.push(fact('landed', `${id}:lee`, { id: 9999, far: 500, aloft: 30 }))
  for (let i = 0; i < (o.seconds ?? 120) / H && p.phase !== 'done'; i++) {
    sim += H
    const from = [{ x: kin.x, y: kin.y }, { x: small.x, y: small.y }],
      now = stepPass(p, kin, small, H, {
        hero: o.hero?.(sim) ?? c.hero,
        known: { line: o.line ?? known[id].line, t: 0 },
        facts: log.all(),
        open,
        grip: (x, y) => fields.ground(x, y).grip,
        kinId: 'pip',
        body: (n) => seeds.find((s) => s.n === n) ?? leaves.filter((l) => l.id === n).map((l) => ({ x: (l.light ?? l.heavy!).x, y: (l.light ?? l.heavy!).y, h: 0 }))[0],
        ...(o.fair ? { fair: () => false } : {}),
      })
    assert.ok(distance(from[0], kin) < 5 && distance(from[1], small) < 5, 'nobody jumps')
    wet ||= !open(kin.x, kin.y) || !open(small.x, small.y)
    back.push(p.over)
    for (const e of now) {
      events.push({ ...e, t: sim })
      if (o.deaf) continue
      if (e.kind === 'shake') {
        const fresh = release(e.at, STALK, 3, 'show', rand)
        for (const s of fresh) s.tag = e.tag
        seeds.push(...fresh)
        p.mine.push(...fresh.map((s) => s.n))
      } else if (e.kind === 'drop' && e.what === 'seed') {
        const [s] = release(e.at, e.h, 1, 'show', rand)
        Object.assign(s, { ...e.at, h: e.h, vx: 0, vy: 0, age: 0, tag: e.tag })
        seeds.push(s)
        p.mine.push(s.n)
      } else if (e.kind === 'drop') {
        const n = numbers.next++
        leaves.push({ id: n, tag: e.tag, goal: e.at.y + RACE, light: { id: n, kind: 'leaf', x: e.at.x, y: e.at.y, h: e.h, vx: 0, vy: 0, vh: 0, age: 0, n, by: 'show', ox: e.at.x, oy: e.at.y, lo: e.h, up: 0, windSum: 0, rose: false } })
        p.mine.push(n)
      }
    }
    for (const d of stepSeeds(seeds, H, { wind: (x, y, z = 1) => fields.wind(x, y, z), lift: (x, y, z = 1) => fields.rise(x, y, z) * AIR, ground: () => 'grass' }))
      log.push({ kind: 'landed', t: sim, id: d.seed.n, what: 'seed', by: 'show', x: d.x, y: d.y, aloft: d.seed.age, far: distance(d, { x: d.seed.ox!, y: d.seed.oy! }), tag: d.seed.tag })
    for (const s of seeds)
      if (!s.rose && (s.up ?? 0) >= 5) {
        s.rose = true
        log.push({ kind: 'rose', t: sim, id: s.n, what: 'seed', by: 'show', x: s.x, y: s.y, up: s.up, tag: s.tag })
      }
    for (const l of leaves) {
      if (l.done) continue
      if (l.light) {
        if (stepLight(l.light, H, fields, LEAF_FALL) === 'air') continue
        l.heavy = { id: l.id, kind: 'stick', state: 'float', x: l.light.x, y: l.light.y, z: 0, vx: 0, vy: 0, vz: 0, skips: 0, age: 0, by: 'show', ox: 0, oy: 0, t0: sim }
        l.light = undefined
      }
      const b = l.heavy!
      stepHeavy(b, H, fields, eventLog(1))
      if (b.state === 'float' && b.y < l.goal) continue
      l.done = true
      log.push({ kind: b.state === 'float' ? 'floated' : 'beached', t: sim, id: l.id, what: 'leaf', by: 'show', x: b.x, y: b.y, aloft: b.age, tag: l.tag })
    }
  }
  const said = events.flatMap((e) => (e.kind === 'say' && e.line ? [e.line] : []))
  return { events, said, kinds: events.map((e) => e.kind), p, kin, small, wet, sim, back, facts: log.all() }
}
const field = (near: ShowCtx['near'], more: Partial<ShowCtx> = {}) => ctx({ near, guess: undefined, ...more })

test('by a tree: two seeds, one sentence, and the small one tries it for itself', () => {
  const r = run('show-lee', field({ obstacle: TREE }))
  assert.deepEqual(r.said, ['The tree is in the way of the wind.'])
  assert.deepEqual(r.kinds, ['drop', 'drop', 'say', 'told', 'say', 'drop', 'proud', 'over'])
  assert.deepEqual(r.events.at(-1), { kind: 'over', told: true, t: r.sim })
  const say = r.events.find((e) => e.kind === 'say')!.t
  assert.ok(say > 10 && say < 35, `it is said after ${say.toFixed(0)} s`)
  assert.ok(r.sim < 60, `all of it takes ${r.sim.toFixed(0)} s`)
  // The two sat side by side for that.
  assert.ok(distance(r.kin, r.small) < 40)
  assert.equal(run('show-lee', field({ obstacle: TREE }), { line: 'My own words, 100 percent mine.' }).said[0], 'My own words, 100 percent mine.')
})

test('with no wind to stop, the tree shows nothing: not a word, and it is for another day', () => {
  const r = run('show-lee', field({ obstacle: TREE }), { wind: 0.3 })
  assert.deepEqual(r.kinds, ['drop', 'drop', 'over'])
  assert.deepEqual([r.said, r.events.at(-1)], [[], { kind: 'over', told: false, t: r.sim }])
  assert.equal(r.p.line, null)
})

/** One o'clock on a clear day in June, when the air over a bare rock goes up faster than a seed falls. */
const JUNE = 165 * DAY + 780

test('over the warm rock: the seed goes up, and the small one looks after it until it falls over', () => {
  const r = run('show-rise', field({ rock: { x: 60, y: 40 } }), { wind: 1.2, minute: JUNE })
  assert.ok(r.facts.some((f) => f.kind === 'rose' && f.tag === 'show-rise:rock'), 'it did go up')
  assert.deepEqual(r.said, [known['show-rise'].line])
  assert.ok(r.kinds.indexOf('toppled') > 0 && r.kinds.indexOf('toppled') < r.kinds.indexOf('say'), `${r.kinds}`)
  // It goes over by and by, lies there, and is up again.
  assert.equal(Math.max(...r.back), 1)
  for (let i = 1; i < r.back.length; i++) assert.ok(Math.abs(r.back[i] - r.back[i - 1]) < 0.12)
  assert.equal(r.back.at(-1), 0)
  assert.ok(r.kinds.includes('told'))
})

test('at night the rock lifts nothing: nobody falls over, and nothing is said', () => {
  const r = run('show-rise', field({ rock: { x: 60, y: 40 } }), { wind: 1.2, minute: JUNE + 720 })
  assert.deepEqual([r.said, r.kinds], [[], ['drop', 'drop', 'over']])
  assert.equal(Math.max(...r.back), 0)
})

test('by a clock: the small one waits on the wrong side of it, and then runs to the right one', () => {
  const r = run('show-downwind', field({ clock: { x: 60, y: 20 } }))
  assert.deepEqual(r.said, ['The wind carried them that way.'])
  assert.deepEqual(r.kinds, ['shake', 'say', 'told', 'say', 'shake', 'proud', 'over'])
  assert.ok(r.small.x > 100, 'in the end it stands where they come down')
})

test('at a bend of the real river: two leaves, the outer one wins, and nobody gets wet', () => {
  let y = 0
  for (let at = -200; at < 200 && !y; at += 10) if ([0, 10, 20, 30].every((d) => bendK(curl(at + d)) === 1)) y = at
  assert.ok(y, 'there is a full bend')
  const half = riverWidth(y),
    c = field({ bend: { x: river(y), y, half, k: 1, side: -1 } }, { hero: { x: river(y) - half - 50, y } }),
    r = run('show-outside', c, { river: true, wind: 0.5 })
  assert.equal(r.wet, false)
  const first = r.events.filter((e) => e.kind === 'drop').slice(0, 2) as (PassEvent & { kind: 'drop'; t: number })[]
  assert.deepEqual(first.map((e) => e.tag), ['show-outside:far:in', 'show-outside:near:out'])
  assert.ok(first[1].t - first[0].t < 0.1, 'they go together')
  assert.ok(Math.abs(first[0].at.x - (river(y) + LANE * half)) < 1e-9)
  assert.deepEqual(r.said, [known['show-outside'].line])
  assert.ok(r.kinds.includes('proud'))
})

test('a child who goes off has missed nothing: it ends at once, with nothing told', () => {
  const r = run('show-lee', field({ obstacle: TREE }), { hero: (t) => ({ x: -t * 104, y: 0 }) })
  assert.deepEqual(r.events.at(-1), { kind: 'over', told: false, t: r.sim })
  assert.ok(r.sim < 8 && !r.kinds.includes('say') && !r.kinds.includes('told'))
  // In the middle of the sentence that goes away too.
  const say = run('show-lee', field({ obstacle: TREE })).events.find((e) => e.kind === 'say')!.t,
    mid = run('show-lee', field({ obstacle: TREE }), { hero: (t) => ({ x: t > say + 1 ? 2000 : 0, y: 0 }) })
  assert.deepEqual(mid.kinds.slice(-4), ['say', 'told', 'say', 'over'])
  assert.deepEqual(mid.events.filter((e) => e.kind === 'say').map((e) => e.line).at(-1), '')
})

test('when thunder comes up they stop at once, and nobody stays by the tree', () => {
  const c = field({ obstacle: TREE }),
    small = freshShy({ x: 0, y: 0 }, OUT),
    p = freshPass('show-lee', c, small)!,
    w = { hero: c.hero, known: WORDS, facts: [], open: () => true, grip: () => 1 },
    kin = freshLife({ x: 9, y: 0 })
  assert.deepEqual(stepPass(p, kin, small, H, w), [])
  assert.deepEqual(stepPass(p, kin, small, H, { ...w, thunder: true }), [{ kind: 'over', told: false }])
  assert.deepEqual([stepPass(p, kin, small, H, w), endPass(p)], [[], []], 'over is over')
  // Taken off in the middle of the sentence, that goes too.
  Object.assign(p, { phase: 'talk', line: WORDS.line })
  assert.deepEqual(endPass(p), [{ kind: 'say', line: '' }, { kind: 'over', told: true }])
})

test('over the rock both seeds wait for a lull as long as the first of a show does', () => {
  const r = run('show-rise', field({ rock: { x: 60, y: 40 } }), { wind: 1.2, minute: JUNE, fair: true }),
    [grass, rock] = r.events.filter((e) => e.kind === 'drop'),
    down = r.facts.find((f) => f.kind === 'landed' && f.tag === 'show-rise:grass')!.t
  assert.ok(grass.t >= LULL)
  assert.ok(rock.t - down >= LULL && rock.t - down < LULL + 2)
  assert.deepEqual(r.said, [known['show-rise'].line], 'and there is time for all of it')
})

test('it waits for a fair moment but not for ever, and always comes to an end', () => {
  const r = run('show-lee', field({ obstacle: TREE }), { fair: true }),
    [a] = r.events.filter((e) => e.kind === 'drop')
  assert.ok(a.t >= LULL && a.t < LULL + 6)
  // If nothing is ever let go, or nobody says what became of it, nothing is known and nothing is said.
  for (const id of SHOW_IDS) {
    const c = id === 'show-lee' ? { obstacle: TREE } : id === 'show-rise' ? { rock: { x: 60, y: 40 } } : id === 'show-downwind' ? { clock: { x: 60, y: 20 } } : { bend: { x: 90, y: 0, half: 30, k: 1 } },
      q = run(id, field(c), { deaf: true })
    assert.deepEqual(q.said, [], id)
    assert.ok(q.p.phase === 'done' && q.sim <= PASS_MAX + AGAIN_MAX, id)
  }
})

test('whatever holds it up, it is over in a little more than a minute', () => {
  const c = field({ obstacle: TREE }),
    p = freshPass('show-lee', c, freshShy({ x: 0, y: 0 }, OUT))!,
    w = { hero: c.hero, known: WORDS, facts: [], open: () => true, grip: () => 1 }
  p.age = PASS_MAX - H * 1.5
  assert.deepEqual(stepPass(p, freshLife({ x: 9, y: 0 }), freshShy({ x: 0, y: 0 }, OUT), H, w), [])
  assert.deepEqual(stepPass(p, freshLife({ x: 9, y: 0 }), freshShy({ x: 0, y: 0 }, OUT), H, w), [{ kind: 'over', told: false }])
  assert.ok(PASS_MAX + AGAIN_MAX <= 90, 'within what the attention budget gives one thing')
})

test('the same passing twice is the same passing', () => {
  const go = () => {
    const r = run('show-lee', field({ obstacle: TREE }))
    return JSON.stringify([r.events, r.kin, r.small])
  }
  assert.equal(go(), go())
})
