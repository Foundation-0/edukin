/**
 * The step of the cottage: what the child puts down there stays there, and so does what a friend carries home. There
 * are no places to fill, no names and no numbers. It is ground where things are left alone.
 *
 * Also here, because it is about what lies on the step in the morning: how damp the air has been, which is what opens
 * and shuts a cone, and the one true thing that can be said about the night.
 *
 * Rules only (no drawing and no page), so it runs in the node tests.
 */
import { distance, type Point } from '../land'
import { airTemperature, dewPoint, rainSince, skyAt, snowing } from '../living/almanac'
import type { LooseKind } from '../physics/bodies'
import { clamp } from '../physics/num'

/** A thing on the step: what it is, where it lies, and the game minute it was put down. `by`: a friend brought it. */
export interface Kept {
  k: LooseKind
  x: number
  y: number
  by?: 'kin'
  t: number
}

/** The foot of the few steps that lead down from the cottage door (see `steps` in src/scenery.ts), and how far round it. */
export const STEP_AT: Point = Object.freeze({ x: -171, y: -45 })
export const STEP_R = 70
/** The most things that stay, and the most of them that friends brought. */
export const KEPT_MAX = 24
export const KEPT_KIN = 7

const KINDS: readonly LooseKind[] = ['pebble', 'cone', 'stick', 'leaf']
const isKind = (k: unknown): k is LooseKind => (KINDS as unknown[]).includes(k)
const isMinute = (t: unknown): t is number => typeof t === 'number' && Number.isFinite(t) && t >= 0
/** A tenth of a unit is as fine as a place needs to be, and keeps the save short. */
const tenth = (v: number) => Math.round(v * 10) / 10

/** Whether a place is on the step. A place that is not a number is not. */
export const onStep = (p: Point): boolean => distance(p, STEP_AT) <= STEP_R

const brought = (list: readonly Kept[]) => list.filter((q) => q.by === 'kin').length

/**
 * Keeps a thing that has come to rest on the step. Once there are `KEPT_MAX`, the oldest thing a friend brought is no
 * longer kept (it goes on lying there until the page is opened again, as everything in the valley does). When all of
 * them are the child's own, the new one is not kept: nothing of the child's is ever given up for another. False when
 * it is not kept.
 */
export function keep(list: Kept[], thing: Kept): boolean {
  if (!isKind(thing.k) || !isMinute(thing.t) || (thing.by !== undefined && thing.by !== 'kin')) return false
  const x = tenth(thing.x),
    y = tenth(thing.y)
  if (!onStep({ x, y })) return false
  if (thing.by === 'kin' && brought(list) >= KEPT_KIN) return false
  if (list.length >= KEPT_MAX) {
    let old = -1
    for (let i = 0; i < list.length; i++) if (list[i].by === 'kin' && (old < 0 || list[i].t < list[old].t)) old = i
    if (old < 0) return false
    list.splice(old, 1)
  }
  list.push({ k: thing.k, x, y, ...(thing.by ? { by: thing.by } : {}), t: thing.t })
  return true
}

/** The thing was picked up, swept off or pushed away: the one of its kind that lay there is not kept any more. */
export function unkeep(list: Kept[], thing: Point & { k: LooseKind }): Kept | undefined {
  let best = -1,
    gap = 1
  for (let i = 0; i < list.length; i++) {
    const d = distance(list[i], thing)
    if (list[i].k === thing.k && d <= gap) {
      best = i
      gap = d
    }
  }
  return best < 0 ? undefined : list.splice(best, 1)[0]
}

/** What was on the step, out of a save. Anything damaged is left out by itself, and never costs the rest. */
export function restorePorch(raw: unknown): Kept[] {
  const list: Kept[] = []
  if (!Array.isArray(raw)) return list
  for (const q of raw as unknown[]) {
    if (list.length >= KEPT_MAX) break
    if (!q || typeof q !== 'object') continue
    const { k, x, y, by, t } = q as Record<string, unknown>
    if (typeof x !== 'number' || typeof y !== 'number') continue
    // `keep` turns down whatever is not a thing on the step.
    keep(list, { k: k as LooseKind, x, y, ...(by === undefined ? {} : { by: by as 'kin' }), t: t as number })
  }
  return list
}

// ---------- a friend brings something home ----------

/** It carries something home when the child is this near to the step and on the way there. */
export const HOMEWARD = 200
/** How far from it the thing may lie. */
export const CARRY_NEAR = 90
const DAY = 1440
const dayOf = (minute: number) => Math.floor(minute / DAY)

export interface Homeward {
  minute: number
  hero: Point
  /** How the child is moving, units a second. */
  vel: { vx: number; vy: number }
  kin: Point
  /** A loose thing at rest that the child and this friend have played with, and the game minute they last did. */
  toy?: Point & { played: number }
  /** The game minute it last carried something home, if that is known. */
  last?: number
}

/**
 * Whether the friend picks the thing up and takes it along: on the way to the door with the child, with something the
 * two of them played with the same day lying near. Once in a day of the valley. It is always done in plain view.
 */
export function bringsHome(list: readonly Kept[], i: Homeward): boolean {
  const toy = i.toy,
    today = dayOf(i.minute),
    gap = distance(i.hero, STEP_AT),
    speed = Math.hypot(i.vel.vx, i.vel.vy)
  if (!toy || dayOf(toy.played) !== today || onStep(toy) || !(distance(toy, i.kin) <= CARRY_NEAR)) return false
  if (!(gap <= HOMEWARD) || gap <= STEP_R || !(speed > 20)) return false
  // Within 45 degrees of straight there.
  const along = ((STEP_AT.x - i.hero.x) * i.vel.vx + (STEP_AT.y - i.hero.y) * i.vel.vy) / (gap * speed)
  if (!(along >= Math.SQRT1_2)) return false
  if (brought(list) >= KEPT_KIN || (list.length >= KEPT_MAX && !brought(list))) return false
  if (i.last !== undefined && dayOf(i.last) === today) return false
  return !list.some((q) => q.by === 'kin' && dayOf(q.t) === today)
}

/** Room between two things on the step, so that each can be picked up by itself. */
const APART = 12
/** Where a friend puts the next thing: beside the steps, and next to what lies there already. */
export function putDownAt(list: readonly Point[], open: (x: number, y: number) => boolean): Point | undefined {
  for (let ring = 0; ring < 4; ring++)
    for (const side of [-1, 1])
      for (let i = 0; i < 3; i++) {
        const p = { x: STEP_AT.x + side * (24 + ring * APART), y: STEP_AT.y + 2 + i * APART }
        if (onStep(p) && open(p.x, p.y) && list.every((q) => distance(q, p) >= APART - 1)) return p
      }
  return undefined
}

// ---------- cones ----------

const HUMID_EVERY = 10
const HUMID_SPAN = 180
const HUMID_KEPT = 64
const memo = new Map<string, number>()

/**
 * The Magnus formula for the vapour pressure over water, hPa, in the form of Alduchov and Eskridge (1996,
 * https://doi.org/10.1175/1520-0450(1996)035%3C0601:IMFAOS%3E2.0.CO;2).
 */
const vapour = (celsius: number) => 6.1094 * Math.exp((17.625 * celsius) / (243.04 + celsius))
/** Relative humidity, percent, from the temperature of the air and its dew point. */
export const relativeHumidity = (airC: number, dewC: number): number =>
  clamp((100 * vapour(dewC)) / vapour(airC), 0, 100)

/** The mean relative humidity of the three hours up to a game minute, percent. The same for ten minutes at a time. */
export function humid(minute: number, seed: number): number {
  const slot = Math.floor((Number.isFinite(minute) ? minute : 0) / HUMID_EVERY),
    key = `${seed}|${slot}`
  let v = memo.get(key)
  if (v === undefined) {
    const n = HUMID_SPAN / HUMID_EVERY
    let sum = 0
    for (let i = 0; i <= n; i++) {
      const t = (slot - i) * HUMID_EVERY
      sum += relativeHumidity(airTemperature(t, seed, { altitude: 0 }), dewPoint(t, seed))
    }
    v = sum / (n + 1)
    if (memo.size >= HUMID_KEPT) memo.clear()
    memo.set(key, v)
  }
  return v
}

/** A cone opens in air this dry and shuts in air this damp, percent. */
export const CONE_OPENS = 60
export const CONE_SHUTS = 80
/**
 * How far the scales of a cone stand open: 0 shut, 1 half, 2 wide. The outside of a scale swells more in damp air than
 * the inside does, so a scale bends shut when it is damp and out when it is dry. No living part does this, so a cone
 * that fell long ago still does it. (Dawson, Vincent and Rocca, "How pine cones open", Nature 390, 1997.)
 */
export const coneOpen = (rh: number): 0 | 1 | 2 => (rh < CONE_OPENS ? 2 : rh > CONE_SHUTS ? 0 : 1)

/** One block of colour in a small picture: x, y, width, height, colour. The arguments of `box` in src/art/pixel.ts. */
export type Block = readonly [x: number, y: number, w: number, h: number, c: string]

const EDGE = '#33262b',
  SCALE = '#8a5534',
  LIT = '#d79a5c',
  DARK = '#6a3d2a',
  TIP = '#f0bd7c'
/** The scales of the wide open cone, row under row from the tip down: the top of each, and how far it reaches out. */
const OPEN_ROWS: readonly (readonly [y: number, reach: number])[] = [
  [4, 2],
  [6, 4],
  [9, 5],
  [12, 4],
]
/**
 * A cone in each state, for a picture 19 pixels square with its middle in the middle, as `looseArt` paints them. Half
 * open is nearly the picture the valley always had. Shut, it is slim and smooth. Open, its scales stand out with dark
 * gaps between them, so the three are told apart by their outline.
 */
export function coneBlocks(open: 0 | 1 | 2): Block[] {
  const out: Block[] = [],
    box = (x: number, y: number, w: number, h: number, c: string) => out.push([x, y, w, h, c])
  if (open === 2) {
    // The body, and round each row of scales its dark outline, so that there are gaps to see between their ends.
    box(7, 2, 5, 13, EDGE)
    for (const [y, r] of OPEN_ROWS) box(8 - r, y - 1, 2 * r + 3, 4, EDGE)
    box(8, 3, 3, 11, DARK)
    for (const [y, r] of OPEN_ROWS) {
      box(9 - r, y, 2 * r + 1, 2, SCALE)
      for (let x = 9 - r; x <= 9 + r; x += r > 2 ? 3 : 2) box(x, y, Math.min(2, 10 + r - x), 1, LIT)
      for (const x of [9 - r, 9 + r]) box(x, y, 1, 2, LIT)
    }
    box(9, 3, 1, 1, TIP)
    box(8, 15, 3, 1, DARK)
    return out
  }
  // Rows of the body from the tip: how far it reaches to each side.
  const half = open === 1 ? [1, 2, 3, 4, 4, 4, 4, 4, 4, 3, 2] : [1, 1, 2, 3, 3, 3, 3, 3, 3, 2, 1]
  half.forEach((r, i) => box(9 - r, 4 + i, 2 * r + 1, 1, EDGE))
  box(8, 3, 3, 1, EDGE)
  box(8, 15, 3, 1, EDGE)
  half.forEach((r, i) => i > 0 && i < half.length - 1 && box(9 - r + 1, 4 + i, 2 * r - 1, 1, SCALE))
  for (let row = 0; row < 4; row++) {
    const y = 6 + row * 2,
      // Inside the outline.
      from = 10 - half[y - 4],
      to = 8 + half[y - 4]
    for (let x = 6 + (row % 2); x <= 12; x += open === 1 ? 3 : 2)
      for (let i = 0; i < open + 1; i++) {
        if (x + i < from || x + i > to) continue
        box(x + i, y, 1, 1, LIT)
        if (open === 1) box(x + i, y + 1, 1, 1, DARK)
      }
  }
  box(9, 4, 1, 1, TIP)
  box(8, 14, 3, 1, DARK)
  return out
}

// ---------- the night ----------

export interface Night {
  /** Millimetres of rain, and of snow as water, that fell in the dark while the child slept. */
  rained: number
  snowed?: number
  dewy: number
  frosty: boolean
  /** The Sun is up in an open sky. */
  clear: boolean
}

/** What the night was like, out of the almanac, for a sleep from one game minute to another. */
export function nightOf(from: number, to: number, seed: number): Night {
  let rained = 0,
    snowed = 0
  const STEP = 5
  for (let t = Math.ceil(from); t < to; t += STEP) {
    const then = skyAt(t, seed),
      mm = (then.weather.rain * Math.min(STEP, to - t)) / 60
    // A child can go to bed at noon. A shower of that afternoon did not fall in the night.
    if (!(mm > 0) || then.daylight) continue
    if (snowing(t, seed)) snowed += mm
    else rained += mm
  }
  // Dew and frost by the same rules as `look` in src/world.ts.
  const at = Math.floor(to),
    sky = skyAt(at, seed),
    rise = sky.day * DAY + Math.round(sky.sunrise * 60),
    since = sky.hour - sky.sunrise,
    dewy =
      since > 0 && since < 2.5 && airTemperature(rise, seed, { altitude: 0 }) - dewPoint(rise, seed) < 1.5
        ? 1 - since / 2.5
        : 0,
    wet = rainSince(at, seed, 3) > 0
  return {
    rained,
    snowed,
    // What lies on the grass after a shower is rain.
    dewy: wet ? 0 : dewy,
    frosty: airTemperature(at, seed, { altitude: 0 }) < 0 && (dewy > 0 || wet),
    clear: sky.daylight && !sky.weather.fog && (sky.weather.state === 'clear' || sky.weather.state === 'fair'),
  }
}

/** Less than this is a few drops nobody heard, millimetres. */
const HEARD = 0.1
/** One true thing to say in the morning, or nothing at all. */
export function nightLine(i: Night): string {
  if ((i.snowed ?? 0) >= HEARD) return 'It snowed in the night.'
  if (i.rained >= HEARD) return 'It rained in the night.'
  if (i.frosty) return 'Mind the frost.'
  if (i.dewy > 0) return 'There is dew on everything.'
  return i.clear ? 'It is a bright one.' : ''
}
