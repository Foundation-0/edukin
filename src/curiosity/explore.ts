// Which parts of the map the player has walked through, as a 64 x 48 bitset over BOUNDS.
// Stored as base64 in `Curiosity.explored` so it saves as a short string (384 bytes, 512 characters).
// markExplored runs every step, so the decoded bytes are cached and the string is only rebuilt when a
// new cell turns up.
import { BOUNDS } from './geography'
import type { Curiosity } from './types'

export const EXPLORE_COLS = 64
export const EXPLORE_ROWS = 48
const BYTES = (EXPLORE_COLS * EXPLORE_ROWS) / 8
const CELL_W = (BOUNDS.halfW * 2) / EXPLORE_COLS
const CELL_H = (BOUNDS.halfH * 2) / EXPLORE_ROWS

let cacheKey = ''
let cacheBytes = new Uint8Array(BYTES)

function decode(text: string): Uint8Array {
  if (text === cacheKey) return cacheBytes
  const bytes = new Uint8Array(BYTES)
  try {
    const raw = text ? atob(text) : ''
    for (let i = 0; i < Math.min(raw.length, BYTES); i++) bytes[i] = raw.charCodeAt(i)
  } catch {
    // A damaged save reads as an unexplored map.
  }
  cacheKey = text
  cacheBytes = bytes
  return bytes
}
function encode(bytes: Uint8Array): string {
  let s = ''
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i])
  return btoa(s)
}
const bit = (bytes: Uint8Array, col: number, row: number) => {
  const i = row * EXPLORE_COLS + col
  return (bytes[i >> 3] >> (i & 7)) & 1
}

/** The cell that holds a world point, or null outside the map. */
export function cellOf(x: number, y: number): { col: number; row: number } | null {
  if (!(Math.abs(x) < BOUNDS.halfW && Math.abs(y) < BOUNDS.halfH)) return null
  return { col: Math.floor((x + BOUNDS.halfW) / CELL_W), row: Math.floor((y + BOUNDS.halfH) / CELL_H) }
}
/** Centre of a cell in world units. */
export const cellCentre = (col: number, row: number) => ({
  x: -BOUNDS.halfW + (col + 0.5) * CELL_W,
  y: -BOUNDS.halfH + (row + 0.5) * CELL_H,
})
export const CELL_SIZE = { w: CELL_W, h: CELL_H }

/** Marks the cells within `radius` cells of a point. Returns true when at least one was new. */
export function markExplored(c: Curiosity, x: number, y: number, radius = 1): boolean {
  const at = cellOf(x, y)
  if (!at) return false
  const bytes = decode(c.explored)
  let fresh = false
  const reach = radius + 0.5
  for (let row = Math.max(0, at.row - radius); row <= Math.min(EXPLORE_ROWS - 1, at.row + radius); row++)
    for (let col = Math.max(0, at.col - radius); col <= Math.min(EXPLORE_COLS - 1, at.col + radius); col++) {
      if (Math.hypot(col - at.col, row - at.row) > reach) continue
      if (bit(bytes, col, row)) continue
      const i = row * EXPLORE_COLS + col
      bytes[i >> 3] |= 1 << (i & 7)
      fresh = true
    }
  if (fresh) {
    c.explored = encode(bytes)
    cacheKey = c.explored
  }
  return fresh
}

export function isExplored(c: Curiosity, col: number, row: number): boolean {
  if (col < 0 || row < 0 || col >= EXPLORE_COLS || row >= EXPLORE_ROWS) return false
  return bit(decode(c.explored), col, row) === 1
}

/** Share of the map explored, 0 to 1. */
export function exploredFraction(c: Curiosity): number {
  const bytes = decode(c.explored)
  let n = 0
  for (let i = 0; i < EXPLORE_COLS * EXPLORE_ROWS; i++) n += (bytes[i >> 3] >> (i & 7)) & 1
  return n / (EXPLORE_COLS * EXPLORE_ROWS)
}

/** Fills the whole map in, as at the summit viewpoint. */
export function revealAll(c: Curiosity): void {
  const bytes = new Uint8Array(BYTES).fill(255)
  c.explored = encode(bytes)
  cacheKey = c.explored
  cacheBytes = bytes
}
