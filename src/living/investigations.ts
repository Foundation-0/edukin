// Investigations: what the player can do to a specimen. Pure and deterministic. Every number a step
// asks for comes from the specimen's own data or from the almanac at `living.t`, so the same question asked
// twice under the same conditions gives the same answer.
//
// Simplifications (for docs/science.md):
// - Readings are taken to half a division. Scales always carry 25 divisions, so a half-division slip costs a
//   few percent at most, well inside the tolerance of the sums that follow.
// - Hardness from the scratch kit is a bracket, not a number. The result is the middle of the bracket
//   (the lowest bracket starts at Mohs 1 and the highest ends at Mohs 10).
// - A fungus's underside (gills or pores) and the colour words for rocks are common field-guide knowledge, kept
//   in small local tables because the taxon traits do not hold them.
// - The vinegar test treats a weak acid as fizzing on calcium carbonate (see taxa.ts).
// - The lens count of drawn flower parts (`parts`) is a picture detail, not a botanical claim.
import { DAY } from './types'
import { progress } from './patterns'
import { trimReadings } from './state'
import type {
  Availability,
  Grade,
  Investigation,
  InvestigationId,
  InstrumentId,
  Living,
  Minutes,
  Procedure,
  Reading,
  Scale,
  Scene,
  SceneId,
  Sky,
  Specimen,
  SpecimenKind,
  Step,
} from './types'
import {
  airTemperature,
  dateText,
  inLeaf,
  rainSince,
  recentRain,
  riverFactor,
  skyAt,
  soilMoisture,
  waterTemperature,
} from './almanac'
import {
  DECEMBER_SUNRISE,
  EQUINOX_SUNRISE,
  JUNE_SUNRISE,
  dryYears,
  fruitState,
  fruiting,
  inFlower,
  ringsOf,
  ripeCount,
  specimen,
  stoneRing,
  visitorsIn30s,
} from './specimens'
import { plural, taxon, taxa } from './taxa'

// ---------- small helpers ----------

const RAD = Math.PI / 180
const round = (v: number, d = 1) => {
  const m = 10 ** d
  return Math.round(v * m) / m
}
const mod = (a: number, n: number) => ((a % n) + n) % n
function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const sceneOf = (id: SceneId, s: Specimen, params: Scene['params']): Scene => ({
  id,
  taxon: s.taxon,
  seed: s.seed,
  params,
})
/** Puts the right option among wrong ones at a position fixed by the seed, so it is not always first. */
function place(correct: string, wrongs: string[], seed: number): { choices: string[]; answer: number } {
  const at = seed % (wrongs.length + 1)
  const choices = [...wrongs]
  choices.splice(at, 0, correct)
  return { choices, answer: at }
}
const chips = (correct: string, pool: [string, string], seed: number): [string, string, string] => {
  const out: string[] = [...pool]
  out.splice(seed % 3, 0, correct)
  return out as [string, string, string]
}

const DIVISIONS = 25
const NICE = [0.01, 0.02, 0.025, 0.05, 0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100]
/** A scale from zero with 25 divisions that comfortably holds the value. */
function span(value: number, unit: string, units: [string, string, string]): Scale {
  const division = NICE.find((d) => d * DIVISIONS >= value * 1.2) ?? 100
  return { min: 0, max: round(division * DIVISIONS, 3), division, unit, units }
}

const INSTRUMENT_NAME: Record<InstrumentId, string> = {
  stick: 'measuring stick and tape',
  lens: 'hand lens',
  thermometer: 'thermometer',
  stopwatch: 'stopwatch and cork',
  compass: 'compass',
  borer: 'increment borer',
  scratch: 'scratch kit',
  dropper: 'vinegar dropper',
  tally: 'tally counter',
  almanac: 'pocket almanac',
}

// ---------- the table ----------

export const investigations: Record<InvestigationId, Investigation> = {
  'tree-height': {
    id: 'tree-height',
    title: 'How tall is it?',
    asks: 'Use shadows to work out how tall this tree is.',
    instrument: 'stick',
    kinds: ['tree'],
  },
  'tree-girth': {
    id: 'tree-girth',
    title: 'Measure around the trunk',
    asks: 'Wrap a tape round the trunk and guess how old the tree is.',
    instrument: 'stick',
    kinds: ['tree'],
  },
  'tree-rings': {
    id: 'tree-rings',
    title: 'Read the rings',
    asks: 'Take a core and count the rings to find the true age.',
    instrument: 'borer',
    kinds: ['tree'],
  },
  'tree-leaf': {
    id: 'tree-leaf',
    title: 'Look at a leaf',
    asks: 'Answer three questions about a leaf to name the tree.',
    instrument: 'lens',
    kinds: ['tree'],
  },
  'shrub-fruit': {
    id: 'shrub-fruit',
    title: 'Flowers and fruit',
    asks: 'Say what stage the bush is in and count the ripe fruit.',
    instrument: null,
    kinds: ['shrub'],
  },
  'flower-visitors': {
    id: 'flower-visitors',
    title: 'Count the visitors',
    asks: 'Count the insects that land on the flowers in 30 seconds.',
    instrument: 'tally',
    kinds: ['flower'],
  },
  'flower-look': {
    id: 'flower-look',
    title: 'Look at the flower',
    asks: 'Look closely at one flower to find out what it is.',
    instrument: 'lens',
    kinds: ['flower'],
  },
  'fungus-look': {
    id: 'fungus-look',
    title: 'Look at the fungus',
    asks: 'Look under the cap and find out what it grows on.',
    instrument: 'lens',
    kinds: ['fungus'],
  },
  'rock-look': {
    id: 'rock-look',
    title: 'Look at the rock',
    asks: 'Study the grains, layers and marks to name the rock and its family.',
    instrument: 'lens',
    kinds: ['rock'],
  },
  'rock-scratch': {
    id: 'rock-scratch',
    title: 'Scratch test',
    asks: 'Scratch it with a fingernail, a coin and a nail to bracket its hardness.',
    instrument: 'scratch',
    kinds: ['rock'],
  },
  'rock-acid': {
    id: 'rock-acid',
    title: 'Vinegar test',
    asks: 'Drop vinegar on it and see whether it fizzes.',
    instrument: 'dropper',
    kinds: ['rock'],
  },
  'water-speed': {
    id: 'water-speed',
    title: 'How fast is the river?',
    asks: 'Time a cork floating 10 metres, then work out the speed.',
    instrument: 'stopwatch',
    kinds: ['water'],
  },
  'water-temp': {
    id: 'water-temp',
    title: 'Water temperature',
    asks: 'Read the temperature of the river.',
    instrument: 'thermometer',
    kinds: ['water'],
  },
  'air-temp': {
    id: 'air-temp',
    title: 'Air temperature',
    asks: 'Read the air temperature here, in the shade or in the Sun.',
    instrument: 'thermometer',
    kinds: ['structure'],
  },
  'shadow-bearing': {
    id: 'shadow-bearing',
    title: 'Which way is the shadow?',
    asks: 'Read the direction and length of a stick shadow.',
    instrument: 'compass',
    kinds: ['structure'],
  },
  'stone-sight': {
    id: 'stone-sight',
    title: 'Sight along the stones',
    asks: 'At sunrise or sunset, say which stone the Sun stands over.',
    instrument: null,
    kinds: ['structure'],
  },
}

/** The investigation that puts a name to each kind of living thing or rock. */
export const namedBy: Partial<Record<SpecimenKind, InvestigationId>> = {
  tree: 'tree-leaf',
  shrub: 'shrub-fruit',
  flower: 'flower-look',
  fungus: 'fungus-look',
  rock: 'rock-look',
}

export function investigationsFor(s: Specimen): Investigation[] {
  return Object.values(investigations).filter((inv) => {
    if (!inv.kinds.includes(s.kind)) return false
    if (inv.id === 'stone-sight') return s.taxon === 'standingstone'
    if (inv.id === 'flower-visitors') return !!s.patch
    return true
  })
}

// ---------- availability ----------

const no = (why: string): Availability => ({ ok: false, why })
const yes: Availability = { ok: true }
const owns = (living: Living, id: InstrumentId) => id === 'stick' || id === 'lens' || living.kit.includes(id)
const MIN_TREE_AGE = 8
const MIN_SUN = 10
const SIGHT_MINUTES = 40

/** Why direct Sun is missing, or null when shadows will fall. */
function noSun(sky: Sky): string | null {
  if (sky.sunny) return null
  if (!sky.daylight) return 'The Sun is down. Shadows need direct sunlight.'
  if (sky.weather.fog) return 'Fog hides the Sun. Shadows need direct light.'
  if (sky.sun.elevation < 4) return 'The Sun is too low to cast a clear shadow.'
  return 'The Sun is behind cloud. Shadows need direct light.'
}
const windowText = ([a, b]: [number, number]) =>
  `${dateText(a * DAY).split(',')[0]} to ${dateText(b * DAY).split(',')[0]}`

/** Is the Sun above the horizon and within 40 minutes of rising or setting, with clear sight of it? */
function sightWindow(sky: Sky): 'sunrise' | 'sunset' | null {
  if (!sky.daylight || sky.weather.fog || sky.weather.state === 'overcast') return null
  if (sky.weather.state === 'rain' || sky.weather.state === 'storm') return null
  const since = (sky.hour - sky.sunrise) * 60,
    until = (sky.sunset - sky.hour) * 60
  if (since >= 0 && since <= SIGHT_MINUTES) return 'sunrise'
  if (until >= 0 && until <= SIGHT_MINUTES) return 'sunset'
  return null
}

export function availability(id: InvestigationId, s: Specimen, living: Living): Availability {
  const inv = investigations[id]
  if (!inv || !investigationsFor(s).some((i) => i.id === id)) return no('You cannot do that to this.')
  if (inv.instrument && !owns(living, inv.instrument))
    return no(
      `You do not have the ${INSTRUMENT_NAME[inv.instrument]} yet. A lesson with a team member earns it.`,
    )
  const sky = skyAt(living.t, living.seed)
  const tx = taxon(s.taxon)
  if (id === 'stone-sight') {
    if (s.id !== stoneRing().centre.id) return no('Stand at the centre stone to sight along the ring.')
    if (!sightWindow(sky))
      return no(
        'The Sun must be in clear sky and within 40 minutes of rising or setting. Come at dawn or dusk.',
      )
    return yes
  }
  if (!sky.daylight) return no('It is too dark to see. Come back after sunrise.')
  switch (id) {
    case 'tree-height': {
      const why = noSun(sky)
      if (why) return no(why)
      if (sky.sun.elevation < MIN_SUN)
        return no(
          `The Sun is too low. Wait until it is at least ${MIN_SUN} degrees up, or the shadow runs too long.`,
        )
      return yes
    }
    case 'shadow-bearing': {
      const why = noSun(sky)
      return why ? no(why) : yes
    }
    case 'tree-rings':
      return (s.tree?.age ?? 0) < MIN_TREE_AGE
        ? no(`This tree is too young to core. Its trunk is too thin for the borer.`)
        : yes
    case 'tree-leaf':
      return tx.tree && !tx.tree.evergreen && !inLeaf(s.taxon, sky.dayOfYear, s.seed)
        ? no('This tree has no leaves to look at now. Come back when it is in leaf.')
        : yes
    case 'flower-visitors':
    case 'flower-look': {
      if (inFlower(s, sky.dayOfYear)) return yes
      const r = tx.flower?.flowers
      return no(`No flowers are open now.${r ? ` It flowers from ${windowText(r)}.` : ''}`)
    }
    case 'fungus-look': {
      if (fruiting(s, soilMoisture(living.t, living.seed), sky.dayOfYear)) return yes
      return fruiting(s, 1, sky.dayOfYear)
        ? no('The soil is too dry for caps to show. Come back after rain.')
        : no('No caps are showing. This fungus fruits later in the year.')
    }
    default:
      return yes
  }
}

// ---------- grading ----------

const EPS = 1e-9
const circular = (s: Scale) => s.max - s.min === 360

/** Exact when equal to the truth rounded to half a division, close within one more half division. */
export function gradeStep(step: Step, answer: number, unit?: string): { grade: Grade; hint: string } {
  const off = (hint: string) => ({ grade: 'off' as Grade, hint })
  const done = (exactly: boolean) => ({
    grade: (exactly ? 'exact' : 'close') as Grade,
    hint: exactly ? '' : 'Close enough. A fine reading would be a little nearer.',
  })
  if (!Number.isFinite(answer)) return off('Type a number.')
  switch (step.type) {
    case 'gauge': {
      const { scale } = step
      if (unit !== undefined && unit !== scale.unit)
        return off(`Check the unit. This scale reads in ${scale.unit === '°' ? 'degrees' : scale.unit}.`)
      const half = scale.division / 2
      const truthR = Math.round(step.truth / half) * half
      let diff = answer - truthR
      if (circular(scale)) diff = mod(diff + 180, 360) - 180
      if (Math.abs(diff) <= EPS * Math.max(1, Math.abs(truthR))) return done(true)
      if (Math.abs(diff) <= half + EPS) return done(false)
      const side = circular(scale)
        ? ''
        : diff > 0
          ? ' Your reading is a bit too high.'
          : ' Your reading is a bit too low.'
      return off(
        `Look again. Each mark is ${scale.division} ${scale.unit}, and you can read half a mark.${side}`,
      )
    }
    case 'count': {
      const tol = step.truth >= 10 ? 2 : step.truth >= 3 ? 1 : 0
      const d = Math.abs(answer - step.truth)
      if (d < 0.5) return done(true)
      if (d <= tol + EPS) return done(false)
      return off(answer < step.truth ? 'You missed some. Count again.' : 'That is too many. Count again.')
    }
    case 'timing': {
      const d = Math.abs(answer - step.truth)
      if (d <= Math.max(0.3, 0.03 * step.truth)) return done(true)
      if (d <= Math.max(0.8, 0.08 * step.truth)) return done(false)
      return off(
        `Try again. Start as the cork passes the first stake and stop as it reaches the second. You were ${
          answer > step.truth ? 'a little slow' : 'a little quick'
        }.`,
      )
    }
    case 'calc': {
      if (unit !== undefined && unit.trim().toLowerCase() !== step.unit.toLowerCase())
        return off(`Check the unit. This answer is in ${step.unit}.`)
      const d = Math.abs(answer - step.truth),
        tol = step.tolerance * Math.max(Math.abs(step.truth), EPS)
      if (d <= tol) return done(true)
      if (d <= 2 * tol) return done(false)
      // A sum that is right but rounded to one decimal can fall outside a tight tolerance on a small speed.
      if (step.unit === 'm/s' && Math.abs(answer - round(step.truth, 1)) < EPS)
        return off('Right sum. Keep two decimal places.')
      return off(step.hint)
    }
    case 'choice':
      return answer === step.answer ? done(true) : off(step.hint)
    case 'apply':
      return done(true)
  }
}

// ---------- records ----------

const MAX_READINGS = 240

export function examine(living: Living, s: Specimen): void {
  if (!living.seen.includes(s.id)) living.seen.push(s.id)
}

/** Appends to the log (newest last, 240 kept), marks the specimen seen and names its taxon when `identifies`. */
export function record(living: Living, p: Procedure, grade: 'exact' | 'close'): Reading {
  const s = specimen(p.specimen)
  if (!s) throw new Error(`Unknown specimen ${p.specimen}`)
  const reading: Reading = {
    n: living.next++,
    investigation: p.investigation,
    specimen: s.id,
    taxon: s.taxon,
    region: s.region,
    t: living.t,
    value: p.result.value,
    unit: p.result.unit,
    grade,
  }
  if (p.result.extra) reading.extra = { ...p.result.extra }
  living.readings.push(reading)
  if (living.readings.length > MAX_READINGS) {
    // Keep the readings any pattern (found or still open) is built on; drop the oldest others.
    const keep = new Set<number>()
    for (const p of progress(living)) for (const r of p.filled) if (r) keep.add(r.n)
    trimReadings(living, keep)
  }
  examine(living, s)
  if (p.identifies && !living.known.includes(s.taxon)) living.known.push(s.taxon)
  return reading
}

// ---------- the procedures ----------

const need = <T>(v: T | undefined, what: string): T => {
  if (v === undefined) throw new Error(`Specimen has no ${what}`)
  return v
}
const some = (n: number, w: string) => `${n} ${n === 1 ? w : plural(w)}`
const metres = (n: number) => `${round(n, 2)} m`

/**
 * tree-height. Sends scene `tree-shadow` with `height` (m), `sunElevation` (deg), `treeShadow` (m),
 * `stickShadow` (m), `target` ('stick' then 'tree') and `max` (the tape's length in m), plus `division`.
 * The sums: tree shadow divided by the 1 m stick's shadow is the height in metres (tolerance 8 percent).
 */
function planTreeHeight(s: Specimen, sky: Sky, living: Living): Procedure {
  const tree = need(s.tree, 'tree data')
  // The name goes into the result only once the player has worked it out.
  const name = living.known.includes(s.taxon) ? `${taxon(s.taxon).common}, ` : ''
  const el = Math.max(sky.sun.elevation, 1)
  const stick = 1 / Math.tan(el * RAD),
    shadow = tree.height / Math.tan(el * RAD)
  const common = {
    height: tree.height,
    sunElevation: round(sky.sun.elevation, 2),
    treeShadow: shadow,
    stickShadow: stick,
  }
  const stickScale = span(stick, 'm', chips('m', ['cm', 's'], s.seed))
  const treeScale = span(shadow, 'm', chips('m', ['cm', 's'], s.seed + 1))
  const ratio = shadow / stick
  return {
    investigation: 'tree-height',
    specimen: s.id,
    steps: [
      {
        type: 'gauge',
        scene: sceneOf('tree-shadow', s, {
          ...common,
          target: 'stick',
          max: stickScale.max,
          division: stickScale.division,
        }),
        prompt: 'Stand the 1 metre stick upright. Read where its shadow ends on the tape.',
        scale: stickScale,
        truth: stick,
        label: "Stick's shadow",
      },
      {
        type: 'gauge',
        scene: sceneOf('tree-shadow', s, {
          ...common,
          target: 'tree',
          max: treeScale.max,
          division: treeScale.division,
        }),
        prompt: "Now read where the tree's shadow ends on the tape.",
        scale: treeScale,
        truth: shadow,
        label: "Tree's shadow",
      },
      {
        type: 'calc',
        scene: sceneOf('tree-shadow', s, {
          ...common,
          target: 'tree',
          max: treeScale.max,
          division: treeScale.division,
        }),
        prompt:
          'The stick is 1 metre tall. How many times longer is the tree shadow? That many metres is the height.',
        truth: ratio,
        tolerance: 0.08,
        unit: 'm',
        label: 'Tree height',
        hint: "Divide the tree's shadow by the stick's shadow. The answer is in metres because the stick is 1 metre.",
      },
    ],
    result: {
      value: round(ratio, 1),
      unit: 'm',
      text: `${name}${round(ratio, 1)} m tall`,
      extra: { stickShadow: round(stick, 2), treeShadow: round(shadow, 2) },
    },
    meaning: `The tree and the stick stand in the same sunlight, so their shadows grow in the same ratio. This shadow is ${round(ratio, 1)} times as long as the stick's, so the tree is about ${round(ratio, 1)} m tall.`,
    identifies: false,
  }
}

/**
 * tree-girth. Sends scene `tree-girth` with `girth` (cm) and `max` (the tape's length in cm), plus `division`.
 * The sum: girth divided by the species' average yearly gain gives a rough age.
 */
function planTreeGirth(s: Specimen, living: Living): Procedure {
  const tree = need(s.tree, 'tree data'),
    tx = taxon(s.taxon)
  const trunks = living.known.includes(s.taxon) ? `${tx.common} trunks` : 'Trunks of this kind of tree'
  const rate = need(tx.tree, 'tree traits').girthRate
  const scale = span(tree.girth, 'cm', chips('cm', ['m', 'mm'], s.seed))
  const age = Math.round(tree.girth / rate)
  return {
    investigation: 'tree-girth',
    specimen: s.id,
    steps: [
      {
        type: 'gauge',
        scene: sceneOf('tree-girth', s, { girth: tree.girth, max: scale.max, division: scale.division }),
        prompt: 'The tape goes round the trunk at chest height. Read where the tape meets its zero.',
        scale,
        truth: tree.girth,
        label: 'Girth',
      },
      {
        type: 'calc',
        scene: sceneOf('tree-girth', s, { girth: tree.girth, max: scale.max, division: scale.division }),
        prompt: `${trunks} grow about ${rate} cm round each year. Divide the girth by ${rate} to guess the age.`,
        truth: age,
        tolerance: 0.1,
        unit: 'years',
        label: 'Estimated age',
        hint: `Divide the girth in centimetres by ${rate}. That gives years.`,
      },
    ],
    result: {
      value: round(tree.girth, 1),
      unit: 'cm',
      text: `Girth ${round(tree.girth, 1)} cm, about ${age} years old`,
      extra: { estimatedAge: age },
    },
    meaning: `Girth is ${round(tree.girth, 1)} cm. At about ${rate} cm a year that is roughly ${age} years. This is only a rough guess because trees grow faster and slower in different years. A core gives the exact age.`,
    identifies: false,
  }
}

/** Sets of years ago that look like the thin years but are not, for the wrong choices. */
function wrongThinSets(thin: number[], age: number): string[][] {
  const seen = new Set([thin.join(',')])
  const out: string[][] = []
  for (const off of [3, -2, 5, -3, 7, 2]) {
    const set = [...new Set(thin.map((y) => Math.min(age, Math.max(1, y + off))))].sort((a, b) => a - b)
    const key = set.join(',')
    if (seen.has(key) || set.some((y) => thin.includes(y))) continue
    seen.add(key)
    out.push(set.map(String))
    if (out.length === 2) break
  }
  for (let y = 1; out.length < 2 && y <= age; y++) {
    if (thin.includes(y) || seen.has(String(y))) continue
    seen.add(String(y))
    out.push([String(y)])
  }
  return out
}

/**
 * tree-rings. Sends scene `tree-core` with `rings` (mm, oldest first) and `thin` (ring indexes, 0 is the
 * oldest ring). The result's `thin` extra counts years ago, where year 1 is the ring under the bark.
 */
function planTreeRings(s: Specimen): Procedure {
  const tree = need(s.tree, 'tree data')
  const rings = ringsOf(s)
  const age = tree.age
  const thinYears = dryYears()
    .filter((y) => y <= age)
    .sort((a, b) => a - b)
  const thinIdx = thinYears.map((y) => age - y)
  const wrong = wrongThinSets(thinYears, age)
  const { choices, answer } = place(
    thinYears.join(', '),
    wrong.map((w) => w.join(', ')),
    s.seed,
  )
  const sc = sceneOf('tree-core', s, { rings, thin: thinIdx })
  return {
    investigation: 'tree-rings',
    specimen: s.id,
    steps: [
      {
        type: 'count',
        scene: sc,
        prompt: 'Each dark line is one year of growth. Tap every ring from the bark to the middle.',
        truth: age,
        label: 'Rings',
        unit: 'rings',
      },
      {
        type: 'choice',
        scene: sc,
        prompt:
          'Some rings are much thinner than their neighbours. How many years ago were the thin ones? The ring under the bark is year 1.',
        choices,
        answer,
        hint: 'Look for the rings squeezed close together. Count in from the bark: the ring under the bark is year 1.',
        label: 'Thin years',
      },
    ],
    result: {
      value: age,
      unit: 'years',
      text: `${age} rings, thin ${thinYears.join(', ')} years ago`,
      extra: { thin: thinYears.join(',') },
    },
    meaning: `One ring grows each year, so ${age} rings means ${age} years old. The thin rings you found were ${thinYears.join(', ')} years ago.`,
    identifies: false,
  }
}

const LEAF_SHAPE_TEXT: Record<string, string> = {
  lobed: 'Lobed, with rounded bumps',
  narrow: 'Long and narrow',
  triangular: 'Triangle shaped',
  round: 'Round or blunt',
  oval: 'Oval with a point',
  'needle-pairs': 'In pairs, joined at the base',
  'needle-single': 'One by one, each on its own small peg',
}
const MARGIN_TEXT: Record<string, string> = {
  smooth: 'Smooth',
  toothed: 'Toothed like a saw',
  lobed: 'Deeply lobed',
}

/**
 * tree-leaf. Sends scene `leaf` with `shape` (a LeafShape word), `margin` ('smooth', 'toothed' or 'lobed') and
 * `evergreen` (0 or 1). Three questions, each answerable from the picture: needles or flat leaves, then shape,
 * then edge (or, for needles, how long they are). Identifies the taxon. The result's extra `waterDistance`
 * (m, to the nearest metre) is the tree's distance to water, for the "Thirsty trees" pattern.
 */
function planTreeLeaf(s: Specimen): Procedure {
  const tx = taxon(s.taxon),
    tr = need(tx.tree, 'tree traits')
  const sc = sceneOf('leaf', s, { shape: tr.leaf, margin: tr.margin, evergreen: tr.evergreen ? 1 : 0 })
  const conifer = tr.group === 'conifer'
  const q1 = conifer ? place('Needles', ['Flat leaves'], s.seed) : place('Flat leaves', ['Needles'], s.seed)
  const shapes = conifer
    ? ['needle-pairs', 'needle-single']
    : Object.keys(LEAF_SHAPE_TEXT).filter((k) => !k.startsWith('needle'))
  const q2 = place(
    LEAF_SHAPE_TEXT[tr.leaf],
    shapes.filter((k) => k !== tr.leaf).map((k) => LEAF_SHAPE_TEXT[k]),
    s.seed + 1,
  )
  const q3 = conifer
    ? place(
        tr.leaf === 'needle-pairs' ? 'Long, reaching far from the twig' : 'Short, sticking out only a little',
        [
          tr.leaf === 'needle-pairs'
            ? 'Short, sticking out only a little'
            : 'Long, reaching far from the twig',
        ],
        s.seed + 2,
      )
    : place(
        MARGIN_TEXT[tr.margin],
        Object.keys(MARGIN_TEXT)
          .filter((k) => k !== tr.margin)
          .map((k) => MARGIN_TEXT[k]),
        s.seed + 2,
      )
  return {
    investigation: 'tree-leaf',
    specimen: s.id,
    steps: [
      {
        type: 'choice',
        scene: sc,
        prompt: 'Look at the leaf. Is it a flat leaf or a needle?',
        choices: q1.choices,
        answer: q1.answer,
        hint: 'A needle is long, thin and stiff. A flat leaf is wide.',
        label: 'Leaf or needle',
      },
      {
        type: 'choice',
        scene: sc,
        prompt: conifer ? 'How are the needles grown?' : 'What shape is the leaf?',
        choices: q2.choices,
        answer: q2.answer,
        hint: 'Compare the outline in the picture with each choice.',
        label: 'Shape',
      },
      {
        type: 'choice',
        scene: sc,
        prompt: conifer ? 'How long are the needles?' : 'What is the edge of the leaf like?',
        choices: q3.choices,
        answer: q3.answer,
        hint: conifer
          ? 'Long needles reach across much of the picture. Short ones stick out only a little.'
          : 'Run your eye along the edge of the leaf.',
        label: conifer ? 'Length' : 'Edge',
      },
    ],
    result: {
      value: 1,
      unit: 'species',
      text: `${tx.common}${tx.scientific ? ` (${tx.scientific})` : ''}`,
      // How far the tree stands from the nearest river or pond water, to the nearest metre.
      extra: { waterDistance: Math.round(need(s.tree, 'tree data').toWater) },
    },
    meaning: `${tx.common}. ${tx.summary}`,
    identifies: true,
  }
}

const STAGE_OF = { bare: 0, flower: 1, unripe: 2, ripe: 3, picked: 4 } as const

/** What the leaves of each shrub look like, as the lens picture draws them. */
const SHRUB_LEAF: Record<string, string> = {
  bramble: 'Three or five wide leaflets with toothed edges',
  dogrose: 'Many small leaflets in pairs along a stalk',
  hazel: 'One large, round, soft leaf',
  bilberry: 'One small, oval leaf',
}

/**
 * shrub-fruit. Sends scene `shrub` with `state` ('bare', 'flower', 'unripe', 'ripe' or 'picked'), `count`
 * (ripe fruit on show, 0 unless ripe) and `season`. The name is earned by a key: first the stems (prickly or
 * smooth), then the leaves, then the stage. A bush with no leaves (winter, or hazel in flower) cannot be
 * keyed, so it asks only the stems and the stage and names nothing. A ripe bush adds a counting step.
 */
function planShrubFruit(s: Specimen, sky: Sky, living: Living): Procedure {
  const tx = taxon(s.taxon),
    sh = need(tx.shrub, 'shrub traits')
  const state = fruitState(s, sky.dayOfYear, living.picked[s.id], sky.day)
  const count = state === 'ripe' ? ripeCount(s, sky.dayOfYear) : 0
  const sc = sceneOf('shrub', s, { state, count, season: sky.season, dayOfYear: sky.dayOfYear })
  // The picture uses the same leaf rule: no leaves while the shrub is out of leaf, nor on hazel while its catkins are out.
  const leafless = !inLeaf(s.taxon, sky.dayOfYear, s.seed) || (s.taxon === 'hazel' && state === 'flower')
  // One hint for every stage, whichever the right answer is. A hint picked by the true stage would name it.
  const stageHint =
    'Look at the branch again: bare twigs, open flowers, green fruit still growing, ripe fruit ready, or empty stalks where ripe fruit was picked.'
  const stages = [
    leafless ? 'Bare branches, no leaves' : 'Leaves only, no flowers or fruit',
    'In flower',
    'Fruit, not ripe yet',
    'Ripe fruit',
    'Picked clean',
  ]
  const stems = place(
    sh.thorny ? 'Covered in hooked prickles' : 'Smooth, with no prickles',
    [sh.thorny ? 'Smooth, with no prickles' : 'Covered in hooked prickles'],
    s.seed,
  )
  const group = Object.values(taxa).filter((t) => t.shrub && t.shrub.thorny === sh.thorny)
  const leaves = place(
    SHRUB_LEAF[s.taxon] ?? 'Leaves like the picture',
    group.filter((t) => t.id !== s.taxon).map((t) => SHRUB_LEAF[t.id] ?? 'Leaves unlike the picture'),
    s.seed + 1,
  )
  const named = !leafless || living.known.includes(s.taxon)
  const steps: Step[] = [
    {
      type: 'choice',
      scene: sc,
      prompt: 'Look at the stems. What are they like?',
      choices: stems.choices,
      answer: stems.answer,
      hint: 'Prickles are small sharp hooks along the stem.',
      label: 'Stems',
    },
  ]
  if (!leafless)
    steps.push({
      type: 'choice',
      scene: sc,
      prompt: 'Look at the leaves. What are they like?',
      choices: leaves.choices,
      answer: leaves.answer,
      hint: 'Count the parts of one leaf in the picture. Is it one piece or several?',
      label: 'Leaves',
    })
  steps.push({
    type: 'choice',
    scene: sc,
    prompt: 'What stage is this bush in?',
    choices: stages,
    answer: STAGE_OF[state],
    hint: stageHint,
    label: 'Stage',
  })
  if (state === 'ripe')
    steps.push({
      type: 'count',
      scene: sc,
      prompt: `Tap every ripe ${sh.fruitName}. Count only the ripe ones.`,
      truth: count,
      label: `Ripe ${plural(sh.fruitName)}`,
      unit: `${plural(sh.fruitName)}`,
    })
  const text: Record<string, string> = {
    bare: 'It has no flowers or fruit now.',
    flower: 'It is in flower. Fruit comes later.',
    unripe: `Its ${plural(sh.fruitName)} are still ripening.`,
    ripe: `${count} ripe ${count === 1 ? sh.fruitName : plural(sh.fruitName)}.`,
    picked: `Its ripe ${plural(sh.fruitName)} have been picked.`,
  }
  const later = 'Come back when it has leaves to name it.'
  const unnamed =
    state === 'flower'
      ? `A shrub in flower, with no leaves yet. ${later}`
      : state === 'unripe'
        ? `A shrub with fruit that is not ripe yet, and no leaves to name it. ${later}`
        : state === 'ripe'
          ? `A shrub with ripe fruit, and no leaves to name it. ${later}`
          : state === 'picked'
            ? `A shrub whose ripe fruit has been picked, and no leaves to name it. ${later}`
            : `A bare shrub. ${later}`
  return {
    investigation: 'shrub-fruit',
    specimen: s.id,
    steps,
    result: {
      value: count,
      // The fruit's name would name the shrub, so an unnamed bush counts plain "fruit".
      unit: named ? `${plural(sh.fruitName)}` : 'fruit',
      text: named ? `${tx.common}. ${text[state]}` : unnamed,
    },
    meaning: named
      ? `${tx.common} flowers first and then makes fruit, and the fruit is ripe only for part of the year. ${text[state]}`
      : `${unnamed} Shrubs show their flowers and fruit only for part of the year.`,
    identifies: named,
  }
}

/** Real seconds the watch lasts. The picture runs three times fast, so it stands for 30 seconds in the field. */
const WATCH_SECONDS = 10
/**
 * flower-visitors. Sends scene `flower-patch` with `visitors` (the true count in 30 field seconds), `seconds`
 * (10, the real length of the watch: the picture is a time-lapse, so landings are spread over 10 s and each
 * insect stays three times as long on screen), `span` (30, the field seconds those 10 stand for) and
 * `colour`. A count of none is a fair result and is logged like any other. The result's extras are
 * `temperature` (C, in shade), `sunny` (1 or 0) and `dry` (1 when no rain was falling, else 0).
 */
function planFlowerVisitors(s: Specimen, sky: Sky, living: Living): Procedure {
  const tx = taxon(s.taxon),
    fl = need(tx.flower, 'flower traits')
  const temperature = airTemperature(living.t, living.seed, { altitude: s.altitude, inSun: false })
  const visits = visitorsIn30s(s, sky, temperature)
  const sc = sceneOf('flower-patch', s, {
    visitors: visits,
    seconds: WATCH_SECONDS,
    span: 30,
    colour: fl.colour,
  })
  const weather = sky.sunny ? 'sunny' : 'not sunny'
  return {
    investigation: 'flower-visitors',
    specimen: s.id,
    steps: [
      {
        type: 'count',
        scene: sc,
        prompt:
          'Watch the flowers. The picture runs three times fast, so 10 seconds here are 30 seconds in the field. Tap each insect as it lands. If none comes, leave the tally at 0.',
        truth: visits,
        label: 'Visits',
        unit: 'visits',
      },
    ],
    result: {
      value: visits,
      unit: 'visits in 30 s',
      text: `${some(visits, 'visit')} in 30 s at ${temperature} °C, ${weather}`,
      extra: { temperature, sunny: sky.sunny ? 1 : 0, dry: sky.weather.rain > 0 ? 0 : 1 },
    },
    meaning: `${visits ? `${some(visits, 'insect')} visited` : 'No insect visited'} in 30 seconds. The air was ${temperature} °C and the sky was ${weather}. ${visits ? '' : 'A count of none is a real result. '}Count again on another day, in other weather, and compare.`,
    identifies: false,
  }
}

/** Colour and a drawn-parts count for the lens picture. A picture detail only, not a botanical claim. */
const PARTS: Record<string, number> = { clover: 14, dandelion: 24, daisy: 21, foxglove: 5, waterlily: 20 }
/** What each flower looks like under the lens, matching the pictures. */
const FLOWER_LOOK: Record<string, string> = {
  clover: 'A round ball of small flowers, with leaves in threes',
  dandelion: 'A head of strap-shaped yellow flowers, with seeds on tiny parachutes',
  daisy: 'A ring of white rays round a disc of tiny yellow flowers',
  foxglove: 'A tall spike of hanging bells with spotted lips',
  waterlily: 'Round leaves lying flat on the water',
}
/** Two looks that are untrue of each flower, for the wrong choices. */
const UNLIKE: Record<string, string[]> = {
  clover: ['foxglove', 'daisy'],
  dandelion: ['foxglove', 'daisy'],
  daisy: ['foxglove', 'clover'],
  foxglove: ['clover', 'daisy'],
  waterlily: ['foxglove', 'daisy'],
}

/**
 * flower-look. Sends scene `flower` with `colour` (the taxon's colour word) and `parts` (the count of petals
 * or florets drawn, a picture detail). Three questions, each answered by looking: colour, where it grows,
 * then the shape of the flower. Its special trait is the reward in the meaning line.
 */
function planFlowerLook(s: Specimen): Procedure {
  const tx = taxon(s.taxon),
    fl = need(tx.flower, 'flower traits')
  const sc = sceneOf('flower', s, { colour: fl.colour, parts: PARTS[s.taxon] ?? 10 })
  const flowers = Object.values(taxa).filter((t) => t.flower)
  const colours = [...new Set(flowers.map((t) => t.flower!.colour))].filter((c) => c !== fl.colour)
  const others = flowers.filter((t) => t.id !== s.taxon)
  const q1 = place(fl.colour, colours.slice(0, 3), s.seed)
  const onWater = s.taxon === 'waterlily'
  const q2 = place(
    onWater ? 'Floating on the water' : 'On land, in grass or at a wood edge',
    [onWater ? 'On land, in grass or at a wood edge' : 'Floating on the water'],
    s.seed + 1,
  )
  // What the lens shows, in words. The wrong choices are looks that are false for this flower: none is
  // offered that shares a feature with it (no crowd of tiny flowers for a dandelion or clover, say).
  const q3 = place(
    FLOWER_LOOK[s.taxon] ?? 'Petals round a centre',
    (UNLIKE[s.taxon] ?? []).filter((id) => others.some((t) => t.id === id)).map((id) => FLOWER_LOOK[id]),
    s.seed + 2,
  )
  return {
    investigation: 'flower-look',
    specimen: s.id,
    steps: [
      {
        type: 'choice',
        scene: sc,
        prompt: 'Look at the petals under the lens. What colour are they?',
        choices: q1.choices.map((c) => c[0].toUpperCase() + c.slice(1)),
        answer: q1.answer,
        hint: 'Look at the petals in the picture, not the centre.',
        label: 'Colour',
      },
      {
        type: 'choice',
        scene: sc,
        prompt: 'Where is this plant growing?',
        choices: q2.choices,
        answer: q2.answer,
        hint: 'Look at what is around the plant.',
        label: 'Where',
      },
      {
        type: 'choice',
        scene: sc,
        prompt: 'Which of these is what you see through the lens?',
        choices: q3.choices,
        answer: q3.answer,
        hint: 'Compare the shape of the whole flower in the picture, and the small card beside it, with each choice.',
        label: 'Shape',
      },
    ],
    result: { value: 1, unit: 'species', text: `${tx.common}${tx.scientific ? ` (${tx.scientific})` : ''}` },
    meaning: `${tx.common}. ${tx.summary} ${fl.special}`,
    identifies: true,
  }
}

/** Gills or pores under the cap: standard field-guide knowledge, not held in the taxon traits. */
const UNDERSIDE: Record<string, 'gills' | 'pores'> = { flyagaric: 'gills', bracket: 'pores' }

/**
 * fungus-look. Sends scene `fungus` with `role` ('mycorrhizal' or 'decomposer'), `fruiting` (1) and an extra
 * `underside` ('gills' or 'pores'). Two questions: what is under the cap, and what it is joined to.
 */
function planFungusLook(s: Specimen): Procedure {
  const tx = taxon(s.taxon),
    fu = need(tx.fungus, 'fungus traits')
  const under = UNDERSIDE[s.taxon] ?? 'gills'
  const sc = sceneOf('fungus', s, { role: fu.role, fruiting: 1, underside: under })
  const q1 = place(
    under === 'gills' ? 'Gills, thin plates' : 'Pores, tiny holes',
    [under === 'gills' ? 'Pores, tiny holes' : 'Gills, thin plates'],
    s.seed,
  )
  const joined = fu.role === 'mycorrhizal' ? 'The roots of a living tree' : 'Dead or dying wood'
  const wrong = ['The roots of a living tree', 'Dead or dying wood', 'Only the bare soil'].filter(
    (c) => c !== joined,
  )
  const q2 = place(joined, wrong, s.seed + 1)
  return {
    investigation: 'fungus-look',
    specimen: s.id,
    steps: [
      {
        type: 'choice',
        scene: sc,
        prompt: 'Look under the cap with the lens. What do you see?',
        choices: q1.choices,
        answer: q1.answer,
        hint: 'Gills are thin plates like the pages of a book. Pores are tiny round holes.',
        label: 'Under the cap',
      },
      {
        type: 'choice',
        scene: sc,
        prompt: 'Follow the white threads from the cap. What are they joined to?',
        choices: q2.choices,
        answer: q2.answer,
        hint: 'Follow the threads in the picture to where they end.',
        label: 'Joined to',
      },
    ],
    result: { value: 1, unit: 'species', text: `${tx.common}${tx.scientific ? ` (${tx.scientific})` : ''}` },
    meaning:
      fu.role === 'mycorrhizal'
        ? `${tx.common}. Its threads join the roots of a living tree and the two swap food. ${tx.summary}`
        : `${tx.common}. Its threads feed on dead or dying wood. ${tx.summary}`,
    identifies: true,
  }
}

/** Typical colour words for the lens picture, in the scene's `colour` param. */
const ROCK_COLOUR: Record<string, string> = {
  granite: 'pink-grey',
  basalt: 'dark grey',
  sandstone: 'tan',
  limestone: 'pale grey',
  marble: 'white',
  slate: 'dark blue-grey',
  quartz: 'clear',
}
const FAMILY_TEXT = {
  igneous: 'Igneous: cooled from melted rock',
  sedimentary: 'Sedimentary: grains laid down and pressed together',
  metamorphic: 'Metamorphic: changed by heat and squeezing',
  mineral: 'A single mineral: one pure substance, not a mix',
}
/** Rocks that look alike through a lens. Only a scratch or vinegar test on the rock tells them apart. */
const LOOKALIKE = new Set(['marble', 'quartz'])
const PALE = 'pale crystals'

/**
 * rock-look. Sends scene `rock-face` with `texture` (the taxon's texture words), `layered` (0 or 1), `fossil`
 * (0 or 1, from this rock's own data) and `colour` (a colour word). Four questions: texture, layers, whole
 * fossil shell, then the family. Identifies when no other rock shares the look, or, for the look-alikes
 * (marble and quartz, both "pale crystals"), once a scratch or vinegar reading for this rock is in the log.
 */
function planRockLook(s: Specimen, living: Living): Procedure {
  const tx = taxon(s.taxon),
    r = need(tx.rock, 'rock traits'),
    data = need(s.rock, 'rock data')
  const sc = sceneOf('rock-face', s, {
    texture: r.texture,
    layered: r.layered ? 1 : 0,
    fossil: data.hasFossil ? 1 : 0,
    colour: ROCK_COLOUR[s.taxon] ?? 'grey',
  })
  // What the child can say about the face. Marble and quartz both read as pale crystals.
  const lookOf = (id: string, texture: string) => (LOOKALIKE.has(id) ? PALE : texture)
  const look = lookOf(s.taxon, r.texture)
  const textures = [
    ...new Set(Object.values(taxa).flatMap((t) => (t.rock ? [lookOf(t.id, t.rock.texture)] : []))),
  ]
  const R = rng(s.seed ^ 0x51ed270b)
  const wrongT = textures
    .filter((t) => t !== look)
    .map((t) => ({ t, k: R() }))
    .sort((a, b) => a.k - b.k)
    .slice(0, 3)
    .map((x) => x.t)
  const q1 = place(look, wrongT, s.seed)
  const q2 = place(
    r.layered ? 'Yes, stripes or sheets run one way' : 'No stripes or sheets',
    [r.layered ? 'No stripes or sheets' : 'Yes, stripes or sheets run one way'],
    s.seed + 1,
  )
  const q3 = place(
    data.hasFossil ? 'Yes, one whole shell' : 'No whole shell',
    [data.hasFossil ? 'No whole shell' : 'Yes, one whole shell'],
    s.seed + 2,
  )
  const fams = Object.values(FAMILY_TEXT)
  const q4 = place(
    FAMILY_TEXT[r.family],
    fams.filter((f) => f !== FAMILY_TEXT[r.family]),
    s.seed + 3,
  )
  const sameLook = Object.values(taxa).filter(
    (t) => t.rock && t.id !== s.taxon && lookOf(t.id, t.rock.texture) === look,
  )
  // A look-alike is named only once a scratch or vinegar test has been done on this very rock.
  const tested = living.readings.some(
    (x) => x.specimen === s.id && (x.investigation === 'rock-scratch' || x.investigation === 'rock-acid'),
  )
  const decisive = sameLook.length === 0 || tested
  // For a look-alike the family is not guessed by elimination. Marble fizzes and quartz does not, so an
  // acid reading on this rock settles it. Without one, the family question is not asked and no family is
  // logged, so the rock-families pattern cannot fill a slot from a guess.
  const acid = living.readings.find((x) => x.specimen === s.id && x.investigation === 'rock-acid')
  const familyKnown = decisive && (sameLook.length === 0 || acid !== undefined)
  const familySteps = familyKnown
    ? [
        {
          type: 'choice' as const,
          scene: sc,
          prompt: 'Which family does it belong to?',
          choices: q4.choices,
          answer: q4.answer,
          hint: 'Igneous rocks cool from melt. Sedimentary rocks are laid-down grains. Metamorphic rocks are changed by heat and pressure. A mineral is one pure substance.',
          label: 'Family',
        },
      ]
    : []
  return {
    investigation: 'rock-look',
    specimen: s.id,
    steps: [
      {
        type: 'choice',
        scene: sc,
        prompt: 'Look at the surface through the lens. What is it made of?',
        choices: q1.choices.map((c) => c[0].toUpperCase() + c.slice(1)),
        answer: q1.answer,
        hint: 'Crystals are flat shiny faces. Grains are tiny round bits. Sheets split into flat plates.',
        label: 'Texture',
      },
      {
        type: 'choice',
        scene: sc,
        prompt: 'Does the face show layers or sheets, stripes running one way?',
        choices: q2.choices,
        answer: q2.answer,
        hint: 'Layers and sheets both show as stripes running one way across the picture.',
        label: 'Layers',
      },
      {
        type: 'choice',
        scene: sc,
        prompt: 'Is one whole fossil shell pressed into the rock?',
        choices: q3.choices,
        answer: q3.answer,
        hint: 'A fossil shell is one clear fan shape with ridges. Small broken bits are not a whole shell.',
        label: 'Fossils',
      },
      ...familySteps,
    ],
    result: {
      value: decisive ? 1 : 0,
      unit: 'identified',
      text: decisive ? tx.common : `A ${r.family} rock, ${look}`,
      extra: familyKnown
        ? { family: r.family, texture: decisive ? r.texture : look }
        : { texture: decisive ? r.texture : look },
    },
    meaning: decisive
      ? `${tx.common}. ${r.origin}`
      : `Pale crystals. More than one kind of rock looks like this. Try the scratch test and the vinegar test on it, then look again.`,
    identifies: decisive,
  }
}

const TOOLS = [
  { id: 'fingernail', label: 'Scratch it with your fingernail', hardness: 2.5, name: 'fingernail' },
  { id: 'coin', label: 'Scratch it with a copper coin', hardness: 3.5, name: 'coin' },
  { id: 'nail', label: 'Scratch it with a steel nail', hardness: 5.5, name: 'nail' },
]
const BRACKETS: { text: string; low: number; high: number }[] = [
  { text: 'Softer than a fingernail (under 2.5)', low: 1, high: 2.5 },
  { text: 'Between a fingernail and a coin (2.5 to 3.5)', low: 2.5, high: 3.5 },
  { text: 'Between a coin and a nail (3.5 to 5.5)', low: 3.5, high: 5.5 },
  { text: 'Harder than the nail (over 5.5)', low: 5.5, high: 10 },
]

/**
 * rock-scratch. Sends scene `rock-scratch` with `hardness` (Mohs, this rock's trait). The tools are fingernail
 * 2.5, copper coin 3.5 and steel nail 5.5 (a tool at least as hard as the rock leaves a groove; a softer one
 * leaves a metal streak). The result is the middle of the bracket the player picks out, with its ends as
 * extras `low` and `high`.
 */
function planRockScratch(s: Specimen): Procedure {
  const tx = taxon(s.taxon),
    r = need(tx.rock, 'rock traits')
  const sc = sceneOf('rock-scratch', s, { hardness: r.hardness })
  const bracket = TOOLS.filter((t) => t.hardness < r.hardness).length
  const b = BRACKETS[bracket]
  const mid = (b.low + b.high) / 2
  return {
    investigation: 'rock-scratch',
    specimen: s.id,
    steps: [
      {
        type: 'apply',
        scene: sc,
        prompt: 'Try each tool on the rock. A groove means the tool is harder than the rock.',
        tools: TOOLS.map((t) => ({
          id: t.id,
          label: t.label,
          result:
            t.hardness >= r.hardness
              ? `A groove. The ${t.name} is harder than the rock.`
              : t.id === 'fingernail'
                ? 'No groove. Your nail wears down and leaves a pale smear. The rock is harder than your fingernail.'
                : `No groove, only a metal streak. The rock is harder than the ${t.name}.`,
        })),
        label: 'Scratch tools',
      },
      {
        type: 'choice',
        scene: sc,
        prompt: 'Which tools made a groove? Pick the hardness range that fits.',
        choices: BRACKETS.map((x) => x.text),
        answer: bracket,
        hint: 'The rock is softer than any tool that left a groove, and harder than any that left only a streak.',
        label: 'Hardness range',
      },
    ],
    result: {
      value: mid,
      unit: 'Mohs',
      text: `Hardness between ${b.low} and ${b.high} on the Mohs scale (1 is talc, very soft; 10 is diamond)`,
      extra: { low: b.low, high: b.high },
    },
    meaning: `Hardness is between ${b.low} and ${b.high} on the Mohs scale. The scale runs from 1 (talc, very soft) to 10 (diamond, the hardest). The three tools only narrow it down.`,
    identifies: false,
  }
}

/**
 * rock-acid. Sends scene `rock-acid` with `fizzes` (1 or 0, this rock's trait). Result 1 when it fizzes, 0 when
 * it does not. Simplification: vinegar is a weak acid and the game lets it fizz on limestone and marble.
 */
function planRockAcid(s: Specimen): Procedure {
  const tx = taxon(s.taxon),
    r = need(tx.rock, 'rock traits')
  const sc = sceneOf('rock-acid', s, { fizzes: r.fizzes ? 1 : 0 })
  const yesNo = place(
    r.fizzes ? 'Yes, it holds calcium carbonate' : 'No, it does not',
    [r.fizzes ? 'No, it does not' : 'Yes, it holds calcium carbonate'],
    s.seed,
  )
  return {
    investigation: 'rock-acid',
    specimen: s.id,
    steps: [
      {
        type: 'apply',
        scene: sc,
        prompt: 'Put one drop of vinegar on a fresh face of the rock and watch.',
        tools: [
          {
            id: 'vinegar',
            label: 'Drop vinegar on it',
            result: r.fizzes ? 'It fizzes. Tiny bubbles rise from the rock.' : 'Nothing happens. No bubbles.',
          },
        ],
        label: 'Vinegar',
      },
      {
        type: 'choice',
        scene: sc,
        prompt: 'Is this rock made of calcium carbonate, the stuff of shells and chalk?',
        choices: yesNo.choices,
        answer: yesNo.answer,
        hint: 'Bubbles mean an acid is dissolving carbonate and giving off gas.',
        label: 'Carbonate',
      },
    ],
    result: {
      value: r.fizzes ? 1 : 0,
      unit: 'fizz',
      text: r.fizzes ? 'Fizzes: holds carbonate' : 'Does not fizz',
    },
    meaning: r.fizzes
      ? 'It fizzes. The bubbles are gas given off as the vinegar breaks down calcium carbonate in the rock.'
      : 'It does not fizz, so it holds little or no carbonate.',
    identifies: false,
  }
}

/**
 * water-speed. Sends scene `river-float` with `speed` (m/s now, base speed times the flow factor), `distance`
 * (10 m) and `bank` ('inner', 'outer' or 'straight'). The player times the cork over 10 m, then divides.
 * The result's extras are `bank`, `pair` (the opposite bank's id, when there is one), `rain48` (mm in
 * the last 48 h) and `recent` (mm in the last 48 h with newer rain counting more: the total the river follows).
 */
function planWaterSpeed(s: Specimen, living: Living): Procedure {
  const w = need(s.water, 'water data')
  const speed = w.baseSpeed * riverFactor(living.t, living.seed)
  const secs = 10 / speed
  const sc = sceneOf('river-float', s, { speed, distance: 10, bank: w.bank })
  const extra: Record<string, number | string> = {
    bank: w.bank,
    rain48: round(rainSince(living.t, living.seed, 48), 1),
    recent: round(recentRain(living.t, living.seed), 1),
  }
  if (w.pair) extra.pair = w.pair
  return {
    investigation: 'water-speed',
    specimen: s.id,
    steps: [
      {
        type: 'timing',
        scene: sc,
        prompt:
          'Drop the cork at the first stake. Start the watch as it passes and stop it at the second stake, 10 m on.',
        truth: secs,
        label: 'Time for 10 m',
      },
      {
        type: 'calc',
        scene: sc,
        prompt: 'The cork went 10 metres. Divide 10 by your time to find the speed.',
        truth: speed,
        tolerance: 0.08,
        unit: 'm/s',
        label: 'Speed',
        hint: 'Speed is distance divided by time: 10 metres divided by your seconds.',
      },
    ],
    result: {
      value: round(speed, 2),
      unit: 'm/s',
      text: `${round(speed, 2)} m/s ${w.bank === 'straight' ? 'on a straight reach' : `at the ${w.bank} bank`}`,
      extra,
    },
    meaning: `The cork floated 10 m in about ${round(secs, 1)} s, so the surface water moves at about ${round(speed, 2)} m/s ${
      w.bank === 'straight' ? 'on this straight reach' : `at the ${w.bank} bank of this bend`
    }. ${w.pair ? 'Time the other bank of this bend and compare.' : 'Time it somewhere else and compare.'}`,
    identifies: false,
  }
}

/** Fixed thermometer scales, 1 degree a mark. */
const AIR_SCALE = { min: -20, max: 40, division: 1 }
const WATER_SCALE = { min: 0, max: 30, division: 1 }
const tempUnits = (seed: number) => chips('°C', ['°F', 'K'], seed)

/** water-temp. Sends scene `thermometer` with `value` (C), `where` ('water'), `min`, `max` and `division`. */
function planWaterTemp(s: Specimen, living: Living): Procedure {
  const v = waterTemperature(living.t, living.seed)
  const sc = sceneOf('thermometer', s, { value: v, where: 'water', ...WATER_SCALE })
  return {
    investigation: 'water-temp',
    specimen: s.id,
    steps: [
      {
        type: 'gauge',
        scene: sc,
        prompt: 'Hold the thermometer in the river for a minute. Read where the column stops.',
        scale: { ...WATER_SCALE, unit: '°C', units: tempUnits(s.seed) },
        truth: v,
        label: 'Water',
      },
    ],
    result: { value: v, unit: '°C', text: `The river is ${v} °C` },
    meaning: `The river is ${v} °C. Water warms and cools slowly, so it changes more slowly than the air does.`,
    identifies: false,
  }
}

/** Should this air-temp reading be taken in the Sun? Shade first, then Sun when the Sun is out, then shade again. */
function holdInSun(s: Specimen, sky: Sky, living: Living): boolean {
  if (!sky.sunny) return false
  const last = [...living.readings]
    .reverse()
    .find((r) => r.investigation === 'air-temp' && r.specimen === s.id)
  return !!last && last.extra?.inSun === 0 && living.t - last.t <= 20
}

/**
 * air-temp. Sends scene `thermometer` with `value` (C), `where` ('sun' or 'shade'), `min`, `max` and
 * `division`. The first step asks where to hold the thermometer. Left alone the plan reads in the shade; when
 * the Sun is out and the newest air reading here was in the shade within 20 minutes, it reads in the Sun
 * next, so two visits give the pair the `sun-and-shade` pattern needs. `inSun` forces one or the other.
 * The result's extras are `inSun` (1 or 0) and `altitude` (m).
 */
function planAirTemp(s: Specimen, sky: Sky, living: Living, inSun?: boolean): Procedure {
  const sun = inSun ?? holdInSun(s, sky, living)
  const where = sun && sky.sunny ? 'sun' : 'shade'
  const v = airTemperature(living.t, living.seed, { altitude: s.altitude, inSun: where === 'sun' })
  const sc = sceneOf('thermometer', s, { value: v, where, ...AIR_SCALE })
  const answer = where === 'sun' ? 1 : 0
  return {
    investigation: 'air-temp',
    specimen: s.id,
    steps: [
      {
        type: 'choice',
        scene: sc,
        prompt:
          where === 'sun'
            ? 'You already have a shade reading here. This time hold the thermometer in direct Sun. Where do you hold it?'
            : "Where do you hold the thermometer to read the air's temperature?",
        choices: ['In the shade', 'In the direct Sun'],
        answer,
        hint:
          where === 'sun'
            ? 'This time the aim is to see what direct Sunshine does to the reading. Stand where the Sun shines on the glass.'
            : 'Think about what direct sunlight might do to the glass itself. Where could the Sun not reach it?',
        label: 'Where',
      },
      {
        type: 'gauge',
        scene: sc,
        prompt: `Hold it for a minute ${where === 'sun' ? 'in the Sun' : 'in the shade'}. Read where the column stops.`,
        scale: { ...AIR_SCALE, unit: '°C', units: tempUnits(s.seed) },
        truth: v,
        label: where === 'sun' ? 'Air in the Sun' : 'Air in the shade',
      },
    ],
    result: {
      value: v,
      unit: '°C',
      text: `${v} °C in the ${where === 'sun' ? 'Sun' : 'shade'}, ${Math.round(s.altitude)} m up`,
      extra: { inSun: where === 'sun' ? 1 : 0, altitude: Math.round(s.altitude) },
    },
    meaning:
      where === 'sun'
        ? `${v} °C in direct Sun. Compare it with your shade reading.`
        : `${v} °C in the shade, ${Math.round(s.altitude)} m above the meadow. When the Sun is out, take another reading in the sunshine and compare.`,
    identifies: false,
  }
}

/**
 * shadow-bearing. Sends scene `compass` with `bearing` (degrees clockwise from north that the shadow points
 * toward) and `length` (m, the shadow of a 1 m stick). The result's extras are `length` (m), `hour` (clock
 * hours) and `dayOfYear`.
 */
function planShadowBearing(s: Specimen, sky: Sky): Procedure {
  const el = Math.max(sky.sun.elevation, 1)
  const length = 1 / Math.tan(el * RAD)
  const bearing = mod(sky.sun.azimuth + 180, 360)
  const sc = sceneOf('compass', s, { bearing, length })
  const bScale: Scale = { min: 0, max: 360, division: 5, unit: '°', units: chips('°', ['m', 'cm'], s.seed) }
  const lScale = span(length, 'm', chips('m', ['cm', '°'], s.seed + 1))
  const sceneL = sceneOf('compass', s, { bearing, length, max: lScale.max, division: lScale.division })
  const compass = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'][
    Math.round(bearing / 45) % 8
  ]
  return {
    investigation: 'shadow-bearing',
    specimen: s.id,
    steps: [
      {
        type: 'gauge',
        scene: sc,
        prompt:
          'Stand a 1 metre stick upright. Which way does its shadow point? Read the dial, clockwise from north.',
        scale: bScale,
        truth: bearing,
        label: 'Shadow bearing',
      },
      {
        type: 'gauge',
        scene: sceneL,
        prompt: 'How long is the stick shadow? Read the tape.',
        scale: lScale,
        truth: length,
        label: 'Shadow length',
      },
    ],
    result: {
      value: round(bearing, 1),
      unit: '°',
      text: `Shadow points ${compass} (${round(bearing, 1)}°), ${metres(length)} long`,
      extra: { length: round(length, 2), hour: round(sky.hour, 2), dayOfYear: sky.dayOfYear },
    },
    meaning: `The shadow points ${compass} and is ${metres(length)} long. A shadow always points away from the Sun, and the higher the Sun climbs, the shorter it gets.`,
    identifies: false,
  }
}

const COMPASS8 = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
/** Days of the year of the solstices and equinoxes (declination zero or extreme), for the date line. */
const KEY_DAYS = { june: [171.25], december: [353.75], equinox: [80, 262.5] }

/**
 * stone-sight. Sends scene `stones` with `sunAzimuth` (deg), `stones` (the eight outer stones' azimuths, deg)
 * and `event` ('sunrise' or 'sunset'). The Sun is judged where it meets the horizon that day, not wherever it
 * has climbed to since: `sunAzimuth` is its azimuth at that day's sunrise or sunset. Within 4 degrees of a
 * stone counts as over it, which holds for about 27 days either side of a solstice and about 7 around an
 * equinox, because the rising point stalls near the solstices and sweeps quickly at the equinoxes. Until the
 * player has found the stone calendar the stones carry plain bearings, not their names. The result is the
 * horizon azimuth, with extras `dayOfYear` and `event`.
 */
function planStoneSight(s: Specimen, sky: Sky, living: Living): Procedure {
  const ring = stoneRing()
  const event = sky.hour < 12 ? 'sunrise' : 'sunset'
  const day0 = sky.day * DAY
  const az = skyAt(day0 + (event === 'sunrise' ? sky.sunrise : sky.sunset) * 60, living.seed).sun.azimuth
  const sc = sceneOf('stones', s, {
    sunAzimuth: round(az, 2),
    stones: ring.stones.map((x) => x.azimuth),
    event,
  })
  const named = living.patterns.includes('stone-calendar')
  const label = (x: { azimuth: number; name: string }) =>
    named ? x.name : `Stone at ${Math.round(x.azimuth)}° (${COMPASS8[Math.round(x.azimuth / 45) % 8]})`
  const side = ring.stones.filter((x) =>
    event === 'sunrise' ? x.azimuth > 0 && x.azimuth < 180 : x.azimuth > 180,
  )
  const between = 'Between two stones'
  const choices = [...side.map(label), between]
  const near = side.reduce((a, b) => (Math.abs(a.azimuth - az) <= Math.abs(b.azimuth - az) ? a : b))
  const over = Math.abs(near.azimuth - az) <= 4
  const kind = [JUNE_SUNRISE, 360 - JUNE_SUNRISE].includes(near.azimuth)
    ? 'june'
    : [DECEMBER_SUNRISE, 360 - DECEMBER_SUNRISE].includes(near.azimuth)
      ? 'december'
      : [EQUINOX_SUNRISE, 360 - EQUINOX_SUNRISE].includes(near.azimuth)
        ? 'equinox'
        : null
  const when = kind
    ? (() => {
        const away = Math.round(
          Math.min(
            ...KEY_DAYS[kind].map((d) =>
              Math.min(Math.abs(sky.dayOfYear - d), 365 - Math.abs(sky.dayOfYear - d)),
            ),
          ),
        )
        const name = {
          june: 'longest day',
          december: 'shortest day',
          equinox: 'day when day and night are equal',
        }[kind]
        return away < 1
          ? `This is the ${name}.`
          : `This is about ${away} ${away === 1 ? 'day' : 'days'} from the ${name}.`
      })()
    : ''
  return {
    investigation: 'stone-sight',
    specimen: s.id,
    steps: [
      {
        type: 'choice',
        scene: sc,
        prompt: `Stand at the centre stone and look at the ${event === 'sunrise' ? 'rising' : 'setting'} Sun where it meets the horizon. Which stone does it stand over?`,
        choices,
        answer: over ? choices.indexOf(label(near)) : choices.length - 1,
        hint: 'Line the Sun up with the outer stones. It must be right over one to count.',
        label: 'Stone',
      },
    ],
    result: {
      value: round(az, 1),
      unit: '°',
      text: over ? `${event} over the ${label(near)}` : `${event} between two stones`,
      extra: { dayOfYear: sky.dayOfYear, event },
    },
    meaning: over
      ? `The Sun ${event === 'sunrise' ? 'rose' : 'set'} at ${round(az, 1)}° from north, right over the ${label(near)}. ${when}`
      : `The Sun ${event === 'sunrise' ? 'rose' : 'set'} at ${round(az, 1)}° from north, between two stones. Come back on another day and sight again.`,
    identifies: false,
  }
}

/** Lines of a result that the player's own readings can replace, for the lens result card. */
export function ownResult(
  p: Procedure,
  notes: { label: string; figure?: string }[],
): { text: string; meaning: string } | null {
  const num = (label: string) => {
    const f = notes.find((n) => n.label === label)?.figure
    const v = f === undefined ? NaN : parseFloat(f)
    return Number.isFinite(v) ? v : null
  }
  if (p.investigation === 'tree-height') {
    const mine = num('Tree height'),
      stick = num("Stick's shadow"),
      tree = num("Tree's shadow")
    if (mine === null) return null
    const prefix = p.result.text.slice(0, Math.max(0, p.result.text.search(/\d/)))
    const tape = p.result.value
    const sum = stick !== null && tree !== null ? ` You divided ${tree} by ${stick}.` : ''
    return {
      text: `${prefix}${round(mine, 1)} m tall by your readings`,
      meaning: `The tree and the stick stand in the same sunlight, so their shadows grow in the same ratio.${sum} You worked out ${round(mine, 1)} m. ${
        Math.abs(mine - tape) < 0.05 ? 'That matches a fine tape.' : `A fine tape says ${tape} m.`
      }`,
    }
  }
  if (p.investigation === 'tree-girth') {
    const girth = num('Girth'),
      age = num('Estimated age')
    if (girth === null) return null
    const tape = p.result.value
    return {
      text: `Girth ${round(girth, 1)} cm${age === null ? '' : `, about ${round(age, 0)} years old`}`,
      meaning: `You read ${round(girth, 1)} cm${age === null ? '' : ` and worked out about ${round(age, 0)} years`}. ${
        Math.abs(girth - tape) < 0.05 ? 'That matches a fine tape.' : `A fine tape says ${tape} cm.`
      } This is only a rough guess because trees grow faster and slower in different years. A core gives the exact age.`,
    }
  }
  return null
}

/**
 * Builds the steps for one investigation from the specimen and the sky at `living.t`. Calling it twice with
 * the same state returns deeply equal procedures. `options.inSun` forces `air-temp` into the Sun or the shade.
 */
export function plan(
  id: InvestigationId,
  s: Specimen,
  living: Living,
  options?: { inSun?: boolean },
): Procedure {
  const sky = skyAt(living.t as Minutes, living.seed)
  switch (id) {
    case 'tree-height':
      return planTreeHeight(s, sky, living)
    case 'tree-girth':
      return planTreeGirth(s, living)
    case 'tree-rings':
      return planTreeRings(s)
    case 'tree-leaf':
      return planTreeLeaf(s)
    case 'shrub-fruit':
      return planShrubFruit(s, sky, living)
    case 'flower-visitors':
      return planFlowerVisitors(s, sky, living)
    case 'flower-look':
      return planFlowerLook(s)
    case 'fungus-look':
      return planFungusLook(s)
    case 'rock-look':
      return planRockLook(s, living)
    case 'rock-scratch':
      return planRockScratch(s)
    case 'rock-acid':
      return planRockAcid(s)
    case 'water-speed':
      return planWaterSpeed(s, living)
    case 'water-temp':
      return planWaterTemp(s, living)
    case 'air-temp':
      return planAirTemp(s, sky, living, options?.inSun)
    case 'shadow-bearing':
      return planShadowBearing(s, sky)
    case 'stone-sight':
      return planStoneSight(s, sky, living)
  }
}
