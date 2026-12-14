/**
 * What lies around one spot in the valley at one minute (battles in the valley, Edumon v2). Pure: no DOM, no CSS.
 * Everything is read from the real world data: land.ts (river, pond, pool, race), the specimens, heightAt and the
 * living almanac. Called live while a companion walks, so plants and rocks sit in a bucket index and a call costs
 * well under a millisecond.
 */
import type { Game } from '../game'
import { LANDMARKS, BOUNDS, RIVER_HEAD, heightAt, placeAt } from '../curiosity/geography'
import { POOL, RACE_HALF, raceCentre, river, riverWidth } from '../land'
import { airTemperature, dewPoint, rainSince, riverFactor, skyAt } from '../living/almanac'
import { inFlower, onTrail, specimensOf } from '../living/specimens'
import { METRES_PER_UNIT, type Specimen } from '../living/types'
import { NEW_GAME_START } from '../living/state'
import type { Point, Surroundings } from './types'

/** How far a companion can reach for water, a plant, a rock or iron, in world units (35 m). */
export const REACH = 70
/** The minute and weather seed used when a game has no living world (old saves): a May morning. */
export const DEFAULT_T = NEW_GAME_START + 4 * 60
export const DEFAULT_SEED = 7

const CELL = REACH
const key = (cx: number, cy: number) => (cx + 100) * 1000 + (cy + 100)
const DECIDUOUS = new Set(['oak', 'birch', 'willow', 'alder', 'apple', 'beech'])
/** Young oak and beech keep their dry brown leaves through winter, so there are leaves to sweep. */
const WINTER_LEAVES = new Set(['oak', 'beech'])

interface Index {
  plants: Map<number, Specimen[]>
  rocks: Map<number, Specimen[]>
}
let index: Index | null = null
function build(): Index {
  const plants = new Map<number, Specimen[]>(),
    rocks = new Map<number, Specimen[]>()
  for (const s of specimensOf('valley')) {
    const target =
      s.kind === 'tree' || s.kind === 'shrub' || s.kind === 'flower' || s.kind === 'moss'
        ? plants
        : s.kind === 'rock'
          ? rocks
          : null
    if (!target) continue
    const k = key(Math.floor(s.x / CELL), Math.floor(s.y / CELL))
    const list = target.get(k)
    if (list) list.push(s)
    else target.set(k, [s])
  }
  return { plants, rocks }
}
function near(map: Map<number, Specimen[]>, at: Point, visit: (s: Specimen, d: number) => void) {
  const cx = Math.floor(at.x / CELL),
    cy = Math.floor(at.y / CELL)
  for (let i = cx - 1; i <= cx + 1; i++)
    for (let j = cy - 1; j <= cy + 1; j++) {
      const list = map.get(key(i, j))
      if (!list) continue
      for (const s of list) {
        const d = Math.hypot(s.x - at.x, s.y - at.y)
        if (d <= REACH) visit(s, d)
      }
    }
}

type WaterKind = 'river' | 'pond' | 'pool' | 'race' | 'sea'
type Found = { p: Point; d: number; kind: WaterKind }

/** Nearest open water point within reach. The river runs south of its head only; the sea lies off the coast path. */
function nearestWater(at: Point, place: string): Found | null {
  let best: Found | null = null
  const offer = (px: number, py: number, kind: WaterKind) => {
    const d = Math.hypot(px - at.x, py - at.y)
    if (d <= REACH && (!best || d < best.d)) best = { p: { x: px, y: py }, d, kind }
  }
  for (let dy = -REACH; dy <= REACH; dy += 5) {
    const v = at.y + dy
    if (v >= RIVER_HEAD.y) {
      const c = river(v),
        w = riverWidth(v)
      offer(Math.abs(at.x - c) <= w ? at.x : c + Math.sign(at.x - c) * w, v, 'river')
    }
    const { from, to } = LANDMARKS.millRace
    if (v >= from && v <= to) {
      const c = raceCentre(v)
      offer(Math.abs(at.x - c) <= RACE_HALF ? at.x : c + Math.sign(at.x - c) * RACE_HALF, v, 'race')
    }
  }
  const ellipses: [WaterKind, { x: number; y: number; rx: number; ry: number }][] = [['pond', LANDMARKS.pond]]
  if (at.y >= RIVER_HEAD.y - REACH) ellipses.push(['pool', { ...LANDMARKS.plungePool, ...POOL }])
  for (const [kind, e] of ellipses) {
    const q = ((at.x - e.x) / (e.rx + REACH)) ** 2 + ((at.y - e.y) / (e.ry + REACH)) ** 2
    if (q > 1) continue
    if (((at.x - e.x) / e.rx) ** 2 + ((at.y - e.y) / e.ry) ** 2 < 1) offer(at.x, at.y, kind)
    else
      for (let k = 0; k < 36; k++) {
        const a = (k / 36) * Math.PI * 2
        offer(e.x + e.rx * Math.cos(a), e.y + e.ry * Math.sin(a), kind)
      }
  }
  if (place === 'coast-path') {
    // The sea lies south of the path, at the edge of the map.
    const shore = BOUNDS.halfH - 6
    if (shore - at.y <= REACH) offer(at.x, shore, 'sea')
  }
  return best
}

const empty: Point = { x: 0, y: 0 }

/** The surroundings of a spot at game minute `t` with weather seed `seed`. */
export function surroundingsAt(at: Point, t: number, seed: number): Surroundings {
  index ??= build()
  const minute = Math.floor(t)
  const sky = skyAt(minute, seed)
  const altitude = Math.max(0, heightAt(at.x, at.y))
  const place = placeAt(at)

  const w = nearestWater(at, place)

  let nearPlant: Point | null = null,
    nearPlantD = Infinity,
    count = 0,
    trees = 0,
    flowers = 0,
    bloom = 0,
    deciduous = 0,
    winterLeaves = 0
  near(index.plants, at, (s, d) => {
    count++
    if (s.kind === 'tree') {
      trees++
      if (DECIDUOUS.has(s.taxon)) deciduous++
      if (WINTER_LEAVES.has(s.taxon)) winterLeaves++
    }
    if (s.kind === 'flower') flowers++
    if (inFlower(s, sky.dayOfYear)) bloom++
    if (d < nearPlantD) {
      nearPlantD = d
      nearPlant = { x: s.x, y: s.y }
    }
  })
  let nearRock: Point | null = null,
    nearRockD = Infinity,
    rocks = 0
  near(index.rocks, at, (s, d) => {
    rocks++
    if (d < nearRockD) {
      nearRockD = d
      nearRock = { x: s.x, y: s.y }
    }
  })

  let metal: Point | null = null,
    metalD = Infinity
  for (const m of [LANDMARKS.millWheel, LANDMARKS.lodestone]) {
    const d = Math.hypot(m.x - at.x, m.y - at.y)
    if (d <= REACH && d < metalD) {
      metalD = d
      metal = { x: m.x, y: m.y }
    }
  }

  const air = airTemperature(minute, seed, { altitude })
  const dew = dewPoint(minute, seed, altitude)
  const rain = sky.weather.rain

  // Slope from finite differences: metres of rise per metre along.
  const h = 6
  const gx = (heightAt(at.x + h, at.y) - heightAt(at.x - h, at.y)) / (2 * h * METRES_PER_UNIT),
    gy = (heightAt(at.x, at.y + h) - heightAt(at.x, at.y - h)) / (2 * h * METRES_PER_UNIT)
  const slope = Math.hypot(gx, gy)
  const downhill = slope >= 0.02 ? { x: -gx / slope, y: -gy / slope } : { ...empty }

  const snow = air <= 0 && (rain > 0 || rainSince(minute, seed, 12) >= 0.1)
  const bank = w !== null && w.d <= 18
  const kind: Surroundings['ground']['kind'] = snow
    ? 'snow'
    : place === 'ridge-summit' || place === 'echo-cave' || place === 'waterfall' || altitude >= 110 || rocks >= 3
      ? 'rock'
      : bank || place === 'coast-path'
        ? 'sand'
        : onTrail(at.x, at.y)
          ? 'dirt'
          : 'grass'

  return {
    at: { x: at.x, y: at.y },
    altitude,
    place,
    water: {
      near: w ? w.p : null,
      distance: w ? w.d : Infinity,
      kind: w ? w.kind : null,
      riverFactor: riverFactor(minute, seed),
    },
    plants: {
      near: nearPlant,
      count,
      trees,
      flowers,
      inFlower: bloom,
      leafFall: (sky.season === 'autumn' && deciduous > 0) || (sky.season === 'winter' && winterLeaves > 0),
    },
    ground: { kind, slope, downhill, rocks, nearRock },
    sky: {
      sunny: sky.sunny,
      sunElevation: sky.sun.elevation,
      sunAzimuth: sky.sun.azimuth,
      cover: sky.weather.cover,
      rain,
      thunder: sky.weather.thunder,
      fog: sky.weather.fog,
      windSpeed: sky.weather.windSpeed,
      windFrom: sky.weather.windFrom,
      night: sky.sun.elevation <= -6,
      moonUp: sky.moon.elevation > 0,
      moonLit: sky.moon.lit,
      moonAzimuth: sky.moon.azimuth,
      air,
      dewGap: Math.max(0, air - dew),
    },
    metal,
    echo: place === 'echo-cave',
  }
}

/** The surroundings of a spot at the game's own minute. Games without a living world use a fixed May morning. */
export function surroundings(g: Game, at: Point): Surroundings {
  return surroundingsAt(at, g.living?.t ?? DEFAULT_T, g.living?.seed ?? DEFAULT_SEED)
}
