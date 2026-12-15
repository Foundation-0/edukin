// The valley as a solid. Inside the map the heights are the classic game's own (heightAt, in metres); here
// they become a surface to stand on, with beds cut where the map has water, and country beyond the map's
// edges so that there is something to see at the horizon. Nothing here draws: these are numbers only.
import { heightAt, LANDMARKS, RIVER_HEAD } from '../curiosity/geography'
import { bridges, halfH, halfW, POOL, RACE_HALF, raceCentre, river, riverWidth } from '../land'
import { clamp, smooth } from './gl/math'

/** Units up for each metre. The map is 1 unit = 0.5 m along the ground, and heights are drawn to the same scale. */
export const UP = 2
/** How far the water's surface sits below its banks, and how deep each bed is cut, in units. */
const FREEBOARD = 1.2,
  RIVER_BED = 6,
  POND_BED = 5,
  POOL_BED = 9,
  RACE_BED = 3
/** The classic map ends at the mouth of the river: the sea lies level with the river there. */
export const SEA = heightAt(river(halfH), halfH) * UP - FREEBOARD

function hash(ix: number, iz: number) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}
/** Smooth noise from 0 to 1 that is the same every time for the same place. */
export function noise(x: number, z: number) {
  const ix = Math.floor(x),
    iz = Math.floor(z),
    a = smooth(x - ix),
    b = smooth(z - iz)
  return (
    (hash(ix, iz) * (1 - a) + hash(ix + 1, iz) * a) * (1 - b) +
    (hash(ix, iz + 1) * (1 - a) + hash(ix + 1, iz + 1) * a) * b
  )
}
/** Three layers of noise, each finer and fainter. 0 to 1. */
export const rolling = (x: number, z: number) =>
  (noise(x, z) * 4 + noise(x * 2.1 + 9.2, z * 2.1 - 4.7) * 2 + noise(x * 4.3 - 3.1, z * 4.3 + 7.9)) / 7

/** How much of the south edge at x is beach: 1 in the bay, 0 on the headlands either side (the painter's own rule). */
export const bay = (x: number) => smooth((x + 140) / 120) * smooth((760 - x) / 140)

/**
 * The land before any water bed is cut. Inside the map this is the classic height. Beyond it the valley's own
 * shape runs on: mountains to the north (the ridge is their foot), hills east and west, and to the south two
 * headlands with the bay between them, falling away under the sea.
 */
export function level(x: number, z: number): number {
  let h = heightAt(clamp(x, -halfW, halfW), clamp(z, -halfH, halfH)) * UP
  // The seabed starts a little way up the beach, inside the map.
  if (z > 908) h -= (Math.min(z, halfH + 400) - 908) * 0.25 * smooth((bay(x) - 0.4) / 0.3)
  const west = Math.max(0, -x - halfW),
    east = Math.max(0, x - halfW),
    north = Math.max(0, -z - halfH),
    south = Math.max(0, z - halfH)
  if (west + east + north + south === 0) return h
  const n = rolling(x / 900, z / 900)
  h += smooth(north / 2600) * (160 + 2300 * n * n)
  h += smooth((west + east) / 1500) * (60 + 760 * n)
  if (south > 0) {
    // Headlands rise beside the bay and then give way to open sea.
    const land = (1 - bay(x)) * (1 - smooth((south - 500) / 900))
    h += land * smooth(south / 500) * (30 + 280 * n) - (1 - land) * Math.min(90, south * 0.1)
  }
  return h
}

const ellipse = (x: number, z: number, c: { x: number; y: number; rx: number; ry: number }) =>
  ((x - c.x) / c.rx) ** 2 + ((z - c.y) / c.ry) ** 2
const pool = { ...LANDMARKS.plungePool, ...POOL },
  pond = LANDMARKS.pond

/** The ground itself: `level` with a bed cut under the river, the plunge pool, the mill race and the pond. */
export function ground(x: number, z: number): number {
  let h = level(x, z),
    cut = 0
  if (z >= RIVER_HEAD.y && z < halfH + 60) {
    const across = Math.abs(x - river(z)) / riverWidth(z)
    if (across < 1) cut = RIVER_BED * (1 - across * across)
    const e = ellipse(x, z, pool)
    if (e < 1) cut = Math.max(cut, POOL_BED * (1 - e))
    const { from, to } = LANDMARKS.millRace
    if (z >= from && z <= to) {
      const a = Math.abs(x - raceCentre(z)) / RACE_HALF
      if (a < 1) cut = Math.max(cut, RACE_BED * (1 - a * a))
    }
  }
  const e = ellipse(x, z, pond)
  if (e < 1) cut = Math.max(cut, POND_BED * (1 - e))
  return h - cut
}

/** The river's surface at z: level with its banks at the middle of the stream, less the freeboard. */
export const riverSurface = (z: number) => level(river(z), z) - FREEBOARD
export const pondSurface = level(pond.x, pond.y) - FREEBOARD
export const poolSurface = riverSurface(RIVER_HEAD.y + 4)

/** The height of the water's surface over (x, z), or undefined where the ground is dry. */
export function waterOver(x: number, z: number): number | undefined {
  const g = ground(x, z)
  let top = -Infinity
  if (z >= RIVER_HEAD.y && z < halfH + 60) {
    if (Math.abs(x - river(z)) < riverWidth(z)) top = riverSurface(z)
    if (ellipse(x, z, pool) < 1) top = Math.max(top, poolSurface)
    const { from, to } = LANDMARKS.millRace
    if (z >= from && z <= to && Math.abs(x - raceCentre(z)) < RACE_HALF) top = Math.max(top, riverSurface(z))
  }
  if (ellipse(x, z, pond) < 1) top = Math.max(top, pondSurface)
  if (z > 880) top = Math.max(top, SEA)
  return top > g ? top : undefined
}

/** A bridge's deck: flat, a little above the higher bank. */
export function deck(x: number, z: number): number | undefined {
  for (const b of bridges)
    if (Math.abs(z - b) < 16 && Math.abs(x - river(b)) < 65) {
      const mid = river(b)
      return Math.max(level(mid - 65, b), level(mid + 65, b)) + 1.5
    }
  return undefined
}
/** What feet stand on: a bridge's deck where there is one, else the ground. */
export const footing = (x: number, z: number) => deck(x, z) ?? ground(x, z)

// ---- Meshes ---------------------------------------------------------------------------------------

/** One vertex: x, y, z, how far outside the map it is (0 inside), and its own colour (used outside the map). */
export const LAND_LAYOUT = [
  ['aPos', 3],
  ['aOut', 1],
  ['aTint', 3],
] as const
export interface Piece {
  data: Float32Array
  indices: Uint16Array
}

const outside = (x: number, z: number) =>
  Math.hypot(Math.max(0, Math.abs(x) - halfW), Math.max(0, Math.abs(z) - halfH))

function grid(
  x0: number,
  z0: number,
  cols: number,
  rows: number,
  step: number,
  vertex: (x: number, z: number) => [number, number, number, number],
  keep: (x: number, z: number) => boolean = () => true,
): Piece {
  const data = new Float32Array((cols + 1) * (rows + 1) * 7)
  let o = 0
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c <= cols; c++) {
      const x = x0 + c * step,
        z = z0 + r * step,
        [y, red, green, blue] = vertex(x, z)
      data[o++] = x
      data[o++] = y
      data[o++] = z
      data[o++] = outside(x, z)
      data[o++] = red
      data[o++] = green
      data[o++] = blue
    }
  const indices: number[] = []
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      if (!keep(x0 + (c + 0.5) * step, z0 + (r + 0.5) * step)) continue
      const i = r * (cols + 1) + c
      indices.push(i, i + cols + 1, i + 1, i + 1, i + cols + 1, i + cols + 2)
    }
  return { data, indices: new Uint16Array(indices) }
}

/** The map itself, in pieces small enough for 16-bit indices. `step` is the distance between vertices. */
export function mapPieces(step = 8, cells = 120): Piece[] {
  const pieces: Piece[] = [],
    cols = Math.ceil((halfW * 2) / step),
    rows = Math.ceil((halfH * 2) / step)
  for (let r = 0; r < rows; r += cells)
    for (let c = 0; c < cols; c += cells)
      pieces.push(
        grid(
          -halfW + c * step,
          -halfH + r * step,
          Math.min(cells, cols - c),
          Math.min(cells, rows - r),
          step,
          (x, z) => [ground(x, z), 0, 0, 0],
        ),
      )
  return pieces
}

const GRASS = [0.4, 0.62, 0.34],
  HEATH = [0.45, 0.4, 0.42],
  ROCK = [0.56, 0.54, 0.52],
  SNOW = [0.95, 0.97, 1],
  SAND = [0.86, 0.78, 0.55],
  WOOD = [0.25, 0.42, 0.28]
const blend = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * clamp(t))

/** The colour of country beyond the map: grass and woods low down, then heath, bare rock and snow. */
export function countryColour(x: number, z: number, h: number): [number, number, number] {
  const n = rolling(x / 260, z / 260),
    // Light from the north-west, as on the painted map.
    e = 30,
    slope = (level(x - e, z - e) - level(x + e, z + e)) / (2.83 * e),
    lit = clamp(0.86 + slope * 0.9, 0.55, 1.2)
  let c = blend(GRASS, WOOD, smooth((n - 0.45) / 0.2))
  c = blend(c, HEATH, smooth((h - 380) / 260))
  c = blend(c, ROCK, smooth((h - 700 - n * 200) / 260))
  c = blend(c, SNOW, smooth((h - 1250 - n * 150) / 120))
  c = blend(c, SAND, smooth((SEA + 14 - h) / 10))
  return [c[0] * lit, c[1] * lit, c[2] * lit]
}

/**
 * The country beyond the map as one coarse sheet, `reach` units out from the middle. It runs a little way in
 * under the map's own edge (and a little lower), so no gap shows where the two meet.
 */
export function countryPiece(reach = 5200, step = 80): Piece {
  const n = Math.ceil((reach * 2) / step),
    tuck = step * 1.5
  return grid(
    -reach,
    -reach,
    n,
    n,
    step,
    (x, z) => {
      const inside = Math.abs(x) < halfW && Math.abs(z) < halfH,
        h = level(x, z) - (inside ? 6 : 0)
      return [h, ...countryColour(x, z, h)]
    },
    (x, z) => Math.abs(x) > halfW - tuck || Math.abs(z) > halfH - tuck,
  )
}

/** The three bridges' decks: the map's own painting of each, lifted level across the stream. */
export function bridgePieces(): Piece[] {
  return bridges.map((b) => {
    const mid = river(b),
      y = deck(mid, b)!
    return stretch(
      grid(0, 0, 1, 1, 1, () => [y, 0, 0, 0]),
      mid - 64,
      b - 24,
      128,
      48,
    )
  })
}
/** Moves a one-cell piece to (x, z) and makes it w by d. */
function stretch(p: Piece, x: number, z: number, w: number, d: number): Piece {
  for (let i = 0; i < p.data.length; i += 7) {
    p.data[i] = x + p.data[i] * w
    p.data[i + 2] = z + p.data[i + 2] * d
    p.data[i + 3] = 0
  }
  return p
}
