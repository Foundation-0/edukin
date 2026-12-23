// The unwalked part of the valley map: soft paper with a ragged edge, and the little pencil marks that stand in it.
import { rng, sheet, painter } from './pixel'
import { EXPLORE_COLS, EXPLORE_ROWS, isExplored } from '../curiosity/explore'
import type { Curiosity } from '../curiosity/types'

/** The fog is painted in blocks this many canvas pixels wide, to match the pixel look of the ground under it. */
const BLOCK = 4
const PAPER = '#eadcb4',
  GRAIN = '#e2d2a4',
  CURL = '#d3bd8b',
  EDGE = '#a98a5c',
  SHADE = '#d9c596'

let made: { key: string; canvas: HTMLCanvasElement } | undefined

/** Smooth random values on a grid, 0 to 1. The same map always gets the same edge. */
function noise(cols: number, rows: number, seed: number) {
  const r = rng(seed),
    v = Array.from({ length: (cols + 2) * (rows + 2) }, () => r())
  return (x: number, y: number) => {
    const i = Math.floor(x),
      j = Math.floor(y),
      u = x - i,
      w = y - j,
      at = (a: number, b: number) => v[b * (cols + 2) + a]
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w
  }
}

/** The fog for this map, as a picture of the map's own size. Painted once and kept until more ground is walked. */
export function fogSheet(c: Curiosity, width: number, height: number): HTMLCanvasElement {
  const key = `${width}x${height}:${c.explored}`
  if (made?.key === key) return made.canvas
  const cols = Math.ceil(width / BLOCK),
    rows = Math.ceil(height / BLOCK)
  const wide = noise(Math.ceil(cols / 7) + 1, Math.ceil(rows / 7) + 1, 91),
    fine = noise(Math.ceil(cols / 2) + 1, Math.ceil(rows / 2) + 1, 57)
  const open = (col: number, row: number) =>
    isExplored(c, Math.min(EXPLORE_COLS - 1, Math.max(0, col)), Math.min(EXPLORE_ROWS - 1, Math.max(0, row))) ? 1 : 0
  const foggy = new Uint8Array(cols * rows)
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      // How walked this block is, blended between the four nearest map squares, with the edge torn by the noise.
      const cx = ((x + 0.5) / cols) * EXPLORE_COLS - 0.5,
        cy = ((y + 0.5) / rows) * EXPLORE_ROWS - 0.5,
        i = Math.floor(cx),
        j = Math.floor(cy),
        u = cx - i,
        w = cy - j
      const near = (open(i, j) * (1 - u) + open(i + 1, j) * u) * (1 - w) + (open(i, j + 1) * (1 - u) + open(i + 1, j + 1) * u) * w
      const torn = near >= 1 ? 1 : near + (wide(x / 7, y / 7) - 0.5) * 0.5 + (fine(x / 2, y / 2) - 0.5) * 0.3
      foggy[y * cols + x] = torn < 0.42 ? 1 : 0
    }
  const ctx = sheet(width, height),
    { box } = painter(ctx),
    r = rng(23)
  const fogAt = (x: number, y: number) => x < 0 || y < 0 || x >= cols || y >= rows || foggy[y * cols + x] === 1
  for (let y = 0; y < rows; y++)
    for (let x = 0; x < cols; x++) {
      const grain = r()
      if (!foggy[y * cols + x]) continue
      const rim = !fogAt(x - 1, y) || !fogAt(x + 1, y) || !fogAt(x, y - 1) || !fogAt(x, y + 1)
      const inner = !rim && (!fogAt(x - 2, y) || !fogAt(x + 2, y) || !fogAt(x, y - 2) || !fogAt(x, y + 2))
      box(x * BLOCK, y * BLOCK, BLOCK, BLOCK, rim ? EDGE : inner ? SHADE : grain < 0.06 ? GRAIN : PAPER)
    }
  // Little curls of mist, loosely spaced, wherever there is room for a whole one.
  const curl = ['0,1', '1,0', '2,0', '3,1', '4,1', '5,0', '6,0', '7,1'].map((p) => p.split(',').map(Number))
  for (let gy = 6; gy < rows - 6; gy += 17)
    for (let gx = 5; gx < cols - 12; gx += 26) {
      const x = gx + Math.floor(r(14)),
        y = gy + Math.floor(r(9))
      if (![0, 3, 7].every((k) => [-3, 0, 3].every((d) => fogAt(x + k, y + d)))) continue
      for (const [dx, dy] of curl) box((x + dx) * BLOCK, (y + dy) * BLOCK, BLOCK, BLOCK, CURL)
    }
  made = { key, canvas: ctx.canvas }
  return ctx.canvas
}

const marks = new Map<string, string>()
/** A pencil mark: a tuft with two eyes, a wavy line or a little peak. */
export function pencilMark(kind: 'kin' | 'water' | 'high'): string {
  let url = marks.get(kind)
  if (url) return url
  const ctx = sheet(20, 20),
    { box, line } = painter(ctx),
    ink = '#5d4123',
    soft = '#a07c4c'
  if (kind === 'kin') {
    // Blades of long grass, and somebody looking out between them.
    line(3, 17, 5, 5, ink)
    line(6, 17, 7, 9, soft)
    line(16, 17, 14, 4, ink)
    line(13, 17, 13, 10, soft)
    line(10, 5, 10, 2, soft)
    line(1, 17, 1, 11, soft)
    line(18, 17, 18, 10, soft)
    box(8, 11, 2, 3, ink)
    box(11, 11, 2, 3, ink)
    box(1, 18, 18, 1, ink)
  } else if (kind === 'water') {
    for (const [y, x] of [[5, 2], [10, 4], [15, 1]] as const) {
      const c = y === 10 ? ink : soft
      line(x, y + 1, x + 3, y - 1, c)
      line(x + 3, y - 1, x + 7, y + 1, c)
      line(x + 7, y + 1, x + 10, y - 1, c)
      line(x + 10, y - 1, x + 14, y + 1, c)
    }
  } else {
    line(1, 17, 8, 4, ink)
    line(8, 4, 13, 12, ink)
    line(11, 10, 14, 6, soft)
    line(14, 6, 19, 17, ink)
    line(6, 8, 8, 10, soft)
    line(8, 10, 10, 7, soft)
    box(1, 18, 18, 1, ink)
  }
  url = ctx.canvas.toDataURL()
  marks.set(kind, url)
  return url
}
