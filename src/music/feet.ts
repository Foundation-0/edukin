/**
 * The notes the world plays itself: the player's footfalls and a kin's landings. Rules only, so it runs in the node
 * tests. See docs/music.md.
 *
 * The composer writes none of this. While the player walks, each eighth of the bar is a footfall, and the ground
 * under it is the instrument: grass is soft and low, a trodden path knocks, stone rings high, a wooden bridge is
 * hollow, shallow water plips, snow only crunches. The notes are rungs of the chord that is sounding, so a walk
 * cannot play a wrong one. Climbing a hill takes them up the chord a rung at a time, and a row of stepping stones
 * is a scale laid across the river: the first stone the lowest note and the last the highest.
 */
import { rung, type Chord, type Note, type Tread } from './compose'
import { pentPlace, pitch, type Key } from './theory'

/** What a foot can land on. */
export type Ground = Exclude<Tread, 'paw'>

/** Where the player is walking, as the footfalls need to know it. */
export interface Walk {
  ground: Ground
  /** Metres above the meadow. */
  height: number
  /** On a crossing (stepping stones, a bridge): how far across, 0 to 1. Left out anywhere else. */
  along?: number
}

/** A kin hopping along: whose voice lands, and the pitch that voice sits round. */
export interface Hop {
  id: string
  centre: number
}

interface Harmony {
  key: Key
  chord: Chord
}

/** Metres of climb that take the footfalls one rung up the chord. */
export const CLIMB = 9
/** Rungs before the climb starts again from the bottom: two octaves of the chord. */
const FLIGHT = 6
/** Semitones above the bottom of a ground's octave that its highest footfall may sound. Anything over comes down an octave. */
const HEADROOM = 26
/** The highest note a crossing may reach. A row that would go over sits an octave lower, whole. */
const TOP = 98

/** How each ground sounds a walk: its octave, how loud, and how many of the weak footfalls are heard (0 to 1). */
export const GROUNDS: Record<Ground, { octave: number; loud: number; weak: number }> = {
  // Nothing sits below the fourth octave: a phone's speaker would not give it.
  grass: { octave: 4, loud: 0.8, weak: 0.3 },
  path: { octave: 4, loud: 1, weak: 1 },
  stone: { octave: 5, loud: 0.85, weak: 1 },
  wood: { octave: 4, loud: 1, weak: 1 },
  water: { octave: 5, loud: 0.8, weak: 0.5 },
  snow: { octave: 4, loud: 0.55, weak: 0 },
}

/** How firmly each of the eight footfalls of a bar comes down. Left foot on the beat, right foot between. */
const TREAD = [0.5, 0.22, 0.36, 0.24, 0.44, 0.22, 0.36, 0.26]
/** Left, right, left, and a little higher: the rungs above the walk's own that each footfall of a bar plays. */
const GAIT = [0, 1, 0, 2, 0, 1, 0, 2]

/** A number from 0 to 1 that is always the same for the same bar and step. */
function lot(bar: number, step: number): number {
  let h = Math.imul(bar | 0, 0x9e3779b1) ^ Math.imul((step | 0) + 0x7f4a7c15, 0x85ebca6b)
  h ^= h >>> 15
  h = Math.imul(h, 0x2c1b3c6d)
  h ^= h >>> 13
  return (h >>> 0) / 4294967296
}

const fold = (n: number, m: number) => ((n % m) + m) % m
/** The last place of the scale laid over a crossing: nine notes, 0 to 8. */
const CROSSING = 8

/**
 * The note the footfall on eighth `step` of bar `bar` plays, or nothing when that foot comes down unheard (soft
 * ground swallows the weak ones). A walk is two footfalls to the eighth: `between` is the one that falls halfway to
 * the next eighth, and it is heard only on a crossing, where every stone and every plank is a note.
 */
export function footfall(
  h: Harmony,
  bar: number,
  step: number,
  walk: Walk,
  between = false,
): Note | undefined {
  const s = fold(Math.floor(step), 8),
    ground = GROUNDS[walk.ground] ?? GROUNDS.grass
  if (between ? walk.along === undefined : s % 2 === 1 && lot(bar, s) >= ground.weak) return undefined
  const ceiling = 12 * (ground.octave + 1) + HEADROOM
  let midi: number,
    vel = TREAD[s] * ground.loud
  if (walk.along !== undefined) {
    // A crossing is a scale: nine places from one bank to the other, in the notes that never clash. In a high key
    // the whole row sits an octave lower, so that it still only goes up.
    const place = Math.max(0, Math.min(CROSSING, Math.floor(walk.along * (CROSSING + 1))))
    const octave =
      pitch(h.key, pentPlace(h.key.mode, CROSSING), ground.octave) > TOP ? ground.octave - 1 : ground.octave
    midi = pitch(h.key, pentPlace(h.key.mode, place), octave)
    // A run, not a march: every footfall of a crossing is as firm as the last, the ones between a little lighter.
    vel = (between ? 0.3 : 0.4) * ground.loud
  } else {
    const climbed = fold(Math.floor((Number.isFinite(walk.height) ? walk.height : 0) / CLIMB), FLIGHT)
    midi = pitch(h.key, rung(h.chord, climbed + GAIT[s]), ground.octave)
    while (midi > ceiling) midi -= 12
  }
  return {
    part: 'step',
    step: between ? s + 0.5 : s,
    len: walk.ground === 'stone' || walk.ground === 'wood' ? 0.9 : 0.5,
    midi,
    vel,
    tread: walk.ground,
  }
}

/**
 * The note a kin's landing plays, or nothing. A kin hopping along is in the air on beats one and three and comes
 * down on two and four, on the rung of the chord nearest where its own voice sits.
 */
export function pawfall(h: Harmony, step: number, hop: Hop): Note | undefined {
  const s = fold(Math.floor(step), 8)
  if (s !== 2 && s !== 6) return undefined
  const centre = Math.max(48, Math.min(84, Number.isFinite(hop.centre) ? hop.centre : 67))
  let best = pitch(h.key, rung(h.chord, 0), 4)
  for (let k = -6; k <= 9; k++) {
    const m = pitch(h.key, rung(h.chord, k), 4)
    if (Math.abs(m - centre) < Math.abs(best - centre)) best = m
  }
  return {
    part: 'step',
    step: s,
    len: 0.6,
    midi: best,
    vel: s === 2 ? 0.34 : 0.28,
    singer: hop.id,
    tread: 'paw',
  }
}
