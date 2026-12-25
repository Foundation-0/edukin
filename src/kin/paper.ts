/**
 * The painter: soft volumes to clean world pixels.
 *
 * A picture is a list of parts, painted from the farthest to the nearest. A part is made of balls, limbs and flat
 * shapes, already turned to the camera, that run together softly. For each of its pixels the painter knows how near the
 * surface is and which way it looks, so it can
 *   1. throw a soft shadow, down and to the right, on what is already there,
 *   2. put a line one pixel wide round the part where it passes in front of something,
 *   3. light the part from the upper left,
 *   4. let the design change any pixel (`tint`), knowing where on the body that pixel is.
 * At the end the light is cut into five hard tones, lonely pixels are swept up, and an outline in the colour of its own
 * material goes round the whole.
 *
 * Pictures are kept: if a frame asks for exactly what the last one showed, nothing is painted (`finish` says so).
 */
import { CP, SP } from './math'
import type { Palette } from './palette'

/** A place and three directions, as the camera sees them: x to the right, y down, z toward us. */
export interface Frame {
  o: [number, number, number]
  /** Forward, to its right, and up. */
  F: [number, number, number]
  L: [number, number, number]
  U: [number, number, number]
  /** The nod and the tilt it was drawn with last (`holdHead`). */
  tip?: [number, number]
  /** The whole pixel it was put on last, and how near that is (`wholeFrame`). */
  at?: [number, number, number]
}

/** One pixel of a part, for `tint`. Change `ramp`, `t` or `fix`. */
export interface Spot {
  /** On the paper, from the root of the kin (its middle is at + 0.5), and how near it is. */
  x: number
  y: number
  z: number
  /** Where that is in the frame of the part, and which way the surface looks there. */
  f: number
  l: number
  u: number
  nf: number
  nl: number
  nu: number
  /** How far along the limb or chain it is, 0 to 1. */
  along: number
  /** Height over the ground in the world, px. */
  up: number
  /** The light on it (about 0 to 1), the ramp it has, and a colour that is used as it is (0: none). */
  t: number
  ramp: number
  fix: number
}

export interface PartOpts {
  /** Order: what has more is painted later. Use the depth of its middle, and add what looks right. */
  z: number
  ramp: number
  /** The frame `tint` measures in. */
  frame?: Frame
  /** How softly its shapes run together, px. */
  k?: number
  /** Added to the light; how strong the light is; how much darker it gets toward its foot. */
  bias?: number
  gain?: number
  grad?: number
  /**
   * How much a large part as a whole is lit from its upper left to its lower right, on top of the light on its surface:
   * so that a broad side is not one flat tone. Left out: 0.13 for a part more than 10 px across, less for a smaller one.
   */
  broad?: number
  /** Draw no line where it passes in front of something. */
  bare?: boolean
  /** Draw that line in the ink of another ramp. */
  lineRamp?: number
  /** Always the soft line (the deepest tone and not the ink). */
  soft?: boolean
  /** How far its shadow falls on what is behind it, px (0: none), and how dark that is. */
  shade?: number
  dark?: number
  /** Thin things keep the pixels that stick out of them. */
  thin?: boolean
  /** It has no light and shade: one tone for all. */
  flat?: number
  /** It throws no shadow on the ground. */
  ghost?: boolean
  /** Only its balls do: for a coat with many locks, whose shadow would cost much and show little. */
  locks?: boolean
  /** Nothing below this row (px from the root). */
  floor?: number
  /** Parts with the same number (not 0) are one thing for `mine`: a head and the hair on it. */
  group?: number
  /** It gets no outline against the ground. */
  open?: boolean
  tint?: (s: Spot) => void
  /** Called when it is on the paper: for eyes, marks and lines on top of it. */
  after?: (p: Paper) => void
}

interface Part extends PartOpts {
  from: number
  to: number
  order: number
  key: number
}

const BALL = 0
const LIMB = 1
const FLAT = 2
// The corners of a flat piece on the ground, and where a row cuts its edges.
const flatX: number[] = []
const flatY: number[] = []
const cuts: number[] = []
/** Numbers for each shape. */
const N = 18

// Light from the upper left, a little in front.
const LX = -0.4989
const LY = -0.6785
const LZ = 0.5388

const half = (x: number) => Math.round(x * 2) / 2
const fine = (x: number) => Math.round(x * 4) / 4

/**
 * What is needed only while one picture is painted. All papers of one size use the same: nothing in it is read again
 * later, and eight kin then need the room of one.
 */
class Scratch {
  readonly tone: Float32Array
  readonly lv: Uint8Array
  readonly hh: Float32Array
  readonly gx: Float32Array
  readonly gy: Float32Array
  readonly al: Float32Array
  readonly in_: Uint16Array
  readonly seen: Uint16Array
  readonly cov: Float32Array
  /** The nearest edge of a flat shape: its distance squared, and the way to it. */
  readonly best: Float64Array
  readonly ex: Float64Array
  readonly ey: Float64Array
  /** From where to where the part at hand reaches in each row. */
  readonly lo = new Int16Array(512)
  readonly hi = new Int16Array(512)
  stamp = 0
  constructor(n: number) {
    this.tone = new Float32Array(n)
    this.lv = new Uint8Array(n)
    this.hh = new Float32Array(n)
    this.gx = new Float32Array(n)
    this.gy = new Float32Array(n)
    this.al = new Float32Array(n)
    this.in_ = new Uint16Array(n)
    this.seen = new Uint16Array(n)
    this.cov = new Float32Array(n)
    this.best = new Float64Array(n)
    this.ex = new Float64Array(n)
    this.ey = new Float64Array(n)
  }
}
const scratches = new Map<number, Scratch>()
const scratchOf = (n: number) => {
  let s = scratches.get(n)
  if (!s) scratches.set(n, (s = new Scratch(n)))
  return s
}

export class Paper {
  readonly n: number
  private readonly scratch: Scratch
  private readonly ramp: Uint8Array
  private readonly tone: Float32Array
  private readonly fix: Uint8Array
  /** 1: a line runs here. */
  private readonly line: Uint8Array
  /** How near what is there is; what part it is. */
  readonly depth: Float32Array
  private readonly who: Uint8Array
  /** The finished colour numbers, 0 for nothing. */
  readonly col: Uint8Array
  private readonly lv: Uint8Array
  // One part at a time.
  private readonly hh: Float32Array
  private readonly gx: Float32Array
  private readonly gy: Float32Array
  private readonly al: Float32Array
  /** The stamp of the part whose own pixel this is. */
  private readonly in_: Uint16Array
  private readonly seen: Uint16Array
  private readonly cov: Float32Array
  private stamp = 0
  private now = 0

  private shapes = new Float64Array(N * 256)
  private nShapes = 0
  private points = new Float64Array(2048)
  private nPoints = 0
  private parts: Part[] = []
  private nParts = 0
  private order: Part[] = []
  private hash = 0
  private last = 0
  private fresh = true
  // What was painted: the box of the finished picture.
  x0 = 0
  y0 = 0
  x1 = 0
  y1 = 0
  // The box of the part at hand.
  private px0 = 0
  private py0 = 0
  private px1 = 0
  private py1 = 0
  // The same row by row: of the part at hand, and of the whole picture. Slanting things leave half of their box empty.
  private readonly lo: Int16Array
  private readonly hi: Int16Array
  readonly from: Int16Array
  readonly to: Int16Array
  private readonly spot: Spot = { x: 0, y: 0, z: 0, f: 0, l: 0, u: 0, nf: 0, nl: 0, nu: 0, along: 0, up: 0, t: 0, ramp: 0, fix: 0 }

  constructor(
    readonly pal: Palette,
    readonly w = 176,
    readonly h = 120,
    /** The pixel that is the ground under the kin. */
    readonly ox = 88,
    readonly oy = 92,
  ) {
    const n = (this.n = w * h)
    this.ramp = new Uint8Array(n)
    const s = (this.scratch = scratchOf(n))
    this.tone = s.tone
    this.fix = new Uint8Array(n)
    this.line = new Uint8Array(n)
    this.depth = new Float32Array(n).fill(-1e4)
    this.who = new Uint8Array(n)
    this.col = new Uint8Array(n)
    this.lv = s.lv
    this.hh = s.hh
    this.gx = s.gx
    this.gy = s.gy
    this.al = s.al
    this.in_ = s.in_
    this.seen = s.seen
    this.cov = s.cov
    this.lo = s.lo
    this.hi = s.hi
    this.from = new Int16Array(h).fill(w)
    this.to = new Int16Array(h)
  }

  // ---- asking for shapes ------------------------------------------------------------------------------------------
  begin() {
    this.nShapes = 0
    this.nPoints = 0
    this.nParts = 0
    this.hash = 0x811c9dc5
  }
  /** Anything a `tint` or an `after` reads must be told here, or a change of it will not be seen. */
  key(v: number) {
    this.hash = Math.imul(this.hash ^ Math.round(v * 64), 0x01000193)
    this.hash ^= this.hash >>> 13
  }

  /** Begin a part. All shapes after this belong to it. */
  part(o: PartOpts) {
    const p = o as Part
    p.from = p.to = this.nShapes
    p.order = this.nParts
    this.parts[this.nParts++] = p
    this.key(o.z)
    this.key(o.ramp)
    this.key((o.bias ?? 0) * 8)
    if (o.flat !== undefined) this.key(o.flat)
    if (o.floor !== undefined) this.key(o.floor)
    return p
  }

  private shape(kind: number): number {
    if ((this.nShapes + 1) * N > this.shapes.length) {
      const more = new Float64Array(this.shapes.length * 2)
      more.set(this.shapes)
      this.shapes = more
    }
    const at = this.nShapes++ * N
    this.shapes[at] = kind
    this.parts[this.nParts - 1].to = this.nShapes
    return at
  }

  /** A ball with three radii, at a place of a frame. */
  ball(fr: Frame, f: number, l: number, u: number, rf: number, rl = rf, ru = rf) {
    const { o, F, L, U } = fr
    const at = this.shape(BALL)
    const s = this.shapes
    const x = half(o[0] + f * F[0] + l * L[0] + u * U[0])
    const y = half(o[1] + f * F[1] + l * L[1] + u * U[1])
    const z = half(o[2] + f * F[2] + l * L[2] + u * U[2])
    rf = fine(rf)
    rl = fine(rl)
    ru = fine(ru)
    const a = rf * rf
    const b = rl * rl
    const c = ru * ru
    // The ball seen flat is an oval; Q holds its shape, and how its depth goes with x and y.
    const xx = a * F[0] * F[0] + b * L[0] * L[0] + c * U[0] * U[0]
    const xy = a * F[0] * F[1] + b * L[0] * L[1] + c * U[0] * U[1]
    const yy = a * F[1] * F[1] + b * L[1] * L[1] + c * U[1] * U[1]
    const xz = a * F[0] * F[2] + b * L[0] * L[2] + c * U[0] * U[2]
    const yz = a * F[1] * F[2] + b * L[1] * L[2] + c * U[1] * U[2]
    const zz = a * F[2] * F[2] + b * L[2] * L[2] + c * U[2] * U[2]
    const det = 1 / Math.max(1e-6, xx * yy - xy * xy)
    const pxx = yy * det
    const pxy = -xy * det
    const pyy = xx * det
    const sx = xz * pxx + yz * pxy
    const sy = xz * pxy + yz * pyy
    s[at + 1] = x
    s[at + 2] = y
    s[at + 3] = z
    s[at + 4] = pxx
    s[at + 5] = pxy
    s[at + 6] = pyy
    s[at + 7] = sx
    s[at + 8] = sy
    s[at + 9] = Math.sqrt(Math.max(0.04, zz - xz * sx - yz * sy))
    s[at + 10] = Math.sqrt(xx)
    s[at + 11] = Math.sqrt(yy)
    s[at + 12] = xx
    s[at + 13] = xy
    s[at + 14] = yy
    s[at + 15] = xz
    s[at + 16] = yz
    s[at + 17] = zz
    this.key(x)
    this.key(y)
    this.key(z)
    this.key(s[at + 9])
    this.key(s[at + 10])
    this.key(s[at + 11])
    this.key(xy)
    this.key(sx * 4)
  }

  /**
   * A limb between two places on the paper, as thick at each end as its radius says. `a0`, `a1`: how far along the
   * whole chain its ends are.
   */
  limb(x0: number, y0: number, z0: number, r0: number, x1: number, y1: number, z1: number, r1: number, a0 = 0, a1 = 1) {
    const at = this.shape(LIMB)
    const s = this.shapes
    s[at + 1] = half(x0)
    s[at + 2] = half(y0)
    s[at + 3] = Math.round(z0)
    s[at + 4] = fine(r0)
    s[at + 5] = half(x1)
    s[at + 6] = half(y1)
    s[at + 7] = Math.round(z1)
    s[at + 8] = fine(r1)
    s[at + 9] = a0
    s[at + 10] = a1
    for (let i = 1; i < 9; i++) this.key(s[at + i])
  }
  /** A limb between two places of a frame. */
  bone(fr: Frame, f0: number, l0: number, u0: number, r0: number, f1: number, l1: number, u1: number, r1: number, a0 = 0, a1 = 1) {
    const { o, F, L, U } = fr
    this.limb(
      o[0] + f0 * F[0] + l0 * L[0] + u0 * U[0], o[1] + f0 * F[1] + l0 * L[1] + u0 * U[1], o[2] + f0 * F[2] + l0 * L[2] + u0 * U[2], r0,
      o[0] + f1 * F[0] + l1 * L[0] + u1 * U[0], o[1] + f1 * F[1] + l1 * L[1] + u1 * U[1], o[2] + f1 * F[2] + l1 * L[2] + u1 * U[2], r1, a0, a1,
    )
  }
  /** A smooth tube through places on the paper: x, y, z, r for each. It is cut into `cuts` pieces between two of them. */
  tube(c: ArrayLike<number>, n: number, cuts = 3) {
    const g = (i: number, a: number) => c[(i < 0 ? 0 : i >= n ? n - 1 : i) * 4 + a]
    let x = c[0]
    let y = c[1]
    let z = c[2]
    let r = c[3]
    const all = (n - 1) * cuts
    for (let i = 0; i + 1 < n; i++)
      for (let j = 1; j <= cuts; j++) {
        const t = j / cuts
        const at = (a: number) => {
          const p0 = g(i - 1, a)
          const p1 = g(i, a)
          const p2 = g(i + 1, a)
          const p3 = g(i + 2, a)
          return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)))
        }
        const nx = at(0)
        const ny = at(1)
        const nz = at(2)
        const nr = Math.max(0.3, at(3))
        this.limb(x, y, z, r, nx, ny, nz, nr, (i * cuts + j - 1) / all, (i * cuts + j) / all)
        x = nx
        y = ny
        z = nz
        r = nr
      }
  }
  /**
   * A flat closed shape on the paper: x, y pairs. It is rounded `round` px in from its edge, and lies at depth `z`,
   * which may slope (`zx`, `zy`).
   */
  flat(pts: ArrayLike<number>, n: number, z: number, round = 2, zx = 0, zy = 0) {
    const at = this.shape(FLAT)
    const s = this.shapes
    s[at + 1] = this.nPoints
    s[at + 2] = n
    s[at + 3] = half(z)
    s[at + 4] = round
    s[at + 5] = zx
    s[at + 6] = zy
    if (this.nPoints + n * 2 > this.points.length) {
      const more = new Float64Array(this.points.length * 2 + n * 2)
      more.set(this.points)
      this.points = more
    }
    let a = 1e9
    let b = 1e9
    let c = -1e9
    let d = -1e9
    for (let i = 0; i < n; i++) {
      const x = Math.round(pts[i * 2] * 4) / 4
      const y = Math.round(pts[i * 2 + 1] * 4) / 4
      this.points[this.nPoints++] = x
      this.points[this.nPoints++] = y
      this.key(x)
      this.key(y)
      if (x < a) a = x
      if (x > c) c = x
      if (y < b) b = y
      if (y > d) d = y
    }
    s[at + 7] = a
    s[at + 8] = b
    s[at + 9] = c
    s[at + 10] = d
    // Its slope and middle, so that shapes that slope are lit as they lie.
    s[at + 11] = (a + c) / 2
    s[at + 12] = (b + d) / 2
    this.key(z)
  }

  // ---- painting ---------------------------------------------------------------------------------------------------
  /** Paints what was asked for. False if it is exactly the last picture, which is then still there. */
  finish(force = false): boolean {
    if (this.hash === this.last && !this.fresh && !force) return false
    this.last = this.hash
    this.fresh = false
    const { w } = this
    for (let y = this.y0; y < this.y1; y++) {
      const a = y * w + this.from[y]
      const b = y * w + this.to[y]
      this.from[y] = w
      this.to[y] = 0
      if (b <= a) continue
      this.ramp.fill(0, a, b)
      this.fix.fill(0, a, b)
      this.line.fill(0, a, b)
      this.who.fill(0, a, b)
      this.col.fill(0, a, b)
      this.depth.fill(-1e4, a, b)
    }
    this.x0 = w
    this.y0 = this.h
    this.x1 = this.y1 = 0
    const list = this.order
    list.length = 0
    for (let i = 0; i < this.nParts; i++) {
      const p = this.parts[i]
      let j = i
      list.push(p)
      while (j > 0 && list[j - 1].z > p.z) {
        list[j] = list[j - 1]
        j--
      }
      list[j] = p
    }
    this.lasts.length = 0
    for (let i = 0; i < list.length; i++) this.paint(list[i], i + 1)
    for (const put of this.lasts) put()
    this.colour(list)
    return true
  }

  /** The part has something in this row, from x0 to before x1. */
  private touch(x0: number, y: number, x1: number) {
    if (x0 < this.px0) this.px0 = x0
    if (y < this.py0) this.py0 = y
    if (x1 > this.px1) this.px1 = x1
    if (y + 1 > this.py1) this.py1 = y + 1
    if (x0 < this.lo[y]) this.lo[y] = x0
    if (x1 > this.hi[y]) this.hi[y] = x1
  }

  /** One value of height joins what the part has there already, softly. */
  private join(i: number, v: number, gx: number, gy: number, a: number, k: number) {
    const { seen, hh, stamp } = this
    if (seen[i] !== stamp) {
      seen[i] = stamp
      hh[i] = v
      this.gx[i] = gx
      this.gy[i] = gy
      this.al[i] = a
      return
    }
    const h = hh[i]
    const d = v - h
    if (d > k) {
      hh[i] = v
      this.gx[i] = gx
      this.gy[i] = gy
      this.al[i] = a
    } else if (d > -k) {
      const t = 0.5 + d / (2 * k)
      hh[i] = (d > 0 ? v : h) + ((k - Math.abs(d)) * (k - Math.abs(d))) / (4 * k)
      this.gx[i] += (gx - this.gx[i]) * t
      this.gy[i] += (gy - this.gy[i]) * t
      if (d > 0) this.al[i] = a
    }
  }

  private raster(p: Part) {
    const { shapes: s, w, h, ox, oy, in_, stamp, seen, hh, gx, gy, al } = this
    const k = Math.max(0.01, p.k ?? 3)
    const many = p.to - p.from > 1 && k > 0.5
    const floor = p.floor !== undefined ? Math.min(h - 2, Math.round(p.floor) + oy) : h - 2
    for (let q = p.from; q < p.to; q++) {
      const at = q * N
      const kind = s[at]
      if (kind === BALL) {
        const cx = s[at + 1] + ox - 0.5
        const cy = s[at + 2] + oy - 0.5
        const cz = s[at + 3]
        const a = s[at + 4]
        const b = s[at + 5]
        const c = s[at + 6]
        const sx = s[at + 7]
        const sy = s[at + 8]
        const deep = s[at + 9]
        const far = many ? 1 + Math.min(0.3, k / (2 * s[at + 11])) : 1
        const far2 = far * far
        const yb = Math.max(2, Math.ceil(cy - s[at + 11] * far))
        const ye = Math.min(floor - 1, Math.floor(cy + s[at + 11] * far))
        for (let y = yb; y <= ye; y++) {
          const dy = y - cy
          // Where this row cuts the oval.
          const m = (-b * dy) / a
          const disc = (far2 - (c - (b * b) / a) * dy * dy) / a
          if (disc < 0) continue
          const r = Math.sqrt(disc)
          const xb = Math.max(2, Math.ceil(cx + m - r))
          const xe = Math.min(w - 3, Math.floor(cx + m + r))
          if (xe < xb) continue
          this.touch(xb, y, xe + 1)
          let i = y * w + xb
          for (let x = xb; x <= xe; x++, i++) {
            // The same sums as in `join`, written out: this is where most of the time goes.
            const dx = x - cx
            const px = a * dx + b * dy
            const py = b * dx + c * dy
            const u2 = px * dx + py * dy
            let v = cz + sx * dx + sy * dy
            let g = 0
            if (u2 <= 1) {
              const e = Math.sqrt(1 - u2)
              g = deep / (e > 0.16 ? e : 0.16)
              v += deep * e
              in_[i] = stamp
            } else {
              const u = Math.sqrt(u2)
              g = (deep * 1.6) / u
              v -= deep * (u - 1) * 1.6
            }
            if (seen[i] !== stamp) {
              seen[i] = stamp
              hh[i] = v
              gx[i] = sx - px * g
              gy[i] = sy - py * g
              al[i] = 0
              continue
            }
            const was = hh[i]
            const d = v - was
            if (d <= -k) continue
            if (d > k) {
              hh[i] = v
              gx[i] = sx - px * g
              gy[i] = sy - py * g
              al[i] = 0
              continue
            }
            const t = 0.5 + d / (2 * k)
            const o = k - (d > 0 ? d : -d)
            hh[i] = (d > 0 ? v : was) + (o * o) / (4 * k)
            gx[i] += (sx - px * g - gx[i]) * t
            gy[i] += (sy - py * g - gy[i]) * t
            if (d > 0) al[i] = 0
          }
        }
      } else if (kind === LIMB) {
        const ax = s[at + 1] + ox - 0.5
        const ay = s[at + 2] + oy - 0.5
        const az = s[at + 3]
        const ar = s[at + 4]
        const bx = s[at + 5] + ox - 0.5
        const by = s[at + 6] + oy - 0.5
        const bz = s[at + 7]
        const br = s[at + 8]
        const a0 = s[at + 9]
        const a1 = s[at + 10]
        const vx = bx - ax
        const vy = by - ay
        const l2 = vx * vx + vy * vy || 1e-6
        const far = many ? 1 + Math.min(0.3, k / (ar + br)) : 1
        const yb = Math.max(2, Math.ceil(Math.min(ay - ar * far, by - br * far)))
        const ye = Math.min(floor - 1, Math.floor(Math.max(ay + ar * far, by + br * far)))
        const xb = Math.max(2, Math.ceil(Math.min(ax - ar * far, bx - br * far)))
        const xe = Math.min(w - 3, Math.floor(Math.max(ax + ar * far, bx + br * far)))
        if (xe < xb || ye < yb) continue
        // Along a row only what is near its line can be on it.
        const lean = vy ? vx / vy : 0
        const wide = Math.abs(vy) > 0.2 ? (Math.max(ar, br) * far * Math.sqrt(l2)) / Math.abs(vy) + 1 : 1e4
        for (let y = yb; y <= ye; y++) {
          const mid = ax + (y - ay) * lean
          const from = wide > 1e3 ? xb : Math.max(xb, Math.floor(mid - wide))
          const to = wide > 1e3 ? xe : Math.min(xe, Math.ceil(mid + wide))
          if (to < from) continue
          this.touch(from, y, to + 1)
          for (let x = from, i = y * w + from; x <= to; x++, i++) {
            let t = ((x - ax) * vx + (y - ay) * vy) / l2
            t = t < 0 ? 0 : t > 1 ? 1 : t
            const dx = x - ax - vx * t
            const dy = y - ay - vy * t
            const r = ar + (br - ar) * t
            const d2 = dx * dx + dy * dy
            const lim = r * far
            if (d2 > lim * lim) continue
            const z = az + (bz - az) * t
            if (d2 <= r * r) {
              const e = Math.sqrt(r * r - d2)
              const g = 1 / Math.max(e, 0.16 * r)
              this.join(i, z + e, -dx * g, -dy * g, a0 + (a1 - a0) * t, k)
              in_[i] = stamp
            } else {
              const d = Math.sqrt(d2)
              this.join(i, z - (d - r) * 1.6, (-dx * 1.6) / d, (-dy * 1.6) / d, a0 + (a1 - a0) * t, k)
            }
          }
        }
      } else this.rasterFlat(at, k, floor)
    }
  }

  private readonly cross = new Float64Array(16)
  private rasterFlat(at: number, k: number, floor: number) {
    const { shapes: s, points: pt, w, ox, oy, cov, cross } = this
    const from = s[at + 1]
    const n = s[at + 2]
    const R = Math.max(0.5, s[at + 4])
    const xb = Math.max(2, Math.floor(s[at + 7] + ox))
    const xe = Math.min(w - 3, Math.ceil(s[at + 9] + ox))
    const yb = Math.max(2, Math.floor(s[at + 8] + oy))
    const ye = Math.min(floor - 1, Math.ceil(s[at + 10] + oy))
    if (xe < xb || ye < yb) return
    for (let y = yb; y <= ye; y++) {
      cov.fill(0, y * w + xb, y * w + xe + 1)
      let x0 = xe + 1
      let x1 = xb
      for (let q = 0; q < 4; q++) {
        const row = y + (q + 0.5) / 4 - oy
        let m = 0
        let ax = pt[from + n * 2 - 2]
        let ay = pt[from + n * 2 - 1]
        for (let i = 0; i < n; i++) {
          const bx = pt[from + i * 2]
          const by = pt[from + i * 2 + 1]
          if (ay > row !== by > row && m < 16) {
            const x = ax + ((row - ay) * (bx - ax)) / (by - ay)
            let j = m++
            while (j > 0 && cross[j - 1] > x) {
              cross[j] = cross[j - 1]
              j--
            }
            cross[j] = x
          }
          ax = bx
          ay = by
        }
        for (let j = 0; j + 1 < m; j += 2) {
          const a = cross[j] + ox
          const b = cross[j + 1] + ox
          const from = Math.max(xb, Math.floor(a))
          const to = Math.min(xe, Math.floor(b))
          if (from < x0) x0 = from
          if (to + 1 > x1) x1 = to + 1
          for (let x = from; x <= to; x++) cov[y * w + x] += Math.max(0, Math.min(b, x + 1) - Math.max(a, x))
        }
      }
      if (x1 > x0) this.touch(x0, y, x1)
    }
    // The nearest edge says how round it is at a pixel, and which way it falls. Farther in than `R` from every edge it
    // is level, so each edge is only asked about the pixels near it.
    const { best, ex, ey } = this.scratch
    const R2 = R * R
    for (let y = yb; y <= ye; y++) best.fill(R2, y * w + xb, y * w + xe + 1)
    let ax = pt[from + n * 2 - 2]
    let ay = pt[from + n * 2 - 1]
    for (let j = 0; j < n; j++) {
      const bx = pt[from + j * 2]
      const by = pt[from + j * 2 + 1]
      const vx = bx - ax
      const vy = by - ay
      const l2 = vx * vx + vy * vy || 1e-6
      const x0 = Math.max(xb, Math.floor((ax < bx ? ax : bx) - R + ox - 0.5))
      const x1 = Math.min(xe, Math.ceil((ax > bx ? ax : bx) + R + ox - 0.5))
      const y0 = Math.max(yb, Math.floor((ay < by ? ay : by) - R + oy - 0.5))
      const y1 = Math.min(ye, Math.ceil((ay > by ? ay : by) + R + oy - 0.5))
      // Along a row, the strip of pixels that are near the line it lies on.
      const lean = vy ? vx / vy : 0
      const wide = Math.abs(vy) > 1e-6 ? (R * Math.sqrt(l2)) / Math.abs(vy) + 1 : 1e9
      for (let y = y0; y <= y1; y++) {
        const py = y + 0.5 - oy
        const mid = ax + (py - ay) * lean + ox - 0.5
        const from = wide > 1e8 ? x0 : Math.max(x0, Math.floor(mid - wide))
        const to = wide > 1e8 ? x1 : Math.min(x1, Math.ceil(mid + wide))
        for (let x = from, i = y * w + from; x <= to; x++, i++) {
          if (cov[i] < 1.9) continue
          const px = x + 0.5 - ox
          let t = ((px - ax) * vx + (py - ay) * vy) / l2
          t = t < 0 ? 0 : t > 1 ? 1 : t
          const dx = px - ax - vx * t
          const dy = py - ay - vy * t
          const d = dx * dx + dy * dy
          if (d < best[i]) {
            best[i] = d
            ex[i] = dx
            ey[i] = dy
          }
        }
      }
      ax = bx
      ay = by
    }
    const zx = s[at + 5]
    const zy = s[at + 6]
    const { in_, stamp } = this
    for (let y = yb; y <= ye; y++) {
      const row = s[at + 3] + zy * (y + 0.5 - oy - s[at + 12])
      for (let x = xb, i = y * w + xb; x <= xe; x++, i++) {
        if (cov[i] < 1.9) continue
        const level = row + zx * (x + 0.5 - ox - s[at + 11])
        in_[i] = stamp
        if (best[i] >= R2) {
          this.join(i, level + R, zx, zy, 0, k)
          continue
        }
        const d = Math.sqrt(best[i])
        const u = 1 - d / R
        const e = Math.sqrt(1 - u * u)
        const g = d > 0.01 ? u / Math.max(e, 0.16) / d : 0
        this.join(i, level + R * e, zx + ex[i] * g, zy + ey[i] * g, 0, k)
      }
    }
  }

  private paint(p: Part, id: number) {
    this.now = id
    if (p.to > p.from) {
      const s = this.scratch
      s.stamp = (s.stamp + 1) & 0xffff
      if (!s.stamp) {
        this.seen.fill(0)
        this.in_.fill(0)
        s.stamp = 1
      }
      this.stamp = s.stamp
      this.px0 = this.w
      this.py0 = this.h
      this.px1 = this.py1 = 0
      this.lo.fill(this.w, 0, this.h)
      this.hi.fill(0, 0, this.h)
      this.raster(p)
      if (this.px1 > this.px0) this.lay(p, id)
    }
    p.after?.(this)
  }

  private lay(p: Part, id: number) {
    const { w, seen, in_, stamp, ramp, tone, fix, line, depth, who, hh, gx, gy, al, ox, oy, px0, py0, px1, py1 } = this
    const { lo, hi } = this
    // What stands out by one pixel goes, and a hole of one is filled.
    if (!p.thin)
      for (let y = py0; y < py1; y++)
        for (let x = lo[y], i = y * w + x, e = hi[y]; x < e; x++, i++) {
          if (seen[i] !== stamp) continue
          const n = (in_[i - 1] === stamp ? 1 : 0) + (in_[i + 1] === stamp ? 1 : 0) + (in_[i - w] === stamp ? 1 : 0) + (in_[i + w] === stamp ? 1 : 0)
          if (in_[i] === stamp) {
            if (n < 2) in_[i] = 0
          } else if (n === 4) in_[i] = stamp
        }
    const shade = p.shade ?? 2
    const dark = p.dark ?? 0.22
    const pal = this.pal
    const lr = p.lineRamp ?? p.ramp
    const ink = pal.of(lr, 0)
    const soft = pal.of(lr, 1)
    const line1 = !p.bare
    if (shade || line1)
      for (let y = Math.max(shade, py0 - 1); y < py1 + Math.max(1, shade); y++) {
        // As far as something of the part is above, below or beside, or throws its shadow to here.
        let x0 = Math.min(lo[y], lo[y + 1])
        let x1 = Math.max(hi[y], hi[y + 1])
        for (let q = 1; q <= Math.max(1, shade); q++) {
          x0 = Math.min(x0, lo[y - q])
          x1 = Math.max(x1, hi[y - q] ? hi[y - q] + Math.round(q * 0.6) : 0)
        }
        for (let x = x0 - 1, i = y * w + x; x < x1 + 1; x++, i++) {
          if (!ramp[i] || in_[i] === stamp) continue
          for (let q = 1; q <= shade; q++)
            if (in_[i - q * w - Math.round(q * 0.6)] === stamp) {
              tone[i] -= dark
              break
            }
          if (line1) {
            const r = in_[i + 1] === stamp || in_[i + w] === stamp
            const u = in_[i - 1] === stamp || in_[i - w] === stamp
            if (r || u) {
              line[i] = 1
              fix[i] = p.soft || (r && !u) ? soft : ink
              who[i] = id
            }
          }
        }
      }
    // Its own pixels.
    const { flat } = p
    const bias = 0.32 + (p.bias ?? 0)
    const gain = 0.62 * (p.gain ?? 1)
    const grad = p.grad ?? 0
    const tall = 1 / Math.max(1, py1 - py0 - 1)
    // The large light over the whole of it, across its shorter side.
    const across = Math.min(px1 - px0, py1 - py0)
    const broad = flat !== undefined ? 0 : (p.broad ?? 0.13 * Math.min(1, Math.max(0, (across - 5) / 6)))
    const bx = (-0.8 * broad) / (px1 - px0)
    const by = (-1.7 * broad) / (py1 - py0)
    const bc = -bx * (px0 + px1 - 1) * 0.5
    const { tint, frame } = p
    const s = this.spot
    for (let y = py0; y < py1; y++) {
      const down = grad * ((y - py0) * tall - 0.5) - by * (y - (py0 + py1 - 1) * 0.5) - bc
      const x0 = lo[y]
      const x1 = hi[y]
      if (x1 <= x0) continue
      if (x0 < this.from[y]) this.from[y] = x0
      if (x1 > this.to[y]) this.to[y] = x1
      for (let x = x0, i = y * w + x0; x < x1; x++, i++) {
        if (in_[i] !== stamp) continue
        const a = gx[i]
        const b = gy[i]
        const n = 1 / Math.sqrt(a * a + b * b + 1)
        let t = flat !== undefined ? flat - down : (-a * LX - b * LY + LZ) * n * gain + bias - down + bx * x
        let r = p.ramp
        let f = 0
        if (tint) {
          const X = x - ox + 0.5
          const Y = y - oy + 0.5
          s.x = x - ox
          s.y = y - oy
          s.z = hh[i]
          s.along = al[i]
          s.up = -Y * CP + hh[i] * SP
          s.t = t
          s.ramp = r
          s.fix = 0
          if (frame) {
            const { o, F, L, U } = frame
            const dx = X - o[0]
            const dy = Y - o[1]
            const dz = hh[i] - o[2]
            s.f = dx * F[0] + dy * F[1] + dz * F[2]
            s.l = dx * L[0] + dy * L[1] + dz * L[2]
            s.u = dx * U[0] + dy * U[1] + dz * U[2]
            s.nf = (-a * F[0] - b * F[1] + F[2]) * n
            s.nl = (-a * L[0] - b * L[1] + L[2]) * n
            s.nu = (-a * U[0] - b * U[1] + U[2]) * n
          }
          tint(s)
          t = s.t
          r = s.ramp
          f = s.fix
        }
        ramp[i] = r + 1
        tone[i] = t
        fix[i] = f
        line[i] = 0
        depth[i] = hh[i]
        who[i] = id
      }
    }
    if (px0 < this.x0) this.x0 = px0
    if (py0 < this.y0) this.y0 = py0
    if (px1 > this.x1) this.x1 = px1
    if (py1 > this.y1) this.y1 = py1
  }

  // ---- by hand, from `after` --------------------------------------------------------------------------------------
  private lasts: (() => void)[] = []
  /**
   * From `after`: this is painted when every part is there, on top of them all. For the little that must be seen whatever
   * hangs over it, such as a closed eye under a fringe. Ask `depthAt` whether what is there now is only hair, or something that
   * is really in front.
   */
  atLast(put: () => void) {
    this.lasts.push(put)
  }
  /** How near what is painted there is, as `z` of the parts. Very low where there is nothing. */
  depthAt(x: number, y: number): number {
    x += this.ox
    y += this.oy
    return x < 0 || y < 0 || x >= this.w || y >= this.h ? -1e4 : this.depth[y * this.w + x]
  }
  /**
   * One pixel of a colour. Only on what is there, unless `free`: then it is a pixel of its own, with no outline, and `z`
   * says how near it is (left out: over the middle of the kin). In water that decides whether it is seen through it.
   */
  dot(x: number, y: number, c: number, free = false, z = 0) {
    x += this.ox
    y += this.oy
    if (x < 2 || y < 2 || x >= this.w - 2 || y >= this.h - 2) return
    const i = y * this.w + x
    if (!this.ramp[i]) {
      if (!free) return
      this.line[i] = 2
      this.depth[i] = z
      if (x < this.x0) this.x0 = x
      if (y < this.y0) this.y0 = y
      if (x + 1 > this.x1) this.x1 = x + 1
      if (y + 1 > this.y1) this.y1 = y + 1
      if (x < this.from[y]) this.from[y] = x
      if (x + 1 > this.to[y]) this.to[y] = x + 1
    }
    this.fix[i] = c
  }
  /** Whether that pixel belongs to the part that was painted last, or to its group: so that eyes stay on the head. */
  mine(x: number, y: number): boolean {
    x += this.ox
    y += this.oy
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return false
    const i = y * this.w + x
    const id = this.who[i]
    if (!id || !this.ramp[i]) return false
    if (id === this.now) return true
    const g = this.order[this.now - 1].group
    return !!g && this.order[id - 1].group === g
  }
  /** Whether something is painted there. */
  on(x: number, y: number): boolean {
    x += this.ox
    y += this.oy
    return x >= 0 && y >= 0 && x < this.w && y < this.h && this.ramp[y * this.w + x] > 0
  }
  /** A little more or less light on one pixel (not on lines). */
  bump(x: number, y: number, b: number) {
    const i = (y + this.oy) * this.w + x + this.ox
    if (this.ramp[i] && !this.line[i]) this.tone[i] += b
  }
  /** A row of pixels from one place to another. */
  streak(x0: number, y0: number, x1: number, y1: number, put: (x: number, y: number, t: number) => void) {
    const n = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))))
    for (let i = 0; i <= n; i++) put(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), i / n)
  }

  /** A thread one pixel thick from one place of the paper to another, free in the air or in front of what is there. */
  thread(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, c: number) {
    this.streak(x0, y0, x1, y1, (x, y, t) => {
      const z = z0 + (z1 - z0) * t
      const i = (y + this.oy) * this.w + x + this.ox
      if (!this.ramp[i] || this.depth[i] <= z) this.dot(x, y, c, true, z)
    })
  }

  // ---- light to colours -------------------------------------------------------------------------------------------
  private colour(list: Part[]) {
    const { w, h, ramp, tone, fix, line, lv, col, pal, who, depth } = this
    const x0 = (this.x0 = Math.max(2, this.x0 - 1))
    const y0 = (this.y0 = Math.max(2, this.y0 - 1))
    const x1 = (this.x1 = Math.min(w - 2, this.x1 + 1))
    const y1 = (this.y1 = Math.min(h - 2, this.y1 + 1))
    const { from, to } = this
    // One row more on every side, for the outline: its rows reach as far as those above and below them.
    let above = w
    let last = 0
    for (let y = y0; y < y1; y++) {
      const a = from[y]
      const b = to[y]
      const f = Math.min(a - 1, above, from[y + 1])
      const e = Math.max(b ? b + 1 : 0, last, to[y + 1])
      above = a
      last = b
      from[y] = Math.max(x0, f)
      to[y] = Math.min(x1, e)
    }
    for (let y = y0; y < y1; y++)
      for (let i = y * w + from[y] - 1, e = y * w + to[y] + 1; i < e; i++) {
        const t = tone[i]
        lv[i] = !ramp[i] || fix[i] ? 0 : t > 0.93 ? 5 : t > 0.72 ? 4 : t > 0.46 ? 3 : t > 0.24 ? 2 : 1
      }
    // Sweep up lonely pixels.
    for (let pass = 0, more = true; pass < 2 && more; pass++) {
      more = false
      for (let y = y0; y < y1; y++)
        for (let i = y * w + from[y], e = y * w + to[y]; i < e; i++) {
          const me = lv[i]
          if (!me) continue
          const r = ramp[i]
          if ((lv[i - 1] === me && ramp[i - 1] === r) || (lv[i + 1] === me && ramp[i + 1] === r) || (lv[i - w] === me && ramp[i - w] === r) || (lv[i + w] === me && ramp[i + w] === r)) continue
          const a = ramp[i - 1] === r ? lv[i - 1] : 0
          const b = ramp[i + 1] === r ? lv[i + 1] : 0
          const c = ramp[i - w] === r ? lv[i - w] : 0
          const d = ramp[i + w] === r ? lv[i + w] : 0
          if ((a ? 1 : 0) + (b ? 1 : 0) + (c ? 1 : 0) + (d ? 1 : 0) < 3) continue
          lv[i] = a === b ? a : c && c === d ? c : a || b || c
          more = true
        }
    }
    const R = pal.ramps
    for (let y = y0; y < y1; y++)
      for (let i = y * w + from[y], e = y * w + to[y]; i < e; i++) {
        if (fix[i]) {
          col[i] = fix[i]
          if (ramp[i] || line[i] === 2) continue
        } else if (lv[i]) {
          col[i] = R[(ramp[i] - 1) * 6 + lv[i]]
          continue
        } else if (ramp[i] || line[i] === 2) continue
        // The outline, in the ink of what it goes round.
        const j = ramp[i + w] ? i + w : ramp[i + 1] ? i + 1 : ramp[i - 1] ? i - 1 : ramp[i - w] ? i - w : 0
        if (!j || (who[j] && list[who[j] - 1].open)) continue
        col[i] = R[(ramp[j] - 1) * 6]
        depth[i] = depth[j]
      }
  }

  // ---- the shadow on the ground -----------------------------------------------------------------------------------
  /**
   * The shadow of the true pose. `kx`, `ky`: how far a point one px high throws its shadow east and down the map (0, 0:
   * what lies right under it), `lift` how high the root is over the ground. Fills `out` (`w` by `h`, the root at `ox`, `oy`) with 1
   * and makes `box` (x0, y0, x1, y1) hold it.
   */
  shadow(out: Uint8Array, w: number, h: number, ox: number, oy: number, kx: number, ky: number, lift: number, box: number[], near = false) {
    const s = this.shapes
    // From what the camera sees (x, y, z) to the ground (X, Y): height is -y CP + z SP, depth on the ground y SP + z CP.
    const xy = -kx * CP
    const xz = kx * SP
    const yy = SP * SP - ky * CP
    const yz = SP * CP + ky * SP
    const px = kx * lift
    const py = ky * lift
    const oval = (cx: number, cy: number, a: number, b: number, d: number, up: number) => {
      // Of the shape X = (cx, cy), covariance a b d.
      if (near) {
        // By how far its underside is over the ground.
        const low = up - Math.sqrt(d) / SP
        // What is higher does not darken the ground. Under the middle of the body `shadowOf` lays a patch.
        if (low > (a < 25 ? 4 : 5)) return
        // Off the ground the whole of it draws together. High up only a small round patch is left (`shadowOf`).
        const all = 1 - lift / 34
        if (all < 0.55) return
        cx = ox + (cx - ox) * all
        cy = oy + (cy - oy) * all
        const q = (1 - low * 0.03) * all
        a *= q * q
        b *= q * q
        d *= q * q
      }
      const det = a * d - b * b
      if (det < 0.02) return
      const ex = Math.sqrt(a)
      const ey = Math.sqrt(d)
      for (let y = Math.max(0, Math.ceil(cy - ey - 0.5)); y <= Math.min(h - 1, cy + ey - 0.5); y++) {
        const Y = y + 0.5 - cy
        const m = (b * Y) / d
        const r = Math.sqrt(Math.max(0, (det / d) * (1 - (Y * Y) / d)))
        const from = Math.max(0, Math.ceil(cx + m - r - 0.5))
        const to = Math.min(w, Math.floor(cx + m + r - 0.5) + 1)
        if (to <= from) continue
        for (let i = y * w + from, e = y * w + to; i < e; i++) out[i] = 1
        if (from < box[0]) box[0] = from
        if (to > box[2]) box[2] = to
        if (y < box[1]) box[1] = y
        if (y >= box[3]) box[3] = y + 1
      }
    }
    const disc = (x: number, y: number, z: number, r: number) =>
      oval(ox + x + xy * y + xz * z + px, oy + yy * y + yz * z + py, r * r * (1 + xy * xy + xz * xz), r * r * (xy * yy + xz * yz), r * r * (yy * yy + yz * yz), -y * CP + z * SP)
    for (let i = 0; i < this.nParts; i++) {
      const p = this.parts[i]
      if (p.ghost) continue
      for (let q = p.from; q < p.to; q++) {
        const at = q * N
        if (s[at] === BALL) {
          const xx = s[at + 12]
          const qxy = s[at + 13]
          const qyy = s[at + 14]
          const qxz = s[at + 15]
          const qyz = s[at + 16]
          const zz = s[at + 17]
          const a = xx + 2 * xy * qxy + 2 * xz * qxz + xy * xy * qyy + 2 * xy * xz * qyz + xz * xz * zz
          const d = yy * yy * qyy + 2 * yy * yz * qyz + yz * yz * zz
          const b = yy * qxy + yz * qxz + xy * yy * qyy + (xy * yz + xz * yy) * qyz + xz * yz * zz
          oval(ox + s[at + 1] + xy * s[at + 2] + xz * s[at + 3] + px, oy + yy * s[at + 2] + yz * s[at + 3] + py, a, b, d, -s[at + 2] * CP + s[at + 3] * SP)
        } else if (p.locks || (near && (s[at] === FLAT || s[at + 4] < 1.6))) {
          continue
        } else if (s[at] === LIMB) {
          const long = Math.hypot(s[at + 5] - s[at + 1], s[at + 6] - s[at + 2], s[at + 7] - s[at + 3])
          const n = Math.max(1, Math.ceil(long / Math.max(1.2, s[at + 4] + s[at + 8])))
          for (let j = 0; j <= n; j++) {
            const t = j / n
            disc(s[at + 1] + (s[at + 5] - s[at + 1]) * t, s[at + 2] + (s[at + 6] - s[at + 2]) * t, s[at + 3] + (s[at + 7] - s[at + 3]) * t, Math.max(0.9, s[at + 4] + (s[at + 8] - s[at + 4]) * t))
          }
        } else {
          // A flat piece: its own outline, laid on the ground and filled.
          const n = s[at + 2]
          let top = h
          let end = 0
          for (let j = 0; j < n; j++) {
            const x = this.points[s[at + 1] + j * 2]
            const y = this.points[s[at + 1] + j * 2 + 1]
            const z = s[at + 3] + s[at + 5] * (x - s[at + 11]) + s[at + 6] * (y - s[at + 12])
            flatX[j] = ox + x + xy * y + xz * z + px
            flatY[j] = oy + yy * y + yz * z + py
            top = Math.min(top, flatY[j])
            end = Math.max(end, flatY[j])
            disc(x, y, z, 1.2)
          }
          for (let y = Math.max(0, Math.ceil(top - 0.5)); y <= Math.min(h - 1, end - 0.5); y++) {
            cuts.length = 0
            for (let j = 0, i = n - 1; j < n; i = j++) if (flatY[j] > y + 0.5 !== flatY[i] > y + 0.5) cuts.push(flatX[j] + ((y + 0.5 - flatY[j]) * (flatX[i] - flatX[j])) / (flatY[i] - flatY[j]))
            cuts.sort((p, q) => p - q)
            for (let c = 0; c + 1 < cuts.length; c += 2) {
              const from = Math.max(0, Math.ceil(cuts[c] - 0.5))
              const to = Math.min(w, Math.floor(cuts[c + 1] - 0.5) + 1)
              if (to <= from) continue
              for (let i = y * w + from, e = y * w + to; i < e; i++) out[i] = 1
              if (from < box[0]) box[0] = from
              if (to > box[2]) box[2] = to
              if (y < box[1]) box[1] = y
              if (y >= box[3]) box[3] = y + 1
            }
          }
        }
      }
    }
  }
}
