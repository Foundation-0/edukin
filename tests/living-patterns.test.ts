import test from 'node:test'
import assert from 'node:assert/strict'
import { loadGame, newGame, saveGame, ids, type Game, type Id } from '../src/game'
import { level } from '../src/skills'
import { instruments, earned, pending, claim, pickFruit } from '../src/living/kit'
import { patterns, progress, conclude, livingMarks, wouldFill } from '../src/living/patterns'
import { invites, replies } from '../src/living/patternwords'
import { remark } from '../src/living/remarks'
import { plan, record, availability } from '../src/living/investigations'
import { specimensOf, fruitState, stoneRing, hollowDepth } from '../src/living/specimens'
import { freshLiving } from '../src/living/state'
import { skyAt, rainSince, recentRain, thunderAt } from '../src/living/almanac'
import { taxon, taxa } from '../src/living/taxa'
import { DAY, START } from '../src/living/types'
import type { InstrumentId, InvestigationId, Living, PatternId, Reading, Specimen } from '../src/living/types'

const all = specimensOf('valley')
const FULL: InstrumentId[] = [
  'stick',
  'lens',
  'thermometer',
  'stopwatch',
  'compass',
  'borer',
  'scratch',
  'dropper',
  'tally',
  'almanac',
  'lantern',
  'net',
]
const first = (pred: (s: Specimen) => boolean) => all.find(pred)!
const SEED = 7

function game(lead: Id = 'pip'): Game {
  const g = newGame()
  g.lead = lead
  g.living = freshLiving(SEED)
  g.living.kit = [...FULL]
  return g
}
/** Runs one investigation at time t and logs the reading. Throws when it is not available. */
function take(l: Living, id: InvestigationId, s: Specimen, t: number) {
  l.t = t
  const a = availability(id, s, l)
  assert.ok(a.ok, `${id} at ${s.id} t=${t}: ${a.ok ? '' : a.why}`)
  return record(l, plan(id, s, l), 'exact')
}
/** First minute from `from` (every 5) at which `ok` holds. */
function when(ok: (t: number) => boolean, from = START, days = 400): number {
  for (let t = from; t < from + days * DAY; t += 5) if (ok(t)) return t
  throw new Error('no such time')
}
const can = (id: InvestigationId, s: Specimen) => (t: number) => {
  const l = freshLiving(SEED)
  l.kit = [...FULL]
  l.t = t
  return availability(id, s, l).ok
}
const hourOf = (t: number) => (t % DAY) / 60

/** A tree-leaf reading. Investigations record `extra.waterDistance`; fill it from the specimen if they do not. */
function takeLeaf(l: Living, s: Specimen, t: number) {
  const r = take(l, 'tree-leaf', s, t)
  r.extra = { ...r.extra, waterDistance: r.extra?.waterDistance ?? Math.round(s.tree!.toWater) }
  return r
}
/** The willow or alder nearest the water, and two other trees at least 20 m farther out. */
function thirstySet(): Specimen[] {
  const trees = all.filter((s) => s.kind === 'tree' && s.tree)
  const wet = trees
    .filter((s) => s.taxon === 'willow' || s.taxon === 'alder')
    .reduce((a, b) => (b.tree!.toWater < a.tree!.toWater ? b : a))
  const dry = trees.filter(
    (s) => s.taxon !== 'willow' && s.taxon !== 'alder' && s.tree!.toWater > wet.tree!.toWater + 25,
  )
  return [wet, dry[0], dry[1]]
}

const progressOf = (l: Living, id: PatternId) => progress(l).find((p) => p.pattern.id === id)!
const structure = (taxon: string) => first((s) => s.kind === 'structure' && s.taxon === taxon)

// ---------- one scenario per pattern, built only from readings `plan` can produce ----------

type Scenario = (l: Living) => void
const scenarios: Record<PatternId, Scenario> = {
  'noon-shadow': (l) => {
    const post = structure('signpost')
    // A day with sun at morning, noon and afternoon.
    for (let d = 100; d < 400; d++) {
      const ts = [8.5, 12, 15].map((h) => d * DAY + h * 60)
      if (ts.every((t) => can('shadow-bearing', post)(t))) {
        ts.forEach((t) => take(l, 'shadow-bearing', post, t))
        return
      }
    }
    throw new Error('no sunny day')
  },
  'one-sun': (l) => {
    const oaks = all.filter((s) => s.taxon === 'oak' && (s.tree?.age ?? 0) >= 20)
    const tall = oaks.reduce((a, b) => (b.tree!.height > a.tree!.height ? b : a))
    const short = oaks.reduce((a, b) => (b.tree!.height < a.tree!.height ? b : a))
    const t = when(
      (t) =>
        can('tree-height', tall)(t) && can('tree-height', short)(t) && hourOf(t) > 11.5 && hourOf(t) < 12.5,
      200 * DAY,
    )
    take(l, 'tree-height', tall, t)
    take(l, 'tree-height', short, t + 10)
  },
  'thirsty-trees': (l) => {
    const set = thirstySet()
    const t = when((t) => set.every((s) => can('tree-leaf', s)(t)), 150 * DAY)
    set.forEach((s, i) => takeLeaf(l, s, t + i))
  },
  'thin-years': (l) => {
    const oaks = all.filter((s) => s.taxon === 'oak' && (s.tree?.age ?? 0) >= 30).slice(0, 2)
    const t = when((t) => oaks.every((s) => can('tree-rings', s)(t)), 150 * DAY)
    oaks.forEach((s, i) => take(l, 'tree-rings', s, t + i))
  },
  'cooler-ridge': (l) => {
    const low = structure('cottage'),
      high = first((s) => s.taxon === 'signpost' && s.altitude > 150)
    const t = when((t) => can('air-temp', low)(t) && can('air-temp', high)(t))
    take(l, 'air-temp', low, t)
    take(l, 'air-temp', high, t + 5)
  },
  'sun-and-shade': (l) => {
    const post = structure('signpost')
    const t = when((t) => can('air-temp', post)(t) && skyAt(t, SEED).sunny)
    take(l, 'air-temp', post, t) // first reading is in the shade
    take(l, 'air-temp', post, t + 5) // the plan then holds the thermometer in the Sun
  },
  'fast-outside': (l) => {
    const outer = first((s) => s.water?.bank === 'outer' && !!s.water.pair)
    const inner = all.find((s) => s.id === outer.water!.pair)!
    take(l, 'water-speed', outer, START)
    take(l, 'water-speed', inner, START + 10)
  },
  'rock-families': (l) => {
    const set = ['granite', 'sandstone', 'marble'].map((x) => first((s) => s.taxon === x))
    const t = when((t) => set.every((s) => can('rock-look', s)(t)))
    // Marble looks like quartz through the lens, so its family is earned only after an acid test on it.
    take(l, 'rock-acid', set[2], t)
    set.forEach((s, i) => take(l, 'rock-look', s, t + 1 + i))
  },
  'fizzing-stone': (l) => {
    const set = ['limestone', 'marble', 'granite'].map((x) => first((s) => s.taxon === x))
    const t = when((t) => set.every((s) => can('rock-acid', s)(t)))
    set.forEach((s, i) => take(l, 'rock-acid', s, t + i))
  },
  'after-rain': (l) => {
    const river = first((s) => s.kind === 'water')
    const dry = when((t) => recentRain(t, SEED) < 1 && can('water-speed', river)(t))
    const wet = when((t) => recentRain(t, SEED) >= 6 && can('water-speed', river)(t))
    take(l, 'water-speed', river, dry)
    take(l, 'water-speed', river, wet)
  },
  'warm-wings': (l) => {
    const patch = first((s) => s.taxon === 'foxglove' && !!s.patch)
    const ok = (t: number) => can('flower-visitors', patch)(t)
    const temp = (t: number) => {
      const x = freshLiving(SEED)
      x.t = t
      return record(x, plan('flower-visitors', patch, x), 'exact').extra!.temperature as number
    }
    const calm = (t: number) => skyAt(t, SEED).weather.windSpeed <= 8
    const warm = when((t) => ok(t) && calm(t) && skyAt(t, SEED).sunny && temp(t) >= 16, 120 * DAY)
    const cool = when(
      (t) => ok(t) && calm(t) && temp(t) <= temp(warm) - 5 && skyAt(t, SEED).daylight && skyAt(t, SEED).weather.rain === 0,
      warm - 20 * DAY,
      40,
    )
    take(l, 'flower-visitors', patch, cool)
    take(l, 'flower-visitors', patch, warm)
  },
  'long-winter-shadow': (l) => {
    const post = structure('signpost')
    const summer = when(
      (t) =>
        skyAt(t, SEED).dayOfYear >= 165 &&
        hourOf(t) >= 11.6 &&
        hourOf(t) <= 12.4 &&
        can('shadow-bearing', post)(t),
      165 * DAY,
    )
    const winter = when(
      (t) =>
        skyAt(t, SEED).dayOfYear >= 350 &&
        hourOf(t) >= 11.6 &&
        hourOf(t) <= 12.4 &&
        can('shadow-bearing', post)(t),
      350 * DAY,
    )
    take(l, 'shadow-bearing', post, summer)
    take(l, 'shadow-bearing', post, winter)
  },
  'thunder-distance': (l) => {
    const post = structure('cottage')
    const km = (t: number) => (thunderAt(t, SEED)?.seconds ?? 0) / 3
    const near = when((t) => km(t) > 0 && km(t) <= 3 && can('thunder-time', post)(t))
    const far = when((t) => km(t) >= 5 && can('thunder-time', post)(t), near + 2 * 60)
    take(l, 'thunder-time', post, near)
    take(l, 'thunder-time', post, far)
  },
  'cold-air-pools': (l) => {
    const hollow = first((s) => s.taxon === 'pond' && hollowDepth(s.x, s.y) >= 2),
      open = structure('cottage')
    const t = when((t) => {
      const sky = skyAt(t, SEED)
      const h = sky.hour - sky.sunrise
      if (h < 0.1 || h > 1.5 || !can('air-temp', hollow)(t) || !can('air-temp', open)(t)) return false
      const a = freshLiving(SEED)
      a.t = t
      const b = freshLiving(SEED)
      b.t = t + 5
      return record(a, plan('air-temp', hollow, a), 'exact').value + 1 <= record(b, plan('air-temp', open, b), 'exact').value
    })
    take(l, 'air-temp', hollow, t)
    take(l, 'air-temp', open, t + 5)
  },
  'damp-and-dark': (l) => {
    const log = first((s) => s.taxon === 'deadlog')
    const t = when((t) => can('log-count', log)(t))
    take(l, 'log-count', log, t)
    take(l, 'log-count', log, t + 2 * DAY)
  },
  'wheel-and-rain': (l) => {
    const wheel = first((s) => s.taxon === 'waterwheel')
    const dry = when((t) => rainSince(t, SEED, 48) < 2 && can('wheel-turns', wheel)(t))
    const wet = when((t) => rainSince(t, SEED, 48) >= 10 && can('wheel-turns', wheel)(t))
    take(l, 'wheel-turns', wheel, dry)
    take(l, 'wheel-turns', wheel, wet)
  },
  'stone-calendar': (l) => {
    const centre = stoneRing().centre
    // Sunrise sightings near the June solstice and the equinox, each close enough to a marked stone.
    for (const d of [171, 80]) {
      const t = when(
        (t) => {
          const sky = skyAt(t, SEED)
          return can('stone-sight', centre)(t) && sky.daylight && sky.hour < 12 && Math.floor(t / DAY) === d
        },
        d * DAY,
        1,
      )
      take(l, 'stone-sight', centre, t)
    }
  },
}

test('every pattern opens from readings that plan can produce', () => {
  for (const id of Object.keys(patterns) as PatternId[]) {
    const l = freshLiving(SEED)
    l.kit = [...FULL]
    scenarios[id](l)
    const p = progressOf(l, id)
    assert.equal(p.blocked, null, `${id}: ${p.blocked}`)
    assert.ok(
      p.filled.every((r) => r !== null),
      `${id} slots`,
    )
    assert.equal(p.filled.length, patterns[id].slots.length)
    assert.equal(p.found, false)
  }
})

test('every pattern is blocked on an empty log, with a reason that names what is missing', () => {
  const l = freshLiving(SEED)
  for (const p of progress(l)) {
    assert.ok(p.blocked && p.blocked.startsWith('Still needed'), p.pattern.id)
    assert.ok(p.filled.every((r) => r === null))
  }
  assert.equal(progress(l).length, Object.keys(patterns).length)
  assert.equal(progress(l).length, 17)
})

test('unfair sets are blocked with a reason, and fair ones open once the right reading arrives', () => {
  const g = game()
  const l = g.living!
  const post = structure('signpost')
  // Three shadows on three different days.
  let n = 0
  for (const h of [8.5, 12, 15]) {
    const t = when(
      (t) => hourOf(t) >= h && hourOf(t) <= h + 0.5 && can('shadow-bearing', post)(t),
      (100 + n * 3) * DAY,
    )
    take(l, 'shadow-bearing', post, t)
    n++
  }
  const p = progressOf(l, 'noon-shadow')
  assert.match(p.blocked ?? '', /same day/)
  assert.deepEqual(conclude(g, 'noon-shadow', patterns['noon-shadow'].conclusion.answer).ok, false)
  assert.ok(!l.patterns.includes('noon-shadow'))

  // Two trees of the same height, or measured far apart in time, are not a fair pair.
  const l2 = freshLiving(SEED)
  l2.kit = [...FULL]
  const oaks = all.filter((s) => s.taxon === 'oak' && (s.tree?.age ?? 0) >= 20)
  const t1 = when((t) => can('tree-height', oaks[0])(t) && can('tree-height', oaks[1])(t))
  take(l2, 'tree-height', oaks[0], t1)
  take(l2, 'tree-height', oaks[1], t1 + 45)
  assert.match(progressOf(l2, 'one-sun').blocked ?? '', /30 minutes/)

  // Two readings in the shade at the same place do not make sun-and-shade.
  const l3 = freshLiving(SEED)
  l3.kit = [...FULL]
  const t3 = when((t) => can('air-temp', post)(t) && !skyAt(t, SEED).sunny)
  take(l3, 'air-temp', post, t3)
  assert.match(progressOf(l3, 'sun-and-shade').blocked ?? '', /Still needed/)
})

test('a thirsty-tree set needs two different other trees', () => {
  const l = freshLiving(SEED)
  l.kit = [...FULL]
  const [willow, oak] = thirstySet()
  const t = when((t) => can('tree-leaf', willow)(t) && can('tree-leaf', oak)(t), 150 * DAY)
  takeLeaf(l, willow, t)
  takeLeaf(l, oak, t + 1)
  takeLeaf(l, oak, t + 2) // the same oak twice
  assert.match(progressOf(l, 'thirsty-trees').blocked ?? '', /Still needed|different trees/)
})

test('thirsty trees: the set must really span near and far from the water', () => {
  const l = freshLiving(SEED)
  l.kit = [...FULL]
  const [willow, oak1, oak2] = thirstySet()
  // A non-waterside tree that stands nearly as close to the water as the willow does.
  const near = all.find(
    (s) =>
      s.kind === 'tree' &&
      s.taxon !== 'willow' &&
      s.taxon !== 'alder' &&
      s.tree!.toWater < willow.tree!.toWater + 20 &&
      s !== willow,
  )
  const t = when((t) => [willow, oak1, oak2, near!].every((s) => can('tree-leaf', s)(t)), 150 * DAY)
  takeLeaf(l, willow, t)
  takeLeaf(l, near!, t + 1)
  takeLeaf(l, oak1, t + 2)
  const blocked = progressOf(l, 'thirsty-trees').blocked ?? ''
  assert.match(blocked, /almost as close to the water|Still needed/)
  assert.ok(!progressOf(l, 'thirsty-trees').filled.some((r) => r === null) || /Still needed/.test(blocked))
  takeLeaf(l, oak2, t + 3)
  assert.equal(progressOf(l, 'thirsty-trees').blocked, null, 'the farther trees make a fair set')
  // Readings without a distance (old saves) cannot fill a slot.
  const old = freshLiving(SEED)
  old.kit = [...FULL]
  const r = take(old, 'tree-leaf', willow, t)
  delete r.extra?.waterDistance
  assert.equal(progressOf(old, 'thirsty-trees').filled[0], null)
})

test('tree-leaf readings record the distance to the water', () => {
  const l = freshLiving(SEED)
  l.kit = [...FULL]
  const [willow] = thirstySet()
  const r = take(
    l,
    'tree-leaf',
    willow,
    when((t) => can('tree-leaf', willow)(t), 150 * DAY),
  )
  assert.equal(typeof r.extra?.waterDistance, 'number')
})

// ---------- fairness rules that guard the conclusions ----------

/** A made-up reading, for rules that need a particular sky or a particular order. */
let fake = 1000
const reading = (over: Partial<Reading> & Pick<Reading, 'investigation' | 'specimen' | 't'>): Reading => ({
  n: fake++,
  taxon: 'oak',
  region: 'valley',
  value: 0,
  unit: '',
  grade: 'exact',
  ...over,
})

test('one-sun: the two stick shadows must agree, so a Sun that climbed between the readings is rejected', () => {
  const birches = all.filter((s) => s.taxon === 'birch' && s.tree)
  const [a, b] = [birches[0], birches[1]]
  const pair = (sticks: [number, number], shadows: [number, number], heights: [number, number]) => {
    const l = freshLiving(SEED)
    l.readings.push(
      ...[0, 1].map((i) =>
        reading({
          investigation: 'tree-height',
          specimen: [a, b][i].id,
          t: 1000 + i * 25,
          value: heights[i],
          unit: 'm',
          extra: { stickShadow: sticks[i], treeShadow: shadows[i] },
        }),
      ),
    )
    return progressOf(l, 'one-sun').blocked ?? null
  }
  // Birches 9.9 m and 22.3 m, 25 minutes apart, the Sun much higher the second time.
  assert.match(
    pair([3.77, 5.37], [37.34, 119.79], [9.9, 22.3]) ?? '',
    /stick's shadow was not the same length/,
  )
  // A close pair, as the Sun barely moved: accepted.
  assert.equal(pair([3.77, 3.8], [37.34, 84.7], [9.9, 22.3]), null)
})

test('one-sun: measuring a tree again under a higher Sun does not hide the fair pair already logged', () => {
  const birches = all.filter((s) => s.taxon === 'birch' && s.tree)
  const [a, b] = [birches[0], birches[1]]
  const l = freshLiving(SEED)
  const log = (s: (typeof birches)[number], t: number, height: number, stick: number) =>
    l.readings.push(
      reading({
        investigation: 'tree-height',
        specimen: s.id,
        t,
        value: height,
        unit: 'm',
        extra: { stickShadow: stick, treeShadow: height * stick },
      }),
    )
  // A fair pair two minutes apart: stick shadows 5.53 m and 5.34 m, within 5 percent.
  log(a, 1000, 9.9, 5.53)
  log(b, 1002, 22.3, 5.34)
  assert.equal(progressOf(l, 'one-sun').blocked, null)
  // The first tree again twelve minutes later, same half hour and same height, but the Sun has climbed.
  log(a, 1014, 9.9, 4.45)
  const p = progressOf(l, 'one-sun')
  assert.equal(p.blocked, null)
  assert.deepEqual(new Set(p.filled.map((r) => r?.t)), new Set([1000, 1002]))
})

test('one-sun: a pair whose shadows come out backwards is blocked, and no accepted real pair is', () => {
  const oaks = all.filter((s) => s.taxon === 'oak' && (s.tree?.age ?? 0) >= 20)
  const tall = oaks.reduce((a, b) => (b.tree!.height > a.tree!.height ? b : a))
  const short = oaks.reduce((a, b) => (b.tree!.height < a.tree!.height ? b : a))
  // Fabricated inversion: the taller tree logs the shorter shadow.
  const l = freshLiving(SEED)
  l.readings.push(
    reading({
      investigation: 'tree-height',
      specimen: tall.id,
      t: 1000,
      value: 20,
      unit: 'm',
      extra: { stickShadow: 1, treeShadow: 10 },
    }),
    reading({
      investigation: 'tree-height',
      specimen: short.id,
      t: 1010,
      value: 15,
      unit: 'm',
      extra: { stickShadow: 1, treeShadow: 12 },
    }),
  )
  assert.match(progressOf(l, 'one-sun').blocked ?? '', /Sun moved between your two trees/)
  // Real readings: sweep gaps up to 30 minutes across several days and seeds.
  let accepted = 0
  for (const seed of [7, 11, 23]) {
    for (let d = 90; d < 330; d += 21) {
      for (let gapMin = 0; gapMin <= 30; gapMin += 6) {
        const x = freshLiving(seed)
        x.kit = [...FULL]
        const t = d * DAY + 8 * 60
        const ok = (t: number) => {
          const y = freshLiving(seed)
          y.kit = [...FULL]
          y.t = t
          return availability('tree-height', tall, y).ok && availability('tree-height', short, y).ok
        }
        let t0 = -1
        for (let m = 0; m < 600; m += 3)
          if (ok(t + m) && ok(t + m + gapMin)) {
            t0 = t + m
            break
          }
        if (t0 < 0) continue
        x.t = t0
        record(x, plan('tree-height', tall, x), 'exact')
        x.t = t0 + gapMin
        record(x, plan('tree-height', short, x), 'exact')
        const p = progressOf(x, 'one-sun')
        if (p.blocked) continue
        accepted++
        const [a, b] = p.filled as Reading[]
        const [hi, lo] = a.value > b.value ? [a, b] : [b, a]
        assert.ok(
          Number(hi.extra!.treeShadow) > Number(lo.extra!.treeShadow),
          `seed ${seed} day ${d} gap ${gapMin}`,
        )
      }
    }
  }
  assert.ok(accepted > 10, `only ${accepted} pairs accepted`)
})

test('cooler-ridge: readings more than 15 minutes apart are blocked with the real cause', () => {
  const low = structure('cottage'),
    high = first((s) => s.taxon === 'signpost' && s.altitude > 150)
  const l = freshLiving(SEED)
  l.kit = [...FULL]
  const t = when((t) => can('air-temp', low)(t) && can('air-temp', high)(t))
  take(l, 'air-temp', low, t)
  take(l, 'air-temp', high, t + 20)
  assert.match(progressOf(l, 'cooler-ridge').blocked ?? '', /within 15 minutes/)
  // The summit post stands more than 150 m up: the pattern is reachable.
  assert.ok(Math.round(high.altitude) > 150)
})

test('warm-wings: a strong wind during the warm count blocks the pattern and says so', () => {
  const patch = first((s) => s.taxon === 'foxglove' && !!s.patch)
  const windy = when((t) => skyAt(t, SEED).weather.windSpeed > 9 && skyAt(t, SEED).daylight, 100 * DAY)
  const calm = when((t) => skyAt(t, SEED).weather.windSpeed < 3 && skyAt(t, SEED).daylight, 100 * DAY)
  const mk = (t: number, temperature: number, visits: number, sunny: number, dry = 1) =>
    reading({
      investigation: 'flower-visitors',
      specimen: patch.id,
      taxon: 'foxglove',
      t,
      value: visits,
      unit: 'visits in 30 s',
      extra: { temperature, sunny, dry },
    })
  const l = freshLiving(SEED)
  l.readings.push(mk(calm, 12, 5, 0), mk(windy, 22, 3, 1))
  assert.match(progressOf(l, 'warm-wings').blocked ?? '', /strong wind/)
  const ok = freshLiving(SEED)
  ok.readings.push(mk(calm, 12, 1, 0), mk(calm + 60, 22, 4, 1))
  assert.equal(progressOf(ok, 'warm-wings').blocked, null)
  // A cooler count taken in rain is not a cooler dry count: rain explains the empty flowers.
  const rainy = freshLiving(SEED)
  rainy.readings.push(mk(calm, 10, 0, 0, 0), mk(calm + 60, 22, 4, 1))
  assert.notEqual(progressOf(rainy, 'warm-wings').blocked, null)
})

test('long-winter-shadow needs a winter midday, and the winter shadow must be the longer', () => {
  const post = structure('signpost')
  const mk = (day: number, length: number) =>
    reading({
      investigation: 'shadow-bearing',
      specimen: post.id,
      taxon: post.taxon,
      t: day * DAY + 12 * 60,
      value: 180,
      unit: '°',
      extra: { length, hour: 12, dayOfYear: day % 365 },
    })
  const springSummer = freshLiving(SEED)
  springSummer.readings.push(mk(100, 1.4), mk(200, 0.7))
  assert.notEqual(progressOf(springSummer, 'long-winter-shadow').blocked, null, 'no winter reading')
  const shorterWinter = freshLiving(SEED)
  shorterWinter.readings.push(mk(355, 1.0), mk(200, 2.0))
  assert.notEqual(progressOf(shorterWinter, 'long-winter-shadow').blocked, null)
  const fair = freshLiving(SEED)
  fair.readings.push(mk(200, 0.7), mk(355, 2.4))
  assert.equal(progressOf(fair, 'long-winter-shadow').blocked, null)
})

test('a fair set is not hidden by many newer readings (long-winter-shadow with 40 later summer middays)', () => {
  const post = structure('signpost')
  const mk = (day: number, length: number) =>
    reading({
      investigation: 'shadow-bearing',
      specimen: post.id,
      taxon: post.taxon,
      t: day * DAY + 12 * 60,
      value: 180,
      unit: '°',
      extra: { length, hour: 12, dayOfYear: day % 365 },
    })
  const l = freshLiving(SEED)
  l.readings.push(mk(355, 2.4))
  for (let i = 0; i < 40; i++) l.readings.push(mk(500 + i, 0.6))
  assert.equal(progressOf(l, 'long-winter-shadow').blocked, null)
})

test('a wrong pattern answer points at the evidence, never prints the explanation, and a retry pays no XP', () => {
  const g = game()
  scenarios['rock-families'](g.living!)
  const p = patterns['rock-families']
  const miss = conclude(g, 'rock-families', (p.conclusion.answer + 1) % 3)
  assert.equal(miss.ok, false)
  assert.ok(!miss.message.includes(p.conclusion.why))
  assert.ok(miss.message.startsWith(replies['rock-families'][(p.conclusion.answer + 1) % 3]), 'it answers that very idea')
  const before = g.team.map((m) => `${m.level}:${m.xp}`)
  const hit = conclude(g, 'rock-families', p.conclusion.answer)
  assert.equal(hit.ok, true)
  assert.deepEqual(
    g.team.map((m) => `${m.level}:${m.xp}`),
    before,
    'no XP after a miss',
  )
  // The alpha never shows XP anywhere, so the words no longer bring it up. The rule above (none after a miss) holds.
  assert.doesNotMatch(hit.message, /XP/)
  assert.ok(hit.message.includes(p.conclusion.why))
  assert.ok(g.living!.patterns.includes('rock-families'))
  for (const q of Object.values(patterns)) assert.ok(!/\.\./.test(q.fairness), q.id)
})

test('the wrong readings never fill a slot', () => {
  const l = freshLiving(SEED)
  l.kit = [...FULL]
  const granite = first((s) => s.taxon === 'granite'),
    basalt = first((s) => s.taxon === 'basalt')
  const t = when((t) => can('rock-look', granite)(t) && can('rock-look', basalt)(t))
  take(l, 'rock-look', granite, t)
  take(l, 'rock-look', basalt, t + 1) // two igneous rocks
  const p = progressOf(l, 'rock-families')
  assert.equal(p.filled[0]?.taxon === 'basalt' || p.filled[0]?.taxon === 'granite', true)
  assert.equal(p.filled[1], null)
  assert.match(p.blocked ?? '', /sedimentary/)
})

test('conclude: a right first answer records the pattern once and pays the whole team once', () => {
  const g = game()
  scenarios['rock-families'](g.living!)
  const before = g.team.map((m) => m.xp + m.level * 1000)
  const hit = conclude(g, 'rock-families', patterns['rock-families'].conclusion.answer)
  assert.equal(hit.ok, true)
  assert.deepEqual(g.living!.patterns, ['rock-families'])
  g.team.forEach((m, i) => assert.notEqual(m.xp + m.level * 1000, before[i]))
  const after = g.team.map((m) => `${m.level}:${m.xp}`)
  const again = conclude(g, 'rock-families', patterns['rock-families'].conclusion.answer)
  assert.equal(again.ok, true)
  assert.deepEqual(g.living!.patterns, ['rock-families'])
  assert.deepEqual(
    g.team.map((m) => `${m.level}:${m.xp}`),
    after,
  )
})

test('conclude: a miss changes nothing', () => {
  const g = game()
  scenarios['rock-families'](g.living!)
  const before = g.team.map((m) => m.xp + m.level * 1000)
  assert.equal(conclude(g, 'rock-families', (patterns['rock-families'].conclusion.answer + 1) % 3).ok, false)
  assert.deepEqual(g.living!.patterns, [])
  assert.deepEqual(
    g.team.map((m) => m.xp + m.level * 1000),
    before,
  )
})

test('conclude refuses an unready pattern and a save with no living world', () => {
  const g = game()
  assert.equal(conclude(g, 'noon-shadow', 0).ok, false)
  const bare = newGame()
  assert.equal(conclude(bare, 'noon-shadow', 0).ok, false)
})

test('pattern conclusions are true to the data and unambiguous', () => {
  for (const p of Object.values(patterns)) {
    assert.equal(p.conclusion.choices.length, 3, p.id)
    assert.equal(new Set(p.conclusion.choices).size, 3, p.id)
    assert.ok(p.sources.length >= 1 && p.sources.every((s) => s.url.startsWith('https://')), p.id)
    assert.ok(p.slots.length >= 2)
    const text = JSON.stringify(p)
    assert.ok(!text.includes('\u2014'), `${p.id} em dash`)
  }
  const answers = Object.values(patterns).map((p) => p.conclusion.answer)
  assert.ok(new Set(answers).size === 3, 'right answers are spread over all three positions')
  // thirsty-trees: willows and alders are by far the closest to water in the valley, and most tolerant of wet ground.
  const mean = (t: string) => {
    const v = all.filter((s) => s.taxon === t).map((s) => s.tree!.toWater)
    return v.reduce((a, b) => a + b, 0) / v.length
  }
  for (const wetter of ['willow', 'alder'])
    for (const other of ['oak', 'birch', 'pine', 'spruce', 'apple']) {
      assert.ok(mean(wetter) < mean(other), `${wetter} nearer water than ${other}`)
      assert.ok(taxon(wetter as 'willow').tree!.wetTolerance > taxon(other as 'oak').tree!.wetTolerance)
    }
  // fizzing-stone: marble is metamorphosed limestone and both fizz; the quiet rock does not.
  assert.equal(taxon('marble').rock!.parent, 'limestone')
  assert.ok(taxon('marble').rock!.fizzes && taxon('limestone').rock!.fizzes && !taxon('granite').rock!.fizzes)
  // rock-families: the three families exist in the taxa.
  const fam = new Set(Object.values(taxa).map((t) => t.rock?.family))
  for (const f of ['igneous', 'sedimentary', 'metamorphic']) assert.ok(fam.has(f as never))
  // cooler-ridge: 6.5 C/km over the 150 to 200 m up to the summit post is about 1 to 1.3 C.
  const summit = first((s) => s.taxon === 'signpost' && s.altitude > 150).altitude
  assert.ok(summit * 0.0065 > 0.9 && summit * 0.0065 < 1.4)
})

test('cooler-ridge, after-rain and warm-wings readings back their conclusions', () => {
  const l = freshLiving(SEED)
  l.kit = [...FULL]
  scenarios['cooler-ridge'](l)
  const [low, high] = [l.readings[0], l.readings[1]]
  assert.ok(high.value < low.value)
  const w = freshLiving(SEED)
  w.kit = [...FULL]
  scenarios['after-rain'](w)
  assert.ok(w.readings[1].value > w.readings[0].value)
  const f = freshLiving(SEED)
  f.kit = [...FULL]
  scenarios['warm-wings'](f)
  assert.ok(f.readings[1].value > f.readings[0].value)
})

test('long-winter-shadow: the winter midday shadow is the longer one', () => {
  const l = freshLiving(SEED)
  l.kit = [...FULL]
  scenarios['long-winter-shadow'](l)
  const [a, b] = l.readings
  assert.ok(Number(b.extra!.length) > Number(a.extra!.length))
})

test('stone-calendar needs two different days and stays blocked with the same one twice', () => {
  const l = freshLiving(SEED)
  l.kit = [...FULL]
  const centre = stoneRing().centre
  const t = when(
    (t) => can('stone-sight', centre)(t) && skyAt(t, SEED).daylight && skyAt(t, SEED).hour < 12 && Math.floor(t / DAY) === 171,
    171 * DAY,
    1,
  )
  take(l, 'stone-sight', centre, t)
  take(l, 'stone-sight', centre, t + 2)
  assert.match(progressOf(l, 'stone-calendar').blocked ?? '', /two different days|for a different day/)
})

// ---------- kit ----------

test('the kit: a fresh save earns only the two starting instruments and no marks', () => {
  const g = newGame()
  g.living = freshLiving(SEED)
  assert.deepEqual(earned(g), ['stick', 'lens'])
  assert.deepEqual(pending(g), [])
  assert.deepEqual(livingMarks(g), [])
  assert.deepEqual(livingMarks(newGame()), [])
  assert.deepEqual(Object.keys(instruments).sort(), [...FULL].sort())
})

test('in a new game lessons grant no instruments: they are found in the world', () => {
  const g = newGame()
  g.living = freshLiving(SEED)
  g.team.push({ id: 'pip', level: 5, xp: 0, hp: 30, mastery: 3, battles: 0 })
  assert.deepEqual(earned(g), ['stick', 'lens'])
  assert.deepEqual(pending(g), [])
  g.living.kit.push('tally')
  assert.deepEqual(earned(g), ['stick', 'lens', 'tally'])
})

test('old saves: instruments are earned by lessons and claimed by one calibration prediction', () => {
  const table: [InstrumentId, Id, number][] = [
    ['tally', 'pip', 1],
    ['borer', 'pip', 2],
    ['thermometer', 'ember', 1],
    ['stopwatch', 'dew', 1],
    ['compass', 'volt', 1],
    ['scratch', 'stone', 1],
    ['dropper', 'stone', 3],
    ['almanac', 'luna', 1],
  ]
  for (const [id, who, n] of table) {
    const g = newGame()
    delete g.findKit // a save from before the Curious Valley
    g.living = freshLiving(SEED)
    let m = g.team.find((x) => x.id === who)
    if (!m) g.team.push((m = { id: who, level: 5, xp: 0, hp: 30, mastery: 0, battles: 0 }))
    m.mastery = n - 1
    assert.ok(!earned(g).includes(id), `${id} before lesson ${n}`)
    assert.equal(claim(g, id, instruments[id].calibration.answer).ok, false)
    m.mastery = n
    assert.ok(earned(g).includes(id))
    assert.ok(pending(g).includes(id))
    const wrong = (instruments[id].calibration.answer + 1) % 3
    const miss = claim(g, id, wrong)
    assert.equal(miss.ok, false)
    assert.ok(!miss.message.includes(instruments[id].calibration.why), `${id} miss prints the explanation`)
    assert.ok(!g.living!.kit.includes(id))
    const hit = claim(g, id, instruments[id].calibration.answer)
    assert.equal(hit.ok, true)
    assert.ok(!pending(g).includes(id))
    assert.ok(g.living!.kit.includes(id))
    assert.ok(livingMarks(g).includes(`kit-${id}`))
    assert.equal(claim(g, id, wrong).ok, true) // already owned stays owned
  }
})

test('every instrument has a three-choice calibration with a spread of right answers and no em dashes', () => {
  for (const ins of Object.values(instruments)) {
    assert.equal(ins.calibration.choices.length, 3)
    assert.equal(new Set(ins.calibration.choices).size, 3)
    assert.ok(ins.calibration.why.length > 20)
    assert.ok(!JSON.stringify(ins).includes('\u2014'))
  }
  assert.equal(new Set(Object.values(instruments).map((i) => i.calibration.answer)).size, 3)
})

test('pickFruit: ripe fruit adds a berry up to capacity plus two, once per season', () => {
  const g = game()
  const bush = first((s) => s.taxon === 'bramble')
  const l = g.living!
  const ripeDay = when((t) => fruitState(bush, skyAt(t, SEED).dayOfYear) === 'ripe', 100 * DAY)
  l.t = ripeDay
  g.bag.berries = 0
  const ok = pickFruit(g, bush)
  assert.equal(ok.ok, true)
  assert.match(ok.message, /adult who knows the plant/)
  assert.ok(!/Berries in your bag/.test(ok.message))
  assert.equal(g.bag.berries, 1)
  assert.equal(l.picked[bush.id], skyAt(ripeDay, SEED).day)
  const again = pickFruit(g, bush)
  assert.equal(again.ok, false)
  assert.equal(g.bag.berries, 1)
  // The next season it can be picked again.
  l.t = ripeDay + 365 * DAY
  assert.equal(pickFruit(g, bush).ok, true)
  // A full bag refuses.
  g.bag.berries = 5
  l.picked = {}
  l.t = ripeDay
  assert.equal(pickFruit(g, bush).ok, false)
  assert.equal(g.bag.berries, 5)
  // Out of season, and not a berry bush.
  l.t = when((t) => fruitState(bush, skyAt(t, SEED).dayOfYear) !== 'ripe')
  g.bag.berries = 0
  assert.equal(pickFruit(g, bush).ok, false)
  assert.equal(
    pickFruit(
      g,
      first((s) => s.taxon === 'oak'),
    ).ok,
    false,
  )
  assert.equal(pickFruit(newGame(), bush).ok, false)
})

test('livingMarks lists kit, pattern and taxon marks', () => {
  const g = game()
  g.living!.kit = ['stick', 'lens', 'tally']
  g.living!.patterns = ['one-sun']
  g.living!.known = ['oak', 'granite']
  assert.deepEqual(livingMarks(g), ['kit-tally', 'pattern-one-sun', 'taxon-oak', 'taxon-granite'])
})

test('explorer levels count each living mark once, five to a level, and a save without a living world scores as before', () => {
  const plain = newGame()
  assert.equal(plain.living, undefined, 'a new game carries no living state until main adds it')
  assert.equal(level(plain), 1)
  const g = game()
  g.living!.kit = ['stick', 'lens']
  assert.equal(level(g), 1, 'a fresh living world adds no level')
  g.living!.kit.push('tally')
  g.living!.patterns.push('one-sun')
  g.living!.known.push('oak', 'granite')
  assert.equal(level(g), 1, 'four marks are less than one level of field work')
  g.living!.known.push('bramble')
  assert.equal(level(g), 2, 'five marks make one level')
  g.living!.known.push('bramble')
  assert.equal(level(g), 2, 'the same mark twice counts once')
})

test('a saved living world comes back whole, and a save without one stays without', () => {
  const store = new Map<string, string>()
  const storage = {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
  } as unknown as Storage
  const g = game()
  const oak = first((s) => s.taxon === 'oak')
  take(
    g.living!,
    'tree-leaf',
    oak,
    when((t) => can('tree-leaf', oak)(t)),
  )
  assert.equal(saveGame(g, storage), true)
  assert.deepEqual(loadGame(storage)!.living, g.living)
  // A broken clock in the save is mended on load instead of breaking the sky.
  const raw = JSON.parse(store.get('edumon.save.v1')!)
  raw.living.t = 'soon'
  store.set('edumon.save.v1', JSON.stringify(raw))
  assert.ok(Number.isFinite(loadGame(storage)!.living!.t))
  assert.equal(saveGame(newGame(), storage), true)
  assert.equal(loadGame(storage)!.living, undefined)
})

test('one reading never sits in two slots of a pattern', () => {
  const l = freshLiving(SEED)
  l.kit = [...FULL]
  const oak = first((s) => s.taxon === 'oak' && (s.tree?.age ?? 0) >= 20)
  take(
    l,
    'tree-height',
    oak,
    when((t) => can('tree-height', oak)(t)),
  )
  const p = progressOf(l, 'one-sun')
  assert.equal(p.filled.filter(Boolean).length, 1)
  assert.equal(p.filled[1], null)
  assert.match(p.blocked ?? '', /^Still needed: second tree/)
  for (const q of progress(l)) {
    const used = q.filled.flatMap((r) => (r ? [r.n] : []))
    assert.equal(new Set(used).size, used.length, q.pattern.id)
  }
})

test('a measurement does not give away the name of a tree the player has not identified', () => {
  const l = freshLiving(SEED)
  const oak = first((s) => s.taxon === 'oak' && (s.tree?.age ?? 0) >= 20)
  l.t = when((t) => can('tree-height', oak)(t))
  const name = taxon('oak').common
  for (const id of ['tree-height', 'tree-girth'] as const) {
    const unknown = plan(id, oak, l)
    const said = [unknown.result.text, unknown.meaning, ...unknown.steps.map((st) => st.prompt)].join(' ')
    assert.ok(!said.includes(name), `${id}: ${said}`)
  }
  l.known.push('oak')
  assert.ok(plan('tree-height', oak, l).result.text.startsWith(name))
  assert.ok((plan('tree-girth', oak, l).steps[1] as { prompt: string }).prompt.startsWith(name))
})

// ---------- remarks ----------

test('remarks: at least four distinct lines per companion, with real numbers, across specimen kinds and skies', () => {
  const found: Record<string, Set<string>> = {}
  const kinds: Record<string, Set<string>> = {}
  for (const who of ids) {
    found[who] = new Set()
    kinds[who] = new Set()
  }
  const sample = (kind: string) => all.filter((s) => s.kind === kind)
  const picks: Specimen[] = [
    ...[
      'oak',
      'pine',
      'willow',
      'bramble',
      'bilberry',
      'clover',
      'foxglove',
      'flyagaric',
      'granite',
      'marble',
      'limestone',
      'standingstone',
      'cottage',
      'signpost',
    ].map((t) => first((s) => s.taxon === t)),
    ...sample('water').slice(0, 6),
  ]
  for (const who of ids) {
    const g = game(who)
    g.living!.known = ['willow', 'limestone', 'oak', 'granite']
    for (let d = 0; d < 365; d += 6)
      for (const h of [2, 6, 9.5, 12, 15, 18.5, 21]) {
        const t = d * DAY + h * 60
        const sky = skyAt(t, SEED)
        g.living!.t = t
        for (const s of picks) {
          const r = remark(g, s, sky)
          if (!r) continue
          assert.equal(r.who, who)
          assert.ok(!r.text.includes('\u2014'), r.text)
          assert.ok(!/undefined|NaN|null|\[object/.test(r.text), r.text)
          found[who].add(r.text.replace(/[-\d.:]+/g, '#'))
          kinds[who].add(s.kind)
          assert.deepEqual(remark(g, s, sky), r, 'same question, same answer')
        }
      }
    // Template families: the text with digits masked still differs by template.
    const templates = new Set([...found[who]].map((x) => x.split(' ').slice(0, 6).join(' ')))
    assert.ok(templates.size >= 4, `${who} has ${templates.size} templates`)
    assert.ok(kinds[who].size >= 2, `${who} speaks at ${[...kinds[who]]}`)
  }
})

test('remarks are null without a living world, and never name an unidentified species', () => {
  const g = newGame()
  const sky = skyAt(START, SEED)
  assert.equal(remark(g, all[0], sky), null)
  const g2 = game('pip')
  const oak = first((s) => s.taxon === 'oak')
  const t = when((t) => skyAt(t, SEED).sunny && skyAt(t, SEED).season !== 'winter', 100 * DAY)
  g2.living!.t = t
  const r = remark(g2, oak, skyAt(t, SEED))!
  assert.ok(r && !/oak/i.test(r.text))
  g2.living!.known = ['oak']
  assert.match(remark(g2, oak, skyAt(t, SEED))!.text, /english oak|oak/)
})

test('pip at a sunlit oak talks about sugar now; luna at it talks about the shadow and the hour', () => {
  const oak = first((s) => s.taxon === 'oak')
  const t = when((t) => skyAt(t, SEED).sunny && skyAt(t, SEED).season === 'summer', 150 * DAY)
  const sky = skyAt(t, SEED)
  const g = game('pip')
  g.living!.t = t
  assert.match(remark(g, oak, sky)!.text, /sugar/)
  const l = game('luna')
  l.living!.t = t
  const text = remark(l, oak, sky)!.text
  assert.match(text, /shadow/)
  assert.match(text, /\d\d:\d\d/)
  const e = game('ember')
  e.living!.t = t
  const rock = first((s) => s.taxon === 'granite')
  assert.ok(remark(e, rock, sky)!.text.length > 0)
})

test('nothing honest to say gives null', () => {
  const g = game('dew')
  const t = when((t) => !skyAt(t, SEED).daylight, 100 * DAY)
  g.living!.t = t
  const rock = first((s) => s.taxon === 'granite')
  assert.equal(remark(g, rock, skyAt(t, SEED)), null)
})

test('readings saved before `recent` and `dry` existed still fill the river and cooler slots', () => {
  const river = first((s) => s.kind === 'water')
  const old = (t: number, value: number, rain48: number) =>
    reading({ investigation: 'water-speed', specimen: river.id, taxon: river.taxon, t, value, unit: 'm/s', extra: { bank: 'straight', rain48 } })
  const l = freshLiving(SEED)
  l.readings.push(old(START + 100, 0.5, 0.5), old(START + DAY * 20, 0.9, 14))
  assert.equal(progressOf(l, 'after-rain').blocked, null)
  // A middling 48 hour total fits neither end, as it did before.
  const mid = freshLiving(SEED)
  mid.readings.push(old(START + 100, 0.5, 5), old(START + DAY * 20, 0.9, 5))
  assert.match(progressOf(mid, 'after-rain').blocked ?? '', /Still needed/)
  // Warm wings: a saved cooler count with no `dry` does not fill the slot. Without that extra there is
  // no evidence the count was dry, and rain alone could explain a low count.
  const patch = first((s) => s.taxon === 'foxglove' && !!s.patch)
  const count = (t: number, temperature: number, visits: number, sunny: number, dry?: number) =>
    reading({
      investigation: 'flower-visitors',
      specimen: patch.id,
      taxon: 'foxglove',
      t,
      value: visits,
      unit: 'visits in 30 s',
      extra: dry === undefined ? { temperature, sunny } : { temperature, sunny, dry },
    })
  const calm = when((t) => skyAt(t, SEED).weather.windSpeed < 3 && skyAt(t, SEED).daylight, 100 * DAY)
  const w = freshLiving(SEED)
  w.readings.push(count(calm, 10, 1, 0), count(calm + 60, 22, 4, 1))
  assert.notEqual(progressOf(w, 'warm-wings').blocked, null)
  const withDry = freshLiving(SEED)
  withDry.readings.push(count(calm, 10, 1, 0, 1), count(calm + 60, 22, 4, 1, 1))
  assert.equal(progressOf(withDry, 'warm-wings').blocked, null)
})

test('readings without their measurement extras cannot open a pattern', () => {
  let fakeN = 0
  const mk = (over: Partial<Reading> & Pick<Reading, 'specimen'>): Reading => ({
    n: ++fakeN,
    investigation: 'tree-height',
    taxon: 'oak',
    region: 'valley',
    t: START,
    value: 10,
    unit: 'm',
    grade: 'exact',
    ...over,
    specimen: over.specimen,
  })
  const oaks = all.filter((s) => s.taxon === 'oak').slice(0, 2)
  const bare = freshLiving(SEED)
  bare.readings.push(
    mk({ n: 1, specimen: oaks[0].id, t: START, value: 10 }),
    mk({ n: 2, specimen: oaks[1].id, t: START + 5, value: 20 }),
  )
  assert.notEqual(progressOf(bare, 'one-sun').blocked, null)
  const post = first((s) => s.taxon === 'signpost')
  const shadow = (n: number, t: number, extra: Record<string, number | string>) =>
    reading({ investigation: 'shadow-bearing', specimen: post.id, taxon: post.taxon, t, value: 0, unit: '°', extra })
  const noLength = freshLiving(SEED)
  noLength.readings.push(
    shadow(1, 171 * DAY + 720, { hour: 12, dayOfYear: 171 }),
    shadow(2, 354 * DAY + 720, { hour: 12, dayOfYear: 354 }),
  )
  assert.notEqual(progressOf(noLength, 'long-winter-shadow').blocked, null)
  const patch = first((s) => s.taxon === 'foxglove' && !!s.patch)
  const visits = (n: number, t: number, temperature: number) =>
    reading({
      investigation: 'flower-visitors',
      specimen: patch.id,
      taxon: 'foxglove',
      t,
      value: temperature > 15 ? 4 : 1,
      unit: 'visits in 30 s',
      extra: { temperature, sunny: temperature > 15 ? 1 : 0 },
    })
  const noTemp = freshLiving(SEED)
  noTemp.readings.push(visits(1, START, 22), visits(2, START + 60, 10))
  assert.notEqual(progressOf(noTemp, 'warm-wings').blocked, null)
})

test('the shrub stage hint is the same whichever stage is right', () => {
  for (const id of ['bramble', 'bilberry', 'dogrose', 'hazel']) {
    const s = first((x) => x.taxon === id)
    const hints = new Set<string>()
    for (let d = 0; d < 365; d += 7) {
      const l = freshLiving(SEED)
      l.t = d * DAY + 720
      l.kit = [...FULL]
      const a = availability('shrub-fruit', s, l)
      if (!a.ok) continue
      const proc = plan('shrub-fruit', s, l)
      const stage = proc.steps.find((x) => x.label === 'Stage')
      if (stage?.type === 'choice') hints.add(stage.hint)
    }
    assert.equal(hints.size <= 1, true, `${id}: ${[...hints].join(' | ')}`)
  }
})

test('every slot has an invitation that asks or suggests, and every wrong idea has its own reply', () => {
  const sentences = (x: string) => x.split(/[.?!](?:\s|$)/).filter(Boolean).length
  const plain = (x: string) => !/—|\.\.|Not quite|wrong|incorrect/i.test(x)
  for (const p of Object.values(patterns)) {
    assert.equal(invites[p.id].length, p.slots.length, p.id)
    for (const x of invites[p.id]) assert.ok(x.length > 15 && x.length <= 130 && plain(x), x)
    assert.equal(replies[p.id].length, p.conclusion.choices.length, p.id)
    replies[p.id].forEach((x, i) => {
      if (i === p.conclusion.answer) return assert.equal(x, '', p.id)
      assert.ok(x.length > 20 && sentences(x) <= 3 && plain(x), x)
      assert.ok(!x.includes(p.conclusion.choices[p.conclusion.answer]), 'gives the answer away: ' + x)
    })
    const said = replies[p.id].filter(Boolean)
    assert.equal(new Set(said).size, said.length, 'each idea gets its own reply: ' + p.id)
  }
})

test('a pattern with something missing says which reading comes next, and knows a reading that would fill it', () => {
  const l = freshLiving(SEED)
  l.kit = [...FULL]
  const granite = first((s) => s.taxon === 'granite'),
    basalt = first((s) => s.taxon === 'basalt')
  const start = progressOf(l, 'rock-families')
  assert.deepEqual(start.next, { slot: 0, invite: invites['rock-families'][0] })
  const t = when((t) => can('rock-look', granite)(t) && can('rock-look', basalt)(t))
  take(l, 'rock-look', granite, t)
  const p = progressOf(l, 'rock-families')
  assert.equal(p.next?.slot, 1)
  const other = { ...l, readings: [] as Living['readings'] }
  take(other, 'rock-look', basalt, t + 1)
  assert.equal(wouldFill(p, other.readings[0], SEED), false, 'another once-molten rock is no help')
  const sand = first((s) => s.taxon === 'sandstone')
  take(other, 'rock-look', sand, when(can('rock-look', sand)))
  assert.equal(wouldFill(p, other.readings[1], SEED), true, 'a rock made of old sand is')
})
