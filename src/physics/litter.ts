/**
 * Litter: where loose things lie on the ground. It is a pure function of the world seed and the cell, so
 * nothing about it is ever saved. Sticks and fallen leaves lie under trees, cones under conifers, and
 * pebbles on sand, on paths and beside water. Open grass has none, and nothing lies on water or in a wall.
 */
import type { LooseKind } from './bodies'
import { hash2 } from './num'
import type { GroundKind } from './types'

export interface LitterProbe {
  ground: GroundKind
  underTree: boolean
  underConifer: boolean
  nearWater: boolean
}

export interface LitterItem {
  kind: LooseKind
  x: number
  y: number
  key: string
}

/** Side of one litter cell, map units. */
export const LITTER_CELL = 128

/** The most things one cell can hold. */
const MAX_ITEMS = 2

/** A repeatable number, 0 <= r < 1, for one use (`salt`) inside one cell. */
const pick = (cx: number, cy: number, seed: number, salt: number): number =>
  hash2(cx, cy, (seed | 0) ^ Math.imul(salt + 1, 0x3c6ef372))

function kindAt(p: LitterProbe, r: number): LooseKind | null {
  if (p.ground === 'water' || p.ground === 'wall') return null
  const kinds: LooseKind[] = []
  if (p.underConifer) kinds.push('cone')
  if (p.underTree) kinds.push('stick', 'leaf')
  if (kinds.length === 0 && (p.ground === 'sand' || p.ground === 'path' || p.nearWater)) kinds.push('pebble')
  if (kinds.length === 0) return null
  return kinds[Math.min(kinds.length - 1, Math.floor(r * kinds.length))]
}

/** 0 to 2 items for a cell: sticks and leaves under trees, cones under conifers, pebbles on sand and paths. */
export function litterIn(
  cx: number,
  cy: number,
  seed: number,
  probe: (x: number, y: number) => LitterProbe,
): LitterItem[] {
  const out: LitterItem[] = []
  const tries = Math.floor(pick(cx, cy, seed, 0) * (MAX_ITEMS + 1))
  for (let i = 0; i < tries; i++) {
    const x = (cx + pick(cx, cy, seed, 1 + i * 3)) * LITTER_CELL
    const y = (cy + pick(cx, cy, seed, 2 + i * 3)) * LITTER_CELL
    const kind = kindAt(probe(x, y), pick(cx, cy, seed, 3 + i * 3))
    if (kind) out.push({ kind, x, y, key: kind + ':' + cx + ':' + cy + ':' + i })
  }
  return out
}
