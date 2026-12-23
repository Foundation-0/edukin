import test from 'node:test'
import assert from 'node:assert/strict'
import {
  availability,
  examine,
  gradeStep,
  investigations,
  investigationsFor,
  ownResult,
  plan,
  record,
} from '../src/living/investigations'
import { dryYears, specimensOf, stoneRing, JUNE_SUNRISE } from '../src/living/specimens'
import { freshLiving } from '../src/living/state'
import { riverFactor, skyAt } from '../src/living/almanac'
import { taxon } from '../src/living/taxa'
import { DAY, START } from '../src/living/types'
import type { InvestigationId, Living, Procedure, Specimen, Step } from '../src/living/types'

const all = specimensOf('valley')
const ids = Object.keys(investigations) as InvestigationId[]
const FULL = [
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
] as const

/** A save at time `t` with every instrument. */
function living(t: number, seed = 7): Living {
  const l = freshLiving(seed)
  l.t = t
  l.kit = [...FULL]
  return l
}

/** First minute (every 10 from START) at which the specimen offers the investigation. */
function findTime(id: InvestigationId, s: Specimen, seed = 7, from = START, days = 400): Living | null {
  for (let t = from; t < from + days * DAY; t += 10) {
    const l = living(t, seed)
    if (availability(id, s, l).ok) return l
  }
  return null
}
const first = (pred: (s: Specimen) => boolean) => all.find(pred)!
const subject: Record<InvestigationId, () => Specimen> = {
  'tree-height': () => first((s) => s.taxon === 'oak'),
  'tree-girth': () => first((s) => s.taxon === 'pine'),
  'tree-rings': () => first((s) => s.taxon === 'oak' && (s.tree?.age ?? 0) >= 30),
  'tree-leaf': () => first((s) => s.taxon === 'birch'),
  'shrub-fruit': () => first((s) => s.taxon === 'bramble'),
  'flower-visitors': () => first((s) => s.taxon === 'clover'),
  'flower-look': () => first((s) => s.taxon === 'waterlily'),
  'fungus-look': () => first((s) => s.taxon === 'flyagaric'),
  'rock-look': () => first((s) => s.taxon === 'marble'),
  'rock-scratch': () => first((s) => s.taxon === 'slate'),
  'rock-acid': () => first((s) => s.taxon === 'limestone'),
  'water-speed': () => first((s) => s.water?.bank === 'outer'),
  'water-temp': () => first((s) => s.kind === 'water'),
  'air-temp': () => first((s) => s.taxon === 'cottage'),
  'shadow-bearing': () => first((s) => s.taxon === 'signpost'),
  'stone-sight': () => stoneRing().centre,
  'thunder-time': () => first((s) => s.taxon === 'cottage'),
  'compass-swing': () => first((s) => s.taxon === 'magnetite'),
  'wheel-turns': () => first((s) => s.taxon === 'waterwheel'),
  'log-count': () => first((s) => s.taxon === 'deadlog'),
  'pond-dip': () => first((s) => s.taxon === 'pond'),
  'moss-squeeze': () => first((s) => s.taxon === 'sphagnum'),
  'drip-time': () => first((s) => s.feature === 'stalactite'),
}

function scenario(id: InvestigationId) {
  const s = subject[id]()
  let l = findTime(id, s)
  // stone-sight needs a clear dawn; try other weather histories if the first one never gives one
  for (let seed = 1; !l && seed < 40; seed++) l = findTime(id, s, seed, START, 400)
  assert.ok(l, `${id} is available at some time`)
  return { s, l: l! }
}

const exactAnswer = (st: Step): number => {
  switch (st.type) {
    case 'gauge': {
      const half = st.scale.division / 2
      return Math.round(st.truth / half) * half
    }
    case 'choice':
      return st.answer
    case 'apply':
      return 0
    default:
      return st.truth
  }
}
const closeAnswer = (st: Step): number | null => {
  switch (st.type) {
    case 'gauge':
      return exactAnswer(st) + st.scale.division / 2
    case 'count':
      return st.truth >= 3 ? st.truth + 1 : null
    case 'timing':
      return st.truth + Math.max(0.3, 0.03 * st.truth) + 0.1
    case 'calc':
      return st.truth * (1 + st.tolerance * 1.5)
    default:
      return null
  }
}

test('the table covers every id and each specimen kind gets sensible investigations', () => {
  assert.equal(ids.length, 23)
  for (const id of ids) assert.equal(investigations[id].id, id)
  const ofTaxon = (t: string) => investigationsFor(first((s) => s.taxon === t)).map((i) => i.id)
  assert.deepEqual(ofTaxon('oak'), ['tree-height', 'tree-girth', 'tree-rings', 'tree-leaf'])
  assert.deepEqual(ofTaxon('granite'), ['rock-look', 'rock-scratch', 'rock-acid'])
  assert.deepEqual(ofTaxon('river'), ['water-speed', 'water-temp'])
  assert.ok(ofTaxon('standingstone').includes('stone-sight'))
  assert.ok(!ofTaxon('cottage').includes('stone-sight'))
  assert.ok(ofTaxon('clover').includes('flower-visitors'))
  assert.deepEqual(ofTaxon('bramble'), ['shrub-fruit'])
  assert.deepEqual(ofTaxon('flyagaric'), ['fungus-look'])
})

test('every investigation runs on a real specimen: exact answers give exact, near answers give close', () => {
  for (const id of ids) {
    const { s, l } = scenario(id)
    const p = plan(id, s, l)
    assert.equal(p.investigation, id)
    assert.equal(p.specimen, s.id)
    assert.ok(p.steps.length >= 1)
    for (const st of p.steps) {
      assert.equal(gradeStep(st, exactAnswer(st)).grade, 'exact', `${id} ${st.type} ${st.label}`)
      const near = closeAnswer(st)
      if (near !== null) assert.equal(gradeStep(st, near).grade, 'close', `${id} ${st.type} close`)
    }
    const before = l.readings.length
    const r = record(l, p, 'exact')
    assert.equal(l.readings.length, before + 1)
    assert.equal(r.value, p.result.value)
    assert.equal(r.taxon, s.taxon)
    assert.ok(l.seen.includes(s.id))
    assert.equal(l.known.includes(s.taxon), p.identifies)
  }
})

test('plans are reproducible: the same state gives deeply equal procedures', () => {
  for (const id of ids) {
    const { s, l } = scenario(id)
    assert.deepEqual(plan(id, s, l), plan(id, s, l))
    const again = living(l.t, l.seed)
    assert.deepEqual(plan(id, s, l), plan(id, s, again))
  }
})

test('gauge scales hold the truth, carry the right unit chip and keep readings fine enough', () => {
  for (const id of ids) {
    const { s, l } = scenario(id)
    for (const st of plan(id, s, l).steps) {
      if (st.type !== 'gauge') continue
      assert.ok(st.truth >= st.scale.min && st.truth <= st.scale.max, `${id} truth on scale`)
      assert.ok(st.scale.units.includes(st.scale.unit))
      assert.equal(new Set(st.scale.units).size, 3)
      assert.ok(Number.isInteger(Math.round((st.scale.max - st.scale.min) / st.scale.division)))
    }
  }
  // the shadow tapes carry 25 divisions so half-mark slips stay inside the 8 percent of the sum
  const { s, l } = scenario('tree-height')
  for (const st of plan('tree-height', s, l).steps)
    if (st.type === 'gauge') assert.equal(Math.round(st.scale.max / st.scale.division), 25)
})

const params = (p: Procedure) => p.steps.map((st) => st.scene.params)
test('scene params follow the binding table', () => {
  const keys = (id: InvestigationId, scene: string, want: string[]) => {
    const { s, l } = scenario(id)
    const p = plan(id, s, l)
    const sc = p.steps.map((st) => st.scene).filter((x) => x.id === scene)
    assert.ok(sc.length, `${id} sends ${scene}`)
    for (const x of sc) for (const k of want) assert.ok(k in x.params, `${id} ${scene} has ${k}`)
  }
  keys('tree-height', 'tree-shadow', ['height', 'sunElevation', 'treeShadow', 'stickShadow', 'target', 'max'])
  keys('tree-girth', 'tree-girth', ['girth', 'max'])
  keys('tree-rings', 'tree-core', ['rings', 'thin'])
  keys('tree-leaf', 'leaf', ['shape', 'margin', 'evergreen'])
  keys('shrub-fruit', 'shrub', ['state', 'count'])
  keys('flower-visitors', 'flower-patch', ['visitors', 'seconds', 'colour'])
  keys('flower-look', 'flower', ['colour', 'parts'])
  keys('fungus-look', 'fungus', ['role', 'fruiting'])
  keys('rock-look', 'rock-face', ['texture', 'layered', 'fossil', 'colour'])
  keys('rock-scratch', 'rock-scratch', ['hardness'])
  keys('rock-acid', 'rock-acid', ['fizzes'])
  keys('water-speed', 'river-float', ['speed', 'distance', 'bank'])
  keys('water-temp', 'thermometer', ['value', 'where', 'min', 'max'])
  keys('air-temp', 'thermometer', ['value', 'where', 'min', 'max'])
  keys('shadow-bearing', 'compass', ['bearing', 'length'])
  keys('stone-sight', 'stones', ['sunAzimuth', 'stones', 'event'])
  const { s, l } = scenario('tree-height')
  const [a, b] = params(plan('tree-height', s, l))
  assert.equal(a.target, 'stick')
  assert.equal(b.target, 'tree')
  assert.equal(a.treeShadow, b.treeShadow)
})

test('tree-height: shadows give the height from the stick ratio', () => {
  const { s, l } = scenario('tree-height')
  const sky = skyAt(l.t, l.seed)
  assert.ok(sky.sunny && sky.sun.elevation >= 10)
  const p = plan('tree-height', s, l)
  assert.ok(Math.abs(p.result.value - s.tree!.height) <= 0.05)
  const [stick, tree] = p.steps as Extract<Step, { type: 'gauge' }>[]
  assert.ok(Math.abs(stick.truth - 1 / Math.tan((sky.sun.elevation * Math.PI) / 180)) < 1e-9)
  assert.ok(Math.abs(tree.truth / stick.truth - s.tree!.height) < 1e-9)
  // a tall tree and a short one under the same Sun keep one ratio
  const other = all.find((t) => t.taxon === 'oak' && t.tree && Math.abs(t.tree.height - s.tree!.height) > 3)!
  const q = plan('tree-height', other, l)
  assert.ok(Math.abs(q.result.value - other.tree!.height) <= 0.05)
})

test('tree-girth: reads the tape and estimates the age from the species rate', () => {
  const { s, l } = scenario('tree-girth')
  const p = plan('tree-girth', s, l)
  assert.equal(p.result.unit, 'cm')
  assert.ok(Math.abs(p.result.value - s.tree!.girth) <= 0.05)
  assert.equal(p.result.extra!.estimatedAge, Math.round(s.tree!.girth / taxon('pine').tree!.girthRate))
  assert.match(p.meaning, /rough/)
  assert.match(p.meaning, /core/)
  const prompt = (p.steps[1] as { prompt: string }).prompt
  assert.ok(prompt.includes(String(taxon('pine').tree!.girthRate)))
})

test('tree-rings: age is the truth and the thin years are the dry years the tree lived through', () => {
  const { s, l } = scenario('tree-rings')
  const p = plan('tree-rings', s, l)
  const count = p.steps[0]
  assert.equal(count.type === 'count' && count.truth, s.tree!.age)
  assert.equal(p.result.value, s.tree!.age)
  const want = dryYears().filter((y) => y <= s.tree!.age)
  assert.deepEqual(String(p.result.extra!.thin).split(',').map(Number), want)
  const choice = p.steps[1]
  assert.equal(choice.type, 'choice')
  if (choice.type === 'choice') {
    assert.equal(choice.choices[choice.answer], want.join(', '))
    assert.equal(new Set(choice.choices).size, choice.choices.length)
  }
  const core = params(p)[0]
  const rings = core.rings as number[]
  const thin = core.thin as number[]
  assert.equal(rings.length, s.tree!.age)
  for (const i of thin) assert.ok(want.includes(s.tree!.age - i))
  // the marked rings really are thinner than the ones on either side
  for (const i of thin) {
    const around = [rings[i - 1], rings[i + 1]].filter(
      (x) => x !== undefined && !thin.includes(rings.indexOf(x)),
    )
    for (const w of around) assert.ok(rings[i] < w)
  }
  // close counts: off by two is close for a tree of this age
  assert.equal(gradeStep(count, s.tree!.age + 2).grade, 'close')
  assert.equal(gradeStep(count, s.tree!.age + 5).grade, 'off')
})

test('tree-rings refuses trees younger than 8 years and tree-leaf is refused on bare winter trees', () => {
  const young = all.find((s) => s.tree && s.tree.age < 8)!
  assert.ok(young)
  const a = availability('tree-rings', young, living(START))
  assert.equal(a.ok, false)
  assert.match(a.ok ? '' : a.why, /too young/)
  const oak = first((s) => s.taxon === 'oak')
  const winter = findTime('tree-leaf', oak)!
  assert.ok(winter)
  const bare = living(354 * DAY + 12 * 60)
  assert.equal(skyAt(bare.t, bare.seed).season, 'winter')
  const w = availability('tree-leaf', oak, bare)
  assert.equal(w.ok, false)
  assert.match(w.ok ? '' : w.why, /no leaves to look at/)
  // a pine keeps its needles
  assert.equal(
    availability(
      'tree-leaf',
      first((s) => s.taxon === 'pine'),
      bare,
    ).ok,
    true,
  )
})

test('tree-leaf: the key ends in the right species for every tree taxon', () => {
  const l = living(START)
  for (const id of ['oak', 'willow', 'birch', 'alder', 'apple', 'pine', 'spruce'] as const) {
    const s = first((x) => x.taxon === id)
    const p = plan('tree-leaf', s, l)
    assert.equal(p.steps.length, 3)
    assert.equal(p.identifies, true)
    assert.ok(p.result.text.startsWith(taxon(id).common))
    const sc = p.steps[0].scene.params
    assert.equal(sc.shape, taxon(id).tree!.leaf)
    for (const st of p.steps) assert.equal(st.type, 'choice')
  }
})

test('shrub-fruit follows the calendar and the picked record', () => {
  const s = first((x) => x.taxon === 'bramble')
  const ripeDay = 230
  const l = living(ripeDay * DAY + 12 * 60)
  const p = plan('shrub-fruit', s, l)
  // stems, leaves, stage, then the count of ripe fruit
  assert.equal(p.steps.length, 4)
  assert.equal(p.steps[0].scene.params.state, 'ripe')
  assert.ok(p.result.value >= 1)
  assert.equal(p.result.unit, 'blackberries')
  assert.equal(p.identifies, true)
  l.picked[s.id] = ripeDay
  const q = plan('shrub-fruit', s, l)
  assert.equal(q.steps.length, 3)
  assert.equal(q.steps[0].scene.params.state, 'picked')
  assert.equal(q.result.value, 0)
  const winter = plan('shrub-fruit', s, living(10 * DAY + 12 * 60))
  assert.equal(winter.steps[0].scene.params.state, 'bare')
  // A bare bush in winter has no leaves to key, so it names nothing and says so.
  assert.equal(winter.identifies, false)
  assert.equal(winter.steps.length, 2)
  assert.match(winter.result.text, /Come back when it has leaves/)
  assert.doesNotMatch(winter.result.text + winter.result.unit, /bramble|blackberr/i)
  const stage = winter.steps[1]
  assert.ok(stage.type === 'choice' && /^Bare branches/.test(stage.choices[stage.answer]))
  // In leaf and with nothing on it (late April) the option matches the picture, and the name is earned by a key.
  const spring = plan('shrub-fruit', s, living(120 * DAY + 12 * 60))
  assert.equal(spring.steps[0].scene.params.state, 'bare')
  assert.equal(spring.identifies, true)
  const sp = spring.steps[2]
  assert.ok(sp.type === 'choice' && /^Leaves only/.test(sp.choices[sp.answer]))
  const key = spring.steps[0]
  assert.ok(
    key.type === 'choice' &&
      /prickles/.test(key.choices[key.answer]) &&
      !/Smooth/.test(key.choices[key.answer]),
  )
  // every shrub gets a stems step and, in leaf, a leaves step that differ between look-alikes
  for (const id of ['bramble', 'dogrose', 'hazel', 'bilberry'] as const) {
    const x = first((t) => t.taxon === id)
    const q2 = plan('shrub-fruit', x, living(230 * DAY + 12 * 60))
    assert.equal(q2.steps[1].type, 'choice')
    if (q2.steps[1].type === 'choice') assert.equal(q2.steps[1].choices.length, 2, id)
  }
})

test('flower-visitors: counts follow warmth and sun, and are refused out of flower or in the dark', () => {
  const s = first((x) => x.taxon === 'clover')
  const flowers = taxon('clover').flower!.flowers
  const day = Math.round((flowers[0] + flowers[1]) / 2)
  const sunny = findTime('flower-visitors', s, 7, day * DAY, 40)
  assert.ok(sunny)
  const p = plan('flower-visitors', s, sunny!)
  assert.equal(p.result.unit, 'visits in 30 s')
  assert.equal(typeof p.result.extra!.temperature, 'number')
  assert.ok(p.result.extra!.sunny === 0 || p.result.extra!.sunny === 1)
  const st = p.steps[0]
  assert.equal(st.type === 'count' && st.truth, p.result.value)
  assert.equal(p.steps[0].scene.params.seconds, 10)
  assert.equal(p.steps[0].scene.params.span, 30)
  assert.doesNotMatch(p.meaning, /Insects need warmth/)
  const off = availability('flower-visitors', s, living(10 * DAY + 12 * 60))
  assert.equal(off.ok, false)
  assert.match(off.ok ? '' : off.why, /No flowers are open/)
  const night = availability('flower-visitors', s, living(day * DAY + 2 * 60))
  assert.equal(night.ok, false)
  assert.match(night.ok ? '' : night.why, /dark/)
})

test('flower-look and fungus-look identify, and fungi need damp soil in season', () => {
  const lily = first((x) => x.taxon === 'waterlily')
  const lf = findTime('flower-look', lily)!
  const p = plan('flower-look', lily, lf)
  assert.equal(p.identifies, true)
  assert.equal(p.steps.length, 3)
  assert.equal(p.steps[0].scene.params.colour, 'white')
  const agaric = first((x) => x.taxon === 'flyagaric')
  const dry = availability('fungus-look', agaric, living(10 * DAY + 12 * 60))
  assert.equal(dry.ok, false)
  assert.match(dry.ok ? '' : dry.why, /later in the year/)
  const fl = findTime('fungus-look', agaric)!
  assert.ok(fl)
  const q = plan('fungus-look', agaric, fl)
  assert.equal(q.steps[0].scene.params.underside, 'gills')
  assert.equal(q.steps[0].scene.params.role, 'mycorrhizal')
  const bracket = first((x) => x.taxon === 'bracket')
  const bl = findTime('fungus-look', bracket)!
  assert.equal(plan('fungus-look', bracket, bl).steps[0].scene.params.underside, 'pores')
})

test('rock-look names every rock; rock-scratch brackets every rock; rock-acid matches the traits', () => {
  const l = living(START)
  for (const id of ['granite', 'basalt', 'sandstone', 'limestone', 'marble', 'slate', 'quartz'] as const) {
    const s = first((x) => x.taxon === id)
    const r = taxon(id).rock!
    const look = plan('rock-look', s, l)
    // marble and quartz look alike, so only a test on the rock names them, and the family
    // question (which would be a guess by elimination) is asked only once that test is in the log
    const alike = id === 'marble' || id === 'quartz'
    assert.equal(look.steps.length, alike ? 3 : 4, id)
    assert.equal(look.result.extra!.family, alike ? undefined : r.family, id)
    assert.equal(look.identifies, !alike, id)
    assert.equal(look.steps[0].scene.params.texture, r.texture)
    if (alike) {
      const tested = living(START)
      tested.readings.push({
        n: 1,
        investigation: 'rock-acid',
        specimen: s.id,
        taxon: id,
        region: s.region,
        t: START,
        value: 0,
        unit: 'fizz',
        grade: 'exact',
      })
      const retested = plan('rock-look', s, tested)
      assert.equal(retested.identifies, true, id)
      assert.equal(retested.steps.length, 4, id)
      assert.equal(retested.result.extra!.family, r.family, id)
    }
    // the texture and the fossil answers never contradict the picture
    const tex = look.steps[0],
      fos = look.steps[2]
    if (tex.type === 'choice' && fos.type === 'choice' && /shell/i.test(tex.choices[tex.answer]))
      assert.ok(
        fos.choices[fos.answer] === 'Yes, one whole shell' || fos.choices[fos.answer] === 'No whole shell',
      )
    const fam = look.steps[3]
    if (fam) assert.ok(fam.type === 'choice' && /: |single mineral/.test(fam.choices[fam.answer]))
    assert.equal(look.steps[0].scene.params.fossil, s.rock!.hasFossil ? 1 : 0)
    const scratch = plan('rock-scratch', s, l)
    const { low, high } = scratch.result.extra as { low: number; high: number }
    assert.ok(r.hardness >= low && r.hardness <= high, `${id} hardness ${r.hardness} in ${low}-${high}`)
    assert.equal(scratch.result.value, (low + high) / 2)
    const apply = scratch.steps[0]
    assert.equal(apply.type, 'apply')
    if (apply.type === 'apply') {
      assert.equal(apply.tools.length, 3)
      for (const [i, h] of [2.5, 3.5, 5.5].entries())
        assert.equal(/A groove/.test(apply.tools[i].result), h >= r.hardness)
    }
    assert.equal(plan('rock-acid', s, l).result.value, r.fizzes ? 1 : 0)
  }
  assert.equal(
    plan(
      'rock-acid',
      first((x) => x.taxon === 'marble'),
      l,
    ).result.value,
    1,
  )
  assert.equal(
    plan(
      'rock-acid',
      first((x) => x.taxon === 'granite'),
      l,
    ).result.value,
    0,
  )
})

test('water-speed: base speed times the flow factor, with bank, pair and rain in the extras', () => {
  const outer = first((x) => x.water?.bank === 'outer')
  const inner = first((x) => x.water?.bank === 'inner')
  const noon = living(START + 4 * 60)
  const p = plan('water-speed', outer, noon)
  const speed = outer.water!.baseSpeed * riverFactor(noon.t, noon.seed)
  assert.equal(p.result.value, Math.round(speed * 100) / 100)
  assert.equal(p.result.extra!.bank, 'outer')
  assert.equal(p.result.extra!.pair, outer.water!.pair)
  assert.equal(typeof p.result.extra!.rain48, 'number')
  const timing = p.steps[0]
  assert.ok(timing.type === 'timing' && Math.abs(timing.truth - 10 / speed) < 1e-9)
  assert.ok(plan('water-speed', inner, noon).result.value < p.result.value)
  // after rain the river runs faster than in dry weather
  let wet: Living | null = null,
    dry: Living | null = null
  for (let t = START; t < START + 120 * DAY && !(wet && dry); t += 360) {
    const l = living(t + 6 * 60 + 600, 7)
    const f = riverFactor(l.t, l.seed)
    if (f > 1.25) wet ??= l
    if (f < 1.02) dry ??= l
  }
  assert.ok(wet && dry)
  assert.ok(plan('water-speed', outer, wet!).result.value > plan('water-speed', outer, dry!).result.value)
  const sc = p.steps[0].scene.params
  assert.equal(sc.distance, 10)
})

test('water-temp and air-temp read the thermometer, and air-temp pairs shade then Sun', () => {
  const river = first((x) => x.kind === 'water')
  const wt = plan('water-temp', river, living(START + 4 * 60))
  assert.equal(wt.result.unit, '°C')
  assert.equal(wt.steps[0].type, 'gauge')
  const cottage = first((x) => x.taxon === 'cottage')
  let l: Living | null = null
  for (let t = START; t < START + 300 * DAY && !l; t += 10) {
    const a = living(t),
      b = living(t + 5)
    if (skyAt(a.t, a.seed).sunny && skyAt(b.t, b.seed).sunny) l = a
  }
  assert.ok(l)
  const shade = plan('air-temp', cottage, l!)
  assert.equal(shade.result.extra!.inSun, 0)
  record(l!, shade, 'exact')
  l!.t += 5
  const sun = plan('air-temp', cottage, l!)
  assert.equal(sun.result.extra!.inSun, 1)
  assert.ok(sun.result.value > shade.result.value)
  assert.equal(sun.steps[1].scene.params.where, 'sun')
  record(l!, sun, 'exact')
  // after a pair the next one starts in the shade again
  assert.equal(plan('air-temp', cottage, l!).result.extra!.inSun, 0)
  // forcing works
  assert.equal(plan('air-temp', cottage, l!, { inSun: true }).result.extra!.inSun, 1)
  // the summit is cooler than the meadow at the same moment, in shade
  const high = all.filter((x) => x.kind === 'structure' && x.altitude > 150)[0]
  assert.ok(high)
  const meadow = living(START + 4 * 60)
  const up = plan('air-temp', high, meadow).result.value,
    down = plan('air-temp', cottage, meadow).result.value
  assert.ok(up < down - 0.5)
  assert.equal(plan('air-temp', high, meadow).result.extra!.altitude, Math.round(high.altitude))
})

test('shadow-bearing at noon points north and gets longer when the Sun is lower', () => {
  const post = first((x) => x.taxon === 'signpost')
  const noon = (day: number) => {
    for (let t = day * DAY + 12 * 60; t < (day + 30) * DAY; t += DAY) {
      const l = living(t)
      if (availability('shadow-bearing', post, l).ok) return l
    }
    return null
  }
  const summer = noon(165)!,
    winter = noon(340)!
  assert.ok(summer && winter)
  const a = plan('shadow-bearing', post, summer),
    b = plan('shadow-bearing', post, winter)
  for (const p of [a, b]) {
    const v = p.result.value
    assert.ok(Math.min(v, 360 - v) < 0.5, `bearing ${v} is north`)
    assert.equal(p.result.unit, '°')
  }
  assert.ok((b.result.extra!.length as number) > (a.result.extra!.length as number))
  assert.equal(a.result.extra!.dayOfYear, skyAt(summer.t, summer.seed).dayOfYear)
  assert.equal(a.steps.length, 2)
})

test('shadow-bearing and tree-height are refused with a reason when the Sun is missing', () => {
  const oak = first((x) => x.taxon === 'oak')
  const post = first((x) => x.taxon === 'signpost')
  const night = living(80 * DAY + 2 * 60)
  const a = availability('tree-height', oak, night)
  assert.equal(a.ok, false)
  assert.match(a.ok ? '' : a.why, /too dark/)
  // find a daylight moment under cloud
  let cloudy: Living | null = null
  for (let t = START; t < START + 200 * DAY && !cloudy; t += 30) {
    const l = living(t),
      sky = skyAt(l.t, l.seed)
    if (sky.daylight && sky.sun.elevation > 20 && sky.weather.state === 'rain') cloudy = l
  }
  assert.ok(cloudy)
  const c = availability('shadow-bearing', post, cloudy!)
  assert.equal(c.ok, false)
  assert.match(c.ok ? '' : c.why, /behind cloud/)
  // a low Sun is refused for height only
  let low: Living | null = null
  for (let t = START; t < START + 200 * DAY && !low; t += 5) {
    const l = living(t),
      sky = skyAt(l.t, l.seed)
    if (sky.sunny && sky.sun.elevation < 9) low = l
  }
  assert.ok(low)
  const h = availability('tree-height', oak, low!)
  assert.equal(h.ok, false)
  assert.match(h.ok ? '' : h.why, /too low/)
  assert.equal(availability('shadow-bearing', post, low!).ok, true)
})

test('missing instruments are refused with a plain reason; the stick and lens are always owned', () => {
  const oak = first((x) => x.taxon === 'oak')
  const l = living(START + 4 * 60)
  l.kit = []
  assert.equal(availability('tree-girth', oak, l).ok, true)
  const a = availability('tree-rings', oak, l)
  assert.equal(a.ok, false)
  assert.match(a.ok ? '' : a.why, /increment borer/)
  assert.equal(
    availability(
      'water-temp',
      first((x) => x.kind === 'water'),
      l,
    ).ok,
    false,
  )
  assert.equal(
    availability(
      'shrub-fruit',
      first((x) => x.taxon === 'bramble'),
      l,
    ).ok,
    true,
  )
  // not an investigation for this specimen
  assert.equal(availability('rock-acid', oak, living(START)).ok, false)
})

test('stone-sight: only at the centre stone, near sunrise or sunset, and the answer follows the Sun', () => {
  const ring = stoneRing()
  const outer = ring.stones[0].specimen
  const l = living(START + 4 * 60)
  const noCentre = availability('stone-sight', outer, living(START))
  assert.equal(noCentre.ok, false)
  assert.match(noCentre.ok ? '' : noCentre.why, /centre stone/)
  const noon = availability('stone-sight', ring.centre, living(START + 4 * 60))
  assert.equal(noon.ok, false)
  assert.match(noon.ok ? '' : noon.why, /dawn or dusk/)
  void l
  // find a clear dawn just after the June solstice sunrise
  let found: Living | null = null
  for (let seed = 1; seed < 60 && !found; seed++)
    for (let day = 168; day <= 174 && !found; day++) {
      const probe = skyAt(day * DAY, seed)
      const t = day * DAY + Math.round(probe.sunrise * 60) + 1
      const c = living(t, seed)
      if (availability('stone-sight', ring.centre, c).ok) found = c
    }
  assert.ok(found, 'a clear solstice dawn exists')
  const sky = skyAt(found!.t, found!.seed)
  const p = plan('stone-sight', ring.centre, found!)
  const st = p.steps[0]
  assert.equal(st.type, 'choice')
  if (st.type === 'choice') {
    // the stone has a plain bearing until the stone calendar is found
    assert.match(st.choices[st.answer], /^Stone at 56° \(north-east\)$/)
    assert.equal(st.choices.length, 4)
    const learned = living(found!.t, found!.seed)
    learned.patterns.push('stone-calendar')
    const q = plan('stone-sight', ring.centre, learned).steps[0]
    if (q.type === 'choice') assert.equal(q.choices[q.answer], 'Midsummer sunrise stone')
  }
  assert.ok(Math.abs(p.result.value - JUNE_SUNRISE) < 4)
  assert.equal(p.result.extra!.dayOfYear, sky.dayOfYear)
  assert.equal(p.steps[0].scene.params.event, 'sunrise')
  assert.equal((p.steps[0].scene.params.stones as number[]).length, 8)
  // well after sunrise the Sun is between stones
  let later: Living | null = null
  for (let t = found!.t; t < found!.t + 40 && !later; t++) {
    const c = living(t, found!.seed)
    if (
      availability('stone-sight', ring.centre, c).ok &&
      Math.abs(skyAt(t, c.seed).sun.azimuth - JUNE_SUNRISE) > 6
    )
      later = c
  }
  // the judgement is on the horizon, so a later minute in the window gives the same answer
  if (later) {
    const q = plan('stone-sight', ring.centre, later).steps[0]
    if (q.type === 'choice') assert.match(q.choices[q.answer], /^Stone at 56°/)
  }
})

test('gradeStep: gauge halves, units, wraparound, counts, timing, calc and choice', () => {
  const gauge: Step = {
    type: 'gauge',
    scene: { id: 'thermometer', taxon: 'river', seed: 1, params: {} },
    prompt: '',
    scale: { min: 0, max: 30, division: 1, unit: '°C', units: ['°C', '°F', 'K'] },
    truth: 12.3,
    label: '',
  }
  assert.equal(gradeStep(gauge, 12.5, '°C').grade, 'exact')
  assert.equal(gradeStep(gauge, 12, '°C').grade, 'close')
  assert.equal(gradeStep(gauge, 13, '°C').grade, 'close')
  const wrong = gradeStep(gauge, 15, '°C')
  assert.equal(wrong.grade, 'off')
  assert.match(wrong.hint, /too high/)
  assert.match(gradeStep(gauge, 9, '°C').hint, /too low/)
  const unit = gradeStep(gauge, 12.5, 'K')
  assert.equal(unit.grade, 'off')
  assert.match(unit.hint, /unit/)
  assert.equal(gradeStep(gauge, 12.5).grade, 'exact')
  const dial: Step = {
    ...gauge,
    scale: { min: 0, max: 360, division: 5, unit: '°', units: ['°', 'm', 'cm'] },
    truth: 359.2,
  }
  assert.equal(gradeStep(dial, 360, '°').grade, 'exact')
  assert.equal(gradeStep(dial, 0, '°').grade, 'exact')
  assert.equal(gradeStep(dial, 2.5, '°').grade, 'close')
  assert.equal(gradeStep(dial, 180, '°').grade, 'off')
  const count: Step = { type: 'count', scene: gauge.scene, prompt: '', truth: 40, label: '', unit: 'rings' }
  assert.equal(gradeStep(count, 40).grade, 'exact')
  assert.equal(gradeStep(count, 42).grade, 'close')
  assert.equal(gradeStep(count, 30).grade, 'off')
  assert.match(gradeStep(count, 30).hint, /missed/)
  const timing: Step = { type: 'timing', scene: gauge.scene, prompt: '', truth: 14, label: '' }
  assert.equal(gradeStep(timing, 14.2).grade, 'exact')
  assert.equal(gradeStep(timing, 14.7).grade, 'close')
  assert.equal(gradeStep(timing, 18).grade, 'off')
  const calc: Step = {
    type: 'calc',
    scene: gauge.scene,
    prompt: '',
    truth: 10,
    tolerance: 0.08,
    unit: 'm',
    label: '',
    hint: 'Divide.',
  }
  assert.equal(gradeStep(calc, 10.5, 'm').grade, 'exact')
  assert.equal(gradeStep(calc, 11.2, 'm').grade, 'close')
  assert.equal(gradeStep(calc, 14, 'm').hint, 'Divide.')
  assert.match(gradeStep(calc, 10, 'cm').hint, /unit/)
  const choice: Step = {
    type: 'choice',
    scene: gauge.scene,
    prompt: '',
    choices: ['a', 'b'],
    answer: 1,
    hint: 'Try b.',
    label: '',
  }
  assert.equal(gradeStep(choice, 1).grade, 'exact')
  assert.deepEqual(gradeStep(choice, 0), { grade: 'off', hint: 'Try b.' })
  assert.equal(gradeStep(choice, NaN).grade, 'off')
})

test('a player who reads each scale by eye still lands inside the tree-height tolerance', () => {
  // worst case: each reading is one half division off in the unlucky direction
  const oak = first((x) => x.taxon === 'oak')
  const tall = all.filter((x) => x.taxon === 'oak').sort((a, b) => b.tree!.height - a.tree!.height)[0]
  for (const s of [oak, tall]) {
    const l = findTime('tree-height', s)!
    const p = plan('tree-height', s, l)
    const [a, b, calc] = p.steps
    if (a.type !== 'gauge' || b.type !== 'gauge' || calc.type !== 'calc') throw new Error('shape')
    const mine = (exactAnswer(b) + b.scale.division / 2) / (exactAnswer(a) - a.scale.division / 2)
    assert.notEqual(gradeStep(calc, mine, 'm').grade, 'off', `ratio ${mine} vs ${calc.truth}`)
  }
})

test('record trims to 240, numbers readings, marks seen and is idempotent for known taxa', () => {
  const oak = first((x) => x.taxon === 'oak')
  const l = living(START + 4 * 60)
  const p = plan('tree-leaf', oak, l)
  const r1 = record(l, p, 'close')
  assert.equal(r1.n, 1)
  assert.equal(r1.grade, 'close')
  assert.deepEqual(l.known, ['oak'])
  assert.deepEqual(l.seen, [oak.id])
  for (let i = 0; i < 250; i++) record(l, plan('tree-girth', oak, l), 'exact')
  assert.equal(l.readings.length, 240)
  assert.equal(l.readings.at(-1)!.n, 251)
  assert.equal(l.next, 252)
  assert.deepEqual(l.known, ['oak'])
  const pine = first((x) => x.taxon === 'pine')
  examine(l, pine)
  examine(l, pine)
  assert.equal(l.seen.filter((x) => x === pine.id).length, 1)
  assert.equal(l.known.includes('pine'), false)
  const extra = record(l, plan('tree-rings', oak, l), 'exact')
  assert.equal(extra.extra!.thin, String(extra.extra!.thin))
  assert.notEqual(extra.extra, plan('tree-rings', oak, l).result.extra)
  assert.throws(() => record(l, { ...p, specimen: 'valley:nothing:0' }, 'exact'))
})

test('copy is plain: no em dashes, no empty text, units shown, and every step has a label', () => {
  for (const id of ids) {
    const { s, l } = scenario(id)
    const p = plan(id, s, l)
    const text = [p.meaning, p.result.text, p.result.unit]
    for (const st of p.steps) {
      text.push(st.prompt, st.label)
      if (st.type === 'choice') text.push(...st.choices, st.hint, ...Object.values(st.hints ?? {}))
      if (st.type === 'calc') text.push(st.hint, st.unit)
      if (st.type === 'apply') for (const t of st.tools) text.push(t.label, t.result)
      assert.ok(st.label.length > 0)
    }
    for (const t of text) {
      assert.ok(!/[—–]/.test(t), `${id}: dash in "${t}"`)
      assert.ok(t.length > 0 || t === p.result.unit)
    }
    assert.ok(p.result.unit.length > 0)
    assert.ok(p.meaning.length > 20)
  }
  for (const inv of Object.values(investigations)) assert.ok(!/[—–]/.test(inv.title + inv.asks))
})

test('a wrong idea gets a hint of its own that asks something and never names the answer', () => {
  const l = living(START)
  const looks: [InvestigationId, Specimen['kind']][] = [
    ['rock-look', 'rock'],
    ['tree-leaf', 'tree'],
    ['flower-look', 'flower'],
  ]
  let checked = 0
  for (const [id, kind] of looks)
    for (const s of all.filter((x) => x.kind === kind))
      for (const st of plan(id, s, l).steps) {
        if (st.type !== 'choice' || !st.hints) continue
        const said = st.choices.map((_, i) => (i === st.answer ? '' : gradeStep(st, i).hint))
        for (const [i, hint] of said.entries()) {
          if (i === st.answer || hint === st.hint) continue
          checked++
          assert.equal(gradeStep(st, i).grade, 'off')
          assert.ok(hint.trim().endsWith('?'), `${id} ${st.label}: "${hint}" leaves something to find out`)
          assert.ok(!hint.toLowerCase().includes(st.choices[st.answer].toLowerCase()), `${id}: "${hint}" gives it away`)
        }
        const own = said.filter((h) => h && h !== st.hint)
        assert.equal(new Set(own).size, own.length, `${id} ${st.label}: two wrong ideas, two hints`)
      }
  assert.ok(checked > 100, `only ${checked} hints were looked at`)
})
test('the rock family hints cover every wrong family and quote what the child wrote', () => {
  const l = living(START)
  const limestone = first((s) => s.taxon === 'limestone')
  const family = plan('rock-look', limestone, l).steps.at(-1)!
  const note = plan('rock-look', limestone, l).steps[0]
  if (family.type !== 'choice' || note.type !== 'choice') throw new Error('shape')
  const wrote = note.choices[note.answer].toLowerCase()
  for (let i = 0; i < family.choices.length; i++) {
    if (i === family.answer) continue
    const { hint } = gradeStep(family, i)
    assert.notEqual(hint, family.hint, family.choices[i])
    assert.ok(hint.toLowerCase().includes(`"${wrote}"`), hint)
  }
  assert.ok(!(family.choices[family.answer] in family.hints!), 'the right family has no hint')
})

test('choice steps have distinct options with the answer inside', () => {
  for (const id of ids) {
    const { s, l } = scenario(id)
    for (const st of plan(id, s, l).steps)
      if (st.type === 'choice') {
        assert.ok(st.answer >= 0 && st.answer < st.choices.length)
        assert.equal(new Set(st.choices).size, st.choices.length, `${id} ${st.label}`)
      }
  }
})

test('the answer position is not always first', () => {
  const l = living(START)
  const positions = new Set(
    all
      .filter((s) => s.kind === 'rock')
      .map((s) => {
        const st = plan('rock-look', s, l).steps[0]
        return st.type === 'choice' ? st.answer : -1
      }),
  )
  assert.ok(positions.size > 1)
})

test('stone-sight: the stones work for about a month either side of a solstice and a week at an equinox', () => {
  const ring = stoneRing()
  const days = (match: RegExp, from: number, to: number) => {
    const hit = new Set<number>()
    for (let d = from; d < to; d++) {
      const day = d % 365
      // morning sighting on that day, with fair weather forced by trying seeds
      const l = living(day * DAY + Math.round(skyAt(day * DAY, 7).sunrise * 60) + 5, 7)
      const sky = skyAt(l.t, 7)
      if (!sky.daylight) continue
      const st = plan('stone-sight', ring.centre, l).steps[0]
      if (st.type === 'choice' && match.test(st.choices[st.answer])) hit.add(day)
    }
    return hit.size
  }
  const winter = days(/^Stone at 124°/, 0, 365)
  const summer = days(/^Stone at 56°/, 0, 365)
  const equinox = days(/^Stone at 90°/, 0, 365)
  assert.ok(winter >= 40 && winter <= 70, `midwinter stone ${winter} days`)
  assert.ok(summer >= 40 && summer <= 70, `midsummer stone ${summer} days`)
  assert.ok(equinox >= 10 && equinox <= 30, `equinox stone ${equinox} days`)
})

test('own result: the child keeps their number and the tape value is a comparison', () => {
  const s = first((x) => x.taxon === 'oak')
  const l = findTime('tree-height', s)!
  const p = plan('tree-height', s, l)
  const mine = ownResultFor(p, 14)
  assert.ok(mine)
  assert.match(mine!.text, /14 m tall by your readings/)
  assert.match(mine!.meaning, new RegExp(`You worked out 14 m\\. A fine tape says ${p.result.value} m`))
})

test('tree-leaf records the distance to water; conifer steps are about the twig', () => {
  const pine = first((x) => x.taxon === 'pine')
  const p = plan('tree-leaf', pine, living(START))
  assert.equal(p.result.extra!.waterDistance, Math.round(pine.tree!.toWater))
  const last = p.steps[2]
  assert.ok(last.type === 'choice' && /needles/.test(last.prompt))
  assert.doesNotMatch(last.hint, /green|evergreen/)
})

test('flower-look: no true statement is offered as a wrong choice', () => {
  for (const id of ['dandelion', 'clover', 'daisy', 'foxglove', 'waterlily'] as const) {
    const f = first((x) => x.taxon === id)
    const st = plan('flower-look', f, living(START)).steps[2]
    assert.ok(st.type === 'choice')
    if (st.type !== 'choice') continue
    assert.equal(st.choices.length, 3)
    if (id === 'dandelion') assert.ok(st.choices.every((c) => !/crowd/.test(c)))
  }
})

test('rock-scratch: the fingernail never leaves metal, and the Mohs scale is explained', () => {
  const s = first((x) => x.taxon === 'granite')
  const p = plan('rock-scratch', s, living(START))
  const apply = p.steps[0]
  assert.ok(apply.type === 'apply')
  if (apply.type === 'apply') assert.doesNotMatch(apply.tools[0].result, /metal/)
  assert.match(p.meaning, /1 \(talc, very soft\) to 10 \(diamond/)
})

test('calc grader: a right sum rounded to one decimal gets a useful hint', () => {
  const st: Step = {
    type: 'calc',
    scene: { id: 'river-float', taxon: 'river', seed: 1, params: {} },
    prompt: '',
    truth: 0.346,
    tolerance: 0.03,
    unit: 'm/s',
    label: '',
    hint: 'Divide.',
  }
  assert.equal(gradeStep(st, 0.3, 'm/s').grade, 'off')
  assert.match(gradeStep(st, 0.3, 'm/s').hint, /Keep two decimal places/)
})

function ownResultFor(p: Procedure, mine: number) {
  return ownResult(p, [{ label: 'Tree height', figure: String(mine) }])
}

test('leaf keys wait for leaves: a bare oak in March is refused, then allowed in leaf', () => {
  const oak = first((s) => s.taxon === 'oak')
  assert.equal(availability('tree-leaf', oak, living(START)).ok, false)
  assert.equal(availability('tree-leaf', oak, living(160 * DAY + 12 * 60)).ok, true)
})
