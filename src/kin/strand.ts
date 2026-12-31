/** What hangs loose: chains on springs, in the real wind and in the wind of the kin's own way. */
import { CP, DT, SP, clamp, mix } from './math'
import type { Frame } from './paper'
import type { Kin, Strand, StrandDef } from './types'

/** Drawn px a second that 1 m/s of wind is to something light. */
export const GUST = 24

export const makeStrand = (d: StrandDef): Strand => ({
  p: new Float64Array(d.rest.length),
  v: new Float64Array(d.rest.length),
  rest: Float64Array.from(d.rest),
})

/** A place of a frame on the paper. */
export const place = (fr: Frame, f: number, l: number, u: number, out: Float64Array | number[], at = 0) => {
  const { o, F, L, U } = fr
  out[at] = o[0] + f * F[0] + l * L[0] + u * U[0]
  out[at + 1] = o[1] + f * F[1] + l * L[1] + u * U[1]
  out[at + 2] = o[2] + f * F[2] + l * L[2] + u * U[2]
}

const want = new Float64Array(3)

export function stepStrand(k: Kin, d: StrandDef, s: Strand, i: number, first = false) {
  const fr = k.frames[d.on]
  const { p, v, rest } = s
  const n = rest.length / 3
  if (first) {
    for (let j = 0; j < n; j++) place(fr, rest[j * 3], rest[j * 3 + 1], rest[j * 3 + 2], p, j * 3)
    v.fill(0)
    return
  }
  const still = k.intent.still
  // The wind at the height of its root, less its own speed.
  const high = -p[1] * CP + p[2] * SP + k.h
  const metres = Math.max(0.05, high / 60)
  const wind = k.sense.wind(metres)
  const wx = wind.x * GUST - k.vx
  const wd = wind.y * GUST - k.vy
  const wu = k.sense.rise(metres) * GUST - (k.air ? k.vh : 0)
  // On the paper: east is x, down the map is y SP and depth CP, up is -y CP and depth SP.
  const ax = wx
  const ay = wd * SP - wu * CP
  const az = wd * CP + wu * SP
  const blow = Math.hypot(wx, wd)
  // It sheds eddies first from one edge and then from the other, so a steady wind makes it flutter.
  const flap = still ? 0 : Math.sin(k.t * (9 + i * 1.7) + i * 2.1) * 0.32 * Math.min(150, blow) * (d.flap ?? 1)
  const px = clamp(-k.ax * 0.5, -300, 300)
  const pd = clamp(-k.ay * 0.5, -300, 300)
  const weight = k.air ? 0 : d.weight
  for (let j = 0; j < n; j++) {
    const at = j * 3
    place(fr, rest[at], rest[at + 1], rest[at + 2], want)
    if (j === 0) {
      // All of it goes along with its root, whatever the root does; what is left over is its own swing.
      const dx = want[0] - p[0]
      const dy = want[1] - p[1]
      const dz = want[2] - p[2]
      const far = Math.abs(dx) + Math.abs(dy) + Math.abs(dz)
      const c = far > 6 ? 0.8 : 0.45
      for (let m = 3; m < p.length; m += 3) {
        p[m] += dx * c
        p[m + 1] += dy * c
        p[m + 2] += dz * c
      }
      p[0] = want[0]
      p[1] = want[1]
      p[2] = want[2]
      continue
    }
    const t = n > 2 ? (j - 1) / (n - 2) : 1
    const kk = mix(d.k0, d.k1, t)
    const g = d.drag * (0.4 + 0.6 * t)
    const c = still ? 2 * Math.sqrt(kk) : d.damp
    const fall = weight * t
    v[at] += (kk * (want[0] - p[at]) - c * v[at] + g * (ax - v[at]) + px * t) * DT
    v[at + 1] += (kk * (want[1] - p[at + 1]) - c * v[at + 1] + g * (ay - v[at + 1]) - flap * g * 0.22 * t + (fall + pd * t * SP) * 1) * DT
    v[at + 2] += (kk * (want[2] - p[at + 2]) - c * v[at + 2] + g * (az - v[at + 2]) + pd * t * CP) * DT
    p[at] += v[at] * DT
    p[at + 1] += v[at + 1] * DT
    p[at + 2] += v[at + 2] * DT
    // It bends; it does not get longer.
    const len = Math.hypot(rest[at] - rest[at - 3], rest[at + 1] - rest[at - 2], rest[at + 2] - rest[at - 1])
    const dx = p[at] - p[at - 3]
    const dy = p[at + 1] - p[at - 2]
    const dz = p[at + 2] - p[at - 1]
    const q = len / (Math.hypot(dx, dy, dz) || 1)
    p[at] = p[at - 3] + dx * q
    p[at + 1] = p[at - 2] + dy * q
    p[at + 2] = p[at - 1] + dz * q
  }
}
