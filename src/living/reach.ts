import { Trails, type Point } from '../land'
import { specimensOf } from './specimens'
import type { Specimen, TaxonId } from './types'

/** Half the gap between a reach's two stakes: 10 m is 20 world units. */
export const STAKE_GAP = 10
/** The twin bean beds, where the walking grid has one more solid thing. */
export const BEANS_AT = { x: 49, y: 69 }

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

/**
 * What a walker can get to on one walking grid: the ground flooded from where they stand, the spot to stand at
 * to look at a specimen, and whether anyone can stand within reach of it at all. The world floods again
 * whenever the stepping stones or the cave open or close.
 */
export class Reach {
  readonly open: Uint8Array
  private standing = new Map<string, boolean>()
  constructor(
    readonly paths: Trails,
    from: Point,
  ) {
    this.open = new Uint8Array(paths.walls.length)
    this.flood(from)
  }
  flood(from: Point) {
    const { paths, open } = this
    open.fill(0)
    const q = new Int32Array(open.length)
    let end = 1
    q[0] = paths.index(from.x, from.y)
    open[q[0]] = 1
    for (let i = 0; i < end; i++)
      for (const d of [-1, 1, -paths.cols, paths.cols]) {
        const k = q[i] + d
        if (k >= 0 && k < open.length && !open[k] && !paths.walls[k]) {
          open[k] = 1
          q[end++] = k
        }
      }
    this.standing.clear()
  }
  /** The reachable spot nearest `from` where the specimen is within reach (less `slack`), if there is one. */
  standNear(s: Specimen, from: Point, slack = 0): Point | undefined {
    const { paths, open } = this,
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
  /**
   * Whether anyone can stand within reach of the specimen, so that it can be looked at closely. A specimen nobody
   * can get within reach of (the outer rows of the border forest) is scenery.
   */
  inspectable(s: Specimen) {
    let ok = this.standing.get(s.id)
    if (ok === undefined) {
      ok = s.taxon === 'bridge' || !!this.standNear(s, s)
      this.standing.set(s.id, ok)
    }
    return ok
  }
}

let live: Reach | undefined
/** The world hands over its Reach when it starts, so the field guide uses the same ground the hero walks on. */
export function useReach(r: Reach | undefined) {
  live = r
}

/** Whether a specimen can be looked at closely on the live world's grid. Without a world running, every one counts. */
export function inspectable(s: Specimen, reach: Reach | undefined = live) {
  return !reach || reach.inspectable(s)
}

/**
 * The closest specimen of a taxon that can be looked at closely, by straight distance among those with a
 * reachable standing spot. Without a world running there is no grid to ask, so every specimen counts.
 */
export function nearestInspectable(
  taxonId: TaxonId,
  from: Point,
  reach: Reach | undefined = live,
): { s: Specimen; distance: number } | null {
  let best: Specimen | null = null,
    least = Infinity
  for (const s of specimensOf('valley')) {
    if (s.taxon !== taxonId) continue
    const d = Math.hypot(s.x - from.x, s.y - from.y)
    if (d >= least || (reach && !reach.inspectable(s))) continue
    ;[best, least] = [s, d]
  }
  return best ? { s: best, distance: least } : null
}
