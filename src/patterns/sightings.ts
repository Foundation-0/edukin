/**
 * Sightings: where the player has met each shared pattern. Pure rules (no page): the diff against the sources the
 * game already saves, the check for a pattern seen in a second field, and the answer to "What is the same?".
 */
import type { Game } from '../game'
import { REACTIONS } from '../field/surfaces'
import { SHOW_WORDS } from '../physics/say'
import { isShowId } from '../physics/shows'
import { FIRSTS, isFirst } from '../play/firsts'
import { WONDERS } from '../curiosity/wonders'
import { patterns as living } from '../living/patterns'
import { PATTERNS, isPattern, tagOf, thingOf, type Field, type PatternKey } from './tags'
import { restoreLinked, tagOfSource, type Sighting } from './save'

export type { Sighting } from './save'

/** What the explain-to-your-kin step (another package) saves. Read structurally so this file does not depend on it. */
interface Told {
  kin: string
  id: string
  line: string
  t: number
}
const toldOf = (g: Game): Told[] => {
  const raw = (g as { explained?: unknown }).explained
  return Array.isArray(raw)
    ? raw.filter(
        (x): x is Told =>
          !!x && typeof x.kin === 'string' && typeof x.id === 'string' && typeof x.t === 'number' && /^[a-z]+$/.test(x.kin),
      )
    : []
}

/** Every source the game has saved that names a pattern, with the minute it happened. */
export function sourcesOf(g: Game): { source: string; t: number }[] {
  const out: { source: string; t: number }[] = []
  const now = g.living?.t ?? 0
  for (const id of g.reactions ?? []) out.push({ source: `reaction:${id}`, t: now })
  for (const [id, t] of Object.entries(g.play?.firsts ?? {})) if (isFirst(id)) out.push({ source: `first:${id}`, t })
  for (const [id, times] of Object.entries(g.curiosity?.wonders ?? {}))
    if (Object.hasOwn(WONDERS, id) && times?.length) out.push({ source: `wonder:${id}`, t: times[0] })
  for (const id of g.living?.patterns ?? []) out.push({ source: `living:${id}`, t: now })
  for (const e of toldOf(g)) out.push({ source: `told:${e.kin}:${e.id}`, t: e.t })
  return out.filter((s) => tagOfSource(s.source))
}

/** Adds what is new since last time. Returns true when something was added. `here` is the hero's region now. */
export function recordSightings(g: Game, here: string): boolean {
  const have = new Set((g.sightings ?? []).map((s) => s.source))
  const fresh = sourcesOf(g)
    .filter((s) => !have.has(s.source))
    .sort((a, b) => a.t - b.t)
  if (!fresh.length) return false
  const list = (g.sightings ??= [])
  for (const s of fresh) {
    const tag = tagOfSource(s.source)!
    if (list.length >= 400) break
    list.push({ pattern: tag.pattern, field: tag.field, source: s.source, place: here.slice(0, 40), t: s.t })
    have.add(s.source)
  }
  return true
}

/** The sightings of one pattern, oldest first. */
export const sightingsOf = (g: Game, p: PatternKey): Sighting[] =>
  (g.sightings ?? []).filter((s) => s.pattern === p).sort((a, b) => a.t - b.t)

/** The first sighting in each field the pattern has been seen in, oldest field first. */
export function byField(g: Game, p: PatternKey): Sighting[] {
  const out: Sighting[] = []
  for (const s of sightingsOf(g, p)) if (!out.some((o) => o.field === s.field)) out.push(s)
  return out
}

export interface Pair {
  pattern: PatternKey
  a: Sighting
  b: Sighting
}
/** Game minutes apart two sightings must be to count as "before", when the place of one of them is not known. */
export const APART = 60
/**
 * Whether the second sighting was really somewhere else, or at least another time: two names of places that differ,
 * or, when one place is not known (saved before this visit), an hour or more apart. Two sketches from the same spot
 * and the same minute are one thing seen, not "seen before".
 */
export const elsewhere = (a: Sighting, b: Sighting) => (a.place && b.place ? a.place !== b.place : Math.abs(b.t - a.t) >= APART)

/**
 * The two sightings of one pattern the game can fairly ask about: two different fields, two different places (or
 * times), and two different things. Seeds blown in the meadow and seeds blown by the river are one thing seen twice,
 * so there is nothing to find out by comparing them.
 */
export function pairOf(g: Game, p: PatternKey): Pair | null {
  const all = sightingsOf(g, p)
  for (let j = 1; j < all.length; j++)
    for (let i = 0; i < j; i++)
      if (all[i].field !== all[j].field && elsewhere(all[i], all[j]) && thingOf(all[i].source) !== thingOf(all[j].source))
        return { pattern: p, a: all[i], b: all[j] }
  return null
}
/** The pattern, not yet linked and not set aside, that has a pair to ask about. Oldest second sighting first. */
export function readyPair(g: Game, skip: ReadonlySet<string> = new Set()): Pair | null {
  const linked = new Set(g.linked ?? [])
  let best: Pair | null = null
  for (const p of Object.keys(PATTERNS) as PatternKey[]) {
    if (linked.has(p) || skip.has(p)) continue
    const pair = pairOf(g, p)
    if (pair && (!best || pair.b.t < best.b.t)) best = pair
  }
  return best
}

export interface Choice {
  text: string
  right: boolean
  /** What to say back to this idea when it is wrong: a test of the idea itself. Empty for the right one. */
  reply: string
}
/** The three answers to "What is the same?", in an order that depends on the pattern so no position is the answer. */
export function choicesFor(p: PatternKey): Choice[] {
  const d = PATTERNS[p]
  const all: Choice[] = [
    { text: d.name + '.', right: true, reply: '' },
    ...d.wrong.map((w) => ({ ...w, right: false })),
  ]
  let h = 0
  for (const c of p) h = (h * 31 + c.charCodeAt(0)) >>> 0
  const k = h % 3
  return [...all.slice(k), ...all.slice(0, k)]
}

/**
 * The child picks answer `i` to "What is the same?". The note's card and the field book's page both ask here, so they
 * can never judge an idea differently. A right one links the pattern; a wrong one gets its own reply.
 */
export function tryPair(g: Game, p: PatternKey, i: number): Choice {
  const choice = choicesFor(p)[i] ?? { text: '', right: false, reply: '' }
  if (choice.right) link(g, p)
  return choice
}

/** The child picked the right answer: the pattern is now linked across fields. */
export function link(g: Game, p: PatternKey): boolean {
  if (!isPattern(p)) return false
  const linked = (g.linked ??= [])
  if (linked.includes(p)) return false
  linked.push(p)
  g.linked = restoreLinked(linked)
  return true
}

// ---- Words for a sighting --------------------------------------------------------------------------------------

const NEED_WORDS: Record<string, string> = {
  hot: 'A kin too hot',
  coldwet: 'A kin cold and wet',
  fog: 'A fogbound kin',
  mud: 'A kin stuck in mud',
  fright: 'A frightened kin',
}
const EVENT_WORDS: Record<string, string> = { fire: 'Smoke on the heath', flood: 'High water', frost: 'Frost' }

/** A few plain words for what was seen. */
export function sightingTitle(s: Pick<Sighting, 'source'>): string {
  const [kind, a, b] = s.source.split(':')
  const id = kind === 'told' ? b : a
  if (kind === 'reaction' || kind === 'told') {
    if (Object.hasOwn(REACTIONS, id)) return REACTIONS[id].name
    if (isShowId(id)) return SHOW_WORDS[id].title
    return NEED_WORDS[id] ?? EVENT_WORDS[id] ?? id
  }
  if (kind === 'first') return isFirst(id) ? FIRSTS[id].title : id
  if (kind === 'wonder') return Object.hasOwn(WONDERS, id) ? WONDERS[id as keyof typeof WONDERS].name : id
  if (kind === 'living') return Object.hasOwn(living, id) ? living[id as keyof typeof living].title : id
  return id
}
/** One true sentence about it, in the game's own words, where there is one. */
export function sightingLine(s: Pick<Sighting, 'source'>): string {
  const [kind, a, b] = s.source.split(':')
  const id = kind === 'told' ? b : a
  if ((kind === 'reaction' || kind === 'told') && Object.hasOwn(REACTIONS, id)) return REACTIONS[id].why
  if (kind === 'told' && isShowId(id)) return SHOW_WORDS[id].saw
  if (kind === 'first' && isFirst(id)) return FIRSTS[id].saw
  // A wonder's page says only what the child saw: the facts behind it wait in the Guide.
  if (kind === 'wonder' && Object.hasOwn(WONDERS, id)) return 'I saw it here.'
  if (kind === 'living' && Object.hasOwn(living, id)) return living[id as keyof typeof living].reward
  return ''
}
export const fieldOfSource = (source: string): Field | null => tagOfSource(source)?.field ?? null
export { tagOf }
