/**
 * Who answers a note. Rules only, so it runs in the node tests. See docs/stir.md.
 *
 * Every thing that can stir (a patch of leaves, a blade of grass, a glint on the river, a lamp) has a number of its
 * own. Each note the music plays picks a scattered few of them, by that number and the note's own, so no two notes
 * move the same set and no set looks chosen. Two things lean the choice without making it plain: a louder note
 * moves more of them, and a thing given a `pitch` answers notes near that height more often (small light things sit
 * high, heavy ones low).
 */
import type { Part } from '../music/compose'
import type { Hit, Stream } from './stream'

/** A number from 0 to 1 that is always the same for the same two whole numbers and looks like chance. */
export function chance(a: number, b: number): number {
  let h = Math.imul(a | 0, 0x9e3779b1) ^ Math.imul((b | 0) + 0x7f4a7c15, 0x85ebca6b)
  h ^= h >>> 15
  h = Math.imul(h, 0x2c1b3c6d)
  h ^= h >>> 12
  h = Math.imul(h, 0x297a2d39)
  h ^= h >>> 15
  return (h >>> 0) / 4294967296
}

/** How a kind of thing listens. */
export interface Ear {
  /** The parts it hears. */
  parts: readonly Part[]
  /** The share of all such things that answer one note at full loudness, 0 to 1. */
  share: number
  /** Seconds an answer lasts. */
  life: number
  /** Seconds, at most, that an answer starts late. Each thing has its own lateness for each note. */
  late: number
}

/**
 * How each kind of thing in the world listens. The parts are the music's own: `pad` is the held chord, `bass`
 * comes with walking, `fig` is the wind's running figure, `mel` is the kin's tune, `spark` is rain or stars,
 * `tick` is the quick pulse of something urgent, and `step` is the footfalls and landings the world plays itself.
 */
export const EARS = {
  /** A cluster of leaves in a crown or a bush: the wind's figure, and now and then the tune. */
  leaf: { parts: ['fig', 'mel'], share: 0.17, life: 0.5, late: 0.07 },
  /** A whole crown or bush, nodding: the low notes. */
  bough: { parts: ['bass', 'pad'], share: 0.34, life: 1.1, late: 0.12 },
  /** A blade of grass catching the light as it bends. */
  blade: { parts: ['fig'], share: 0.13, life: 0.42, late: 0.09 },
  /** A flower head: it nods to the tune. */
  bloom: { parts: ['mel', 'fig'], share: 0.3, life: 0.7, late: 0.08 },
  /** Light on moving water. */
  glint: { parts: ['mel', 'spark', 'bass'], share: 0.2, life: 0.45, late: 0.05 },
  /** A ring spreading on still water. */
  ripple: { parts: ['bass', 'spark'], share: 0.3, life: 1.2, late: 0.04 },
  /** A drop of water on a blade or a web, flashing. */
  dew: { parts: ['spark', 'mel'], share: 0.16, life: 0.5, late: 0.05 },
  /** A falling flake or drop catching the light. */
  fall: { parts: ['spark', 'fig'], share: 0.1, life: 0.3, late: 0.05 },
  /** A flame behind a pane, a lamp, a glowing insect: it brightens with the tune and the chord. */
  flame: { parts: ['mel', 'fig', 'bass'], share: 0.3, life: 0.5, late: 0.06 },
  /** A wing at rest. */
  wing: { parts: ['mel'], share: 0.4, life: 0.35, late: 0.05 },
  /** A star, or a light far off. */
  star: { parts: ['spark', 'mel'], share: 0.24, life: 0.9, late: 0.03 },
  /**
   * Wet rock in a cave by lantern light: it answers every note, your own footfalls among them, and goes on
   * answering as the echoes come back.
   */
  echo: { parts: ['mel', 'bass', 'fig', 'pad', 'step'], share: 0.2, life: 1.5, late: 0.04 },
  /** What is brushed in passing (a bush at the path's edge, the grass by a foot): it answers the footfalls. */
  brush: { parts: ['step'], share: 0.5, life: 0.45, late: 0.06 },
  /** A lamp on a machine: it blinks on the quick pulse, and on the bass when there is none. */
  lamp: { parts: ['tick', 'bass'], share: 0.5, life: 0.22, late: 0.01 },
} satisfies Record<string, Ear>

export type EarName = keyof typeof EARS

const clamp = (x: number, lo = 0, hi = 1) => (x > lo ? (x < hi ? x : hi) : lo)

/** How readily a thing at `pitch` answers a note at `height`, 0.12 (far apart) to 1 (close). */
export const near = (pitch: number, height: number) => clamp(1.25 - 2.5 * Math.abs(pitch - height), 0.12, 1)

/** Whether the thing numbered `seed` answers this note. `pitch` is where the thing sits, 0 (low) to 1 (high). */
export function picks(hit: Hit, seed: number, share: number, pitch?: number): boolean {
  const most = share * (0.45 + 0.55 * hit.vel) * (pitch === undefined ? 1 : near(pitch, hit.height))
  return chance(hit.n, seed) < most
}

/** The shape of an answer that brightens: quickly up, slowly down. `u` is how far through its life, 0 to 1. */
export function swell(u: number): number {
  if (u <= 0 || u >= 1) return 0
  return u < 0.14 ? u / 0.14 : ((1 - u) / 0.86) ** 1.7
}

/** The shape of an answer that moves: out, back past where it began, and to rest. -1 to 1. */
export function sway(u: number): number {
  if (u <= 0 || u >= 1) return 0
  return Math.sin(u * Math.PI * 2.4) * (1 - u) ** 1.3 * 1.25
}

/**
 * The shape of an answer in a place that echoes: lit with the note, and again and again, fainter each time, as the
 * sound comes back off the far wall.
 */
export function echoed(u: number): number {
  return Math.max(swell(u / 0.3), 0.55 * swell((u - 0.33) / 0.3), 0.3 * swell((u - 0.66) / 0.3))
}

/** The notes an ear can still be answering: those of its parts struck within its life, newest first. */
export function heardBy(stream: Stream, ear: Ear): Hit[] {
  const now = stream.now(),
    out: Hit[] = []
  for (const part of ear.parts) {
    const list = stream.struck(part)
    for (let i = list.length - 1; i >= 0; i--) {
      if (now - list[i].at > ear.life + ear.late) break
      out.push(list[i])
    }
  }
  return out
}

/**
 * How strongly the thing numbered `seed` is answering, among the notes its ear can still be answering: 0 to 1
 * (`shape` `swell`) or -1 to 1 (`sway`), the strongest of the notes it was picked by. `more` multiplies its share
 * (a gust passing, a wave of light going by).
 */
export function among(
  hits: readonly Hit[],
  now: number,
  ear: Ear,
  seed: number,
  pitch?: number,
  shape: (u: number) => number = swell,
  more = 1,
): number {
  let best = 0
  const most = ear.share * more
  for (let i = 0; i < hits.length; i++) {
    const hit = hits[i],
      c = chance(hit.n, seed)
    // The same test as `picks`, with the commonest answer (not picked at all) found first.
    if (c >= most) continue
    if (c >= most * (0.45 + 0.55 * hit.vel) * (pitch === undefined ? 1 : near(pitch, hit.height))) continue
    const u = (now - hit.at - ear.late * chance(hit.n + 7919, seed)) / ear.life
    if (u <= 0 || u >= 1) continue
    const k = shape(u) * (0.55 + 0.45 * hit.vel)
    if (Math.abs(k) > Math.abs(best)) best = k
  }
  return best
}

/** How strongly the thing numbered `seed` is answering now. See `among`. */
export function answer(
  stream: Stream,
  ear: Ear,
  seed: number,
  pitch?: number,
  shape: (u: number) => number = swell,
  more = 1,
): number {
  return among(heardBy(stream, ear), stream.now(), ear, seed, pitch, shape, more)
}

/**
 * How far through its answer the thing numbered `seed` is, 0 to 1, for the newest note it was picked by; -1 when it
 * is answering nothing. For what a note sets going and that then runs its own course (a ring spreading on water).
 */
export function progress(stream: Stream, ear: Ear, seed: number, pitch?: number, more = 1): number {
  return progressAmong(heardBy(stream, ear), stream.now(), ear, seed, pitch, more)
}
export function progressAmong(
  hits: readonly Hit[],
  now: number,
  ear: Ear,
  seed: number,
  pitch?: number,
  more = 1,
): number {
  let best = -1,
    newest = -Infinity
  for (let i = 0; i < hits.length; i++) {
    const hit = hits[i]
    if (hit.at <= newest || !picks(hit, seed, ear.share * more, pitch)) continue
    const u = (now - hit.at - ear.late * chance(hit.n + 7919, seed)) / ear.life
    if (u <= 0 || u >= 1) continue
    best = u
    newest = hit.at
  }
  return best
}

/** How strongly the singer `id` is singing just now, 0 to 1: its newest note, struck and fading. */
export function voice(stream: Stream, id: string, life = 0.34): number {
  const list = stream.struck('mel'),
    now = stream.now()
  for (let i = list.length - 1; i >= 0; i--) {
    const hit = list[i],
      age = now - hit.at
    if (age > life) break
    if (hit.singer === id) return swell(age / life) * (0.6 + 0.4 * hit.vel)
  }
  return 0
}

/** A place 0 to 1 for the `i`th thing a note makes (a splash, a spark): the same every time for that note. */
export const scatter = (hit: Hit, i: number, salt = 0) => chance(hit.n * 31 + i, 1013 + salt)
