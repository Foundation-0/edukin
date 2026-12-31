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
  // It goes by the budget of the rocks of the valley (src/kin/touch.ts). `c`: the air and the rocks at one place.
  const day = (c: number) => calmSense({ airC: c, dewPointC: c - 12, ground: { surfaceC: c, rockC: c, rockWas: c }, sun: { lit: 0, beam: 0, flat: 0 } })
  for (const stage of STAGES) {
    // One hour of the valley clock (a minute there is a second here) after it was carried to a place 14 degrees warmer.
    const k = live(stage, 60, {}, (t) => (t === 0 ? day(10) : day(24)))
    const [crust] = rock(k).heat.t
    assert.ok(crust < 17.5, `it is slow: ${crust.toFixed(1)}`)
    assert.ok(crust > 12, 'but it does warm')
    const down = live(stage, 60, {}, (t) => (t === 0 ? day(24) : day(10)))
    assert.ok(rock(down).heat.t[0] > 16.5, `and is warm long after the air is not: ${rock(down).heat.t[0].toFixed(1)}`)
  }
})

test('stone: rain and dew darken the rock, and there is frost only where it freezes', () => {
  const night = (c: number) => calmSense({ airC: c, dewPointC: c - 0.2, humidity: 99, rate: 10, wind: () => ({ x: 0.3, y: 0 }), ground: { kind: 'grass', bed: 'soil', surfaceC: c, touchK: TOUCH_K.grass, rockC: c - 2, rockWas: c - 2 }, sun: { height: -20, lit: 0, beam: 0, day: 0 } })
  const cold = live('young', 60, { mood: 'shut' }, night(-4), BEDS)
  assert.ok(rock(cold).frost > 0.5 && rock(cold).wet === 0, `frost ${rock(cold).frost}`)
  const mild = live('young', 60, { mood: 'shut' }, night(6), BEDS)
  assert.equal(rock(mild).frost, 0)
  const dry = live('young', 60, { mood: 'shut' }, calmSense({ airC: -4, dewPointC: -14, humidity: 45, ground: { surfaceC: -4, rockC: -4, rockWas: -4 } }), BEDS)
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
  const evening = (airC: number, rockC: number) => calmSense({ hour: 21, airC, dewPointC: airC - 9, humidity: 55, ground: { surfaceC: airC, rockC, rockWas: rockC }, sun: { height: -8, lit: 0, beam: 0, flat: 0, day: 0 } })
  const moth = (k: Kin) => (k.o as { moth: number }).moth
  const warm = live('young', 12, {}, evening(15, 18), BEDS)
  assert.ok(rock(warm).heat.t[0] > 17.5 && moth(warm) === 1, 'it sits there')
  const calm = live('young', 12, {}, evening(15, 15), BEDS)
  assert.equal(moth(calm), 0, 'a shell as cool as the air has none')
  assert.ok(kinPixels(warm, true).px.some((c, i) => c !== kinPixels(calm, true).px[i]), 'and one can see it')
  // It is the rock that it comes for: by day, or when the rock has cooled, it is gone.
  const later = live('young', 400, { still: true }, (t) => (t === 0 ? evening(15, 18) : evening(15, 15)), BEDS)
  assert.ok(rock(later).heat.t[0] < 15.5 && moth(later) === 0)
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

/** Lives in the valley through some hours, a call every two game minutes. `rock`: more on what it senses. */
function lives(stage: Stage, day: number, from: number, hours: number, at: { x: number; y: number }, see: (k: Kin, s: KinSense) => void) {
  const clock = { minute: day * 1440 + from * 60, sim: 0 }
  const world = valleyWorld(7, clock)
  const k = newKin('stone', stage, 2, undefined, { facing: 0 }, senseOf(world, at))
  for (let t = 2; t <= hours * 60; t += 2) {
    clock.minute = day * 1440 + from * 60 + t
    clock.sim = t * 60
    const s = { ...senseOf(world, at), rate: 15 }
    for (let i = 0; i < 8; i++) stepKin(k, DT, { x: 0, y: 0, vx: 0, vy: 0, facing: 0, still: true }, s)
    see(k, s)
  }
}
const mothOf = (k: Kin) => (k.o as { moth: number }).moth

test('stone: its shell and the rocks of the valley never disagree: the moth sits at dusk, when real rock is warmer than the air', () => {
  let came = 0
  let dusks = 0
  let far = 0
  for (const day of [100, 128, 150, 172, 190, 205, 230, 250, 270, 285]) {
    let sat = false
    dusks++
    lives('young', day, 12, 12, { x: -100, y: 40 }, (k, s) => {
      const [t] = rock(k).heat.t
      far = Math.max(far, Math.abs(t - s.ground.rockC))
      if (mothOf(k) < 0.5) return
      sat = true
      assert.ok(s.ground.rockC > s.airC, `day ${day} at ${s.hour.toFixed(1)}: it sits on warm rock, and the lens says ${s.ground.rockC.toFixed(1)} in air of ${s.airC.toFixed(1)}`)
      assert.ok(s.sun.day < 0.75 && s.hour > 14, `at dusk, not at ${s.hour.toFixed(1)}`)
    })
    if (sat) came++
  }
  console.log(`# the moth came on ${came} of ${dusks} evenings; shell and rocks at most ${far.toFixed(1)} C apart`)
  assert.ok(far < 2.5, `${far.toFixed(1)} C`)
  assert.ok(came >= 4, `only on ${came} of ${dusks}`)
})

test('stone: cloud and shade are counted once: it warms as the open rock does, by day and under cloud', () => {
  // Two noons that differ only in the light. The world has worked out how warm rock is in each: the shell says the same.
  for (const [lit, rockC] of [[1, 34], [0.4, 27], [0, 21]] as const) {
    const s = calmSense({ airC: 20, ground: { rockC, rockWas: rockC }, sun: { lit, beam: 900 * lit, flat: 700 * lit }, rate: 30 })
    const k = live('young', 20, {}, (t) => (t === 0 ? calmSense({ airC: 20, ground: { rockC: 20, rockWas: 20 } }) : s))
    assert.ok(Math.abs(rock(k).heat.t[0] - rockC) < 0.5, `light ${lit}: the shell ${rock(k).heat.t[0].toFixed(1)}, the rocks ${rockC}`)
  }
})

test('stone: warmer rock never gives a cooler shell, more rain never a lighter one, and a river cools it', () => {
  let last = -1e9
  for (const rockC of [0, 8, 15, 22, 30]) {
    const [t] = rock(live('small', 5, {}, calmSense({ airC: 15, ground: { rockC, rockWas: rockC } }))).heat.t
    assert.ok(t >= last)
    last = t
  }
  let light = 1e9
  for (const soak of [0, 0.3, 0.6, 1]) {
    const now = bright(live('grown', 1, { soak, facing: 0.4 }, calmSense(), BEDS))
    assert.ok(now <= light + 0.01, `soaked ${soak}: ${now.toFixed(1)}, less wet it was ${light.toFixed(1)}`)
    light = now
  }
  const hot = { airC: 25, rate: 10, ground: { rockC: 34, rockWas: 34 } }
  const dry = live('young', 10, {}, calmSense(hot))
  const wet = live('young', 10, {}, calmSense({ ...hot, water: { depth: 2, tempC: 12 } } as Partial<KinSense>))
  assert.ok(rock(wet).heat.t[0] < rock(dry).heat.t[0] - 2, `${rock(wet).heat.t[0].toFixed(1)} in the river, ${rock(dry).heat.t[0].toFixed(1)} beside it`)
})

test('stone: one more bed never makes it lower, and an old hill is plainly taller in black alone', () => {
  const tall = (n: number) => {
    const k = live('grown', 1, { facing: 0 }, calmSense(), { beds: Array.from({ length: n }, (_, i) => ({ kind: (['red', 'lime', 'mud', 'sand', 'leaf', 'lime', 'sand'] as BedKind[])[i] })) })
    const { px, w, h, oy } = kinPixels(k, true)
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[y * w + x]) return oy - y
    return 0
  }
  let last = 0
  const all: number[] = []
  for (let n = 1; n <= ROOM.grown; n++) {
    const now = tall(n)
    assert.ok(now >= last, `${n} beds: ${now} px, and it was ${last}`)
    all.push((last = now))
  }
  assert.ok(all[all.length - 1] > all[0] + 14, all.join())
})

test('stone: on the grown one too one can see what this week brought: its grass leaves the front bare', () => {
  for (const facing of [0.4, HALF, 2.7]) {
    const see = (rainWeek: number, kind: BedKind) => count(live('grown', 1, { facing }, calmSense({ rainWeek, season: 'spring' }), { beds: [{ kind: 'red' }, { kind: 'lime' }, { kind: 'leaf' }] }), kind)
    assert.ok(see(40, 'mud') > 20, `facing ${facing.toFixed(1)}: ${see(40, 'mud')} px of mud after a wet week`)
    assert.ok(see(5, 'sand') > 20, `${see(5, 'sand')} px of sand after a dry one`)
  }
})

// ---- how it is held ----

const face = (k: Kin) => {
  const { fur, muzzle } = { fur: ['#b98560', '#dcb084', '#f3d8ae'], muzzle: ['#e6cfb0', '#f6e8cf', '#fdf4e2'] }
  const { words, hex } = k.design.pal as unknown as { words: Uint32Array; hex: string[] }
  const own = new Set([...fur, ...muzzle].map((h) => words[hex.indexOf(h)] >>> 0))
  const { px, w, ox, oy } = kinPixels(k, true)
  const { o, F } = k.frames.head
  const wide = k.stage === 'small' ? 6 : k.stage === 'young' ? 8 : 10
  let n = 0
  // Its face, on the side that looks away from the shell, under the brow.
  for (let y = Math.round(o[1]) - 1; y < o[1] + wide * 0.8; y++) for (let x = 0; x <= wide; x++) if (own.has(px[(y + oy) * w + Math.round(o[0]) + ox + (F[0] > 0 ? x : -x)] >>> 0)) n++
  return n
}
test('stone: asleep its face lies out in the light on either side, with its lids drawn', () => {
  for (const stage of STAGES) {
    const [right, left] = [0.4, Math.PI - 0.4].map((facing) => live(stage, 5, { act: 'sleep', mood: 'shut', facing }))
    assert.ok(right.frames.head.F[0] > 0 && left.frames.head.F[0] < 0)
    const [r, l] = [face(right), face(left)]
    const least = { small: 12, young: 26, grown: 44 }[stage]
    assert.ok(r >= least && l >= least, `${stage}: ${r} light px of face to the right, ${l} to the left`)
    for (const k of [right, left]) {
      const { seen } = k.o as { seen: { x: number; y: number; w: number; h: number }[] }
      assert.ok(seen.length > 0, `${stage}: a shut eye is seen`)
      // The lid is a dark line in the light of its face.
      const { px, w, ox, oy } = kinPixels(k, true)
      const ink = k.design.pal.words[k.design.pal.hex.indexOf('#241c2c')] >>> 0
      let line = 0
      for (const e of seen) for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) if (px[(y + oy) * w + x + ox] >>> 0 === ink) line++
      assert.ok(line >= 2, `${stage}: ${line} px of lid`)
    }
  }
})

test('stone: in the joke both eyes peep out from under the rim, not a dark lump', () => {
  for (const stage of ['young', 'grown'] as Stage[])
    for (const facing of [0.3, HALF]) {
      let violet = 0
      let away = 0
      let light = 0
      live(stage, 22, { facing }, calmSense(), undefined, (k) => {
        const p = body(k)
        if (p.joke < 4.05 || p.joke > 5.2) return
        if (k.frames.head.F[2] < -0.1) away++
        if (p.joke < 4.75) return
        const { words, hex } = k.design.pal as unknown as { words: Uint32Array; hex: string[] }
        const own = words[hex.indexOf('#5a3a98')] >>> 0
        light = Math.max(light, face(k))
        violet = Math.max(violet, kinPixels(k, true).px.reduce((a, c) => a + (c >>> 0 === own ? 1 : 0), 0))
      })
      assert.ok(violet >= 3, `${stage} facing ${facing.toFixed(1)}: ${violet} px of its eyes`)
      assert.equal(away, 0, `${stage} facing ${facing.toFixed(1)}: for ${away} steps it shows us only the back of its head`)
      assert.ok(light >= (stage === 'young' ? 24 : 28), `${stage} facing ${facing.toFixed(1)}: only ${light} light px of its face`)
    }
})

test('stone: glad, seen from the front, it rears up with both paws beside its face, and its shell lands after them', () => {
  for (const stage of STAGES) {
    let paws = 0
    let hind = 0
    let down = -1
    let low = -1
    let bob = 0
    let shook = false
    live(stage, 1.45, { act: 'glad', facing: HALF }, calmSense(), undefined, (k, t) => {
      const p = body(k)
      const i = Math.round(t * 60)
      if (t < 0.46) {
        paws = Math.max(paws, Math.min(p.feet[1].h, p.feet[3].h))
        hind = Math.max(hind, t > 0.2 ? Math.max(p.feet[0].h, p.feet[2].h) : 0)
      }
      if (p.thump === 1 && down < 0) down = i
      if (down >= 0 && low < 0 && p.bob.v < -20) low = i
      if ((k.o as { rattle: number }).rattle > 0) shook = true
      bob = Math.min(bob, p.bob.x)
    })
    assert.ok(paws >= 3, `${stage}: its paws leave the ground by ${paws.toFixed(1)} px`)
    assert.ok(hind < 1, `${stage}: it stands on its hind feet: ${hind.toFixed(1)}`)
    assert.ok(down > 0 && low > down && low <= down + 6, `${stage}: paws at step ${down}, shell at ${low}`)
    assert.ok(bob < -0.4 && shook, `${stage}: the shell gives by ${bob.toFixed(1)} px and its highest bed rattles`)
  }
  // And one can see it: the paws are drawn beside its cheeks, well over the hind feet.
  const k = live('grown', 0.4, { act: 'glad', facing: HALF })
  const claw = k.design.pal.words[k.design.pal.hex.indexOf('#f6e6c8')] >>> 0
  const { px, w, h } = kinPixels(k, true)
  const rows = new Set<number>()
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[y * w + x] >>> 0 === claw) rows.add(y)
  assert.ok(Math.max(...rows) - Math.min(...rows) >= 3, `claws on rows ${[...rows]}`)
})

test('stone: its cap is a broken chip: a crack, a step, and no even band of granite round its brow', () => {
  for (const stage of ['young', 'grown'] as Stage[])
    for (const facing of [0, 0.6, HALF, 2.5, Math.PI]) {
      const k = live(stage, 1, { facing }, calmSense(), { beds: [{ kind: 'red' }, { kind: 'mud' }] })
      const { px, w, ox, oy } = kinPixels(k, true)
      const grey = inks(k, 'floor')
      const red = inks(k, 'red')
      const { o } = k.frames.head
      const [hl, hu] = stage === 'young' ? [9.4, 7.6] : [11.4, 9.2]
      // Down each column over its brow: how thick the granite is.
      const thick: number[] = []
      let crown = 0
      for (let x = Math.round(o[0] - hl * 0.7); x <= o[0] + hl * 0.7; x++) {
        let n = 0
        for (let y = Math.round(o[1] - hu * 1.5); y < o[1] - hu * 0.1; y++) {
          const c = px[(y + oy) * w + x + ox] >>> 0
          if (grey.has(c)) n++
          if (red.has(c)) crown++
        }
        thick.push(n)
      }
      assert.ok(crown > 14, `${stage} facing ${facing.toFixed(1)}: ${crown} px of the first bed`)
      const most = Math.max(...thick)
      const bare = thick.filter((n) => n <= most / 2).length
      assert.ok(bare >= thick.length * 0.25, `${stage} facing ${facing.toFixed(1)}: an even band: ${thick.join('')}`)
    }
})

test('stone: aslant too its cap is a slab with a flat top, a step where it broke, and granite only under single corners', () => {
  for (const stage of ['young', 'grown'] as Stage[])
    for (const facing of [0, 0.4, 0.7, 1.1, HALF, 2.1, 2.6, Math.PI]) {
      const k = live(stage, 1, { facing }, calmSense(), { beds: [{ kind: 'red' }, { kind: 'mud' }] })
      const { px, w, ox, oy } = kinPixels(k, true)
      const grey = inks(k, 'floor')
      const red = inks(k, 'red')
      const { o } = k.frames.head
      const [hl, hu] = stage === 'young' ? [9.4, 7.6] : [11.4, 9.2]
      const top: number[] = []
      const brow: boolean[] = []
      for (let x = Math.round(o[0] - hl); x <= o[0] + hl; x++) {
        let first = 99
        let stone = false
        for (let y = Math.round(o[1] - hu * 2); y < o[1] - hu * 0.1; y++) {
          const c = px[(y + oy) * w + x + ox] >>> 0
          if (red.has(c)) first = Math.min(first, y)
          if (grey.has(c) && y > o[1] - hu * 1.2) stone = true
        }
        if (first === 99) continue
        top.push(first)
        brow.push(stone)
      }
      const what = `${stage} facing ${facing.toFixed(1)}`
      // The longest piece of the brow with granite over it: no strip goes along it.
      let [run, most] = [0, 0]
      for (const b of brow) most = Math.max(most, (run = b ? run + 1 : 0))
assert.ok(most < brow.length * 0.62, `${what}: granite over ${most} of ${brow.length} px of its brow in one piece`)
      // Where the crack goes through the outline drops by two px at least within two columns, inside the slab and not at its end.
      let step = 0
      for (let i = 4; i < top.length - 2; i++) step = Math.max(step, Math.abs(top[i] - top[i - 2]))
      assert.ok(step >= 2, `${what}: its outline has no step: ${top.map((v) => v - Math.min(...top)).join(' ')}`)
      // And it is level for a while: no dome.
      let [flat, level] = [1, 1]
      for (let i = 1; i < top.length; i++) flat = Math.max(flat, (level = top[i] === top[i - 1] ? level + 1 : 1))
      assert.ok(flat >= 3, `${what}: no flat piece of its top: ${top.join(' ')}`)
    }
})

test('stone: afloat its chin is over the water and the foot of its shell is under it', () => {
  const lake = calmSense({ water: { depth: 2 } } as Partial<KinSense>)
  for (const stage of STAGES)
    for (const facing of [0, HALF, Math.PI]) {
      const k = live(stage, 3, { facing }, lake)
      const chin = -(k.frames.head.o[1] + { small: 5.2, young: 7, grown: 8.8 }[stage] * 0.893)
      const top = k.wade * 0.893
      assert.ok(body(k).rise.x < k.wade - 1, `${stage}: the rim ${body(k).rise.x.toFixed(1)}, the water ${k.wade.toFixed(1)}`)
      assert.ok(chin > top - (facing === HALF ? 5 : 2.5), `${stage} facing ${facing.toFixed(1)}: its chin ${chin.toFixed(1)}, the water ${top.toFixed(1)}`)
    }
})
