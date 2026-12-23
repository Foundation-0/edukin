/**
 * Where the valley events happen, and what each one protects. Plain data with no imports of the rules, so the rules
 * (sim, valley), the world's drawing (beacon) and the tests all read the same spots.
 *
 * Each event has a place that suits it, far from home (the cottage is at (-155, -61); every spot is over 600 units
 * from it). 1 unit = 0.5 m.
 *   fire   Heath and Bog: dry heather burns fast in a warm, dry wind. It protects the beehives downwind.
 *   flood  Willow Banks, the low east bank upstream of the Old Mill: a river spills first where its banks are low.
 *          It protects the willow nests (and, further down, the mill race).
 *   frost  The Reed Pond hollow: cold air is heavy, so on a still clear night it sinks and pools in low ground.
 *          It protects the young willow cuttings.
 */
import type { Trace } from './traces'
import type { Point } from './types'

export type EventKind = 'fire' | 'flood' | 'frost'

/** An event that has risen and waits for the player to come. */
export interface Brewing {
  kind: EventKind
  /** Where the moment is centred; it starts when the player is within `REACH` of it. */
  at: Point
  /** The line the player heard when it rose (with a compass word). */
  line: string
  /** Game minute it rose, and the game minute after which it passes if nobody comes. */
  from: number
  until: number
}

/** What the valley remembers of its events (saved with the game): the game day of the last event, and the one brewing. */
export interface ValleyState {
  day: number
  brewing: Brewing | null
  /** The last event that rose: its kind and the game minute. Not in older saves. */
  last?: { kind: EventKind; t: number }
  /** What past events left on the ground (see traces.ts). Not in older saves. */
  traces?: Trace[]
}

export const KINDS: EventKind[] = ['fire', 'flood', 'frost']

/** The beehives on the heath: three skeps close together. The fire is set upwind of them. */
export const HIVES: Point = { x: -970, y: -122 }
/** The willow nests on the east bank, about 30 m from the river's edge, on open ground. */
export const NESTS: Point = { x: 312, y: 356 }
/** Where the flood's moment is centred: on the bank between the river and the nests. */
export const FLOOD_SPOT: Point = { x: 290, y: 356 }
/** Where the frost's moment is centred; the willow cuttings stand in a small bed a little south-east of it, on the pond's north-west shore. */
export const FROST_SPOT: Point = { x: -704, y: 486 }

/** The cuttings stand in two rows of two, with room for a kin to work on one and not its neighbour. */
export const cuttingAt = (spot: Point, i: number): Point => ({ x: spot.x + 40 + (i % 2) * 34, y: spot.y + 20 + Math.floor(i / 2) * 30 })
export const CUTTINGS: Point[] = [0, 1, 2, 3].map((i) => cuttingAt(FROST_SPOT, i))

/** The three skeps of the hive cluster. */
export const HIVE_SKEPS: Point[] = [
  { x: HIVES.x - 15, y: HIVES.y + 3 },
  { x: HIVES.x + 1, y: HIVES.y - 6 },
  { x: HIVES.x + 16, y: HIVES.y + 4 },
]
/** Three willow saplings, each with a nest, along the east bank. */
export const NEST_TREES: Point[] = [
  { x: 302, y: 354 },
  { x: 314, y: 354 },
  { x: 320, y: 360 },
]

/** The protected thing's centre for an event kind. */
export const SITE: Record<EventKind, Point> = { fire: HIVES, flood: NESTS, frost: cuttingAt(FROST_SPOT, 0) }
/** Where the player's plain words call the place. */
export const PLACE_WORDS: Record<EventKind, string> = { fire: 'the heath', flood: 'Willow Banks', frost: 'Reed Pond' }
/** The moment's centre when the event is brewed at its place (the frost and flood ones are fixed; the fire follows the wind). */
export const FIXED_SPOT: Partial<Record<EventKind, Point>> = { flood: FLOOD_SPOT, frost: FROST_SPOT }

/** Whether a moment centred at `at` is at one of the valley's own places (so it protects that place's things). */
export const atSite = (kind: EventKind, at: Point) => Math.hypot(at.x - SITE[kind].x, at.y - SITE[kind].y) <= 160

/** The frost that lies in the hollow round the cuttings while a hard frost settles: a pale patch, thickest in the middle. */
export const HOAR = { x: FROST_SPOT.x + 40, y: FROST_SPOT.y + 40, rx: 150, ry: 96 }
/** How thick it gets, and the game minutes it takes to go once the frost night is over. */
const HOAR_THICK = 0.6,
  HOAR_GOES = 180
/**
 * How white the ground at `p` is with the hollow's own frost, 0 to 1, at game minute `t`. `on` while the frost night itself
 * is being played. The ground's grip reads it as well as the picture, so the patch that glitters is the patch that slips.
 */
export function hollowHoar(v: Pick<ValleyState, 'brewing' | 'traces'> | undefined, on: boolean, p: Point, t: number): number {
  const night = v?.traces?.find((x) => x.kind === 'frost')
  const left = on || v?.brewing?.kind === 'frost' ? 1 : night && t >= night.t ? Math.max(0, 1 - (t - night.t) / HOAR_GOES) : 0
  const out = Math.hypot((p.x - HOAR.x) / HOAR.rx, (p.y - HOAR.y) / HOAR.ry)
  return HOAR_THICK * left * Math.min(1, Math.max(0, (1 - out) / 0.4))
}

/** The Reed Pond hollow: the low ground round the pond (the ground within about 85 m of the pond), where cold air pools on a still, clear night. */
export const inHollow = (p: Point) => ((p.x + 560) / 275) ** 2 + ((p.y - 640) / 186) ** 2 <= 1
