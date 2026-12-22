/**
 * Faces, painted by hand on whole pixels. The cast has one kind of eye: tall and dark, one white glint at the upper
 * left (the light of the valley), and a glow in the colour of its subject in the lower third. An eye is moved and made
 * narrower as the head turns, never squeezed: it is at least three clean pixels wide, or it is not there. The nearer
 * eye is at least four.
 */
import { clamp } from './math'
import type { Frame, Paper } from './paper'
import type { Kin } from './types'

type Map_ = readonly string[]
// K the dark of the eye, W the glint, w a small second glint, c the deep glow, C the bright glow.
const EYES: Record<number, Record<number, Map_>> = {
  8: {
    6: ['.KKKK.', 'KWWKKK', 'KWWKKK', 'KKKKKK', 'KKKKwK', 'KKccCK', 'KcCCCK', '.KKKK.'],
    5: ['.KKK.', 'KWWKK', 'KWWKK', 'KKKKK', 'KKKwK', 'KccCK', 'KcCCK', '.KKK.'],
    4: ['.KK.', 'KWWK', 'KWWK', 'KKKK', 'KKKK', 'KccK', 'KCCK', '.KK.'],
    3: ['.K.', 'KWK', 'KWK', 'KKK', 'KKK', 'KcK', 'KCK', '.K.'],
  },
  7: {
    6: ['.KKKK.', 'KWWKKK', 'KWWKKK', 'KKKKKK', 'KKccCK', 'KcCCCK', '.KKKK.'],
    5: ['.KKK.', 'KWWKK', 'KWWKK', 'KKKKK', 'KKcCK', 'KcCCK', '.KKK.'],
    4: ['.KK.', 'KWWK', 'KWWK', 'KKKK', 'KccK', 'KCCK', '.KK.'],
    3: ['.K.', 'KWK', 'KWK', 'KKK', 'KcK', 'KCK', '.K.'],
  },
  6: {
    5: ['.KKK.', 'KWWKK', 'KWWKK', 'KKKcK', 'KcCCK', '.KKK.'],
    4: ['.KK.', 'KWWK', 'KWKK', 'KKcK', 'KcCK', '.KK.'],
    3: ['.K.', 'KWK', 'KWK', 'KKK', 'KCK', '.K.'],
  },
  5: {
    4: ['.KK.', 'KWKK', 'KWKK', 'KcCK', '.KK.'],
    3: ['.K.', 'KWK', 'KWK', 'KCK', '.K.'],
  },
}
const SHUT: Record<number, Map_> = {
  6: ['K....K', '.KKKK.'], 5: ['K...K', '.KKK.'], 4: ['K..K', '.KK.'], 3: ['K.K', '.K.'],
}
const GLAD: Record<number, Map_> = {
  6: ['.KKKK.', 'KK..KK', 'K....K'], 5: ['.KKK.', 'KK.KK', 'K...K'], 4: ['.KK.', 'K..K', 'K..K'], 3: ['.K.', 'K.K'],
}

/** Puts a small map of letters on what is there. `flip`: the other way round. `mine`: only on the part just painted. */
export function stamp(p: Paper, x: number, y: number, rows: Map_, ink: Readonly<Record<string, number>>, flip = false, mine = true) {
  for (let j = 0; j < rows.length; j++) {
    const row = rows[j]
    for (let i = 0; i < row.length; i++) {
      const c = ink[row[flip ? row.length - 1 - i : i]]
      if (c && (!mine || p.mine(x + i, y + j))) p.dot(x + i, y + j, c)
    }
  }
}

export interface EyeSpec {
  /** The middle of the eye on the head: forward, out, up. */
  at: readonly [number, number, number]
  /** How far out it looks, radians from straight ahead, and how far up. */
  out: number
  up?: number
  /** How big it is when it looks at us. Heights 5 to 8, widths up to 6 (4 for height 5). */
  w: number
  h: number
  /** Hair that parts at the back of its head, seen when it looks away. For those with a coat, not for a bald one. */
  nape?: boolean
  /** Colours: the dark of it, glint, glow deep and bright, the white it shows as it looks aside, its shut lid. */
  ink: { K: number; W: number; w: number; c: number; C: number; white: number; lid: number }
}

/** The places the two eyes had in the last picture, for what sits round them (cheeks, brows). */
export interface Seen {
  x: number
  y: number
  w: number
  h: number
  /** -1 its left, 1 its right; whether that is outward to the right of the picture. */
  side: number
  right: boolean
}

/**
 * The back of a head is not a plain ball: where the hair parts at the nape there is a small dark cleft, with light on both
 * sides of it. Only light and shade, so it suits every coat. Drawn by `eyes` when a head looks away from us (`nape` of its spec).
 */
function nape(p: Paper, fr: Frame, e: EyeSpec) {
  const [f, , u] = e.at
  const at = (i: 0 | 1) => fr.o[i] - f * 0.96 * fr.F[i] + (u - e.h * 0.3) * fr.U[i]
  const x = Math.round(at(0) - 0.5)
  const y = Math.round(at(1))
  const big = e.h > 6
  const put = (dx: number, dy: number, v: number) => p.mine(x + dx, y + dy) && p.bump(x + dx, y + dy, v)
  for (const s of [-1, 1]) {
    for (let j = 0; j < (big ? 4 : 3); j++) {
      const i = s * (j + 1)
      put(i, -j, -0.24)
      put(i, 1 - j, -0.24)
      if (j) put(i, -1 - j, 0.16)
    }
  }
  for (let j = 0; j < (big ? 3 : 2); j++) put(0, j, -0.24)
}

export function eyes(p: Paper, k: Kin, fr: Frame, e: EyeSpec, out: Seen[] = []): Seen[] {
  out.length = 0
  if (e.nape && fr.F[2] < -0.5) nape(p, fr, e)
  const co = Math.cos(e.out)
  const so = Math.sin(e.out)
  const open = k.blink > 0.02 ? 0 : clamp(k.open.x, 0, 1)
  // The farther one first.
  const first = fr.L[2] > 0 ? -1 : 1
  for (const side of [first, -first]) {
    const nz = co * fr.F[2] + so * side * fr.L[2] + (e.up ?? 0.1) * fr.U[2]
    if (nz < 0.26) continue
    let w: number = nz > 0.74 ? e.w : nz > 0.5 ? e.w - 1 : e.w - 2
    // The nearer eye carries the whole face when it is seen from the side: it never gets narrower than four.
    const near = side === -first
    const least = near ? Math.min(4, e.w) : 3
    if (w < least) w = least
    const cx = fr.o[0] + e.at[0] * fr.F[0] + e.at[1] * side * fr.L[0] + e.at[2] * fr.U[0]
    const cy = fr.o[1] + e.at[0] * fr.F[1] + e.at[1] * side * fr.L[1] + e.at[2] * fr.U[1]
    const right = side * fr.L[0] > 0
    // Two eyes of one face are placed alike on both sides of its middle.
    let x = right ? Math.round(cx - w / 2 + 0.01) : -Math.round(-(cx - w / 2) + 0.01)
    const y = Math.round(cy - e.h / 2) + (open > 0.4 && !k.face.glad ? k.gazeY : 0)
    // It is never cut off by the edge of the head: it moves in by whole pixels.
    const my = y + (e.h >> 1)
    // Seen from the side it keeps two whole pixels of face in front of it, so that it does not sit on the outline.
    const room = near && nz < 0.86 ? 1 : 0
    for (let n = 0; n < 6 && !p.mine(x + w + (right ? 0 : room), my); n++) x--
    for (let n = 0; n < 6 && !p.mine(x - 1 - (right ? room : 0), my); n++) x++
    // Where there is no room for it, it is narrower.
    while (w > 3 && !(p.mine(x, my) && p.mine(x + w - 1, my))) {
      w--
      if (!p.mine(x, my)) x++
    }
    if (!p.mine(x, my) || !p.mine(x + w - 1, my)) continue
    out.push({ x, y, w, h: e.h, side, right })
    const ink = e.ink
    if (k.face.glad) {
      stamp(p, x, y + (e.h >> 1) - 1, GLAD[w], ink)
      continue
    }
    if (open < 0.3) {
      stamp(p, x, y + (e.h >> 1), SHUT[w], ink)
      continue
    }
    const rows = EYES[e.h][w]
    stamp(p, x, y, rows, ink)
    if (open > 0.75) {
      // What it does not look with is the white of its eye.
      if (k.gazeX && w > 3) for (let j = 2; j < e.h - 2; j++) if (p.mine(x, y + j)) p.dot(k.gazeX > 0 ? x : x + w - 1, y + j, ink.white)
    } else {
      // A heavy lid. It hangs level and a little lower at its outer end, which is what makes it sleepy and not cross.
      const low = e.h > 6 ? 3 : 2
      for (let j = 0; j <= low; j++)
        for (let i = 0; i < w; i++) {
          if (rows[j][i] === '.' && j < low) continue
          p.dot(x + i, y + j, j === low ? ink.K : ink.lid)
        }
      p.dot(right ? x + w : x - 1, y + low + 1, ink.K)
      // Under the lid there is still a glint, and its colour below: a sleepy eye is an eye, not a black bar.
      if (w > 3) p.dot(x + 1, y + low + 1, ink.W)
    }
  }
  return out
}

/** Three tones of warmth under the outer corner of each eye. */
export function cheeks(p: Paper, list: readonly Seen[], c: number, wide = 3, tall = 2, down = 1) {
  for (const s of list) {
    const x = s.right ? s.x + s.w - 1 : s.x + 1 - wide
    for (let j = 0; j < tall; j++) for (let i = 0; i < wide; i++) if (p.mine(x + i, s.y + s.h + j + down - 1)) p.dot(x + i, s.y + s.h + j + down - 1, c)
  }
}

/** Which of three drawings a face is seen in, and whether it looks to the right: 0 front, 1 a little aside, 2 side, 3 away. */
export function faceView(fr: Frame): { view: 0 | 1 | 2 | 3; right: boolean } {
  const right = fr.F[0] >= 0
  const a = Math.abs(fr.F[0])
  if (fr.F[2] < -0.35) return { view: 3, right }
  return { view: a < 0.2 ? 0 : a < 0.86 ? 1 : 2, right }
}
