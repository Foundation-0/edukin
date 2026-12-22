/**
 * Shared patterns, as data. Every reaction, first time, wonder, living investigation, calm need and valley event
 * names the one pattern it is an example of, and the field it is seen in (fire, water, air...). A pattern is a
 * rule that holds in more than one field. The game only says two places share a pattern when this table says so
 * and the pattern's invariant (a real node in the learning backend) has a projection into both fields.
 *
 * Data only: nothing here draws, saves or ticks. See docs/shared-patterns.md.
 */
import type { Need } from '../field/types'
import type { EventKind } from '../field/places'
import type { WonderId } from '../curiosity/types'
import type { PatternId as LivingPatternId } from '../living/types'
import type { FirstId } from '../play/firsts'
import type { ShowId } from '../physics/shows'
import { invariant } from '../backend/natsci/builders'
import type { InvariantNode, LensProjection } from '../backend/types'

export type Field = 'fire' | 'water' | 'air' | 'plants' | 'rock' | 'sky' | 'animals' | 'sparks'
export const FIELD_NAMES: Record<Field, string> = {
  fire: 'Fire',
  water: 'Water',
  air: 'Air',
  plants: 'Plants',
  rock: 'Rock',
  sky: 'Sky',
  animals: 'Animals',
  sparks: 'Sparks',
}

export type PatternKey =
  | 'difference-moves'
  | 'heavy-settles'
  | 'wind-carries'
  | 'heat-hot-to-cold'
  | 'fire-needs-three'
  | 'states-change'
  | 'needs-met'
  | 'sun-keeps-time'
  | 'light-travels'

export interface PatternDef {
  id: PatternKey
  /** What the player calls it: a few plain words. */
  name: string
  /** The one line that names the shared mechanism. */
  line: string
  /** The question's wrong answers: ideas a child might really hold about both sightings, which the pictures do not fit. */
  wrong: [string, string]
  /** A backend invariant this pattern is the same idea as, where one already exists (a test checks the id is real). */
  relatedInvariantId?: string
  /** The invariant's text, in the backend's wording. */
  structural: string
  /** A subject-free statement of the rule. */
  rule: string
}

export const PATTERNS: Record<PatternKey, PatternDef> = {
  'difference-moves': {
    id: 'difference-moves',
    name: 'A difference makes things move',
    line: 'Things move when one place has more than another, like water high up and low down.',
    wrong: ['Things move by themselves, for no reason.', 'Big things always move faster than small ones.'],
    structural: 'flux = conductance * (potential_high - potential_low), and flux stops when the difference is zero',
    rule: 'flow follows a difference',
  },
  'heavy-settles': {
    id: 'heavy-settles',
    name: 'Heavy things settle low',
    line: 'Heavy things run downhill and settle low. Water does, cold air does, and so do loose rocks.',
    wrong: ['Low places pull things toward them.', 'Only water can run downhill.'],
    structural: 'dx/dt = -k * grad(height) for dense material, so it collects at local minima',
    rule: 'dense things pool in the lowest place',
  },
  'wind-carries': {
    id: 'wind-carries',
    name: 'Wind carries light things',
    line: 'Moving air carries light things along with it, like seeds, smoke, steam and mist.',
    wrong: ['Light things have no weight at all.', 'Seeds and smoke fly by themselves.'],
    relatedInvariantId: 'edumon.inv.thermal-transport-mechanisms',
    structural: 'velocity of a light particle = velocity of the air + a small fall speed',
    rule: 'light things go where the air goes',
  },
  'heat-hot-to-cold': {
    id: 'heat-hot-to-cold',
    name: 'Heat goes from hot to cold',
    line: 'Heat always moves from the hotter thing to the colder thing, until they match.',
    wrong: ['Cold moves into the warm thing.', 'Heat only moves when the Sun is out.'],
    relatedInvariantId: 'edumon.inv.thermal-transport-mechanisms',
    structural: 'q = -k * grad(T): heat flows from high T to low T',
    rule: 'heat flows down a temperature difference',
  },
  'fire-needs-three': {
    id: 'fire-needs-three',
    name: 'Fire needs three things',
    line: 'A fire needs heat, something to burn and air. Take one away and it stops.',
    wrong: ['Fire only needs something to burn.', 'Fire only needs to be hot.'],
    structural: 'combustion requires heat, fuel and oxidiser together; removing any one stops it',
    rule: 'three needs, and one missing stops it',
  },
  'states-change': {
    id: 'states-change',
    name: 'Heat and cold change things',
    line: 'Heat and cold can turn a thing into another state: ice to water, water to steam, steam to mist.',
    wrong: ['Water that turns to steam is gone.', 'Ice and water are not the same stuff.'],
    relatedInvariantId: 'edumon.inv.phase-change-mass-conservation',
    structural: 'state = f(temperature, pressure), and the amount of matter stays the same across a change',
    rule: 'matter changes state but is not lost',
  },
  'needs-met': {
    id: 'needs-met',
    name: 'Living things stay where their needs are met',
    line: 'Plants and animals grow, gather and settle where what they need is: water, warmth, food and safety.',
    wrong: ['They end up there just by luck.', 'They stay where it looks nice.'],
    relatedInvariantId: 'edumon.inv.energy-conversion-limiting-rate',
    structural: 'growth rate = min over needs of what each need supplies',
    rule: 'the scarcest need sets the pace',
  },
  'sun-keeps-time': {
    id: 'sun-keeps-time',
    name: 'The Sun keeps the clock',
    line: 'The Sun comes back the same way each day and each year, so shadows, seasons and living things keep time with it.',
    wrong: ['Living things just guess the time.', 'The Sun moves faster in summer.'],
    structural: 'a periodic driver with period P makes every response repeat with period P',
    rule: 'one steady cycle sets many rhythms',
  },
  'light-travels': {
    id: 'light-travels',
    name: 'Light goes straight',
    line: 'Light travels in straight lines, so things make shadows. Water and ice can bend it. Light is far faster than sound.',
    wrong: ['Light bends round corners.', 'Shadows are made of dark stuff.'],
    structural: 'rays are straight in one material and bend where the material changes; c is far greater than the speed of sound',
    rule: 'light goes in lines and bends at edges',
  },
}
export const PATTERN_KEYS = Object.keys(PATTERNS) as PatternKey[]
export const isPattern = (id: unknown): id is PatternKey => typeof id === 'string' && Object.hasOwn(PATTERNS, id)

export interface Tag {
  pattern: PatternKey
  field: Field
}
const t = (pattern: PatternKey, field: Field): Tag => ({ pattern, field })

/** Every reaction in field/surfaces REACTIONS. */
export const REACTION_TAGS: Record<string, Tag> = {
  spread: t('fire-needs-three', 'fire'),
  wetStops: t('fire-needs-three', 'water'),
  rainOut: t('fire-needs-three', 'sky'),
  steam: t('states-change', 'fire'),
  charged: t('difference-moves', 'sparks'),
  freeze: t('states-change', 'water'),
  mud: t('heavy-settles', 'water'),
  rockslide: t('heavy-settles', 'rock'),
  rocksSplash: t('heavy-settles', 'water'),
  vines: t('needs-met', 'plants'),
  mist: t('states-change', 'air'),
  melt: t('states-change', 'water'),
  bank: t('fire-needs-three', 'rock'),
  divert: t('heavy-settles', 'water'),
  floodRuns: t('heavy-settles', 'water'),
  cover: t('heat-hot-to-cold', 'plants'),
  rockHeat: t('heat-hot-to-cold', 'rock'),
  freezeHeat: t('states-change', 'plants'),
  calm: t('needs-met', 'animals'),
  ash: t('fire-needs-three', 'fire'),
  drift: t('wind-carries', 'air'),
}

/**
 * First times that show none of the patterns. Tagging them all the same would claim a likeness that is not there, so
 * they are left out of `FIRST_TAGS`, and one of them is never recorded as a sighting (`tagOf` gives null for it).
 */
export type Untagged = 'first-remembered'
export const UNTAGGED: readonly FirstId[] = ['first-remembered'] satisfies Untagged[]
/** Every other first time in play/firsts. */
export const FIRST_TAGS: Record<Exclude<FirstId, Untagged>, Tag> = {
  'first-puff': t('wind-carries', 'plants'),
  'first-catch': t('wind-carries', 'animals'),
  'first-sprout': t('needs-met', 'plants'),
  'first-friend': t('needs-met', 'animals'),
  'first-far': t('wind-carries', 'air'),
  'first-damp': t('needs-met', 'plants'),
  'first-lift': t('wind-carries', 'air'),
  'first-shake': t('wind-carries', 'plants'),
  'first-still': t('needs-met', 'animals'),
  'first-landing': t('wind-carries', 'air'),
  'first-water': t('difference-moves', 'water'),
  'first-sky': t('wind-carries', 'sky'),
}

/** Every valley wonder in curiosity/wonders. */
export const WONDER_TAGS: Record<WonderId, Tag> = {
  rainbow: t('light-travels', 'water'),
  'river-mist': t('states-change', 'air'),
  'dew-webs': t('states-change', 'plants'),
  'hoar-frost': t('states-change', 'plants'),
  'meteor-shower': t('sun-keeps-time', 'sky'),
  'moon-halo': t('light-travels', 'sky'),
  'fairy-ring': t('needs-met', 'plants'),
  frogspawn: t('needs-met', 'water'),
  'dawn-chorus': t('sun-keeps-time', 'animals'),
  'glow-worms': t('needs-met', 'animals'),
  swallows: t('sun-keeps-time', 'animals'),
  bluebells: t('sun-keeps-time', 'plants'),
  'mayfly-swarm': t('needs-met', 'animals'),
}

/** Every living investigation (field book patterns) in living/patterns. */
export const LIVING_TAGS: Record<LivingPatternId, Tag> = {
  'noon-shadow': t('light-travels', 'sky'),
  'one-sun': t('light-travels', 'plants'),
  'thirsty-trees': t('needs-met', 'plants'),
  'thin-years': t('sun-keeps-time', 'plants'),
  'cooler-ridge': t('heat-hot-to-cold', 'air'),
  'sun-and-shade': t('heat-hot-to-cold', 'rock'),
  // Its finding is that the slow water on the inside of a bend drops its sand: heavy grains settle where water slows.
  'fast-outside': t('heavy-settles', 'water'),
  'rock-families': t('states-change', 'rock'),
  'fizzing-stone': t('states-change', 'rock'),
  'after-rain': t('heavy-settles', 'water'),
  'warm-wings': t('needs-met', 'animals'),
  'long-winter-shadow': t('sun-keeps-time', 'sky'),
  'stone-calendar': t('sun-keeps-time', 'rock'),
  'thunder-distance': t('light-travels', 'sky'),
  'cold-air-pools': t('heavy-settles', 'air'),
  'damp-and-dark': t('needs-met', 'animals'),
  'wheel-and-rain': t('difference-moves', 'water'),
}

/** What a wild kin in a calm moment needs. */
export const NEED_TAGS: Record<Need, Tag> = {
  hot: t('heat-hot-to-cold', 'animals'),
  coldwet: t('heat-hot-to-cold', 'animals'),
  fog: t('states-change', 'air'),
  mud: t('heavy-settles', 'water'),
  fright: t('needs-met', 'animals'),
}

/** The three valley events. */
export const EVENT_TAGS: Record<EventKind, Tag> = {
  fire: t('fire-needs-three', 'fire'),
  flood: t('heavy-settles', 'water'),
  frost: t('heavy-settles', 'air'),
}

/**
 * The small experiments a kin runs with its own body, once the child has said why they came out as they did
 * (src/physics/shows.ts). The leaves race because the water is quicker where the bed is deeper: a difference.
 */
export const SHOW_TAGS: Record<ShowId, Tag> = {
  'show-downwind': t('wind-carries', 'air'),
  'show-lee': t('wind-carries', 'plants'),
  'show-rise': t('heat-hot-to-cold', 'air'),
  'show-outside': t('difference-moves', 'water'),
}

export type SourceKind = 'reaction' | 'first' | 'wonder' | 'living' | 'need' | 'event' | 'show'
const TABLES: Record<SourceKind, Record<string, Tag>> = {
  reaction: REACTION_TAGS,
  first: FIRST_TAGS,
  wonder: WONDER_TAGS,
  living: LIVING_TAGS,
  need: NEED_TAGS,
  event: EVENT_TAGS,
  show: SHOW_TAGS,
}
/**
 * Sources kept out of "Seen this before". An earth bank works by a different mechanism wherever it lands (fuel taken
 * from a fire, a wall for a flood, firm footing in mud, shelter for a frightened kin), so no one pattern is true of
 * every bank the child sees. Mud is water mixed into soil, which is none of the patterns. Their table rows stay so the
 * book can still draw them, but they are never paired or counted as a pattern's evidence.
 */
export const UNPAIRED: ReadonlySet<string> = new Set(['reaction:bank', 'reaction:mud', 'need:mud'])
/** The tag of one source, or null for an id the table does not know (including inherited keys like 'constructor'). */
export function tagOf(kind: SourceKind, id: string): Tag | null {
  const table = TABLES[kind]
  return Object.hasOwn(table, id) && !UNPAIRED.has(`${kind}:${id}`) ? table[id] : null
}
export const sourceKinds = Object.keys(TABLES) as SourceKind[]
/** Every tag in the table, with where it came from. */
export function allTags(): { kind: SourceKind; id: string; tag: Tag }[] {
  return sourceKinds.flatMap((kind) =>
    Object.entries(TABLES[kind])
      .filter(([id]) => !UNPAIRED.has(`${kind}:${id}`))
      .map(([id, tag]) => ({ kind, id, tag })),
  )
}
/** The fields a pattern is seen in, according to the table. */
export function fieldsOf(pattern: PatternKey): Field[] {
  const out = new Set<Field>()
  for (const { tag } of allTags()) if (tag.pattern === pattern) out.add(tag.field)
  return [...out]
}

// ---- The shared model behind each pattern ---------------------------------------------------------------------

/** The lens a field is a view from. Custom lens names are allowed by the backend's DomainLens. */
export const fieldLens = (f: Field) => `edumon-valley-${f}`

/**
 * One invariant per pattern, built with the backend's builder, with a projection into each field the pattern is
 * seen in. Patterns that match an invariant already in the valley's bridge name it in `relatedInvariantId`.
 */
export function patternInvariantId(p: PatternKey) {
  return `edumon.inv.pattern.${p}`
}
const SPINES: Record<PatternKey, 'balance-flow-spectral-ml' | 'natsci-chemistry-materials-energy' | 'natsci-life-physiology' | 'natsci-optics-mechanics-gravity'> = {
  'difference-moves': 'balance-flow-spectral-ml',
  'heavy-settles': 'natsci-optics-mechanics-gravity',
  'wind-carries': 'balance-flow-spectral-ml',
  'heat-hot-to-cold': 'natsci-chemistry-materials-energy',
  'fire-needs-three': 'natsci-chemistry-materials-energy',
  'states-change': 'natsci-chemistry-materials-energy',
  'needs-met': 'natsci-life-physiology',
  'sun-keeps-time': 'natsci-optics-mechanics-gravity',
  'light-travels': 'natsci-optics-mechanics-gravity',
}
export function patternInvariant(p: PatternKey): InvariantNode {
  const d = PATTERNS[p]
  const projections: LensProjection[] = fieldsOf(p).map((f) => ({
    lens: fieldLens(f),
    title: `${d.name}, in ${FIELD_NAMES[f].toLowerCase()}`,
    phenomenon: d.line,
    observables: allTags()
      .filter(({ tag }) => tag.pattern === p && tag.field === f)
      .map(({ kind, id }) => `${kind}:${id}`),
  }))
  return invariant({
    id: patternInvariantId(p),
    title: d.name,
    summary: d.line,
    structuralStatement: d.structural,
    operatorSignature: d.rule,
    tier: 1,
    spines: [SPINES[p]],
    projections,
    tags: ['edumon', 'shared-pattern', ...(d.relatedInvariantId ? [`related:${d.relatedInvariantId}`] : [])],
  })
}
export const patternInvariants = (): InvariantNode[] => PATTERN_KEYS.map(patternInvariant)
