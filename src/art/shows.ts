/**
 * Pictures for the kin's own small experiments (src/play/show.ts): the thought over a wondering kin, the bubble it
 * talks in, the steps on the grass, its race leaves on the river, and the pencil sketch of each for the field book.
 */
import { painter, sheet, type Ctx } from './pixel'
import type { ShowId } from '../physics/shows'
import type { Thought } from '../play/show'

const made = new Map<string, HTMLCanvasElement>()
function cached(key: string, w: number, h: number, paint: (p: ReturnType<typeof painter>, ctx: Ctx) => void) {
  let art = made.get(key)
  if (!art) {
    const ctx = sheet(w, h)
    paint(painter(ctx), ctx)
    made.set(key, (art = ctx.canvas))
  }
  return art
}

const EDGE = '#344261',
  PAPER = '#fff7e0',
  SHADE = '#e9dcb8'
type Pen = ReturnType<typeof painter>

/** A dandelion clock: a white ball of seeds on its stalk. */
function clock({ box, oval }: Pen, x: number, y: number, stalk: number) {
  box(x, y + 3, 1, stalk, '#6fa24c')
  oval(x, y, 4, 4, '#8fa8ba')
  oval(x, y, 3, 3, '#ffffff')
  box(x - 1, y - 1, 1, 1, '#cfe0ea')
  box(x + 1, y + 1, 1, 1, '#cfe0ea')
  box(x, y, 1, 1, '#b9a58a')
}
/** One seed under its parachute. */
function seed({ box }: Pen, x: number, y: number) {
  box(x - 2, y - 2, 5, 1, '#8fa8ba')
  box(x - 1, y - 1, 3, 1, '#8fa8ba')
  box(x, y, 1, 2, '#6b523a')
  box(x, y + 2, 1, 2, '#6b523a')
}

export const THOUGHT_W = 46
export const THOUGHT_H = 42
/**
 * What the kin is wondering about: a cloud with a picture in it and two small puffs down to its head, which is at the
 * bottom middle. `left` draws the wind going the other way. Pictures only, never words.
 */
export function thoughtArt(kind: Thought, left = false) {
  return cached(`thought:${kind}:${left}`, THOUGHT_W, THOUGHT_H, (p) => {
    const { box, oval } = p
    const lobes: [number, number, number, number][] = [
      [13, 12, 10, 8],
      [23, 10, 12, 9],
      [34, 13, 10, 8],
      [12, 21, 10, 7],
      [24, 22, 13, 8],
      [35, 21, 9, 7],
    ]
    for (const [x, y, w, h] of lobes) oval(x, y, w + 1, h + 1, EDGE)
    for (const [x, y, w, h] of lobes) oval(x, y + 0.6, w, h, SHADE)
    for (const [x, y, w, h] of lobes) oval(x, y - 1, w, h - 1, PAPER)
    oval(22, 34, 3, 2, EDGE)
    oval(22, 34, 2, 1, PAPER)
    oval(23, 39, 1, 1, EDGE)
    box(23, 39, 1, 1, PAPER)
    const flip = (x: number) => (left ? 46 - x : x)
    if (kind === 'clock') {
      clock(p, flip(12), 14, 9)
      box(flip(12) - 3, 25, 7, 1, '#6fa24c')
      seed(p, flip(21), 11)
      seed(p, flip(28), 16)
      // Which way will they go, and how far?
      const y = 23
      box(Math.min(flip(20), flip(33)), y, 14, 2, '#e2783a')
      for (let i = 0; i < 4; i++) box(flip(33 - i), y - i, 1, 2 + 2 * i, '#e2783a')
      box(flip(34), y, 1, 2, '#e2783a')
    } else if (kind === 'tree') {
      const x = 23
      box(x - 1, 18, 3, 8, '#7a5236')
      oval(x, 12, 8, 6, '#2f7a48')
      oval(x - 1, 11, 6, 4, '#58a850')
      oval(x - 3, 9, 3, 2, '#8fce68')
      box(x - 6, 26, 13, 1, '#6fa24c')
      // Wind on one side; on the other, a seed in the quiet.
      for (const [y, w] of [
        [11, 7],
        [16, 5],
        [21, 7],
      ])
        for (let i = 0; i < w; i++) box(flip(5 + i), y + (i % 4 === 1 ? -1 : 0), 1, 1, '#5d9bc4')
      seed(p, flip(36), 18)
    } else if (kind === 'rock') {
      oval(23, 24, 11, 4, '#5a5a70')
      oval(23, 23, 10, 3, '#a9a9b8')
      oval(20, 22, 5, 1, '#e4e2ea')
      // The air over it wavers.
      for (const x of [15, 23, 31])
        for (let i = 0; i < 11; i++) box(x + [0, 1, 1, 0, -1, -1][i % 6], 17 - i, 2, 1, i < 5 ? '#f0a040' : '#f4c46a')
      seed(p, 27, 8)
    } else if (kind === 'bend') {
      // The river from above, round a bend, with a leaf on each side of it.
      for (let i = 0; i <= 24; i++) {
        const y = 4 + i,
          x = 15 + 14 * Math.sin((i / 24) * Math.PI)
        box(x - 1, y, 12, 1, '#3f7fb0')
        box(x, y, 10, 1, '#6fb6e0')
        if (i % 6 === 2) box(x + 3, y, 4, 1, '#cfeeff')
      }
      const leaf = (x: number, y: number, c: string, d: string) => {
        oval(x, y, 3, 1, d)
        box(x - 2, y, 5, 1, c)
        box(x + 3, y - 1, 2, 1, d)
      }
      leaf(25, 9, '#ffd85c', '#9a6420')
      leaf(31, 15, '#f39a3e', '#8d3a22')
    } else {
      // A question mark, drawn fat enough to read on a phone.
      const c = '#e2783a'
      box(18, 7, 10, 3, c)
      box(17, 8, 3, 4, c)
      box(26, 8, 3, 6, c)
      box(22, 13, 6, 3, c)
      box(21, 15, 3, 4, c)
      box(21, 21, 3, 3, c)
    }
  })
}

/** The words a bubble holds, broken into lines of about the same length: three at the very most. */
export function wrapLines(text: string, wide: number, width: (s: string) => number): string[] {
  const words = text.split(/\s+/).filter(Boolean)
  // Two sentences are read best one under the other, when each fits.
  const parts = text.match(/[^.?!]+[.?!]+/g)?.map((s) => s.trim())
  if (parts && parts.length > 1 && parts.length <= 3 && parts.every((s) => width(s) <= wide)) return parts
  const fill = (most: number) => {
    const out: string[] = []
    let now = ''
    for (const w of words) {
      const next = now ? `${now} ${w}` : w
      if (now && width(next) > most) {
        out.push(now)
        now = w
      } else now = next
    }
    if (now) out.push(now)
    return out
  }
  let lines = fill(wide)
  for (let most = wide * 1.15; lines.length > 3 && most < wide * 4; most *= 1.15) lines = fill(most)
  // The same number of lines, but evenly long: no single word left alone on the last one.
  for (let most = wide * 0.95; most > 30; most *= 0.95) {
    const tighter = fill(most)
    if (tighter.length > lines.length) break
    lines = tighter
  }
  return lines
}

export const SAY_FONT = '14px "Jersey 10", monospace'
const LINE_H = 13
/**
 * The kin talks. `at` is the top of its head. The bubble stands over that, slides in from the edges of the view, and
 * goes under the kin's feet (`foot`) when there is no room above, so that it never covers the kin itself. It leans off
 * to one side where it would lie over the child (`hero`, the ground it stands on).
 */
export function drawSpeech(
  ctx: Ctx,
  text: string,
  at: { x: number; y: number; foot: number },
  view: { x: number; y: number; w: number; h: number },
  roof: number,
  hero?: { x: number; y: number },
) {
  ctx.font = SAY_FONT
  const lines = wrapLines(text, Math.min(176, view.w - 34), (s) => ctx.measureText(s).width),
    w = Math.max(28, ...lines.map((s) => Math.ceil(ctx.measureText(s).width))) + 16,
    h = lines.length * LINE_H + 9,
    over = at.y - h - 6 >= view.y + roof,
    y = Math.round(over ? at.y - h - 6 : at.foot + 9),
    inside = (x: number) => Math.round(Math.min(view.x + view.w - w - 3, Math.max(view.x + 3, x)))
  let x = inside(at.x - w / 2)
  if (hero && y < hero.y && y + h > hero.y - 36 && x < hero.x + 13 && x + w > hero.x - 13)
    // As far over as it takes, while its tail can still reach the kin.
    x = inside(at.x < hero.x ? Math.max(at.x - w + 12, Math.min(x, hero.x - 14 - w)) : Math.min(at.x - 12, Math.max(x, hero.x + 14)))
  const { box } = painter(ctx)
  const slab = (dx: number, dy: number, dw: number, dh: number, c: string) => {
    // A rectangle with its corners rounded in two steps.
    box(dx + 3, dy, dw - 6, dh, c)
    box(dx + 1, dy + 1, dw - 2, dh - 2, c)
    box(dx, dy + 3, dw, dh - 6, c)
  }
  ctx.globalAlpha = 0.22
  slab(x + 1, y + 3, w, h, '#12203a')
  ctx.globalAlpha = 1
  slab(x, y, w, h, EDGE)
  slab(x + 1, y + 1, w - 2, h - 2, SHADE)
  slab(x + 1, y + 1, w - 2, h - 3, PAPER)
  // The tail points at the one who is talking, wherever the bubble had to go.
  const tail = Math.round(Math.min(x + w - 9, Math.max(x + 8, at.x)))
  for (let i = 0; i < 5; i++) {
    const ty = over ? y + h - 1 + i : y - i
    box(tail - 4 + i, ty, 9 - 2 * i, 1, EDGE)
    if (i < 4) box(tail - 3 + i, over ? ty - 1 : ty + 1, 7 - 2 * i, 1, over ? SHADE : PAPER)
  }
  ctx.fillStyle = '#2a3554'
  // Each line begins on a whole pixel: set about its middle, the small letters would come out blurred.
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  // Drawn twice, so that the soft edges of the letters come out dark enough to read on a phone.
  for (let ink = 0; ink < 2; ink++)
    lines.forEach((s, i) => ctx.fillText(s, x + Math.round((w - ctx.measureText(s).width) / 2), y + 14 + i * LINE_H))
}

/** One step paced out on the grass, from where a seed was let go to where it came down: a small paw print. */
export function drawStep(ctx: Ctx, x: number, y: number, ux: number) {
  const art = cached(`paw:${ux < 0}`, 13, 11, ({ box, oval }) => {
    const m = (px: number) => (ux < 0 ? 12 - px : px),
      pad = (px: number, py: number, w: number, h: number, c: string) => oval(m(px), py, w, h, c)
    // The dark edge first, so that it reads on grass and on a sandy path alike.
    pad(4, 5, 4, 4, '#3b3350')
    for (const [px, py] of [
      [9, 1],
      [11, 5],
      [9, 9],
    ])
      pad(px, py, 1, 1, '#3b3350')
    pad(4, 5, 3, 3, '#ffe9a0')
    for (const [px, py] of [
      [9, 1],
      [11, 5],
      [9, 9],
    ])
      box(m(px), py, 1, 1, '#ffe9a0')
  })
  ctx.drawImage(art, Math.round(x) - 6, Math.round(y) - 5)
}

/** A pencil sketch of one show, for a page of the field book and for "Seen this before". */
export function showSketch(id: ShowId): string {
  const art = cached(`sketch:${id}`, 24, 24, ({ box, oval, line }) => {
    const ink = '#6a4b2f',
      soft = '#a88b63',
      green = '#5f9a4a',
      white = '#ffffff',
      blue = '#5d9bc4'
    box(0, 0, 24, 24, '#d9c79c')
    box(1, 1, 22, 22, '#f7edd3')
    const small = (x: number, y: number) => {
      box(x - 1, y - 1, 3, 1, white)
      box(x, y, 1, 1, soft)
      box(x, y + 1, 1, 1, ink)
    }
    const wind = (y: number, x: number, n: number) => {
      for (let i = 0; i < n; i++) box(x + i, y - (i % 4 === 1 ? 1 : 0), 1, 1, blue)
    }
    if (id === 'show-downwind') {
      box(5, 10, 1, 9, green)
      oval(5, 8, 2, 2, soft)
      box(4, 7, 3, 3, white)
      wind(4, 8, 11)
      small(11, 9)
      small(15, 13)
      small(19, 17)
      for (let x = 3; x < 21; x += 3) box(x, 20, 2, 1, soft)
      box(8, 20, 1, 1, ink)
      box(13, 20, 1, 1, ink)
      box(18, 20, 1, 1, ink)
    } else if (id === 'show-lee') {
      box(12, 13, 2, 7, ink)
      oval(12, 9, 5, 5, ink)
      oval(12, 9, 4, 4, green)
      wind(7, 2, 5)
      wind(12, 2, 4)
      wind(17, 2, 6)
      small(19, 17)
      line(4, 20, 20, 20, soft)
    } else if (id === 'show-rise') {
      oval(12, 19, 7, 2, ink)
      oval(12, 18, 6, 2, '#a9a9b8')
      for (const x of [7, 12, 17])
        for (let i = 0; i < 7; i++) box(x + [0, 1, 0, -1][i % 4], 14 - i, 1, 1, '#e2904a')
      small(14, 4)
      oval(4, 4, 1, 1, '#f0b530')
    } else {
      for (let i = 0; i <= 18; i++) {
        const x = 6 + 7 * Math.sin((i / 18) * Math.PI)
        box(x, 3 + i, 6, 1, '#bfe0f2')
        box(x, 3 + i, 1, 1, blue)
        box(x + 6, 3 + i, 1, 1, blue)
      }
      box(13, 8, 3, 1, '#e0a020')
      box(15, 13, 3, 1, '#d8642c')
      box(16, 7, 1, 1, ink)
    }
  })
  return art.toDataURL()
}
