/**
 * Kin lines: one measured sentence, and the explain-back data.
 *
 * Every line here is built from facts in the event log, tagged for one show. If the facts are not there,
 * nothing is said (`lineFor` returns null). The first line only tells what was measured: how far, how long,
 * which one. It never gives a reason. The reason is the child's to find; `confirmFor` gives it back only
 * after the child has picked it.
 *
 * Numbers are whole steps, whole hops and whole seconds, and the unit word matches the number ("1 step",
 * "2 steps"). One seed is "it" and more are "they". Where the facts name the thing (a tree or a rock), so does the
 * kin.
 *
 * Hand `lineFor` the facts of one run of a show. Where several seeds were let go at one spot, their mean counts.
 */
import type { Fact } from './log'
import type { ShowId } from './shows'
import { ROSE_AT } from './bodies'
import { STEP_UNITS } from './units'

/** Word stems a kin never says. Checked without regard to case over every line and choice. */
export const BANNED: readonly string[] = [
  'kinetic',
  'convection',
  'energy',
  'velocity',
  'momentum',
  'friction',
  'turbulen',
  'thermal',
  'buoyan',
  'drag',
  'force',
  'accelerat',
  'density',
  'pressure',
]

/** Drawn units as whole child steps, at least 1. Under half a step is not a step: see `HERE`. */
export function steps(units: number): number {
  return Math.max(1, Math.round(units / STEP_UNITS))
}

/** One small hop of a kin, drawn units. The kin counts short flights in these, and can hop them out. */
export const HOP_UNITS = 12
const hops = (units: number): number => Math.max(1, Math.round(units / HOP_UNITS))

/** Seeds that came down nearer than this to where they were let go did not travel, drawn units. */
const HERE = STEP_UNITS / 2

/** Whole seconds, at least 1. */
const secs = (aloft: number): number => Math.max(1, Math.round(aloft))

const stepWord = (n: number): string => (n === 1 ? '1 step' : `${n} steps`)
const hopWord = (n: number): string => (n === 1 ? '1 hop' : `${n} hops`)
const secWord = (n: number): string => (n === 1 ? '1 second' : `${n} seconds`)
/** `n` is how many seeds there were. */
const they = (n: number): string => (n === 1 ? 'it' : 'they')
const They = (n: number): string => (n === 1 ? 'It' : 'They')
const seeds = (n: number): string => (n === 1 ? 'seed' : 'seeds')

/**
 * Every sentence a kin can say about a show, in one place. The functions take whole numbers. The wording
 * test walks this whole table, so a new line belongs here and nowhere else. `many` is how many seeds there were.
 */
export const LINES = {
  downwind: (n: number, many: number): string => `${They(many)} came down ${stepWord(n)} that way.`,
  downwindHere: (many: number): string => `${They(many)} came straight down.`,
  wentUp: (many: number): string => `${They(many)} went up and I lost ${many === 1 ? 'it' : 'them'}.`,
  lost: (many: number): string => `I lost sight of ${many === 1 ? 'it' : 'them'}.`,
  stillUp: (many: number): string =>
    many === 1 ? 'It went up, and it is still up there.' : 'They went up, and they are still up there.',
  downwindYes: (s: number, many: number): string =>
    `Yes. The wind blew that way and ${they(many)} rode it for ${secWord(s)}.`,
  lee: (a: number, b: number, many: number): string =>
    `Out there my ${seeds(many)} flew ${hopWord(a)}. Back here ${they(many)} flew ${b}.`,
  leeSame: (many: number): string => `${They(many)} flew about as far back here.`,
  leeLittle: (many: number): string => `${They(many)} flew only a little less far back here.`,
  leeMore: (many: number): string => `This time ${they(many)} flew farther back here.`,
  leeYesTree: (): string => 'Yes. The tree breaks the wind, and slower air carries seeds less far.',
  leeYesRock: (): string => 'Yes. The rock breaks the wind, and slower air carries seeds less far.',
  riseUp: (up: number, many: number): string =>
    `Over the rock ${up < many ? `${up} of my seeds` : `my ${seeds(many)}`} went up.`,
  rise: (up: number, many: number, s: number): string =>
    `${LINES.riseUp(up, many)} Over the grass ${they(many)} fell in ${secWord(s)}.`,
  riseAway: (up: number, many: number, s: number): string =>
    `${LINES.riseUp(up, many)} Away from the rock ${they(many)} fell in ${secWord(s)}.`,
  riseLong: (a: number, b: number, many: number): string =>
    `Over the rock my ${seeds(many)} stayed up ${secWord(a)}. Over the grass, only ${b}.`,
  riseLongAway: (a: number, b: number, many: number): string =>
    `Over the rock my ${seeds(many)} stayed up ${secWord(a)}. Away from it, only ${b}.`,
  riseNone: (many: number): string =>
    `${many === 1 ? 'Both' : 'They all'} came down. Nothing went up this time.`,
  riseYes: (): string => 'Yes. The sun warms the rock. The rock warms the air, and warm air climbs.',
  outsideFar: (a: number, b: number): string => `The far leaf won. It took ${secWord(a)}. Mine took ${b}.`,
  outsideMine: (a: number, b: number): string =>
    `My leaf won. It took ${secWord(b)}. The far leaf took ${a}.`,
  outsideTie: (s: number): string => `Both leaves took ${secWord(s)}.`,
  outsideClose: (): string => 'They came in almost together.',
  outsideStuck: (): string => 'Mine got stuck on the bank.',
  outsideFarStuck: (): string => 'The far leaf got stuck on the bank.',
  outsideYes: (): string => 'Yes. Round the outside of the bend the water is deeper and quicker.',
} as const

/** Seeds behind the tree must fly at most this share of the way the open ones flew, for shelter to be seen. */
const LEE_SHARE = 0.72
/** And fall short by at least this much, drawn units, so the two patches of seeds lie clearly apart. */
const LEE_GAP = 13
/** Seeds over the rock must stay up this many times as long as over the grass, if they do not rise. */
const LONG_SHARE = 1.35
/** Leaves that come in nearer together than this, seconds, have no winner. */
const LEAF_GAP = 0.5

/** True when the fact's tag is `tag` itself or `tag` with more parts after a colon. */
const has = (f: Fact, tag: string): boolean =>
  f.tag === tag || (f.tag !== undefined && f.tag.startsWith(tag + ':'))

const of = (id: string, facts: readonly Fact[]): Fact[] => facts.filter((f) => has(f, id))

/** The newest fact of one kind for one part of a show. */
function newest(facts: readonly Fact[], tag: string, kind: Fact['kind']): Fact | undefined {
  let best: Fact | undefined
  for (const f of facts) if (has(f, tag) && f.kind === kind && (!best || f.t >= best.t)) best = f
  return best
}

/** True for the leaf the plan put in the outer lane of a bend (see `leafRace` in shows.ts). */
const outer = (f: Fact | undefined): boolean => !!f && !!f.tag && f.tag.endsWith(':out')

const num = (v: number | undefined): v is number => typeof v === 'number' && Number.isFinite(v)

function mean(vals: readonly number[]): number | null {
  if (!vals.length) return null
  let sum = 0
  for (const v of vals) sum += v
  return sum / vals.length
}

/** How far, on the whole, the seeds were carried from where they were let go. */
function carried(landed: readonly Fact[]): number | null {
  // Seeds that scatter all round went nowhere, however far each one flew: so the places are averaged first.
  if (landed.every((f) => f.from))
    return Math.hypot(
      mean(landed.map((f) => f.x - f.from!.x)) ?? NaN,
      mean(landed.map((f) => f.y - f.from!.y)) ?? NaN,
    )
  return mean(landed.map((f) => f.far).filter(num))
}

/** The line for seeds that never came down. They "went up" only when they were measured to rise. */
function gone(left: readonly Fact[]): string {
  return left.every((f) => num(f.up) && f.up >= ROSE_AT) ? LINES.wentUp(left.length) : LINES.lost(left.length)
}

/**
 * What there is to tell when too few seeds came down to compare: some left, or warm air took some up and they are
 * flying yet. Null when nothing of the kind was measured.
 */
function aloftYet(facts: readonly Fact[]): Reading | null {
  const left = facts.filter((f) => f.kind === 'left')
  if (left.length) return { line: gone(left), yes: null }
  const down = new Set(facts.filter((f) => f.kind === 'landed').map((f) => f.id))
  const up = new Set(facts.filter((f) => f.kind === 'rose' && !down.has(f.id)).map((f) => f.id))
  return up.size ? { line: LINES.stillUp(up.size), yes: null } : null
}

interface Reading {
  line: string
  /** The line that gives the reason back, when the main outcome was measured. */
  yes: string | null
  /** The question and the choices, when they differ from `EXPLAINS`. */
  explain?: Partial<Explain>
}

/**
 * What the facts of one show amount to: the line, and the confirm line when the main outcome was measured.
 * `margin` (1 or less) asks for that much more than the bare minimum before the main outcome counts.
 */
function read(id: ShowId, all: readonly Fact[], margin = 1): Reading | null {
  const facts = of(id, all)
  if (!facts.length) return null
  const left = facts.filter((f) => f.kind === 'left')
  switch (id) {
    case 'show-downwind': {
      const landed = facts.filter((f) => f.kind === 'landed')
      const far = carried(landed)
      if (far === null || !Number.isFinite(far)) return aloftYet(facts)
      const many = landed.length
      if (far * margin < HERE) return { line: LINES.downwindHere(many), yes: null }
      const aloft = mean(landed.map((f) => f.aloft).filter(num))
      return {
        line: LINES.downwind(steps(far), many),
        yes: aloft === null ? null : LINES.downwindYes(secs(aloft), many),
        explain: many === 1 ? { ask: 'Why did it land over there?' } : undefined,
      }
    }
    case 'show-lee': {
      const part = (tag: string) => facts.filter((f) => has(f, tag) && f.kind === 'landed' && num(f.far))
      const open = part('show-lee:open')
      const lee = part('show-lee:lee')
      const a = mean(open.map((f) => f.far!))
      const b = mean(lee.map((f) => f.far!))
      if (a === null || b === null) return aloftYet(facts)
      const many = Math.max(open.length, lee.length)
      const what = lee.every((f) => has(f, 'show-lee:lee:rock')) ? 'rock' : 'tree'
      if (b <= LEE_SHARE * margin * a && a - b >= LEE_GAP / margin && hops(a) > hops(b))
        return {
          line: LINES.lee(hops(a), hops(b), many),
          yes: what === 'rock' ? LINES.leeYesRock() : LINES.leeYesTree(),
          explain: {
            ask:
              many === 1
                ? 'Why did my seed fall so close back here?'
                : 'Why did my seeds fall so close back here?',
            ...(what === 'rock' ? { choices: LEE_ROCK } : {}),
          },
        }
      // Told as it was, with no reason to give: this time the shelter did not show.
      if (a - b < HOP_UNITS / 2 && b - a < HOP_UNITS / 2) return { line: LINES.leeSame(many), yes: null }
      return { line: a > b ? LINES.leeLittle(many) : LINES.leeMore(many), yes: null }
    }
    case 'show-rise': {
      const part = (tag: string, kind: Fact['kind']) => facts.filter((f) => has(f, tag) && f.kind === kind)
      const up = part('show-rise:rock', 'rose').length
      const rockDown = part('show-rise:rock', 'landed')
      const grassDown = part('show-rise:grass', 'landed')
      const down = mean(grassDown.map((f) => f.aloft).filter(num))
      // Seeds beside the rock that went up too, or came down on a rock, or never came down, leave nothing honest
      // to compare.
      const fair =
        down !== null &&
        !part('show-rise:grass', 'rose').length &&
        grassDown.every((f) => f.ground !== 'rock')
      // It was "over the grass" only if grass is what they came down on. A path may run close by.
      const grass = grassDown.every((f) => f.ground === 'grass')
      const many = new Set(facts.filter((f) => has(f, 'show-rise:rock')).map((f) => f.id)).size
      if (up > 0) {
        if (!fair) return { line: LINES.riseUp(up, many), yes: null }
        // One stray seed out of a pawful is not "the rock lifts seeds".
        const most = up * 2 * margin >= many
        return {
          line: (grass ? LINES.rise : LINES.riseAway)(up, many, secs(down)),
          yes: most ? LINES.riseYes() : null,
          explain: riseAsk(many, up),
        }
      }
      const long = mean(rockDown.map((f) => f.aloft).filter(num))
      if (long === null) return left.length ? { line: gone(left), yes: null } : null
      if (fair && long * margin >= LONG_SHARE * down && secs(long) > secs(down))
        return {
          line: (grass ? LINES.riseLong : LINES.riseLongAway)(secs(long), secs(down), many),
          yes: LINES.riseYes(),
          explain: riseAsk(many, 0),
        }
      return grassDown.length && !part('show-rise:grass', 'rose').length
        ? { line: LINES.riseNone(many), yes: null }
        : null
    }
    case 'show-outside': {
      const far = newest(facts, 'show-outside:far', 'floated')
      const mine = newest(facts, 'show-outside:near', 'floated')
      const a = far && num(far.aloft) ? far.aloft : null
      const b = mine && num(mine.aloft) ? mine.aloft : null
      if (a !== null && b !== null) {
        const sa = secs(a)
        const sb = secs(b)
        if (sa === sb) return { line: LINES.outsideTie(sa), yes: null }
        if (Math.abs(a - b) * margin < LEAF_GAP) return { line: LINES.outsideClose(), yes: null }
        // The reason is only given back when the winner was the leaf in the outer lane of a bend. A win by the
        // inside leaf is told as measured and nothing more.
        return a < b
          ? { line: LINES.outsideFar(sa, sb), yes: outer(far) ? LINES.outsideYes() : null }
          : { line: LINES.outsideMine(sa, sb), yes: outer(mine) ? LINES.outsideYes() : null }
      }
      if (a !== null && newest(facts, 'show-outside:near', 'beached'))
        return { line: LINES.outsideStuck(), yes: null }
      if (b !== null && newest(facts, 'show-outside:far', 'beached'))
        return { line: LINES.outsideFarStuck(), yes: null }
      return null
    }
  }
}

const riseAsk = (many: number, up: number): Partial<Explain> => ({
  ask: `Why did ${many === 1 || up === 1 ? 'it' : 'they'} ${up ? 'go up' : 'stay up longer'} over the rock?`,
})

/**
 * The one outcome line for a show, built from its facts, or null when the facts do not hold enough to say
 * anything true. Outcome only: it never gives a reason.
 */
export function lineFor(id: ShowId, facts: readonly Fact[]): string | null {
  return read(id, facts)?.line ?? null
}

/**
 * The line that gives the reason back, said only after the child has picked it. Null when `lineFor` is null,
 * and also when the show fell short (a fallback line): then the reason was not seen, so there is nothing to
 * confirm and nothing to ask.
 */
export function confirmFor(id: ShowId, facts: readonly Fact[]): string | null {
  return read(id, facts)?.yes ?? null
}

/** True when the facts show what the show is meant to teach, with room to spare. For trying a plan out. */
export function clearly(id: ShowId, facts: readonly Fact[]): boolean {
  return !!read(id, facts, CLEAR_MARGIN)?.yes
}
const CLEAR_MARGIN = 0.9

export interface Explain {
  id: ShowId
  ask: string
  /** In a fixed order here. The screen shuffles them with the seeded stream. */
  choices: readonly [string, string, string]
  right: 0 | 1 | 2
  /** Asked before the show, and answered by where the child stands. */
  predict?: string
}

/** The choices of the shelter show when it was a rock that stood in the wind. */
const LEE_ROCK: Explain['choices'] = [
  'The rock is in the way of the wind.',
  'Rocks pull the air in and hold on to it.',
  'The wind stopped everywhere for a little while.',
]

/**
 * What to ask after a show, worded for what really happened in it: one seed or several, a tree or a rock. Null
 * when the show did not show it, for then there is nothing to explain.
 */
export function explainFor(id: ShowId, facts: readonly Fact[]): Explain | null {
  const got = read(id, facts)
  return got?.yes ? { ...EXPLAINS[id], ...got.explain } : null
}

/** The questions as they stand for a pawful of seeds and a tree. `explainFor` fits them to what happened. */
export const EXPLAINS: Record<ShowId, Explain> = {
  'show-downwind': {
    id: 'show-downwind',
    ask: 'Why did they land over there?',
    choices: [
      'The wind carried them that way.',
      'Seeds always fly toward the river, wherever it is.',
      'They go the way the flower was facing when they left.',
    ],
    right: 0,
    predict: 'Where will the next ones land? Stand there.',
  },
  'show-lee': {
    id: 'show-lee',
    ask: 'Why did my seeds fall so close back here?',
    choices: [
      'The tree is in the way of the wind.',
      'Trees pull the air in and hold on to it.',
      'The wind stopped everywhere for a little while.',
    ],
    right: 0,
  },
  'show-rise': {
    id: 'show-rise',
    ask: 'Why did they go up over the rock?',
    choices: [
      'The sun warms the rock, and warm air goes up.',
      'Rocks push seeds away from them, like the wrong end of a magnet.',
      'Seeds weigh less over a rock.',
    ],
    right: 0,
  },
  'show-outside': {
    id: 'show-outside',
    ask: 'Why did that leaf win?',
    choices: [
      'The water runs quicker round the outside of the bend.',
      'That leaf was a bigger and stronger leaf than the other one.',
      'Water is always quickest beside the near bank.',
    ],
    right: 0,
    predict: 'Which leaf will win? Stand by it.',
  },
}
