/** Small pictures for the things that lie about: a pebble, a fir cone, a stick, a fallen leaf. */
import { painter, sheet, type Ctx } from './pixel'
import type { LooseKind } from '../physics/bodies'

const made = new Map<string, HTMLCanvasElement>()
const EDGE = '#33262b'

/** Stones, leaves and sticks each come in a few colours. */
const STONES = [
  ['#8f96a6', '#c3c9d3', '#eef1f4', '#686f82'],
  ['#b58a6a', '#dcb894', '#f7e3c8', '#8a6350'],
  ['#7f8f8c', '#b3c3ba', '#e4efe4', '#5c6b6c'],
]
const LEAVES = [
  ['#d8642c', '#f39a3e', '#8d3a22'],
  ['#e0a630', '#ffd85c', '#9a6420'],
  ['#8fa83c', '#c6d85e', '#5c6e2a'],
]
const STICKS = [
  ['#8a5a38', '#c08a56', '#5e3a28'],
  ['#8d7a66', '#c4b092', '#5f5046'],
]

/** Each picture has its middle at the middle of the canvas, so it can be turned about it. */
export function looseArt(kind: LooseKind, look: number, frame = 0): HTMLCanvasElement {
  const key = `${kind}:${look}:${frame}`
  let art = made.get(key)
  if (art) return art
  const ctx = sheet(19, 19),
    { box, oval } = painter(ctx)
  if (kind === 'pebble') {
    const [body, light, shine, dark] = STONES[look % STONES.length]
    oval(9, 9, 5, 4, EDGE)
    oval(9, 9, 4, 3, body)
    box(6, 7, 6, 2, light)
    box(7, 6, 4, 1, light)
    box(7, 7, 2, 1, shine)
    box(7, 12, 5, 1, dark)
    box(11, 10, 2, 1, dark)
    // A speck that goes round as it rolls.
    const [sx, sy] = [
      [10, 9],
      [8, 10],
      [7, 9],
      [10, 7],
    ][frame & 3]
    box(sx, sy, 1, 1, dark)
  } else if (kind === 'cone') {
    // Standing on its stalk end, tip up; it is laid on its side by turning it.
    oval(9, 10, 4, 5, EDGE)
    box(8, 3, 3, 2, EDGE)
    oval(9, 10, 3, 4, '#8a5534')
    box(9, 4, 1, 2, '#8a5534')
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 3; c++) {
        const x = 6 + c * 3 - (r % 2),
          y = 7 + r * 2
        if (Math.abs(x + 0.5 - 9) > 3.4) continue
        box(x, y, 2, 1, '#d79a5c')
        box(x, y + 1, 2, 1, '#6a3d2a')
      }
    box(9, 5, 1, 1, '#f0bd7c')
    box(8, 14, 3, 1, '#6a3d2a')
  } else if (kind === 'stick') {
    const [body, light, dark] = STICKS[look % STICKS.length]
    box(1, 8, 17, 4, EDGE)
    box(12, 5, 4, 3, EDGE)
    box(2, 9, 15, 2, body)
    box(3, 9, 12, 1, light)
    box(13, 6, 2, 3, body)
    box(13, 6, 1, 1, light)
    box(2, 9, 1, 2, '#f0d3a0')
    box(8, 10, 2, 1, dark)
    box(5, 10, 1, 1, dark)
  } else {
    const [body, light, dark] = LEAVES[look % LEAVES.length]
    // A beech leaf: pointed at the tip, a rib down the middle, and a thin curling stalk.
    const rows = [2, 4, 5, 6, 5, 4, 2],
      shift = [0, 0, 0, -1, -1, 0, 0]
    rows.forEach((w, i) => box(8 - w + shift[i], 6 + i, w * 2 + 1, 1, EDGE))
    box(13, 9, 2, 1, EDGE)
    box(15, 8, 1, 1, EDGE)
    box(16, 7, 1, 1, EDGE)
    rows.slice(1, 6).forEach((w, i) => box(9 - w + shift[i + 1], 7 + i, w * 2 - 1, 1, i < 2 ? light : body))
    box(3, 9, 10, 1, dark)
    for (const x of [6, 9]) {
      box(x, 8, 1, 1, dark)
      box(x - 1, 7, 1, 1, dark)
      box(x, 10, 1, 1, light)
      box(x - 1, 11, 1, 1, light)
    }
  }
  made.set(key, (art = ctx.canvas))
  return art
}

/** A thing in a hand, in the air or on the ground: turned about its middle, `turn` radians, in steps of a sixteenth. */
export function drawLoose(
  ctx: Ctx,
  kind: LooseKind,
  look: number,
  x: number,
  y: number,
  turn: number,
  sunk = 0,
  size = 1,
) {
  const step = Math.PI / 8,
    a = Math.round(turn / step) * step,
    art = looseArt(kind, look, kind === 'pebble' ? Math.floor(((turn / (Math.PI / 2)) % 4) + 4) % 4 : 0)
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y))
  if (kind !== 'pebble') ctx.rotate(a)
  if (size !== 1) ctx.scale(size, size)
  ctx.globalAlpha *= 1 - sunk
  ctx.drawImage(art, -9, -9)
  ctx.restore()
}

/** The soft shadow a thing throws straight down: smaller and fainter the higher it is. */
export function dropShadow(ctx: Ctx, x: number, y: number, z: number, wide = 4) {
  const w = Math.max(2, Math.round(wide * (1 - Math.min(0.6, z / 90))))
  ctx.globalAlpha = 0.34 * (1 - Math.min(0.55, z / 110))
  ctx.fillStyle = '#12303a'
  ctx.fillRect(Math.round(x) - w, Math.round(y), w * 2 + 1, 2)
  ctx.fillRect(Math.round(x) - w + 1, Math.round(y) - 1, w * 2 - 1, 4)
  ctx.globalAlpha = 1
}
