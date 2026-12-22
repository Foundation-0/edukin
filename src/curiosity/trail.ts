/**
 * The curiosity trail: one question about the world at a time, so there is always a next thing to wonder about.
 * Pure rules (no page): the goal pill, the arrow at the screen's edge and the pill's card all ask `nextQuestion`.
 *
 * Order: the shy kin, then where the wind seeds go (the water), then a plant that grew in the night, then two pictures
 * to compare (or a tree to shake, to find the second one), then the next kin still in hiding (see calls.ts), one after
 * the other until all have come out. A valley event that is brewing right now comes first at any time, and a
 * kin that is glowing comes next, because both are waiting and will not wait for ever.
 * Every target is a real thing the player can find there. See docs/trail.md.
 */
import { DEFAULT_SEED, DEFAULT_T, surroundingsAt } from '../clash/surroundings'
import { awaitingEvolution, type Game } from '../game'
import { river, riverWidth } from '../land'
import { windToward } from '../field/surfaces'
import type { EventKind } from '../field/places'
import { FIRST_AFTER, joinedAt } from '../field/valley'
import type { Point } from '../field/types'
import { skyAt } from '../living/almanac'
import { specimensOf } from '../living/specimens'
import { readyPair } from '../patterns/sightings'
import { overnight } from '../play/grown'
import { kinCall } from './calls'

export interface Question {
  /** Which step of the trail this is. */
  step: 'shy' | 'water' | 'grown' | 'event' | 'event-wait' | 'pattern' | 'leaves' | 'kin' | 'evolve' | 'more'
  /** A short question about the world, in plain words. */
  text: string
  /** Where to go, when there is something real there to find. */
  target?: Point
  /** The line under it on the pill's card, when it is not the step's own (`HINTS`). */
  hint?: string
  /** What the arrow says, when it is not the step's own word. */
  word?: string
  /** What the pill's card can open: the field book (on Patterns) or the kin. */
  opens?: 'book' | 'kin'
}

/** The question each valley event asks while it is brewing. */
export const EVENT_QUESTION: Record<EventKind, string> = {
  fire: 'What is that smoke over the heath?',
  flood: 'Why is the river running so high?',
  frost: 'What is making the frost by the pond?',
}
/** What to ask about a plant that grew in the night, by how far it has come (see `Stage` in play/grown.ts). */
export const GREW: Record<1 | 2 | 3 | 4, string> = {
  1: 'What came up where the seed fell?',
  2: 'What did the little seed turn into?',
  3: 'What opened where the seed fell?',
  4: 'What comes after the flower?',
}
/** One plain line under the question on the pill's card. */
export const HINTS: Record<Question['step'], string> = {
  shy: 'Be still. Let the wind carry some seeds to it.',
  water: 'Go to the river. Blow seeds where the wind blows over the water.',
  event: 'The arrow points the way. Go and see for yourself.',
  grown: 'It had all night to grow. Go and look.',
  'event-wait': 'Watch the sky. The valley is always changing.',
  pattern: 'You have two pictures to compare.',
  leaves: 'Go up to a tree and touch it. Watch what falls.',
  kin: 'Go and look closely. Your kin will come with you.',
  evolve: 'Tap it and watch.',
  more: 'Walk, look, and touch things. Your sketches are in the field book.',
}

/**
 * The nearest tree with leaves to shake loose, for a child who has seen seeds go with the wind and nothing else.
 * Undefined when that is not where they are, or while the trees are bare (the same days as `touch` in play/view.ts).
 */
function treeToShake(g: Game, hero: Point): Point | undefined {
  if (g.linked?.includes('wind-carries') || g.play?.firsts['first-shake'] !== undefined) return
  if (!g.sightings?.some((s) => s.pattern === 'wind-carries')) return
  const day = skyAt(Math.floor(g.living?.t ?? DEFAULT_T), g.living?.seed ?? DEFAULT_SEED).dayOfYear
  if (day <= 100 || day >= 300) return
  let best: Point | undefined,
    near = Infinity
  for (const s of specimensOf('valley')) {
    const d = s.kind === 'tree' ? Math.hypot(s.x - hero.x, s.y - hero.y) : Infinity
    if (d < near) (near = d), (best = { x: s.x, y: s.y })
  }
  return best
}

/** The first spot on the river in the direction the wind blows from the hero, or the river's nearest bank if it blows away from it. */
export function riverDownwind(g: Game, hero: Point): Point {
  const t = g.living?.t ?? DEFAULT_T,
    seed = g.living?.seed ?? DEFAULT_SEED
  const w = windToward(surroundingsAt(hero, t, seed).sky)
  const len = Math.hypot(w.x, w.y)
  if (len > 0.01) {
    const d = { x: w.x / len, y: w.y / len }
    for (let s = 0; s <= 1600; s += 8) {
      const p = { x: hero.x + d.x * s, y: hero.y + d.y * s }
      if (Math.abs(p.x - river(p.y)) < riverWidth(p.y) / 2) return { x: Math.round(river(p.y)), y: Math.round(p.y) }
    }
  }
  return { x: Math.round(river(hero.y)), y: Math.round(hero.y) }
}

/** Game minutes after the first join that the trail waits for a first event before it moves on to patterns. */
export const EVENT_PATIENCE = FIRST_AFTER + 180

/** What to ask once the shy kin trusts the hero enough to leave the grass and come over. */
export const SHY_ASKS = 'What is the shy one asking for?'
let shyAt: Point | undefined
/** Where the shy kin is while it is out of the grass and with the hero, or undefined while it hides. */
export function noteShy(at: Point | undefined): void {
  shyAt = at
}

/** The question to ask now, with where to go and what the card can open. */
export function nextQuestion(g: Game, hero: Point = g.position): Question {
  if (!g.team.length && shyAt) return { step: 'shy', text: SHY_ASKS, target: { ...shyAt } }
  if (!g.team.length)
    return { step: 'shy', text: 'What does the shy one in the grass want?', ...(g.play?.den ? { target: { ...g.play.den } } : {}) }
  const brewing = g.valley?.brewing
  if (brewing) return { step: 'event', text: EVENT_QUESTION[brewing.kind], target: { ...brewing.at } }
  if (awaitingEvolution(g)) return { step: 'evolve', text: 'Your kin is glowing. What happens if you tap it?', target: { ...hero }, opens: 'kin' }
  if (g.play && g.play.firsts['first-water'] === undefined)
    return { step: 'water', text: 'Where do the wind seeds go?', target: riverDownwind(g, hero) }
  const grew = overnight()
  if (grew) return { step: 'grown', text: GREW[grew.stage], target: { ...grew.at } }
  const seenEvent = (g.valley?.day ?? -1) >= 0
  // An event only starts when the real weather allows it (a calm, settled spell allows none). Wait for one for a few
  // hours after the guarantee could have fired, then move on to the next step rather than wait for ever.
  const since = joinedAt(g)
  const waitedLong = since !== null && (g.living?.t ?? DEFAULT_T) - since > EVENT_PATIENCE
  const settled = seenEvent || waitedLong
  // Only when there really are two things to compare: one sketch alone has nothing to be the same as.
  if (settled && readyPair(g)) return { step: 'pattern', text: 'Where have you seen this before?', opens: 'book' }
  const tree = settled ? treeToShake(g, hero) : undefined
  if (tree) return { step: 'leaves', text: 'Does everything light go where the wind goes?', target: tree }
  // There is always someone still to meet, until everyone has come out: the child need not wait for the sky with
  // nothing to do. An event that rises meanwhile still comes first.
  const call = kinCall(g)
  if (call) return { step: 'kin', text: call.text, hint: call.hint, word: call.word, target: call.target }
  if (!settled) return { step: 'event-wait', text: 'What will the sky do next?' }
  return { step: 'more', text: 'What else is out there?' }
}

// ---- When the pill shows -----------------------------------------------------------------------------------------

/** Before the first kin the pill waits this long after the page loads, so the first screen is quiet. */
export const QUIET_START_MS = 60000
/** And while the child has sent a seed this recently. */
export const SEED_QUIET_MS = 20000

const born = typeof performance !== 'undefined' ? performance.now() : 0
let sentAt = -Infinity,
  sig = '',
  restedAt = -Infinity
/** After a join celebration the kin's plate comes first. The pill follows this long after, and the arrow as long again. */
export const AFTER_JOIN_MS = 1300

/** Called each frame while a new friend is being welcomed: the pill and the arrow keep out of it. */
export function hushTrail(now: number): void {
  restedAt = now
}
/** Whether the arrow may show now. It comes after the pill, so the two do not land at once. */
export const arrowShown = (g: Game, now: number): boolean => pillShown(g, now) && now - restedAt >= AFTER_JOIN_MS * 2

/** Called each frame: notes when the child last sent a seed (a clock blown or a seed landed). */
export function noteSeeds(g: Game, now: number): void {
  const p = g.play
  if (!p) return
  const next = `${Object.keys(p.blown).length}:${p.tally.landed ?? 0}:${Object.keys(p.firsts).length}`
  if (sig && next !== sig) sentAt = now
  sig = next
}

/** Whether the goal pill shows now. After the first kin it always does, but for the moment a friend is welcomed. */
export function pillShown(g: Game, now: number = typeof performance !== 'undefined' ? performance.now() : 0): boolean {
  if (now - restedAt < AFTER_JOIN_MS) return false
  if (g.team.length) return true
  return now - born >= QUIET_START_MS && now - sentAt >= SEED_QUIET_MS
}

/** Forgets the timers (for tests that start a second game). */
export function resetTrailClock(now = 0): void {
  sentAt = restedAt = -Infinity
  sig = ''
  void now
}
