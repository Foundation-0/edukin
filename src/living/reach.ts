import { Trails, type Block, type Point } from '../land'
import { specimenBlocks, specimensOf } from './specimens'
import type { Specimen, TaxonId } from './types'

/** Half the gap between a reach's two stakes: 10 m is 20 world units. */
export const STAKE_GAP = 10
/** The twin bean beds, where the walking grid has one more solid thing. */
export const BEANS_AT = { x: 49, y: 69 }

let grid: Trails | undefined
/** The walking grid every walk, tap route and map waypoint shares: the land, every specimen's box, the beds. */
export function walkingGrid() {
  return (grid ??= new Trails([
    ...specimenBlocks('valley'),
    { x: BEANS_AT.x, y: BEANS_AT.y - 7, rx: 27, ry: 6 } satisfies Block,
  ]))
}

/** How far someone standing at `at` is from a specimen: from its collision box, its stakes or its spot. */
export function gapFrom(at: Point, s: Specimen) {
  const dx = Math.abs(at.x - s.x),
    dy = at.y - s.y
  if (s.block)
    return Math.hypot(Math.max(0, dx - s.block.rx), Math.max(0, Math.abs(dy - s.block.dy) - s.block.ry))
  return Math.hypot(dx, s.kind === 'water' ? Math.max(0, Math.abs(dy) - STAKE_GAP) : dy)
}
/** How close you must be to look closely at a specimen. */
export const reachOf = (s: Specimen) =>
  s.taxon === 'waterlily' || s.taxon === 'bridge' ? 40 : s.taxon === 'cottage' ? 22 : s.block ? 16 : 24

/** One flood per connected stretch of ground: any cell inside a flood shares it, so the cache stays small. */
const floods: Uint8Array[] = []
/** The ground someone starting at `from` can get to at all, found by flooding the walking grid. */
function openFrom(from: Point) {
  const paths = walkingGrid(),
    first = paths.index(from.x, from.y)
  let open = floods.find((f) => f[first])
  if (open) return open
  open = new Uint8Array(paths.walls.length)
  const q = [first]
  open[first] = 1
  for (let i = 0; i < q.length; i++)
    for (const d of [-1, 1, -paths.cols, paths.cols]) {
      const k = q[i] + d
      if (k >= 0 && k < open.length && !open[k] && !paths.walls[k]) {
        open[k] = 1
        q.push(k)
      }
    }
  floods.push(open)
  return open
}

/** The reachable spot nearest `from` where the specimen is within reach (less `slack`), if there is one. */
export function standNear(s: Specimen, from: Point, start: Point, slack = 0): Point | undefined {
  const paths = walkingGrid(),
    open = openFrom(start),
    R = reachOf(s) + (s.block ? Math.max(s.block.rx, Math.abs(s.block.dy) + s.block.ry) : STAKE_GAP) + 8,
    step = Trails.step
  let best: Point | undefined,
    score = Infinity
  for (let y = Math.round((s.y - R) / step) * step; y <= s.y + R; y += step)
    for (let x = Math.round((s.x - R) / step) * step; x <= s.x + R; x += step) {
      if (!paths.walkable(x, y) || !open[paths.index(x, y)]) continue
      const at = { x, y }
      if (gapFrom(at, s) >= reachOf(s) - slack) continue
      const d = Math.hypot(at.x - from.x, at.y - from.y)
      if (d < score) {
        best = at
        score = d
      }
    }
  return best
}

const standing = new Map<string, boolean>()
/** Bound the reach cache: a long session must not grow it without limit. */
const STANDING_MAX = 4000
/**
 * Whether anyone can stand within reach of the specimen, so that it can be looked at closely. A specimen nobody
 * can get within reach of (the outer rows of the border forest, whose trunks stand past the walkable edge) is
 * scenery. `start` is where the walker begins, which fixes which stretch of ground counts as reachable.
 */
export function inspectable(s: Specimen, start: Point = { x: 0, y: 0 }) {
  // Key by the stretch of ground, not the exact cell, so walking about does not grow the cache.
  const key = s.id + '@' + floods.indexOf(openFrom(start))
  let ok = standing.get(key)
  if (ok === undefined) {
    ok = s.taxon === 'bridge' || !!standNear(s, s, start)
    if (standing.size > STANDING_MAX) standing.clear()
    standing.set(key, ok)
  }
  return ok
}

/**
 * The closest specimen of a taxon that can be looked at closely from where `from` stands, by straight distance
 * among those with a reachable standing spot. The field guide uses it so it never points at scenery.
 */
export function nearestInspectable(taxonId: TaxonId, from: Point): { s: Specimen; distance: number } | null {
  let best: Specimen | null = null,
    least = Infinity
  for (const s of specimensOf('valley')) {
    if (s.taxon !== taxonId || !inspectable(s, from)) continue
    const d = Math.hypot(s.x - from.x, s.y - from.y)
    if (d < least) [best, least] = [s, d]
  }
  return best ? { s: best, distance: least } : null
}

/**
 * The walkable cell nearest `at`, searching outward ring by ring. An old save can leave the hero standing
 * on ground a later valley has blocked; loading puts the hero on the nearest open cell instead of the
 * origin. Falls back to the origin only when no open cell is found nearby.
 */
export function nearestOpenCell(at: Point): Point {
  const paths = walkingGrid(),
    step = Trails.step
  if (paths.walkable(at.x, at.y)) return { x: at.x, y: at.y }
  for (let r = step; r <= step * 60; r += step) {
    let best: Point | undefined,
      score = Infinity
    for (let y = at.y - r; y <= at.y + r; y += step)
      for (let x = at.x - r; x <= at.x + r; x += step) {
        if (Math.abs(x - at.x) !== r && Math.abs(y - at.y) !== r) continue
        if (!paths.walkable(x, y)) continue
        const d = (x - at.x) ** 2 + (y - at.y) ** 2
        if (d < score) {
          best = { x, y }
          score = d
        }
      }
    if (best) return best
  }
  return { x: 0, y: 0 }
}
