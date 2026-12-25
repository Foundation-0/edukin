import type { SoundMotif } from './curiosity/types'

let ctx: AudioContext | undefined
let on = true

const notes = {
  tap: [520, 660],
  learn: [440, 660, 880, 1320],
  catch: [392, 494, 587, 784, 988],
  hit: [256, 128, 96],
  miss: [350, 272],
  battle: [392, 523, 659],
  heal: [392, 587, 784, 1175],
  run: [640, 452, 320],
  off: [220],
  /** A panel put away: the two notes of a tap, falling. */
  shut: [660, 520],
}

/* ---------- pure helpers (unit tested) ---------- */

export interface AmbientLevels {
  dawnChorus: number
  rain: number
  river: number
  wind: number
}

export const AMBIENT_FADE = 1.5 // seconds
/** Top gain of each layer: all quiet, so they sit under the game's chimes. */
export const AMBIENT_CEILING: AmbientLevels = { dawnChorus: 0.05, rain: 0.06, river: 0.05, wind: 0.05 }

const clamp01 = (n: number) => (Number.isFinite(n) ? Math.min(1, Math.max(0, n)) : 0)

/** Target gain per layer: 0 when sound is off, otherwise level (clamped 0 to 1) times the quiet ceiling. */
export function ambientGains(a: AmbientLevels, soundIsOn: boolean): AmbientLevels {
  const k = soundIsOn ? 1 : 0
  return {
    dawnChorus: clamp01(a.dawnChorus) * AMBIENT_CEILING.dawnChorus * k,
    rain: clamp01(a.rain) * AMBIENT_CEILING.rain * k,
    river: clamp01(a.river) * AMBIENT_CEILING.river * k,
    wind: clamp01(a.wind) * AMBIENT_CEILING.wind * k,
  }
}

export interface NoteTime {
  freq: number
  start: number
  stop: number
}

/** When each note of a motif starts and stops, from an absolute start time. */
export function motifSchedule(m: SoundMotif, start: number): NoteTime[] {
  const decay = Math.max(0.05, m.decay)
  return m.notes.map((freq, i) => {
    const s = start + i * Math.max(0, m.gap)
    return { freq, start: s, stop: s + decay + 0.02 }
  })
}

/** Small seeded generator (mulberry32) so birdsong timing is repeatable. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export interface Chirp {
  at: number // seconds after the previous event
  from: number
  to: number
  length: number
  count: number // 1 for a chirp, more for a trill
  voice: number
}

/** One bird call: a short frequency sweep, sometimes a trill. Voice picks a pitch band. */
export function nextChirp(rand: () => number, voices = 3): Chirp {
  const voice = Math.floor(rand() * voices)
  const base = 2200 + voice * 650 + rand() * 300
  const up = rand() < 0.65
  const trill = rand() < 0.3
  return {
    at: 0.3 + rand() * 2.2,
    from: up ? base : base * 1.35,
    to: up ? base * 1.35 : base,
    length: 0.06 + rand() * 0.09,
    count: trill ? 3 + Math.floor(rand() * 4) : 1 + Math.floor(rand() * 2),
    voice,
  }
}

/* ---------- WebAudio plumbing (all guarded) ---------- */

export function soundOn(): boolean {
  return on
}

export function setSoundOn(next: boolean) {
  on = next
  applyAmbient()
  if (layers && ctx) {
    // Sound back on with layers wanted: the tick must run again. Sound off: it stops once the fade ends.
    const g = ambientGains(wanted, on)
    if (g.dawnChorus > 0 || g.rain > 0 || g.river > 0 || g.wind > 0) ensureTimer()
    else stopTimerWhenQuiet()
  }
}
function ensureTimer() {
  if (!timer && typeof setInterval === 'function') timer = setInterval(tick, 250)
}

/**
 * Browsers refuse to start audio before the player touches or presses something, and building the context
 * early costs a long frame. So nothing here creates the context until the first pointerdown or keydown.
 */
let unlocked = false
const GESTURES = ['pointerdown', 'keydown'] as const
function onGesture() {
  unlocked = true
  for (const e of GESTURES) window.removeEventListener(e, onGesture, true)
}
function watchGestures() {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function') return
  for (const e of GESTURES) window.addEventListener(e, onGesture, true)
}
watchGestures()

/** True once the player has touched or pressed something. */
export function audioUnlocked(): boolean {
  return unlocked
}

/** The gesture itself, for code that sees it first and for tests. */
export function noteGesture() {
  if (typeof window !== 'undefined' && typeof window.removeEventListener === 'function') onGesture()
  else unlocked = true
}

/**
 * The game's one audio context, for the music (src/music). Like every sound here, it is only made once the player
 * has touched or pressed something.
 */
export function sharedAudio(): AudioContext | undefined {
  return audio()
}

/**
 * While the music plays, it lends its key to every other sound: a chime, a puff, a kin's call each move to the
 * nearest notes that belong, and keep their shape. With no tuner (music off) every sound is as it always was.
 */
export interface Tuner {
  one(freq: number): number
  many(freqs: readonly number[]): number[]
}
let tuner: (() => Tuner | undefined) | undefined
export function setTuner(next: (() => Tuner | undefined) | undefined) {
  tuner = next
}
const inTune = (freqs: readonly number[]): readonly number[] => tuner?.()?.many(freqs) ?? freqs
/** A glide between two pitches, tuned at both ends. */
const glide = (from: number, to: number): [number, number] => {
  const t = tuner?.()
  if (!t) return [from, to]
  const [a, b] = t.many([from, to])
  return [a, b]
}

function audio(): AudioContext | undefined {
  if (!unlocked) return undefined
  try {
    if (!ctx) {
      if (typeof AudioContext === 'undefined') return undefined
      ctx = new AudioContext()
    }
    if (ctx.state === 'suspended') void ctx.resume()
    return ctx
  } catch {
    return undefined
  }
}

let noiseBuf: AudioBuffer | undefined
function noise(c: AudioContext): AudioBuffer {
  if (!noiseBuf || noiseBuf.sampleRate !== c.sampleRate) {
    const len = c.sampleRate * 2
    noiseBuf = c.createBuffer(1, len, c.sampleRate)
    const d = noiseBuf.getChannelData(0)
    const r = seededRandom(7)
    for (let i = 0; i < len; i++) d[i] = r() * 2 - 1
  }
  return noiseBuf
}

function burst(c: AudioContext, at: number, len: number, peak: number, type: BiquadFilterType, freq: number, q = 1) {
  const s = c.createBufferSource()
  s.buffer = noise(c)
  const f = c.createBiquadFilter()
  f.type = type
  f.frequency.value = freq
  f.Q.value = q
  const v = c.createGain()
  v.gain.setValueAtTime(0.0001, at)
  v.gain.exponentialRampToValueAtTime(peak, at + Math.min(0.02, len / 3))
  v.gain.exponentialRampToValueAtTime(0.0001, at + len)
  s.connect(f)
  f.connect(v)
  v.connect(c.destination)
  s.start(at, Math.random() * 1.5)
  s.stop(at + len + 0.02)
}

export function chime(sound: keyof typeof notes = 'tap') {
  if (!on) return
  try {
    const c = audio()
    if (!c) return
    // The low thump of a hit is left as it is: it is a knock, not a note.
    for (const [i, note] of (sound === 'hit' ? notes[sound] : inTune(notes[sound])).entries()) {
      const o = c.createOscillator(),
        v = c.createGain()
      o.type = sound === 'hit' ? 'triangle' : 'sine'
      o.frequency.value = note
      const start = c.currentTime + i * (sound === 'hit' ? 0.042 : 0.083)
      v.gain.setValueAtTime(0.0001, start)
      v.gain.exponentialRampToValueAtTime(0.105, start + 0.012)
      v.gain.exponentialRampToValueAtTime(0.0001, start + 0.23)
      o.connect(v)
      v.connect(c.destination)
      o.start(start)
      o.stop(start + 0.24)
    }
  } catch {
    /* Play continues if the device has no audio output. */
  }
}

/**
 * The rising tone under an evolution while the light gathers: two soft sines that climb together and swell, then
 * fade. Gentle on purpose (the same loudness as a chime). Returns a function that fades it out early.
 */
export function evolveRise(seconds: number): () => void {
  if (!on) return () => {}
  try {
    const c = audio()
    if (!c) return () => {}
    const t0 = c.currentTime + 0.02,
      end = t0 + seconds
    const out = c.createGain()
    out.gain.setValueAtTime(0.0001, t0)
    out.gain.exponentialRampToValueAtTime(0.06, t0 + seconds * 0.85)
    out.gain.exponentialRampToValueAtTime(0.0001, end + 0.2)
    out.connect(c.destination)
    const voices = [c.createOscillator(), c.createOscillator()]
    voices[0].type = 'sine'
    voices[0].frequency.setValueAtTime(196, t0)
    voices[0].frequency.exponentialRampToValueAtTime(784, end)
    voices[1].type = 'triangle'
    voices[1].frequency.setValueAtTime(294, t0)
    voices[1].frequency.exponentialRampToValueAtTime(1175, end)
    const tail = c.createGain()
    tail.gain.value = 0.4
    voices[0].connect(out)
    voices[1].connect(tail)
    tail.connect(out)
    for (const v of voices) {
      v.start(t0)
      v.stop(end + 0.25)
    }
    // A twinkle now and then, faster as it climbs.
    let at = 0.5,
      gap = 0.55
    while (at < seconds - 0.2) {
      const o = c.createOscillator(),
        v = c.createGain()
      o.type = 'sine'
      o.frequency.value = [1568, 1318.5, 1760, 1396.9][Math.floor(at * 7) % 4]
      v.gain.setValueAtTime(0.0001, t0 + at)
      v.gain.exponentialRampToValueAtTime(0.025, t0 + at + 0.01)
      v.gain.exponentialRampToValueAtTime(0.0001, t0 + at + 0.16)
      o.connect(v)
      v.connect(c.destination)
      o.start(t0 + at)
      o.stop(t0 + at + 0.18)
      at += gap
      gap = Math.max(0.12, gap * 0.82)
    }
    return () => {
      try {
        const now = c.currentTime
        out.gain.cancelScheduledValues(now)
        out.gain.setValueAtTime(Math.max(0.0001, out.gain.value), now)
        out.gain.exponentialRampToValueAtTime(0.0001, now + 0.15)
      } catch {
        /* Already finished. */
      }
    }
  } catch {
    return () => {}
  }
}

/** The bright chord at the moment of change, with a shimmer. The species motif follows from the caller. */
export function evolveChord() {
  if (!on) return
  try {
    const c = audio()
    if (!c) return
    const t0 = c.currentTime + 0.01
    for (const [i, f] of [523.25, 659.25, 783.99, 1046.5, 1318.5].entries()) {
      const o = c.createOscillator(),
        v = c.createGain()
      o.type = i % 2 ? 'triangle' : 'sine'
      o.frequency.value = f
      v.gain.setValueAtTime(0.0001, t0 + i * 0.045)
      v.gain.exponentialRampToValueAtTime(0.07, t0 + i * 0.045 + 0.02)
      v.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.7)
      o.connect(v)
      v.connect(c.destination)
      o.start(t0 + i * 0.045)
      o.stop(t0 + 1.75)
    }
    burst(c, t0, 0.6, 0.05, 'highpass', 5000, 0.7)
  } catch {
    /* Play continues if the device has no audio output. */
  }
}

/** One tick of a number counting up: higher each step. */
export function evolveTick(step: number) {
  if (!on) return
  try {
    const c = audio()
    if (!c) return
    const t0 = c.currentTime,
      o = c.createOscillator(),
      v = c.createGain()
    o.type = 'sine'
    o.frequency.value = 660 * 2 ** (Math.min(step, 12) / 12)
    v.gain.setValueAtTime(0.0001, t0)
    v.gain.exponentialRampToValueAtTime(0.06, t0 + 0.008)
    v.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.07)
    o.connect(v)
    v.connect(c.destination)
    o.start(t0)
    o.stop(t0 + 0.08)
  } catch {
    /* Play continues if the device has no audio output. */
  }
}

/** A creature's motif: its notes, then an optional soft noise layer. */
export function playMotif(m: SoundMotif) {
  if (!on) return
  try {
    const c = audio()
    if (!c) return
    const t0 = c.currentTime + 0.01
    const sched = motifSchedule({ ...m, notes: [...inTune(m.notes)] }, t0)
    const peak = 0.08 / Math.sqrt(Math.max(1, m.notes.length > 3 ? 2 : 1))
    for (const n of sched) {
      const o = c.createOscillator(),
        v = c.createGain()
      o.type = m.wave
      o.frequency.value = n.freq
      v.gain.setValueAtTime(0.0001, n.start)
      v.gain.exponentialRampToValueAtTime(peak, n.start + 0.012)
      v.gain.exponentialRampToValueAtTime(0.0001, n.stop - 0.01)
      o.connect(v)
      v.connect(c.destination)
      o.start(n.start)
      o.stop(n.stop)
    }
    const end = sched.length ? sched[sched.length - 1].stop : t0 + m.decay
    if (m.noise === 'rustle') {
      burst(c, t0, Math.max(0.3, end - t0), 0.05, 'bandpass', 3200, 0.8)
    } else if (m.noise === 'crackle') {
      const r = seededRandom(Math.round(m.notes[0] ?? 1))
      for (let i = 0; i < 6; i++) burst(c, t0 + r() * Math.max(0.2, end - t0), 0.02 + r() * 0.02, 0.05, 'highpass', 2500 + r() * 2000)
    } else if (m.noise === 'bubble') {
      for (let i = 0; i < 4; i++) {
        const at = t0 + i * 0.07
        const o = c.createOscillator(),
          v = c.createGain()
        o.type = 'sine'
        o.frequency.setValueAtTime(300 + i * 60, at)
        o.frequency.exponentialRampToValueAtTime(700 + i * 120, at + 0.06)
        v.gain.setValueAtTime(0.0001, at)
        v.gain.exponentialRampToValueAtTime(0.04, at + 0.01)
        v.gain.exponentialRampToValueAtTime(0.0001, at + 0.07)
        o.connect(v)
        v.connect(c.destination)
        o.start(at)
        o.stop(at + 0.08)
      }
    }
  } catch {
    /* No audio output: the creature stays silent. */
  }
}

/* ---------- ambient bed ---------- */

interface Layers {
  gains: Record<keyof AmbientLevels, GainNode>
  sources: AudioScheduledSourceNode[]
}
let layers: Layers | undefined
let wanted: AmbientLevels = { dawnChorus: 0, rain: 0, river: 0, wind: 0 }
let timer: ReturnType<typeof setInterval> | undefined
let birdRand = seededRandom(2026)
let birdAt = 0
let dripAt = 0
let currentGains: AmbientLevels = { dawnChorus: 0, rain: 0, river: 0, wind: 0 }

function build(c: AudioContext): Layers {
  const mk = () => {
    const g = c.createGain()
    g.gain.value = 0
    g.connect(c.destination)
    return g
  }
  const gains = { dawnChorus: mk(), rain: mk(), river: mk(), wind: mk() }
  const sources: AudioScheduledSourceNode[] = []
  const loop = (type: BiquadFilterType, freq: number, q: number, to: AudioNode) => {
    const s = c.createBufferSource()
    s.buffer = noise(c)
    s.loop = true
    const f = c.createBiquadFilter()
    f.type = type
    f.frequency.value = freq
    f.Q.value = q
    s.connect(f)
    f.connect(to)
    s.start()
    sources.push(s)
  }
  // Rain: bright hiss. River: low murmur. Wind: low-passed noise whose volume drifts slowly.
  loop('highpass', 1800, 0.5, gains.rain)
  loop('bandpass', 400, 0.7, gains.river)
  const windAmp = c.createGain()
  windAmp.gain.value = 0.7
  windAmp.connect(gains.wind)
  loop('lowpass', 500, 0.6, windAmp)
  const lfo = c.createOscillator()
  const depth = c.createGain()
  lfo.frequency.value = 0.12
  depth.gain.value = 0.3
  lfo.connect(depth)
  depth.connect(windAmp.gain)
  lfo.start()
  sources.push(lfo)
  return { gains, sources }
}

function applyAmbient() {
  const target = ambientGains(wanted, on)
  currentGains = target
  if (!layers || !ctx) return
  try {
    const now = ctx.currentTime
    for (const k of Object.keys(target) as (keyof AmbientLevels)[]) {
      const p = layers.gains[k].gain
      p.cancelScheduledValues(now)
      p.setValueAtTime(p.value, now)
      p.linearRampToValueAtTime(target[k], now + AMBIENT_FADE)
    }
  } catch {
    /* ignore */
  }
}

function tick() {
  const c = ctx
  if (!c || !on) return
  try {
    const now = c.currentTime
    if (currentGains.dawnChorus > 0) {
      if (birdAt < now) birdAt = now
      while (birdAt < now + 0.6) {
        const ch = nextChirp(birdRand)
        birdAt += ch.at
        for (let i = 0; i < ch.count; i++) {
          const at = birdAt + i * (ch.length + 0.03)
          const o = c.createOscillator(),
            v = c.createGain()
          o.type = 'sine'
          o.frequency.setValueAtTime(ch.from, at)
          o.frequency.exponentialRampToValueAtTime(ch.to, at + ch.length)
          v.gain.setValueAtTime(0.0001, at)
          v.gain.exponentialRampToValueAtTime(0.9 - ch.voice * 0.15, at + 0.012)
          v.gain.exponentialRampToValueAtTime(0.0001, at + ch.length)
          o.connect(v)
          v.connect(layers!.gains.dawnChorus)
          o.start(at)
          o.stop(at + ch.length + 0.02)
        }
        birdAt += ch.count * (ch.length + 0.03)
      }
    }
    if (currentGains.rain > 0) {
      if (dripAt < now) dripAt = now + 0.3
      while (dripAt < now + 0.6) {
        const at = dripAt
        const f = 1200 + birdRand() * 1400
        const o = c.createOscillator(),
          v = c.createGain()
        o.type = 'sine'
        o.frequency.setValueAtTime(f, at)
        o.frequency.exponentialRampToValueAtTime(f * 0.6, at + 0.04)
        v.gain.setValueAtTime(0.0001, at)
        v.gain.exponentialRampToValueAtTime(0.5, at + 0.004)
        v.gain.exponentialRampToValueAtTime(0.0001, at + 0.05)
        o.connect(v)
        v.connect(layers!.gains.rain)
        o.start(at)
        o.stop(at + 0.06)
        dripAt += 0.4 + birdRand() * 1.6
      }
    }
  } catch {
    /* ignore */
  }
}

/** Keeps the tick until the fade ends, then stops it if every layer is still silent. */
function stopTimerWhenQuiet() {
  const t = timer
  if (!t) return
  const silent = () => {
    const g = ambientGains(wanted, on)
    return !(g.dawnChorus > 0 || g.rain > 0 || g.river > 0 || g.wind > 0)
  }
  if (!silent()) return
  setTimeout(() => {
    if (timer === t && silent()) {
      clearInterval(t)
      timer = undefined
    }
  }, AMBIENT_FADE * 1000 + 200)
}

/** True while the 250 ms ambient tick is running (for tests). */
export function ambientTimerRunning(): boolean {
  return timer !== undefined
}

/** Cross-fade the ambient layers (each 0 to 1). Safe without WebAudio; silent when sound is off. */
export function setAmbient(a: AmbientLevels) {
  wanted = { dawnChorus: clamp01(a.dawnChorus), rain: clamp01(a.rain), river: clamp01(a.river), wind: clamp01(a.wind) }
  const any = ambientGains(wanted, on)
  currentGains = any
  const quiet = !(any.dawnChorus > 0 || any.rain > 0 || any.river > 0 || any.wind > 0)
  try {
    // Do not create the context just to stay silent.
    if (quiet && !layers) return
    const c = audio()
    if (!c) return
    layers ??= build(c)
    applyAmbient()
    if (!quiet) ensureTimer()
    else stopTimerWhenQuiet()
  } catch {
    /* No audio output. */
  }
}

/** Test hook: forget all state. */
export function resetAudioForTests() {
  if (timer) clearInterval(timer)
  timer = undefined
  layers = undefined
  ctx = undefined
  noiseBuf = undefined
  unlocked = false
  on = true
  tuner = undefined
  wanted = { dawnChorus: 0, rain: 0, river: 0, wind: 0 }
  currentGains = { ...wanted }
  birdRand = seededRandom(2026)
}

/** The airship's horn: two low brassy notes, a fifth apart, then one more. Plays only when sound is on. */
export function horn() {
  if (!on) return
  try {
    const c = audio()
    if (!c) return
    for (const [at, freq, len] of [
      [0, 98, 0.8],
      [0, 147, 0.8],
      [1, 98, 0.55],
      [1, 147, 0.55],
    ]) {
      const o = c.createOscillator(),
        v = c.createGain(),
        f = c.createBiquadFilter()
      o.type = 'sawtooth'
      o.frequency.value = freq
      f.type = 'lowpass'
      f.frequency.value = 900
      const start = c.currentTime + at
      v.gain.setValueAtTime(0.0001, start)
      v.gain.exponentialRampToValueAtTime(0.06, start + 0.08)
      v.gain.exponentialRampToValueAtTime(0.0001, start + len)
      o.connect(f)
      f.connect(v)
      v.connect(c.destination)
      o.start(start)
      o.stop(start + len + 0.02)
    }
  } catch {
    /* No horn if the device has no audio output. */
  }
}

/* ---------- play in the valley: small sounds for what the hands and the kin do ---------- */

export type PlaySound = 'puff' | 'rustle' | 'tok' | 'plop' | 'catch' | 'chirp' | 'squeak' | 'sprout' | 'purr' | 'friend' | 'pick' | 'sketch' | 'shake' | 'skid' | 'creak'

/** One soft sine blip gliding from one pitch to another. */
function blip(c: AudioContext, at: number, a: number, b: number, len: number, peak: number, wave: OscillatorType = 'sine', tune = true) {
  const [from, to] = tune ? glide(a, b) : [a, b]
  const o = c.createOscillator(),
    v = c.createGain()
  o.type = wave
  o.frequency.setValueAtTime(from, at)
  o.frequency.exponentialRampToValueAtTime(to, at + len)
  v.gain.setValueAtTime(0.0001, at)
  v.gain.exponentialRampToValueAtTime(peak, at + Math.min(0.015, len / 3))
  v.gain.exponentialRampToValueAtTime(0.0001, at + len)
  o.connect(v)
  v.connect(c.destination)
  o.start(at)
  o.stop(at + len + 0.02)
}

/** What each ground says to a foot when no music is there to say it: noise through a filter, with a knock on wood. */
const STEPS = {
  grass: { type: 'lowpass', freq: 700, len: 0.09, peak: 0.012 },
  path: { type: 'bandpass', freq: 1400, len: 0.05, peak: 0.012 },
  stone: { type: 'bandpass', freq: 2000, len: 0.04, peak: 0.012 },
  wood: { type: 'lowpass', freq: 900, len: 0.06, peak: 0.012 },
  water: { type: 'bandpass', freq: 1100, len: 0.14, peak: 0.014 },
  snow: { type: 'highpass', freq: 2600, len: 0.1, peak: 0.008 },
} as const
/** Seconds between one foot and the next. */
const STRIDE = 0.32
/** Plays a quiet step for each footfall of a walk. Called every frame with whether the player walks, and on what. */
export function footsteps(step: (ground: keyof typeof STEPS, left: boolean) => void = playStep) {
  let since = 0,
    left = false
  return (walking: boolean, seconds: number, ground: keyof typeof STEPS = 'grass') => {
    // The first foot comes down soon after setting off, not a whole stride later.
    if (!walking) return void (since = STRIDE * 0.7)
    since += seconds
    if (since < STRIDE) return
    since %= STRIDE
    left = !left
    step(ground, left)
  }
}
function playStep(ground: keyof typeof STEPS, left: boolean) {
  if (!on) return
  try {
    const c = audio()
    if (!c) return
    const s = STEPS[ground],
      t = c.currentTime + 0.005
    burst(c, t, s.len, s.peak, s.type, s.freq * (left ? 1 : 0.88), 0.8)
    if (ground === 'wood') blip(c, t, left ? 240 : 210, 120, 0.05, 0.02, 'triangle', false)
  } catch {
    /* The walk goes on if the device has no audio output. */
  }
}

/**
 * The sounds of play. All quiet and short, so many can overlap: a puff of seeds, leaves shaken, a knock on stone,
 * a drop in water, the kin's chirp and squeak, a seed caught, a seedling popping up, and a friend made. `step`
 * raises the pitch of a catch, so a run of them climbs. For a puff, 1 is a whole breath. For a knock, 0 is a
 * small soft one, 1 hard stone that rings, 2 wood, and 3 the dull thud of a grainy stone.
 */
export function playSound(sound: PlaySound, step = 0) {
  if (!on) return
  try {
    const c = audio()
    if (!c) return
    const t = c.currentTime + 0.005
    switch (sound) {
      case 'puff':
        burst(c, t, 0.28, 0.05, 'bandpass', 2600, 0.6)
        burst(c, t + 0.03, 0.22, 0.025, 'highpass', 5200, 0.5)
        // A whole breath of the child's own: soft air for as long as the seeds keep leaving.
        if (step) burst(c, t + 0.1, 1, 0.035, 'bandpass', 1500, 0.5)
        break
      case 'rustle':
        for (let i = 0; i < 3; i++) burst(c, t + i * 0.07, 0.16, 0.035, 'bandpass', 3200 + i * 500, 0.8)
        break
      case 'tok':
        if (step === 1) {
          // Tight, hard stone: a tick and a small clear ring.
          burst(c, t, 0.02, 0.03, 'highpass', 3000, 0.7)
          blip(c, t, 1480, 1460, 0.26, 0.045, 'sine', false)
          blip(c, t, 2390, 2370, 0.13, 0.018, 'sine', false)
        } else if (step === 2) {
          // Wood: two quick hollow knocks.
          for (const at of [0, 0.11]) blip(c, t + at, 300, 210, 0.06, 0.06, 'triangle', false)
        } else if (step === 3) blip(c, t, 210, 95, 0.1, 0.09, 'triangle', false)
        else blip(c, t, 420, 180, 0.07, 0.07, 'triangle', false)
        if (step !== 1) burst(c, t, 0.05, 0.03, 'lowpass', step === 3 ? 600 : 900, 0.7)
        break
      case 'plop':
        blip(c, t, 300, 760, 0.09, 0.07)
        burst(c, t + 0.02, 0.12, 0.02, 'bandpass', 1800, 2)
        break
      case 'catch':
        // In tune with the music, each catch of a run is one safe note higher (2.4 semitones on average), so a run
        // climbs the scale. With no music it climbs by semitones as before.
        if (tuner?.()) blip(c, t, 784 * 2 ** ((Math.min(step, 9) * 2.4) / 12), 1175 * 2 ** ((Math.min(step, 9) * 2.4) / 12), 0.11, 0.07)
        else blip(c, t, 880 * 2 ** (Math.min(step, 9) / 12), 1320 * 2 ** (Math.min(step, 9) / 12), 0.11, 0.07)
        break
      case 'chirp':
        blip(c, t, 900, 1500, 0.07, 0.05)
        blip(c, t + 0.09, 1200, 1900, 0.08, 0.05)
        break
      case 'squeak':
        blip(c, t, 1700, 1100, 0.09, 0.045)
        break
      case 'sprout':
        blip(c, t, 520, 1040, 0.08, 0.035, 'triangle')
        break
      case 'pick':
        blip(c, t, 660, 880, 0.06, 0.05, 'triangle')
        break
      case 'purr':
        for (let i = 0; i < 5; i++) blip(c, t + i * 0.06, 180, 150, 0.05, 0.035, 'triangle', false)
        break
      case 'shake':
        // Wet fur flung about: quick soft flaps, dying away.
        for (let i = 0; i < 6; i++) burst(c, t + i * 0.055, 0.06, 0.03 - i * 0.003, 'bandpass', 1500 + (i % 2) * 500, 0.8)
        break
      case 'skid':
        // Paws dug into the grass.
        burst(c, t, 0.24, 0.035, 'bandpass', 1100, 0.7)
        burst(c, t + 0.05, 0.16, 0.02, 'highpass', 3600, 0.6)
        break
      case 'creak':
        // Ropes and planks taking the strain, and letting it go.
        blip(c, t, 150, 210, 0.26, 0.05, 'sawtooth', false)
        blip(c, t + 0.3, 190, 120, 0.34, 0.045, 'sawtooth', false)
        burst(c, t, 0.5, 0.02, 'bandpass', 700, 4)
        break
      case 'sketch':
        burst(c, t, 0.18, 0.03, 'bandpass', 4200, 3)
        blip(c, t + 0.16, 784, 1175, 0.14, 0.05)
        break
      case 'friend': {
        // A small rising tune, then a held chord: the one fanfare play has.
        const rising = inTune([523, 659, 784, 1047])
        rising.forEach((f, i) => blip(c, t + i * 0.11, f, f * 1.01, 0.2, 0.065, 'sine', false))
        for (const f of rising.slice(0, 3)) blip(c, t + 0.5, f, f, 0.7, 0.035, 'triangle', false)
        break
      }
    }
  } catch {
    /* Play continues if the device has no audio output. */
  }
}
