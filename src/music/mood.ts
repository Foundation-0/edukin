/**
 * What the music should be like right now, worked out from what the world is doing and what the player is doing.
 * Rules only, so it runs in the node tests. See docs/music.md.
 *
 * The world is described by a `Scene` (the hour, the season, the weather, the kind of place) and the player by a
 * `Doing` (walking or still, something unanswered nearby, a battle). `moodOf` turns the two into a `Mood`, which is
 * everything the composer reads.
 */
import { brightnessOf, contourOf, midiOf, mix, modeFor, type Key } from './theory'

export type Season = 'spring' | 'summer' | 'autumn' | 'winter'
/** The kind of place, as far as sound goes. */
export type Setting = 'open' | 'wood' | 'water' | 'high' | 'cave' | 'sky'

export interface Scene {
  /** Whole days since day 0, and the clock hour as a fraction (0 to 24). */
  day: number
  hour: number
  sunrise: number
  sunset: number
  season: Season
  /** Fraction of sky covered, 0 to 1. */
  cover: number
  /** Millimetres of rain an hour. */
  rain: number
  fog: boolean
  thunder: boolean
  /** Wind in metres a second where the player is. */
  wind: number
  /** How much of the Moon's disc is lit, when it is above the horizon. 0 when it is down. */
  moon: number
  setting: Setting
  /** The airship's height, 0 (low) to 1 (the top of the sky). */
  height?: number
  /** The save's own number, so each valley has its own tunes. */
  seed: number
}

export interface Doing {
  /** Share of the last few seconds spent moving, 0 to 1. */
  moving: number
  /** Something nearby is unanswered: a wonder in view, a companion's question. 0 to 1. */
  tension: number
  /** Hold back: a shy kin is close and the player is keeping still, or a card is being read. 0 to 1. */
  hush: number
  /** A battle, a fire, a flood. 0 to 1. */
  urgency: number
  /** The airship in rising (+) or sinking (-) air, -1 to 1. */
  rise?: number
  /** How far through a piece of work the player is: 0 (not in one, or only beginning) to 1 (nearly done). */
  fill?: number
  /** How it has been going lately: -1 (try after try has missed) to 1 (everything is coming out right). */
  going?: number
  /** How much direct light the player stands in: 0 (deep shade) to 1 (full Sun, or the Moon at night). Left out when there is none to stand in or out of. */
  light?: number
}

/** One who sings: a kin's call turned into a shape that can be sung in any key. */
export interface Singer {
  id: string
  /** Safe notes above or below the first note, for each note of the call. */
  contour: number[]
  /** Eighth notes from one note of the call to the next. */
  gap: number
  /** The pitch (MIDI) its voice sits around. */
  centre: number
  wave: OscillatorType
  /** Seconds a note of its voice rings on. */
  ring: number
  /**
   * How many notes of its call are known so far. A shy kin that is only beginning to trust the player has a call
   * of one or two notes; the whole of it comes when it joins. Absent for a companion.
   */
  known?: number
}

export interface Mood {
  key: Key
  /** Beats a minute. */
  tempo: number
  /** How much is going on, 0 (still) to 1. */
  energy: number
  /** 0 (calm air) to 1 (a strong breeze). The wind plays the running figure. */
  wind: number
  /** 0 (dry) to 1 (pouring). Rain plays the high drops. */
  rain: number
  /** 0 by day, 1 at night. */
  night: number
  /** A clear night sky, 0 to 1. */
  stars: number
  tension: number
  hush: number
  urgency: number
  /** How much echo the place gives, 0 to 1. */
  space: number
  /** Octaves the running figure is moved: -1 in a cave, +1 on the ridge or high in the sky. */
  lift: number
  /** The tune's lean, -1 (falling) to 1 (climbing). */
  rise: number
  /** Beside running water the figure runs smoothly up and down. */
  flow: boolean
  /** How far each pair of eighth notes is unevenly split: 0.5 is even, 0.6 is a lilt. */
  swing: number
  /** Who sings, the lead first. Empty until a kin trusts the player. */
  voices: Singer[]
  /** How much direct light the player stands in, 0 (deep shade) to 1. Shade closes the sound in a little. */
  light: number
}

/** The scale one step brighter: one note of it is raised. The brightest stays as it is. */
export const brighter = (k: Key): Key => ({ tonic: k.tonic, mode: modeFor(brightnessOf(k.mode) + 1) })

/** Keeps a number in a range. Something that is not a number at all counts as the least. */
const clamp = (x: number, lo = 0, hi = 1) =>
  typeof x !== 'number' || x !== x ? lo : Math.max(lo, Math.min(hi, x))
const smooth = (x: number, a: number, b: number) => {
  const u = clamp((x - a) / (b - a))
  return u * u * (3 - 2 * u)
}

/**
 * How bright the light is, as a whole number from -3 to 1, which picks the scale (theory.ts).
 *
 * Night is the darkest scale. Through the last hour before sunrise it brightens a note at a time and reaches the
 * brightest at sunrise, where it stays for an hour and a half. The day is the plain major scale. The last hour
 * and a half before sunset is one note darker, and the hour after sunset darkens to night. Heavy cloud, rain and
 * fog each take a note of brightness away. A bright Moon in a clear sky gives one back.
 */
export function brightness(s: Scene): number {
  const { hour, sunrise, sunset } = s
  let b: number
  if (hour < sunrise - 1) b = -3
  else if (hour < sunrise) b = -3 + 4 * (hour - (sunrise - 1))
  else if (hour < sunrise + 1.5) b = 1
  else if (hour < sunset - 1.5) b = 0
  else if (hour < sunset) b = -1
  else if (hour < sunset + 1) b = -2 - (hour - sunset) * 0.99
  else b = -3
  const dark = hour < sunrise - 1 || hour >= sunset + 1
  if (dark && s.moon > 0.6 && s.cover < 0.5 && !s.fog) b += 1
  if (s.cover > 0.85) b -= 1
  if (s.rain > 0.2) b -= 1
  if (s.fog) b -= 1
  return clamp(Math.round(b), -3, 1)
}

/** The tonic each season's music is built around: D in spring, G in summer, C in autumn, F in winter. */
export const SEASON_TONIC: Record<Season, number> = { spring: 2, summer: 7, autumn: 0, winter: 5 }

/**
 * The key for this moment. Each day takes the season's tonic or one of its two nearest relations (a fifth above or
 * below), chosen by the save's own number, so every morning starts a little differently. The musical day begins
 * an hour before sunrise, when the scale starts to brighten, and not at midnight.
 */
export function keyOf(s: Scene): Key {
  const day = s.hour >= s.sunrise - 1 ? s.day : s.day - 1
  const shift = [0, 7, 5][mix(s.seed, day) % 3]
  return { tonic: (SEASON_TONIC[s.season] + shift) % 12, mode: modeFor(brightness(s)) }
}

/** 0 by day and 1 at night, changing over the hour around sunrise and sunset. */
export function nightOf(s: Scene): number {
  if (s.hour < s.sunrise) return 1 - smooth(s.hour, s.sunrise - 1, s.sunrise)
  return smooth(s.hour, s.sunset, s.sunset + 1)
}

const PLACE: Record<Setting, { space: number; lift: number; shelter: number; flow: boolean }> = {
  open: { space: 0.16, lift: 0, shelter: 1, flow: false },
  wood: { space: 0.3, lift: 0, shelter: 0.6, flow: false },
  water: { space: 0.28, lift: 0, shelter: 0.9, flow: true },
  high: { space: 0.4, lift: 1, shelter: 1.2, flow: false },
  cave: { space: 0.9, lift: -1, shelter: 0.1, flow: false },
  sky: { space: 0.45, lift: 0, shelter: 1, flow: false },
}

const SETTING_OF: Record<string, Setting> = {
  'old-wood': 'wood',
  'crystal-grove': 'wood',
  'starfall-ridge': 'high',
  'ridge-summit': 'high',
  'echo-cave': 'cave',
  'willow-banks': 'water',
  'reed-pond': 'water',
  waterfall: 'water',
  'old-mill': 'water',
}
/**
 * The kind of place, from the valley's own name for it and how far the nearest water is (in world units). Anywhere
 * in the open within 70 units of the river counts as beside water.
 */
export function settingOf(place: string, water = Infinity): Setting {
  const named = SETTING_OF[place] ?? 'open'
  return named === 'open' && water < 70 ? 'water' : named
}

/** Wind in metres a second that counts as the most the figure can show. */
export const WIND_FULL = 9
/** Rain in millimetres an hour that counts as pouring. */
export const RAIN_FULL = 6

/** A scene with a usable number in every place: a broken one counts as an ordinary dry noon. */
function mended(s: Scene): Scene {
  const or = (x: number, otherwise: number) => (Number.isFinite(x) ? x : otherwise)
  return {
    ...s,
    day: or(s.day, 0),
    hour: or(s.hour, 12),
    sunrise: or(s.sunrise, 6),
    sunset: or(s.sunset, 18),
    cover: or(s.cover, 0),
    rain: or(s.rain, 0),
    wind: or(s.wind, 0),
    moon: or(s.moon, 0),
    height: s.height === undefined ? undefined : or(s.height, 0),
    seed: or(s.seed, 0),
    setting: PLACE[s.setting] ? s.setting : 'open',
  }
}

export function moodOf(told: Scene, doing: Doing, voices: Singer[] = []): Mood {
  const scene = mended(told)
  const place = PLACE[scene.setting]
  const night = nightOf(scene)
  const urgency = clamp(doing.urgency)
  const hushed = clamp(Math.max(doing.hush, scene.fog ? 0.3 : 0))
  const calm = (1 - 0.25 * night) * (scene.fog ? 0.7 : 1)
  // A piece of work fills the music in as it goes on. Going well lifts it; a run of misses holds it open and
  // waits, and is never punished: the scale does not darken and nothing sounds wrong.
  const fill = clamp(doing.fill ?? 0),
    going = clamp(Number.isFinite(doing.going) ? (doing.going ?? 0) : 0, -1, 1),
    well = Math.max(0, going),
    stuck = Math.max(0, -going)
  const hush = clamp(Math.max(hushed, 0.2 * stuck))
  const energy = clamp(
    (0.12 + 0.6 * clamp(doing.moving)) * calm + 0.4 * urgency - 0.1 * hush + 0.24 * fill + 0.06 * well,
  )
  const height = clamp(scene.height ?? 0)
  const tempo = clamp(
    72 +
      14 * energy +
      22 * urgency -
      8 * night -
      (scene.rain > 0.2 ? 4 : 0) -
      (scene.fog ? 6 : 0) +
      5 * well -
      5 * stuck,
    58,
    112,
  )
  return {
    // With everything coming out right the scale is one step brighter: one note of it is raised.
    key: well >= 0.6 ? brighter(keyOf(scene)) : keyOf(scene),
    tempo: Math.round(tempo),
    energy,
    wind: clamp((scene.wind * place.shelter) / WIND_FULL),
    rain: scene.setting === 'cave' ? 0 : clamp(scene.rain / RAIN_FULL),
    night,
    stars: scene.setting === 'cave' || scene.fog ? 0 : night * (1 - clamp(scene.cover)),
    tension: clamp(Math.max(doing.tension, scene.thunder ? 0.7 : 0, 0.7 * stuck)),
    hush,
    urgency,
    space: clamp(place.space + (scene.fog ? 0.15 : 0)),
    lift: scene.setting === 'sky' ? (height > 0.66 ? 1 : 0) : place.lift,
    rise: clamp((Number.isFinite(doing.rise) ? (doing.rise ?? 0) : 0) + 0.6 * well - 0.2 * stuck, -1, 1),
    flow: place.flow,
    swing: urgency > 0.4 ? 0.5 : 0.5 + 0.09 * energy * (1 - night),
    voices,
    light: doing.light === undefined ? 1 : clamp(doing.light),
  }
}

/** How loud each part should be, 0 to 1, for the mood. The engine fades each part toward these. */
export interface Levels {
  pad: number
  bass: number
  fig: number
  mel: number
  spark: number
  tick: number
  step: number
}
export function levels(m: Mood): Levels {
  const lit = clamp(m.light ?? 1)
  return {
    // In shade the held chord comes forward a little and the running figure steps back.
    pad: clamp((0.62 - 0.1 * m.night - 0.25 * m.energy + 0.06 * (1 - lit)) * (1 - 0.3 * m.hush)),
    bass: smooth(Math.max(m.energy, m.urgency * 0.9), 0.34, 0.54) * (1 - m.hush),
    fig: clamp((0.85 - 0.35 * m.night) * (1 - 0.7 * m.hush) * (0.8 + 0.2 * lit)),
    mel: m.voices.length ? clamp((1 - 0.3 * m.night) * (1 - 0.85 * m.hush)) : 0,
    spark: clamp(0.8 * (1 - 0.5 * m.hush)),
    tick: smooth(m.urgency, 0.4, 0.7),
    // The player's own footfalls: there whenever they walk, and stepping back when something is being listened to.
    step: clamp(0.9 * (1 - 0.75 * m.hush) * (1 - 0.25 * m.night)),
  }
}

/**
 * Moves a mood part of the way toward another, so nothing lurches between one bar and the next. `k` is the share of
 * the gap closed (1 jumps straight there). The key, the singers and the yes-or-no parts are taken from the target.
 */
export function ease(from: Mood, to: Mood, k: number): Mood {
  const e = (a: number, b: number) => a + (b - a) * clamp(k)
  const step = (a: number, b: number, most: number) => a + clamp(b - a, -most, most)
  return {
    ...to,
    tempo: Math.round(step(from.tempo, to.tempo, 5)),
    energy: e(from.energy, to.energy),
    wind: e(from.wind, to.wind),
    rain: e(from.rain, to.rain),
    night: e(from.night, to.night),
    stars: e(from.stars, to.stars),
    tension: e(from.tension, to.tension),
    hush: e(from.hush, to.hush),
    urgency: e(from.urgency, to.urgency),
    space: e(from.space, to.space),
    rise: e(from.rise, to.rise),
    swing: e(from.swing, to.swing),
    light: e(from.light ?? 1, to.light ?? 1),
  }
}

/** A kin's call (its notes in Hz, the seconds between them, how long each rings) as a singer. */
export function singer(
  id: string,
  call: { notes: readonly number[]; wave: OscillatorType; gap: number; decay: number },
  known?: number,
): Singer {
  const first = midiOf(call.notes[0] ?? 440)
  return {
    id,
    contour: contourOf(call.notes),
    gap: call.gap < 0.09 ? 0.5 : call.gap < 0.16 ? 1 : call.gap < 0.28 ? 2 : 3,
    centre: clamp(Math.round(first), 50, 84),
    wave: call.wave,
    ring: clamp(call.decay * 1.6, 0.25, 2.6),
    ...(known === undefined ? {} : { known: Math.max(0, Math.min(call.notes.length, Math.floor(known))) }),
  }
}

/** How many notes of a shy kin's call the player has earned by its trust (0 to 1): none at first, all at 1. */
export const knownByTrust = (trust: number, notes: number) =>
  trust >= 1 ? notes : Math.min(notes - 1, Math.floor(clamp(trust) * notes + 0.001))
