/**
 * The sound of the music: a few quiet instruments and a clock that plays what the composer writes.
 *
 * Nothing is decided here. `compose.ts` writes the notes and `mood.ts` says how loud each part is; this file turns a
 * note into oscillators, keeps time a little ahead of the clock so the pulse never depends on the frame rate, and
 * fades things so nothing starts or stops with a click. See docs/music.md.
 *
 * The same code plays live and renders offline (for the checks, and to listen to a mood without playing the game).
 */
import {
  composeBar,
  dropLevel,
  windLevel,
  STEPS_IN_BAR,
  type Bar,
  type Chord,
  type Cue,
  type Memory,
  type Note,
  type Part,
} from './compose'
import { footfall, pawfall, type Hop, type Walk } from './feet'
import { gesture, type GestureId, type Harmony } from './gestures'
import { ease, levels, type Mood, type Singer } from './mood'
import { hz, seeded, type Key } from './theory'
import type { Barline, Sounded } from '../stir/stream'

/** How loud the whole of the music is at its bus. It sits under the game's own sounds. */
export const MUSIC_GAIN = 0.56
/** Seconds the clock looks ahead when it schedules notes. */
const AHEAD = 0.3
/** The loudest a single note of each part is, before the part's own level. */
const PEAK: Record<Part, number> = {
  pad: 0.036,
  bass: 0.052,
  fig: 0.038,
  mel: 0.05,
  spark: 0.022,
  tick: 0.012,
  step: 0.034,
}
const PARTS: Part[] = ['pad', 'bass', 'fig', 'mel', 'spark', 'tick', 'step']
/** Seconds ahead that a footfall or a landing is decided: late, so that they start and stop with the feet. */
const NEAR = 0.11
/** Seconds after the world last said where the feet are that it is taken to have stopped. */
const STALE = 0.4

type Ctx = BaseAudioContext

/**
 * A little over a second of fading hiss: the echo of a place. One channel, because the echo is the dearest thing
 * here to work out and a second channel doubles it.
 */
function echo(c: Ctx): AudioBuffer {
  const len = Math.floor(c.sampleRate * 1.2)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const d = buf.getChannelData(0),
    r = seeded(31)
  let low = 0
  for (let i = 0; i < len; i++) {
    const t = i / len
    // Smoothed a little, so the echo is soft and not bright.
    low += (r() * 2 - 1 - low) * 0.35
    d[i] = low * (1 - t) ** 2.4 * (i < 200 ? i / 200 : 1)
  }
  return buf
}

function hiss(c: Ctx): AudioBuffer {
  const len = Math.floor(c.sampleRate * 0.25)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const d = buf.getChannelData(0),
    r = seeded(5)
  for (let i = 0; i < len; i++) d[i] = r() * 2 - 1
  return buf
}

/** The instruments and their wiring, on any audio context. */
export function band(c: Ctx, out: AudioNode) {
  const bus = c.createGain()
  bus.gain.value = 0
  // A gentle limiter: many soft notes at once must never add up to a loud one.
  const limit = c.createDynamicsCompressor()
  limit.threshold.value = -22
  limit.knee.value = 14
  limit.ratio.value = 5
  limit.attack.value = 0.008
  limit.release.value = 0.3
  bus.connect(limit)
  limit.connect(out)
  const room = c.createConvolver()
  room.buffer = echo(c)
  const send = c.createGain()
  send.gain.value = 0.2
  const mix = c.createGain()
  mix.connect(bus)
  mix.connect(send)
  send.connect(room)
  room.connect(bus)

  const parts = {} as Record<Part, GainNode>
  for (const p of PARTS) {
    const g = c.createGain()
    g.gain.value = p === 'pad' ? 0.6 : 0
    parts[p] = g
  }
  // The held chord goes through a filter that opens as more goes on.
  const veil = c.createBiquadFilter()
  veil.type = 'lowpass'
  veil.frequency.value = 1300
  veil.Q.value = 0.4
  parts.pad.connect(veil)
  veil.connect(mix)
  for (const p of PARTS) if (p !== 'pad') parts[p].connect(mix)
  const noise = hiss(c)
  // Plucked voices with some brightness above the note itself. A phone's speaker gives almost nothing below
  // 400 Hz, so a voice that was only its lowest tone would vanish there; these still carry the tune.
  const partials = (...amounts: number[]) =>
    c.createPeriodicWave(new Float32Array(amounts.length + 1), new Float32Array([0, ...amounts]))
  const voice = {
    box: partials(1, 0.34, 0.15, 0.07, 0.03),
    soft: partials(1, 0.24, 0.09, 0.03),
    glass: partials(1, 0.14, 0.1, 0.02),
    low: partials(1, 0.5, 0.24, 0.12, 0.05),
    // Not levelled like the others: these are the amounts themselves (the note at 0.8, its octave at 0.3).
    held: c.createPeriodicWave(new Float32Array(3), new Float32Array([0, 0.8, 0.3]), {
      disableNormalization: true,
    }),
  }
  const jitter = seeded(977)
  let live = 0

  /** One oscillator with a pluck or a swell on it. Returns nothing: it stops itself. */
  function tone(
    to: AudioNode,
    at: number,
    freq: number,
    peak: number,
    wave: OscillatorType | PeriodicWave,
    attack: number,
    hold: number,
    release: number,
    detune = 0,
    lowpass = 0,
  ) {
    if (peak < 0.0004) return
    const o = c.createOscillator(),
      v = c.createGain()
    if (wave instanceof PeriodicWave) o.setPeriodicWave(wave)
    else o.type = wave
    o.frequency.value = freq
    if (detune) o.detune.value = detune
    v.gain.setValueAtTime(0.0001, at)
    v.gain.exponentialRampToValueAtTime(peak, at + attack)
    if (hold > 0) v.gain.setValueAtTime(peak, at + attack + hold)
    v.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold + release)
    if (lowpass) {
      const f = c.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.value = lowpass
      f.Q.value = 0.5
      o.connect(f)
      f.connect(v)
    } else o.connect(v)
    v.connect(to)
    o.start(at)
    o.stop(at + attack + hold + release + 0.03)
    live++
    o.onended = () => {
      live--
      v.disconnect()
    }
  }

  /**
   * Plays one note. `beat` is the length of an eighth note in seconds. `mood` colours it: stars ring longer than
   * raindrops, a singer has its own voice.
   */
  function play(
    n: Note,
    at: number,
    beat: number,
    mood: Mood | undefined,
    singers: readonly Singer[] = mood?.voices ?? [],
  ) {
    // Too much at once: the least important notes are the first to go.
    if (live > 64 && (n.part === 'fig' || n.part === 'spark' || n.part === 'tick')) return
    const f = hz(n.midi),
      vel = n.vel * (0.92 + jitter() * 0.16),
      peak = PEAK[n.part] * vel,
      to = parts[n.part],
      t = n.part === 'bass' || n.part === 'pad' ? at : at + (jitter() - 0.5) * 0.012,
      len = n.len * beat
    switch (n.part) {
      case 'pad': {
        // Two voices a little apart in pitch. The second carries a quiet octave, which is what a small speaker
        // lets through. Each chord swells in as the last one dies away, so there is no gap between them.
        const swell = Math.min(1.1, len * 0.25)
        for (const [detune, wave] of [
          [-5, 'triangle'],
          [6, voice.held],
        ] as const) {
          const o = c.createOscillator(),
            v = c.createGain()
          if (wave instanceof PeriodicWave) o.setPeriodicWave(wave)
          else o.type = wave
          o.frequency.value = f
          o.detune.value = detune
          v.gain.setValueAtTime(0, t)
          v.gain.linearRampToValueAtTime(peak, t + swell)
          v.gain.setTargetAtTime(0, t + len, 0.55)
          o.connect(v)
          v.connect(to)
          o.start(t)
          // Five times the fade's own time: by then it is far below hearing.
          o.stop(t + len + 2.75)
          live++
          o.onended = () => {
            live--
            v.disconnect()
          }
        }
        break
      }
      case 'bass':
        tone(to, t, f, peak, voice.low, 0.012, 0, Math.min(1.3, len + 0.35))
        break
      case 'fig':
        tone(to, t, f, peak, voice.soft, 0.006, 0, Math.min(1.1, len * 0.9 + 0.25))
        break
      case 'spark': {
        const ring = mood && mood.rain <= 0.02 && mood.stars > 0.1 ? 1.4 : 0.5
        tone(to, t, f, peak, 'sine', 0.003, 0, ring)
        tone(to, t, f * 2.76, peak * 0.18, 'sine', 0.003, 0, ring * 0.35)
        break
      }
      case 'tick': {
        const s = c.createBufferSource(),
          hp = c.createBiquadFilter(),
          v = c.createGain()
        s.buffer = noise
        hp.type = 'highpass'
        hp.frequency.value = 5200
        v.gain.setValueAtTime(0.0001, t)
        v.gain.exponentialRampToValueAtTime(Math.max(0.0005, peak), t + 0.004)
        v.gain.exponentialRampToValueAtTime(0.0001, t + 0.05)
        s.connect(hp)
        hp.connect(v)
        v.connect(to)
        s.start(t)
        s.stop(t + 0.07)
        break
      }
      case 'step': {
        // The world's own notes (feet.ts): what was trodden on is the instrument.
        switch (n.tread) {
          case 'stone':
            // A stone rings, like a bar of a stone xylophone.
            tone(to, t, f, peak * 0.8, 'sine', 0.002, 0, 0.3)
            tone(to, t, f * 2.76, peak * 0.16, 'sine', 0.002, 0, 0.1)
            break
          case 'wood':
            // A plank is hollow: the note and a short knock two octaves up.
            tone(to, t, f, peak, 'sine', 0.003, 0, 0.2)
            tone(to, t, f * 4, peak * 0.2, 'sine', 0.002, 0, 0.05)
            break
          case 'water': {
            // A plip: the pitch runs up as the water closes over.
            const o = c.createOscillator(),
              v = c.createGain()
            o.type = 'sine'
            o.frequency.setValueAtTime(f * 0.7, t)
            o.frequency.exponentialRampToValueAtTime(f * 1.4, t + 0.07)
            v.gain.setValueAtTime(0.0001, t)
            v.gain.exponentialRampToValueAtTime(Math.max(0.0005, peak * 0.8), t + 0.006)
            v.gain.exponentialRampToValueAtTime(0.0001, t + 0.14)
            o.connect(v)
            v.connect(to)
            o.start(t)
            o.stop(t + 0.17)
            live++
            o.onended = () => {
              live--
              v.disconnect()
            }
            break
          }
          case 'snow': {
            // A crunch, and no note.
            const s = c.createBufferSource(),
              lp = c.createBiquadFilter(),
              v = c.createGain()
            s.buffer = noise
            lp.type = 'lowpass'
            lp.frequency.value = 1700
            v.gain.setValueAtTime(0.0001, t)
            v.gain.exponentialRampToValueAtTime(Math.max(0.0005, peak * 0.7), t + 0.012)
            v.gain.exponentialRampToValueAtTime(0.0001, t + 0.09)
            s.connect(lp)
            lp.connect(v)
            v.connect(to)
            s.start(t)
            s.stop(t + 0.11)
            break
          }
          case 'paw': {
            // A kin coming down from a hop, in its own voice, short.
            const who = singers.find((s) => s.id === n.singer)
            tone(to, t, f, peak * 0.8, who?.wave === 'sine' ? voice.glass : voice.box, 0.005, 0, 0.18)
            break
          }
          case 'path':
            // Trodden earth knocks.
            tone(to, t, f, peak, 'triangle', 0.003, 0, 0.1, 0, 1800)
            break
          default:
            // Grass is soft.
            tone(to, t, f, peak * 0.85, 'triangle', 0.005, 0, 0.13, 0, 1100)
        }
        break
      }
      case 'mel': {
        const who = singers.find((s) => s.id === n.singer)
        const ring = Math.max(who?.ring ?? 0.8, Math.min(2.4, len * 0.8))
        const shy = who?.known !== undefined ? 0.7 : 1
        switch (who?.wave ?? 'triangle') {
          case 'sawtooth':
            // Low and warm: the edge is filtered off.
            tone(
              to,
              t,
              f,
              peak * 0.9 * shy,
              'sawtooth',
              0.04,
              Math.min(0.5, len * 0.4),
              ring,
              0,
              Math.min(2200, f * 8),
            )
            break
          case 'square':
            tone(
              to,
              t,
              f,
              peak * 0.5 * shy,
              'square',
              0.004,
              0,
              Math.max(0.16, ring * 0.7),
              0,
              Math.min(3200, f * 3),
            )
            break
          case 'sine':
            tone(to, t, f, peak * shy, voice.glass, 0.01, 0, ring)
            break
          default:
            // A music box.
            tone(to, t, f, peak * shy, voice.box, 0.006, 0, ring)
        }
      }
    }
  }

  /** Fades each part, the echo and the filter toward what the mood asks, over about `seconds`. */
  function shape(mood: Mood, at: number, seconds = 0.8) {
    const want = levels(mood)
    for (const p of PARTS) parts[p].gain.setTargetAtTime(want[p], at, seconds / 3)
    send.gain.setTargetAtTime(0.12 + 0.75 * mood.space, at, seconds)
    // Shade closes the sound in by about a quarter; stepping into the light opens it again.
    const lit = 0.74 + 0.26 * Math.max(0, Math.min(1, mood.light ?? 1))
    veil.frequency.setTargetAtTime((1000 + 1100 * mood.energy + 500 * (1 - mood.night)) * lit, at, seconds)
  }

  return { bus, play, shape, voices: () => live }
}

export type Band = ReturnType<typeof band>

/** Where each step of a bar falls, in seconds from the start of the bar. Odd eighths are pushed late by the swing. */
export function stepTime(step: number, beat: number, swing: number): number {
  const pair = Math.floor(step / 2),
    within = step - pair * 2
  // The first eighth of a pair lasts 2 * swing, the second the rest.
  const first = 2 * swing * beat
  return pair * 2 * beat + (within < 1 ? within * first : first + (within - 1) * (2 * beat - first))
}

export interface Live {
  /** The gust at the player now, 0 to 1. */
  gust: number
  /** Where the player is walking now, or nothing while they stand: each eighth is then a footfall (feet.ts). */
  walk?: Walk
  /** The kin hopping along beside them, or nothing: each landing is a note. */
  hop?: Hop
  /**
   * When `walk` and `hop` were last said, in seconds on the page's clock. They are said every frame the world runs,
   * so when it stops (a card opens over it) the feet stop with it.
   */
  said?: number
}

/** What one bar of a rendered score is told: the mood wanted then, and anything that happens in it. */
export interface Told {
  mood: Mood
  /** The gust through the bar, 0 to 1. */
  gust?: number
  cue?: Cue
  /** Gestures played in this bar: which, on which eighth, and in whose voice. */
  play?: { id: GestureId; step: number; who?: Singer }[]
}

/** The mood each bar is really written in: like the live music, it moves toward what is wanted a bar at a time. */
function eased(told: (bar: number) => Told, bars: number): Mood[] {
  const out: Mood[] = []
  let mood: Mood | undefined
  for (let bar = 0; bar < bars; bar++) {
    mood = mood ? ease(mood, told(bar).mood, 0.5) : told(bar).mood
    out.push(mood)
  }
  return out
}

const LEAD_IN = 0.1,
  TAIL = 2.5

/** How long `bars` bars of a told score last, in seconds, with the ring of the last notes. */
export function secondsOf(told: (bar: number) => Told, bars: number): number {
  return eased(told, bars).reduce((t, m) => t + (60 / m.tempo / 2) * STEPS_IN_BAR, LEAD_IN + TAIL)
}

/**
 * Writes `bars` bars into an offline context, from the first bar, the way the live music would play them. Used by
 * the checks and to hear a mood, or a whole walk, without playing the game. Returns when every note has been
 * scheduled; the caller starts the rendering. `starts` is when each bar begins, in seconds.
 */
export function renderInto(c: OfflineAudioContext, told: (bar: number) => Told, bars: number, seed: number) {
  const b = band(c, c.destination)
  b.bus.gain.value = MUSIC_GAIN
  const moods = eased(told, bars)
  let mem: Memory | undefined,
    t = LEAD_IN
  const written: Bar[] = [],
    starts: number[] = []
  for (let bar = 0; bar < bars; bar++) {
    const now = told(bar),
      mood = moods[bar],
      gust = now.gust ?? 0.5
    b.shape(now.mood, Math.max(0, t - 0.05), bar === 0 ? 0.01 : 0.9)
    const beat = 60 / mood.tempo / 2
    const out = composeBar(mood, bar, seed, mem, now.cue)
    mem = out.memory
    written.push(out)
    starts.push(t)
    const wind = windLevel(mood, gust),
      drops = dropLevel(mood)
    for (const n of out.notes) {
      if (n.gate !== undefined && n.gate > (n.part === 'fig' ? wind : drops)) continue
      const swell = n.part === 'fig' ? 0.75 + 0.5 * gust : 1
      b.play({ ...n, vel: Math.min(1, n.vel * swell) }, t + stepTime(n.step, beat, mood.swing), beat, mood)
    }
    for (const g of now.play ?? [])
      for (const n of gesture(g.id, { key: out.key, chord: out.chord }, g.who))
        b.play(n, t + (g.step + n.step) * beat, beat, mood, g.who ? [g.who] : mood.voices)
    t += beat * STEPS_IN_BAR
  }
  return { seconds: t + TAIL, written, starts }
}

export interface EngineState {
  running: boolean
  bar: number
  step: number
  key?: { tonic: number; mode: string }
  chord?: { degree: number; sus: boolean }
  tempo: number
  mood?: Mood
  /** Notes scheduled since the music began, by part. */
  played: Record<Part, number>
  /** Why the music stopped itself, if it did. It stays stopped until the page is loaded again. */
  failed?: string
  voices: number
  gust: number
}

/** Where the music says what it plays, for the pictures to answer (src/stir). Times are on the page's clock. */
export interface Heard {
  note(s: Sounded): void
  bar(b: Barline): void
}

const pageNow = () => performance.now() / 1000

/**
 * The live music. `context` gives the game's one audio context once the player has touched something; until then
 * nothing is built. `seed` is the save's own number.
 *
 * The score is always being written, sounding or not. With the music off, or before the player has touched
 * anything, it is written against the page's clock and nothing is played: `heard` is still told every note, so
 * the world goes on moving to it.
 */
export function createEngine(context: () => AudioContext | undefined, seed: () => number, heard?: Heard) {
  let c: AudioContext | undefined, b: Band | undefined, timer: ReturnType<typeof setInterval> | undefined
  let want = false,
    /** The score is being written and timed, and nothing sounds. */
    silent = true,
    target: Mood | undefined,
    mood: Mood | undefined
  let bar = 0,
    step = 0,
    barAt = 0,
    written: Bar | undefined,
    memory: Memory | undefined,
    cue: Cue = {}
  const live: Live = { gust: 0.3 }
  const played: Record<Part, number> = { pad: 0, bass: 0, fig: 0, mel: 0, spark: 0, tick: 0, step: 0 }
  /** The eighths the clock has passed over and not yet reached, for the world's own notes: when, and over what. */
  let ahead: {
    at: number
    step: number
    bar: number
    beat: number
    key: Key
    chord: Chord
    between?: boolean
  }[] = []
  let ducked = 1,
    failed: string | undefined

  /** Seconds to add to a time on the music's clock to get when it is heard, on the page's clock. */
  function lag(): number {
    if (silent || !c) return 0
    try {
      // The browser's own word on which moment of the music is leaving the speaker now.
      const stamp = c.getOutputTimestamp?.()
      if (stamp && stamp.contextTime! > 0 && stamp.performanceTime! > 0) {
        const off = stamp.performanceTime! / 1000 - stamp.contextTime!,
          plain = pageNow() - c.currentTime
        if (off >= plain - 0.05 && off < plain + 0.5) return off
      }
    } catch {
      /* fall through */
    }
    const late = (c.baseLatency || 0) + (c.outputLatency || 0)
    return pageNow() - c.currentTime + (late > 0 && late < 0.4 ? late : 0)
  }

  /** Tells whoever is listening that a note will sound at `at` on the music's clock. */
  function tell(n: Note, at: number, beat: number, off: number, gesture?: string, first?: boolean) {
    if (!heard || !mood) return
    // As loud as its part is being played: what cannot be heard moves nothing.
    const part = gesture ? 1 : levels(mood)[n.part]
    if (part < 0.03) return
    heard.note({
      part: n.part,
      at: at + off,
      dur: n.len * beat,
      midi: n.midi,
      vel: n.vel * Math.min(1, 0.3 + part),
      singer: n.singer,
      gesture,
      first,
      tread: n.tread,
    })
  }

  /**
   * The world's own notes: a footfall on each eighth while the player walks, a landing on beats two and four while
   * a kin hops along. They are decided only a tenth of a second before they sound.
   */
  function feet() {
    if (!ahead.length) return
    if (!mood || (!silent && (!c || !b))) {
      ahead = []
      return
    }
    const now = silent ? pageNow() : c!.currentTime,
      off = lag(),
      afoot = pageNow() - (live.said ?? -Infinity) < STALE
    while (ahead.length && ahead[0].at <= now + NEAR) {
      const s = ahead.shift()!
      // Too late to sound in time (the page was busy): that foot comes down unheard.
      if (s.at < now + 0.004 || !afoot) continue
      for (const n of [
        live.walk && footfall(s, s.bar, s.step, live.walk, s.between),
        !s.between && live.hop && pawfall(s, s.step, live.hop),
      ])
        if (n) {
          if (!silent) {
            b!.play(n, s.at, s.beat, mood)
            played.step++
          }
          tell(n, s.at, s.beat, off)
        }
    }
  }

  function write() {
    if (!target) return
    mood = mood ? ease(mood, target, 0.5) : target
    const before = written
    written = composeBar(mood, bar, seed(), memory, cue)
    memory = written.memory
    cue = {}
    if (heard && barAt > 0) {
      const beat = 60 / mood.tempo / 2
      heard.bar({
        at: barAt + lag(),
        seconds: beat * STEPS_IN_BAR,
        bar,
        tempo: mood.tempo,
        turn:
          !before ||
          before.chord.degree !== written.chord.degree ||
          before.chord.sus !== written.chord.sus ||
          before.key.tonic !== written.key.tonic ||
          before.key.mode !== written.key.mode,
      })
    }
  }

  /** Whether the music can sound now: wanted, with an audio context that is running. */
  function audible(): boolean {
    if (!want) return false
    try {
      c ??= context()
      if (!c || c.state !== 'running') return false
      b ??= band(c, c.destination)
      return true
    } catch {
      return false
    }
  }

  /** Goes between sounding and keeping time silently. The bar begins again from now, on the other clock. */
  function turn(toSilent: boolean) {
    silent = toSilent
    barAt = 0
    try {
      if (!c || !b) return
      b.bus.gain.cancelScheduledValues(c.currentTime)
      if (silent) b.bus.gain.setTargetAtTime(0.0001, c.currentTime, 0.15)
      else {
        if (target) b.shape(target, c.currentTime, 0.4)
        b.bus.gain.setTargetAtTime(MUSIC_GAIN * ducked, c.currentTime, 0.5)
      }
    } catch {
      /* ignore */
    }
  }

  /**
   * The clock. Whatever goes wrong in here (a mood with no tempo, a note that cannot be made), the music stops and
   * the game goes on: it must never throw from a timer or hold the page.
   */
  function tick() {
    try {
      if (audible() === silent) turn(!silent)
      schedule()
      feet()
    } catch (e) {
      failed = e instanceof Error ? e.message : String(e)
      end()
    }
  }

  function schedule() {
    if (!target) return
    if (!silent && (!c || !b)) return
    const now = silent ? pageNow() : c!.currentTime
    // At the start, and after a long pause (a suspended context), the bar begins from now.
    if (barAt === 0 || barAt + 60 < now) {
      barAt = now + 0.06
      step = 0
      ahead = []
      write()
    }
    // A third of a second holds two or three steps. The count is only there so that nothing can keep this going.
    for (let steps = 0; steps < 4 * STEPS_IN_BAR; steps++) {
      if (!written || !mood) return
      const beat = 60 / mood.tempo / 2
      if (!(beat > 0.05 && beat < 2 && mood.swing >= 0.5 && mood.swing < 0.75))
        throw new Error(`no usable pulse: tempo ${mood.tempo}, swing ${mood.swing}`)
      let at = barAt + stepTime(step, beat, mood.swing)
      // The page was busy and the clock fell behind: carry on from now, do not play the missed steps in a heap.
      if (at < now - 0.2) {
        barAt += now - at + 0.05
        at = barAt + stepTime(step, beat, mood.swing)
      }
      if (at > now + AHEAD) return
      // The eighth, and the footfall between it and the next (a walk is two footfalls to the eighth).
      const here = { step, bar, beat, key: written.key, chord: written.chord }
      ahead.push(
        { ...here, at },
        { ...here, at: barAt + stepTime(step + 0.5, beat, mood.swing), between: true },
      )
      if (ahead.length > 32) ahead.splice(0, ahead.length - 32)
      const wind = windLevel(mood, live.gust),
        drops = dropLevel(mood),
        off = lag()
      for (const n of written.notes) {
        if (Math.floor(n.step) !== step) continue
        if (n.gate !== undefined && n.gate > (n.part === 'fig' ? wind : drops)) continue
        // A gust is heard as well as seen: the figure swells with it.
        const swell = n.part === 'fig' ? 0.75 + 0.5 * live.gust : 1
        const loud = { ...n, vel: Math.min(1, n.vel * swell) },
          when = Math.max(now + 0.005, barAt + stepTime(n.step, beat, mood.swing))
        if (!silent) {
          b!.play(loud, when, beat, mood)
          played[n.part]++
        }
        tell(loud, when, beat, off)
      }
      step++
      if (step >= STEPS_IN_BAR) {
        barAt += beat * STEPS_IN_BAR
        step = 0
        bar++
        write()
      }
    }
  }

  function begin() {
    if (timer || !target || failed) return
    // Silent until the first tick finds that it can sound.
    silent = true
    barAt = 0
    mood = undefined
    timer = setInterval(tick, 70)
    // Under node (the unit tests) a clock left running must not keep the process alive.
    ;(timer as { unref?: () => void }).unref?.()
    tick()
  }

  function end() {
    if (timer) clearInterval(timer)
    timer = undefined
    try {
      if (c && b) b.bus.gain.setTargetAtTime(0.0001, c.currentTime, 0.15)
    } catch {
      /* ignore */
    }
  }

  if (typeof document !== 'undefined')
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) end()
      else begin()
    })

  return {
    /** Music wanted or not. It only sounds once a mood has been given and the player has touched something. */
    setOn(on: boolean) {
      want = on
      if (!timer) begin()
      else tick()
    },
    /** What the music should be like. Loudness follows at once; the notes follow at the next bar. */
    setMood(next: Mood) {
      target = next
      if (!timer) begin()
      else if (c && b && !silent) {
        try {
          b.shape(next, c.currentTime, 0.9)
        } catch {
          /* ignore */
        }
      }
    },
    live,
    /** Something for the next bar to take up. */
    cue(next: Cue) {
      cue = { ...cue, ...next }
    },
    /** Plays a gesture now, in the tempo the music is in. `tag` names it for whoever is listening. */
    play(notes: readonly Note[], singers?: readonly Singer[], tag = 'gesture') {
      if (!timer || !mood) return
      try {
        const beat = 60 / mood.tempo / 2,
          now = (silent ? pageNow() : c!.currentTime) + 0.02,
          off = lag()
        notes.forEach((n, i) => {
          if (!silent) b!.play(n, now + n.step * beat, beat, mood, singers ?? mood!.voices)
          tell(n, now + n.step * beat, beat, off, tag, i === 0)
        })
      } catch {
        /* ignore */
      }
    },
    /** Plays plain tones now (the airship's horn and fanfares): pitch, seconds from now, length, loudness, wave. */
    tones(list: readonly { midi: number; at: number; dur: number; vol: number; wave: OscillatorType }[]) {
      if (!timer || silent || !c || !b) return
      try {
        const now = c.currentTime + 0.03
        for (const n of list) {
          const o = c.createOscillator(),
            v = c.createGain()
          o.type = n.wave
          o.frequency.value = hz(n.midi)
          v.gain.setValueAtTime(0.0001, now + n.at)
          v.gain.exponentialRampToValueAtTime(n.vol, now + n.at + 0.025)
          v.gain.exponentialRampToValueAtTime(0.0001, now + n.at + n.dur)
          o.connect(v)
          v.connect(c.destination)
          o.start(now + n.at)
          o.stop(now + n.at + n.dur + 0.02)
        }
      } catch {
        /* ignore */
      }
    },
    /** Holds the music down to `k` of its loudness (1 lets it back up), for a moment that needs the quiet. */
    duck(k: number) {
      ducked = Math.max(0, Math.min(1, k))
      if (timer && !silent && c && b) b.bus.gain.setTargetAtTime(MUSIC_GAIN * ducked, c.currentTime, 0.4)
    },
    /** The key and chord sounding now, for tuning the player's own sounds. Nothing while the music is not playing. */
    harmony(): Harmony | undefined {
      return timer && !silent && written ? { key: written.key, chord: written.chord } : undefined
    },
    /** The key and chord of the bar being written, heard or not. */
    written(): Harmony | undefined {
      return timer && written ? { key: written.key, chord: written.chord } : undefined
    },
    state(): EngineState {
      return {
        running: !!timer && !silent && c?.state === 'running',
        bar,
        step,
        key: written?.key,
        chord: written?.chord,
        tempo: mood?.tempo ?? 0,
        mood,
        played: { ...played },
        failed,
        voices: b?.voices() ?? 0,
        gust: live.gust,
      }
    },
  }
}

export type Engine = ReturnType<typeof createEngine>
