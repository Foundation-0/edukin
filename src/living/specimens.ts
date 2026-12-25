// The valley's individual things, placed without a canvas. Each tree, shrub, rock, flower, fungus and river bank
// has its row in specimen-table.ts: a number that is its own for ever, a kind, a place and real sizes. This file
// reads the rows and works out what follows from them: rings, fruit, visitors, height above the meadow.
// Pure module: runs under Node.
import { LANDMARKS, PLACES, heightAt } from '../curiosity/geography'
import { POOL, RACE_HALF, raceCentre, river, riverWidth, trails, type Block, type Point } from '../land'
import { SPECIMEN_TABLE } from './specimen-table'
import { taxon } from './taxa'
import {
  LATITUDE,
  METRES_PER_UNIT,
  YEAR_DAYS,
  type Living,
  type RegionId,
  type Sky,
  type Specimen,
  type SpecimenKind,
  type StructureData,
  type TaxonId,
  type TreeId,
  type WaterData,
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
const rad = (d: number) => (d * Math.PI) / 180
const deg = (r: number) => (r * 180) / Math.PI
const round = (v: number, places = 0) => {
  const k = 10 ** places
  return Math.round(v * k) / k
}

// ---------- trails as polylines (pure replacement for ctx.isPointInStroke) ----------

// Samples the absolute M, L, Q, T and C commands used by `trails` in src/land.ts into short segments.
function sampleTrail(d: string): Point[][] {
  const tokens = d.match(/[MLQTC]|-?\d+(?:\.\d+)?/g) ?? []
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
    } else if (cmd === 'L') {
      // The straight legs of the wider valley's smoothed paths. Cut into short pieces so far-off ones are skipped.
      const end = pt()
      for (let k = 1; k <= 20; k++) line.push({ x: cur.x + ((end.x - cur.x) * k) / 20, y: cur.y + ((end.y - cur.y) * k) / 20 })
      cur = end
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
/** Trail centre lines cut into runs of 8 segments, each with a bounding box, so far-off runs are skipped. */
const trailRuns = trailLines.flatMap((line) => {
  const runs: { pts: Point[]; x0: number; x1: number; y0: number; y1: number }[] = []
  for (let k = 0; k < line.length - 1; k += 8) {
    const pts = line.slice(k, Math.min(line.length, k + 9))
    const xs = pts.map((p) => p.x),
      ys = pts.map((p) => p.y)
    runs.push({ pts, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) })
  }
  return runs
})
/** Distance in world units from a point to the nearest trail centre line. A trail is 66 units wide. */
export function trailDistance(x: number, y: number, within = Infinity) {
  let best = Infinity
  const p = { x, y }
  for (const run of trailRuns) {
    const reach = Math.min(best, within)
    if (x < run.x0 - reach || x > run.x1 + reach || y < run.y0 - reach || y > run.y1 + reach) continue
    for (let k = 1; k < run.pts.length; k++) {
      const d = segmentDistance(p, run.pts[k - 1], run.pts[k])
      if (d < best) best = d
    }
  }
  return best
}
export const onTrail = (x: number, y: number, reach = 33) => trailDistance(x, y, reach) <= reach

// ---------- the land: altitude, river, geology ----------

/**
 * Metres above the meadow, from the wider valley's height model (src/curiosity/geography.ts): flat meadow,
 * the ridge rising to about 180 m at the summit, and the river valley cut through it.
 */
export function altitudeAt(where: RegionId, x: number, y: number): number {
  if (where !== 'valley') return 0
  return round(heightAt(x, y), 1)
}

/**
 * How many metres a spot lies below the ground around it, which is what lets cold air pool there on a clear
 * calm night. Cold air is heavy and drains downhill like water, so it only stays where the ground rises on every
 * side: east, west, north and south, 230 units (115 m) out. Any side that is level or lower is an outlet, and
 * the spot is no hollow, however high the hills are on the other sides (the standing stones sit in a ravine that
 * opens south, so cold air runs out of it). The bowl round Reed Pond (6 m deep at its centre, shallowing to
 * nothing at the edge of the place) is the valley's real hollow. Open meadow and hilltops give 0.
 */
export function hollowDepth(x: number, y: number): number {
  const pond = PLACES['reed-pond']
  const q = ((x - pond.x) / pond.rx) ** 2 + ((y - pond.y) / pond.ry) ** 2
  const bowl = q < 1 ? 6 * (1 - q) : 0
  const h = heightAt(x, y)
  const rim = Math.min(heightAt(x - 230, y), heightAt(x + 230, y), heightAt(x, y - 230), heightAt(x, y + 230)) - h
  return round(Math.max(bowl, rim, 0), 1)
}

const RIVER_HEAD_Y = -780
/** Distance in metres from a point to the nearest water, 0 in the river or the pond. */
export function toWaterMetres(x: number, y: number) {
  let best = Infinity
  for (let v = y - 140; v <= y + 140; v += 2) {
    if (v < RIVER_HEAD_Y) continue // above the falls the ravine is dry
    const across = Math.max(0, Math.abs(x - river(v)) - riverWidth(v))
    best = Math.min(best, Math.hypot(across, y - v))
    if (v >= LANDMARKS.millRace.from && v <= LANDMARKS.millRace.to) {
      const race = Math.max(0, Math.abs(x - raceCentre(v)) - RACE_HALF)
      best = Math.min(best, Math.hypot(race, y - v))
    }
  }
  // The pond and the plunge pool are ellipses: measure to 96 points round the rim.
  for (const e of [LANDMARKS.pond, { ...LANDMARKS.plungePool, ...POOL }]) {
    if (Math.hypot(x - e.x, y - e.y) > e.rx + 160) continue
    if (ellipseIn(x, y, e)) return 0
    for (let k = 0; k < 96; k++) {
      const a = (k / 96) * Math.PI * 2
      if (e === LANDMARKS.pond || y >= RIVER_HEAD_Y)
        best = Math.min(best, Math.hypot(x - (e.x + e.rx * Math.cos(a)), y - (e.y + e.ry * Math.sin(a))))
    }
  }
  return best * METRES_PER_UNIT
}
const ellipseIn = (x: number, y: number, e: { x: number; y: number; rx: number; ry: number }) =>
  ((x - e.x) / e.rx) ** 2 + ((y - e.y) / e.ry) ** 2 < 1

// ---------- the standing stones ----------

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
export const markedPlan: [number, string][] = [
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
  // Wildlife Trusts list fairy ring champignon from late spring to late autumn; these are about May to mid November.
  champignon: [135, 320],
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

// ---------- how big a tree is drawn ----------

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
  beech: 114,
  holly: 83,
}
/** Drawn height in units: 24 + 2.7 per metre, so 3.4 m is about 33 units and 40 m about 132. */
export const treeDrawnHeight = (heightMetres: number) => 24 + 2.7 * heightMetres
export function treeScale(id: TreeId, heightMetres: number): number {
  return round(clamp(treeDrawnHeight(heightMetres) / SPRITE_HEIGHT[id], 0.3, 1.2), 3)
}

// ---------- the table ----------

const words = (row: string) => row.trim().split(/ +/)
/** The id a kind and a number make. An id is never given to another thing. */
const idOf = (kind: string, n: string) => `valley:${kind}:${n}`

/**
 * Reads rows of specimen-table.ts, which says what each column is. What the land decides (how high a thing stands,
 * how far a tree is from water) is measured here, so it stays true when a thing or the land moves.
 */
export function readTable(rows: string): Specimen[] {
  return rows
    .split('\n')
    .filter((row) => row.trim())
    .map((row) => {
      const [kind, n, name, east, south, seed, ...more] = words(row)
      const next = () => more.shift()!,
        num = () => Number(next())
      const x = Number(east),
        y = Number(south)
      const s: Specimen = {
        id: idOf(kind, n),
        region: 'valley',
        kind: kind as SpecimenKind,
        taxon: name as TaxonId,
        x,
        y,
        altitude: altitudeAt('valley', x, y),
        seed: Number(seed),
        scale: 1,
      }
      const patch = () => (s.patch = { count: num(), shaded: next() === 'shade' })
      if (s.kind === 'tree') {
        const tree = { age: num(), height: num(), girth: num(), toWater: round(toWaterMetres(x, y), 1) }
        s.scale = treeScale(s.taxon as TreeId, tree.height)
        s.block = { rx: round(13 * s.scale, 2), ry: round(10 * s.scale, 2), dy: -8 }
        s.tree = tree
      } else if (s.kind === 'shrub') {
        s.scale = num()
        s.block = { rx: num(), ry: num(), dy: -4 }
        patch()
      } else if (s.kind === 'rock') {
        s.scale = num()
        s.block = { rx: num(), ry: num(), dy: -5 }
        s.rock = { sampleVolume: num(), sampleMass: num(), lichen: num(), hasFossil: next() === 'fossil' }
      } else if (s.kind === 'water') {
        s.water = { width: num(), depth: num(), bank: next() as WaterData['bank'], baseSpeed: num() }
        const pair = next()
        if (pair !== '-') s.water.pair = idOf('water', pair)
      } else if (s.kind === 'structure') {
        s.scale = num()
        const height = num(),
          material = next().replaceAll('-', ' ') as StructureData['material']
        if (more[0] === '-') next()
        else s.block = { rx: num(), ry: num(), dy: num() }
        if (more[0] === '-') next()
        else patch()
        s.structure = { height, material }
      } else patch()
      if (more.length) s.feature = next() as Specimen['feature']
      return s
    })
}

let cache: Specimen[] | null = null
let byId: Map<string, Specimen> | null = null
function valley() {
  if (!cache) {
    cache = readTable(SPECIMEN_TABLE)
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
  const all = specimensOf('valley')
    .filter((s) => s.taxon === 'standingstone')
    .slice(0, 9) // the ring: a centre stone and eight outer ones; no later stone belongs to it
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
 * What the game calls a specimen. Living things and rocks are "Unknown" until the player has worked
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
