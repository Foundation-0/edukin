/**
 * The sheet and the lamp. In the evening a lamp on a stump throws whoever stands before it on a sheet, and a friend
 * tells the child what the two of them did that day, in shadows.
 *
 * The one law here is similar triangles. Light goes straight from the flame, past the edge of a body, to the cloth, so
 * a body half way between the two throws a shadow twice its size, and by the lamp a kin is a giant. Nothing on the
 * sheet is drawn by any other rule: where a shadow is to be, somebody stands so that `castOn` puts it there (`holdAt`).
 *
 * The parts:
 * - the place (`SHEET`, `LAMP`), the shadows (`castOn`), and the cloth in the wind (`stepSheet`)
 * - the day's tales: short tracks of what really moved (`taleKeeper`, `keepTale`, `restoreTales`, `playTale`)
 * - the evening: which of two things there is to see (`tonight`), the story (`storyAt`) and the monster (`stepMonster`)
 *
 * Lengths on the ground are map units and heights are drawn units, the two scales the pictures stand in, so a shadow
 * fits the picture that throws it. All pure: no dice, no clock, nothing drawn. Only the tales are saved.
 */
import { distance, halfH, halfW, type Point } from '../land'
import type { Look } from '../art/creatures'
import { clamp, relax, springStep, type Spring } from '../physics/num'
import { BODY, G, G_BODY, RHO_AIR } from '../physics/units'
import { faceTo, gait, halt, jump, trot, type Life, type LifeWorld } from './kinlife'

// ---------- the place ----------

/**
 * On the grass between the signpost and the bridge, before the old willow. The foot of the cloth, how wide it is and
 * how high. It is not a wall. By the cottage there is no room for it: the moored airship, the rocks and the crowns of
 * the oaks would hide the cloth or the lamp, or the cloth would hide them (a test holds this place against the paths
 * and against everything that grows). The path to the bridge runs through the light, between the sheet and the lamp,
 * so whoever comes along it in the evening meets their own shadow.
 */
export const SHEET = { x: 82, y: -27, w: 56, h: 40 } as const
/** The lamp on its stump, and the height of the flame. */
export const LAMP = { x: 82, y: 33, z: 10 } as const
/** From the flame to the cloth. */
export const SHEET_D = 60
/** Nearer to the lamp than this a body is beside it, not before it. */
export const LAMP_NEAR = 6
/** From this size on a child's own shadow is a giant. */
export const GIANT = 2.5
/** The panes of the cottage light at this much darkness (`dark` in src/world.ts), and the lamp with them. */
export const DUSK = 0.05
/** Whoever is this near the sheet is there to watch. */
export const WATCH_R = 70

export const lampLit = (dark: number, joined: boolean): boolean => joined && dark > DUSK

/** Whether a body that stands at `p` is behind the cloth, so that the cloth is to be drawn thin for it. */
export const behindSheet = (p: Point, half = 8): boolean =>
  p.y < SHEET.y && p.y > SHEET.y - SHEET.h && Math.abs(p.x - SHEET.x) < SHEET.w / 2 + half

export interface Cast {
  /** The middle of the shadow, map units. It may lie off the cloth while the edge of a wide body is still on it. */
  x: number
  /** The part that falls on the cloth, in heights above its foot, 0 to `SHEET.h`. */
  bottom: number
  top: number
  /** How many times its own size the shadow is. */
  k: number
  /** Where the feet would fall if the cloth went on for ever: draw the picture from here, `k` times as large, and clip it. */
  foot: number
}

/**
 * The shadow of a body on the cloth, or null. `z` is the height of its feet, `h` how tall it is from there, `w` how
 * wide. Nothing is cast from behind the lamp, from beyond the sheet, right beside the lamp, or past the edges.
 */
export function castOn(p: { x: number; y: number; z: number; h: number; w?: number }): Cast | null {
  const d = LAMP.y - p.y
  if (!(d >= LAMP_NEAR && d <= SHEET_D)) return null
  const k = SHEET_D / d,
    x = LAMP.x + (p.x - LAMP.x) * k,
    foot = LAMP.z + (p.z - LAMP.z) * k,
    head = foot + p.h * k,
    bottom = clamp(foot, 0, SHEET.h),
    top = clamp(head, 0, SHEET.h)
  if (!(top > bottom) || !(Math.abs(x - SHEET.x) - ((p.w ?? 0) / 2) * k < SHEET.w / 2)) return null
  return { x, bottom, top, k, foot }
}

/**
 * The other way round: where a small thing has to be, `d` units before the lamp, for its shadow to fall `x` from the
 * middle of the cloth and `z` above its foot.
 */
export function holdAt(x: number, z: number, d: number): { x: number; y: number; z: number } {
  const k = SHEET_D / d
  return { x: LAMP.x + x / k, y: LAMP.y - d, z: LAMP.z + (z - LAMP.z) / k }
}

/** Heavy cloth with a stick in its hem, kg/m^2: dry, and soaked. */
const CLOTH = { dry: 0.9, wet: 2 }
/**
 * The cloth hangs along a line from west to east. Wind across the line meets all of it, as it meets a flat plate. Wind
 * along the line only slides past and makes it flutter, and drags on it a tenth as hard, as it does on a flag.
 */
const PLATE_CD = 1.2
const FLAG_CD = 0.12
/** A plate hung by its edge swings at sqrt(3 g / 2 L), and air is thick for something so light. */
const SWING = Math.sqrt((3 * G) / (2 * (SHEET.h / BODY)))
const SWING_ZETA = 0.3

/** The push of a wind (m/s) on the whole cloth, square on, beside the weight of the cloth. */
const pushOf = (wind: number, wet: number, cd: number): number => {
  const soaked = Number.isFinite(wet) ? clamp(wet, 0, 1) : 0
  return (0.5 * RHO_AIR * cd * wind * wind) / ((CLOTH.dry + (CLOTH.wet - CLOTH.dry) * soaked) * G)
}
/**
 * How far a wind across the line (m/s, south positive) holds the cloth out, in radians. The push of the air on the
 * tilted cloth, q Cd cos^2, is as strong as the pull of its weight, m g sin. So no wind lifts it level.
 */
export function sheetLean(wind: number, wet: number): number {
  if (!Number.isFinite(wind) || wind === 0) return 0
  const push = pushOf(wind, wet, PLATE_CD),
    lean = Math.asin((Math.sqrt(1 + 4 * push * push) - 1) / (2 * push))
  // A breath too faint to work out holds it nowhere.
  return Number.isFinite(lean) ? Math.sign(wind) * lean : 0
}
/** How far a wind along the line (m/s, east positive) drags the cloth aside, in radians: tan is drag over weight. */
export const sheetDrag = (wind: number, wet: number): number =>
  Number.isFinite(wind) ? Math.sign(wind) * Math.atan(pushOf(wind, wet, FLAG_CD)) : 0

/** The cloth as it hangs now, in radians: out toward the south, and aside toward the east. */
export interface Cloth {
  out: Spring
  aside: Spring
}
export const freshCloth = (): Cloth => ({ out: { x: 0, v: 0 }, aside: { x: 0, v: 0 } })

/**
 * One step of the cloth in the wind (m/s, east and south positive). While the lamp is lit the hem is pegged and it
 * hangs flat, or the shadows would run about on it. With less motion asked for it always hangs still.
 */
export function stepSheet(
  c: Cloth,
  i: { wind: { x: number; y: number }; wet: number; lit: boolean; reduced: boolean },
  h: number,
): void {
  const swing = (s: Spring, to: number) => {
    if (i.reduced) s.x = s.v = 0
    else if (i.lit) {
      s.x = relax(s.x, 0, 0.3, h)
      s.v = 0
    } else springStep(s, to, SWING, SWING_ZETA, h)
  }
  swing(c.out, sheetLean(i.wind.y, i.wet))
  swing(c.aside, sheetDrag(i.wind.x, i.wet))
}
/** It hangs from pegs all along its line, so its hem gives this many units at the most to either side. */
export const HEM_GIVES = 6
/** Where the hem is, units east of straight down: what `sheetArt` (src/art/evening.ts) calls its sway. */
export const hemSway = (c: Cloth): number => clamp(SHEET.h * Math.sin(c.aside.x), -HEM_GIVES, HEM_GIVES)
/**
 * How far down the picture the hem has come, what `sheetArt` calls `out`: as far as it hangs south, less as far as it
 * is lifted. Seen from where we look the two are one.
 */
export const hemOut = (c: Cloth): number => SHEET.h * (Math.sin(c.out.x) - (1 - Math.cos(c.out.x)))

// ---------- the tales of the day ----------

export type TaleKind = 'throw' | 'roll' | 'race' | 'catch' | 'idea'
export const TALE_KINDS: readonly TaleKind[] = ['throw', 'roll', 'race', 'catch', 'idea']
/** In these the friend itself is what moves. In the others it is a thing, and the friend runs after it. */
export const KIN_TALES: readonly TaleKind[] = ['catch', 'idea']

/** Where something was, and when: map units, height in drawn units, and seconds since the tale began. */
export type TalePoint = [x: number, y: number, z: number, t: number]
export interface Tale {
  /** The day it happened (see `eveningOf`). */
  d: number
  k: TaleKind
  p: TalePoint[]
}

export const TALES_MAX = 3
export const TALE_POINTS = 24
export const TALE_S = 8
/** Higher than anything in the valley is ever thrown. */
const TALE_HIGH = 2000
/** After this long without a word about it, the next note is about something new. */
const TALE_GAP = 1.5
/** What moved less than this is nothing to tell. */
const TALE_MOVED = 6

/**
 * The day an evening belongs to, from the game minute. It turns at six in the morning, not at midnight, so whoever is
 * still up late hears of the day they had.
 */
export const eveningOf = (minute: number): number => Math.max(0, Math.floor((minute - 360) / 1440))

export interface TaleKeeper {
  /**
   * Something is on its way: where it is now, at second `t`. Every step, or at the least once in a second. A stone
   * touches the water between two steps, so note the facts of the log as well ('skipped', 'bounced'), with `z` 0: of
   * two notes of one moment the lower one counts. `t` is a clock that goes on by `h` in every step. The seconds of the
   * world (`simTime`) will not do: when a slow frame runs two or three steps they stand still through all of them.
   */
  note(kind: TaleKind, at: { x: number; y: number; z: number }, t: number): void
  /** It is over. The tale of it, when there is one. */
  close(kind: TaleKind, day: number): Tale | undefined
  /** It came to nothing: forget it. */
  drop(kind: TaleKind): void
}

/**
 * Keeps what moves as it moves, at most one of each kind at a time. Of something longer than `TALE_S` seconds it keeps
 * the end, because that is where it was caught, or came to rest.
 */
export function taleKeeper(): TaleKeeper {
  const open = new Map<TaleKind, TalePoint[]>()
  return {
    note(kind, at, t) {
      if (![at.x, at.y, at.z, t].every(Number.isFinite)) return
      let track = open.get(kind)
      const last = track?.at(-1)
      if (!track || !last || t - last[3] > TALE_GAP || t < last[3]) open.set(kind, (track = []))
      else if (t === last[3]) {
        if (at.z >= last[2]) return
        track.pop()
      }
      track.push([at.x, at.y, Math.max(0, at.z), t])
      while (t - track[0][3] > TALE_S) track.shift()
    },
    close(kind, day) {
      const track = open.get(kind)
      open.delete(kind)
      if (!track || track.length < 2) return undefined
      const t0 = track[0][3],
        p: TalePoint[] = []
      for (const [x, y, z, t] of thin(track, TALE_POINTS)) {
        const at = Math.min(TALE_S, round(t - t0, 100))
        // Two moments the save cannot tell apart are one.
        if (!p.length || at > p[p.length - 1][3]) p.push([round(x, 10), round(y, 10), round(z, 10), at])
      }
      return taleOf({ d: day, k: kind, p })
    },
    drop: (kind) => void open.delete(kind),
  }
}
const round = (v: number, to: number) => Math.round(v * to) / to

/** Between two points a thing goes straight, at an even pace. */
const between = (a: TalePoint, b: TalePoint, t: number): [number, number, number] => {
  const u = (t - a[3]) / (b[3] - a[3])
  return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]
}
/**
 * The `most` points that tell a track best. It begins with the two ends and adds, again and again, the point that is
 * the farthest from where the rest would have it at that moment. So the pace stays true, and a stone that skips keeps
 * every touch of the water.
 */
function thin(track: readonly TalePoint[], most: number): TalePoint[] {
  if (track.length <= most) return [...track]
  const kept = [0, track.length - 1],
    // For each stretch between two kept points: the worst point in it.
    worst = (from: number, to: number) => {
      let at = -1,
        off = 0.2
      for (let i = from + 1; i < to; i++) {
        const q = between(track[from], track[to], track[i][3]),
          d = Math.hypot(track[i][0] - q[0], track[i][1] - q[1], track[i][2] - q[2])
        if (d > off) [at, off] = [i, d]
      }
      return { at, off }
    },
    gaps = [worst(0, track.length - 1)]
  while (kept.length < most) {
    let g = 0
    for (let i = 1; i < gaps.length; i++)
      if (gaps[i].at >= 0 && (gaps[g].at < 0 || gaps[i].off > gaps[g].off)) g = i
    const at = gaps[g].at
    if (at < 0) break
    kept.splice(g + 1, 0, at)
    gaps.splice(g, 1, worst(kept[g], at), worst(at, kept[g + 2]))
  }
  return kept.map((i) => track[i])
}

/** Whether there is anything to see: it moved. */
const moved = (p: readonly TalePoint[]): boolean =>
  p.some((q) => Math.hypot(q[0] - p[0][0], q[1] - p[0][1], q[2] - p[0][2]) >= TALE_MOVED)

/** One tale out of a save, copied, or nothing if any part of it is not as it must be. */
function taleOf(raw: unknown): Tale | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const { d, k, p } = raw as { d?: unknown; k?: unknown; p?: unknown }
  if (typeof d !== 'number' || !Number.isSafeInteger(d) || d < 0) return undefined
  if (!(TALE_KINDS as readonly unknown[]).includes(k)) return undefined
  if (!Array.isArray(p) || p.length < 2 || p.length > TALE_POINTS) return undefined
  const out: TalePoint[] = []
  for (const q of p as unknown[]) {
    // Asked for one by one: `every` would step over a hole in the list.
    if (!Array.isArray(q) || q.length !== 4 || ![0, 1, 2, 3].every((i) => Number.isFinite(q[i])))
      return undefined
    const [x, y, z, t] = q as TalePoint
    if (Math.abs(x) > halfW || Math.abs(y) > halfH || z < 0 || z > TALE_HIGH) return undefined
    if (t < 0 || t > TALE_S || (out.length && t <= out[out.length - 1][3])) return undefined
    out.push([x, y, z, t])
  }
  return moved(out) ? { d, k: k as TaleKind, p: out } : undefined
}

/**
 * Adds a tale to the ones of its day, in the order they happened. There is one of a kind, the newest, and at most
 * three: a fourth kind takes the place of the oldest. The first tale of a new day clears the ones of the day before.
 */
export function keepTale(list: Tale[], t: Tale): void {
  if (list.some((q) => q.d > t.d)) return
  for (let i = list.length - 1; i >= 0; i--) if (list[i].d < t.d || list[i].k === t.k) list.splice(i, 1)
  list.push(t)
  if (list.length > TALES_MAX) list.splice(0, list.length - TALES_MAX)
}

/** `play.day` out of a save. Undefined when nothing in it holds, so that what was absent stays absent. */
export function restoreTales(raw: unknown): Tale[] | undefined {
  if (!Array.isArray(raw)) return undefined
  const list: Tale[] = []
  // A save this game wrote never holds more than three.
  for (const one of raw.slice(0, 2 * TALES_MAX)) {
    const t = taleOf(one)
    if (t) keepTale(list, t)
  }
  return list.length ? list : undefined
}

/** The tales there are to tell on this day. Yesterday's are over. */
export const talesOf = (list: readonly Tale[] | undefined, day: number): Tale[] =>
  (list ?? []).filter((t) => t.d === day)

/** How much of the cloth a tale uses: this far from the middle, and this high. A thing's own shadow needs room too. */
export const TALE_HALF = 23
export const TALE_TOP = 34
/**
 * Nothing is told larger than its shadow is where it is held up. The friend goes the way of its own tale itself, so it
 * is told no larger than the friend's shadow is there: then its legs carry it no faster than they did, and it hops as
 * high as it hopped.
 */
const zoomOf = (k: TaleKind): number => SHEET_D / (KIN_TALES.includes(k) ? RUN_D : HOLD_D)

/** How long a tale takes, in seconds. */
export const taleSeconds = (t: Tale): number => t.p[t.p.length - 1][3] - t.p[0][3]

/**
 * How a track lies on the cloth. The way it went is laid along the cloth, whichever way that was over the ground:
 * what went east goes right. Along and up are shrunk alike, so a high throw stays a high throw.
 */
function fitting(t: Tale): { ux: number; uy: number; mid: number; scale: number } {
  const [x0, y0] = t.p[0]
  let ux = 1,
    uy = 0,
    far = 0
  for (const [x, y] of t.p) {
    const d = Math.hypot(x - x0, y - y0)
    if (d > far) {
      far = d
      ux = (x - x0) / d
      uy = (y - y0) / d
    }
  }
  if (ux < 0) {
    // It went west: the axis points east all the same, and it runs along it from right to left.
    ux = -ux
    uy = -uy
  }
  let lo = 0,
    hi = 0,
    top = 0
  for (const [x, y, z] of t.p) {
    const along = (x - x0) * ux + (y - y0) * uy
    lo = Math.min(lo, along)
    hi = Math.max(hi, along)
    top = Math.max(top, z)
  }
  const scale = Math.min(
    zoomOf(t.k),
    (2 * TALE_HALF) / Math.max(hi - lo, 1e-6),
    TALE_TOP / Math.max(top, 1e-6),
  )
  return { ux, uy, mid: (lo + hi) / 2, scale }
}

/**
 * Where the shadow is `s` seconds into a tale: from the middle of the cloth, and above its foot. The seconds are the
 * real ones. `done` once it is at its end, where it stays.
 */
export function playTale(t: Tale, s: number): { x: number; z: number; done: boolean } {
  const p = t.p,
    { ux, uy, mid, scale } = fitting(t),
    end = p[p.length - 1][3],
    at = clamp(Number.isFinite(s) ? s + p[0][3] : 0, p[0][3], end)
  let i = 1
  while (i < p.length - 1 && p[i][3] < at) i++
  const [x, y, z] = between(p[i - 1], p[i], at)
  return {
    x: clamp(((x - p[0][0]) * ux + (y - p[0][1]) * uy - mid) * scale, -TALE_HALF, TALE_HALF),
    z: clamp(z * scale, 0, TALE_TOP),
    done: at >= end,
  }
}

/** The one still picture of a tale: the second at which it was highest, or half way when it kept to the ground. */
export function stillOf(t: Tale): number {
  const top = t.p.reduce((a, b) => (b[2] > a[2] ? b : a))
  return (top[2] >= 2 ? top[3] : (t.p[0][3] + t.p[t.p.length - 1][3]) / 2) - t.p[0][3]
}

/** The seconds at which a thing came down and went up again: a stone off the water, a cone off the grass. */
export function touches(t: Tale): number[] {
  const out: number[] = []
  for (let i = 1; i < t.p.length - 1; i++)
    if (t.p[i][2] <= 1.5 && t.p[i - 1][2] > t.p[i][2] && t.p[i + 1][2] > t.p[i][2])
      out.push(t.p[i][3] - t.p[0][3])
  return out
}

/** The hop of a friend who tells of a touch. */
const DANCE = 6
/**
 * How high it is, `s` seconds into a tale: it hops once at each touch, and lower when the next one comes soon, so it is
 * down again in time. These are hops under gravity like any other.
 */
export function danceAt(t: Tale, s: number): number {
  const at = touches(t)
  let i = at.length - 1
  while (i >= 0 && at[i] > s) i--
  if (i < 0) return 0
  const room = i + 1 < at.length ? at[i + 1] - at[i] : Infinity,
    v = Math.min(Math.sqrt(2 * G_BODY * DANCE), (G_BODY * room) / 2),
    u = s - at[i]
  return Math.max(0, v * u - (G_BODY * u * u) / 2)
}

// ---------- the evening ----------

/**
 * What there is to see at the sheet at this game minute. One thing an evening: the story when there is one, and
 * otherwise one evening the monster and the next the rabbit. `shown` is the last evening something was. In winter the
 * lamp still burns when the new day has begun. That is no evening, and nothing then may use up the one to come.
 */
export function tonight(
  tales: readonly Tale[] | undefined,
  minute: number,
  shown?: number,
): 'story' | 'monster' | 'rabbit' | undefined {
  const day = eveningOf(minute),
    clock = ((minute % 1440) + 1440) % 1440
  if (!(clock >= 720 || clock < 360) || (shown !== undefined && shown >= day)) return undefined
  if (talesOf(tales, day).length) return 'story'
  return day % 2 ? 'rabbit' : 'monster'
}
/** `shown` out of a save. */
export const restoreShown = (raw: unknown): number | undefined =>
  typeof raw === 'number' && Number.isSafeInteger(raw) && raw >= 0 ? raw : undefined

/** The child has to have kept still this long, on the side where the cloth is seen, with the friend there. */
export const STILL_FOR = 4
export const mayShow = (i: { lit: boolean; hero: Point; kin: Point; still: number }): boolean =>
  i.lit &&
  i.still >= STILL_FOR &&
  i.hero.y > SHEET.y &&
  distance(i.hero, SHEET) <= WATCH_R &&
  distance(i.kin, SHEET) <= WATCH_R

/**
 * The story: the friend shows the thing it holds, then each tale with a rest after it, and then it leans on the child.
 * A stone skips four to six times in four tenths of a second. That is not slowed down, or it would not be what happened: a
 * tale as short as that is told up to three times over, `again` seconds apart.
 */
export const STORY = { show: 1.2, rest: 0.9, lean: 3, still: 3, rabbit: 5, again: 0.7 } as const
/** How far before the lamp it holds the thing up, half way, and how far before it runs, near the cloth. */
export const HOLD_D = 30
const RUN_D = 52
/** How far behind the shadow of the thing its own shadow runs. */
const BEHIND = 20

export interface StoryFrame {
  part: 'show' | 'tale' | 'rest' | 'rabbit' | 'lean' | 'over'
  /** Which tale, and what it is of. */
  i: number
  kind?: TaleKind
  /** Where the shadow that is told is on the cloth, and where the thing is held to throw it there. */
  at?: { x: number; z: number }
  hold?: { x: number; y: number; z: number }
  /**
   * Where the friend runs to, and how high it is off the ground. In a tale of its own it is itself the shadow told.
   * Absent once it goes to the child to lean on them.
   */
  kin?: { x: number; y: number; z: number }
  face: 1 | -1
  ear: Look['ear']
}

/** How often a tale is told in one evening, and how long that takes. */
const LONG_ENOUGH = 2
export const tellings = (t: Tale): number =>
  clamp(Math.ceil((LONG_ENOUGH + STORY.again) / (taleSeconds(t) + STORY.again)), 1, 3)
const telling = (t: Tale, reduced: boolean): number =>
  reduced ? STORY.still : tellings(t) * (taleSeconds(t) + STORY.again) - STORY.again

/** Where the friend is when its shadow is there on the cloth. What it hops, its shadow hops by the same rule. */
const actor = (x: number, z: number) => {
  const at = holdAt(x, 0, RUN_D)
  return { x: at.x, y: at.y, z: (z * RUN_D) / SHEET_D }
}
/** One moment of a tale, with the friend in it: it is what moves, or it runs after what moves. */
function scene(
  t: Tale,
  s: number,
  dances: boolean,
): Pick<StoryFrame, 'kind' | 'at' | 'hold' | 'kin' | 'face'> {
  const { x, z } = playTale(t, s),
    face = playTale(t, taleSeconds(t)).x >= playTale(t, 0).x ? 1 : -1
  if (KIN_TALES.includes(t.k)) return { kind: t.k, at: { x, z }, kin: actor(x, z), face }
  const kin = actor(x - face * BEHIND, dances ? danceAt(t, s) : 0)
  return { kind: t.k, at: { x, z }, hold: holdAt(x, z, HOLD_D), kin, face }
}

/**
 * The story `s` seconds in. With less motion asked for each tale is one still shadow, `STORY.still` seconds long: the
 * same tales in the same order. Without a tale the friend makes a rabbit with its ears.
 */
export function storyAt(tales: readonly Tale[], s: number, reduced: boolean): StoryFrame {
  const first = (t: Tale) => scene(t, reduced ? stillOf(t) : 0, false),
    middle = { kin: actor(0, 0), face: 1 as const }
  let left = Number.isFinite(s) ? s - STORY.show : -1
  if (left < 0) {
    const { kin, face } = tales.length ? first(tales[0]) : middle
    return { part: 'show', i: 0, ear: 0, kin, face }
  }
  if (!tales.length) {
    if (left < STORY.rabbit) {
      // Up they go, and one tips over, and the other: a rabbit that listens. Held still, they just stand up.
      const ear = reduced ? 0 : ([0, 1, 0, -1] as const)[Math.floor(left / 0.6) % 4]
      return { part: 'rabbit', i: 0, ear, ...middle }
    }
    left -= STORY.rabbit
  }
  /** The end stays to be looked at for a moment. Then the thing is out of the light, and the friend goes where `then` begins. */
  const pause = (i: number, t: Tale, gone: boolean, then: Tale | undefined): StoryFrame => {
    if (!gone || !then)
      return { part: 'rest', i, ear: 0, ...scene(t, reduced ? stillOf(t) : taleSeconds(t), !reduced) }
    const { kin, face } = first(then)
    return { part: 'rest', i, ear: 0, kin, face }
  }
  for (const [i, t] of tales.entries()) {
    const long = taleSeconds(t),
      all = telling(t, reduced)
    if (left < all) {
      if (reduced) return { part: 'tale', i, ear: 0, ...scene(t, stillOf(t), false) }
      const at = left % (long + STORY.again)
      return at < long
        ? { part: 'tale', i, ear: 0, ...scene(t, at, true) }
        : pause(i, t, at > long + STORY.again / 2, t)
    }
    left -= all
    if (left < STORY.rest) return pause(i, t, left > STORY.rest / 2, tales[i + 1])
    left -= STORY.rest
  }
  return { part: left < STORY.lean ? 'lean' : 'over', i: tales.length, ear: 0, face: 1 }
}
/** How long all of it takes. Each tale is at most `TALE_S` seconds, so it is never over 32. */
export const storySeconds = (tales: readonly Tale[], reduced: boolean): number =>
  STORY.show +
  STORY.lean +
  (tales.length ? 0 : STORY.rabbit) +
  tales.reduce((sum, t) => sum + STORY.rest + telling(t, reduced), 0)

// ---------- the monster ----------

/**
 * The smallest one there walks backward toward the lamp. On the sheet something grows. It sees it, runs and hides
 * behind the child, peeps, and waves an ear. The monster waves an ear too, because the monster is its own shadow:
 * nothing here plays a monster, the size of it is `castOn` of where the small one stands.
 */
export type MonsterPart =
  | 'to'
  | 'back'
  | 'sees'
  | 'hide'
  | 'quiet'
  | 'peep'
  | 'wave'
  | 'stare'
  | 'again'
  | 'over'
export interface Monster {
  part: MonsterPart
  /** Seconds in this part. */
  t: number
}
export const freshMonster = (): Monster => ({ part: 'to', t: 0 })

export interface MonsterWorld extends Pick<LifeWorld, 'hero' | 'open' | 'grip' | 'route'> {
  id?: LifeWorld['id']
  /** How tall the small one is drawn. */
  tall: number
  /** The page asks for less motion: an ear is held up and does not flap. Everything else is the same. */
  reduced: boolean
}
export type MonsterEvent = { kind: 'saw' | 'hid' | 'peeped' | 'waved' | 'answered' | 'over' }

/** Where it starts, near the cloth, where a shadow is hardly larger than it is itself. */
export const MONSTER_FROM = 48
/** How it goes backward, under the speed at which a kin begins to bounce, and how it dares to come out. */
const BACKS = 26
const CREEPS = 55
const FLEES = 170
/** How far it is behind the child. */
const HIDES = 17
/** The child has gone from the sheet: so has the monster. */
const GONE = 120
/** How long the parts that stand still take, and the longest a walk may. */
const LASTS: Partial<Record<MonsterPart, number>> = {
  sees: 0.9,
  quiet: 1.6,
  wave: 1.5,
  stare: 0.8,
  again: 1.5,
}
const WALK_MAX = 6

/**
 * How far before the lamp the monster of somebody this tall is a giant: its shadow reaches nearly to the top of the
 * sheet. A very small one never gets so high (the flame is about as high as its ears), and stops while there is room.
 */
export function giantAt(tall: number): number {
  const k = clamp((SHEET.h - 2 - LAMP.z) / Math.max(1, tall - LAMP.z), 2, 4)
  return SHEET_D / k
}

/** The middle of the lane it walks in: on the side of the child, but well within the light. */
const lane = (hero: Point, d: number): Point => ({
  x: LAMP.x + clamp((hero.x - LAMP.x) * 0.15, -4, 4),
  y: LAMP.y - d,
})

/** Behind the child, as seen from the sheet. Beside them when there is no room there. */
function hideout(hero: Point, open: (x: number, y: number) => boolean): Point {
  const a = Math.atan2(hero.y - (SHEET.y - 20), hero.x - SHEET.x)
  for (const off of [0, 0.6, -0.6, 1.2, -1.2]) {
    const p = { x: hero.x + Math.cos(a + off) * HIDES, y: hero.y + Math.sin(a + off) * HIDES }
    if (open(p.x, p.y)) return p
  }
  return { x: hero.x, y: hero.y }
}

/** One fixed step. The body moves on its own legs; this says where to. */
export function stepMonster(m: Monster, k: Life, h: number, w: MonsterWorld): MonsterEvent[] {
  const out: MonsterEvent[] = [],
    next = (part: MonsterPart, kind?: MonsterEvent['kind']) => {
      m.part = part
      m.t = 0
      k.way = undefined
      if (kind) out.push({ kind })
    },
    rest = () => {
      halt(k, h, w)
      gait(k, h, w.id, false)
    },
    long = LASTS[m.part]
  if (m.part === 'over') return out
  m.t += h
  if (distance(w.hero, SHEET) > GONE || (long === undefined && m.t > WALK_MAX)) {
    next('over', 'over')
    return out
  }
  const d = giantAt(w.tall)
  switch (m.part) {
    case 'to':
      if (trot(k, lane(w.hero, MONSTER_FROM), h, w)) next('back')
      return out
    case 'back':
      // With its eyes on the child all the way, so it does not see what grows behind it on the cloth.
      if (trot(k, lane(w.hero, d), h, w, BACKS)) {
        next('sees', 'saw')
        jump(k, 5)
      }
      faceTo(k, w.hero)
      return out
    case 'hide':
      if (trot(k, hideout(w.hero, w.open), h, w, FLEES)) next('quiet', 'hid')
      return out
    case 'peep':
      if (trot(k, lane(w.hero, d), h, w, CREEPS)) next('wave', 'peeped')
      return out
    default:
      rest()
      faceTo(k, m.part === 'quiet' ? w.hero : SHEET)
      if (m.t < long!) return out
      if (m.part === 'sees') next('hide')
      else if (m.part === 'quiet') next('peep')
      else if (m.part === 'wave') next('stare', 'waved')
      else if (m.part === 'stare') next('again', 'answered')
      else next('over', 'over')
      return out
  }
}

/** Its face and its ears through the scene. The shadow has the same ears, as it is a shadow of them. */
export function monsterLook(m: Monster, reduced: boolean): Pick<Look, 'face' | 'ear'> {
  const waves = m.part === 'wave' || m.part === 'again',
    ear = !waves ? 0 : reduced ? 2 : (([2, 0, 2, 0, 2] as const)[Math.floor(m.t / 0.3)] ?? 0),
    face: Look['face'] =
      m.part === 'sees' || m.part === 'stare'
        ? 'up'
        : m.part === 'quiet'
          ? 'shut'
          : m.part === 'again'
            ? 'glad'
            : 'open'
  return { face, ear }
}
