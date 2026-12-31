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

/** An idea a child might really hold, and the reply to that very idea: something to try, never the answer itself. */
export interface Idea {
  text: string
  /** One or two plain sentences that take the idea seriously and offer a test. True whatever the two pictures are. */
  reply: string
}

export interface PatternDef {
  id: PatternKey
  /** What the player calls it: a few plain words. */
  name: string
  /** The one line that names the shared mechanism. */
  line: string
  /** The question's wrong answers: ideas a child might really hold about both sightings, which the pictures do not fit. */
  wrong: [Idea, Idea]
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
    wrong: [
      {
        text: 'Things move by themselves, for no reason.',
        reply: 'A ball on flat ground just sits there. What would you have to change to make it roll?',
      },
      {
        text: 'Big things always move faster than small ones.',
        reply: 'Drop a big stone and a small stone at the same moment and listen. Which one lands first?',
      },
    ],
    structural: 'flux = conductance * (potential_high - potential_low), and flux stops when the difference is zero',
    rule: 'flow follows a difference',
  },
  'heavy-settles': {
    id: 'heavy-settles',
    name: 'Heavy things settle low',
    line: 'Heavy things run downhill and settle low. Water does, cold air does, and so do loose rocks.',
    wrong: [
      {
        text: 'Low places pull things toward them.',
        reply: 'Dig a little hole beside a pebble on flat ground. Does the hole pull the pebble in?',
      },
      {
        text: 'Only water can run downhill.',
        reply: 'Let go of a handful of dry sand at the top of a slope. Which way does the sand run?',
      },
    ],
    structural: 'dx/dt = -k * grad(height) for dense material, so it collects at local minima',
    rule: 'dense things pool in the lowest place',
  },
  'wind-carries': {
    id: 'wind-carries',
    name: 'Wind carries light things',
    line: 'Moving air carries light things along with it, like seeds, smoke, steam and mist.',
    wrong: [
      {
        text: 'Light things have no weight at all.',
        reply: 'Hold a feather up high in a still room and let go. It is slow, but which way does it go?',
      },
      {
        text: 'Seeds and smoke fly by themselves.',
        reply: 'Wait for a day with no wind at all, then watch the seeds. How far do they get by themselves?',
      },
    ],
    relatedInvariantId: 'edumon.inv.thermal-transport-mechanisms',
    structural: 'velocity of a light particle = velocity of the air + a small fall speed',
    rule: 'light things go where the air goes',
  },
  'heat-hot-to-cold': {
    id: 'heat-hot-to-cold',
    name: 'Heat goes from hot to cold',
    line: 'Heat always moves from the hotter thing to the colder thing, until they match.',
    wrong: [
      {
        text: 'Cold moves into the warm thing.',
        reply: 'Hold an ice cube until it melts. Your hand lost something to the ice. What was it?',
      },
      {
        text: 'Heat only moves when the Sun is out.',
        reply: 'Hold a warm mug after dark. The Sun is down, so what is happening to your hands?',
      },
    ],
    relatedInvariantId: 'edumon.inv.thermal-transport-mechanisms',
    structural: 'q = -k * grad(T): heat flows from high T to low T',
    rule: 'heat flows down a temperature difference',
  },
  'fire-needs-three': {
    id: 'fire-needs-three',
    name: 'Fire needs three things',
    line: 'A fire needs heat, something to burn and air. Take one away and it stops.',
    wrong: [
      {
        text: 'Fire only needs something to burn.',
        reply: 'Dry grass can stand on the heath all summer and never burn. What else was there when it did?',
      },
      {
        text: 'Fire only needs to be hot.',
        reply: 'A stone in a campfire gets very hot, and it never burns. What does wood have that a stone does not?',
      },
    ],
    structural: 'combustion requires heat, fuel and oxidiser together; removing any one stops it',
    rule: 'three needs, and one missing stops it',
  },
  'states-change': {
    id: 'states-change',
    name: 'Heat and cold change things',
    line: 'Heat and cold can turn a thing into another state: ice to water, water to steam, steam to mist.',
    wrong: [
      {
        text: 'Water that turns to steam is gone.',
        reply: 'Look at a cold window while a hot bath runs. Drops grow on the glass. Where did they come from?',
      },
      {
        text: 'Ice and water are not the same stuff.',
        reply: 'Leave some ice in a cup and come back later. What is in the cup now, and did anyone pour it in?',
      },
    ],
    relatedInvariantId: 'edumon.inv.phase-change-mass-conservation',
    structural: 'state = f(temperature, pressure), and the amount of matter stays the same across a change',
    rule: 'matter changes state but is not lost',
  },
  'needs-met': {
    id: 'needs-met',
    name: 'Living things stay where their needs are met',
    line: 'Plants and animals grow, gather and settle where what they need is: water, warmth, food and safety.',
    wrong: [
      {
        text: 'They end up there just by luck.',
        reply: 'If it was luck, a dry path would have as many woodlice as the ground under a damp log. Look at both. Does it?',
      },
      {
        text: 'They stay where it looks nice.',
        reply: 'A muddy pond does not look nice to everyone, but frogs stay there. What does the pond give a frog?',
      },
    ],
    relatedInvariantId: 'edumon.inv.energy-conversion-limiting-rate',
    structural: 'growth rate = min over needs of what each need supplies',
    rule: 'the scarcest need sets the pace',
  },
  'sun-keeps-time': {
    id: 'sun-keeps-time',
    name: 'The Sun keeps the clock',
    line: 'The Sun comes back the same way each day and each year, so shadows, seasons and living things keep time with it.',
    wrong: [
      {
        text: 'Living things just guess the time.',
        reply: 'Dawn comes at a new time every day, and the birds keep up with it. Could they do that by guessing?',
      },
      {
        text: 'The Sun moves faster in summer.',
        reply: 'If the Sun hurried in summer, it would set sooner. Is a summer day shorter than a winter day, or longer?',
      },
    ],
    structural: 'a periodic driver with period P makes every response repeat with period P',
    rule: 'one steady cycle sets many rhythms',
  },
  'light-travels': {
    id: 'light-travels',
    name: 'Light goes straight until it meets something',
    line: 'Light travels in straight lines, so things make shadows. Water and ice can bend it. Light is far faster than sound.',
    wrong: [
      {
        text: 'Light bends round corners.',
        reply: 'Shine a torch at a wall and hold your hand in the way. If light bent round your hand, what would the wall look like?',
      },
      {
        text: 'Shadows are made of dark stuff.',
        reply: 'Try to pick up a shadow, or sweep it away. Now move the thing that makes it. What happens?',
      },
    ],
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
  'first-bloom': t('needs-met', 'plants'),
  'first-friend': t('needs-met', 'animals'),
  'first-far': t('wind-carries', 'air'),
  'first-damp': t('needs-met', 'plants'),
  'first-lift': t('wind-carries', 'air'),
  'first-shake': t('wind-carries', 'plants'),
  'first-still': t('needs-met', 'animals'),
  'first-landing': t('wind-carries', 'air'),
  'first-water': t('difference-moves', 'water'),
  'first-sky': t('wind-carries', 'sky'),
  // Kept out of the pairs below: why one stone rings is none of the patterns.
  'first-knock': t('states-change', 'rock'),
  'first-spores': t('wind-carries', 'air'),
  'first-log': t('needs-met', 'animals'),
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
 *
 * Three things the child measures are kept out too, because what causes them is not the pattern their row sits by:
 * - `cooler-ridge`: rising air spreads out and cools. No heat flows from the ridge to something colder.
 * - `fizzing-stone`: marble fizzes like limestone because its chemistry stayed the same, not because heat changed it.
 * - `thunder-distance`: the wait for the bang is the slow journey of sound. It says nothing about light going straight.
 * The book shows them by themselves, as something measured.
 *
 * And `first-damp`: a dandelion clock that shuts in the wet is waiting for a dry day, not living where its needs are met.
 * Nor `first-knock`: how tightly a stone is packed, which is what makes it ring, is none of the patterns.
 */
export const UNPAIRED: ReadonlySet<string> = new Set([
  'reaction:bank',
  'reaction:mud',
  'need:mud',
  'first:first-damp',
  'first:first-knock',
  'living:cooler-ridge',
  'living:fizzing-stone',
  'living:thunder-distance',
])
/**
 * Sources that are the same thing seen twice, however different the pictures look. Every first time with the child's
 * own seeds, and every seed a kin lets go to show where the wind takes it, is one dandelion in one wind, so two of them
 * are never "seen before": the surprise is a second, different thing that does the same. A frightened kin that calms down is one thing in the same way.
 */
const THING: Record<string, string> = {
  'first:first-puff': 'dandelion-seed',
  'first:first-catch': 'dandelion-seed',
  'first:first-far': 'dandelion-seed',
  'first:first-landing': 'dandelion-seed',
  'first:first-lift': 'dandelion-seed',
  'first:first-sky': 'dandelion-seed',
  'show:show-downwind': 'dandelion-seed',
  'show:show-lee': 'dandelion-seed',
  'first:first-friend': 'kin-calms',
  'first:first-still': 'kin-calms',
  'reaction:calm': 'kin-calms',
  'need:fright': 'kin-calms',
}
/** What was really looked at. Explaining a thing to a kin (`told:kin:id`) is about that same thing again. */
export function thingOf(source: string): string {
  const [kind, a, b] = source.split(':')
  const kinds: SourceKind[] = ['reaction', 'need', 'show'],
    of = kind !== 'told' ? source : `${kinds.find((k) => Object.hasOwn(TABLES[k], b)) ?? 'event'}:${b}`
  return Object.hasOwn(THING, of) ? THING[of] : of
}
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
