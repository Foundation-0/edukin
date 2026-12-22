/** That the shell of the rock kin is an honest diary, and its rock behaves like rock. */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { STAGES, calmSense, kinPixels, newKin, senseOf, stepKin, type Act, type Intent, type Kin, type KinSense, type Stage } from '../src/kin/index'
import { BED_WORDS, DRY_WEEK, ROOM, WET_WEEK, bedOf, layBed, slipNow, type BedKind, type StoneOwn } from '../src/kin/beds'
import { shellOf, stone } from '../src/kin/families/stone'
import { valleyWorld } from '../src/kin/sense-valley'
import type { Shell } from '../src/kin/plans/shell'
import { TOUCH_K } from '../src/physics/surface'

const DT = 1 / 60
const HALF = Math.PI / 2
interface Rock {
  heat: { t: number[]; film: number[] }
  loose: BedKind
  wet: number
  frost: number
}
const rock = (k: Kin) => k.o as Rock
const body = (k: Kin) => k.p as Shell
function live(stage: Stage, secs: number, want: Partial<Intent> = {}, sense: KinSense | ((t: number) => KinSense) = calmSense(), own?: StoneOwn, see?: (k: Kin, t: number) => void) {
  const at = typeof sense === 'function' ? sense : () => sense
  const facing = typeof want.facing === 'number' ? want.facing : 0.8
  const k = newKin('stone', stage, 2, own, { facing }, at(0))
  for (let i = 0; i < secs * 60; i++) {
    stepKin(k, DT, { x: 0, y: 0, vx: 0, vy: 0, facing, ...want }, at(i * DT))
    see?.(k, i * DT)
  }
  return k
}
/** The colours of a kind of rock, as they are on the screen, without its line colour. */
function inks(k: Kin, kind: BedKind) {
  // The ramps are found by their middle colour.
  const mid: Record<BedKind, string> = { floor: '#988d9f', red: '#cb6847', sand: '#e2ae4c', lime: '#ddceac', mud: '#568a8f', leaf: '#6c5141' }
  const { words } = k.design.pal
  const word = (hex: string) => (0xff000000 | (parseInt(hex.slice(5, 7), 16) << 16) | (parseInt(hex.slice(3, 5), 16) << 8) | parseInt(hex.slice(1, 3), 16)) >>> 0
  const i = Array.from(words).findIndex((w) => w >>> 0 === word(mid[kind]))
  assert.ok(i > 0, `${kind}: its colour is in the palette`)
  // Two darker and two lighter ones belong to it.
  return new Set([i - 2, i - 1, i, i + 1, i + 2].map((j) => words[j] >>> 0))
}
function count(k: Kin, kind: BedKind) {
  const { px } = kinPixels(k, true)
  const own = inks(k, kind)
  let n = 0
  for (const c of px) if (own.has(c >>> 0)) n++
  return n
}
const bright = (k: Kin) => {
  const { px } = kinPixels(k, true)
  let sum = 0
  let n = 0
  for (const c of px) if (c >>> 24 > 200) (n++, (sum += (c & 255) + ((c >> 8) & 255) + ((c >> 16) & 255)))
  return sum / n / 3
}
const BEDS: StoneOwn = { beds: [{ kind: 'red' }, { kind: 'lime', buried: 'shell' }, { kind: 'mud' }, { kind: 'sand' }], slip: 4 }

test('stone: the oldest bed is at the bottom, on the old floor, and each new one goes on top', () => {
  for (const stage of STAGES) {
    for (const own of [undefined, BEDS, { beds: BEDS.beds }] as (StoneOwn | undefined)[]) {
      const list = shellOf(stage, own)
      assert.equal(list[0].kind, 'floor')
      assert.equal(list[0].u0, 0)
      for (const side of [-1, 1]) {
        // Up one side: every bed lies on the one before it, with no gap and none twice.
        const up = list.filter((r) => r.side === side || r.side === 0)
        for (let i = 1; i < up.length; i++) {
          assert.ok(Math.abs(up[i].u0 - up[i - 1].u1) < 1e-9 || (up[i].side === 0 && side > 0), `${stage}: a gap under ${up[i].kind}`)
          assert.ok(up[i].seed >= up[i - 1].seed, 'in the order in which they were laid')
        }
      }
      assert.ok(list[list.length - 1].top)
    }
  }
})

test('stone: a new bed changes nothing that lies under it', () => {
  const s = { rainWeek: 40, season: 'spring' as const, minute: 1234.5 }
  const before = shellOf('grown', BEDS)
  const own = layBed(BEDS, s, ROOM.grown)
  assert.equal(BEDS.beds.length, 4, 'the old list is as it was')
  assert.deepEqual(own.beds.slice(0, 4), BEDS.beds)
  assert.deepEqual(own.beds[4], { kind: 'mud', minute: 1234 })
  const after = shellOf('grown', own)
  before.forEach((r, i) => {
    assert.deepEqual([after[i].kind, after[i].u0, after[i].u1, after[i].side, after[i].buried], [r.kind, r.u0, r.u1, r.side, r.buried])
    assert.deepEqual(after[i].at, r.at, 'nor its shape')
  })
  // It does not hold more than it has room for, and says so by giving the same list back.
  let full = own
  for (let i = 0; i < 9; i++) full = layBed(full, s, ROOM.grown)
  assert.equal(full.beds.length, ROOM.grown)
  assert.equal(layBed(full, s, ROOM.grown), full)
})

test('stone: the crack cuts what was there when it slipped, by the same step, and nothing that is younger', () => {
  const own: StoneOwn = { beds: [...BEDS.beds, { kind: 'mud' }, { kind: 'lime' }], slip: 4 }
  const list = shellOf('grown', own)
  const low = list.filter((r) => r.side < 0 && !r.fill)
  const high = list.filter((r) => r.side > 0)
  assert.equal(low.length, 5, 'the floor and four beds')
  assert.equal(high.length, 5)
  const steps = low.map((r, i) => high[i].u1 - r.u1)
  for (const s of steps) assert.ok(s > 3 && Math.abs(s - steps[0]) < 1e-9, 'all by the same step, a step one can see')
  const young = list.filter((r) => r.side === 0)
  assert.deepEqual(young.map((r) => r.kind), ['mud', 'lime'])
  // The first one after the slip has filled the low side, and is level above.
  const fill = list.find((r) => r.fill)
  assert.ok(fill && fill.kind === 'mud' && Math.abs(fill.u1 - high[4].u1) < 1e-9 && fill.u1 === young[0].u0)
  // It slips once.
  const once = slipNow({ beds: BEDS.beds.slice(0, 2) })
  assert.equal(once.slip, 2)
  assert.equal(slipNow(layBed(once, { rainWeek: 1, season: 'summer', minute: 0 }, 5)).slip, 2)
  assert.ok(shellOf('young', { beds: BEDS.beds }).every((r) => r.side === 0), 'no slip, no crack')
})

test('stone: what is buried stays in its bed', () => {
  let own: StoneOwn = { beds: [{ kind: 'sand' }] }
  own = layBed(own, { rainWeek: 18, season: 'spring', minute: 5 }, 7, 'shell')
  const home = shellOf('grown', own).filter((r) => r.buried)
  own = layBed(slipNow(layBed(own, { rainWeek: 30, season: 'spring', minute: 9 }, 7)), { rainWeek: 2, season: 'spring', minute: 12 }, 7)
  const now = shellOf('grown', own).filter((r) => r.buried)
  assert.ok(home.length === 1 && home[0].kind === 'lime')
  assert.ok(now.length === 2 && now.every((r) => r.kind === 'lime' && r.seed === home[0].seed), 'in both halves of the bed that the crack cut')
})

test('stone: a bed is what the weather of its week really brought', () => {
  assert.equal(bedOf({ rainWeek: DRY_WEEK - 1, season: 'spring' }), 'sand')
  assert.equal(bedOf({ rainWeek: DRY_WEEK - 1, season: 'summer' }), 'red')
  assert.equal(bedOf({ rainWeek: WET_WEEK + 1, season: 'winter' }), 'mud')
  assert.equal(bedOf({ rainWeek: 18, season: 'spring' }), 'lime')
  assert.equal(bedOf({ rainWeek: 18, season: 'autumn' }), 'leaf')
  // Three years of the real almanac of the valley: every kind comes, none is nearly all, and mud never from a dry week.
  const seen: Partial<Record<BedKind, number[]>> = {}
  for (let day = 7; day < 7 + 3 * 365; day += 5) {
    const s = senseOf(valleyWorld(7, { minute: day * 1440 + 600, sim: 0 }), { x: 40, y: 60 })
    const kind = bedOf(s)
    ;(seen[kind] ??= []).push(s.rainWeek)
  }
  const all = Object.values(seen).reduce((a, l) => a + l.length, 0)
  for (const kind of ['red', 'sand', 'lime', 'mud', 'leaf'] as BedKind[]) {
    const n = seen[kind]?.length ?? 0
    assert.ok(n > all * 0.03 && n < all * 0.6, `${kind}: ${n} of ${all}`)
  }
  assert.ok(Math.min(...seen.mud!) > Math.max(...seen.sand!, ...seen.red!), 'every mud week had more rain than any sand week')
  for (const line of Object.values(BED_WORDS)) assert.match(line, /^[A-Z][^\u2013\u2014]+\.$/)
})

test('stone: the picture shows the beds, one above the other, each at least three pixels high', () => {
  for (const stage of ['young', 'grown'] as Stage[]) {
    const k = live(stage, 1, { facing: 0 }, calmSense())
    k.blink = 0
    const p = kinPixels(k, true)
    // A line down its rump, away from its head: the colours come in the order of the diary.
    const x = p.ox - (stage === 'grown' ? 12 : 10)
    const own = shellOf(stage).filter((r) => r.side <= 0 && !r.fill)
    const found: { kind: BedKind; n: number }[] = []
    const sets = own.map((r) => [r.kind, inks(k, r.kind)] as const)
    for (let y = p.h - 1; y >= 0; y--) {
      const c = p.px[y * p.w + x] >>> 0
      const last = found[found.length - 1]
      const at = own.findIndex((r) => r.kind === last?.kind)
      // Some pale and dark ones are alike: what lies next has the say.
      const hit = [at, at + 1].filter((i) => i >= 0 && i < sets.length && sets[i][1].has(c))
      if (!hit.length) continue
      if (last && hit[0] === at) last.n++
      else found.push({ kind: sets[hit[0]][0], n: 1 })
    }
    assert.deepEqual(found.map((f) => f.kind), own.map((r) => r.kind), stage)
    for (const f of found) assert.ok(f.n >= 3, `${stage}: ${f.kind} is ${f.n} px high`)
  }
})

test('stone: the outline alone steps in and out, and has the step of the slip', () => {
  const edge = (own: StoneOwn) => {
    const { px, w, h, ox } = kinPixels(live('young', 1, { facing: Math.PI }, calmSense(), own), true)
    // Down its back, from the top: how far it stands out. And along its top: how high.
    const back: number[] = []
    for (let y = 0; y < h; y++) {
      let x = w - 1
      while (x > ox && !px[y * w + x]) x--
      if (x > ox) back.push(x - ox)
    }
    // The top is where solid rock begins, three wide and four deep: a seedling is not rock.
    const solid = (x: number, y: number) => {
      for (let j = 0; j < 4; j++) for (let i = -1; i < 2; i++) if (!px[(y + j) * w + x + i]) return false
      return true
    }
    const top: number[] = []
    for (let x = ox - 5; x < ox + 10; x++) {
      let y = 0
      while (y < h - 4 && !solid(x, y)) y++
      top.push(y)
    }
    return { back, top }
  }
  const { back, top } = edge(BEDS)
  let inward = 0
  for (let i = 1; i < back.length * 0.7; i++) if (back[i] < back[i - 1]) inward++
  assert.ok(inward >= 2, `under each hard bed the outline goes in: ${inward} times`)
  const step = Math.max(...top) - Math.min(...top)
  const flat = edge({ beds: BEDS.beds }).top
  assert.ok(step >= 3 && step > Math.max(...flat) - Math.min(...flat) + 1, `the slip is a step of ${step} px in the top, and without it there are ${Math.max(...flat) - Math.min(...flat)}`)
})

test('stone: from the front too the outline has steps on both sides, a wall and a ledge for the hard beds', () => {
  for (const stage of ['young', 'grown'] as Stage[]) {
    const { px, w, h, ox } = kinPixels(live(stage, 1, { facing: HALF }), true)
    for (const side of [-1, 1]) {
      const out: number[] = []
      for (let y = 0; y < h * 0.7; y++) {
        let n = side < 0 ? ox : w - 1 - ox
        while (n > 0 && !px[y * w + ox + side * n]) n--
        if (n > 0) out.push(n)
      }
      // A wall is three rows or more that stand equally far out. Each lower one stands farther out.
      const walls = new Set<number>()
      for (let i = 2; i < out.length; i++) if (out[i] === out[i - 1] && out[i] === out[i - 2]) walls.add(out[i])
      assert.ok(walls.size >= 3, `${stage}: ${walls.size} walls on side ${side}`)
    }
  }
})

test('stone: what lies loose on its back tells of the last seven days, not of today', () => {
  const dry = live('young', 1, { facing: HALF }, calmSense({ rainWeek: 5, season: 'spring' }), BEDS)
  const wet = live('young', 1, { facing: HALF }, calmSense({ rainWeek: 40, season: 'spring' }), BEDS)
  assert.equal(rock(dry).loose, 'sand')
  assert.equal(rock(wet).loose, 'mud')
  assert.ok(count(wet, 'mud') > count(dry, 'mud') + 8, 'one can see it')
  const rains = live('young', 1, { facing: HALF, soak: 1 }, calmSense({ rainWeek: 5, season: 'spring' }), BEDS)
  assert.equal(rock(rains).loose, 'sand', 'one shower makes no mud week')
})

test('stone: its rock is slow to warm and slow to cool', () => {
  const day = (c: number) => calmSense({ airC: c, dewPointC: c - 12, ground: { surfaceC: c }, sun: { lit: 0, beam: 0 } })
  for (const stage of STAGES) {
    // One hour of the valley clock (a minute there is a second here) after a jump of 14 degrees.
    const k = live(stage, 60, {}, (t) => (t === 0 ? day(10) : day(24)))
    const [, inside, crust] = rock(k).heat.t
    assert.ok(inside < crust && crust < 17 && inside < 13, `inside ${inside.toFixed(1)}, crust ${crust.toFixed(1)}`)
    assert.ok(crust > 10.5, 'but it does warm')
    const down = live(stage, 60, {}, (t) => (t === 0 ? day(24) : day(10)))
    assert.ok(rock(down).heat.t[1] > 20, 'and is warm long after the air is not')
  }
})

test('stone: rain and dew darken the rock, and there is frost only where it freezes', () => {
  const night = (c: number) => calmSense({ airC: c, dewPointC: c - 0.2, humidity: 99, rate: 10, wind: () => ({ x: 0.3, y: 0 }), ground: { kind: 'grass', bed: 'soil', surfaceC: c, touchK: TOUCH_K.grass }, sun: { height: -20, lit: 0, beam: 0, day: 0 } })
  const cold = live('young', 60, { mood: 'shut' }, night(-4), BEDS)
  assert.ok(rock(cold).frost > 0.5 && rock(cold).wet === 0, `frost ${rock(cold).frost}`)
  const mild = live('young', 60, { mood: 'shut' }, night(6), BEDS)
  assert.equal(rock(mild).frost, 0)
  const dry = live('young', 60, { mood: 'shut' }, calmSense({ airC: -4, dewPointC: -14, humidity: 45, ground: { surfaceC: -4 } }), BEDS)
  assert.equal(rock(dry).frost, 0, 'dry air brings no frost, however cold')
  assert.ok(bright(cold) > bright(dry) + 2, 'frost is white')
  const rain = live('young', 2, { soak: 1 }, calmSense(), BEDS)
  assert.ok(bright(rain) < bright(live('young', 2, {}, calmSense(), BEDS)) - 3, 'wet rock is darker')
})

test('stone: asleep it is a rock: no legs, its eyes shut, its chin on the ground, and it breathes', () => {
  for (const stage of STAGES)
    for (const facing of [0, 0.8, HALF, 2.4, Math.PI, -HALF]) {
      const k = live(stage, 4, { act: 'sleep', facing })
      assert.ok(body(k).tuck.x > 0.95)
      // The shell goes up and down on its breath; its chin stays where it is.
      const rise: number[] = []
      const chin: number[] = []
      for (let i = 0; i < 360; i++) {
        stepKin(k, DT, { x: 0, y: 0, vx: 0, vy: 0, act: 'sleep' }, calmSense())
        rise.push(k.frames.shell.o[1])
        chin.push(k.frames.head.o[1])
      }
      assert.ok(Math.max(...rise) - Math.min(...rise) >= 1, `${stage}: one sees it breathe`)
      assert.ok(Math.max(...chin) - Math.min(...chin) <= 1, `${stage}: its head lies still`)
      const s = live(stage, 1, { facing })
      const box = (q: Kin) => {
        const { px, w, h } = kinPixels(q, true)
        let n = 0
        let y0 = h
        let y1 = 0
        for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[y * w + x]) (n++, (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y)))
        return { n, high: y1 - y0 }
      }
      assert.ok(box(k).high < box(s).high, `${stage}: it lies down`)
      // The violet of its eyes is nowhere.
      const violet = (q: Kin) => kinPixels(q, true).px.reduce((a, c) => a + ((c >>> 0 & 0xffffff) === 0x983a5a ? 1 : 0), 0)
      assert.equal(violet(k), 0, 'no eyes')
      if (Math.abs(facing - HALF) < 1) assert.ok(violet(s) > 0, 'and awake there are')
    }
})

test('stone: left alone it plays rock, sneezes and is found out; and it stops at once when it is wanted', () => {
  for (const stage of STAGES) {
    const { bored } = (newKin('stone', stage, 1).p as Shell).build
    let hidden = false
    let sneezed = 0
    let laughed = 0
    let first = 0
    const k = live(stage, bored + 12, {}, calmSense(), undefined, (q, t) => {
      const p = body(q)
      if (p.joke > 0 && !first) first = t
      if (p.tuck.x > 0.95) hidden = true
      if (hidden && p.thump >= 2) sneezed++
      if (sneezed && q.face.glad > 0) laughed++
    })
    assert.ok(first > bored - 3, 'not before it is bored')
    assert.ok(hidden && sneezed === 1 && laughed > 30, `${stage}: hides ${hidden}, sneezes ${sneezed}, laughs ${laughed}`)
    assert.equal(body(k).joke, 0, 'then it is over')
    // Somebody comes in the middle of it.
    const q = live(stage, bored + 1.5, {})
    assert.ok(body(q).joke > 0)
    for (let i = 0; i < 40; i++) stepKin(q, DT, { x: 0, y: 0, vx: 0, vy: 0, act: 'ask' as Act }, calmSense())
    assert.ok(body(q).joke === 0 && body(q).tuck.x < 0.1)
    // With less motion there is no joke at all.
    const still = live(stage, bored + 4, { still: true })
    assert.equal(body(still).joke, 0)
  }
})

test('stone: the shell settles with each step, and is low and level at a run', () => {
  const run = (v: number) => {
    const k = newKin('stone', 'grown', 2, undefined, { facing: 0 })
    const rise: number[] = []
    const roll: number[] = []
    let x = 0
    for (let i = 0; i < 240; i++) {
      x += v * DT
      stepKin(k, DT, { x, y: 0, vx: v, vy: 0 }, calmSense())
      if (i > 120) (rise.push(body(k).rise.x + body(k).bob.x), roll.push(body(k).roll.x))
    }
    return { rise: rise.reduce((a, b) => a + b) / rise.length, roll: Math.max(...roll) - Math.min(...roll) }
  }
  const walk = run(34)
  const fast = run(165)
  assert.ok(fast.rise < walk.rise - 1.2, `it runs low: ${fast.rise.toFixed(1)} against ${walk.rise.toFixed(1)}`)
  assert.ok(walk.roll > fast.roll * 2, `it waddles: ${walk.roll.toFixed(2)} against ${fast.roll.toFixed(2)}`)
})

test('stone: its cap is a chip of the two beds at the foot of its own shell, whatever they are', () => {
  // From the front, with one bed of each kind of its own: what is under its brow and over it.
  const red = live('grown', 1, { facing: HALF }, calmSense(), { beds: [{ kind: 'red' }, { kind: 'lime' }] })
  const mud = live('grown', 1, { facing: HALF }, calmSense(), { beds: [{ kind: 'mud' }, { kind: 'lime' }] })
  assert.ok(count(red, 'red') > 30 && count(red, 'mud') === 0)
  assert.ok(count(mud, 'mud') > 30 && count(mud, 'red') === 0, 'no red cap for one that has no red bed')
})

test('stone: the book says no more than what is so', () => {
  const says = (re: RegExp) => assert.ok(stone.late.some((l) => re.test(l)), String(re))
  says(/laid in one day.*thousands of years/)
  says(/only if nothing has turned/)
  // The words for what lies loose, against the rule itself, for every season.
  says(/sand if they were dry, mud if they were very wet\. In between it is pale lime, or leaf soil in autumn/)
  for (const season of ['spring', 'summer', 'autumn', 'winter'] as const) {
    assert.match(bedOf({ rainWeek: 1, season }), /sand|red/)
    assert.equal(bedOf({ rainWeek: 60, season }), 'mud')
    assert.equal(bedOf({ rainWeek: 18, season }), season === 'autumn' ? 'leaf' : 'lime')
  }
  assert.match(BED_WORDS.red, /sand/i)
})

test('stone: in the evening a moth comes to the shell only while the rock is warmer than the air', () => {
  const evening = (airC: number, rock = airC) => calmSense({ hour: 21, airC, dewPointC: airC - 9, humidity: 55, ground: { surfaceC: rock }, sun: { height: -8, lit: 0, beam: 0, day: 0 } })
  const moth = (k: Kin) => (k.o as { moth: number }).moth
  // It was a warm day, and now the air has cooled.
  const warm = live('young', 12, {}, (t) => (t === 0 ? evening(24) : evening(15)), BEDS)
  assert.ok(rock(warm).heat.t[2] > 17.5 && moth(warm) === 1, 'it sits there')
  const calm = live('young', 12, {}, evening(15), BEDS)
  assert.equal(moth(calm), 0, 'a shell as cool as the air has none')
  assert.ok(kinPixels(warm, true).px.some((c, i) => c !== kinPixels(calm, true).px[i]), 'and one can see it')
  // It is the rock that it comes for: by day, or when the rock has cooled, it is gone.
  const later = live('young', 400, { still: true }, (t) => (t === 0 ? evening(24) : evening(15)), BEDS)
  assert.ok(rock(later).heat.t[2] < 17.5 && moth(later) === 0)
})

test('stone: the crack opens on crystals when it is glad, and is shut else; larger ones when it is grown', () => {
  const violet = (k: Kin) => {
    const { words } = k.design.pal
    const own = new Set(['#8a62cc', '#b890f0', '#dfc8ff'].map((h) => words[k.design.pal.hex.indexOf(h)] >>> 0))
    return kinPixels(k, true).px.reduce((a, c) => a + (own.has(c >>> 0) ? 1 : 0), 0)
  }
  const most: number[] = []
  for (const stage of ['young', 'grown'] as Stage[]) {
    let open = 0
    live(stage, 5.4, { act: 'glad', facing: 0.4 }, calmSense(), undefined, (k) => (open = Math.max(open, violet(k))))
    const shut = violet(live(stage, 1, { facing: 0.2 }))
    assert.ok(shut > 0 && shut < 14, `${stage}: a glint, ${shut} px`)
    assert.ok(open > shut + 20, `${stage}: a small cave, ${open} px`)
    // With less motion it simply stands open.
    assert.ok(violet(live(stage, 2, { act: 'glad', facing: 0.2, still: true })) > shut + 15)
    most.push(open)
  }
  assert.ok(most[1] > most[0] * 1.3, `${most[0]} px young, ${most[1]} px grown`)
})

test('stone: left to itself it turns its flank to us, where the beds can be read, and never when it is told where to look', () => {
  const free = live('young', 9, { facing: undefined }, calmSense())
  const k = newKin('stone', 'young', 2, undefined, { facing: HALF }, calmSense())
  for (let i = 0; i < 9 * 60; i++) stepKin(k, DT, { x: 0, y: 0, vx: 0, vy: 0 }, calmSense())
  assert.ok(Math.abs(Math.cos(k.yaw)) > 0.85, `it stands at ${k.yaw.toFixed(2)}`)
  const told = live('young', 9, { facing: HALF })
  assert.ok(free && Math.abs(told.yaw - HALF) < 0.05)
})
