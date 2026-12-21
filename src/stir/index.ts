/**
 * The world stirs with the music. See docs/stir.md.
 *
 * There is one stream of sounded notes for the whole page. The music writes to it; anything that draws reads it
 * through `stir`. A drawing asks one of two questions about a thing of its own, by that thing's number: how much is
 * it lit just now (`glow`), or how far has it been moved (`move`). Both are nothing at all when motion is reduced.
 */
import type { Part } from '../music/compose'
import { among, EARS, heardBy, progressAmong, sway, swell, voice, type EarName } from './answer'
import { createStream, type Beat, type Hit } from './stream'

const stream = createStream()
let still = false,
  loud = 1,
  shown: string | undefined
const NONE: readonly Hit[] = []
// The notes each kind of ear can still be answering, worked out once a frame the first time it is asked.
interface Heard {
  at: number
  hits: Hit[]
  newest: number
}
const heard: Partial<Record<EarName, Heard>> = {}
function live(ear: EarName): Heard {
  const now = stream.now()
  let kept = heard[ear]
  if (!kept || kept.at !== now) {
    const hits = heardBy(stream, EARS[ear])
    let newest = -1
    for (const hit of hits) if (hit.n > newest) newest = hit.n
    kept = heard[ear] = { at: now, hits, newest }
  }
  return kept
}
const REST: Beat = { bar: -1, phase: 0, pulse: 0, tempo: 0, turned: Infinity }

export const stir = {
  /** Where the music writes what it plays. */
  stream,
  /**
   * Once a frame, by whoever is drawing, before anything is asked. `reduced` is the player's wish for less motion:
   * with it, nothing stirs.
   */
  frame(reduced = false, seconds = performance.now() / 1000) {
    still = reduced || loud <= 0
    stream.advance(seconds)
  },
  /** How much the thing numbered `seed` is lit by the notes it answers, 0 to 1. */
  glow(ear: EarName, seed: number, pitch?: number, more = 1): number {
    if (still) return 0
    const hits = live(ear).hits
    if (!hits.length) return 0
    return Math.min(1, among(hits, stream.now(), EARS[ear], seed, pitch, swell, more * loud) * loud)
  },
  /** How far the thing numbered `seed` is moved by the notes it answers, -1 to 1. */
  move(ear: EarName, seed: number, pitch?: number, more = 1): number {
    if (still) return 0
    const hits = live(ear).hits
    if (!hits.length) return 0
    return among(hits, stream.now(), EARS[ear], seed, pitch, sway, more * loud) * loud
  },
  /** How far through its answer the thing is, 0 to 1, or -1 when it is answering nothing. */
  since(ear: EarName, seed: number, pitch?: number, more = 1): number {
    if (still) return -1
    const hits = live(ear).hits
    if (!hits.length) return -1
    return progressAmong(hits, stream.now(), EARS[ear], seed, pitch, more * loud)
  },
  /**
   * The notes this kind of ear can still be answering, newest first; none when nothing is to stir. For drawings
   * that ask about hundreds of things a frame and so work from the list themselves (see `among`).
   */
  heard: (ear: EarName): readonly Hit[] => (still ? NONE : live(ear).hits),
  /** The number of the newest of those notes, or -1: it changes when a new one sounds. */
  newest: (ear: EarName): number => (still ? -1 : live(ear).newest),
  /** How many times as strong and as common every answer is (see `exaggerate`). */
  loud: () => loud,
  /** How strongly the kin `id` is singing just now, 0 to 1. */
  voice: (id: string): number => (still ? 0 : voice(stream, id)),
  /** How strongly a part is sounding now, 0 to 1: for what breathes with it. */
  level: (part: Part): number => (still ? 0 : Math.min(1, stream.level(part) * loud)),
  /** The notes that began sounding since the frame before: for what a note sets going (a splash, a spark). */
  fresh: (): readonly Hit[] => (still ? NONE : stream.fresh()),
  /** The notes of a part struck in the last second and a half, oldest first. */
  struck: (part: Part): readonly Hit[] => (still ? NONE : stream.struck(part)),
  /** Where in the bar the music is. */
  beat: (): Beat => (still ? REST : stream.beat()),
  now: () => stream.now(),
  /** True when nothing is to stir. */
  still: () => still,
  /**
   * Makes every answer `k` times as strong and as common, to see what is answering what, or to judge how much is
   * enough. 1 is how it ships and 0 stills it altogether. The page address can set it too: `?stir=2`.
   */
  exaggerate(k: number) {
    loud = k >= 0 ? k : 1
  },
  /** For looking at what answers what: every small mark is drawn in this one colour. Nothing, to put them back. */
  show(colour?: string) {
    shown = colour
  },
  /** The colour to draw a mark in: its own, unless `show` has been given one. */
  ink: (c: string) => shown ?? c,
}

// `?stir=0` stills it, `?stir=2` doubles it: for judging by eye how much is enough, in any build.
if (typeof location !== 'undefined') {
  const asked = Number(new URLSearchParams(location.search).get('stir') ?? NaN)
  if (asked >= 0 && asked <= 8) stir.exaggerate(asked)
}

export type Stir = typeof stir
export { EARS, among, chance, scatter, sway, swell, type EarName } from './answer'
export type { Beat, Hit } from './stream'
