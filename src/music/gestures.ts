/**
 * The music's replies to single moments, and the tuning of the sounds the player's own hands make.
 * Rules only, so it runs in the node tests. See docs/music.md.
 *
 * A gesture is a handful of notes that start now, written in the key the music is in at that moment. A question
 * rises and stops short of home. An answer comes down onto the tonic. Each is given as `Note`s whose `step` counts
 * eighth notes from the moment it starts.
 */
import type { Chord, Note } from './compose'
import type { Singer } from './mood'
import { PENT, hz, midiOf, pentPlace, pitch, scalePitches, snap, type Key } from './theory'

export interface Harmony {
  key: Key
  chord: Chord
}

/** The next safe note of the key above (`dir` 1) or below (`dir` -1) a pitch. */
export function nextSafe(key: Key, midi: number, dir: 1 | -1): number {
  const near = scalePitches(key, midi - 5, midi + 5, true)
  if (dir > 0) return near.find((m) => m > midi + 1e-6) ?? midi + 2
  return [...near].reverse().find((m) => m < midi - 1e-6) ?? midi - 2
}

/**
 * Puts a run of pitches (in Hz) in tune with the key and keeps its shape: each note moves to the nearest safe note,
 * and a note that was higher than the one before it stays higher, a lower one stays lower, a repeat stays a repeat.
 */
export function tuned(key: Key, freqs: readonly number[]): number[] {
  const out: number[] = []
  freqs.forEach((f, i) => {
    const want = midiOf(f)
    let m = snap(key, want)
    if (i > 0) {
      const before = midiOf(freqs[i - 1]),
        prev = out[i - 1]
      if (want > before + 0.01 && m <= prev) m = nextSafe(key, prev, 1)
      else if (want < before - 0.01 && m >= prev) m = nextSafe(key, prev, -1)
      else if (Math.abs(want - before) <= 0.01) m = prev
    }
    out.push(m)
  })
  return out.map(hz)
}

/** One pitch in Hz moved to the nearest safe note of the key. */
export const tunedOne = (key: Key, freq: number) => hz(snap(key, midiOf(freq)))

export type GestureId =
  /** A first time went into the sketch book: three light notes going up. */
  | 'first'
  /** Something is unanswered: the line rises and stops on the second note of the scale, short of home. */
  | 'question'
  /** It was answered, or something was understood: three notes down onto the tonic, and the chord under it. */
  | 'answer'
  /** A clock of seeds was blown: a quick soft run upward. */
  | 'puff'
  /** The shy kin bolted: its voice, three quick notes falling. */
  | 'bolt'
  /** A kin sings what it knows of its call, once, now. */
  | 'call'
  /** A friend was made: its whole call, then again with a second voice a third above, and the chord. */
  | 'friend'
  /** The airship came in to land, or a rest began: two slow notes onto the tonic. */
  | 'settle'

const major = (key: Key) => PENT[key.mode][1] === 1

/** A singer's call as safe-note places starting near its own pitch. */
function callPlaces(key: Key, who: Singer, count = who.known ?? who.contour.length): number[] {
  let q0 = 0,
    gap = Infinity
  for (let q = -12; q <= 22; q++) {
    const d = Math.abs(pitch(key, pentPlace(key.mode, q)) - who.centre)
    if (d < gap) {
      gap = d
      q0 = q
    }
  }
  return who.contour.slice(0, count).map((c) => q0 + c)
}

/**
 * The notes of a gesture. `who` is the singer for the ones a kin sings (`bolt`, `call`, `friend`). Notes are given
 * with `part` so the engine knows which instrument plays them: `mel` in the singer's voice, `spark` for bells.
 */
export function gesture(id: GestureId, h: Harmony, who?: Singer): Note[] {
  const { key } = h
  const at = (p: number, octave = 5) => pitch(key, p, octave)
  const safe = (q: number, octave = 5) => pitch(key, pentPlace(key.mode, q), octave)
  const bell = (step: number, midi: number, vel: number, len = 2): Note => ({
    part: 'spark',
    step,
    len,
    midi,
    vel,
  })
  const voice = (step: number, midi: number, vel: number, len: number): Note => ({
    part: 'mel',
    step,
    len,
    midi,
    vel,
    singer: who?.id,
  })
  switch (id) {
    case 'first':
      return [bell(0, safe(3), 0.5), bell(1, safe(4), 0.55), bell(2, safe(5), 0.65, 4)]
    case 'question': {
      // Fifth, then the sixth (or the seventh in a minor scale), then up to the second: it does not land.
      const mid = major(key) ? 5 : 6
      return [bell(0, at(4, 4), 0.5), bell(1, at(mid, 4), 0.55), bell(2, at(8, 4), 0.65, 5)]
    }
    case 'answer':
      return [
        bell(0, at(9, 4), 0.55),
        bell(1, at(8, 4), 0.5),
        bell(2, at(7, 4), 0.7, 6),
        { part: 'pad', step: 2, len: 8, midi: at(0, 3), vel: 0.5 },
        { part: 'pad', step: 2, len: 8, midi: at(4, 3), vel: 0.4 },
        { part: 'pad', step: 2, len: 8, midi: at(2, 4), vel: 0.35 },
      ]
    case 'puff':
      return [0, 1, 2, 3, 4].map((i) => bell(i * 0.5, safe(5 + i, 5), 0.22 + i * 0.04, 1))
    case 'settle':
      return [
        bell(0, at(8, 4), 0.5, 3),
        bell(3, at(7, 4), 0.6, 8),
        { part: 'pad', step: 3, len: 8, midi: at(0, 3), vel: 0.45 },
      ]
    case 'bolt': {
      if (!who) return []
      const top = callPlaces(key, who, 1)[0] + 3
      return [0, 1, 2].map((i) => voice(i * 0.5, pitch(key, pentPlace(key.mode, top - i)), 0.5 - i * 0.08, 1))
    }
    case 'call': {
      if (!who) return []
      return callPlaces(key, who).map((q, i, all) =>
        voice(
          i * who.gap,
          pitch(key, pentPlace(key.mode, q)),
          0.6 + 0.15 * (i / Math.max(1, all.length - 1)),
          i === all.length - 1 ? 4 : who.gap,
        ),
      )
    }
    case 'friend': {
      if (!who) return []
      const places = callPlaces(key, who, who.contour.length)
      const span = places.length * who.gap
      const once = (from: number, vel: number, up: number): Note[] =>
        places.map((q, i) =>
          voice(
            from + i * who.gap,
            pitch(key, pentPlace(key.mode, q + up)),
            vel,
            i === places.length - 1 ? 4 : who.gap,
          ),
        )
      const end = span * 2 + 1
      return [
        ...once(0, 0.7, 0),
        ...once(span + 1, 0.75, 0),
        // The second time another voice joins two safe notes above: a friend sings along.
        ...once(span + 1, 0.45, 2).map((n) => ({ ...n, part: 'spark' as const, singer: undefined })),
        { part: 'pad', step: end, len: 10, midi: at(0, 3), vel: 0.6 },
        { part: 'pad', step: end, len: 10, midi: at(4, 3), vel: 0.5 },
        { part: 'pad', step: end, len: 10, midi: at(2, 4), vel: 0.45 },
        bell(end, at(7, 5), 0.6, 8),
      ]
    }
  }
}
