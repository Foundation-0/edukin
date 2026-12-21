/**
 * What the music has just played, kept for the pictures to answer. Rules only, so it runs in the node tests. See
 * docs/stir.md.
 *
 * The music writes each note here a little before it sounds (`note`), with the time it will be heard. Whoever
 * draws moves the clock on once a frame (`advance`), and from then the stream can say which notes have just been
 * struck, how strongly each part is sounding, and where in the bar the music is. Nothing here knows about
 * drawing: a leaf, a ripple and a lamp all read the same few numbers.
 */
import type { Part } from '../music/compose'

export const PARTS: readonly Part[] = ['pad', 'bass', 'fig', 'mel', 'spark', 'tick', 'step']

/** A note as the music hands it over. Times are seconds on the one clock `advance` is given. */
export interface Sounded {
  part: Part
  /** When it is heard. */
  at: number
  /** Seconds it is held. */
  dur: number
  midi: number
  /** How loud, 0 to 1, after the level of its part. */
  vel: number
  /** Whose voice sings it. */
  singer?: string
  /** The gesture it belongs to (an answer, a question, a kin's call), when it is not part of the running score. */
  gesture?: string
  /** The first note of its gesture. */
  first?: boolean
  /** For a footfall or a landing (`step`): what was trodden on, or `paw`. */
  tread?: string
}

export interface Hit extends Sounded {
  /** Its own number, counting up from 1. Two things answer the same note or not by this and their own number. */
  n: number
  /** Where its pitch lies among everything the music plays: 0 for the lowest bass, 1 for the highest drop. */
  height: number
}

/** The start of a bar, as the music hands it over. */
export interface Barline {
  at: number
  /** Seconds the bar lasts. */
  seconds: number
  bar: number
  /** Beats a minute. */
  tempo: number
  /** True when the chord changes with this bar. */
  turn: boolean
}

export interface Beat {
  /** The bar being played, or -1 before the first. */
  bar: number
  /** How far through the bar, 0 to 1. */
  phase: number
  /** How far through the beat (a quarter of a bar), 0 to 1. */
  pulse: number
  tempo: number
  /** Seconds since the chord last changed. Large before the first. */
  turned: number
}

/** The lowest and highest pitch the music uses, for `height`. */
const LOW = 36,
  HIGH = 100
/** Seconds after its start that a note still counts as just struck. */
export const STRUCK = 1.6
/** Seconds a part goes on being felt after a note of it has ended. */
const TAIL: Record<Part, number> = {
  pad: 1.8,
  bass: 0.9,
  fig: 0.5,
  mel: 0.9,
  spark: 0.8,
  tick: 0.2,
  step: 0.3,
}
/** The most notes kept waiting to sound. More than a few seconds of the busiest music. */
const MOST = 240

const clamp = (x: number, lo = 0, hi = 1) => (x > lo ? (x < hi ? x : hi) : lo)

export const heightOf = (midi: number) => clamp((midi - LOW) / (HIGH - LOW))

/**
 * How strongly a note is felt `age` seconds after it starts, 0 to 1: the shape of its sound. A held chord swells in
 * and dies away slowly, everything else is struck and fades.
 */
export function ring(part: Part, age: number, dur: number): number {
  if (age < 0) return 0
  if (part === 'pad') {
    const swell = Math.min(1.1, dur * 0.25)
    if (age < swell) return age / swell
    return age < dur ? 1 : Math.exp(-(age - dur) / 0.55)
  }
  const attack = 0.03,
    fade =
      part === 'bass' ? 0.4 : part === 'tick' ? 0.07 : part === 'mel' ? 0.38 : part === 'step' ? 0.14 : 0.26
  return age < attack ? age / attack : Math.exp(-(age - attack) / fade)
}

export function createStream() {
  let count = 0,
    now = -Infinity
  let waiting: Hit[] = [],
    lines: Barline[] = []
  /** Every note still sounding or only just ended, oldest first. */
  let ringing: Hit[] = []
  /** The notes of each part struck in the last `STRUCK` seconds, oldest first. */
  const struck: Record<Part, Hit[]> = { pad: [], bass: [], fig: [], mel: [], spark: [], tick: [], step: [] }
  /** The notes that began sounding since the frame before. */
  let fresh: Hit[] = []
  const level: Record<Part, number> = { pad: 0, bass: 0, fig: 0, mel: 0, spark: 0, tick: 0, step: 0 }
  let line: Barline | undefined,
    turnedAt = -Infinity

  return {
    /** A note that will be heard at `s.at`. Notes may be handed over in any order. */
    note(s: Sounded) {
      if (!(s.at === s.at) || !(s.vel > 0.01)) return
      waiting.push({ ...s, vel: clamp(s.vel), n: ++count, height: heightOf(s.midi) })
      // Nobody is drawing (a card is open, the page is hidden): what was never looked at is let go.
      if (waiting.length > MOST) waiting = waiting.slice(-MOST / 2)
    },
    /** The start of a bar. */
    bar(b: Barline) {
      if (!(b.at === b.at) || !(b.seconds > 0)) return
      lines.push(b)
      if (lines.length > 16) lines = lines.slice(-8)
    },
    /** Moves the clock on to `t`. Once a frame, by whoever draws; a second call with the same time changes nothing. */
    advance(t: number) {
      if (t === now) return
      // A clock that has jumped (the tab was away, the music began again) starts clean.
      if (t < now || t > now + 5) {
        ringing = []
        for (const p of PARTS) struck[p] = []
        waiting = waiting.filter((h) => h.at > t - 0.25)
        lines = lines.filter((b) => b.at + b.seconds > t)
        line = undefined
        turnedAt = -Infinity
      }
      now = t
      fresh = []
      if (waiting.length) {
        const later: Hit[] = []
        for (const h of waiting) (h.at <= t ? fresh : later).push(h)
        waiting = later
        if (fresh.length > 1) fresh.sort((a, b) => a.at - b.at)
        for (const h of fresh) {
          ringing.push(h)
          struck[h.part].push(h)
        }
      }
      ringing = ringing.filter((h) => t - h.at < Math.max(h.dur, 0) + TAIL[h.part])
      for (const p of PARTS) {
        const list = struck[p]
        let old = 0
        while (old < list.length && t - list[old].at > STRUCK) old++
        if (old) list.splice(0, old)
        level[p] = 0
      }
      for (const h of ringing) {
        const k = h.vel * ring(h.part, t - h.at, h.dur)
        if (k > level[h.part]) level[h.part] = k
      }
      while (lines.length && lines[0].at <= t) {
        line = lines.shift()!
        if (line.turn) turnedAt = line.at
      }
    },
    /** How strongly a part is sounding now, 0 to 1. */
    level: (part: Part) => level[part],
    /** The notes of a part struck in the last `STRUCK` seconds, oldest first. Do not change the list. */
    struck: (part: Part): readonly Hit[] => struck[part],
    /** The notes that began sounding since the frame before, oldest first. */
    fresh: (): readonly Hit[] => fresh,
    /** Where in the bar the music is. */
    beat(): Beat {
      if (!line) return { bar: -1, phase: 0, pulse: 0, tempo: 0, turned: Infinity }
      const phase = clamp((now - line.at) / line.seconds, 0, 0.9999)
      return { bar: line.bar, phase, pulse: (phase * 4) % 1, tempo: line.tempo, turned: now - turnedAt }
    },
    now: () => now,
    /** Notes handed over and not yet heard (for the checks). */
    waiting: () => waiting.length,
    /** Every note handed over so far (for the checks). */
    count: () => count,
    /** Forgets everything: the clock the times were on is gone. */
    clear() {
      waiting = []
      lines = []
      ringing = []
      fresh = []
      for (const p of PARTS) {
        struck[p] = []
        level[p] = 0
      }
      line = undefined
      turnedAt = -Infinity
      now = -Infinity
    },
  }
}

export type Stream = ReturnType<typeof createStream>
