/**
 * The composer. It writes the music one bar at a time from the mood, and it never writes the same bar twice.
 * Rules only (no sound), and the same inputs always give the same bar, so it is tested without a browser.
 *
 * A bar has eight steps (eighth notes). Chords change every two bars and run in a cycle of four, which is kept for
 * a section of eight bars and then written afresh. Over them:
 *
 * - `pad`: the chord, held, very soft. At night it is most of the music.
 * - `bass`: comes in when the player has been walking a while.
 * - `fig`: a running figure of chord notes. Every note has a `gate`, and sounds only while the wind is at least
 *   that strong, so a gust fills the figure in and calm air empties it.
 * - `mel`: the kin. A phrase is two bars, a call and an answer, built from the singer's own call. Then it rests.
 * - `spark`: high single notes, gated by rain or by a clear night sky.
 * - `tick`: a light pulse, only when something is urgent.
 *
 * See docs/music.md.
 */
import type { Mood, Singer } from './mood'
import {
  COLOUR,
  PENT,
  inChord,
  mix,
  pentBelow,
  pentPlace,
  pitch,
  seeded,
  type Key,
  type ModeId,
} from './theory'

/**
 * `step` is the part the world plays itself: a footfall of the player's, a landing of a kin's (see feet.ts). The
 * composer writes none of it.
 */
export type Part = 'pad' | 'bass' | 'fig' | 'mel' | 'spark' | 'tick' | 'step'
/** What a `step` note was trodden on, or `paw` for a kin's landing. It decides the sound. */
export type Tread = 'grass' | 'path' | 'stone' | 'wood' | 'water' | 'snow' | 'paw'

export interface Note {
  part: Part
  /** Where in the bar it starts, in eighth notes (0 to just under 8; a half is a sixteenth). */
  step: number
  /** How long it is held, in eighth notes. */
  len: number
  midi: number
  /** 0 to 1. */
  vel: number
  /** It sounds only while the live level for its part (wind for `fig`, rain or stars for `spark`) is at least this. */
  gate?: number
  /** Whose voice sings it (`mel`), or which kin landed (`step`). */
  singer?: string
  /** What was trodden on (`step`). */
  tread?: Tread
}

export interface Chord {
  /** The scale degree the chord is built on, 0 to 6. */
  degree: number
  /** The third is held back and the fourth sounds in its place: the chord waits to be resolved. */
  sus: boolean
}

/** What the composer carries from one bar to the next. */
export interface Memory {
  /** The key in force. A new key is taken up only where a chord changes. */
  key: Key
  /** Bars the scale has been in force. */
  held: number
  /** The section the cycle and the figure were written for. */
  section: number
  cycle: number[]
  figure: number[]
  /** The last note the tune sang, as a safe-note place. */
  last: number
  /** The bar where the next phrase starts. */
  phraseAt: number
  /** The answering bar of a phrase already begun, to be played in the next bar. */
  answer?: Note[]
  /** Phrases sung so far. */
  phrases: number
}

export const STEPS_IN_BAR = 8
export const BARS_IN_SECTION = 8

/** Chords each scale moves between, with how often, and the ones it likes to come home from. */
const WALK: Record<ModeId, { to: [number, number][]; home: number[] }> = {
  lydian: {
    to: [
      [1, 4],
      [4, 2],
      [5, 2],
    ],
    home: [1, 4],
  },
  ionian: {
    to: [
      [3, 4],
      [5, 3],
      [4, 2],
      [1, 1],
    ],
    home: [4, 3],
  },
  mixolydian: {
    to: [
      [6, 4],
      [3, 3],
      [4, 1],
    ],
    home: [6, 3],
  },
  dorian: {
    to: [
      [3, 4],
      [6, 3],
      [2, 1],
    ],
    home: [3, 6],
  },
  aeolian: {
    to: [
      [5, 4],
      [6, 3],
      [3, 2],
    ],
    home: [6, 5],
  },
}

function pick<T>(rand: () => number, options: [T, number][]): T {
  let total = 0
  for (const [, w] of options) total += w
  let r = rand() * total
  for (const [v, w] of options) if ((r -= w) < 0) return v
  return options[options.length - 1][0]
}

/** Four chords, two bars each: home, away, somewhere else, and one that leads home again. */
export function cycleFor(mode: ModeId, rand: () => number): number[] {
  const { to, home } = WALK[mode]
  const second = pick(rand, to)
  const third = pick(rand, [[0, 2] as [number, number], ...to.filter(([d]) => d !== second)])
  const last = home.find((d) => d !== third) ?? home[0]
  return [0, second, third, rand() < 0.7 ? last : home[0] === third ? home[1] : home[0]]
}

const SHAPES = {
  broken: [0, 2, 1, 2, 3, 2, 1, 2],
  rise: [0, 1, 2, 3, 2, 3, 4, 3],
  rock: [0, 3, 2, 3, 1, 3, 2, 3],
  wave: [0, 1, 2, 3, 4, 3, 2, 1],
  fall: [4, 3, 2, 3, 2, 1, 0, 1],
}

/** The running figure for a section: eight rungs of the chord's ladder (root, third, fifth, root above, ...). */
export function figureFor(mood: Mood, rand: () => number): number[] {
  const shape = mood.flow
    ? SHAPES.wave
    : pick(rand, [
        [SHAPES.broken, 3],
        [SHAPES.rise, mood.rise > 0.3 ? 5 : 2],
        [SHAPES.rock, 2],
        [SHAPES.fall, mood.rise < -0.3 ? 5 : 1],
      ])
  const out = [...shape]
  // One small change each time, so a shape heard before is not quite the same.
  const i = 1 + Math.floor(rand() * 7)
  out[i] = Math.max(0, Math.min(5, out[i] + (rand() < 0.5 ? 1 : -1)))
  return out
}

/** The chord's ladder as scale places: rung 0 is the root, 1 the third (or the fourth when held back), and so on up. */
export function rung(chord: Chord, k: number): number {
  const third = chord.sus ? 3 : 2
  return chord.degree + 7 * Math.floor(k / 3) + [0, third, 4][((k % 3) + 3) % 3]
}

/** How strongly each of the eight steps is felt. The wind fills in the weak ones last. */
const WEIGHT = [1, 0.15, 0.55, 0.3, 0.8, 0.2, 0.6, 0.35]

const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x))
const sameKey = (a: Key, b: Key) => a.tonic === b.tonic && a.mode === b.mode

/** Keeps a pitch inside a range by moving it whole octaves. */
function within(midi: number, low: number, high: number) {
  let m = midi
  while (m < low) m += 12
  while (m > high) m -= 12
  return m
}

/** The safe-note place whose pitch (tonic in octave 4) is nearest to a MIDI pitch. */
function placeNear(key: Key, midi: number): number {
  let best = 0,
    gap = Infinity
  for (let q = -12; q <= 22; q++) {
    const d = Math.abs(pitch(key, pentPlace(key.mode, q)) - midi)
    if (d < gap) {
      gap = d
      best = q
    }
  }
  return best
}

/** The safe-note place nearest `q` that is also a note of the chord. Falls back to `q` when none is close. */
export function landing(mode: ModeId, degree: number, q: number): number {
  for (const d of [0, -1, 1, -2, 2]) if (inChord(degree, pentPlace(mode, q + d))) return q + d
  return q
}

/** Rhythms for a bar of tune, as the steps notes start on, from few notes to many. */
const RHYTHMS: number[][][] = [
  [
    [0, 4],
    [1, 4],
    [0, 3, 6],
    [2, 6],
  ],
  [
    [0, 2, 4],
    [0, 3, 4, 6],
    [1, 2, 4, 6],
    [0, 2, 3, 6],
  ],
  [
    [0, 1, 2, 4, 6],
    [0, 2, 3, 4, 6, 7],
    [0, 1, 3, 4, 5, 6],
  ],
]

interface Sung {
  step: number
  len: number
  q: number
  vel: number
}

/** A singer's call, placed in the key: the notes it knows, starting from a chord note near its own pitch. */
function statement(key: Key, chord: Chord, who: Singer, start: number, shift: number, flip: boolean): Sung[] {
  const shape = who.contour.slice(0, who.known ?? who.contour.length)
  const q0 = landing(key.mode, chord.degree, placeNear(key, who.centre)) + shift
  return shape.map((c, i) => ({
    step: start + i * who.gap,
    len: i === shape.length - 1 ? Math.max(2, who.gap * 2) : who.gap,
    q: q0 + (flip ? -c : c),
    vel: 0.62 + 0.18 * (i / Math.max(1, shape.length - 1)),
  }))
}

/**
 * A line that wanders by step from where the tune was, on a rhythm, and comes to rest on a note of the chord.
 * With `onward` the first note already moves on from `from` (the line carries on from something just sung).
 */
function wander(
  mood: Mood,
  key: Key,
  chord: Chord,
  who: Singer,
  from: number,
  rhythm: number[],
  rand: () => number,
  onward = false,
): Sung[] {
  if (!rhythm.length) return []
  const home = placeNear(key, who.centre)
  let q = from
  const out: Sung[] = []
  rhythm.forEach((step, i) => {
    const pull = q > home + 4 ? -1.5 : q < home - 3 ? 1.5 : 0
    const lean = mood.rise * 1.2 + pull
    const d = pick(rand, [
      [-2, 1],
      [-1, Math.max(0.4, 4 - lean * 2)],
      [0, 0.8],
      [1, Math.max(0.4, 4 + lean * 2)],
      [2, 1],
    ])
    if (i > 0 || onward) q += d
    const next = rhythm[i + 1] ?? STEPS_IN_BAR
    out.push({
      step,
      len: Math.min(4, next - step),
      q,
      vel: 0.55 + 0.2 * WEIGHT[Math.floor(step) % STEPS_IN_BAR],
    })
  })
  const end = out[out.length - 1]
  end.q = landing(key.mode, chord.degree, end.q)
  end.len = Math.max(end.len, 3)
  return out
}

/**
 * Slips the scale's telling note in between two notes that lie either side of it, when there is room. It is soft
 * and short, and the note after it is the one it leans on.
 */
function colour(mode: ModeId, line: Sung[], rand: () => number): (Sung & { place?: number })[] {
  const tell = COLOUR[mode]
  const out: (Sung & { place?: number })[] = []
  let used = false
  line.forEach((n, i) => {
    out.push(n)
    const next = line[i + 1]
    if (used || !next || next.step - n.step < 2) return
    const a = pentPlace(mode, n.q),
      b = pentPlace(mode, next.q)
    if (Math.abs(a - b) !== 2) return
    const between = Math.min(a, b) + 1
    if (((between % 7) + 7) % 7 !== tell || rand() > 0.6) return
    used = true
    const half = (next.step - n.step) / 2
    out[out.length - 1] = { ...n, len: half }
    out.push({ step: n.step + half, len: half, q: n.q, vel: n.vel * 0.7, place: between })
  })
  return out
}

function sing(key: Key, who: Singer, line: (Sung & { place?: number })[]): Note[] {
  // The singer's own octave: the tune is written near its pitch already, this only keeps it in range.
  return line.map((n) => ({
    part: 'mel' as const,
    step: n.step,
    len: n.len,
    midi: within(pitch(key, n.place ?? pentPlace(key.mode, n.q)), who.centre - 9, who.centre + 14),
    vel: clamp(n.vel),
    singer: who.id,
  }))
}

/** Splits a line that runs past the bar into this bar and the next. */
function split(line: Sung[]): [Sung[], Sung[]] {
  return [
    line.filter((n) => n.step < STEPS_IN_BAR),
    line.filter((n) => n.step >= STEPS_IN_BAR).map((n) => ({ ...n, step: n.step - STEPS_IN_BAR })),
  ]
}

/**
 * One phrase: a call in this bar and an answer in the next. The lead sings. What it sings is its own call, said
 * plainly every fourth phrase and otherwise moved, turned upside down, started and then left, or left alone for a
 * wandering line. With others on the team, one of them sometimes answers with its own call.
 */
function phrase(
  mood: Mood,
  key: Key,
  chord: Chord,
  nextChord: Chord,
  mem: Memory,
  rand: () => number,
  plain = false,
) {
  const lead = mood.voices[0]
  const others = mood.voices.slice(1).filter((v) => v.known === undefined)
  const start = pick(rand, [
    [0, 3],
    [1, 2],
    [2, 1],
  ])
  if (lead.known !== undefined) {
    // A shy kin: only what it has dared so far, once, and then a long quiet.
    const call =
      lead.known > 0 ? statement(key, chord, lead, start, 0, false).filter((n) => n.step < STEPS_IN_BAR) : []
    return {
      call: sing(key, lead, call),
      answer: [] as Note[],
      last: call[call.length - 1]?.q ?? mem.last,
      rest: 4 + Math.floor(rand() * 3),
    }
  }
  const kind =
    plain || mem.phrases % 4 === 0
      ? 'say'
      : pick(rand, [
          ['say', 2],
          ['shift', 3],
          ['flip', 1.5],
          ['head', 3],
          ['walk', 2.5],
          ['duet', others.length ? 3 : 0],
        ] as [string, number][])
  const busy = mood.energy > 0.6 ? 2 : mood.energy > 0.3 ? 1 : 0
  const rhythm = (level: number) => RHYTHMS[level][Math.floor(rand() * RHYTHMS[level].length)]
  let line: Sung[]
  if (kind === 'say' || kind === 'duet') line = statement(key, chord, lead, start, 0, false)
  else if (kind === 'shift') line = statement(key, chord, lead, start, rand() < 0.5 ? 1 : -1, false)
  else if (kind === 'flip') line = statement(key, chord, lead, start, 2, true)
  else if (kind === 'head') {
    const head = statement(key, chord, lead, 0, 0, false).slice(0, 2)
    const free = head.length ? head[head.length - 1].step + lead.gap : 0
    const tail = wander(
      mood,
      key,
      chord,
      lead,
      head[head.length - 1]?.q ?? mem.last,
      rhythm(busy).filter((s) => s >= free),
      rand,
      true,
    )
    if (head.length && tail.length)
      head[head.length - 1].len = Math.min(
        head[head.length - 1].len,
        tail[0].step - head[head.length - 1].step,
      )
    line = [...head, ...tail]
  } else line = wander(mood, key, chord, lead, landing(key.mode, chord.degree, mem.last), rhythm(busy), rand)

  const [call, over] = split(line)
  const from = (over[over.length - 1] ?? call[call.length - 1])?.q ?? mem.last
  const free = over.length ? over[over.length - 1].step + over[over.length - 1].len : 0
  let answer: Note[]
  let last = from
  if (kind === 'duet') {
    const other = others[Math.floor(rand() * others.length)]
    const theirs = statement(key, nextChord, other, Math.min(4, Math.ceil(free)), 0, false).filter(
      (n) => n.step < STEPS_IN_BAR,
    )
    answer = [...sing(key, lead, over), ...sing(key, other, theirs)]
  } else {
    const steps = rhythm(Math.max(0, busy - 1)).filter((s) => s >= free && s <= 6)
    // The answer leans downward and comes home: its last note is a note of the chord, held.
    const reply = [
      ...over,
      ...wander({ ...mood, rise: mood.rise - 0.6 }, key, nextChord, lead, from, steps, rand, true),
    ]
    if (reply.length) {
      const end = reply[reply.length - 1]
      end.q = landing(key.mode, nextChord.degree, end.q)
      end.len = Math.max(end.len, 3)
      last = end.q
    }
    answer = sing(key, lead, colour(key.mode, reply, rand))
  }
  // Then it rests: longer when little is going on and at night.
  const rest = Math.max(0, Math.round(2.6 * (1 - mood.energy) + 1.5 * mood.night + rand() * 1.2))
  return { call: sing(key, lead, colour(key.mode, call, rand)), answer, last, rest }
}

export function freshMemory(key: Key): Memory {
  return {
    key,
    held: 0,
    section: -1,
    cycle: [0, 3, 0, 4],
    figure: [...SHAPES.broken],
    last: 0,
    phraseAt: 0,
    phrases: 0,
  }
}

/** Something that happened, for the next bar to take up. */
export interface Cue {
  /** Come home: this bar's chord is the tonic, with nothing held back. */
  home?: boolean
  /** The lead sings its call plainly, now, whatever it was in the middle of. */
  say?: boolean
  /** Take this turning: this bar's chord is built on this degree of the scale (the player chose something). */
  to?: number
}

export interface Bar {
  notes: Note[]
  chord: Chord
  key: Key
  memory: Memory
}

/**
 * Writes bar number `bar`. `seed` is the save's own number. `memory` is what the last bar handed on (leave it out
 * for the first bar). `cue` is something that just happened. Nothing here is random in the loose sense: the same
 * inputs always give the same bar.
 */
export function composeBar(mood: Mood, bar: number, seed: number, memory?: Memory, cue: Cue = {}): Bar {
  const mem: Memory = memory ? { ...memory } : freshMemory(mood.key)
  const inSection = ((bar % BARS_IN_SECTION) + BARS_IN_SECTION) % BARS_IN_SECTION
  const section = Math.floor(bar / BARS_IN_SECTION)
  const rand = seeded(mix(seed, bar, 7919))

  // A new key is taken up where a chord changes. A new scale waits until the old one has had four bars, and a new
  // tonic waits for the start of a section, so the ground does not move under a phrase.
  let rewrite = mem.section !== section
  if (!sameKey(mem.key, mood.key) && inSection % 2 === 0) {
    const tonicMoves = mem.key.tonic !== mood.key.tonic
    if (!memory || (tonicMoves ? inSection === 0 : mem.held >= 4)) {
      mem.key = mood.key
      mem.held = 0
      mem.answer = undefined
      rewrite = true
    }
  }
  mem.held++
  const key = mem.key
  if (rewrite) {
    const fresh = seeded(mix(seed, section, 104729))
    // Half the time a section keeps the chords of the one before, so there is something to recognise.
    if (mem.section < 0 || mem.cycle[0] !== 0 || fresh() < 0.5 || !sameKey(key, memory?.key ?? key))
      mem.cycle = cycleFor(key.mode, fresh)
    mem.figure = figureFor(mood, fresh)
    mem.section = section
  }

  const slot = Math.floor(inSection / 2)
  const chord: Chord = cue.home
    ? { degree: 0, sus: false }
    : cue.to !== undefined && Number.isFinite(cue.to)
      ? { degree: ((Math.round(cue.to) % 7) + 7) % 7, sus: false }
      : { degree: mem.cycle[slot], sus: mood.tension > 0.5 }
  const nextDegree = mem.cycle[(slot + (inSection % 2)) % 4]
  const notes: Note[] = []
  const firstOfChord = inSection % 2 === 0

  // ---- pad: the chord, held for its two bars ----
  if (firstOfChord) {
    const root = within(pitch(key, chord.degree, 3), 43, 57)
    const len = STEPS_IN_BAR * 2
    notes.push({ part: 'pad', step: 0, len, midi: root, vel: 0.6 })
    notes.push({
      part: 'pad',
      step: 0,
      len,
      midi: within(pitch(key, chord.degree + 4, 3), root + 5, root + 16),
      vel: 0.48,
    })
    if (mood.energy > 0.25 || mood.night > 0.5)
      notes.push({
        part: 'pad',
        step: 0,
        len,
        midi: within(pitch(key, rung(chord, 1), 4), root + 12, root + 24),
        vel: 0.36,
      })
  }

  // ---- bass ----
  if (mood.energy >= 0.3 || mood.urgency >= 0.3) {
    const root = within(pitch(key, chord.degree, 2), 38, 50)
    const fifth = within(pitch(key, chord.degree + 4, 2), 40, 55)
    if (mood.urgency >= 0.5) {
      for (const step of [0, 2, 4, 6])
        notes.push({
          part: 'bass',
          step,
          len: 1.2,
          midi: step === 4 ? fifth : root,
          vel: step === 0 ? 0.8 : 0.6,
        })
    } else {
      notes.push({ part: 'bass', step: 0, len: 3, midi: root, vel: 0.75 })
      notes.push({ part: 'bass', step: 4, len: 2, midi: rand() < 0.6 ? fifth : root, vel: 0.55 })
      if (!firstOfChord && rand() < 0.4) {
        // A step up or down into the next chord's root.
        const target = within(pitch(key, nextDegree, 2), 38, 50)
        const from = within(pitch(key, nextDegree + (rand() < 0.5 ? 1 : -1), 2), target - 3, target + 3)
        notes.push({ part: 'bass', step: 7, len: 1, midi: from, vel: 0.45 })
      }
    }
  }

  // ---- fig: the running figure the wind plays ----
  {
    // It sits under the tune: an octave below the singers by day, lower still in a cave, higher on the ridge.
    const lift = Math.round(mood.lift),
      octave = 3 + lift,
      low = 48 + 12 * lift,
      high = 76 + 7 * lift
    for (let step = 0; step < STEPS_IN_BAR; step++) {
      const place = rung(chord, mem.figure[step])
      // Strong steps have low gates and sound in the lightest air. Weak ones need a breeze.
      const gate = clamp(0.08 + (1 - WEIGHT[step]) * 0.8 + (rand() - 0.5) * 0.12, 0.04, 0.95)
      notes.push({
        part: 'fig',
        step,
        len: 1.5,
        midi: within(pitch(key, place, octave), low, high),
        vel: 0.4 + 0.35 * WEIGHT[step],
        gate,
      })
      // In a strong wind, quick notes run between the rungs.
      if (step % 2 === 1)
        notes.push({
          part: 'fig',
          step: step + 0.5,
          len: 0.8,
          midi: within(pitch(key, place + 1, octave), low, high),
          vel: 0.3,
          gate: clamp(0.86 + rand() * 0.12, 0, 0.99),
        })
    }
  }

  // ---- mel: the kin ----
  if (mem.answer && !cue.say) {
    notes.push(...mem.answer)
    mem.answer = undefined
  } else if (mood.voices.length && (cue.say || (mood.hush < 0.7 && bar >= mem.phraseAt))) {
    const sung = phrase(mood, key, chord, { degree: nextDegree, sus: chord.sus }, mem, rand, !!cue.say)
    notes.push(...sung.call)
    if (sung.answer.length) mem.answer = sung.answer
    mem.last = sung.last
    mem.phrases++
    mem.phraseAt = bar + 2 + sung.rest
  }

  // ---- spark: drops of rain, or stars ----
  if (mood.rain > 0.02 || mood.stars > 0.1) {
    for (let step = 0; step < STEPS_IN_BAR; step++) {
      const q = 10 + Math.floor(rand() * 9)
      notes.push({
        part: 'spark',
        step: step + (rand() < 0.3 ? 0.5 : 0),
        len: 1,
        midi: within(pitch(key, pentPlace(key.mode, q)), 84, 100),
        vel: 0.3 + rand() * 0.4,
        gate: clamp(0.03 + rand() * 0.97),
      })
    }
  }

  // ---- tick: a light pulse when something is urgent ----
  if (mood.urgency >= 0.35) {
    const midi = within(pitch(key, chord.degree + 4, 5), 76, 88)
    for (const step of [1, 3, 5, 7])
      notes.push({ part: 'tick', step, len: 0.5, midi, vel: step === 3 || step === 7 ? 0.6 : 0.45 })
  }

  return { notes: notes.sort((a, b) => a.step - b.step), chord, key, memory: mem }
}

/** The notes of a bar that actually sound at a live level for each gated part. */
export function sounding(notes: readonly Note[], live: { wind: number; drops: number }): Note[] {
  return notes.filter((n) => n.gate === undefined || n.gate <= (n.part === 'fig' ? live.wind : live.drops))
}

/** The live level that opens the figure's gates: the wind, lifted by a gust and thinned at night. */
export const windLevel = (mood: Mood, gust: number) => clamp(mood.wind * (0.55 + 0.9 * clamp(gust)) + 0.04)
/** The live level for the high notes: rain if it is raining, otherwise a few for the stars. */
export const dropLevel = (mood: Mood) => (mood.rain > 0.02 ? clamp(0.06 + mood.rain * 0.5) : mood.stars * 0.1)

/** The highest safe-note place at or below a scale place: used to keep a hand-made sound on a safe note. */
export const safeBelow = (mode: ModeId, p: number) => pentPlace(mode, pentBelow(mode, p))

export { PENT }
