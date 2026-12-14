import { sheet, painter, rng, type Ctx } from './pixel'
import {
  bridges,
  river,
  riverWidth,
  water,
  halfW,
  halfH,
  trails,
  raceCentre,
  RACE_HALF,
  POOL,
  steppingStones,
  STONE_RADIUS,
} from '../land'
import { heightAt, LANDMARKS, PLACES, RIVER_HEAD } from '../curiosity/geography'
import type { Season } from '../living/types'

function noise(seed: number) {
  const rnd = rng(seed)
  const values = Float32Array.from({ length: 512 * 512 }, () => rnd() - 0.5)
  return (x: number, y: number, s: number) => {
    x /= s
    y /= s
    const ix = Math.floor(x),
      iy = Math.floor(y),
      a = x - ix,
      b = y - iy
    const v = (u: number, w: number) => values[(u & 511) + (w & 511) * 512]
    return (
      ((1 - a) * v(ix, iy) + a * v(ix + 1, iy)) * (1 - b) +
      ((1 - a) * v(ix, iy + 1) + a * v(ix + 1, iy + 1)) * b
    )
  }
}

const grasses = [
  [0x60b451, 0x75c653, 0x88cf56, 0x92d558, 0x9ddc5b, 0xafe268, 0xb9e76a],
  [0x57a78f, 0x6fb897, 0x7bc8a4, 0x85d2aa, 0x9bdab3, 0xaee2bb, 0xb7e9bb],
  [0x599b67, 0x68ad72, 0x7cbd70, 0x8bca71, 0x96d279, 0xa9d97b, 0xb6df86],
  [0x98ac46, 0xa7b84a, 0xbec854, 0xcbd359, 0xd6d95d, 0xe4dd63, 0xece76b],
]
// Palettes of the wider valley, dark to light. Heather is purple-brown, the bog is wet and mossy,
// the wood floor is leaf litter, the rock is grey, the high turf is thin and grey-green, sand is sand.
const heather = [0x55404c, 0x66495a, 0x77566a, 0x88647a, 0x946f80, 0x9f7b84, 0xa98a88]
const bogGround = [0x2f4a35, 0x3a5b3c, 0x477044, 0x588a4a, 0x6ea352, 0x86bb5a, 0x9fd067]
const woodFloor = [0x4a4326, 0x564b2a, 0x63552e, 0x706032, 0x7d6a37, 0x5f6b32, 0x78773b]
const rockGround = [0x7a757a, 0x8a8580, 0x9a948c, 0xaaa298, 0xb8aea0, 0xc5baa9, 0xd2c8b5]
const highTurf = [0x58704b, 0x687f52, 0x7a915a, 0x8a9f64, 0x9aab70, 0xa5b07c, 0x8d8b75]
const sandGround = [0xd4b878, 0xdcc185, 0xe5ca90, 0xecd49b, 0xf1dba6, 0xf5e3b2, 0xf8e9bf]

// ---- The height of the ground, cached on a coarse grid ------------------------------------------

/** Heights (metres) at the nodes of a square grid that covers the whole map, `step` units apart. */
export interface HeightGrid {
  step: number
  cols: number
  rows: number
  data: Float32Array
}
/**
 * heightAt on a grid (nodes from -halfW to +halfW and -halfH to +halfH, so cols + 1 by rows + 1 of
 * them). The painter reads heights from here, not by calling heightAt for each of its 4.6 million
 * pixels.
 */
export function buildHeightGrid(step = 8): HeightGrid {
  const cols = Math.ceil((halfW * 2) / step),
    rows = Math.ceil((halfH * 2) / step),
    data = new Float32Array((cols + 1) * (rows + 1))
  for (let r = 0; r <= rows; r++)
    for (let c = 0; c <= cols; c++) data[r * (cols + 1) + c] = heightAt(c * step - halfW, r * step - halfH)
  return { step, cols, rows, data }
}
/** Height at (x, y) by bilinear interpolation of the grid. */
export function sampleHeight(g: HeightGrid, x: number, y: number) {
  const fx = Math.min(g.cols - 1e-6, Math.max(0, (x + halfW) / g.step)),
    fy = Math.min(g.rows - 1e-6, Math.max(0, (y + halfH) / g.step)),
    c = Math.floor(fx),
    r = Math.floor(fy),
    a = fx - c,
    b = fy - r,
    w = g.cols + 1,
    i = r * w + c
  return (g.data[i] * (1 - a) + g.data[i + 1] * a) * (1 - b) + (g.data[i + w] * (1 - a) + g.data[i + w + 1] * a) * b
}
/**
 * Per node: hillshade (0 on flat ground, positive where the slope faces the light, which comes from
 * the north-west) and slope (metres up per metre along, 1 unit = 0.5 m). Relief is stretched 1.7 times
 * so that gentle slopes still read.
 */
function shading(g: HeightGrid) {
  const w = g.cols + 1,
    shade = new Float32Array(g.data.length),
    slope = new Float32Array(g.data.length),
    lx = -0.55,
    ly = -0.55,
    lz = 0.63
  for (let r = 0; r <= g.rows; r++)
    for (let c = 0; c <= g.cols; c++) {
      const c0 = Math.max(0, c - 1),
        c1 = Math.min(g.cols, c + 1),
        r0 = Math.max(0, r - 1),
        r1 = Math.min(g.rows, r + 1),
        gx = (g.data[r * w + c1] - g.data[r * w + c0]) / ((c1 - c0) * g.step * 0.5),
        gy = (g.data[r1 * w + c] - g.data[r0 * w + c]) / ((r1 - r0) * g.step * 0.5),
        z = 1.7,
        len = Math.hypot(gx * z, gy * z, 1)
      shade[r * w + c] = (-gx * z * lx - gy * z * ly + lz) / len - lz
      slope[r * w + c] = Math.hypot(gx, gy)
    }
  return { shade, slope }
}
const bilinear = (g: HeightGrid, a: Float32Array, x: number, y: number) => {
  const fx = Math.min(g.cols - 1e-6, Math.max(0, (x + halfW) / g.step)),
    fy = Math.min(g.rows - 1e-6, Math.max(0, (y + halfH) / g.step)),
    c = Math.floor(fx),
    r = Math.floor(fy),
    p = fx - c,
    q = fy - r,
    w = g.cols + 1,
    i = r * w + c
  return (a[i] * (1 - p) + a[i + 1] * p) * (1 - q) + (a[i + w] * (1 - p) + a[i + w + 1] * p) * q
}

const smoothstep = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
const e2 = (x: number, y: number, c: { x: number; y: number; rx: number; ry: number }) =>
  ((x - c.x) / c.rx) ** 2 + ((y - c.y) / c.ry) ** 2
/** How much of the coast (sand, shore and sea at the south edge) is at x: 1 between about x = -20 and 620. */
const coastX = (x: number) => smoothstep((x + 140) / 120) * smoothstep((760 - x) / 140)

/** A stable number in [0, 1) for a pixel or a tile, so painting does not depend on the order of the work. */
function hashOf(a: number, b: number, k = 0) {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul(k | 0, 1274126177)
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

/** Something drawn over the ground inside a box (world units), such as the cottage steps. */
export interface GroundExtra {
  x0: number
  y0: number
  x1: number
  y1: number
  draw(ctx: Ctx): void
}

/**
 * The valley's ground, painted in square tiles when they are first needed. The whole map is 2480 by 1872
 * pixels and painting it at once takes over a second, so the world asks for the tiles in view first and
 * lets the rest be painted a few at a time between frames. Every tile is painted from the same rules
 * whatever order the work happens in (randomness comes from the position, never from a running stream).
 */
export interface Ground {
  readonly width: number
  readonly height: number
  /** The ground as it looks in a season, as far as it has been painted. One canvas per season. */
  canvas(season: Season): HTMLCanvasElement
  /** Paints every tile that touches the box (world units) for the season. */
  ensure(season: Season, x0: number, y0: number, x1: number, y1: number): void
  /** Paints tiles nearest `near` for about `ms` milliseconds. True once every tile of the season is done. */
  idle(season: Season, near: { x: number; y: number }, ms: number): boolean
  /** Paints everything that is left for the season and returns its canvas. */
  finish(season: Season): HTMLCanvasElement
}

export const GROUND_TILE = 128

export function groundPainter(extras: GroundExtra[] = []): Ground {
  const width = halfW * 2,
    height = halfH * 2,
    T = GROUND_TILE,
    cols = Math.ceil(width / T),
    rows = Math.ceil(height / T)
  const base = sheet(width, height),
    n = noise(9341)
  base.translate(halfW, halfH)
  const grid = buildHeightGrid(8),
    { shade, slope } = shading(grid)
  const heath = PLACES.heath,
    wood = PLACES['old-wood'],
    bog = LANDMARKS.bog,
    pond = LANDMARKS.pond,
    pool = { ...LANDMARKS.plungePool, ...POOL },
    { from: raceFrom, to: raceTo } = LANDMARKS.millRace
  // The trails, as a mask of how far into a path each pixel is (red channel). Cheap to make whole.
  const path = sheet(width, height)
  path.translate(halfW, halfH)
  path.lineCap = 'round'
  const routes = trails.map((route) => new Path2D(route))
  for (const [w, t] of [
    [49, 50],
    [42, 110],
    [36, 156],
    [30, 205],
    [22, 253],
  ]) {
    path.strokeStyle = 'rgb(' + t + ',0,0)'
    path.lineWidth = w
    for (const route of routes) path.stroke(route)
  }
  const mask = path.getImageData(0, 0, width, height).data
  path.canvas.width = path.canvas.height = 1
  const spot = (x: number, y: number) => {
    const px = Math.max(0, Math.min(width - 1, Math.round(x) + halfW)),
      py = Math.max(0, Math.min(height - 1, Math.round(y) + halfH))
    return mask[(px + py * width) * 4]
  }
  // What a spot is, for the things scattered over it (the same rules as the ground, without the wobble).
  const zoneAt = (x: number, y: number) => {
    if (x < -640 && e2(x, y, heath) < 1) return e2(x, y, bog) < 1 ? 2 : 1
    if (e2(x, y, bog) < 1) return 2
    if (x > 330 && y < -200 && e2(x, y, wood) < 1) return 3
    if (y > 850 && coastX(x) > 0.5) return 4
    if (bilinear(grid, slope, x, y) > 0.6) return 6
    return sampleHeight(grid, x, y) > 100 ? 5 : 0
  }

  /** The pixels of one box of ground, from the height, the zones and the paths. */
  function pixels(x0: number, y0: number, w: number, h: number) {
    const img = base.createImageData(w, h),
      data = img.data
    for (let y = y0; y < y0 + h; y++) {
      const middle = river(y),
        half = riverWidth(y),
        raceMid = y >= raceFrom && y <= raceTo ? raceCentre(y) : -9999,
        row = (y - y0) * w
      for (let x = x0; x < x0 + w; x++) {
        const idx = (x - x0 + row) * 4
        const ripple = n(x * 0.4, y, 4),
          f = n(x, y, 4),
          b = n(x, y, 17),
          c = n(x, y, 65)
        const wob = f * 4 + ripple * 2
        // Distance outward from the nearest water edge (negative inside the water): the river (from the
        // falls on), its plunge pool, the pond, and the mill race are measured the same way.
        let edge = y >= RIVER_HEAD.y ? Math.abs(x - middle) - half : 999
        if (y >= RIVER_HEAD.y && y < pool.y + pool.ry + 6 && x > pool.x - pool.rx - 6 && x < pool.x + pool.rx + 6)
          edge = Math.min(edge, (Math.sqrt(e2(x, y, pool)) - 1) * 28)
        if (y > pond.y - pond.ry - 6 && y < pond.y + pond.ry + 6 && x > pond.x - pond.rx - 6 && x < pond.x + pond.rx + 6)
          edge = Math.min(edge, (Math.sqrt(e2(x, y, pond)) - 1) * 80)
        const bank = edge + wob
        const raceEdge = Math.abs(x - raceMid) - RACE_HALF + wob * 0.4
        if (bank < 5 || raceEdge < 3) {
          let color = 0
          const wet = Math.min(bank, raceEdge)
          const depth = wet + ripple * 5
          if (wet < 0)
            color =
              depth < -20
                ? 0x279cd1
                : depth < -13
                  ? 0x2ba9d7
                  : depth < -7
                    ? 0x33b9de
                    : depth < -3
                      ? 0x40cde2
                      : 0x77e6e1
          if (wet >= -1 && wet < 0.25) color = 0xcef7d2
          if (wet >= 0.25) color = wet < 1.45 ? 0x45867a : wet < 3.6 ? 0x8a7346 : 0xdeb966
          // The race has dressed stone edges.
          if (raceEdge < bank && raceEdge >= 0 && raceEdge < 3) color = raceEdge < 1.2 ? 0x9a948a : 0x6f6a69
          data[idx] = color >> 16
          data[idx + 1] = (color >> 8) & 255
          data[idx + 2] = color & 255
          data[idx + 3] = 255
          continue
        }
        const hm = bilinear(grid, grid.data, x, y),
          sl = bilinear(grid, slope, x, y),
          sh = bilinear(grid, shade, x, y)
        const g = Math.max(0, Math.min(6, Math.floor(3.45 + f * 1.8 + b * 3.2 + c * 3.9)))
        let grass = grasses[y + b * 42 + c * 44 < -215 ? 1 : x + c * 70 < -280 ? 2 : y + c * 100 > 190 ? 3 : 0]
        const m = mask[(x + halfW + (y + halfH) * width) * 4]
        const p = m + n(x + 133, y, 13) * 119 + f * 115 + hashOf(x, y, 1) * 22
        // What the ground is made of here. Zone edges wander with the noise so they never look drawn.
        const wobble = c * 0.7 + b * 0.3
        let kind = 0 // 0 grass, 1 heath, 2 bog, 3 wood, 4 sand, 5 high turf, 6 rock
        if (x < -640 && e2(x, y, heath) + wobble < 1) kind = 1
        if (e2(x, y, bog) + wobble < 1) kind = 2
        if (x > 330 && y < -200 && e2(x, y, wood) + wobble * 1.2 < 1) kind = 3
        if (y > 850 + c * 40 + b * 20 && coastX(x) > 0.5 + c) kind = 4
        if (hm > 100 + c * 30 + b * 10) kind = 5
        if (sl > 0.6 + b * 0.1 || (sl > 0.5 && f + b * 0.5 > 0.2)) kind = 6
        if (kind === 1) grass = heather
        else if (kind === 2) grass = bogGround
        else if (kind === 3) grass = woodFloor
        else if (kind === 4) grass = sandGround
        else if (kind === 5) grass = highTurf
        else if (kind === 6) grass = rockGround
        let color = grass[g]
        const onPath = m > 10 && p > 60
        if (kind === 4 && y > 900 + c * 14) {
          // The shore: wet sand, a line of foam and then the sea (the field ends at the sea).
          const sea = y - (918 + n(x, y, 23) * 18)
          color = sea < -9 ? 0xc4aa72 : sea < -3 ? 0xa89868 : sea < 0 ? 0xf4fbff : sea < 6 ? 0x6fd6e4 : sea < 18 ? 0x3eb7da : 0x2a9bcf
        } else if (onPath) {
          color = p < 90 ? 0xc4c25e : p < 115 ? 0xe5be68 : p < 158 ? 0xefca74 : p < 225 ? 0xf8d787 : 0xffe29a
          if (hashOf(x, y, 2) < 0.035) color = 0xeec77c
          if (kind === 4) color = p < 115 ? 0xe0cc92 : 0xf3e4ae
          else if (kind === 3) color = p < 115 ? 0xa4853f : 0xbf9b52
          else if (kind === 6) color = p < 115 ? 0xb9a46a : 0xd9c58a
        } else if (kind === 6) {
          // Rock faces: layers that follow the height, lighter on top of each ledge, darker at the foot.
          const strata = Math.sin(hm * 0.8 + b * 5)
          color = rockGround[Math.max(0, Math.min(6, Math.floor(3.2 + strata * 1.3 + f * 2.4 - (sl > 0.8 ? 1 : 0))))]
        }
        // Hillshade from the north-west, in steps so it keeps the pixel style, and faint contours.
        let r = (color >> 16) & 255,
          gr = (color >> 8) & 255,
          bl = color & 255
        const step = Math.round(sh * 9) / 9
        if (step !== 0) {
          // Bare rock keeps at least 85% of its colour in shade, so the summit reads as stone, not mud.
          const k = kind === 6 ? Math.max(0.85, 1 + step * 0.5) : 1 + step * 0.5
          r = Math.min(255, r * k)
          gr = Math.min(255, gr * k)
          bl = Math.min(255, bl * (1 + step * 0.42))
        }
        if (sl > 0.03 && hm > 1.5) {
          // A contour every 10 m (faint) and every 50 m (a little stronger). A line is about a pixel
          // thick: 1 px is 0.5 m along, so it climbs sl * 0.5 m.
          const m10 = Math.abs(hm - 10 * Math.round(hm / 10)),
            wide = Math.min(0.6, sl * 0.3)
          if (m10 < wide) {
            const k = Math.round(hm / 10) % 5 === 0 ? 0.82 : 0.92
            r *= k
            gr *= k
            bl *= k
          }
        }
        data[idx] = r
        data[idx + 1] = gr
        data[idx + 2] = bl
        data[idx + 3] = 255
      }
    }
    return img
  }

  // The small things drawn over the ground. Each takes its own random stream (seeded by where it is), so
  // it comes out the same in every tile it reaches.
  const pen = painter(base)
  const { box, oval, line, shape } = pen
  let random = rng(1)
  const R = (k: number) => Math.floor(random(k))
  function tuft(x: number, y: number, tall = false) {
    const shift = y < -208 || x < -268,
      autumn = y > 191
    const shadeC = shift ? '#338874' : autumn ? '#9aa83e' : '#4ba342'
    const mid = shift ? '#60b687' : autumn ? '#b6c13f' : '#6cbc43'
    const hi = shift ? '#b1e5aa' : autumn ? '#f6e96c' : '#c4e959'
    const len = tall ? 5 + R(4) : 2 + R(2)
    if (tall) oval(x, y, 5, 2, shadeC)
    for (const d of [-1, 0, 1]) {
      const h = len - R(2),
        tip = x + d * (tall ? 4 : 3),
        bx = x + d * 2
      line(bx, y, tip, y - h, tall ? shadeC : mid, tall ? 2 : 1)
      line(bx - 1, y - 1, tip - 1, y - h - 1, tall ? mid : hi, tall ? 2 : 1)
      if (tall) box(tip - 1, y - h - 2, 2, 2, hi)
    }
  }
  // Heather: short woody stems with purple bells. A few gorse flowers among them.
  function sprig(x: number, y: number) {
    const len = 3 + R(3)
    for (const d of [-2, 0, 2]) {
      line(x + d, y, x + d + (d ? Math.sign(d) : 0), y - len, '#5a3c4c', 1)
      box(x + d - 1, y - len - 1, 2, 2, R(3) ? '#a85f97' : '#d49bc6')
    }
    if (!R(7)) box(x + 3, y - 2, 2, 2, '#e6c93c')
  }
  // Sphagnum cushions in the bog: round, green and a little red, with dark wet gaps.
  function cushion(x: number, y: number) {
    if (R(16) === 0) {
      // A dark bog pool with a bright rim.
      oval(x, y, 7, 2, '#7fa65a')
      oval(x, y, 6, 1, '#27403a')
      box(x - 3, y - 1, 3, 1, '#4f7d78')
      return
    }
    const w = 2 + R(3)
    oval(x, y, w + 1, 1, '#2c4a33')
    oval(x, y - 1, w, 1, R(5) ? '#7fb552' : '#b8604a')
    box(x - 1, y - 2, w, 1, '#c7e17a')
  }
  // Leaf litter on the wood floor.
  function litter(x: number, y: number) {
    const k = R(4)
    box(x, y, 2 + R(2), 1, k < 2 ? '#8a6330' : k === 2 ? '#b07a34' : '#40301c')
    if (!R(4)) box(x + 2, y - 1, 1, 1, '#d29b46')
  }
  /** One scattered thing at (x, y): a tuft, a pebble, a sprig, a ripple, by what the ground is there. */
  function scatter(x: number, y: number) {
    const p = spot(x, y)
    if (water(x, y)) {
      if (R(6) === 1) {
        box(x, y, R(7) + 2, 1, '#b2ffff66')
        box(x + 3, y - 1, R(4) + 1, 1, '#ffffff55')
      }
      return
    }
    const zone = zoneAt(x, y)
    if (p > 120) {
      const k = R(6)
      if (k <= 3) box(x, y, 1 + R(4), 1, k < 2 ? '#dca75588' : '#fff1b8')
      else if (k === 5) {
        const w = 2 + R(3)
        oval(x, y, w, 1, '#dcad5f')
        box(x - w + 1, y - 1, w + 1, 1, '#fff0ad')
      }
    } else if (zone === 6) {
      if (R(14) === 0) box(x, y, 1 + R(3), 1, R(2) ? '#8f8a82' : '#3f3c42')
    } else if (zone === 5) {
      if (R(5) === 0) tuft(x, y)
    } else if (zone === 4) {
      const k = R(12)
      if (k === 0) box(x, y, 2, 1, '#fff6d8')
      else if (k === 1) box(x, y, 1, 1, '#b79a5e')
      else if (k === 2 && y < 890) {
        line(x, y, x + 1, y - 5, '#8a9a4a', 1)
        line(x + 2, y, x + 3, y - 4, '#a9b85a', 1)
      }
    } else if (zone === 1) {
      if (R(3) === 0) sprig(x, y)
    } else if (zone === 2) {
      if (R(2) === 0) cushion(x, y)
    } else if (zone === 3) {
      litter(x, y)
      litter(x + R(9) - 4, y + R(7) - 3)
      if (R(9) === 0) tuft(x, y)
    } else if (R(6) === 1 || (p > 75 && p < 120)) tuft(x, y)
    else {
      const color = R(3) ? '#36854c2b' : '#ffff933d'
      box(x, y, 1 + R(5), 1 + R(2), color)
      if (R(4) === 0) box(x + 3, y - 2, 3, 1, color)
    }
  }
  /** About 106,000 scattered things over the whole map, the same density in every tile. */
  const DENSITY = (26500 * 4) / (1240 * 936 * 4)
  const SPILL = 14 // how far a scattered thing can reach past its own point
  function scatterTile(tc: number, tr: number, clip: { x0: number; y0: number; x1: number; y1: number }) {
    const x0 = tc * T - halfW,
      y0 = tr * T - halfH,
      w = Math.min(T, width - tc * T),
      h = Math.min(T, height - tr * T),
      where = rng(((tc + 1) * 7919 + (tr + 1) * 104729) | 1),
      count = Math.round(w * h * DENSITY)
    for (let i = 0; i < count; i++) {
      const x = x0 + Math.floor(where(w)),
        y = y0 + Math.floor(where(h))
      if (x < clip.x0 - SPILL || x > clip.x1 + SPILL || y < clip.y0 - SPILL || y > clip.y1 + SPILL) continue
      random = rng(Math.floor(hashOf(x, y, 3) * 2147483646) + 1)
      scatter(x, y)
    }
  }
  // Small meadows of tall grass.
  const patches: [number, number, number, number][] = [
    [-132, 49, 56, 30],
    [102, -81, 43, 20],
    [80, 103, 41, 22],
    [-81, -90, 28, 19],
    [-268, -43, 32, 21],
    [285, 34, 43, 31],
  ]
  {
    const pick = rng(813)
    for (let i = 0; i < 95 * 4; i++) {
      const x = Math.floor(pick(width)) - halfW,
        y = Math.floor(pick(height)) - halfH,
        w = 30 + Math.floor(pick(28)),
        h = 16 + Math.floor(pick(22))
      if (Math.abs(x) > 270 || Math.abs(y) > 135) patches.push([x, y, w, h])
    }
  }
  const meadows = patches.filter(([cx, cy]) => zoneAt(cx, cy) === 0 || zoneAt(cx, cy) === 5)
  function meadow(i: number) {
    const [cx, cy, w, h] = meadows[i]
    random = rng(i * 2654435761 + 17)
    for (let y = -h; y < h; y += 4)
      for (let x = -w; x < w; x += 6) {
        const px = cx + x + R(4),
          py = cy + y + R(3)
        if ((x / w) ** 2 + (y / h) ** 2 + n(px, py, 9) < 0.94 && !water(px, py) && spot(px, py) < 50 && R(5) && zoneAt(px, py) === 0)
          tuft(px, py, true)
      }
  }
  // Reeds round the pond: stems of green and straw with brown heads, thickest where the margin is wet.
  function reeds() {
    random = rng(4417)
    for (let a = 0; a < 360; a += 2) {
      const rad = (a * Math.PI) / 180,
        wobbleR = 1.01 + n(a * 3, 7, 5) * 0.16 + (R(3) ? 0 : 0.07)
      const x = Math.round(pond.x + Math.cos(rad) * pond.rx * wobbleR),
        y = Math.round(pond.y + Math.sin(rad) * pond.ry * wobbleR)
      if (R(5) === 0) continue
      const tall = 7 + R(6)
      line(x, y, x + R(3) - 1, y - tall, R(2) ? '#7a8f3c' : '#a7ad4f', 1)
      line(x + 1, y, x + 2 + R(2), y - tall + 2, '#5d7a34', 1)
      if (R(3) === 0) box(x - 1, y - tall - 3, 2, 4, '#6b4a2d')
    }
  }
  // The waterfall: a rock wall across the head of the valley, a cave mouth in it, and the fall.
  const fall = { hx: RIVER_HEAD.x + 3, top: -832, foot: RIVER_HEAD.y + 2 }
  function waterfallScene() {
    random = rng(6151)
    const { hx, top, foot } = fall
    // The wall: dark base, ledges that catch the light, cracks.
    for (let y = top; y <= foot; y++) {
      const t = (y - top) / (foot - top),
        span = 58 + Math.round(10 * t) + Math.round(n(y, 3, 6) * 8)
      for (let x = hx - span; x <= hx + span; x++) {
        const edge = Math.abs(x - hx) / span,
          strata = Math.sin(y * 0.9 + n(x, y, 9) * 6)
        const ci = Math.max(0, Math.min(6, Math.floor(2.4 + strata * 1.4 + (1 - edge) * 0.8 + n(x, y, 3) * 3)))
        box(x, y, 1, 1, '#' + rockGround[ci].toString(16).padStart(6, '0'))
      }
    }
    for (let i = 0; i < 70; i++) {
      const x = hx - 60 + R(120),
        y = top + R(foot - top - 6)
      line(x, y, x + R(3) - 1, y + 3 + R(6), '#2f2c33', 1)
      box(x + 1, y + 1, 2 + R(4), 1, '#a39b8e')
    }
    box(hx - 62, top - 1, 124, 1, '#b2aa9c')
    // The cave mouth, dark, with a rim of lit rock and a few teeth of rock hanging from the top.
    const cm = LANDMARKS.caveMouth
    oval(cm.x + 3, cm.y, 20, 13, '#8a8278')
    oval(cm.x + 3, cm.y + 1, 18, 12, '#2a2530')
    oval(cm.x + 3, cm.y + 2, 15, 10, '#0c0a12')
    oval(cm.x + 3, cm.y + 4, 9, 6, '#05040a')
    for (const d of [-12, -6, 0, 7, 13]) shape('#2a2530', cm.x + 3 + d - 2, cm.y - 9, cm.x + 3 + d + 2, cm.y - 9, cm.x + 3 + d, cm.y - 3 - R(4))
    box(cm.x - 14, cm.y + 9, 34, 2, '#5d574f')
    // The fall: pale curtains over the wall (the cave shows dimly behind), then foam in the pool.
    const fx = hx
    for (let y = top + 2; y < foot - 2; y++)
      for (let x = -12; x <= 12; x++) {
        const lane = (x + 12 + Math.floor(y * 0.35)) % 5
        if (Math.abs(x) + n(y, x, 4) * 5 > 12) continue
        const a = y > cm.y - 12 && y < cm.y + 12 ? 'aa' : 'f2' // thinner over the cave mouth
        box(fx + x, y, 1, 1, lane < 2 ? '#f4fdff' + a : lane === 2 ? '#bfeaf5' + a : '#8fd5ea' + a)
      }
    for (let i = 0; i < 90; i++) {
      const a = random(Math.PI * 2),
        r = 4 + random(22)
      box(fx + Math.cos(a) * r * 1.4, foot + 4 + Math.sin(a) * r * 0.55, 1 + R(3), 1, R(2) ? '#ffffffcc' : '#d9f6fbaa')
    }
    oval(fx, foot + 2, 20, 4, '#f4fdffbb')
    oval(fx, foot + 3, 13, 2, '#ffffffdd')
  }
  // Stepping stones: pale flat stones just under the surface (the water is clear). They are shown dry when
  // the river is low by the game, which draws them over this ground itself; here they are only a faint shape
  // under the water, so a sharp-eyed child can see where the crossing is.
  const stones = steppingStones()
  function stoneShapes() {
    for (const st of stones) {
      oval(st.x, st.y + 1, STONE_RADIUS - 1, 5, '#9bd7d155')
      oval(st.x, st.y, STONE_RADIUS - 2, 4, '#c9e6df66')
    }
  }
  // Everything drawn over the pixels, with the box it can reach, in the order it is painted.
  const overlays: GroundExtra[] = [
    ...meadows.map(([cx, cy, w, h], i) => ({
      x0: cx - w - 12,
      y0: cy - h - 16,
      x1: cx + w + 16,
      y1: cy + h + 8,
      draw: () => meadow(i),
    })),
    { x0: pond.x - pond.rx * 1.3 - 4, y0: pond.y - pond.ry * 1.3 - 20, x1: pond.x + pond.rx * 1.3 + 6, y1: pond.y + pond.ry * 1.3 + 4, draw: reeds },
    { x0: fall.hx - 80, y0: fall.top - 14, x1: fall.hx + 80, y1: fall.foot + 36, draw: waterfallScene },
    {
      x0: stones[0].x - 12,
      y0: stones[0].y - 12,
      x1: stones[stones.length - 1].x + 12,
      y1: stones[stones.length - 1].y + 14,
      draw: stoneShapes,
    },
    ...bridges.map((y) => ({ x0: river(y) - 60, y0: y - 34, x1: river(y) + 60, y1: y + 24, draw: () => bridge(base, Math.round(river(y)), y) })),
    ...extras,
  ]

  const painted = new Uint8Array(cols * rows)
  function paintTile(i: number) {
    const tc = i % cols,
      tr = Math.floor(i / cols),
      x0 = tc * T - halfW,
      y0 = tr * T - halfH,
      w = Math.min(T, width - tc * T),
      h = Math.min(T, height - tr * T)
    base.putImageData(pixels(x0, y0, w, h), tc * T, tr * T)
    const clip = { x0, y0, x1: x0 + w, y1: y0 + h }
    base.save()
    base.beginPath()
    base.rect(x0, y0, w, h)
    base.clip()
    for (let dr = -1; dr <= 1; dr++)
      for (let dc = -1; dc <= 1; dc++) {
        const c = tc + dc,
          r = tr + dr
        if (c >= 0 && r >= 0 && c < cols && r < rows) scatterTile(c, r, clip)
      }
    for (const o of overlays) if (o.x1 >= x0 && o.x0 <= clip.x1 && o.y1 >= y0 && o.y0 <= clip.y1) o.draw(base)
    base.restore()
    painted[i] = 1
  }

  // Seasons: each is the spring painting, retinted tile by tile as tiles are needed.
  const tinted = new Map<Season, { ctx: Ctx; done: Uint8Array }>()
  function seasonOf(season: Season) {
    let t = tinted.get(season)
    if (!t) tinted.set(season, (t = { ctx: sheet(width, height), done: new Uint8Array(cols * rows) }))
    return t
  }
  function readyTile(season: Season, i: number) {
    if (!painted[i]) paintTile(i)
    if (season === 'spring') return
    const t = seasonOf(season)
    if (t.done[i]) return
    const tc = i % cols,
      tr = Math.floor(i / cols),
      w = Math.min(T, width - tc * T),
      h = Math.min(T, height - tr * T),
      img = base.getImageData(tc * T, tr * T, w, h)
    retint(img.data, season)
    t.ctx.putImageData(img, tc * T, tr * T)
    t.done[i] = 1
  }
  const isDone = (season: Season, i: number) => (season === 'spring' ? !!painted[i] : !!tinted.get(season)?.done[i])
  const canvasOf = (season: Season) => (season === 'spring' ? base.canvas : seasonOf(season).ctx.canvas)
  return {
    width,
    height,
    canvas: canvasOf,
    ensure(season, x0, y0, x1, y1) {
      const c0 = Math.max(0, Math.floor((x0 + halfW) / T)),
        c1 = Math.min(cols - 1, Math.floor((x1 + halfW) / T)),
        r0 = Math.max(0, Math.floor((y0 + halfH) / T)),
        r1 = Math.min(rows - 1, Math.floor((y1 + halfH) / T))
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) readyTile(season, r * cols + c)
    },
    idle(season, near, ms) {
      const until = performance.now() + ms
      const nc = (near.x + halfW) / T - 0.5,
        nr = (near.y + halfH) / T - 0.5
      for (;;) {
        let best = -1,
          score = Infinity
        for (let i = 0; i < cols * rows; i++) {
          if (isDone(season, i)) continue
          const d = ((i % cols) - nc) ** 2 + (Math.floor(i / cols) - nr) ** 2
          if (d < score) {
            score = d
            best = i
          }
        }
        if (best < 0) return true
        readyTile(season, best)
        if (performance.now() >= until) return false
      }
    },
    finish(season) {
      for (let i = 0; i < cols * rows; i++) readyTile(season, i)
      return canvasOf(season)
    },
  }
}

/** The whole valley's ground in spring, painted at once. */
export function paintField() {
  return groundPainter().finish('spring')
}

function bridge(ctx: Ctx, cx: number, cy: number) {
  const { box, oval } = painter(ctx),
    random = rng(cx * 29)
  ctx.save()
  ctx.translate(cx, cy)
  // No baked shadow: the world casts the deck's real one from the Sun.
  box(-56, -20, 112, 42, '#533d32')
  box(-55, 17, 110, 3, '#965736')
  for (let i = 0; i < 14; i++) {
    let x = -55 + i * 8
    box(x, -18, 7, 35, random() > 0.46 ? '#da8d4c' : '#e8a155')
    box(x, -18, 2, 35, '#ffc977')
    box(x + 6, -18, 1, 35, '#a2673b')
    box(x, -13, 7, 5, '#71423460')
    for (let k = 0; k < 6; k++) box(x + random(4) + 2, random(27) - 14, 1, 2 + random(5), '#95563688')
    box(x + 3, -14, 1, 1, '#65412e')
    box(x + 3, 10, 1, 1, '#65412e')
  }
  for (const y of [-19, 20]) {
    box(-55, y - 10, 110, 6, '#543231')
    box(-55, y - 9, 110, 3, '#bf6c38')
    box(-55, y - 9, 110, 1, '#ffcc74')
    for (let i = -3; i <= 3; i++) {
      const x = i * 18
      box(x - 4, y - 13, 9, 15, '#533330')
      box(x - 3, y - 11, 7, 12, '#99502d')
      box(x - 3, y - 9, 3, 10, '#d6813d')
      oval(x, y - 13, 4, 3, '#57392b')
      oval(x, y - 13, 3, 2, '#ffcb6c')
      box(x - 1, y - 13, 3, 1, '#c78845')
    }
  }
  ctx.restore()
}

// How the grass changes through the year. Each row is a red, green and blue gain, then how far the
// colour is pulled toward grey. Spring is the painting as it stands.
const turf: Record<Season, [number, number, number, number]> = {
  spring: [1, 1, 1, 0],
  summer: [1.02, 0.97, 0.84, 0.04],
  autumn: [1.1, 0.95, 0.76, 0.14],
  winter: [1.02, 0.94, 0.86, 0.42],
}
const seasons = new WeakMap<HTMLCanvasElement, Partial<Record<Season, HTMLCanvasElement>>>()
/**
 * The ground as it looks in a season. Only grass changes: water, soil and timber keep their colours.
 * Simplification: one tint for the whole valley, where real meadows brown and green up in patches.
 */
export function seasonGround(base: HTMLCanvasElement, season: Season): HTMLCanvasElement {
  if (season === 'spring') return base
  let made = seasons.get(base)
  if (!made) seasons.set(base, (made = {}))
  const hit = made[season]
  if (hit) return hit
  const ctx = sheet(base.width, base.height)
  ctx.drawImage(base, 0, 0)
  const img = ctx.getImageData(0, 0, base.width, base.height)
  retint(img.data, season)
  ctx.putImageData(img, 0, 0)
  return (made[season] = ctx.canvas)
}
/** Tints the grass in a block of pixels for a season (water, soil and timber keep their colours). */
function retint(d: Uint8ClampedArray, season: Season) {
  const [kr, kg, kb, grey] = turf[season]
  if (season === 'spring') return
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i],
      g = d[i + 1],
      b = d[i + 2]
    // Grass is the only thing on the ground that is clearly greener than it is blue or red.
    if (g < b + 24 || g < r - 10) continue
    const l = 0.3 * r + 0.59 * g + 0.11 * b
    d[i] = Math.min(255, (r + (l - r) * grey) * kr)
    d[i + 1] = Math.min(255, (g + (l - g) * grey) * kg)
    d[i + 2] = Math.min(255, (b + (l - b) * grey) * kb)
  }
}
