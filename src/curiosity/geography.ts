// The wider valley: bounds, named places, landmarks and the height of the ground.
// Contract for the Curious Valley phase. Land, specimens, wonders and the map page all read from here.
// Map units: 1 unit = 0.5 m (METRES_PER_UNIT). x grows east, y grows south.
import type { PlaceId, Point } from './types'
import { river } from '../land'

/** Half the map's width and height in units. Four times the old area; the old valley sits in the middle. */
export const BOUNDS = { halfW: 1240, halfH: 936 } as const

/** Where the river begins: the foot of the waterfall. North of this there is no river. */
export const RIVER_HEAD: Point = { x: 110, y: -780 }

export interface PlaceArea extends Point {
  name: string
  /** Half extents of the place's ellipse, in units. */
  rx: number
  ry: number
}

/**
 * Named places. The first match in PLACE_ORDER wins in placeAt, so small places sit before the big
 * ones they lie inside. The six old valley places keep their old extents.
 */
export const PLACES: Record<PlaceId, PlaceArea> = {
  'echo-cave': { name: 'Echo Cave', x: 110, y: -812, rx: 34, ry: 22 },
  waterfall: { name: 'The Waterfall', x: 112, y: -770, rx: 70, ry: 46 },
  'ridge-summit': { name: 'Ridge Summit', x: -260, y: -860, rx: 90, ry: 60 },
  'stepping-stones': { name: 'Stepping Stones', x: 150, y: -560, rx: 60, ry: 30 },
  'old-mill': { name: 'Old Mill', x: 330, y: 570, rx: 110, ry: 90 },
  'reed-pond': { name: 'Reed Pond', x: -560, y: 640, rx: 150, ry: 105 },
  'coast-path': { name: 'Coast Path', x: 420, y: 880, rx: 260, ry: 70 },
  'old-wood': { name: 'Old Wood', x: 760, y: -560, rx: 440, ry: 330 },
  heath: { name: 'Heath and Bog', x: -1010, y: 60, rx: 240, ry: 720 },
  'starfall-ridge': { name: 'Starfall Ridge', x: -260, y: -580, rx: 980, ry: 376 },
  'crystal-grove': { name: 'Crystal Grove', x: -440, y: 130, rx: 200, ry: 330 },
  'willow-banks': { name: 'Willow Banks', x: 430, y: 60, rx: 220, ry: 400 },
  'amber-orchard': { name: 'Amber Orchard', x: -60, y: 330, rx: 260, ry: 140 },
  'sunleaf-meadow': { name: 'Sunleaf Meadow', x: -60, y: 0, rx: 320, ry: 210 },
}
export const PLACE_ORDER: PlaceId[] = [
  'echo-cave',
  'waterfall',
  'ridge-summit',
  'stepping-stones',
  'old-mill',
  'reed-pond',
  'coast-path',
  'old-wood',
  'heath',
  'starfall-ridge',
  'crystal-grove',
  'willow-banks',
  'amber-orchard',
  'sunleaf-meadow',
]
const inside = (p: Point, a: PlaceArea) => ((p.x - a.x) / a.rx) ** 2 + ((p.y - a.y) / a.ry) ** 2 <= 1

/**
 * The named place at a point. Inside the old valley (|x| < 620, |y| < 468) the old rules hold
 * (north of y = -204 is the ridge, west of x = -257 the grove, east of the river the banks, south of
 * y = 182 the orchard, else the meadow) unless a new small place covers the point. Outside it, the
 * nearest place by ellipse distance.
 */
export function placeAt(p: Point): PlaceId {
  for (const id of PLACE_ORDER.slice(0, 7)) if (inside(p, PLACES[id])) return id
  if (Math.abs(p.x) < 620 && Math.abs(p.y) < 468) {
    if (p.y < -204) return 'starfall-ridge'
    if (p.x < -257) return 'crystal-grove'
    if (p.x > river(p.y) + 30) return 'willow-banks'
    if (p.y > 182) return 'amber-orchard'
    return 'sunleaf-meadow'
  }
  let best: PlaceId = 'sunleaf-meadow',
    score = Infinity
  for (const id of PLACE_ORDER) {
    const a = PLACES[id],
      d = Math.hypot((p.x - a.x) / a.rx, (p.y - a.y) / a.ry)
    if (d < score) {
      score = d
      best = id
    }
  }
  return best
}

/** Fixed landmarks the owners share. Specimens put here must not overlap older specimens. */
export const LANDMARKS = {
  summit: { x: -260, y: -860 },
  waterfall: { x: 110, y: -784 },
  plungePool: { x: 110, y: -768 },
  caveMouth: { x: 110, y: -800 },
  steppingStones: { x: 150, y: -560 },
  millWheel: { x: 316, y: 570 },
  /** The mill race leaves the river's east bank at y = 500 and rejoins it at y = 650. */
  millRace: { from: 500, to: 650, offset: 95 },
  pond: { x: -560, y: 640, rx: 105, ry: 66 },
  hollowOak: { x: 700, y: -520 },
  scarredOak: { x: -40, y: 140 },
  lodestone: { x: -470, y: -40 },
  bog: { x: -1020, y: 260, rx: 140, ry: 110 },
} as const

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v))
const smooth = (t: number) => t * t * (3 - 2 * t)

const SUMMIT_HEIGHT = 174
/** Height the river's surface falls at the waterfall, in metres (the brief asks for 15 to 20). */
const FALL_DROP = 16
/** The river's surface height in metres above the meadow, by y. */
function riverLevel(y: number) {
  // Below the falls the river runs at a fixed share of the hill's height beside it, so its valley is
  // deep where the hill is high and shallow where it is low. It runs about 14 degrees steep up there.
  const below = (v: number) => -0.6 + 0.62 * ridgeHeight(river(v), v) - Math.max(0, v + 204) * 0.003
  if (y < RIVER_HEAD.y) return below(RIVER_HEAD.y) + (RIVER_HEAD.y - y) * 0.3 // dry ravine above the falls
  if (y <= -204) return below(y)
  return -1.2 - y * 0.003
}
/** Rock outcrops: a few real crags, each a flat-topped lump with steep sides. [x, y, radius, height]. */
const CRAGS: [number, number, number, number][] = [
  [-520, -560, 44, 15],
  [-60, -690, 40, 13],
  [-430, -780, 36, 12],
  [330, -420, 34, 10],
]
/**
 * The hill: it rises from the foot line at y = -204 to the summit plateau at y = -860. Round the stone
 * ring (centre (-77, -328)) the foot runs further north, so the ring stands on gentle ground and the
 * steep part of the hill is behind it.
 */
function ridgeHeight(x: number, y: number) {
  const foot = -204 - 190 * Math.exp(-(((x + 77) / 150) ** 2))
  const t = clamp((foot - y) / (foot + 860), 0, 1)
  const profile = t
  let h = SUMMIT_HEIGHT * profile * Math.exp(-(((x + 260) / 1200) ** 2))
  for (const [cx, cy, r, ch] of CRAGS) h += ch * Math.exp(-((Math.hypot(x - cx, y - cy) / r) ** 6))
  return h
}

/**
 * Height of the ground in metres above the meadow (the meadow and the old valley floor are within 3 m
 * of 0, so the living almanac's altitude rules keep their meaning). The hill rises north of y = -204 to
 * about 180 m at the summit; the river cuts a valley through it from the waterfall (a 16 m drop into
 * the plunge pool at about 84 m) down to the meadow. South of y = 0 the land falls very gently toward
 * the coast. Slopes stay under 30 degrees (1 unit = 0.5 m) on the hill's main faces; the crags, the
 * ravine walls and the waterfall face are the cliffs.
 * W1 owns tuning this function (see the brief's limits); everyone else only calls it.
 */
export function heightAt(x: number, y: number): number {
  const ground = ridgeHeight(x, y) - Math.max(0, y) * 0.004
  const level = riverLevel(y)
  const across = x - river(y)
  // The valley is a narrow gorge at the falls and opens out downstream.
  const carve = smooth(clamp((y + 980) / 120, 0, 1))
  const scale = 160 + 230 * smooth(clamp((y - (RIVER_HEAD.y - 60)) / 360, 0, 1))
  const open = 1 - Math.exp(-((across / scale) ** 2))
  // The step of the falls is felt only in the channel itself and its rock walls, not across the valley.
  const drop = y < RIVER_HEAD.y ? FALL_DROP * Math.exp(-((across / 55) ** 4)) : 0
  // The valley only cuts down: ground already lower than the river is left alone.
  return ground - carve * (1 - open) * Math.max(0, ground - level) + drop
}
