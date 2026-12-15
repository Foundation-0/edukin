// The valley's individual things, placed without a canvas. Positions come from the old painted scenery
// (src/scenery.ts), but every tree, shrub, rock, flower, fungus and river bank now has a taxon chosen by
// ecology and real numbers: age, height, girth, rings, sample mass, flow speed.
// Pure module: runs under Node.
import {
  bridges,
  home,
  sign,
  halfH,
  halfW,
  river,
  riverWidth,
  trails,
  water,
  wild,
  region,
  blocked,
  type Block,
  type Point,
} from '../land'
import { taxon } from './taxa'
import {
  LATITUDE,
  METRES_PER_UNIT,
  YEAR_DAYS,
  type Living,
  type RegionId,
  type RockId,
  type ShrubId,
  type Sky,
  type Specimen,
  type TaxonId,
  type TreeId,
} from './types'

// ---------- small helpers ----------

// Same xorshift as src/art/pixel.ts, copied so this module never touches the DOM.
function rng(seed: number) {
  let n = seed | 0
  return (max = 1) => {
    n ^= n << 13
    n ^= n >>> 17
    n ^= n << 5
    return ((n >>> 0) / 4294967296) * max
  }
}
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v))
const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
const rad = (d: number) => (d * Math.PI) / 180
const deg = (r: number) => (r * 180) / Math.PI
const round = (v: number, places = 0) => {
  const k = 10 ** places
  return Math.round(v * k) / k
}
const bit31 = (R: () => number) => Math.floor(R() * 2147483647)

// ---------- trails as polylines (pure replacement for ctx.isPointInStroke) ----------

// Samples the absolute M, Q, T and C commands used by `trails` in src/land.ts into short segments.
function sampleTrail(d: string): Point[][] {
  const tokens = d.match(/[MQTC]|-?\d+(?:\.\d+)?/g) ?? []
  const lines: Point[][] = []
  let i = 0,
    cur: Point = { x: 0, y: 0 },
    ctl: Point | null = null,
    line: Point[] = []
  const num = () => Number(tokens[i++])
  const pt = (): Point => ({ x: num(), y: num() })
  const quad = (a: Point, c: Point, b: Point, t: number): Point => ({
    x: (1 - t) ** 2 * a.x + 2 * (1 - t) * t * c.x + t * t * b.x,
    y: (1 - t) ** 2 * a.y + 2 * (1 - t) * t * c.y + t * t * b.y,
  })
  const cubic = (a: Point, c1: Point, c2: Point, b: Point, t: number): Point => {
    const u = 1 - t
    return {
      x: u ** 3 * a.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t ** 3 * b.x,
      y: u ** 3 * a.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t ** 3 * b.y,
    }
  }
  while (i < tokens.length) {
    const cmd = tokens[i++]
    if (cmd === 'M') {
      cur = pt()
      line = [cur]
      lines.push(line)
      ctl = null
    } else if (cmd === 'Q' || cmd === 'T') {
      const c: Point = cmd === 'Q' ? pt() : ctl ? { x: 2 * cur.x - ctl.x, y: 2 * cur.y - ctl.y } : cur
      const end = pt()
      for (let k = 1; k <= 40; k++) line.push(quad(cur, c, end, k / 40))
      cur = end
      ctl = c
    } else if (cmd === 'C') {
      const c1 = pt(),
        c2 = pt(),
        end = pt()
      for (let k = 1; k <= 40; k++) line.push(cubic(cur, c1, c2, end, k / 40))
      cur = end
      ctl = null
    }
  }
  return lines
}
const trailLines = trails.flatMap(sampleTrail)
function segmentDistance(p: Point, a: Point, b: Point) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = dx * dx + dy * dy
  const t = len ? clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / len, 0, 1) : 0
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}
/** Distance in world units from a point to the nearest trail centre line. A trail is 66 units wide. */
export function trailDistance(x: number, y: number) {
  let best = Infinity
  const p = { x, y }
  for (const line of trailLines)
    for (let k = 1; k < line.length; k++) {
      const d = segmentDistance(p, line[k - 1], line[k])
      if (d < best) best = d
    }
  return best
}
export const onTrail = (x: number, y: number, reach = 33) => trailDistance(x, y) <= reach

// ---------- the land: altitude, river, geology ----------

const smooth = (t: number) => t * t * (3 - 2 * t)
/**
 * Metres above the meadow. The meadow is flat (0). Starfall Ridge, north of y = -150, climbs smoothly to
 * about 300 m at the map edge. Simplification: the ridge is a ramp with a little ripple; real hills are
 * lumpier, but the point is the trend of air temperature with height.
 */
export function altitudeAt(where: RegionId, x: number, y: number): number {
  if (where !== 'valley') return 0
  const t = clamp((-y - 150) / 270, 0, 1)
  if (t <= 0) return 0
  return round(clamp(300 * smooth(t) + 10 * t * Math.sin(x / 90), 0, 312), 1)
}

/** Distance in metres from a point to the nearest water, 0 in the river. */
function toWaterMetres(x: number, y: number) {
  let best = Infinity
  for (let v = y - 140; v <= y + 140; v += 2) {
    const across = Math.max(0, Math.abs(x - river(v)) - riverWidth(v))
    best = Math.min(best, Math.hypot(across, y - v))
  }
  return best * METRES_PER_UNIT
}

const slope = (y: number) => (river(y + 2) - river(y - 2)) / 4
/** Signed curvature of the river centre line, per unit. Positive means the bend curls toward +x. */
function curvature(y: number) {
  const h = 6,
    d2 = (river(y + h) - 2 * river(y) + river(y - h)) / (h * h)
  return d2 / (1 + slope(y) ** 2) ** 1.5
}
const STRAIGHT = 0.004
/**
 * The bank on the side `side` (+1 east, -1 west). The centre of a bend lies on the side the river curls
 * toward, so that bank is the inside of the bend.
 */
function bankKind(y: number, side: 1 | -1): 'inner' | 'outer' | 'straight' {
  const c = curvature(y)
  if (Math.abs(c) < STRAIGHT) return 'straight'
  return side * c > 0 ? 'inner' : 'outer'
}

function rockAt(x: number, y: number, u: number): RockId {
  const where = region({ x, y })
  if (where === 'Starfall Ridge') return 'granite'
  // The grove lies against the granite ridge: heat from the granite baked limestone into marble and mud into slate.
  if (where === 'Crystal Grove') return u < 0.4 ? 'marble' : u < 0.75 ? 'slate' : 'quartz'
  if (y > 320) return 'basalt'
  if (x > river(y) - 110) return 'limestone'
  return 'sandstone'
}

// ---------- the standing stones ----------

const STONE_CENTRE = { x: -77, y: -328 }
const STONE_RADIUS = 60
/** Azimuth of sunrise (east side, H negative) for a declination, from the almanac formulas at 45 degrees north. */
function sunriseAzimuth(dec: number) {
  const lat = rad(LATITUDE),
    d = rad(dec)
  const H = -Math.acos(-Math.tan(lat) * Math.tan(d))
  return (180 + deg(Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(lat) - Math.tan(d) * Math.cos(lat)))) % 360
}
const OBLIQUITY = 23.44
export const JUNE_SUNRISE = round(sunriseAzimuth(OBLIQUITY), 2)
export const DECEMBER_SUNRISE = round(sunriseAzimuth(-OBLIQUITY), 2)
export const EQUINOX_SUNRISE = round(sunriseAzimuth(0), 2)
export interface MarkedStone {
  id: string
  /** Degrees clockwise from north, seen from the centre stone. */
  azimuth: number
  name: string
}
const markedPlan: [number, string][] = [
  [0, 'North stone'],
  [JUNE_SUNRISE, 'Midsummer sunrise stone'],
  [EQUINOX_SUNRISE, 'Equinox sunrise stone'],
  [DECEMBER_SUNRISE, 'Midwinter sunrise stone'],
  [180, 'South stone'],
  [round(360 - DECEMBER_SUNRISE, 2), 'Midwinter sunset stone'],
  [round(360 - EQUINOX_SUNRISE, 2), 'Equinox sunset stone'],
  [round(360 - JUNE_SUNRISE, 2), 'Midsummer sunset stone'],
]

// ---------- fruit and flower calendar ----------

const inRange = (d: number, [a, b]: [number, number]) => (a <= b ? d >= a && d <= b : d >= a || d <= b)
// Apples are a tree, so the taxon file gives them no flower or fruit days. One typical cultivar in a cool
// climate: blossom late April to mid May, fruit ripe in September and early October.
const APPLE_FLOWER: [number, number] = [110, 140]
const APPLE_RIPE: [number, number] = [250, 300]
// Fungus seasons are not in the taxon traits either. Fly agaric fruits from late summer into November;
// a birch polypore's tough, leathery bracket lasts all year (Kent Wildlife Trust: January to December), so
// the bracket and the fallen limb it grows on are always there to find.
const FUNGUS_SEASON: Partial<Record<TaxonId, [number, number]>> = {
  flyagaric: [230, 320],
  bracket: [0, YEAR_DAYS - 1],
}

function flowerRange(s: Specimen): [number, number] | null {
  if (s.taxon === 'apple') return APPLE_FLOWER
  const t = taxon(s.taxon)
  return t.shrub?.flowers ?? t.flower?.flowers ?? null
}
function ripeRange(s: Specimen): [number, number] | null {
  if (s.taxon === 'apple') return APPLE_RIPE
  return taxon(s.taxon).shrub?.fruit ?? null
}

export type FruitState = 'bare' | 'flower' | 'unripe' | 'ripe' | 'picked'

export function inFlower(s: Specimen, dayOfYear: number): boolean {
  const r = flowerRange(s)
  return r !== null && inRange(dayOfYear, r)
}

/** True when this taxon's pollen travels by wind, so its flowers offer insects no nectar. */
export function windPollinated(s: Specimen): boolean {
  return taxon(s.taxon).shrub?.pollination === 'wind'
}

/**
 * `pickedDay` is the whole-day number (`sky.day`) when the fruit was picked and `today` the whole-day number
 * now. Fruit stays "picked" until the ripe season ends. When `today` is left out, `pickedDay` is read as a
 * day of the year instead.
 */
export function fruitState(s: Specimen, dayOfYear: number, pickedDay?: number, today?: number): FruitState {
  const ripe = ripeRange(s),
    flower = flowerRange(s)
  if (ripe && inRange(dayOfYear, ripe)) {
    if (pickedDay !== undefined) {
      const sinceStart = (dayOfYear - ripe[0] + YEAR_DAYS) % YEAR_DAYS
      const pickedThisSeason =
        today !== undefined
          ? pickedDay >= today - sinceStart && pickedDay <= today
          : inRange(pickedDay, ripe) && (pickedDay - ripe[0] + YEAR_DAYS) % YEAR_DAYS <= sinceStart
      if (pickedThisSeason) return 'picked'
    }
    return 'ripe'
  }
  // Fruit sets about ten days after blossom opens and swells until it ripens. For bramble, bilberry and
  // dogrose, blossom lasts right up to the ripe season, so there the forming fruit wins over the flower
  // calendar; for hazel and apple the blossom is over before the fruit is there to look at.
  let unripe = false
  if (ripe && flower) {
    const from = (flower[0] + 10) % YEAR_DAYS,
      to = (ripe[0] + YEAR_DAYS - 1) % YEAR_DAYS
    unripe = (to - from + YEAR_DAYS) % YEAR_DAYS < 240 && inRange(dayOfYear, [from, to])
    if (unripe && inRange(to, flower)) return 'unripe'
  }
  if (flower && inRange(dayOfYear, flower)) return 'flower'
  if (unripe) return 'unripe'
  return 'bare'
}

/** Fungi show fruit bodies only in their season and when the soil is damp enough. Others never "fruit". */
export function fruiting(s: Specimen, moisture: number, dayOfYear: number): boolean {
  const season = FUNGUS_SEASON[s.taxon]
  const f = taxon(s.taxon).fungus
  return !!season && !!f && inRange(dayOfYear, season) && moisture >= f.moisture
}

/** Ripe fruits to count on a shrub today: zero outside the ripe season, thin at its ends, fullest in the middle. */
export function ripeCount(s: Specimen, dayOfYear: number): number {
  const ripe = s.kind === 'shrub' ? ripeRange(s) : null
  if (!ripe || !inRange(dayOfYear, ripe)) return 0
  const len = ((ripe[1] - ripe[0] + YEAR_DAYS) % YEAR_DAYS) + 1,
    at = ((dayOfYear - ripe[0] + YEAR_DAYS) % YEAR_DAYS) + 0.5
  const bump = Math.sin((Math.PI * at) / len) ** 0.5
  const R = rng(s.seed ^ 0x5bd1e995)
  const full = 6 + Math.floor(R(8)) + Math.round(4 * (s.scale - 0.7))
  return Math.max(1, Math.round(full * bump))
}

/**
 * Pollinator visits to a flower patch in 30 seconds. Bees and hoverflies fly in daylight, need warmth (from
 * about 8 C, fully active near 26 C) and direct or bright light, and stay home in rain or a strong wind.
 * Larger patches draw more visitors. No random noise: the same patch, sky and temperature always agree.
 */
export function visitorsIn30s(s: Specimen, sky: Sky, temperature: number): number {
  // Wind-pollinated shrubs (hazel catkins) offer no nectar, so insects do not visit them for pollen.
  if (!s.patch || windPollinated(s) || !inFlower(s, sky.dayOfYear) || !sky.daylight) return 0
  const w = sky.weather
  const light = sky.sunny
    ? 1
    : w.fog || w.state === 'rain' || w.state === 'storm'
      ? 0
      : w.state === 'overcast'
        ? 0.35
        : 0.5
  const warm = clamp((temperature - 8) / 18, 0, 1)
  const wind = w.windSpeed > 8 ? 0.5 : 1
  const most = Math.min(16, 6 + s.patch.count * 0.5)
  return Math.round(most * warm * light * wind)
}

// ---------- rings: the valley's shared history ----------

const DRY = [4, 11, 12, 23, 37]
/**
 * Years before the present that were dry everywhere in the valley. Year 1 is the ring just under the bark;
 * a tree of age N has rings for years N (oldest) down to 1 (newest).
 */
export const dryYears = () => [...DRY]

const ringCache = new Map<string, number[]>()
/**
 * Ring widths in mm, oldest first, one per year of age. Young rings are wide and old ones narrow; a dry year
 * gives about 45 percent of a normal ring in every tree; other years wobble a little per tree. Together the
 * rings add up to the trunk's radius (girth / 2 pi), so the tape and the core agree. Simplification: bark
 * thickness is ignored and rings are circular.
 */
export function ringsOf(s: Specimen): number[] {
  if (!s.tree) return []
  const hit = ringCache.get(s.id)
  if (hit) return hit
  const { age, girth } = s.tree,
    R = rng(s.seed ^ 0x2545f491)
  const raw = Array.from({ length: age }, (_, i) => {
    const yearsAgo = age - i
    const young = 0.35 + 1.65 * Math.exp(-(i + 1) / 18)
    const dry = DRY.includes(yearsAgo) ? 0.45 * (0.93 + 0.14 * R()) : 1
    return young * dry * (0.9 + 0.2 * R())
  })
  const total = raw.reduce((a, b) => a + b, 0),
    radius = (girth / (2 * Math.PI)) * 10
  const out = raw.map((w) => round((w * radius) / total, 2))
  ringCache.set(s.id, out)
  return out
}

// ---------- placement ----------

type Spot = { kind: 'tree' | 'shrub' | 'rock'; x: number; y: number; s: number }

const canopies: [number, number, number][] = [
  [-285, -78, 1.1],
  [-252, -110, 1.2],
  [-217, -130, 1.03],
  [-166, -149, 1.1],
  [-112, -138, 1.12],
  [-67, -122, 0.98],
  [-36, -154, 1.22],
  [-231, -53, 1.05],
  [-280, -34, 0.95],
  [-80, -102, 0.88],
  [68, -141, 1.18],
  [113, -122, 0.95],
  [142, -157, 1.06],
  [255, -133, 0.96],
  [297, -98, 1.2],
  [233, -88, 0.98],
  [274, -60, 1.05],
  [289, -29, 0.92],
  [-278, 75, 1.04],
  [-240, 105, 1.13],
  [-285, 134, 1.06],
  [-189, 145, 1.16],
  [-245, 159, 1.05],
  [-151, 167, 0.97],
  [-100, 192, 1.04],
  [-269, 212, 1.2],
  [-210, 195, 0.92],
  [-161, 218, 1.04],
  [-82, 222, 1.03],
  [65, 190, 1.05],
  [123, 203, 1.03],
  [286, 107, 1.18],
  [255, 141, 1.04],
  [306, 170, 0.96],
  [222, 172, 1.15],
  [272, 203, 1.09],
]
const bushes: [number, number, number][] = [
  [-261, -37, 1],
  [-220, -40, 0.8],
  [-87, -59, 0.9],
  [-76, -65, 0.78],
  [-48, -105, 1.04],
  [-30, -115, 0.9],
  [42, -119, 0.92],
  [113, -103, 0.86],
  [127, -87, 0.75],
  [267, -30, 1],
  [248, -34, 0.8],
  [-213, 57, 0.91],
  [-186, 70, 1.1],
  [-165, 91, 1.1],
  [-143, 105, 0.86],
  [-92, 150, 1.21],
  [-71, 163, 0.73],
  [116, 147, 1],
  [104, 153, 0.85],
  [78, 165, 0.94],
  [242, 108, 0.97],
  [276, 69, 0.9],
]
const boulders: [number, number, number][] = [
  [-210, 40, 0.8],
  [-185, 54, 0.5],
  [-63, -92, 0.6],
  [99, -110, 0.57],
  [136, 42, 0.46],
  [233, -47, 0.8],
  [-71, 131, 0.68],
  [64, 146, 0.82],
  [244, 76, 1.05],
  [-106, -58, 0.53],
  [-412, -155, 1.4],
  [-331, -132, 1],
]
const fences: [number, number, number][] = [
  [-247, -28, 3],
  [-117, -37, 3],
  [242, -16, 4],
]

function scatter(): Spot[] {
  // Same random stream and the same draws, in the same order, as the old painter, so the positions match.
  const R = rng(768),
    rand = (n: number) => Math.floor(R(n))
  const spots: Spot[] = []
  const clear = (x: number, y: number) =>
    !onTrail(x, y) &&
    !water(x, y) &&
    !water(x - 22, y) &&
    !water(x + 22, y) &&
    wild.every((p) => dist(p, { x, y }) > 53)
  const canopy = (x: number, y: number, s: number) => {
    rand(3) // foliage style, now decided by ecology
    rand(7) // which sprite of the style
    spots.push({ kind: 'tree', x, y, s })
  }
  const bush = (x: number, y: number, s = 1) => {
    if (!(y < -218 || y > 215)) rand(3)
    rand(4)
    spots.push({ kind: 'shrub', x, y, s })
  }
  const rock = (x: number, y: number, s: number) => spots.push({ kind: 'rock', x, y, s })
  for (let iy = -halfH + 2; iy < halfH + 80; iy += 36) {
    for (let ix = -halfW; ix < halfW + 10; ix += 46) {
      const x = ix + rand(24),
        y = iy + rand(18)
      if (Math.abs(x) < 305 && y > -175 && y < 222) continue
      if (!clear(x, y)) continue
      const edge = Math.abs(x) > halfW - 83 || Math.abs(y) > halfH - 65
      const thicket = Math.sin(x / 70 + y / 32) + Math.sin(y / 53 - x / 70) > -0.2
      if (edge || (thicket && rand(5) > 0)) canopy(x, y, 0.78 + R(0.42))
      else if (x < -240 && rand(2) === 0) rock(x, y, 0.8 + R(0.55))
      else if (rand(4) === 0) bush(x, y)
      else if (rand(6) === 1) rock(x, y, 0.5 + R(0.52))
    }
  }
  for (const [x, y, s] of canopies) canopy(x, y, s)
  for (const [x, y, s] of bushes) bush(x, y, s)
  for (const [x, y, s] of boulders) rock(x, y, s)
  // The ring takes the ground around the centre stone, and nothing stands in the river channel.
  return spots.filter((p) => dist(p, STONE_CENTRE) > STONE_RADIUS + 18 && !water(p.x, p.y))
}

type Draft = {
  kind: Specimen['kind']
  taxon: TaxonId
  x: number
  y: number
  scale: number
  block?: Specimen['block']
  tree?: Specimen['tree']
  rock?: Specimen['rock']
  water?: Specimen['water']
  patch?: Specimen['patch']
  structure?: Specimen['structure']
}

/**
 * Height of each tree picture in drawing units at scale 1 (the trimmed sprite in src/art/specimens.ts). The
 * drawn height of every tree is one straight line of its measured height, whatever the species, so a 5.6 m
 * apple is drawn clearly smaller than a 15 m oak and their map shadows differ the same way.
 */
const SPRITE_HEIGHT: Record<TreeId, number> = {
  apple: 75,
  willow: 94,
  oak: 101,
  alder: 103,
  birch: 109,
  pine: 115,
  spruce: 130,
}
/** Drawn height in units: 24 + 2.7 per metre, so 3.4 m is about 33 units and 40 m about 132. */
export const treeDrawnHeight = (heightMetres: number) => 24 + 2.7 * heightMetres
export function treeScale(id: TreeId, heightMetres: number): number {
  return round(clamp(treeDrawnHeight(heightMetres) / SPRITE_HEIGHT[id], 0.3, 1.2), 3)
}

function build(): Specimen[] {
  const drafts: Draft[] = []
  const R = rng(4242)
  const seeds = rng(99173)
  const spots = scatter()
  // A tree's crown must not hide a wild creature: nothing within a crown's width, up to its height above.
  const hidesWild = (p: Point) =>
    wild.some((w) => Math.abs(p.x - w.x) < 45 && p.y - w.y > 0 && p.y - w.y < 110)
  for (let i = spots.length - 1; i >= 0; i--)
    if (spots[i].kind === 'tree' && hidesWild(spots[i])) spots.splice(i, 1)
  const boxes = () => drafts.flatMap((d) => (d.block ? [boxOf(d)] : []))
  const boxOf = (d: Draft): Block => ({
    x: d.x,
    y: d.y + d.block!.dy,
    rx: d.block!.rx,
    ry: d.block!.ry,
  })
  const fenceSpots = fences.map(([x, y, n]) => ({ x: x + (17 * n) / 2, y }))
  const clearGround = (x: number, y: number, gap: number) =>
    !onTrail(x, y, 40) &&
    !water(x, y) &&
    !water(x - 22, y) &&
    !water(x + 22, y) &&
    wild.every((p) => dist(p, { x, y }) > 53) &&
    dist({ x, y }, STONE_CENTRE) > STONE_RADIUS + 22 &&
    dist({ x, y }, home) > 70 &&
    spots.every((p) => dist(p, { x, y }) > gap)
  // A few extra outcrops and bushes so every rock and shrub of the geology and ecology has examples to find.
  const extras = (kind: Spot['kind'], n: number, pick: () => Point, scale: () => number, gap = 40) => {
    for (let tries = 0, got = 0; got < n && tries < 600; tries++) {
      const p = pick()
      if (!clearGround(p.x, p.y, gap) || blocked(p.x, p.y, [])) continue
      if (kind === 'tree' && hidesWild(p)) continue
      spots.push({ kind, x: Math.round(p.x), y: Math.round(p.y), s: scale() })
      got++
    }
  }
  const X = rng(31337)
  const between = (a: number, b: number) => a + X(b - a)
  extras(
    'rock',
    5,
    () => ({ x: between(-330, 330), y: between(335, 405) }),
    () => 0.6 + X(0.45),
  ) // basalt
  extras(
    'rock',
    4,
    () => {
      const y = between(-150, 160)
      return { x: river(y) + (X() < 0.5 ? -1 : 1) * between(50, 110), y }
    },
    () => 0.55 + X(0.5),
  ) // limestone beside the river
  extras(
    'rock',
    6,
    () => ({ x: between(-470, -275), y: between(-190, 190) }),
    () => 0.6 + X(0.6),
  ) // grove
  extras(
    'rock',
    5,
    () => ({ x: between(-300, 300), y: between(-400, -230) }),
    () => 0.6 + X(0.6),
  ) // ridge granite
  extras(
    'rock',
    4,
    () => ({ x: between(-250, 40), y: between(-150, 270) }),
    () => 0.6 + X(0.5),
  ) // sandstone
  // A few more riverside trees, so the wet-ground species have a bank to line.
  extras(
    'tree',
    8,
    () => {
      const y = between(-170, 240)
      return { x: river(y) + (X() < 0.5 ? -1 : 1) * (riverWidth(y) + between(14, 60)), y }
    },
    () => 1,
    26,
  )
  extras(
    'shrub',
    6,
    () => ({ x: between(-300, 300), y: between(-400, -215) }),
    () => 0.75 + X(0.35),
    30,
  ) // bilberry

  const treeSpots = spots.filter((p) => p.kind === 'tree')
  const density = (p: Point) => treeSpots.filter((q) => q !== p && dist(p, q) < 70).length

  // ----- trees -----
  const pickTree = (p: Spot, toWater: number, u: number): TreeId => {
    const where = region(p)
    if (where === 'Starfall Ridge') return u < 0.55 ? 'pine' : 'spruce'
    if (where === 'Amber Orchard' && p.y < 395) return u < 0.8 ? 'apple' : 'oak'
    if (toWater <= 45) {
      if (toWater <= 15) return u < 0.65 ? 'willow' : 'alder'
      if (u < 0.2) return 'willow'
      if (u < 0.6) return 'alder'
    }
    const edge = density(p) <= 2
    return R() < (edge ? 0.6 : 0.2) ? 'birch' : 'oak'
  }
  for (const p of treeSpots) {
    const toWater = toWaterMetres(p.x, p.y)
    const id = pickTree(p, toWater, R())
    const tr = taxon(id).tree!
    const age = Math.max(
      5,
      Math.round(tr.maxAge * (id === 'apple' ? 0.15 + 0.45 * R() : 0.08 + 0.55 * R() ** 2)),
    )
    const grown = tr.maxHeight * (1 - Math.exp(-tr.k * age)) * (0.96 + 0.08 * R())
    const height = round(Math.min(tr.maxHeight, grown), 1)
    const girth = Math.max(4, Math.round(tr.girthRate * age * (0.85 + 0.3 * R())))
    const scale = treeScale(id, height)
    drafts.push({
      kind: 'tree',
      taxon: id,
      x: p.x,
      y: p.y,
      scale,
      block: { rx: round(13 * scale, 2), ry: round(10 * scale, 2), dy: -8 },
      tree: { age, height, girth, toWater: round(toWater, 1) },
    })
  }

  // ----- shrubs -----
  const near = (p: Point, list: Point[], r: number) => list.some((q) => dist(p, q) < r)
  for (const p of spots.filter((q) => q.kind === 'shrub')) {
    const where = region(p)
    let id: ShrubId
    if (where === 'Starfall Ridge') id = 'bilberry'
    else if (near(p, [...fenceSpots, home], 75)) id = R() < 0.8 ? 'dogrose' : 'bramble'
    else if (where === 'Amber Orchard' || density(p) >= 3) id = R() < 0.6 ? 'hazel' : 'bramble'
    else id = 'bramble'
    drafts.push({
      kind: 'shrub',
      taxon: id,
      x: p.x,
      y: p.y,
      scale: round(p.s, 2),
      block: { rx: round(12 * p.s, 2), ry: round(5 * p.s, 2), dy: -4 },
      patch: { count: 1, shaded: density(p) >= 3 },
    })
  }

  // ----- rocks -----
  for (const p of spots.filter((q) => q.kind === 'rock')) {
    const id = rockAt(p.x, p.y, R())
    const t = taxon(id).rock!
    const volume = Math.round(70 + 130 * R())
    drafts.push({
      kind: 'rock',
      taxon: id,
      x: p.x,
      y: p.y,
      scale: round(p.s, 2),
      block: { rx: round(16 * p.s, 2), ry: round(8 * p.s, 2), dy: -5 },
      rock: {
        sampleVolume: volume,
        sampleMass: Math.round(volume * t.density),
        lichen: round(
          id === 'basalt' || id === 'quartz' || id === 'marble' ? 0.15 * R() : 0.7 * R() ** 1.5,
          2,
        ),
        hasFossil: t.fossils && R() < (id === 'limestone' ? 0.6 : 0.25),
      },
    })
  }

  // ----- structures -----
  const putStructure = (
    id: TaxonId,
    x: number,
    y: number,
    height: number,
    material: NonNullable<Specimen['structure']>['material'],
    block?: Specimen['block'],
    scale = 1,
    patch?: Specimen['patch'],
  ) =>
    drafts.push({ kind: 'structure', taxon: id, x, y, scale, block, structure: { height, material }, patch })
  putStructure('cottage', home.x, home.y, 6, 'brick and tile', { rx: 52, ry: 29, dy: -28 })
  putStructure('signpost', sign.x, sign.y, 1.8, 'pine planks', { rx: 5, ry: 4, dy: -3 })
  // Fence length in 17 unit bays is kept in `patch.count`, and in the block width.
  for (const [x, y, n] of fences)
    putStructure(
      'fence',
      x + (17 * n) / 2,
      y,
      1.1,
      'oak timber',
      { rx: (17 * n) / 2 + 3, ry: 5, dy: -3 },
      1,
      {
        count: n,
        shaded: false,
      },
    )
  for (const y of bridges) putStructure('bridge', Math.round(river(y)), y, 1, 'oak timber')

  // The ring: a low centre stone to look from (you can step over it) and eight tall stones around it, each
  // exactly on a line the Sun follows on a key day, so the lines are real azimuths from the centre.
  putStructure('standingstone', STONE_CENTRE.x, STONE_CENTRE.y, 1, 'granite', undefined, 0.6)
  const SR = rng(777)
  for (const [az] of markedPlan) {
    const x = round(STONE_CENTRE.x + Math.sin(rad(az)) * STONE_RADIUS, 2),
      y = round(STONE_CENTRE.y - Math.cos(rad(az)) * STONE_RADIUS, 2)
    const height = round(2 + 1.2 * SR(), 1),
      scale = round(0.9 + 0.13 * (height - 2.5), 2)
    putStructure(
      'standingstone',
      x,
      y,
      height,
      'granite',
      { rx: round(16 * scale, 2), ry: round(8 * scale, 2), dy: -5 },
      scale,
    )
  }

  // ----- fungi, tied to their partner trees -----
  const trees = drafts.filter((d) => d.kind === 'tree')
  const partners = taxon('flyagaric').fungus!.partners
  for (const t of trees) {
    if (partners.includes(t.taxon as TreeId) && R() < 0.2) {
      const a = R(Math.PI * 2),
        d = 9 + R(11)
      const x = Math.round(t.x + Math.cos(a) * d),
        y = Math.round(t.y + Math.sin(a) * d * 0.6)
      if (!water(x, y))
        drafts.push({
          kind: 'fungus',
          taxon: 'flyagaric',
          x,
          y,
          scale: 1,
          patch: { count: 1 + Math.floor(R(5)), shaded: true },
        })
    }
    // Birch polypore grows only on birch, and only on old or dying wood.
    const old = t.tree!.age >= 0.5 * taxon(t.taxon).tree!.maxAge
    if (taxon('bracket').fungus!.partners.includes(t.taxon as TreeId) && old && R() < 0.8)
      drafts.push({
        kind: 'fungus',
        taxon: 'bracket',
        x: t.x + 3,
        y: t.y + 1,
        scale: 1,
        patch: { count: 1 + Math.floor(R(3)), shaded: true },
      })
  }

  // ----- flower patches -----
  const blockBoxes = boxes()
  const treeDrafts = trees
  const patches: Point[] = []
  const FR = rng(5150)
  for (let gy = -250; gy < halfH - 60; gy += 30) {
    for (let gx = -halfW + 60; gx < halfW - 60; gx += 30) {
      const x = gx + Math.floor(FR(22)),
        y = gy + Math.floor(FR(22))
      const roll = FR(),
        pick = FR()
      if (water(x, y) || water(x - 20, y) || water(x + 20, y) || onTrail(x, y, 24)) continue
      if (
        blocked(x, y, blockBoxes) ||
        blockBoxes.some((b) => Math.abs(x - b.x) < b.rx + 8 && Math.abs(y - b.y) < b.ry + 8)
      )
        continue
      if (patches.some((p) => dist(p, { x, y }) < 38) || wild.some((p) => dist(p, { x, y }) < 20)) continue
      const nearest = Math.min(...treeDrafts.map((t) => dist(t, { x, y })))
      const crowd = treeDrafts.filter((t) => dist(t, { x, y }) < 90).length
      let id: TaxonId | null = null
      if (nearest > 50) id = roll < 0.6 ? (pick < 0.4 ? 'clover' : pick < 0.7 ? 'dandelion' : 'daisy') : null
      else if (nearest > 24 && nearest < 46 && crowd >= 2) id = roll < 0.5 ? 'foxglove' : null
      if (!id) continue
      const shaded = treeDrafts.some((t) => dist(t, { x, y }) < 26 * t.scale)
      patches.push({ x, y })
      drafts.push({
        kind: 'flower',
        taxon: id,
        x,
        y,
        scale: 1,
        patch: { count: id === 'foxglove' ? 3 + Math.floor(FR(5)) : 6 + Math.floor(FR(14)), shaded },
      })
    }
  }
  // Water lilies float on the slow inside of tight bends, away from bridges, never on a straighter reach.
  const LILY_CURVE = 0.012
  const LR = rng(8800)
  for (let y = -400; y <= 400; y += 26) {
    if (bridges.some((b) => Math.abs(b - y) < 40)) continue
    const side = curvature(y) > 0 ? 1 : -1
    if (bankKind(y, side) !== 'inner' || Math.abs(curvature(y)) < LILY_CURVE || LR() < 0.35) continue
    const x = Math.round(river(y) + side * (riverWidth(y) - 8))
    if (patches.some((p) => dist(p, { x, y }) < 30)) continue
    patches.push({ x, y })
    drafts.push({
      kind: 'flower',
      taxon: 'waterlily',
      x,
      y,
      scale: 1,
      patch: { count: 3 + Math.floor(LR(7)), shaded: false },
    })
  }

  // ----- the river: a specimen on each bank about every 70 units -----
  const WR = rng(2024)
  const walls = boxes()
  const reachable = (x: number, y: number) => !blocked(x, y, walls)
  const bankSpot = (y: number, side: 1 | -1): Point | null => {
    for (const dy of [0, -10, 10, -20, 20, -30, 30]) {
      for (const out of [8, 12, 16]) {
        const v = y + dy
        if (bridges.some((b) => Math.abs(b - v) < 34)) continue
        const x = Math.round(river(v) + side * (riverWidth(v) + out))
        if (reachable(x, v)) return { x, y: v }
      }
    }
    return null
  }
  const rows: Draft[][] = []
  for (let y = -400; y <= 400; y += 70) {
    const jitter = Math.round(WR(16)) - 8
    const row: Draft[] = []
    for (const side of [-1, 1] as const) {
      const p = bankSpot(y + jitter, side)
      if (!p) continue
      const bank = bankKind(p.y, side)
      const speed = bank === 'outer' ? 0.8 : bank === 'inner' ? 0.4 : 0.6
      row.push({
        kind: 'water',
        taxon: 'river',
        x: p.x,
        y: p.y,
        scale: 1,
        water: {
          width: round(riverWidth(p.y), 1),
          depth: round(clamp(0.9 + 25 * Math.abs(curvature(p.y)), 0.9, 1.8), 1),
          bank,
          baseSpeed: round(speed + (WR() - 0.5) * 0.06, 2),
        },
      })
    }
    rows.push(row)
    drafts.push(...row)
  }

  // ----- ids and seeds -----
  const counters: Record<string, number> = {}
  const out: Specimen[] = drafts.map((d) => {
    const n = (counters[d.kind] = (counters[d.kind] ?? 0) + 1)
    const s: Specimen = {
      id: `valley:${d.kind}:${n}`,
      region: 'valley',
      kind: d.kind,
      taxon: d.taxon,
      x: d.x,
      y: d.y,
      altitude: altitudeAt('valley', d.x, d.y),
      seed: bit31(seeds),
      scale: d.scale,
    }
    if (d.block) s.block = d.block
    if (d.tree) s.tree = d.tree
    if (d.rock) s.rock = d.rock
    if (d.water) s.water = d.water
    if (d.patch) s.patch = d.patch
    if (d.structure) s.structure = d.structure
    return s
  })
  // Pair the two banks of each bend: same row, one inner and one outer.
  const made = new Map(drafts.map((d, i) => [d, out[i]]))
  for (const [a, b] of rows.filter((r) => r.length === 2)) {
    if (a.water!.bank !== 'straight' && b.water!.bank !== 'straight' && a.water!.bank !== b.water!.bank) {
      made.get(a)!.water!.pair = made.get(b)!.id
      made.get(b)!.water!.pair = made.get(a)!.id
    }
  }
  return out
}

let cache: Specimen[] | null = null
let byId: Map<string, Specimen> | null = null
function valley() {
  if (!cache) {
    cache = build()
    byId = new Map(cache.map((s) => [s.id, s]))
  }
  return cache
}

/** All specimens of a region, memoised and deterministic. The shore comes in stage 3. */
export function specimensOf(where: RegionId): Specimen[] {
  return where === 'valley' ? valley() : []
}
export function specimen(id: string): Specimen | undefined {
  valley()
  return byId!.get(id)
}
/** Collision boxes of a region's specimens, in the shape `Trails` takes. */
export function specimenBlocks(where: RegionId): Block[] {
  return specimensOf(where).flatMap((s) =>
    s.block ? [{ x: s.x, y: s.y + s.block.dy, rx: s.block.rx, ry: s.block.ry }] : [],
  )
}

export interface StoneRing {
  centre: Specimen
  stones: (MarkedStone & { specimen: Specimen })[]
  /** Sunrise azimuths at 45 degrees north, Sun at elevation 0, from the almanac formulas. */
  june: number
  december: number
  equinox: number
}
/** The standing stones and the azimuth each one marks, for `stone-sight`. */
export function stoneRing(): StoneRing {
  const all = specimensOf('valley').filter((s) => s.taxon === 'standingstone')
  const [centre, ...outer] = all
  return {
    centre,
    stones: outer.map((s, i) => ({
      id: s.id,
      azimuth: markedPlan[i][0],
      name: markedPlan[i][1],
      specimen: s,
    })),
    june: JUNE_SUNRISE,
    december: DECEMBER_SUNRISE,
    equinox: EQUINOX_SUNRISE,
  }
}

/**
 * What the game calls a specimen. Living things and rocks are "Unidentified" until the player has worked
 * out their kind. The river and the built things are plain to see. The standing stones get their names once
 * the player has found what they mark.
 */
export function specimenName(living: Living, s: Specimen): string {
  const t = taxon(s.taxon)
  if (s.kind === 'structure' || s.kind === 'water') {
    if (s.taxon === 'standingstone' && living.patterns.includes('stone-calendar'))
      return stoneRing().stones.find((m) => m.id === s.id)?.name ?? t.common
    return t.common
  }
  return living.known.includes(s.taxon) ? t.common : t.unknown
}
