/**
 * Kin lines: one measured sentence, and the explain-back data.
 *
 * Every line here is built from facts in the event log, tagged for one show. If the facts are not there,
 * nothing is said (`lineFor` returns null). The first line only tells what was measured: how far, how long,
 * which one. It never gives a reason. The reason is the child's to find; `confirmFor` gives it back only
 * after the child has picked it.
 *
 * Numbers are whole steps and whole seconds, and the unit word matches the number ("1 step", "2 steps").
 *
 * Hand `lineFor` the facts of one run of a show. When a part of a show has more than one fact, the newest
 * is used.
 */
import type { Fact } from './log'
import type { ShowId } from './shows'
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
  downwindLost: (): string => 'They went up and I lost them.',
  downwindYes: (s: number): string => `Yes. The wind blew that way and they rode it for ${secWord(s)}.`,
  lee: (a: number, b: number): string => `Out there my seed flew ${stepWord(a)}. Back here it flew ${b}.`,
  leeClose: (): string => 'Both fell close by.',
  leeYes: (): string => 'Yes. The tree blocks the wind, and still air cannot carry a seed far.',
  rise: (s: number): string => `Over the rock my seed went up. Over the grass it fell in ${secWord(s)}.`,
  riseNone: (): string => 'Both came down. Nothing went up this time.',
  riseBoth: (): string => 'Both went up this time, over the rock and over the grass.',
  riseGrass: (): string => 'Over the grass my seed went up. Over the rock it came down.',
  riseYes: (): string => 'Yes. The sun warms the rock. The rock warms the air, and warm air climbs.',
  outsideFar: (a: number, b: number): string => `The far leaf won. It took ${secWord(a)}. Mine took ${b}.`,
  outsideMine: (a: number, b: number): string =>
    `My leaf won. It took ${secWord(b)}. The far leaf took ${a}.`,
  outsideTie: (s: number): string => `Both leaves took ${secWord(s)}.`,
  outsideStuck: (): string => 'Mine got stuck on the bank.',
  outsideFarStuck: (): string => 'The far leaf got stuck on the bank.',
  outsideYes: (): string => 'Yes. Round the outside of the bend the water is deeper and quicker.',
} as const

/** What each show is called on a page of the field book, and what was seen in it. No reasons here either. */
export const SHOW_WORDS: Readonly<Record<ShowId, { title: string; saw: string }>> = {
  'show-downwind': { title: 'Where the seeds come down', saw: 'My kin shook a clock, and we watched where the seeds came down.' },
  'show-lee': { title: 'Behind the tree', saw: 'My kin let one seed go in the open and one behind a tree.' },
  'show-rise': { title: 'Up over the rock', saw: 'My kin let one seed go over a sunny rock, one over grass.' },
  'show-outside': { title: 'The leaf race', saw: 'My kin raced two leaves round the bend of the river, and we watched.' },
}

/** "Close by" for the lee fallback: both seeds came down within this many steps. */
const CLOSE_STEPS = 4
/** "So close" beside the other seed: no more than this share of the way it flew. */
const CLOSE_SHARE = 2 / 3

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

/** What the facts of one show amount to: the line, and the confirm line when the main outcome was measured. */
function read(id: ShowId, all: readonly Fact[]): { line: string; yes: string | null } | null {
  const facts = of(id, all)
  if (!facts.length) return null
  switch (id) {
    case 'show-downwind': {
      const landed = facts.filter((f) => f.kind === 'landed')
      const far = mean(landed.map((f) => f.far).filter(num))
      if (far === null) {
        return facts.some((f) => f.kind === 'left') ? { line: LINES.downwindLost(), yes: null } : null
      }
      const aloft = mean(landed.map((f) => f.aloft).filter(num))
      // A wrong idea is tried out with a single seed: "they" would be one too many.
      const say = new Set(facts.map((f) => f.id)).size > 1 ? LINES.downwind : LINES.downwindOne
      return { line: say(steps(far)), yes: aloft === null ? null : LINES.downwindYes(secs(aloft)) }
    }
    case 'show-lee': {
      const open = newest(facts, 'show-lee:open', 'landed')
      const lee = newest(facts, 'show-lee:lee', 'landed')
      if (!open || !lee || !num(open.far) || !num(lee.far)) return null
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
      if (grassUp) return rockUp || rockDown ? { line: rockUp ? LINES.riseBoth() : LINES.riseGrass(), yes: null } : null
      if (!grassDown) return null
      if (rockUp)
        return num(grassDown.aloft) ? { line: LINES.rise(secs(grassDown.aloft)), yes: LINES.riseYes() } : null
      return rockDown ? { line: LINES.riseNone(), yes: null } : null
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
        // The reason is only given back when the winner was the leaf in the outer lane of a bend. A win
        // on a straight reach, or by the inside leaf, is told as measured and nothing more.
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
