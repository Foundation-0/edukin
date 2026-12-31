/**
 * The ground as a body feels it. Numbers only.
 *
 * TWO MAPS. The picture is seen from above at a slant: x to the right, y down, and a step away from us looks shorter.
 * GROUND coordinates undo that: X = x, Y = y / 0.6, Z up. Every speed, push and distance of the physics is in ground px
 * (33 = 1 m). Only `toGround` and `toPicture` know the 0.6. Whoever mixes the two breaks momentum in every slanting bump.
 */
import { EDDY, H, W, blocks, foot, frogStone, ledge, shelfLow, shelfTop, stones, wayD, wet } from '../place'
import '../growth'
import { high } from './meadow'
import { ARCH as HOLE } from '../arch'
import { FLOOR as SING } from '../gems'
import { EXIT, floorIn, stands } from '../inside'
import { edge, foot as wallFoot, onSand, onStair } from '../belowpaint'
import { CAVE, PLACES, ROOM, arch, whereIs } from '../regions'
export const SQUASH = 0.6, METRE = 33, GRAVITY = 324, STEP = 1 / 60
export const toGround = (x: number, y: number): [number, number] => [x, y / SQUASH]
export const toPicture = (X: number, Y: number, Z = 0): [number, number] => [X, Y * SQUASH - Z]
const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v), sm = (a: number, b: number, v: number) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }

export type Kind = 'path' | 'grass' | 'tall' | 'gravel' | 'wet' | 'ankle' | 'knee' | 'rock' | 'sand'
/** What each ground gives: the hardest push, the hardest brake (px/s2), and how much it holds back (k v2). `roll`: what a round thing loses, times gravity. */
export const GROUND: Record<Kind, { push: number; brake: number; drag: number; roll: number }> = {
  path: { push: 460, brake: 340, drag: 0, roll: 0.08 }, grass: { push: 460, brake: 340, drag: 0, roll: 0.16 }, tall: { push: 420, brake: 340, drag: 0.018, roll: 0.3 },
  gravel: { push: 300, brake: 230, drag: 0.013, roll: 0.2 }, wet: { push: 140, brake: 100, drag: 0, roll: 0.05 }, ankle: { push: 380, brake: 250, drag: 0.02, roll: 0.3 }, knee: { push: 330, brake: 220, drag: 0.035, roll: 0.5 },
  rock: { push: 440, brake: 330, drag: 0, roll: 0.07 }, sand: { push: 380, brake: 340, drag: 0.004, roll: 0.3 },
}
/** Dry stones in the water: X, Y of the middle of the top, and its radius. On the ground they are round. */
export const STONES: readonly [number, number, number][] = [...stones, EDDY, frogStone].map(([x, y, r]) => [x, (y - 2) / SQUASH, r - 0.6])
const STAIR = [[440, 428], [456, 441], [468, 456], [470, 474]]
const stair = (x: number, y: number) => { let b = 1e9; for (let i = 1; i < STAIR.length; i++) { const [ax, ay] = STAIR[i - 1], [bx, by] = STAIR[i], vx = bx - ax, vy = by - ay, u = clamp(((x - ax) * vx + (y - ay) * vy) / (vx * vx + vy * vy)), d = Math.hypot(x - ax - vx * u, y - ay - vy * u); if (d < b) b = d } return b }
/** The stone (its number) that carries this place, or -1. */
export const stoneAt = (X: number, Y: number) => { for (let i = 0; i < STONES.length; i++) { const s = STONES[i]; if ((X - s[0]) ** 2 + (Y - s[1]) ** 2 < s[2] * s[2]) return i } return -1 }
/** So far one can go along the shelf: into the mouth, behind the falling water. Whoever is there is in the cave (cave.ts). */
const END = 350
// ---------- behind the water, and under it: stone all over, dry, level
/** How far inside the free floor of the cave a place is, px of the picture. The heap in the arch is a door only when nobody sleeps in it. */
const inCave = (x: number, y: number) => {
  const q = Math.max(0, Math.min(1, ((x - EXIT[0]) * 26 + (y - EXIT[1]) * 44) / 2612)); let d = Math.max(floorIn(x, y) - 12, 15 - Math.hypot(x - EXIT[0] - 26 * q, y - EXIT[1] - 44 * q)); const u = Math.abs(x - HOLE[0])
  d = Math.min(d, (Math.hypot((x - 336) / 96, (y - 364) / 25) - 1) * 25, ...stands.map(([a, b, , s]) => (Math.hypot((x - a) / (34 * s), (y - b) / (12 * s)) - 1) * 12 * s), ...SING.map((m) => (Math.hypot((x - m.x) / 11, (y - m.y) / 6) - 1) * 6))
  return arch.open ? Math.max(d, Math.min(14 - u, y - HOLE[1] - 1, HOLE[1] + 40 - y)) : Math.min(d, (Math.hypot((x - HOLE[0]) / 25, (y - HOLE[1]) / 13) - 1) * 13) }
/** The same in the golden room: the shore, and the stair up to the arch. */
const inRoom = (x: number, y: number) => { const u = (x - 72) / -42; return Math.max(Math.min(x - 60, 235 - x, y - wallFoot(x) - 13, edge(x) - 6 - y), onStair(x, y) || /* its foot runs on into the floor: whoever pushes straight along slides down */ u > -0.6 ? Math.min((16 - Math.abs(y - (306 - u * 70))) * 0.6, 322 - y, y - 233, /* its upper end, before the arch */ x - 25) : -9) }
const deepIn = (X: number, Y: number) => (whereIs(X) === 1 ? inCave(X - CAVE, Y * SQUASH) : inRoom(X - ROOM, Y * SQUASH)) * 1.3
/** Is this place the wall of a cave: no floor, but floor before it, there or a little to the side? What lies on our side of the floor is no wall. `WALL.pulls`: 0 only for the check, a pull there moves the feet. */
export const WALL = { pulls: 1 }
export const isWall = (X: number, Y: number): boolean => { if (!WALL.pulls || !whereIs(X) || deepIn(X, Y) > -9) return false; for (const u of [0, -45, 45, -100, 100]) for (let d = 20; d < 620; d += 20) if (deepIn(X + u, Y + d) > 0) return true; return false }
/** How deep the water is, px. The brook is knee deep everywhere. */
export const depth = (X: number, Y: number) => { if (whereIs(X)) return 0; const y = Y * SQUASH, w = wet(X, y); if (w <= 0 || y < 405 || stoneAt(X, Y) >= 0 || (ledge(X, y) && X > END - 6)) return 0; return 9.5 * sm(0, 9, w) }
export const kind = (X: number, Y: number): Kind => {
  const y = Y * SQUASH, at = whereIs(X); if (at) return at === 2 && onSand(X - ROOM, y) ? 'sand' : 'rock'; if (stoneAt(X, Y) >= 0 || (y < 486 && (ledge(X, y) || (y > 418 && stair(X, y) < 9)))) return 'wet'
  const d = depth(X, Y); if (d > 5) return 'knee'; if (d > 0) return 'ankle'
  if (wet(X, y) > -8) return 'gravel'; if (high(X, y) > 0.3) return 'tall'; return wayD(X, y) < 9 ? 'path' : 'grass'
}
export const isWater = (k: Kind) => k === 'ankle' || k === 'knee'

// ---------- the slope
/** The land falls toward us between the slabs and the great tree, as the brook beside it does. */
export const SLOPE = { from: 510, to: 640, rise: 0.3 }
/** How much higher the ground gets for a px to the right, and for a px toward us. Below 0: it falls. */
export const rise = (X: number, Y: number): [number, number] => { if (whereIs(X)) return [0, 0]; const y = Y * SQUASH; return [0, -SLOPE.rise * sm(SLOPE.from - 8, SLOPE.from + 8, y) * sm(SLOPE.to + 8, SLOPE.to - 8, y)] }
/** The height itself, reckoned once: for things that roll, and for the check on energy. */
const TOP = 480 / SQUASH, FEW = 20, NH = 400 * FEW, HILL = (() => { const h = new Float64Array(NH + 1); for (let i = NH - 1; i >= 0; i--) h[i] = h[i + 1] - rise(0, TOP + (i + 0.5) / FEW)[1] / FEW; return h })()
export const height = (X: number, Y: number) => { if (whereIs(X)) return 0; const v = clamp((Y - TOP) * FEW, 0, NH), i = Math.min(NH - 1, v | 0); return HILL[i] + (HILL[i + 1] - HILL[i]) * (v - i) }

// ---------- what stops
/** Trunks and stones, round in the picture's own way: X, Y, half as wide, half as deep. His bench does not stand here. */
const SOLID = blocks.filter((b) => !(b[0] === 450 && b[1] === 667)).map(([x, y, a, b]) => [x, y / SQUASH, a, b / SQUASH])
/** How far inside the open a place is, px. Below 0: in a wall, a trunk, or over the edge of the page. */
export const open = (X: number, Y: number) => {
  if (whereIs(X)) return deepIn(X, Y)
  let d = cliff(X, Y); for (const [a, b, c, e] of SOLID) { const u = (X - a) / c, v = (Y - b) / e; if (u > 3 || u < -3 || v > 3 || v < -3) continue; d = Math.min(d, (Math.sqrt(u * u + v * v) - 1) * Math.min(c, e)) }
  return d
}
/** The same with the high walls and the edges of the page alone: what flies goes over a trunk's foot, but never into the rock. */
export const cliff = (X: number, Y: number) => {
  if (whereIs(X)) return deepIn(X, Y)
  const y = Y * SQUASH, d = Math.min(X - 9, W - 9 - X, (H - 16 - y) / SQUASH)
  let wall = y - foot(X) - 5; if (X > 232 && X < END) wall = Math.min(wall, y - 415)
  if (wall < 14 && X > 360 && X < 485) { wall = Math.max(wall, Math.min(X - END, 453 - X, y - 398, shelfLow(X) + 2 - y), 8 - stair(X, y))
    // The painted back edge of the shelf slopes down to the right: behind it is bare rock.
    // That edge lies nowhere lower than 426: who stands well below it need not know where it is.
    if (X < 457 && wall > y - 428) wall = Math.min(wall, y - shelfTop(X) - 1.5) }
  return Math.min(d, wall / SQUASH)
}
/** How far it is to the left, the right and the lower edge of the page. */
export const ends = (X: number, Y: number): [number, number, number] => (whereIs(X) ? [999, 999, 999] : [X - 9, W - 9 - X, (H - 16) / SQUASH - Y])
/** The way out of a wall, one long. */
export const outward = (X: number, Y: number, open_ = open): [number, number] => { const e = 0.8, a = open_(X + e, Y) - open_(X - e, Y), b = open_(X, Y + e) - open_(X, Y - e), l = Math.hypot(a, b); return l < 1e-6 ? [0, 1] : [a / l, b / l] }
/** The height of that push, px2/s2: what a body has in store there. */
export const store = (X: number, Y: number) => { if (whereIs(X)) return 0; const y = Y * SQUASH, w = wet(X, y); return w < 30 || y < 405 ? 0 : 60 * (w - 30) ** 2 }
/** Deep water pushes back softly, 30 px from the bank: a push in px/s2. It is the slope of one height, so it takes and gives the same. */
export const shoal = (X: number, Y: number): [number, number] => { if (whereIs(X)) return [0, 0]; const y = Y * SQUASH, w = wet(X, y); if (w < 30 || y < 405) return [0, 0]; const e = 2, k = -120 * (w - 30); return [k * (wet(X + e, y) - wet(X - e, y)) / (2 * e), k * (wet(X, y + e) - wet(X, y - e)) / (2 * e) * SQUASH] }
void PLACES
