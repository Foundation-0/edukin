/**
 * Kin lines: one measured sentence, and the explain-back data.
 *
 * Every line here is built from facts in the event log, tagged for one show. If the facts are not there,
 * nothing is said (`lineFor` returns null). The first line only tells what was measured: how far, how long,
 * which one. It never gives a reason. The reason is the child's to find; `confirmFor` gives it back only
 * after the child has picked it.
 *
 * Numbers are whole steps and whole seconds, and the unit word matches the number ("1 step", "2 steps"). One seed is
 * "my seed", and "they" are as many as were really counted.
 *
 * Hand `lineFor` the facts of one run of a show. When a part of a show has more than one fact, the newest
 * is used.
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

/** Drawn units as whole child steps, at least 1. */
export function steps(units: number): number {
  return Math.max(1, Math.round(units / STEP_UNITS))
}

/** Seeds that came down nearer than this to where they were let go did not travel, drawn units. */
const HERE = STEP_UNITS / 2

/** Whole seconds, at least 1. */
const secs = (aloft: number): number => Math.max(1, Math.round(aloft))

const stepWord = (n: number): string => (n === 1 ? '1 step' : `${n} steps`)
const secWord = (n: number): string => (n === 1 ? '1 second' : `${n} seconds`)

/**
 * Every sentence a kin can say about a show, in one place. The functions take whole numbers. The wording
 * test walks this whole table, so a new line belongs here and nowhere else.
 */
export const LINES = {
  downwind: (n: number): string => `They came down ${stepWord(n)} that way.`,
  downwindOne: (n: number): string => `My seed came down ${stepWord(n)} that way.`,
  /** Only one of them has come down. The others are up there yet, or out of sight. */
  downwindFirst: (n: number): string => `One came down ${stepWord(n)} that way.`,
  downwindHere: (): string => 'They came straight down.',
  downwindHereOne: (): string => 'My seed came straight down.',
  downwindHereFirst: (): string => 'One came straight down.',
  downwindYes: (s: number): string => `Yes. The wind blew that way and they rode it for ${secWord(s)}.`,
  downwindYesOne: (s: number): string => `Yes. The wind blew that way and carried it for ${secWord(s)}.`,
  wentUp: (many: number): string => (many === 1 ? 'It went up and I lost it.' : 'They went up and I lost them.'),
  lost: (many: number): string => `I lost sight of ${many === 1 ? 'it' : 'them'}.`,
  stillUp: (many: number): string =>
    many === 1 ? 'It went up, and it is still up there.' : 'They went up, and they are still up there.',
  lee: (a: number, b: number): string => `Out there my seed flew ${stepWord(a)}. Back here it flew ${b}.`,
  leeClose: (): string => 'Both fell close by.',
  leeUp: (b: number): string => `Out there my seed went up and up. Back here it flew ${stepWord(b)}.`,
  leeYes: (): string => 'Yes. The tree breaks the wind, and slower air carries a seed less far.',
  riseUp: (): string => 'Over the rock my seed went up.',
  rise: (s: number): string => `Over the rock my seed went up. Over the grass it fell in ${secWord(s)}.`,
  riseAway: (s: number): string => `Over the rock my seed went up. Away from the rock it fell in ${secWord(s)}.`,
  riseLong: (a: number, b: number): string =>
    `Over the rock my seed stayed up ${secWord(a)}. Over the grass, only ${b}.`,
  riseLongAway: (a: number, b: number): string =>
    `Over the rock my seed stayed up ${secWord(a)}. Away from it, only ${b}.`,
  riseNone: (): string => 'Both came down. Nothing went up this time.',
  riseBoth: (): string => 'Both went up this time, over the rock and over the grass.',
  riseGrass: (): string => 'Over the grass my seed went up. Over the rock it came down.',
  riseYes: (): string => 'Yes. The sun warms the rock. The rock warms the air, and warm air climbs.',
  outsideFar: (a: number, b: number): string => `The far leaf won. It took ${secWord(a)}. Mine took ${b}.`,
  outsideMine: (a: number, b: number): string =>
    `My leaf won. It took ${secWord(b)}. The far leaf took ${a}.`,
  outsideTie: (s: number): string => `Both leaves took ${secWord(s)}.`,
  outsideClose: (): string => 'They came in almost together.',
  outsideBothStuck: (): string => 'Both leaves got stuck on the bank.',
  outsideStuck: (): string => 'Mine got stuck on the bank.',
  outsideFarStuck: (): string => 'The far leaf got stuck on the bank.',
  outsideYes: (): string => 'Yes. Round the outside of the bend the water is deeper and quicker.',
} as const

/** What each show is called on a page of the field book, and what was seen in it. No reasons here either. */
export const SHOW_WORDS: Readonly<Record<ShowId, { title: string; saw: string }>> = {
  'show-downwind': { title: 'Where the seeds come down', saw: 'My kin shook a clock, and we watched where the seeds came down.' },
  'show-lee': { title: 'Behind the tree', saw: 'My kin let one seed go in the open and one behind a tree.' },
  'show-rise': { title: 'Up over the rock', saw: 'My kin let one seed go over a sunny rock and one beside it.' },
  'show-outside': { title: 'The leaf race', saw: 'My kin raced two leaves round the bend of the river, and we watched.' },
}

/** "Close by" for the lee fallback: both seeds came down within this many steps. */
const CLOSE_STEPS = 4
/** "So close" beside the other seed: no more than this share of the way it flew. */
const CLOSE_SHARE = 2 / 3
/** A seed over the rock must stay up this many times as long as the other, if it does not rise. */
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

/** How far, on the whole, seeds were carried from where they were let go. */
export function carried(landed: readonly Fact[]): number | null {
  if (!landed.length) return null
  // Seeds that scatter all round went nowhere, however far each one flew: so the places are averaged first.
  if (landed.every((f) => f.from))
    return Math.hypot(mean(landed.map((f) => f.x - f.from!.x))!, mean(landed.map((f) => f.y - f.from!.y))!)
  return mean(landed.map((f) => f.far).filter(num))
}

interface Reading {
  line: string
  /** The line that gives the reason back, when the main outcome was measured. */
  yes: string | null
  /** The question, when it differs from the one in `EXPLAINS`. */
  ask?: string
}

/**
 * What there is to tell when too few seeds came down to compare: some left, or warm air took some up and they are
 * flying yet. Null when nothing of the kind was measured. Seeds "went up" only when they were measured to rise.
 */
function aloftYet(facts: readonly Fact[]): Reading | null {
  const left = facts.filter((f) => f.kind === 'left')
  if (left.length) {
    const rose = left.every((f) => num(f.up) && f.up >= ROSE_AT)
    return { line: (rose ? LINES.wentUp : LINES.lost)(left.length), yes: null }
  }
  const down = new Set(facts.filter((f) => f.kind === 'landed').map((f) => f.id))
  const up = new Set(facts.filter((f) => f.kind === 'rose' && !down.has(f.id)).map((f) => f.id))
  return up.size ? { line: LINES.stillUp(up.size), yes: null } : null
}

/** What the facts of one show amount to: the line, and the confirm line when the main outcome was measured. */
function read(id: ShowId, all: readonly Fact[]): Reading | null {
  const facts = of(id, all)
  if (!facts.length) return null
  switch (id) {
    case 'show-downwind': {
      const landed = facts.filter((f) => f.kind === 'landed')
      const far = carried(landed)
      if (far === null || !Number.isFinite(far)) return aloftYet(facts)
      const seeds = new Set(facts.filter((f) => f.kind !== 'released').map((f) => f.id)).size
      const one = landed.length === 1
      if (far < HERE)
        return {
          line: (!one ? LINES.downwindHere : seeds === 1 ? LINES.downwindHereOne : LINES.downwindHereFirst)(),
          yes: null,
        }
      const aloft = mean(landed.map((f) => f.aloft).filter(num))
      // A wrong idea is tried out with a single seed, and of several only one may have come down so far: "they" would
      // be one too many.
      const say = !one ? LINES.downwind : seeds === 1 ? LINES.downwindOne : LINES.downwindFirst
      return {
        line: say(steps(far)),
        yes: aloft === null ? null : (one ? LINES.downwindYesOne : LINES.downwindYes)(secs(aloft)),
        ...(one ? { ask: 'Why did it land over there?' } : {}),
      }
    }
    case 'show-lee': {
      const open = newest(facts, 'show-lee:open', 'landed')
      const lee = newest(facts, 'show-lee:lee', 'landed')
      if (!open && lee && num(lee.far) && newest(facts, 'show-lee:open', 'rose'))
        return { line: LINES.leeUp(steps(lee.far)), yes: null }
      if (!open || !lee || !num(open.far) || !num(lee.far)) return aloftYet(facts)
      const a = steps(open.far)
      const b = steps(lee.far)
      // "Close by" is only said when it is true. Two seeds that both flew far are told as they were measured.
      if (a - b < 2 && a <= CLOSE_STEPS && b <= CLOSE_STEPS) return { line: LINES.leeClose(), yes: null }
      // The child is asked why the seed "fell so close back here", so it has to have done so: 9 steps beside 11 is
      // a true thing to say and nothing to ask about.
      return { line: LINES.lee(a, b), yes: a - b >= 2 && b <= a * CLOSE_SHARE ? LINES.leeYes() : null }
    }
    case 'show-rise': {
      const rockUp = newest(facts, 'show-rise:rock', 'rose')
      const rockDown = newest(facts, 'show-rise:rock', 'landed')
      const grassUp = newest(facts, 'show-rise:grass', 'rose')
      const grassDown = newest(facts, 'show-rise:grass', 'landed')
      // A grass seed that went up too leaves nothing to ask about, but it is told as it was. The child came to see.
      if (grassUp && (rockUp || rockDown))
        return { line: rockUp ? LINES.riseBoth() : LINES.riseGrass(), yes: null }
      // A seed that came down on another rock, or has not come down, is nothing to compare with.
      const short = grassDown && grassDown.ground !== 'rock' && num(grassDown.aloft) ? grassDown.aloft : null
      // It was "over the grass" only if grass is what it came down on. A path may run close by.
      const grass = grassDown?.ground === undefined || grassDown.ground === 'grass'
      if (rockUp) {
        if (short === null) return { line: LINES.riseUp(), yes: null }
        return { line: (grass ? LINES.rise : LINES.riseAway)(secs(short)), yes: LINES.riseYes() }
      }
      if (!rockDown || !grassDown) return aloftYet(facts)
      const long = num(rockDown.aloft) ? rockDown.aloft : null
      if (short !== null && long !== null && long >= LONG_SHARE * short && secs(long) > secs(short))
        return {
          line: (grass ? LINES.riseLong : LINES.riseLongAway)(secs(long), secs(short)),
          yes: LINES.riseYes(),
          ask: 'Why did it stay up longer over the rock?',
        }
      return { line: LINES.riseNone(), yes: null }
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
        if (Math.abs(a - b) < LEAF_GAP) return { line: LINES.outsideClose(), yes: null }
        // The reason is only given back when the winner was the leaf in the outer lane of a bend. A win by the
        // inside leaf is told as measured and nothing more.
        return a < b
          ? { line: LINES.outsideFar(sa, sb), yes: outer(far) ? LINES.outsideYes() : null }
          : { line: LINES.outsideMine(sa, sb), yes: outer(mine) ? LINES.outsideYes() : null }
      }
      const near = b === null && newest(facts, 'show-outside:near', 'beached')
      const away = a === null && newest(facts, 'show-outside:far', 'beached')
      if (near && away) return { line: LINES.outsideBothStuck(), yes: null }
      if (near) return { line: LINES.outsideStuck(), yes: null }
      return away ? { line: LINES.outsideFarStuck(), yes: null } : null
    }
  }
}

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

export interface Explain {
  id: ShowId
  ask: string
  /** In a fixed order here. The screen shuffles them with the seeded stream. */
  choices: readonly [string, string, string]
  right: 0 | 1 | 2
  /** Asked before the show, and answered by where the child stands. */
  predict?: string
}

/**
 * What to ask after a show, worded for what really happened in it: one seed or several, risen or only held up longer.
 * Null when the show did not show it, for then there is nothing to explain.
 */
export function explainFor(id: ShowId, facts: readonly Fact[]): Explain | null {
  const got = read(id, facts)
  return got?.yes ? { ...EXPLAINS[id], ...(got.ask ? { ask: got.ask } : {}) } : null
}

/** The questions as they stand when all went as it mostly does. `explainFor` fits them to what happened. */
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
    ask: 'Why did my seed fall so close back here?',
    choices: [
      'The tree is in the way of the wind.',
      'Trees pull the air in and hold on to it.',
      'The wind stopped everywhere for a little while.',
    ],
    right: 0,
  },
  'show-rise': {
    id: 'show-rise',
    ask: 'Why did it go up over the rock?',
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
