/**
 * A windsock: an ear held open by a hoop, filled along its length by the wind that blows into it.
 *
 * It is a gauge. A real sock is cut so that the wind lifts it a band at a time, one for each 3 knots, and it stands
 * straight out at 15 (US Federal Aviation Administration, AC 150/5345-27). So here band 1 is straight at 3 knots,
 * band 2 at 6 and so on, and the band after the last straight one hangs part way. The air has to come in by the hoop, so a band fills only
 * after the one before it. An empty band is a hanging weight: it swings when its owner moves.
 *
 * It feels the air that goes by: the wind at the hoop's own height and place, less its own movement. While its owner
 * runs it shows both, so it can be read as a gauge of the wind only when the owner stands.
 *
 * Metres and seconds. East is +x, south is +y, up is +z.
 */
import { clamp } from './num'
import { G } from './units'

/** Metres a second for one band: 3 knots. */
export const BAND = (3 * 1852) / 3600

export interface SockBand {
  /** How full of air it is, 0 to 1. */
  full: number
  /** The way it points, a unit vector, and how fast that turns. */
  x: number
  y: number
  z: number
  vx: number
  vy: number
  vz: number
}
export interface Sock {
  bands: SockBand[]
  /** Length of the whole ear, metres. */
  long: number
  /** Nothing is known yet of how the hoop moved: before the first step, and after it was put in place. */
  fresh: boolean
  /** The hoop's speed a step ago, for what hangs. */
  hx: number
  hy: number
  hz: number
  /** Where the flutter is, radians. */
  phase: number
}

export const newSock = (bands: number, long: number): Sock => ({
  bands: Array.from({ length: bands }, () => ({ full: 0, x: 0, y: 0, z: -1, vx: 0, vy: 0, vz: 0 })),
  long,
  fresh: true,
  hx: 0,
  hy: 0,
  hz: 0,
  phase: 0,
})

/** How many bands a steady wind of this speed fills. 3.4 is three straight and the fourth part way up. */
export const bandsFor = (speed: number, bands: number): number => clamp(speed / BAND, 0, bands)

export interface SockAir {
  /** The wind at the hoop, m/s, and the air rising there. */
  x: number
  y: number
  z: number
}

/** One step. `own` is how the hoop itself moves, m/s. */
export function sockStep(s: Sock, air: SockAir, own: SockAir, h: number): void {
  const wx = air.x - own.x,
    wy = air.y - own.y,
    wz = air.z - own.z,
    flat = Math.hypot(wx, wy),
    speed = Math.hypot(flat, wz),
    first = s.fresh,
    lim = 3 * G,
    // What hangs, hangs away from the hoop's own speeding up.
    ax = first ? 0 : clamp((own.x - s.hx) / h, -lim, lim),
    ay = first ? 0 : clamp((own.y - s.hy) / h, -lim, lim),
    az = first ? 0 : clamp((own.z - s.hz) / h, -lim, lim),
    gz = -(G + az),
    gm = Math.max(0.05 * G, Math.hypot(ax, ay, gz)),
    n = s.bands.length,
    lift = speed / BAND
  s.fresh = false
  s.hx = own.x
  s.hy = own.y
  s.hz = own.z
  s.phase = (s.phase + (2 * Math.PI * 0.3 * speed * h) / s.long) % (2 * Math.PI)
  let before = 1
  for (let i = 0; i < n; i++) {
    const b = s.bands[i],
      // It fills only from a band that is nearly full itself.
      want = clamp(lift - i, 0, 1) * clamp(before / 0.85, 0, 1),
      // Air goes along it at some part of the wind's own speed. It empties slower, by its weight.
      tau = want > b.full ? 0.05 + s.long / n / (0.3 * Math.max(0.5, speed)) : 0.28
    b.full = want + (b.full - want) * Math.exp(-h / tau)
    before = b.full
    // From hanging straight down to straight along the wind, by how full it is.
    const t = (b.full * Math.PI) / 2,
      c = Math.cos(t),
      q = Math.sin(t)
    let tx = (-ax / gm) * c + (speed > 0 ? wx / speed : 0) * q,
      ty = (-ay / gm) * c + (speed > 0 ? wy / speed : 0) * q,
      tz = (gz / gm) * c + (speed > 0 ? wz / speed : 0) * q
    const m = Math.hypot(tx, ty, tz)
    if (m > 1e-6) {
      tx /= m
      ty /= m
      tz /= m
    } else {
      tx = b.x
      ty = b.y
      tz = b.z
    }
    // A hanging rod swings at 1.5 g / L. The wind holds what it fills more tightly. The tip is the last to know.
    const w = Math.sqrt(((1.5 * gm) / s.long) * (1 + 0.5 * b.full * lift * lift)) * (1 - (0.35 * i) / n),
      keep = Math.exp(-2 * 0.32 * w * h)
    b.vx = (b.vx + (tx - b.x) * w * w * h) * keep
    b.vy = (b.vy + (ty - b.y) * w * w * h) * keep
    b.vz = (b.vz + (tz - b.z) * w * w * h) * keep
    // It turns, it does not stretch.
    const out = b.vx * b.x + b.vy * b.y + b.vz * b.z
    b.vx -= out * b.x
    b.vy -= out * b.y
    b.vz -= out * b.z
    const x = b.x + b.vx * h,
      y = b.y + b.vy * h,
      z = b.z + b.vz * h,
      d = Math.hypot(x, y, z)
    b.x = x / d
    b.y = y / d
    b.z = z / d
  }
}

/** How many bands stand out now, with the part of the next one. */
export const bandsUp = (s: Sock): number => s.bands.reduce((a, b) => a + b.full, 0)

/**
 * The line of the ear from the hoop (0, 0, 0) to the tip, one point more than it has bands, each band `step` long in
 * any unit. A band that is half full flaps the most, as cloth does. `flap` 0 leaves that out (reduced motion).
 */
export function sockLine(s: Sock, step: number, flap = 1): { x: number; y: number; z: number }[] {
  const line = [{ x: 0, y: 0, z: 0 }]
  let x = 0,
    y = 0,
    z = 0
  s.bands.forEach((b, i) => {
    const wave = flap * (0.04 * b.full + 0.7 * b.full * (1 - b.full)) * Math.sin(s.phase - i * 1.4)
    x += b.x * step
    y += b.y * step
    z += (b.z + wave * Math.hypot(b.x, b.y)) * step
    line.push({ x, y, z })
  })
  return line
}
