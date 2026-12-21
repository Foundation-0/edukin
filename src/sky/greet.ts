// The guardian who looks out as the ship comes near, and the small picture of what it wants. It is the one who
// wonders: nothing on the screen names the job until the child goes and asks (docs/play.md).
import { skyBeast } from '../art/sky-beasts'
import { painter, sheet, type Ctx } from '../art/pixel'

const ink = '#1d2140'
const small = new Map<string, HTMLCanvasElement>()
/** A guardian drawn small, `height` pixels tall, without the empty edge of its full picture. */
export function guardian(i: number, height: number): HTMLCanvasElement {
  const key = i + ':' + height
  const had = small.get(key)
  if (had) return had
  const big = skyBeast(i, false, 0)
  const data = big.getContext('2d')!.getImageData(0, 0, big.width, big.height).data
  let l = big.width,
    r = 0,
    t = big.height,
    b = 0
  for (let y = 0; y < big.height; y++)
    for (let x = 0; x < big.width; x++)
      if (data[(y * big.width + x) * 4 + 3] > 40) {
        l = Math.min(l, x)
        r = Math.max(r, x + 1)
        t = Math.min(t, y)
        b = Math.max(b, y + 1)
      }
  const k = height / (b - t)
  const out = sheet(Math.max(1, Math.round((r - l) * k)), height)
  out.imageSmoothingEnabled = true
  out.imageSmoothingQuality = 'high'
  out.drawImage(big, l, t, r - l, b - t, 0, 0, out.canvas.width, height)
  small.set(key, out.canvas)
  return out.canvas
}

/** Draws a guardian standing on `x`, `y`, with a soft shadow, looking toward `look` (-1 left, 1 right). */
export function drawGuardian(ctx: Ctx, i: number, x: number, y: number, height: number, hop: number, look: number) {
  const { oval } = painter(ctx)
  const art = guardian(i, height)
  const base = ctx.globalAlpha
  ctx.globalAlpha = base * (0.3 - 0.15 * Math.min(1, hop / 8))
  oval(x, y, art.width * 0.36, 2, ink)
  ctx.globalAlpha = base
  ctx.save()
  ctx.translate(Math.round(x), Math.round(y - hop))
  // Every guardian's picture faces left.
  if (look > 0) ctx.scale(-1, 1)
  ctx.drawImage(art, -Math.round(art.width / 2), -height)
  ctx.restore()
}

/** What it wants, as a picture in a bubble: a dry pear, a bell that will not hold its note, a lantern gone out. */
export function drawWant(ctx: Ctx, i: number, x: number, y: number, t: number) {
  const { box, oval } = painter(ctx)
  const X = Math.round(x),
    Y = Math.round(y)
  box(X - 12, Y - 20, 25, 19, ink)
  box(X - 13, Y - 19, 27, 17, ink)
  box(X - 12, Y - 19, 25, 17, '#fffdf0')
  box(X - 2, Y - 2, 5, 2, ink)
  box(X - 1, Y - 2, 3, 2, '#fffdf0')
  box(X, Y, 1, 2, ink)
  if (i === 0) {
    // A pear shrunk and brown, with a drop it does not have: only the drop's outline.
    oval(X - 5, Y - 8, 4, 4, ink)
    oval(X - 5, Y - 12, 2, 3, ink)
    oval(X - 5, Y - 8, 3, 3, '#b08a4e')
    oval(X - 5, Y - 12, 1, 2, '#c9a763')
    box(X - 7, Y - 9, 1, 3, '#8a6535')
    box(X - 5, Y - 17, 1, 2, '#5b4636')
    const c = Math.floor(t * 1.5) % 2 ? '#7fbfe0' : '#2a91c8'
    for (const [dx, dy, w] of [
      [6, -15, 1],
      [5, -13, 1],
      [7, -13, 1],
      [4, -11, 1],
      [8, -11, 1],
      [3, -9, 1],
      [9, -9, 1],
      [4, -7, 1],
      [8, -7, 1],
      [5, -6, 3],
    ])
      box(X + dx, Y + dy, w, 2, c)
  } else if (i === 1) {
    const s = Math.round(Math.sin(t * 6) * 1.6)
    box(X - 1, Y - 17, 3, 2, ink)
    box(X - 3 + Math.round(s * 0.4), Y - 15, 7, 5, '#ffa82e')
    box(X - 5 + s, Y - 10, 11, 3, '#ffa82e')
    box(X - 5 + s, Y - 8, 11, 1, '#a95930')
    box(X - 1 + s + Math.sign(s), Y - 7, 3, 2, ink)
    for (const d of [-1, 1]) {
      box(X + d * 9 + (d < 0 ? 0 : 1), Y - 14 - s, 1, 4, '#8c7fb8')
      box(X + d * 8 + (d < 0 ? 0 : 1), Y - 10 - s, 1, 2, '#8c7fb8')
    }
  } else {
    box(X, Y - 18, 1, 3, ink)
    box(X - 3, Y - 15, 7, 2, ink)
    oval(X, Y - 9, 6, 5, ink)
    oval(X, Y - 9, 5, 4, '#656180')
    oval(X, Y - 9, 2, 4, '#8d89a6')
    box(X - 3, Y - 4, 7, 1, ink)
    // One thread of smoke: it has only just gone out.
    const k = Math.floor(t * 3) % 3
    box(X + 8, Y - 10 - k * 2, 1, 2, '#a7a3bd')
    box(X + 9, Y - 13 - k * 2, 1, 2, '#c9c6d8')
  }
}

/** Two eyes in the storm. They blink, and that is all anyone can see of who lives there. */
export function drawEyes(ctx: Ctx, x: number, y: number, t: number, look: number) {
  const { box } = painter(ctx)
  const shut = t % 3.4 > 3.2
  for (const s of [-5, 4]) {
    box(x + s - 1, y - 2, 5, 6, '#2b2452')
    if (shut) box(x + s, y + 1, 3, 1, '#ffe98c')
    else {
      box(x + s, y - 1, 3, 4, '#ffe98c')
      box(x + s + (look > 0 ? 2 : 0), y, 1, 2, ink)
    }
  }
}
