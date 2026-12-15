/**
 * The few facts about pitch that the music is built from. Plain arithmetic, so it runs in the node tests.
 *
 * Pitches are MIDI numbers (60 is middle C, 69 is the A at 440 Hz). A place in a seven-note scale is a whole number
 * `p`: 0 is the tonic, 7 the tonic an octave up, -1 the note just below the tonic. See docs/music.md.
 */

/** The five scales the valley uses, from the darkest to the brightest. Each differs from the next by one note. */
export const MODES = ['aeolian', 'dorian', 'mixolydian', 'ionian', 'lydian'] as const
export type ModeId = (typeof MODES)[number]

/** Semitones above the tonic for each of the seven degrees. */
export const STEPS: Record<ModeId, readonly number[]> = {
  lydian: [0, 2, 4, 6, 7, 9, 11],
  ionian: [0, 2, 4, 5, 7, 9, 11],
  mixolydian: [0, 2, 4, 5, 7, 9, 10],
  dorian: [0, 2, 3, 5, 7, 9, 10],
  aeolian: [0, 2, 3, 5, 7, 8, 10],
}

/** How bright a scale is: lydian +1, ionian 0, down to aeolian -3. */
export const brightnessOf = (mode: ModeId) => MODES.indexOf(mode) - 3
/** The scale for a brightness. Anything outside -3..1 is held at the nearest end. */
export const modeFor = (brightness: number): ModeId =>
  MODES[Math.max(0, Math.min(MODES.length - 1, Math.round(brightness) + 3))]

/**
 * Five of the seven degrees that have no semitone between any two of them, so a tune made only of these can never
 * grate against the chord under it. Major-sounding scales keep 1 2 3 5 6, minor-sounding ones 1 3 4 5 7.
 */
export const PENT: Record<ModeId, readonly number[]> = {
  lydian: [0, 1, 2, 4, 5],
  ionian: [0, 1, 2, 4, 5],
  mixolydian: [0, 1, 2, 4, 5],
  dorian: [0, 2, 3, 4, 6],
  aeolian: [0, 2, 3, 4, 6],
}

/**
 * The one degree that tells a scale from its neighbour: the raised fourth of lydian, the seventh that leads home
 * in ionian, the lowered seventh of mixolydian, the bright sixth of dorian and the dark sixth of aeolian. A tune
 * touches it now and then so the scale can be heard for what it is.
 */
export const COLOUR: Record<ModeId, number> = { lydian: 3, ionian: 6, mixolydian: 6, dorian: 5, aeolian: 5 }

const mod = (n: number, m: number) => ((n % m) + m) % m

export interface Key {
  /** Pitch class of the tonic, 0 (C) to 11 (B). */
  tonic: number
  mode: ModeId
}

/** MIDI number of scale place `p`, with place 0 at the tonic in octave `octave` (4 puts it in the octave of middle C). */
export function pitch(key: Key, p: number, octave = 4): number {
  const steps = STEPS[key.mode]
  return 12 * (octave + 1) + key.tonic + 12 * Math.floor(p / 7) + steps[mod(p, 7)]
}

/** Scale place of pentatonic place `q` (0 is the tonic, 5 the tonic an octave up). */
export function pentPlace(mode: ModeId, q: number): number {
  return 7 * Math.floor(q / 5) + PENT[mode][mod(q, 5)]
}

/** The pentatonic place at or nearest below scale place `p`. */
export function pentBelow(mode: ModeId, p: number): number {
  const d = mod(p, 7),
    oct = Math.floor(p / 7),
    pent = PENT[mode]
  let i = pent.length - 1
  while (i > 0 && pent[i] > d) i--
  return 5 * oct + i
}

/** The three places of the chord built on scale degree `degree`: its root, third and fifth. */
export const triad = (degree: number): [number, number, number] => [degree, degree + 2, degree + 4]

/** True when scale place `p` is one of the three notes of the chord on `degree` (in any octave). */
export const inChord = (degree: number, p: number) => [0, 2, 4].includes(mod(p - degree, 7))

/** The chord note nearest to scale place `p`. A tie goes to the lower one. */
export function nearestChordPlace(degree: number, p: number): number {
  let best = p,
    gap = Infinity
  for (let k = p - 3; k <= p + 3; k++) {
    if (!inChord(degree, k)) continue
    const d = Math.abs(k - p)
    if (d < gap) {
      gap = d
      best = k
    }
  }
  return best
}

export const hz = (midi: number) => 440 * 2 ** ((midi - 69) / 12)
export const midiOf = (freq: number) => 69 + 12 * Math.log2(freq / 440)

/** Every MIDI pitch of the key's scale (or only its five safe notes) between `low` and `high`. */
export function scalePitches(key: Key, low: number, high: number, safeOnly = false): number[] {
  const steps = STEPS[key.mode],
    keep = safeOnly ? PENT[key.mode].map((d) => steps[d]) : steps,
    out: number[] = []
  for (let m = Math.ceil(low); m <= high; m++) if (keep.includes(mod(m - key.tonic, 12))) out.push(m)
  return out
}

/**
 * The pitch of the key nearest to `midi`. With `safeOnly`, only the five safe notes are used. This is how a sound
 * made by the player's hands is put in tune with the music: its own shape is kept, each note moves to the nearest
 * one that belongs. A tie goes down.
 */
export function snap(key: Key, midi: number, safeOnly = true): number {
  const near = scalePitches(key, midi - 4, midi + 4, safeOnly)
  let best = Math.round(midi),
    gap = Infinity
  for (const m of near) {
    const d = Math.abs(m - midi)
    if (d < gap - 1e-9) {
      gap = d
      best = m
    }
  }
  return best
}

/** True when a MIDI pitch belongs to the key's scale. */
export const inKey = (key: Key, midi: number) =>
  STEPS[key.mode].includes(mod(Math.round(midi) - key.tonic, 12))

/**
 * A call given as frequencies, turned into a shape: how many safe notes each note lies above or below the first.
 * Twelve semitones are five safe notes, so a gap in semitones is divided by 2.4. The shape can then be sung in any
 * key and still rise and fall where the call does.
 */
export function contourOf(freqs: readonly number[]): number[] {
  if (!freqs.length) return []
  const first = midiOf(freqs[0])
  return freqs.map((f) => {
    const q = Math.round((midiOf(f) - first) / 2.4)
    return q === 0 ? 0 : q
  })
}

/** Small seeded generator (mulberry32): the same seed always gives the same music. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** One whole number from several, well mixed, for seeding. */
export function mix(...parts: number[]): number {
  let h = 2166136261
  for (const p of parts) {
    h ^= Math.round(p) | 0
    h = Math.imul(h, 16777619)
    h ^= h >>> 13
  }
  return h >>> 0
}
