import type { Id } from './game'
import { PLACES, LANDMARKS, RIVER_HEAD, placeAt, heightAt } from './curiosity/geography'

export interface Point {
  x: number
  y: number
}
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)
// The same numbers as BOUNDS in curiosity/geography.ts (a test pins them). They are written out here
// because geography.ts imports this file for `river`, and a module cycle must not read BOUNDS while
// the modules load. Everything else from geography is read only inside functions.
export const halfW = 1240,
  halfH = 936
export const home = { x: -155, y: -61 },
  sign = { x: 45, y: -36 },
  /** Where the airship is tied up. */
  mooring = { x: -55, y: -43, id: 'airship' as const }
/**
 * Where wild companions live once their kind has emerged, each in a place that suits it: Spriglets among the
 * Old Wood bluebells and the orchard, Rillips by the river, the pond and the plunge pool, Cindrifts on warm
 * heath and grove ground, Shardles among the grove rocks and by the cave mouth, Zipfinches at the lodestone
 * side and the mill, Horolunes at the stone ring and on the summit. Each wanders a little round its spot
 * (WILD_WANDER) on walkable ground.
 */
export const wild: (Point & { id: Id })[] = [
  { id: 'dew', x: 111, y: 73 },
  { id: 'stone', x: -369, y: -114 },
  { id: 'luna', x: -77, y: -327 },
  { id: 'pip', x: 324, y: -111 },
  { id: 'stone', x: 389, y: 212 },
  { id: 'ember', x: -224, y: 273 },
  { id: 'volt', x: -415, y: 122 },
  { id: 'dew', x: 138, y: 286 },
  // The wider valley.
  { id: 'pip', x: 760, y: -560 },
  { id: 'dew', x: -424, y: 640 },
  { id: 'dew', x: 180, y: -744 },
  { id: 'ember', x: -960, y: 60 },
  { id: 'stone', x: 176, y: -796 },
  { id: 'volt', x: 360, y: 640 },
  { id: 'luna', x: -247, y: -860 },
]
/** How far (world units) a wild companion wanders from its spot. */
export const WILD_WANDER = 26
export const bridges = [-260, 4, 264]
export const river = (y: number) =>
  180 + 20 * Math.sin(y * 0.018 + 0.3) + 14 * Math.sin(y * 0.036 - 1) + y * 0.075
export const riverWidth = (y: number) => 33 + 5 * Math.cos(y * 0.033) + 4 * Math.sin(y * 0.065)

const smooth = (t: number) => t * t * (3 - 2 * t)
const clamp01 = (t: number) => Math.min(1, Math.max(0, t))

/** Half width of the mill race in units (a narrow channel next to the river). */
export const RACE_HALF = 7
/** The plunge pool at the foot of the falls: an ellipse joined to the river, south of the river head only. */
export const POOL = { rx: 58, ry: 30 }
/** x of the mill race's centre line at y. It leaves the river's centre at `from`, runs `offset` east of it, and rejoins at `to`. */
export function raceCentre(y: number) {
  const { from, to, offset } = LANDMARKS.millRace
  return river(y) + offset * smooth(clamp01((y - from) / 60)) * smooth(clamp01((to - y) / 60))
}
const ellipse = (x: number, y: number, c: { x: number; y: number; rx: number; ry: number }) =>
  ((x - c.x) / c.rx) ** 2 + ((y - c.y) / c.ry) ** 2

export const inPond = (x: number, y: number) => ellipse(x, y, LANDMARKS.pond) < 1
export const inPool = (x: number, y: number) =>
  y >= RIVER_HEAD.y && ellipse(x, y, { ...LANDMARKS.plungePool, ...POOL }) < 1
export const inRace = (x: number, y: number) => {
  const { from, to } = LANDMARKS.millRace
  return y >= from && y <= to && Math.abs(x - raceCentre(y)) < RACE_HALF
}
/**
 * Where there is water. The river runs south of RIVER_HEAD only (the waterfall is its source), with a
 * plunge pool round LANDMARKS.plungePool; there is also the reed pond and the mill race.
 */
export function water(x: number, y: number) {
  if (y >= RIVER_HEAD.y && Math.abs(x - river(y)) < riverWidth(y)) return true
  return inPool(x, y) || inPond(x, y) || inRace(x, y)
}
export const onBridge = (x: number, y: number) =>
  bridges.some((b) => Math.abs(y - b) < 16 && Math.abs(x - river(b)) < 65)

/** Name of the place at a point (the field book map, the HUD and the guide use it). */
export function region(p: Point) {
  return PLACES[placeAt(p)].name
}

/**
 * The stepping stones: a row of flat stones across the river at LANDMARKS.steppingStones.y, from
 * just past one bank to just past the other. Each is a disc of `STONE_RADIUS`. Drawn under water
 * when the river is up; walkable only when `Trails.setOpen('stepping-stones', true)`.
 */
export const STONE_RADIUS = 9
export function steppingStones(): Point[] {
  const y = LANDMARKS.steppingStones.y,
    mid = river(y),
    span = riverWidth(y) + 10,
    out: Point[] = []
  for (let i = 0, x = mid - span; x <= mid + span + 0.1; i++, x += 14) out.push({ x, y: y + (i % 2 ? 3 : -3) })
  return out
}
/**
 * The river is low enough to cross on the stones when the almanac's `riverFactor` is below this.
 * riverFactor is exactly 1 when no rain has fallen for two days and rises with the last 48 hours of
 * rain; 1.02 means less than about 0.3 mm of rain still counts. In the almanac that holds on about
 * 15 to 17 days of an average month (13 to 21 in the dullest and the wettest month), because this
 * valley has no rain on about half its days.
 */
export const STONES_OPEN_BELOW = 1.02
export const steppingStonesOpen = (riverFactor: number) => riverFactor < STONES_OPEN_BELOW

// Trails ----------------------------------------------------------------------------------------

/** A path through corner points: straight legs with tight rounded corners (hairpins stay short), as an SVG path string. */
function smoothPath(pts: [number, number][], radius = 30) {
  const toward = (a: [number, number], b: [number, number], d: number): [number, number] => {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    const k = Math.min(d, len / 2) / len
    return [Math.round(a[0] + (b[0] - a[0]) * k), Math.round(a[1] + (b[1] - a[1]) * k)]
  }
  let d = `M${pts[0][0]} ${pts[0][1]}`
  for (let i = 1; i < pts.length - 1; i++) {
    const a = toward(pts[i], pts[i - 1], radius),
      b = toward(pts[i], pts[i + 1], radius)
    d += ` L${a[0]} ${a[1]} Q${pts[i][0]} ${pts[i][1]} ${b[0]} ${b[1]}`
  }
  return d + ` L${pts[pts.length - 1][0]} ${pts[pts.length - 1][1]}`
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
  // The wider valley. Every new place joins the old network, so the old paths stay as they were.
  // Switchbacks up to the summit from the Starfall path.
  smoothPath([
    [-301, -258],
    [-190, -335],
    [-420, -405],
    [-190, -480],
    [-430, -545],
    [-160, -600],
    [-420, -665],
    [-170, -725],
    [-330, -790],
    [-250, -830],
    [-260, -858],
  ]),
  // From the fifth switchback east to the stepping stones' west end.
  smoothPath([
    [-160, -600],
    [-40, -580],
    [70, -562],
  ]),
  // Up the east bank of the river valley to the waterfall, then up beside the falls to Echo Cave.
  smoothPath([
    [355, -298],
    [240, -340],
    [190, -380],
    [184, -470],
    [192, -560],
    [212, -640],
    [164, -700],
    [172, -740],
    [184, -770],
    [300, -790],
    [152, -809],
    [148, -810],
  ]),
  // Old Wood.
  smoothPath([
    [385, -305],
    [520, -400],
    [640, -470],
    [720, -530],
    [760, -580],
    [860, -640],
  ]),
  // Reed Pond, round its east side.
  smoothPath([
    [-334, 225],
    [-322, 350],
    [-400, 470],
    [-430, 570],
    [-420, 650],
  ]),
  // The heath and the bog.
  smoothPath([
    [-523, 142],
    [-680, 150],
    [-820, 110],
    [-960, 70],
    [-1010, 60],
    [-1000, 180],
    [-1020, 250],
  ]),
  // The mill, then south to the coast path and along it.
  smoothPath([
    [380, 233],
    [395, 330],
    [400, 420],
    [410, 500],
    [392, 570],
    [380, 620],
    [405, 700],
    [425, 790],
    [420, 870],
  ]),
  smoothPath([
    [300, 892],
    [420, 870],
    [560, 880],
    [660, 868],
  ]),
]

/** Every trail as a fine polyline (curves in 16 steps). Understands the commands `trails` uses: M L Q C T. */
export function trailLines(): Point[][] {
  return trails.map(parsePath)
}
function parsePath(d: string): Point[] {
  const tokens = d.match(/[MLQCTZ]|-?\d*\.?\d+/g) ?? []
  const out: Point[] = []
  let i = 0,
    cmd = '',
    cur: Point = { x: 0, y: 0 },
    ctrl = null as Point | null
  const num = () => Number(tokens[i++])
  const quad = (c: Point, e: Point) => {
    for (let k = 1; k <= 16; k++) {
      const t = k / 16,
        u = 1 - t
      out.push({ x: u * u * cur.x + 2 * u * t * c.x + t * t * e.x, y: u * u * cur.y + 2 * u * t * c.y + t * t * e.y })
    }
    cur = e
    ctrl = c
  }
  while (i < tokens.length) {
    if (/[A-Z]/.test(tokens[i])) cmd = tokens[i++]
    if (cmd === 'M') {
      cur = { x: num(), y: num() }
      out.push(cur)
      ctrl = null
      cmd = 'L'
    } else if (cmd === 'L') {
      cur = { x: num(), y: num() }
      out.push(cur)
      ctrl = null
    } else if (cmd === 'Q') {
      const c = { x: num(), y: num() }
      quad(c, { x: num(), y: num() })
    } else if (cmd === 'T') {
      const c = ctrl ? { x: 2 * cur.x - ctrl.x, y: 2 * cur.y - ctrl.y } : cur
      quad(c, { x: num(), y: num() })
    } else if (cmd === 'C') {
      const a = { x: num(), y: num() },
        b = { x: num(), y: num() },
        e = { x: num(), y: num() }
      for (let k = 1; k <= 16; k++) {
        const t = k / 16,
          u = 1 - t
        out.push({
          x: u ** 3 * cur.x + 3 * u * u * t * a.x + 3 * u * t * t * b.x + t ** 3 * e.x,
          y: u ** 3 * cur.y + 3 * u * u * t * a.y + 3 * u * t * t * b.y + t ** 3 * e.y,
        })
      }
      cur = e
      ctrl = null
    } else break
  }
  return out
}

export type Block = { x: number; y: number; rx: number; ry: number }
export function blocked(x: number, y: number, blocks: Block[]) {
  return (
    Math.abs(x) > halfW - 30 ||
    Math.abs(y) > halfH - 30 ||
    (water(x, y) && !onBridge(x, y)) ||
    blocks.some((b) => Math.abs(x - b.x) <= b.rx && Math.abs(y - b.y) <= b.ry)
  )
}

/** Ground steeper than this is a cliff and cannot be walked, except along trails. */
export const CLIFF_DEGREES = 30
/** Cells this close to a trail (in units) stay walkable even on steep ground. */
const TRAIL_REACH = 14

// The cliff and trail masks depend only on the land, so one copy serves every Trails.
let landMasks: { cliff: Uint8Array; trail: Uint8Array } | undefined
function masks(cols: number, rows: number, step: number) {
  if (landMasks) return landMasks
  const heights = new Float32Array((cols + 2) * (rows + 2))
  for (let r = -1; r <= rows; r++)
    for (let c = -1; c <= cols; c++) heights[(r + 1) * (cols + 2) + c + 1] = heightAt(c * step - halfW, r * step - halfH)
  const cliff = new Uint8Array(cols * rows),
    limit = Math.tan((CLIFF_DEGREES * Math.PI) / 180),
    run = 2 * step * 0.5 // metres between the two neighbours (1 unit = 0.5 m)
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const k = (r + 1) * (cols + 2) + c + 1,
        gx = (heights[k + 1] - heights[k - 1]) / run,
        gy = (heights[k + cols + 2] - heights[k - cols - 2]) / run
      cliff[r * cols + c] = Number(Math.hypot(gx, gy) > limit)
    }
  const trail = new Uint8Array(cols * rows),
    reach = Math.ceil(TRAIL_REACH / step)
  for (const line of trailLines())
    for (let j = 1; j < line.length; j++) {
      const a = line[j - 1],
        b = line[j],
        n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 2))
      for (let q = 0; q <= n; q++) {
        const px = a.x + ((b.x - a.x) * q) / n,
          py = a.y + ((b.y - a.y) * q) / n,
          cc = Math.round((px + halfW) / step),
          cr = Math.round((py + halfH) / step)
        for (let dr = -reach; dr <= reach; dr++)
          for (let dc = -reach; dc <= reach; dc++) {
            const c = cc + dc,
              r = cr + dr
            if (c < 0 || r < 0 || c >= cols || r >= rows) continue
            if (Math.hypot(c * step - halfW - px, r * step - halfH - py) <= TRAIL_REACH) trail[r * cols + c] = 1
          }
      }
    }
  return (landMasks = { cliff, trail })
}

export type OpenKey = 'stepping-stones' | 'echo-cave'

// The same collision grid governs keyboard travel, tap routes and map waypoints.
export class Trails {
  static readonly step = 4
  readonly cols = (halfW * 2) / Trails.step
  readonly rows = (halfH * 2) / Trails.step
  readonly walls = new Uint8Array(this.cols * this.rows)
  private readonly blocks: Block[]
  private readonly opened: Record<OpenKey, boolean> = { 'stepping-stones': false, 'echo-cave': false }
  private readonly land: { cliff: Uint8Array; trail: Uint8Array }
  constructor(blocks: Block[]) {
    this.blocks = blocks
    this.land = masks(this.cols, this.rows, Trails.step)
    this.refresh(-halfW, -halfH, halfW, halfH)
  }
  /** Echo Cave and the stepping stones start closed. The game opens them (a lantern, a low river). */
  setOpen(key: OpenKey, open: boolean) {
    if (this.opened[key] === open) return
    this.opened[key] = open
    if (key === 'echo-cave') {
      const c = PLACES['echo-cave']
      this.refresh(c.x - c.rx - 8, c.y - c.ry - 8, c.x + c.rx + 8, c.y + c.ry + 8)
    } else {
      const stones = steppingStones(),
        r = STONE_RADIUS + 8
      this.refresh(stones[0].x - r, stones[0].y - r, stones[stones.length - 1].x + r, stones[stones.length - 1].y + r)
    }
  }
  isOpen(key: OpenKey) {
    return this.opened[key]
  }
  private refresh(x0: number, y0: number, x1: number, y1: number) {
    const step = Trails.step,
      c0 = Math.max(0, Math.floor((x0 + halfW) / step)),
      c1 = Math.min(this.cols - 1, Math.ceil((x1 + halfW) / step)),
      r0 = Math.max(0, Math.floor((y0 + halfH) / step)),
      r1 = Math.min(this.rows - 1, Math.ceil((y1 + halfH) / step)),
      stones = this.opened['stepping-stones'] ? steppingStones() : [],
      cave = PLACES['echo-cave']
    for (let r = r0; r <= r1; r++)
      for (let c = c0; c <= c1; c++) {
        const i = r * this.cols + c,
          x = c * step - halfW,
          y = r * step - halfH,
          inCave = ellipse(x, y, cave) <= 1
        // A stone is dry footing in the middle of the river (but not through a specimen's box).
        const stone = stones.some((q) => Math.hypot(x - q.x, y - q.y) <= STONE_RADIUS)
        let wall = stone ? blocked(x, y, this.blocks.concat()) && !water(x, y) : blocked(x, y, this.blocks)
        if (stone && !wall) wall = this.blocks.some((b) => Math.abs(x - b.x) <= b.rx && Math.abs(y - b.y) <= b.ry)
        if (!wall && inCave && !this.opened['echo-cave']) wall = true
        if (!wall && this.land.cliff[i] && !this.land.trail[i] && !(inCave && this.opened['echo-cave'])) wall = true
        this.walls[i] = Number(wall)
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
  /** Whether a straight walk from `a` to `b` is clear all the way. */
  clear(a: Point, b: Point) {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y))
    for (let i = 1; i <= n; i++) if (!this.walkable(a.x + ((b.x - a.x) * i) / n, a.y + ((b.y - a.y) * i) / n)) return false
    return true
  }
  /**
   * The same way as `route` found, walked as a person would: straight across open ground, bending only where something
   * is in the way, and not along the lines of the grid. It ends on `to` itself when that can be stood on. The points
   * are still about a step (4 units) apart.
   */
  smooth(from: Point, path: Point[], to?: Point): Point[] {
    if (!path.length) return path
    const last = path[path.length - 1],
      line = to && Math.hypot(to.x - last.x, to.y - last.y) < Trails.step * 1.5 && this.clear(last, to) ? [...path, { x: to.x, y: to.y }] : path,
      out: Point[] = []
    let at = from
    for (let i = 0; i < line.length; ) {
      let k = i
      // The furthest point with a straight way to it. Looking a while past the first that has none finds a way that
      // opens again round a small thing.
      for (let j = i + 1; j < line.length && j <= k + 12; j++) if (this.clear(at, line[j])) k = j
      const next = line[k],
        n = Math.max(1, Math.round(Math.hypot(next.x - at.x, next.y - at.y) / Trails.step))
      for (let q = 1; q <= n; q++) out.push({ x: at.x + ((next.x - at.x) * q) / n, y: at.y + ((next.y - at.y) * q) / n })
      at = next
      i = k + 1
    }
    return out
  }
}
