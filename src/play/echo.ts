/**
 * The kin that answers itself. A rock face sends sound back, and it takes sound time to go there and return, so close
 * to a crag a kin's call is answered soon, and from farther off later. A companion that has never heard that before
 * thinks somebody is over there. It goes to look.
 *
 * Sound goes 343 metres in a second (in air at 20 C). The map has two units to the metre, and the sound goes there and
 * back, so a face `d` units away answers after `d / 343` seconds: the two twos cancel, and what is heard is exact at
 * the scale of the map. Nothing in the scene waits for a made up time where a real one can be had: the companion stands
 * and listens for just as long as the sound is on its way.
 *
 * All pure: no dice, no clock, no sound. Whoever runs it plays the call, and plays it again after `delay`.
 */
import { distance, type Point } from '../land'
import { MAP } from '../physics/units'
import { faceTo, gait, halt, jump, seatBy, trot, type Life, type LifeWorld } from './kinlife'

/** x, y, how far its face is from its middle, and its height in metres: as in src/curiosity/geography.ts. */
export type Crag = readonly [x: number, y: number, radius: number, height: number]

/** Speed of sound, m/s. */
export const SOUND = 343
/**
 * Units to the face. Closer than 40 (20 metres, 0.12 s) an ear hears call and answer as one. From farther than 400
 * too little comes back.
 */
export const ECHO_NEAR = 40
export const ECHO_FAR = 400
/** How loud the nearest answer is beside the call. It goes down with the distance. */
export const ECHO_GAIN = 0.35
/** Air and rock swallow the high part of a sound first: an answer goes through a low-pass at this many hertz. */
export const ECHO_HZ = 1800
/** At most this many answer. */
export const ECHO_MAX = 2

export interface Echo {
  /** Seconds after the call. */
  delay: number
  /** Times the loudness of the call. */
  gain: number
}
export interface Answer extends Echo {
  crag: Crag
  /** Units to its face. */
  d: number
}

/**
 * The crags that answer a call from `at`, nearest first. `height` is the ground in metres (`heightAt`): with it a rock
 * high up the hill is as far off as it really is, and without it the ground counts as flat.
 */
export function answers(
  at: Point,
  crags: readonly Crag[],
  height?: (x: number, y: number) => number,
): Answer[] {
  const out: Answer[] = []
  for (const crag of crags) {
    const [x, y, r] = crag,
      mid = Math.hypot(at.x - x, at.y - y),
      flat = mid - r
    if (!(flat > 0)) continue
    const rise = height
        ? (height(x + ((at.x - x) / mid) * r, y + ((at.y - y) / mid) * r) - height(at.x, at.y)) * MAP
        : 0,
      d = Math.hypot(flat, rise)
    if (d >= ECHO_NEAR && d <= ECHO_FAR)
      out.push({ crag, d, delay: d / SOUND, gain: (ECHO_GAIN * ECHO_NEAR) / d })
  }
  return out.sort((a, b) => a.d - b.d).slice(0, ECHO_MAX)
}
export const echoes = (
  at: Point,
  crags: readonly Crag[],
  height?: (x: number, y: number) => number,
): Echo[] => answers(at, crags, height).map(({ delay, gain }) => ({ delay, gain }))

// ---------- somebody is over there ----------

/** Weather in which a small sound carries: hardly any wind (m/s), no rain, no thunder. */
export const QUIET_WIND = 4
export const quiet = (w: { windSpeed: number; rain: number; thunder: boolean }): boolean =>
  w.windSpeed <= QUIET_WIND && w.rain <= 0 && !w.thunder

/** The child is near enough to hear it too. */
export const HEARD = 200
/** The companion goes no farther from the child than this. A little more and it would turn back for them (`LEASH`). */
export const ECHO_LEASH = 180
/** The answer from close up comes after this share of the first wait, or sooner: a difference that can be heard. */
export const SOONER = 0.7
/** Room between the companion and the rock when it looks behind it. */
const ROOM = 14

export interface EchoPlan {
  crag: Crag
  /** Where it calls again, closer, and where it looks behind the rock. */
  near: Point
  behind: Point
}

export interface EchoWorld extends Pick<LifeWorld, 'hero' | 'open' | 'grip' | 'route' | 'side'> {
  id?: LifeWorld['id']
  crags: readonly Crag[]
  height?: (x: number, y: number) => number
}

/** Round the rock: these far from the straight line to it, in radians, the least first. */
const ASIDE = [0, 0.25, -0.25, 0.5, -0.5, 0.75, -0.75]
/** And from the far side of it back round. The nearest that can be stood on will do, but not the front. */
const BACK = [0, 0.35, -0.35, 0.7, -0.7, 1.05, -1.05, 1.4, -1.4]

/**
 * Where the scene would go from here, or null when it cannot be played: no answer, or no place closer by from where
 * the same rock is the first to answer, and clearly sooner.
 */
export function planEcho(at: Point, w: EchoWorld): EchoPlan | null {
  const first = answers(at, w.crags, w.height)[0]
  if (!first) return null
  const { crag } = first,
    [x, y, r] = crag,
    toward = Math.atan2(at.y - y, at.x - x),
    spot = (a: number, off: number) => ({ x: x + Math.cos(a) * (r + off), y: y + Math.sin(a) * (r + off) }),
    fits = (p: Point, from: Point) =>
      w.open(p.x, p.y) && distance(p, w.hero) <= ECHO_LEASH && reaches(from, p, w)
  let near: Point | undefined
  for (let off = ECHO_NEAR + 2; !near && off < first.d; off += 8)
    near = ASIDE.map((a) => spot(toward + a, off)).find((p) => {
      const back = answers(p, w.crags, w.height)[0]
      return back?.crag === crag && back.delay <= SOONER * first.delay && fits(p, at)
    })
  if (!near) return null
  for (const off of [ROOM, ROOM + 12])
    for (const a of BACK) {
      const behind = spot(toward + Math.PI + a, off)
      if (fits(behind, near)) return { crag, near, behind }
    }
  return null
}
/** Whether there is a way there, when somebody knows the ways, that is nowhere too far from the child. */
function reaches(from: Point, to: Point, w: EchoWorld): boolean {
  if (!w.route) return true
  const way = w.route(from, to)
  return distance(way.at(-1) ?? from, to) < 8 && way.every((p) => distance(p, w.hero) <= ECHO_LEASH + 4)
}

/**
 * It calls, and stands listening until the sound is back. It freezes. It calls again. It runs closer and calls a third
 * time, and the answer comes sooner. It looks behind the rock. Then it comes back and sits down by the child.
 */
export type EchoPart =
  | 'call'
  | 'freeze'
  | 'again'
  | 'stare'
  | 'run'
  | 'closer'
  | 'wonder'
  | 'round'
  | 'look'
  | 'back'
  | 'sit'
  | 'over'
export interface EchoScene extends EchoPlan {
  part: EchoPart
  /** Seconds in this part. */
  t: number
  /** What it is waiting to hear, since the call of this part. Empty once the last one is in. */
  due: Echo[]
  /** The first wait and the last, in seconds, as they were. */
  waits: number[]
}
export const freshEcho = (plan: EchoPlan): EchoScene => ({ ...plan, part: 'call', t: 0, due: [], waits: [] })

export type EchoEvent =
  /** It calls now. Play it, and play it again for each of `back`, that much later. */
  | { kind: 'called'; back: Echo[] }
  /**
   * The first answer to that call is here, in the step in which it can be heard. With the sound off this is when the
   * picture goes up. `heard`: the child was near enough.
   */
  | { kind: 'answered'; delay: number; heard: boolean }
  | { kind: 'froze' | 'looked' | 'sat' | 'over' }

/** How long it does what it does once it has heard it. These are its own time, not the sound's. */
const LASTS: Partial<Record<EchoPart, number>> = { freeze: 1.4, stare: 0.5, wonder: 0.7, look: 2.2, sit: 5 }
const CALLS: readonly EchoPart[] = ['call', 'again', 'closer']
/**
 * It does not call while its paws still slide faster than this, units a second, or while it is this high up: it stands,
 * and then it calls. (A flier sinks down slower and slower, and never quite to nought.)
 */
const STANDS = 12
const DOWN = 0.5
/** The longest a walk may take, and the longest it waits to stand. */
const WALK_MAX = 9

/** One fixed step. The body moves on its own legs; this says where to, and when the sound is back. */
export function stepEcho(s: EchoScene, k: Life, h: number, w: EchoWorld): EchoEvent[] {
  const out: EchoEvent[] = []
  if (s.part === 'over') return out
  const next = (part: EchoPart) => {
      s.part = part
      s.t = 0
      k.way = undefined
    },
    rock = { x: s.crag[0], y: s.crag[1] },
    stand = () => {
      halt(k, h, w)
      gait(k, h, w.id, false)
    }
  if (distance(k, w.hero) > ECHO_LEASH + 10) {
    // The child has gone on, and that matters more.
    next('over')
    out.push({ kind: 'over' })
    return out
  }
  if (CALLS.includes(s.part)) {
    stand()
    faceTo(k, rock)
    s.t += h
    if (!s.due.length) {
      if ((Math.hypot(k.vx, k.vy) > STANDS || k.hop > DOWN) && s.t < WALK_MAX) return out
      const back = answers(k, w.crags, w.height).map(({ delay, gain }) => ({ delay, gain }))
      if (!back.length) {
        // Nobody answers from here after all. It goes back to the child.
        next('back')
        return out
      }
      s.due = back
      s.t = 0
      out.push({ kind: 'called', back })
      return out
    }
    // A step is a sixtieth of a second: it hears it in the first one that is not before the sound.
    if (s.t < s.due[0].delay - 1e-9) return out
    const { delay } = s.due[0]
    s.due = []
    s.waits.push(delay)
    out.push({ kind: 'answered', delay, heard: distance(k, w.hero) <= HEARD })
    if (s.part === 'call') {
      next('freeze')
      out.push({ kind: 'froze' })
    } else next(s.part === 'again' ? 'stare' : 'wonder')
    return out
  }
  s.t += h
  const long = LASTS[s.part]
  if (long === undefined) {
    const late = s.t > WALK_MAX
    if (s.part === 'run') {
      if (trot(k, s.near, h, w) || late) next('closer')
    } else if (s.part === 'round') {
      if (trot(k, s.behind, h, w) || late) next('look')
    } else {
      const seat = seatBy(k, w) ?? { x: w.hero.x, y: w.hero.y }
      if (trot(k, seat, h, w) || late) {
        next('sit')
        out.push({ kind: 'sat' })
      }
    }
    return out
  }
  stand()
  if (s.part === 'look') {
    // One way, and the other. There is nobody.
    k.face = Math.floor(s.t / 0.7) % 2 ? -1 : 1
  } else faceTo(k, s.part === 'sit' ? w.hero : rock)
  if (s.t < long) return out
  if (s.part === 'freeze') next('again')
  else if (s.part === 'stare') {
    next('run')
    jump(k, 6)
  } else if (s.part === 'wonder') next('round')
  else if (s.part === 'look') {
    out.push({ kind: 'looked' })
    next('back')
  } else {
    next('over')
    out.push({ kind: 'over' })
  }
  return out
}
