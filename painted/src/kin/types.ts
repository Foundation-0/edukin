/** What the parts of the kin engine say to each other. */
import type { Frame } from './paper'
import type { Paper } from './paper'
import type { Palette } from './palette'
import type { Dice, S } from './math'
import type { KinSense } from './sense'

export type Stage = 'small' | 'young' | 'grown'
export const STAGES: readonly Stage[] = ['small', 'young', 'grown']

/** What it does. How it goes (walk, trot, gallop) follows from its speed. */
export type Act =
  | 'stand' | 'sit' | 'lie' | 'sleep' | 'glad' | 'ask' | 'shake' | 'eat' | 'sniff' | 'listen' | 'stretch'
  /** Proud and quite still, for a show. */
  | 'hold'
  /** Low on its legs, about to leap. */
  | 'crouch'
  /**
   * What only Fernip has so far (plans/squirrel.ts). 'aloft': something held up to the light with both paws. 'mine': it is behind
   * its back, chin up. 'proud': a paw on its chest, and the other thrown wide. 'peek': both paws over its own eyes, and then one
   * looks out: hide and seek! 'shrug': empty paws, shown. 'scold': at its own tail. 'hug', and 'give': held out with both paws.
   * 'poise': low, its rear wiggles, and then it is off. 'feel': are both its ears still there?
   */
  | 'aloft' | 'mine' | 'proud' | 'peek' | 'shrug' | 'scold' | 'hug' | 'give' | 'poise' | 'feel'
export type Mood = 'open' | 'glad' | 'shut' | 'sleepy' | 'wonder' | 'shy'

/** What the behaviour code asks of a body. All places are world px: x east, y down the map, heights up. */
export interface Intent {
  /**
   * Where it is, every step. A leap of more than about 16 px in one step is taken as being put there: its feet come too.
   */
  x: number
  y: number
  /** Its speed, px/s. If this does not fit the way it really makes, the way is believed: 0 is all right for one that is led. */
  vx: number
  vy: number
  /**
   * Height of its feet over the ground and how fast that changes, px and px a second. Less than 0 only in deep water:
   * how far it dives under the place where it floats with its head out.
   */
  z?: number
  vz?: number
  /** Where to turn: radians, 0 east, PI/2 to the viewer. Left out or 'free': where it goes, or as it is. */
  facing?: number | 'free'
  /** What it looks at: a place on the map, and its height over the ground. */
  gaze?: { x: number; y: number; h: number }
  act?: Act
  mood?: Mood
  /** 1 rested to 0 out of breath. 0 dry to 1 soaked. */
  breath?: number
  soak?: number
  /** The page asks for less motion: nothing bobs, streams to and fro or breathes. The readings stay true. */
  still?: boolean
  /** gale: ears folded down its back, so that they give no answer away. */
  tuck?: boolean
  /** Where the child stands, for a friend that shelters it or lies down at its feet. Left out: nobody is near. */
  child?: { x: number; y: number }
  /** It holds out against a gust, 0 to 1: lower on its feet, its head down and into the wind. */
  brace?: number
}

export interface Foot {
  /** On the map, and its height over the root of the kin (which is `k.h` over the ground). */
  x: number
  y: number
  h: number
  /** Where it left the ground, how far through the air it is (0 to 1), how long that takes and how high it goes. */
  fx: number
  fy: number
  t: number
  dur: number
  lift: number
  swing: boolean
}

/** Something that hangs loose. Its rest places are measured in a frame of the body. */
export interface StrandDef {
  /** The name of the frame it grows from: 'head', 'rump', or one of your own (see `frames`). */
  on: string
  /** Rest places, f, l, u for each. The first is its root. */
  rest: readonly number[]
  /** Pull back to rest at the root and at the tip (1/s2), damping (1/s), how much the air takes it along, weight. */
  k0: number
  k1: number
  damp: number
  drag: number
  weight: number
  /** How much it flutters in a steady wind (1). */
  flap?: number
}
export interface Strand {
  /** On the paper: x, y, depth for each place, from the root of the kin. */
  p: Float64Array
  v: Float64Array
  /** A rest that the design moves itself (a tail that wags). It begins as a copy of the rest in the design. */
  rest: Float64Array
}

/** Where a plan wants the head: from the middle of the chest, and turned from the way the body faces. */
export interface HeadAim {
  f: number
  l: number
  u: number
  yaw: number
  pitch: number
  roll: number
  /** How quick it follows (1/s). */
  w: number
  /** How far it may turn to look at something, 0 (not at all) to 1. */
  free: number
}

export interface Kin<P = any, O = any> {
  readonly id: string
  readonly stage: Stage
  readonly seed: number
  readonly design: Design<P, O>
  dice: Dice
  /** Seconds it has lived, and what is left over of a step. */
  t: number
  over: number
  intent: Intent
  sense: KinSense
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
  /** How hard it is speeding up, smoothed, px/s2. */
  ax: number
  ay: number
  speed: number
  /** Height over the ground with its own small hops. In the air? */
  h: number
  vh: number
  air: boolean
  yaw: number
  vyaw: number
  act: Act
  /** Seconds in this act, and which stage of it. */
  at: number
  step: number
  /** What a plan asks for in this step. */
  aim: HeadAim
  face: { open: number; glad: number; mouth: Mouth }
  head: { f: S; l: S; u: S; yaw: S; pitch: S; roll: S }
  /** Stretched (above 0) or squashed. */
  squash: S
  breath: number
  breathRate: S
  /** The rise and fall of its chest now, -1 to 1. */
  chest: number
  open: S
  blink: number
  blinkIn: number
  gazeX: number
  gazeY: number
  /** The side of the body that is turned to us, 1 its right, -1 its left. Changes late, so it does not flicker. */
  near: 1 | -1
  /** Frames of the body as they are drawn now. 'head' is always there; the plan adds its own. */
  frames: Record<string, Frame>
  strands: Strand[]
  /** What the plan and the design keep. */
  p: P
  o: O
  paper?: Paper
  /** The game minute it knows of. If the clock jumps, its body catches up (`stepKin`). */
  minute: number
  /** True while a new one falls into place, before anybody sees it. What is counted or stored should wait. */
  placing: boolean
  /** Its last places, x and y, and for how many steps the told speed has not fitted them. */
  trail: Float64Array
  trailAt: number
  astray: number
  /** The heading in which it would lie down to sleep now, radians. */
  bed: number
  /** How deep it is in the water now, px, and how deep it lies when it floats. */
  wade: number
  float: number
  shadowAt?: ShadowPicture
}
export type Mouth = 'smile' | 'open' | 'flat' | 'o' | 'chew'

/** How a kind of body stands and goes. A plan is made with the numbers of one stage. */
export interface Plan<P = any> {
  make(k: Kin): P
  /** One step of 1/60 s: move the feet, hold the body, set `k.aim` and `k.face`, and fill `k.frames`. */
  step(k: Kin<P>): void
  /** The feet as they are now, for the test that they do not slip. */
  feet(k: Kin<P>): readonly Foot[]
}

export interface Design<P = any, O = any> {
  pal: Palette
  /** As it stands, calm, from its feet to its top and across, in world px: the most of all headings. */
  size: { w: number; h: number }
  plan: Plan<P>
  strands?: readonly StrandDef[]
  /** How deep it lies in deep water, px over its feet. Left out: as its plan says (`k.float`), or up to its chin. */
  float?: number
  make?(k: Kin<P, O>): O
  /** One step of its living part, after the plan and before what hangs. */
  step?(k: Kin<P, O>, sense: KinSense): void
  draw(paper: Paper, k: Kin<P, O>): void
}

export interface Family {
  subject: string
  small: string
  young: string
  grown: string
  /** What its body shows, in one plain sentence. */
  reading: string
  late: readonly string[]
  design(stage: Stage, seed: number, own?: unknown): Design
}

export interface ShadowPicture {
  w: number
  h: number
  px: Uint32Array
  ox: number
  oy: number
}
/** The finished picture as plain numbers. Feet at (ox, oy). ABGR words. */
export interface Pixels {
  w: number
  h: number
  ox: number
  oy: number
  px: Uint32Array
  /** What shines by itself, or undefined. The same size. */
  glow?: Uint32Array
  shadow?: ShadowPicture
  /** Goes up by one each time a pixel changed. */
  n: number
}
