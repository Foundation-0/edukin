/**
 * From the words the present game uses (`Pose` and `Life` in src/play/kinlife.ts, `Look` in src/art/creatures.ts) to an
 * `Intent`. Nothing here moves a body; it only says the same thing in the other language.
 */
import type { Look } from '../art/creatures'
import type { Act as Doing, Pose } from '../play/kinlife'
import { GRAVITY } from './body'
import type { Act, Intent, Mood } from './types'

export interface OldWords {
  x: number
  y: number
  vx?: number
  vy?: number
  /** Height off the ground and its speed, px. */
  z?: number
  vz?: number
  /** How high the top is on which it stands or will land. Left out: it rests where it has a height and no speed at all. */
  floor?: number
  /** The side it looks to: 1 east, -1 west. */
  face?: 1 | -1
  pose?: Pose
  look?: Look
  /** What it does with its day (`Life.act`), and whether it is shaking itself dry. */
  doing?: Doing
  shaking?: boolean
  gaze?: { x: number; y: number; h: number }
  breath?: number
  wet?: number
  /** gale: ears down its back, while it asks where a seed will land. */
  tuck?: boolean
  /** Where the child stands, if it is near. */
  child?: { x: number; y: number }
  /** The page asks for less motion. */
  reduced?: boolean
}

/** Standing, it is turned this far to us from quite sideways, radians. Both eyes are seen then. */
export const ASIDE = 0.62
/** The bounce the game gives a kin that trots (TROT_HOP in src/play/legs.ts). The new bodies bounce by themselves. */
const BOUNCE = 5

const ACTS: Partial<Record<Doing, Act>> = {
  sit: 'sit', lean: 'sit', sleep: 'sleep', stretch: 'stretch', flop: 'lie', bask: 'lie', cover: 'sit', ask: 'ask', proud: 'hold', greet: 'glad',
  // Pressed to the child in a storm: small and low.
  press: 'crouch',
}
const MOODS: Record<Look['face'], Mood> = { open: 'open', shut: 'shut', glad: 'glad', sleepy: 'sleepy', up: 'open', down: 'open' }

export function intentOf(o: OldWords): Intent {
  const vx = o.vx ?? 0
  const vy = o.vy ?? 0
  const going = Math.hypot(vx, vy) > 6
  const { pose, look } = o
  const face = o.face ?? 1
  let act: Act = (o.doing && ACTS[o.doing]) || 'stand'
  if (look?.stance === 'asleep') act = 'sleep'
  else if (look?.stance === 'sit' && act === 'stand') act = 'sit'
  if (pose?.lie && act === 'stand') act = 'lie'
  if (pose?.sits && act === 'stand') act = 'sit'
  if (o.shaking) act = 'shake'
  if (going) act = 'stand'
  const z = o.z ?? 0
  const vz = o.vz ?? 0
  // On the warm rock (`perch` in src/play/life.ts) its height stays that of the rock, and its speed is nought. In the air
  // that is never so for as long as a step.
  const floor = o.floor ?? (z > 0 && o.vz === 0 ? z : 0)
  // How high this hop will go tells the bounce of a trot from a leap, already at its first step.
  const top = z - floor + (vz * vz) / (2 * GRAVITY)
  // Its eyes go to a thing if there is one, or simply up or down.
  const gaze = o.gaze ?? (look?.face === 'up' ? { x: o.x + face * 40, y: o.y, h: 90 } : look?.face === 'down' ? { x: o.x + face * 26, y: o.y + 8, h: 0 } : undefined)
  const mood: Mood = o.doing === 'press' && !going ? 'shy' : look ? (look.tilt ? 'wonder' : MOODS[look.face]) : 'open'
  // `braced` in kinlife.ts: a little lower, and on its feet. `Pose.dip` needs no word: in deep water a body floats.
  const brace = pose && act === 'stand' && !pose.lie && !pose.sits ? Math.min(1, Math.max(0, (1 - pose.sy) / 0.06)) : 0
  return {
    x: o.x, y: o.y, vx, vy,
    z: going && top <= BOUNCE ? floor : z,
    vz: going && top <= BOUNCE ? 0 : vz,
    ...(floor > 0 ? { floor } : {}),
    facing: going ? 'free' : face > 0 ? ASIDE : Math.PI - ASIDE,
    act,
    mood: act === 'sleep' ? 'shut' : mood,
    breath: o.breath ?? 1,
    soak: o.wet ?? 0,
    ...(gaze ? { gaze } : {}),
    ...(brace > 0.3 ? { brace } : {}),
    ...(o.child ? { child: o.child } : {}),
    ...(o.tuck ? { tuck: true } : {}),
    ...(o.reduced ? { still: true } : {}),
  }
}
