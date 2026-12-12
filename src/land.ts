import type { Id } from './game'

export interface Point {
  x: number
  y: number
}
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
export const halfW = 620,
  halfH = 468
export const home = { x: -155, y: -61 },
  sign = { x: 45, y: -36 }
export const wild: (Point & { id: Id })[] = [
  { id: 'ember', x: -103, y: 46 },
  { id: 'volt', x: 82, y: -75 },
  { id: 'dew', x: 111, y: 73 },
  { id: 'stone', x: -369, y: -114 },
  { id: 'luna', x: -77, y: -327 },
  { id: 'pip', x: 324, y: -111 },
  { id: 'stone', x: 389, y: 212 },
  { id: 'ember', x: -224, y: 273 },
  { id: 'volt', x: -415, y: 122 },
  { id: 'dew', x: 138, y: 286 },
]
export const bridges = [-260, 4, 264]
export const river = (y: number) =>
  180 + 20 * Math.sin(y * 0.018 + 0.3) + 14 * Math.sin(y * 0.036 - 1) + y * 0.075
export const riverWidth = (y: number) => 33 + 5 * Math.cos(y * 0.033) + 4 * Math.sin(y * 0.065)
export function water(x: number, y: number) {
  return Math.abs(x - river(y)) < riverWidth(y)
}
export const onBridge = (x: number, y: number) =>
  bridges.some((b) => Math.abs(y - b) < 16 && Math.abs(x - river(b)) < 65)
export function region({ x, y }: Point) {
  if (y < -204) return 'Starfall Ridge'
  if (x < -257) return 'Crystal Grove'
  if (x > river(y) + 30) return 'Willow Banks'
  if (y > 182) return 'Amber Orchard'
  return 'Sunleaf Meadow'
}
export const trails = [
  'M-523 142 Q-443 120 -401 40 Q-353 -22 -270 -8 C-184 6 -143 -26 -75 -12 Q-20 1 5 0 C80 0 99 7 172 4 Q255 0 323 20 Q420 38 477 -44',
  'M-156 -65 Q-148 -29 -118 -17',
  'M-411 33 Q-438 -72 -369 -113 T-301 -258 Q-215 -279 -110 -285 C-12 -280 63 -250 138 -260 Q251 -271 385 -305',
  'M-79 -333 Q-80 -309 -110 -285',
  'M10 0 C-10 -61 -7 -90 10 -125 Q47 -192 -14 -274',
  'M-14 0 Q0 42 -18 85 Q-46 176 -2 238 Q14 288 -71 325',
  'M-414 79 Q-352 169 -334 225 C-267 292 -127 239 -1 258 Q81 273 190 264 Q305 255 379 234 T477 124',
  'M355 -298 C283 -228 311 -93 335 18 C355 102 315 161 380 233',
]
export type Block = { x: number; y: number; rx: number; ry: number }
export function blocked(x: number, y: number, blocks: Block[]) {
  return (
    Math.abs(x) > halfW - 50 ||
    Math.abs(y) > halfH - 45 ||
    (water(x, y) && !onBridge(x, y)) ||
    blocks.some((b) => Math.abs(x - b.x) <= b.rx && Math.abs(y - b.y) <= b.ry)
  )
}

// The same collision grid governs keyboard travel, tap routes and map waypoints.
export class Trails {
  static readonly step = 4
  readonly cols = (halfW * 2) / Trails.step
  readonly rows = (halfH * 2) / Trails.step
  readonly walls = new Uint8Array(this.cols * this.rows)
  constructor(blocks: Block[]) {
    for (let i = 0; i < this.walls.length; i++) {
      const { x, y } = this.pos(i)
      this.walls[i] = Number(blocked(x, y, blocks))
    }
  }
  pos(i: number) {
    return { x: (i % this.cols) * Trails.step - halfW, y: Math.floor(i / this.cols) * Trails.step - halfH }
  }
  index(x: number, y: number) {
    return Math.round((y + halfH) / Trails.step) * this.cols + Math.round((x + halfW) / Trails.step)
  }
  walkable(x: number, y: number) {
    return Math.abs(x) < halfW && Math.abs(y) < halfH && !this.walls[this.index(x, y)]
  }
  route(from: Point, to: Point) {
    const start = this.index(from.x, from.y),
      { cols, walls } = this
    const parent = new Int32Array(walls.length).fill(-1),
      q = new Int32Array(walls.length)
    let best = start,
      score = Infinity,
      end = 1
    q[0] = parent[start] = start
    for (let i = 0; i < end; i++) {
      const id = q[i],
        p = this.pos(id),
        d = (p.x - to.x) ** 2 + (p.y - to.y) ** 2
      if (d < score) {
        best = id
        score = d
      }
      if (score <= 8) break
      for (const delta of [-1, 1, -cols, cols, cols + 1, cols - 1, 1 - cols, -cols - 1]) {
        const k = id + delta
        if (parent[k] !== -1 || walls[k]) continue
        if (Math.abs(delta) > 1 && Math.abs(delta) !== cols) {
          const v = Math.sign(delta) * cols
          if (walls[id + v] || walls[k - v]) continue
        }
        q[end++] = k
        parent[k] = id
      }
    }
    const path: Point[] = []
    for (let i = best; i !== start; i = parent[i]) path.push(this.pos(i))
    return path.reverse()
  }
}
