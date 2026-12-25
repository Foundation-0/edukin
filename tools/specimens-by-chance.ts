/**
 * How the valley's specimens were first made: a random walk over the land as it was in December 2026. The game does not
 * use this any more. It reads the table it left (src/living/specimen-table.ts), because this walk takes another turn
 * as soon as a river, a path or a hill moves, and then every number after that would name another plant.
 * Only tools/specimens-table.ts and tests/specimen-chance.test.ts use it. See "Moving or adding a plant" in
 * docs/science.md.
 */
import { FROST_SPOT, HIVES } from '../src/field/places'
import { BOUNDS, LANDMARKS, PLACES, heightAt, placeAt } from '../src/curiosity/geography'
import type { PlaceId } from '../src/curiosity/types'
import { bridges, home, sign, river, riverWidth, water, wild, region, blocked, type Block, type Point } from '../src/land'
import { altitudeAt, markedPlan, onTrail, toWaterMetres, treeScale } from '../src/living/specimens'
import { taxon } from '../src/living/taxa'
import { METRES_PER_UNIT, type RockId, type ShrubId, type Specimen, type TaxonId, type TreeId } from '../src/living/types'

// The same small helpers as in src/living/specimens.ts.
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
const round = (v: number, places = 0) => {
  const k = 10 ** places
  return Math.round(v * k) / k
}
const bit31 = (R: () => number) => Math.floor(R() * 2147483647)

// ---------- the river and its rocks ----------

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

// ---------- placement ----------

/** The old valley's half extents. The first valley is generated exactly as before, so its specimen ids hold. */
const OLD_W = 620
const OLD_H = 468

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
  for (let iy = -OLD_H + 2; iy < OLD_H + 80; iy += 36) {
    for (let ix = -OLD_W; ix < OLD_W + 10; ix += 46) {
      const x = ix + rand(24),
        y = iy + rand(18)
      if (Math.abs(x) < 305 && y > -175 && y < 222) continue
      if (!clear(x, y)) continue
      const edge = Math.abs(x) > OLD_W - 83 || Math.abs(y) > OLD_H - 65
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
  feature?: Specimen['feature']
}

// ---------- the wider valley ----------

const steepness = (x: number, y: number) => {
  const h = 4,
    gx = (heightAt(x + h, y) - heightAt(x - h, y)) / (2 * h * METRES_PER_UNIT),
    gy = (heightAt(x, y + h) - heightAt(x, y - h)) / (2 * h * METRES_PER_UNIT)
  return Math.hypot(gx, gy)
}
/** Steepest slope, in metres up per metre along, a specimen may stand on (0.7 is about 35 degrees). */
const GROUND_STEEP = 0.7
const inEllipse = (x: number, y: number, e: { x: number; y: number; rx: number; ry: number }, k = 1) =>
  ((x - e.x) / (e.rx * k)) ** 2 + ((y - e.y) / (e.ry * k)) ** 2 <= 1
/** Trees above this height gain (in metres above the meadow) are too exposed to grow. */
const TREELINE = 110

function rockFor(zone: PlaceId, x: number, y: number, u: number): RockId | null {
  switch (zone) {
    case 'starfall-ridge':
    case 'ridge-summit':
    case 'waterfall':
      return 'granite'
    case 'echo-cave':
      return 'flowstone'
    case 'heath':
      return inEllipse(x, y, LANDMARKS.bog, 1.15) ? null : 'sandstone' // peat over sandstone: no rock in the bog
    case 'reed-pond':
      return 'sandstone'
    case 'old-wood':
      return u < 0.6 ? 'sandstone' : 'limestone'
    case 'old-mill':
    case 'coast-path':
      return 'basalt'
    case 'crystal-grove':
      return u < 0.4 ? 'marble' : u < 0.75 ? 'slate' : 'quartz'
    default:
      return y > 320 ? 'basalt' : x > river(y) - 110 ? 'limestone' : 'sandstone'
  }
}

function treeFor(zone: PlaceId, v: number): TreeId {
  switch (zone) {
    case 'starfall-ridge':
    case 'ridge-summit':
    case 'waterfall':
      return v < 0.55 ? 'pine' : 'spruce'
    case 'old-wood':
      return v < 0.4 ? 'oak' : v < 0.8 ? 'beech' : v < 0.9 ? 'holly' : 'birch'
    case 'heath':
      return v < 0.7 ? 'birch' : 'pine'
    case 'reed-pond':
      return v < 0.45 ? 'willow' : v < 0.9 ? 'alder' : 'oak'
    case 'old-mill':
      return v < 0.3 ? 'willow' : v < 0.6 ? 'alder' : 'oak'
    case 'coast-path':
      return v < 0.5 ? 'pine' : v < 0.8 ? 'birch' : 'oak'
    default:
      return v < 0.25 ? 'birch' : 'oak'
  }
}
function shrubFor(zone: PlaceId, v: number): ShrubId {
  switch (zone) {
    case 'starfall-ridge':
    case 'ridge-summit':
    case 'waterfall':
      return 'bilberry'
    case 'heath':
      return v < 0.7 ? 'heather' : 'bilberry'
    case 'old-wood':
      return v < 0.5 ? 'hazel' : 'bramble'
    case 'reed-pond':
      return v < 0.5 ? 'bramble' : 'dogrose'
    default:
      return v < 0.4 ? 'bramble' : v < 0.7 ? 'hazel' : 'dogrose'
  }
}

/**
 * Everything beyond the first valley: the Old Wood, the heath and bog, Reed Pond, the Old Mill, the
 * waterfall and Echo Cave, the summit, the coast path and the lands in between. It adds drafts after every
 * old one (so old ids stay) and returns the new river-bank rows to pair. Deterministic: fixed seeds only.
 * Density follows the old valley (about one specimen to every 44 by 44 units); trees thin out above the
 * treeline; nothing stands on a trail, in water, on a slope steeper than 35 degrees, or near another specimen.
 */
function growValley(drafts: Draft[]): Draft[][] {
  const C = rng(8128)
  const placed: Point[] = drafts.map((d) => ({ x: d.x, y: d.y }))
  const marks: Point[] = [
    LANDMARKS.summit,
    LANDMARKS.waterfall,
    LANDMARKS.plungePool,
    LANDMARKS.caveMouth,
    LANDMARKS.millWheel,
    LANDMARKS.steppingStones,
    LANDMARKS.hollowOak,
    LANDMARKS.scarredOak,
    LANDMARKS.lodestone,
  ]
  // `bank` is the side of the river a river-bank specimen stands on: its riverward probe is the river itself, so
  // that one is exempt and only the far side must be dry.
  const clear = (x: number, y: number, gap: number, bank?: -1 | 1) =>
    Math.abs(x) < BOUNDS.halfW - 30 &&
    Math.abs(y) < BOUNDS.halfH - 30 &&
    !placed.some((p) => Math.abs(p.x - x) < gap && Math.abs(p.y - y) < gap && dist(p, { x, y }) < gap) &&
    !inEllipse(x, y, LANDMARKS.pond, 1.12) &&
    marks.every((m) => dist(m, { x, y }) > 50) &&
    wild.every((p) => dist(p, { x, y }) > 53) &&
    !water(x, y) &&
    (bank === 1 || !water(x - 22, y)) &&
    (bank === -1 || !water(x + 22, y)) &&
    steepness(x, y) <= GROUND_STEEP &&
    !onTrail(x, y, 40)
  const add = (d: Draft) => {
    drafts.push(d)
    placed.push({ x: d.x, y: d.y })
  }

  const tree = (id: TreeId, x: number, y: number, minAge = 0, feature?: Draft['feature']): Draft => {
    const tr = taxon(id).tree!,
      toWater = toWaterMetres(x, y)
    const age = Math.max(5, minAge, Math.round(tr.maxAge * (0.08 + 0.55 * C() ** 2)))
    const grown = tr.maxHeight * (1 - Math.exp(-tr.k * age)) * (0.96 + 0.08 * C())
    const height = round(Math.min(tr.maxHeight, grown), 1)
    const girth = Math.max(4, Math.round(tr.girthRate * age * (0.85 + 0.3 * C())))
    const scale = treeScale(id, height)
    return {
      kind: 'tree',
      taxon: id,
      x,
      y,
      scale,
      block: { rx: round(13 * scale, 2), ry: round(10 * scale, 2), dy: -8 },
      tree: { age, height, girth, toWater: round(toWater, 1) },
      feature,
    }
  }
  const shrub = (id: ShrubId, x: number, y: number, s: number, shaded = false): Draft => ({
    kind: 'shrub',
    taxon: id,
    x,
    y,
    scale: round(s, 2),
    block: { rx: round(12 * s, 2), ry: round(5 * s, 2), dy: -4 },
    patch: { count: 1, shaded },
  })
  const rock = (id: RockId, x: number, y: number, s: number, feature?: Draft['feature']): Draft => {
    const t = taxon(id).rock!
    const volume = Math.round(70 + 130 * C())
    return {
      kind: 'rock',
      taxon: id,
      x,
      y,
      scale: round(s, 2),
      block: { rx: round(16 * s, 2), ry: round(8 * s, 2), dy: -5 },
      rock: {
        sampleVolume: volume,
        sampleMass: Math.round(volume * t.density),
        lichen: round(
          id === 'basalt' || id === 'quartz' || id === 'marble' || id === 'magnetite' || id === 'flowstone'
            ? 0.15 * C()
            : 0.7 * C() ** 1.5,
          2,
        ),
        hasFossil: t.fossils && C() < (id === 'limestone' ? 0.6 : 0.25),
      },
      feature,
    }
  }
  const patchOf = (
    kind: 'flower' | 'fungus' | 'moss',
    id: TaxonId,
    x: number,
    y: number,
    count: number,
    shaded: boolean,
    scale = 1,
  ): Draft => ({ kind, taxon: id, x, y, scale, patch: { count, shaded } })
  const structure = (
    id: TaxonId,
    x: number,
    y: number,
    height: number,
    material: NonNullable<Specimen['structure']>['material'],
    block?: Specimen['block'],
    scale = 1,
    patch?: Specimen['patch'],
  ): Draft => ({ kind: 'structure', taxon: id, x, y, scale, block, structure: { height, material }, patch })
  /** The nearest free ground to a target, searching outward in rings. */
  const nearFree = (x: number, y: number, gap: number): Point | null => {
    for (let r = 0; r <= 260; r += 10)
      for (let k = 0; k < Math.max(1, Math.round(r / 5)); k++) {
        const a = (k / Math.max(1, Math.round(r / 5))) * Math.PI * 2
        const px = Math.round(x + Math.cos(a) * r),
          py = Math.round(y + Math.sin(a) * r)
        if (clear(px, py, gap)) return { x: px, y: py }
      }
    return null
  }
  const bankOf = (cx: number, y: number, dir: 1 | -1): number => {
    let x = cx
    for (let i = 0; i < 60 && water(x, y); i++) x += dir * 2
    return Math.round(x + dir * 8)
  }

  // ----- the named features, placed exactly where the geography says -----
  const hollow = tree('oak', LANDMARKS.hollowOak.x, LANDMARKS.hollowOak.y, 420, 'hollow')
  add(hollow)
  add(tree('oak', LANDMARKS.scarredOak.x, LANDMARKS.scarredOak.y, 180, 'scar'))
  add(rock('magnetite', LANDMARKS.lodestone.x, LANDMARKS.lodestone.y, 1.5))
  const geodeAt = nearFree(-400, 70, 40)
  if (geodeAt) add(rock('quartz', geodeAt.x, geodeAt.y, 1.3, 'geode'))
  // Echo Cave: flowstone on the walls, and one stalactite to time.
  const cave = PLACES['echo-cave']
  add(rock('flowstone', cave.x, cave.y - 6, 1.2, 'stalactite'))
  for (const [dx, dy] of [
    [-22, 4],
    [20, -2],
    [-8, 12],
    [14, 10],
  ])
    add(rock('flowstone', cave.x + dx, cave.y + dy, 0.8 + C(0.4)))
  // The falls, the stepping stones, the mill and the pond.
  const wd = (taxonId: TaxonId, x: number, y: number, width: number, depth: number, speed: number): Draft => ({
    kind: 'water',
    taxon: taxonId,
    x,
    y,
    scale: 1,
    water: { width, depth, bank: 'straight', baseSpeed: speed },
  })
  add(wd('waterfall', LANDMARKS.waterfall.x, LANDMARKS.waterfall.y, 8, 1.4, 3))
  add(structure('steppingstones', LANDMARKS.steppingStones.x, LANDMARKS.steppingStones.y, 0.3, 'granite'))
  add(structure('waterwheel', LANDMARKS.millWheel.x, LANDMARKS.millWheel.y, 4, 'oak timber', { rx: 34, ry: 12, dy: -10 }))
  add(structure('millstone', LANDMARKS.millWheel.x - 46, LANDMARKS.millWheel.y + 30, 0.4, 'granite', { rx: 12, ry: 6, dy: -3 }))
  for (const y of [LANDMARKS.millRace.from + 40, LANDMARKS.millRace.to - 40]) {
    const cx = river(y) + LANDMARKS.millRace.offset
    add(wd('millrace', bankOf(cx, y, 1), y, 4, 0.6, 1.1))
  }
  const pond = LANDMARKS.pond
  const pondWidth = round(pond.rx * 2 * METRES_PER_UNIT, 0)
  add(wd('pond', pond.x + pond.rx + 16, pond.y + 8, pondWidth, 1.2, 0))
  add(wd('pond', pond.x - 6, pond.y - pond.ry - 16, pondWidth, 1.2, 0))
  // Water lilies float on the pond, moved here from the river's bends.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.4,
      k = 0.35 + 0.35 * C()
    add(patchOf('flower', 'waterlily', Math.round(pond.x + Math.cos(a) * pond.rx * k), Math.round(pond.y + Math.sin(a) * pond.ry * k), 3 + Math.floor(C(7)), false))
  }
  // Reeds ring the pond's edge.
  for (let a = 0; a < Math.PI * 2; a += 0.17) {
    const k = 1.2 + 0.08 * C()
    const x = Math.round(pond.x + Math.cos(a) * pond.rx * k),
      y = Math.round(pond.y + Math.sin(a) * pond.ry * k)
    if (clear(x, y, 26)) add(patchOf('flower', 'reed', x, y, 15 + Math.floor(C(25)), false))
  }
  // The summit: a post to read the air at the top, granite crags and bilberry.
  add(structure('signpost', LANDMARKS.summit.x, LANDMARKS.summit.y, 1.8, 'pine planks', { rx: 5, ry: 4, dy: -3 }))
  for (let i = 0, got = 0; i < 80 && got < 7; i++) {
    const a = C(Math.PI * 2),
      r = 30 + C(70)
    const x = Math.round(LANDMARKS.summit.x + Math.cos(a) * r),
      y = Math.round(LANDMARKS.summit.y + Math.sin(a) * r * 0.6)
    if (clear(x, y, 34)) {
      add(rock('granite', x, y, 1 + C(0.7)))
      got++
    }
  }
  for (let i = 0, got = 0; i < 100 && got < 8; i++) {
    const a = C(Math.PI * 2),
      r = 35 + C(90)
    const x = Math.round(LANDMARKS.summit.x + Math.cos(a) * r),
      y = Math.round(LANDMARKS.summit.y + Math.sin(a) * r * 0.6)
    if (clear(x, y, 26)) {
      add(shrub('bilberry', x, y, 0.75 + C(0.35)))
      got++
    }
  }
  // Dead logs: a dozen in the Old Wood, one on the shore of Reed Pond.
  const wood = PLACES['old-wood']
  for (let i = 0, got = 0; i < 400 && got < 12; i++) {
    const x = Math.round(wood.x + (C(2) - 1) * wood.rx * 0.8),
      y = Math.round(wood.y + (C(2) - 1) * wood.ry * 0.8)
    if (placeAt({ x, y }) === 'old-wood' && clear(x, y, 46)) {
      add(structure('deadlog', x, y, 0.6, 'oak timber', { rx: 24, ry: 6, dy: -3 }, 1, { count: 1, shaded: true }))
      got++
    }
  }
  const shoreLog = nearFree(pond.x - pond.rx - 34, pond.y - 12, 34)
  if (shoreLog)
    add(structure('deadlog', shoreLog.x, shoreLog.y, 0.6, 'oak timber', { rx: 24, ry: 6, dy: -3 }, 1, { count: 1, shaded: true }))

  // ----- trees, shrubs, rocks, bog plants by zone -----
  for (let iy = -BOUNDS.halfH + 2; iy < BOUNDS.halfH; iy += 40) {
    for (let ix = -BOUNDS.halfW; ix < BOUNDS.halfW; ix += 50) {
      const x = Math.round(ix + C(24)),
        y = Math.round(iy + C(18))
      const u = C(),
        v = C(),
        w = C()
      if (Math.abs(x) < OLD_W && Math.abs(y) < OLD_H) continue
      const zone = placeAt({ x, y }),
        h = heightAt(x, y)
      const bog = inEllipse(x, y, LANDMARKS.bog, 1)
      const edge = Math.abs(x) > BOUNDS.halfW - 83 || Math.abs(y) > BOUNDS.halfH - 65
      if (bog) {
        // Soft ground: moss, sundews and a little heather. No trees and no rock.
        if (u < 0.36 && clear(x, y, 30)) add(patchOf('moss', 'sphagnum', x, y, 10 + Math.floor(C(20)), false))
        else if (u < 0.6 && clear(x, y, 30)) add(patchOf('flower', 'sundew', x, y, 4 + Math.floor(C(8)), false))
        else if (u < 0.78 && clear(x, y, 30)) add(shrub('heather', x, y, 0.8 + C(0.4)))
        continue
      }
      if (!clear(x, y, 36)) continue
      if (h > TREELINE) {
        if (u < 0.12) add(rock('granite', x, y, 0.6 + C(0.7)))
        else if (u < 0.22) add(shrub('bilberry', x, y, 0.7 + C(0.4)))
        continue
      }
      const wooded = zone === 'old-wood' ? 0.5 : zone === 'heath' ? 0.07 : zone === 'coast-path' ? 0.14 : 0.3
      const thicket = Math.sin(x / 70 + y / 32) + Math.sin(y / 53 - x / 70) > -0.2
      if (edge || (thicket && u < wooded * 1.6) || (!thicket && u < wooded * 0.5)) {
        let id = treeFor(zone, v)
      // Willows and alders need wet feet: away from the water they give way to oak.
      if ((id === 'willow' || id === 'alder') && toWaterMetres(x, y) > 40) id = 'oak'
      add(tree(id, x, y))
      } else if (u < wooded + (zone === 'heath' ? 0.55 : 0.12)) {
        add(shrub(shrubFor(zone, v), x, y, 0.8 + C(0.4), w < 0.3))
      } else if (u < wooded + (zone === 'heath' ? 0.55 : 0.12) + 0.05) {
        const id = rockFor(zone, x, y, v)
        if (id) add(rock(id, x, y, 0.5 + C(0.6)))
      }
    }
  }

  // ----- fungi tied to partner trees, as in the old valley -----
  const wide = drafts.slice(0)
  for (const d of wide) {
    if (d.kind !== 'tree' || !d.tree) continue
    if (taxon('flyagaric').fungus!.partners.includes(d.taxon as TreeId) && C() < 0.2) {
      const a = C(Math.PI * 2),
        r = 9 + C(11)
      const x = Math.round(d.x + Math.cos(a) * r),
        y = Math.round(d.y + Math.sin(a) * r * 0.6)
      if (!water(x, y) && !onTrail(x, y, 24) && steepness(x, y) <= GROUND_STEEP)
        add(patchOf('fungus', 'flyagaric', x, y, 1 + Math.floor(C(5)), true))
    }
    const old = d.tree.age >= 0.5 * taxon(d.taxon).tree!.maxAge
    if (taxon('bracket').fungus!.partners.includes(d.taxon as TreeId) && old && C() < 0.8)
      add(patchOf('fungus', 'bracket', d.x + 3, d.y + 1, 1 + Math.floor(C(3)), true))
  }
  // Fairy rings in the meadow, the orchard and elsewhere.
  for (const [x, y] of [
    [40, -95],
    [-100, 95],
    [150, 105],
    [-30, 255],
    [-210, 280],
    [270, 520],
    [520, 720],
  ]) {
    const at = nearFree(x, y, 40)
    if (at) add(patchOf('fungus', 'champignon', at.x, at.y, 8 + Math.floor(C(8)), false))
  }

  // ----- flower patches -----
  const trees = drafts.filter((d) => d.kind === 'tree')
  const FC = rng(7701)
  const patches: Point[] = drafts.filter((d) => d.kind === 'flower').map((d) => ({ x: d.x, y: d.y }))
  for (let gy = -BOUNDS.halfH + 60; gy < BOUNDS.halfH - 60; gy += 30) {
    for (let gx = -BOUNDS.halfW + 60; gx < BOUNDS.halfW - 60; gx += 30) {
      const x = gx + Math.floor(FC(22)),
        y = gy + Math.floor(FC(22))
      const roll = FC(),
        pick = FC()
      if (Math.abs(x) < OLD_W - 30 && Math.abs(y) < OLD_H - 30) continue
      const zone = placeAt({ x, y })
      if (inEllipse(x, y, LANDMARKS.bog, 1) || heightAt(x, y) > TREELINE) continue
      if (!clear(x, y, 26) || patches.some((p) => dist(p, { x, y }) < 38)) continue
      const nearest = Math.min(...trees.map((t) => dist(t, { x, y })))
      const crowd = trees.filter((t) => dist(t, { x, y }) < 90).length
      let id: TaxonId | null = null
      if (zone === 'old-wood') {
        // Bluebells carpet the floor under the trees; foxgloves gather at the clearings.
        if (nearest < 46 && crowd >= 2) id = roll < 0.55 ? 'bluebell' : null
        else if (nearest > 24 && crowd >= 1) id = roll < 0.25 ? 'foxglove' : null
      } else if (zone === 'heath') id = null
      else if (nearest > 50) id = roll < 0.6 ? (pick < 0.4 ? 'clover' : pick < 0.7 ? 'dandelion' : 'daisy') : null
      else if (nearest > 24 && nearest < 46 && crowd >= 2) id = roll < 0.5 ? 'foxglove' : null
      if (!id) continue
      const shaded = trees.some((t) => dist(t, { x, y }) < 26 * t.scale)
      patches.push({ x, y })
      const count =
        id === 'foxglove' ? 3 + Math.floor(FC(5)) : id === 'bluebell' ? 20 + Math.floor(FC(25)) : 6 + Math.floor(FC(14))
      add(patchOf('flower', id, x, y, count, shaded))
    }
  }

  // ----- more of the river: the banks above the old valley and below it -----
  const WR = rng(2025)
  const rows: Draft[][] = []
  const spans: [number, number][] = [
    [-760, -470],
    [470, 880],
  ]
  for (const [from, to] of spans) {
    for (let y = from; y <= to; y += 70) {
      const row: Draft[] = []
      for (const side of [-1, 1] as const) {
        const v = y + Math.round(WR(16)) - 8
        const x = Math.round(river(v) + side * (riverWidth(v) + 12))
        if (!clear(x, v, 14, side)) continue
        if (dist({ x, y: v }, LANDMARKS.steppingStones) < 50) continue
        const bank = bankKind(v, side)
        const speed = bank === 'outer' ? 0.8 : bank === 'inner' ? 0.4 : 0.6
        const d: Draft = {
          kind: 'water',
          taxon: 'river',
          x,
          y: v,
          scale: 1,
          water: {
            width: round(riverWidth(v), 1),
            depth: round(clamp(0.9 + 25 * Math.abs(curvature(v)), 0.9, 1.8), 1),
            bank,
            baseSpeed: round(speed + (WR() - 0.5) * 0.06, 2),
          },
        }
        add(d)
        row.push(d)
      }
      rows.push(row)
    }
  }
  return rows
}

/** Every specimen as chance placed it on the land of today, in the order of the table. */
export function specimensByChance(): Specimen[] {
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
  for (let gy = -250; gy < OLD_H - 60; gy += 30) {
    for (let gx = -OLD_W + 60; gx < OLD_W - 60; gx += 30) {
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
  // Water lilies used to float on the inside of the river's tight bends. They now live on Reed Pond (see
  // growValley), so none are placed here. The loop still runs so that the ids of the specimens that follow
  // them keep their old numbers: `retiredLilies` is how many flower numbers are skipped.
  const LILY_CURVE = 0.012
  const LR = rng(8800)
  const lilySpots: Point[] = []
  for (let y = -400; y <= 400; y += 26) {
    if (bridges.some((b) => Math.abs(b - y) < 40)) continue
    const side = curvature(y) > 0 ? 1 : -1
    if (bankKind(y, side) !== 'inner' || Math.abs(curvature(y)) < LILY_CURVE || LR() < 0.35) continue
    const x = Math.round(river(y) + side * (riverWidth(y) - 8))
    if ([...patches, ...lilySpots].some((p) => dist(p, { x, y }) < 30)) continue
    lilySpots.push({ x, y })
    LR(7)
  }
  const retiredLilies = lilySpots.length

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

  // ----- the wider valley, after every old specimen -----
  const oldCount = drafts.length
  rows.push(...growValley(drafts))
  // The beehives and the frost cuttings lie on open ground: no tree, bush or boulder of the wider valley stands
  // where a grass fire or a frost night is played out. (The willow nests are among real willows, and stay.)
  const eventSites = [HIVES, FROST_SPOT]
  const keep = (d: Draft, i: number) =>
    i < oldCount || d.feature || !(d.kind === 'tree' || d.kind === 'shrub' || d.kind === 'rock') || eventSites.every((p) => dist(p, d) >= 70)
  drafts.splice(0, drafts.length, ...drafts.filter(keep))

  // ----- ids and seeds -----
  const counters: Record<string, number> = {}
  const out: Specimen[] = drafts.map((d, i) => {
    // The retired river lilies' flower numbers stay empty, so no old flower id is ever reused.
    if (i === oldCount) counters.flower = (counters.flower ?? 0) + retiredLilies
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
    if (d.feature) s.feature = d.feature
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
