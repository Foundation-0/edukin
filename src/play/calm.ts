/**
 * The attention budget. Everything in the valley that asks to be looked at goes through it, so that a child is never
 * asked for two things at once, and there is always a stretch of plain quiet between one and the next.
 *
 * Three weights:
 * - QUIET answers something real with the body only: walking to still air in a gust, sitting down by the child,
 *   bracing. No picture over the head, no sound louder than a stroke, no words. It needs no permission. One body
 *   changes its mind at most once in `MIND` seconds.
 * - TENDER is a performance meant to be seen: the first time a kin uses an idea it was told.
 * - LOUD is text, a question, a sketch or a chime: the shows of a kin, a wonder, a friend made.
 *
 * All times are seconds on the physics clock, but for `mayBeNew`, which counts game minutes. Everything here is a
 * pure function of what it is handed. None of it is saved: a page that opens starts calm.
 */
import type { Point } from '../land'
import type { FirstId } from './firsts'

export type Weight = 'tender' | 'loud'

export interface Calm {
  /** When the page came to life. */
  loaded: number
  /** When the last loud and the last tender thing began, and when the last of either was over. */
  loudAt: number
  tenderAt: number
  endAt: number
  /** The starts inside the last `WINDOW` seconds. */
  starts: number[]
  /** What is going on now. */
  on?: { id: string; weight: Weight; t: number }
}

export interface CalmNow {
  t: number
  /** When the companion joined, or was first there. Null: there is no companion, and so nothing of this layer. */
  joinedAt: number | null
  /** The child or the page has something in hand. */
  busy: boolean
  /** The kin sleeps against the child. */
  asleep: boolean
}

/** Start to start, of two loud things and of two tender ones. */
export const LOUD_GAP = 90
export const TENDER_GAP = 120
/** From the end of one thing to the start of the next, whatever their weights. */
export const REST_GAP = 45
/** Never more than `WINDOW_MAX` of them together in this many seconds. */
export const WINDOW = 600
export const WINDOW_MAX = 5
/** After the page opens, and after a friend is made. */
export const SETTLE = 45
export const JOINED = 60
/** Game minutes between two things the child has never seen that the valley offers by itself. */
export const NEW_GAP = 600
/** Seconds between two sketches of this layer, and how many may wait their turn. */
export const SKETCH_GAP = 45
export const SKETCH_MAX = 3
/** A thing that never said it was over counts as over after this long. */
export const ON_MAX = 90
/** One body changes its mind at most once in this many seconds. */
export const MIND = 4

const LONG_AGO = -1e9

export function freshCalm(t: number): Calm {
  return { loaded: t, loudAt: LONG_AGO, tenderAt: LONG_AGO, endAt: LONG_AGO, starts: [] }
}

/** Whether something of the layer is still going on, and when the last one was over. */
const going = (c: Calm, t: number) => !!c.on && t - c.on.t < ON_MAX
const endOf = (c: Calm) => (c.on ? Math.max(c.endAt, c.on.t + ON_MAX) : c.endAt)

export function mayBegin(c: Calm, w: Weight, now: CalmNow): boolean {
  const { t, joinedAt } = now
  if (now.busy || now.asleep || joinedAt === null) return false
  if (t - c.loaded < SETTLE) return false
  // A friend made since the page opened: the join is a celebration of its own, and it rings on for a while.
  if (joinedAt > c.loaded + 1 && t - joinedAt < JOINED) return false
  if (going(c, t) || t - endOf(c) < REST_GAP) return false
  if (w === 'loud' ? t - c.loudAt < LOUD_GAP : t - c.tenderAt < TENDER_GAP) return false
  return c.starts.filter((s) => t - s < WINDOW).length < WINDOW_MAX
}

/** A thought picture of something the kin has noticed: nothing on, and `REST_GAP` since the last end. */
export function mayNotice(c: Calm, t: number): boolean {
  return !going(c, t) && t - endOf(c) >= REST_GAP
}

export function begin(c: Calm, id: string, w: Weight, t: number): void {
  c.on = { id, weight: w, t }
  if (w === 'loud') c.loudAt = t
  else c.tenderAt = t
  c.starts = [...c.starts.filter((s) => t - s < WINDOW), t]
}

export function end(c: Calm, t: number): void {
  if (!c.on) return
  c.endAt = Math.max(c.endAt, Math.min(t, c.on.t + ON_MAX))
  c.on = undefined
}

/** Something loud happened that this layer had no say in: a wonder, a friend made, "Seen this before". */
export function outside(c: Calm, t: number): void {
  c.loudAt = Math.max(c.loudAt, t)
  c.endAt = Math.max(c.endAt, t)
  c.starts = [...c.starts.filter((s) => t - s < WINDOW), t]
}

/** The first times of this layer. Later parts of the game add theirs here. */
export const WARM_FIRSTS: readonly FirstId[] = ['first-remembered']

/**
 * Whether the valley may offer something the child has never seen. It gates only what the valley offers by itself:
 * what a child brings about with their own hands is never held back.
 */
export function mayBeNew(firsts: Record<string, number>, minute: number): boolean {
  return WARM_FIRSTS.every((id) => firsts[id] === undefined || minute - firsts[id] >= NEW_GAP)
}

/** Sketches that wait for their turn to fly to the field book. */
export interface Sketches {
  wait: { id: FirstId; at: Point }[]
  /** When the last one flew. */
  last: number
}
export const freshSketches = (): Sketches => ({ wait: [], last: LONG_AGO })

/** With `SKETCH_MAX` waiting already, one more is let go. Nothing was written down for it, so it can come again. */
export function queueSketch(q: Sketches, id: FirstId, at: Point): void {
  if (q.wait.length >= SKETCH_MAX || q.wait.some((s) => s.id === id)) return
  q.wait.push({ id, at: { x: at.x, y: at.y } })
}

export function nextSketch(q: Sketches, t: number, busy: boolean): { id: FirstId; at: Point } | undefined {
  if (busy || !q.wait.length || t - q.last < SKETCH_GAP) return undefined
  q.last = t
  return q.wait.shift()
}
