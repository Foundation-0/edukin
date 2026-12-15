/**
 * The world stirs with the music. See docs/stir.md.
 *
 * There is one stream of sounded notes for the whole page. The music writes to it; anything that draws reads it
 * through `stir`. A drawing asks one of two questions about a thing of its own, by that thing's number: how much is
 * it lit just now (`glow`), or how far has it been moved (`move`). Both are nothing at all when motion is reduced.
 */
import type { Part } from '../music/compose'
import { answer, EARS, progress, sway, swell, voice, type EarName } from './answer'
import { createStream, type Beat, type Hit } from './stream'

const stream = createStream()
let still = false,
  loud = 1,
  shown: string | undefined
const NONE: readonly Hit[] = []
const REST: Beat = { bar: -1, phase: 0, pulse: 0, tempo: 0, turned: Infinity }

export const stir = {
  /** Where the music writes what it plays. */
  stream,
  /**
   * Once a frame, by whoever is drawing, before anything is asked. `reduced` is the player's wish for less motion:
   * with it, nothing stirs.
   */
  frame(reduced = false, seconds = performance.now() / 1000) {
    still = reduced
    stream.advance(seconds)
  },
  /** How much the thing numbered `seed` is lit by the notes it answers, 0 to 1. */
  glow(ear: EarName, seed: number, pitch?: number, more = 1): number {
    if (still) return 0
    return Math.min(1, answer(stream, EARS[ear], seed, pitch, swell, more * loud) * loud)
  },
  /** How far the thing numbered `seed` is moved by the notes it answers, -1 to 1. */
  move(ear: EarName, seed: number, pitch?: number, more = 1): number {
    if (still) return 0
    return answer(stream, EARS[ear], seed, pitch, sway, more * loud) * loud
  },
  /** How far through its answer the thing is, 0 to 1, or -1 when it is answering nothing. */
  since(ear: EarName, seed: number, pitch?: number, more = 1): number {
    if (still) return -1
    return progress(stream, EARS[ear], seed, pitch, more * loud)
  },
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
  /** Makes every answer `k` times as strong and as common, to see what is answering what. 1 is how it ships. */
  exaggerate(k: number) {
    loud = k > 0 ? k : 1
  },
  /** For looking at what answers what: every small mark is drawn in this one colour. Nothing, to put them back. */
  show(colour?: string) {
    shown = colour
  },
  /** The colour to draw a mark in: its own, unless `show` has been given one. */
  ink: (c: string) => shown ?? c,
}

export type Stir = typeof stir
export { EARS, chance, scatter, type EarName } from './answer'
export type { Beat, Hit } from './stream'
