// The pencil marks on the valley map: up to three real things just past the edge of what the child has walked. A mark
// only ever stands where its thing truly is, and says something to wonder about, never a name. Pure: no DOM.
import type { Game, Id } from '../game'
import { river } from '../land'
import { kinCall } from './calls'
import { isEmerged } from './emergence'
import { CELL_SIZE, EXPLORE_COLS, EXPLORE_ROWS, cellCentre, isExplored } from './explore'
import { BOUNDS, LANDMARKS, RIVER_HEAD, heightAt } from './geography'
import { HIDING, hidingSpot } from './kinpage'
import type { Curiosity, Point } from './types'

export interface MapSign extends Point {
  kind: 'kin' | 'water' | 'high'
  line: string
  /** The nearest ground the child has walked: where "Go and see" leads. The last steps are theirs. */
  edge: Point
}

/** How far past walked ground the map looks (world units), so a mark is only ever for something close. */
const PEEK = 230
/** The map never zooms in closer than this many world units across. */
const CLOSEST = 1000
/** Marks and pins stand this share of the map's width apart: a finger wide on a phone. */
const APART = 0.14
/** Ground at least this many metres above the meadow counts as high. */
const HIGH = 25

const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

/** Has the child walked through the map square that holds this point? */
export function walked(c: Curiosity, p: Point): boolean {
  return isExplored(c, Math.floor((p.x + BOUNDS.halfW) / CELL_SIZE.w), Math.floor((p.y + BOUNDS.halfH) / CELL_SIZE.h))
}

/** The nearest walked square to a point, by its middle. Null on an empty map. */
export function nearestWalked(c: Curiosity, p: Point): Point | null {
  let best: Point | null = null,
    score = Infinity
  for (let row = 0; row < EXPLORE_ROWS; row++)
    for (let col = 0; col < EXPLORE_COLS; col++) {
      if (!isExplored(c, col, row)) continue
      const at = cellCentre(col, row),
        d = dist(at, p)
      if (d < score) {
        score = d
        best = at
      }
    }
  return best
}

/** The part of the valley a map shows: its middle, and how wide and tall it is in world units. */
export interface MapView extends Point {
  w: number
  h: number
}
export const WHOLE: MapView = { x: 0, y: 0, w: BOUNDS.halfW * 2, h: BOUNDS.halfH * 2 }

/** The map starts close in and grows as the child walks: all walked ground, the hero, and a little of what is past it. */
export function mapView(g: Game): MapView {
  const c = g.curiosity
  let x0 = g.position.x,
    x1 = x0,
    y0 = g.position.y,
    y1 = y0
  if (c)
    for (let row = 0; row < EXPLORE_ROWS; row++)
      for (let col = 0; col < EXPLORE_COLS; col++) {
        if (!isExplored(c, col, row)) continue
        const at = cellCentre(col, row)
        x0 = Math.min(x0, at.x)
        x1 = Math.max(x1, at.x)
        y0 = Math.min(y0, at.y)
        y1 = Math.max(y1, at.y)
      }
  const ratio = WHOLE.w / WHOLE.h
  const w = Math.min(WHOLE.w, Math.max(CLOSEST, x1 - x0 + PEEK * 2, (y1 - y0 + PEEK * 2) * ratio)),
    h = w / ratio
  // The middle of the walked ground, moved in so the map never shows past the valley's own edge.
  const keep = (at: number, half: number, size: number) => Math.min(half - size / 2, Math.max(size / 2 - half, at))
  return { x: keep((x0 + x1) / 2, BOUNDS.halfW, w), y: keep((y0 + y1) / 2, BOUNDS.halfH, h), w, h }
}
/** Is a point on this map, far enough in for a mark to stand whole? */
export const onMap = (v: MapView, p: Point, inset = 0.07) =>
  Math.abs(p.x - v.x) <= v.w * (0.5 - inset) && Math.abs(p.y - v.y) <= v.h * (0.5 - inset)

const riverPoints: Point[] = []
for (let y = RIVER_HEAD.y; y < BOUNDS.halfH - 20; y += 40) riverPoints.push({ x: river(y), y })
const highPoints: Point[] = []
for (let row = 1; row < EXPLORE_ROWS - 1; row++)
  for (let col = 1; col < EXPLORE_COLS - 1; col++) {
    const at = cellCentre(col, row)
    if (heightAt(at.x, at.y) >= HIGH) highPoints.push(at)
  }

/** The marks to draw now. `taken` are spots on the map that already hold a button (the cottage). */
export function mapSigns(g: Game, view: MapView, taken: Point[] = []): MapSign[] {
  const c = g.curiosity
  if (!c?.explored) return []
  const signs: MapSign[] = []
  const add = (kind: MapSign['kind'], spots: (Point & { line: string })[], order: 'near' | 'given') => {
    const open = spots
      .filter((p) => !walked(c, p) && onMap(view, p) && [...taken, ...signs].every((q) => dist(p, q) >= APART * view.w))
      .map((p) => ({ p, edge: nearestWalked(c, p)! }))
      .filter(({ edge }) => edge)
    if (order === 'near') open.sort((a, b) => dist(a.p, a.edge) - dist(b.p, b.edge))
    const first = open[0]
    if (first) signs.push({ kind, x: first.p.x, y: first.p.y, line: first.p.line, edge: first.edge })
  }
  // The kin the child is led to comes first, then whichever other hides closest to walked ground.
  const called = kinCall(g)?.id
  const kin = (Object.keys(HIDING) as Id[]).filter((id) => id !== 'pip' && !isEmerged(g, id))
  const hideout = (id: Id) => ({ ...hidingSpot(g, id), line: `Someone is hiding ${HIDING[id].where}.` })
  if (called && kin.includes(called)) add('kin', [hideout(called)], 'given')
  if (!signs.length) add('kin', kin.map(hideout), 'near')
  add(
    'water',
    [
      ...riverPoints.map((p) => ({ ...p, line: 'Water runs past here. Where does it come from?' })),
      { x: LANDMARKS.pond.x, y: LANDMARKS.pond.y, line: 'Still water lies here. Who lives in it?' },
    ],
    'near',
  )
  add('high', highPoints.map((p) => ({ ...p, line: 'The ground climbs up here. What could you see from the top?' })), 'near')
  return signs
}
