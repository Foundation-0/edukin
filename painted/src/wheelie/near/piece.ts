/** One square of one of Wheelie's pictures, finer than on the sheet. Its corner is told in points of the sheet, from the place where the foot is; `a`: so many points for one of the sheet's. */
import { PLAY, paint, type Cam } from './render'
import { items, lamps } from './body'
import { PITCH, U, clips } from './moves'
const SHOTS = clips.flatMap((c) => c.shots.map((s) => s.p))
export function wheelPiece(n: number, x: number, y: number, a: number, w: number, h: number): Uint8ClampedArray {
  const p = SHOTS[n], cam: Cam = { at: [0, 0, 0], yaw: 0, pitch: PITCH, zoom: U * 2 * a, far: 0, w, h, cx: -x * a, cy: -y * a }
  return paint(items(p, true), cam, PLAY, (i) => (({ eye: 1.0, pupil: 0.55, core: 1.02 }) as Record<string, number>)[i.m.wire!] ?? 0.02, { ss: 2, quick: a > 2, line: 0.3, grain: 0.6, sz: 700, lamps: lamps(p, 0.8) })
}
