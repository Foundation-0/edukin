/** Small pictures for play in the valley: dandelion plants and their heads, a seed, long grass, the kin's moods. */
import { painter, sheet, type Ctx } from './pixel'
import type { Head } from '../play/types'
import type { Emote } from '../play/shy'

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

export const PLANT_W = 15
export const PLANT_H = 19
const MID = 7
const FOOT = PLANT_H - 1

/**
 * A dandelion plant with its foot at the bottom middle of the picture. `lean` (-2 to 2) bends the stalk and
 * head with the wind; `tall` is the plant's own stalk (5 to 8).
 */
export function plantArt(head: Head, lean = 0, tall = 7, winter = false, gone = 0) {
  const bend = Math.max(-2, Math.min(2, Math.round(lean)))
  return cached(`plant:${head}:${bend}:${tall}:${winter}:${gone}`, PLANT_W, PLANT_H, ({ box, oval }) => {
    const leaf = winter ? ['#2c5a44', '#4a7a4c'] : ['#256a44', '#4a9a48']
    if (head === 'seed') {
      // The seed where it came down, its parachute collapsed beside it.
      box(MID, FOOT, 1, 1, '#6b523a')
      box(MID + 1, FOOT - 1, 2, 1, '#eef4f6')
      return
    }
    if (head === 'seedling') {
      box(MID, FOOT - 2, 1, 3, '#7cc468')
      box(MID - 2, FOOT - 3, 2, 1, '#9be07a')
      box(MID + 1, FOOT - 3, 2, 1, '#9be07a')
      return
    }
    // The flat rosette of toothed leaves, as the patch art draws it.
    box(MID - 4, FOOT - 1, 9, 1, leaf[0])
    box(MID - 3, FOOT - 2, 2, 1, leaf[1])
    box(MID + 2, FOOT - 2, 2, 1, leaf[1])
    box(MID - 2, FOOT, 2, 1, leaf[1])
    box(MID + 1, FOOT, 2, 1, leaf[1])
    box(MID - 1, FOOT - 2, 3, 3, leaf[0])
    if (head === 'none') return
    // The hollow stalk, bending a little more toward the top.
    const top = FOOT - 2 - tall
    for (let i = 0; i <= tall; i++) {
      const k = i / tall
      box(MID + Math.round(bend * k * k), FOOT - 2 - i, 1, 1, '#a8cc7c')
    }
    const hx = MID + bend,
      hy = top
    if (head === 'flower') {
      oval(hx, hy, 3, 1, '#a8701a')
      oval(hx, hy - 1, 3, 1, '#f4ae1c')
      box(hx - 2, hy - 2, 5, 1, '#ffd83a')
      box(hx - 1, hy - 2, 2, 1, '#fff29a')
    } else if (head === 'shut') {
      box(hx - 1, hy - 2, 3, 3, '#6fa24c')
      box(hx, hy - 3, 1, 1, '#e6b730')
    } else if (head === 'bare') {
      box(hx - 1, hy - 1, 3, 2, '#d8d2b8')
      box(hx, hy - 2, 1, 1, '#efe9d2')
    } else if (head === 'damp') {
      // Parachutes folded up: a tight brush of wet hairs, not a ball.
      box(hx - 1, hy - 3, 3, 4, '#c9d3d8')
      box(hx, hy - 4, 1, 1, '#e8eef0')
      box(hx - 1, hy, 3, 1, '#9aa8ae')
    } else if (gone > 0) thinned(box, hx, hy - 3, gone)
    else {
      // A ripe clock: a ball of open parachutes, bright against the grass.
      oval(hx, hy - 3, 4, 4, '#9db4c4')
      oval(hx, hy - 3, 3, 3, '#f4fbff')
      box(hx - 2, hy - 5, 2, 2, '#ffffff')
      box(hx + 1, hy - 2, 2, 1, '#cfe0ea')
      box(hx - 1, hy - 1, 1, 1, '#cfe0ea')
      box(hx, hy - 3, 1, 1, '#b9a58a')
    }
  })
}

/** The order in which the eleven tufts round a clock's middle go, counted round from the right. */
const GOING = [9, 5, 1, 7, 3, 10, 6, 0, 4, 8, 2]
/** A clock some of whose seeds have gone: the same ball, with a gap for each tuft the wind has taken. */
function thinned(box: (x: number, y: number, w: number, h: number, c: string) => void, x: number, y: number, gone: number) {
  const bare = GOING.slice(0, gone)
  for (let dy = -4; dy <= 4; dy++)
    for (let dx = -4; dx <= 4; dx++) {
      const r = Math.hypot(dx, dy),
        tuft = Math.floor(((Math.atan2(dy, dx) / (Math.PI * 2) + 1) % 1) * GOING.length)
      if (r > 4.3 || (r > 1.5 && bare.includes(tuft))) continue
      box(x + dx, y + dy, 1, 1, r < 0.5 ? '#b9a58a' : r > 3.3 ? '#9db4c4' : r < 1.5 ? '#dbe8ef' : '#f4fbff')
    }
}

/** The head of a clock held up in a hand: the ball on a short stalk, hairs streaming to one side. */
export function heldArt(stream: -1 | 0 | 1 | 'bare', gone = 0) {
  return cached('held:' + stream + ':' + gone, 13, 14, ({ box, oval }) => {
    if (stream === 'bare') {
      // The stalk, and the little round button the seeds sat on.
      box(6, 6, 1, 8, '#a8cc7c')
      box(5, 4, 3, 2, '#d8d2b8')
      box(5, 5, 3, 1, '#a08a62')
      return
    }
    box(6, 8, 1, 6, '#a8cc7c')
    if (gone > 0) thinned(box, 6, 4, gone)
    else {
      oval(6, 4, 4, 4, '#9db4c4')
      oval(6, 4, 3, 3, '#f4fbff')
      box(4, 2, 2, 2, '#ffffff')
      box(6, 4, 1, 1, '#b9a58a')
    }
    if (stream) {
      // Loose hairs trail the way the wind is going.
      box(6 + stream * 4, 3, 2, 1, '#ffffff')
      box(6 + stream * 5, 5, 1, 1, '#e8f2f8')
    }
  })
}

/** Long grass that hides a small animal: drawn in front of it. */
export function tuftArt() {
  return cached('tuft', 25, 15, ({ box }) => {
    // Long meadow grass gone to seed: paler and taller than the turf around it, so the eye learns the shape.
    const dark = '#3f8a3e',
      mid = '#7fb84e',
      light = '#b9d56c',
      straw = '#ece39a'
    for (let i = 0; i < 12; i++) {
      const x = 1 + i * 2,
        h = 6 + ((i * 7) % 6),
        lean = i < 4 ? -1 : i > 7 ? 1 : 0
      box(x, 15 - h, 1, h, i % 3 === 0 ? dark : mid)
      box(x + lean, 15 - h - 2, 1, 3, light)
      if (i % 3 === 1) box(x + lean, 15 - h - 4, 1, 2, straw)
    }
    box(0, 13, 25, 2, dark)
    box(2, 12, 21, 1, mid)
    box(5, 14, 3, 1, light)
    box(15, 14, 4, 1, light)
  })
}

const BUBBLE = 15
/** What a kin shows over its head. Pictures only, never words. */
export function emoteArt(kind: Emote) {
  return cached('emote:' + kind, BUBBLE, BUBBLE + 3, ({ box, oval }) => {
    const edge = '#344261',
      fill = '#fff7e0'
    box(2, 0, 11, 13, edge)
    box(0, 2, 15, 9, edge)
    box(2, 1, 11, 11, fill)
    box(1, 2, 13, 9, fill)
    box(6, 12, 3, 2, edge)
    box(7, 12, 1, 1, fill)
    box(7, 14, 1, 2, edge)
    if (kind === 'bang') {
      box(7, 3, 2, 5, '#e8443f')
      box(7, 9, 2, 2, '#e8443f')
    } else if (kind === 'note') {
      box(8, 3, 1, 6, '#2f8f5b')
      box(9, 3, 2, 2, '#2f8f5b')
      box(6, 8, 3, 2, '#2f8f5b')
    } else if (kind === 'heart') {
      box(4, 4, 3, 3, '#e8558a')
      box(8, 4, 3, 3, '#e8558a')
      box(5, 6, 5, 2, '#e8558a')
      box(6, 8, 3, 1, '#e8558a')
      box(7, 9, 1, 1, '#e8558a')
      box(5, 4, 1, 1, '#ffc2d6')
    } else {
      // A dandelion clock: "seed" alone is delight at one, "ask" adds a question mark.
      const cx = kind === 'ask' ? 5 : 7
      oval(cx, 5, 2, 2, '#9db4c4')
      box(cx - 1, 4, 3, 3, '#ffffff')
      box(cx, 8, 1, 3, '#6fa24c')
      if (kind === 'ask') {
        box(9, 3, 3, 1, '#344261')
        box(11, 4, 1, 2, '#344261')
        box(10, 6, 1, 2, '#344261')
        box(10, 9, 1, 1, '#344261')
      }
    }
  })
}

/**
 * A seed in the air: the parachute of fine hairs and the seed hanging under it, over its small shadow on the
 * ground. Drawn a little larger than life so the eye can follow each one.
 */
export function drawSeed(ctx: Ctx, x: number, y: number, h: number, tilt: number, alpha = 1) {
  const px = Math.round(x),
    py = Math.round(y - h),
    lean = tilt > 0.3 ? 1 : tilt < -0.3 ? -1 : 0
  ctx.globalAlpha = 0.24 * alpha * Math.max(0.25, 1 - h / 50)
  ctx.fillStyle = '#12303a'
  ctx.fillRect(px - 1, Math.round(y), 3, 1)
  ctx.globalAlpha = alpha
  ctx.fillStyle = '#ffffff'
  // Its hairs stand apart with air between them, so that two seeds side by side are still two.
  ctx.fillRect(px - 2 + lean, py - 5, 1, 1)
  ctx.fillRect(px + lean, py - 6, 1, 1)
  ctx.fillRect(px + 2 + lean, py - 5, 1, 1)
  ctx.fillRect(px - 1 + lean, py - 4, 3, 1)
  ctx.fillStyle = '#dbe9f1'
  ctx.fillRect(px + lean, py - 3, 1, 1)
  ctx.fillRect(px, py - 2, 1, 2)
  ctx.fillStyle = '#6b523a'
  ctx.fillRect(px - lean, py, 1, 2)
  ctx.globalAlpha = 1
}

/**
 * The hero's picture drawn a pixel or two wider, taller or leaning, with the feet where they are: for a breath in and a
 * breath out. `way` is -1, 0 or 1, the side it leans to.
 */
export function drawPosed(ctx: Ctx, art: HTMLCanvasElement, x: number, y: number, p: { wide: number; tall: number; lean: number }, way: number) {
  const left = Math.round(x) - Math.floor(art.width / 2),
    top = Math.round(y) - art.height,
    waist = 26
  ctx.drawImage(art, 0, waist, art.width, art.height - waist, left, top + waist, art.width, art.height - waist)
  ctx.drawImage(art, 0, 0, art.width, waist, left - Math.floor(p.wide / 2) + p.lean * way, top - p.tall, art.width + p.wide, waist + p.tall)
}

/** One seed still sitting on its head: only its tuft shows. */
export function drawTuft(ctx: Ctx, x: number, y: number) {
  const px = Math.round(x),
    py = Math.round(y)
  ctx.fillStyle = '#9db4c4'
  ctx.fillRect(px - 1, py, 3, 1)
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(px - 1, py - 1, 3, 1)
  ctx.fillRect(px, py - 2, 1, 1)
}

/** Breath leaving the lips: short curved strokes that run outward along `dir`. `t` is seconds since it began. */
export function drawBreath(ctx: Ctx, x: number, y: number, dir: { x: number; y: number }, t: number) {
  if (t < 0 || t > 1.1) return
  ctx.fillStyle = '#ffffff'
  for (let i = 0; i < 3; i++)
    for (const start of [0, 0.34, 0.68]) {
      const u = (t - start - i * 0.05) / 0.42
      if (u < 0 || u > 1) continue
      const far = 8 + u * 24,
        side = (i - 1) * (3 + u * 6)
      ctx.globalAlpha = 0.75 * Math.sin(Math.PI * Math.min(1, u + 0.12)) * (1 - start * 0.6)
      for (let k = 0; k < 4; k++) {
        const a = far + k * 1.6,
          c = side + (i - 1) * k * 0.4
        ctx.fillRect(Math.round(x + dir.x * a - dir.y * c), Math.round(y + dir.y * a * 0.7 + dir.x * c), 2, 1)
      }
    }
  ctx.globalAlpha = 1
}

/** A four-point glint, for a seed caught or a seedling come up. */
export function drawGlint(ctx: Ctx, x: number, y: number, r: number, colour = '#fffbe0') {
  const px = Math.round(x),
    py = Math.round(y),
    n = Math.max(0, Math.round(r))
  ctx.fillStyle = colour
  ctx.fillRect(px - n, py, 2 * n + 1, 1)
  ctx.fillRect(px, py - n, 1, 2 * n + 1)
  if (n > 1) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(px, py, 1, 1)
  }
}

export const SKETCH = 24
type SketchIcon =
  | 'seeds'
  | 'leap'
  | 'sprout'
  | 'bloom'
  | 'kin'
  | 'far'
  | 'damp'
  | 'lift'
  | 'leaf'
  | 'still'
  | 'mark'
  | 'float'
  | 'remember'
  | 'knock'
  | 'spores'
  | 'log'
  | 'postcard'
  | 'question'

/**
 * A page-corner sketch for the field book, as if the child had drawn it: brown pencil on cream paper with one
 * or two crayon colours.
 */
export function sketchArt(icon: SketchIcon) {
  return cached('sketch:' + icon, SKETCH, SKETCH, ({ box, oval, line }) => {
    const ink = '#6a4b2f',
      soft = '#a88b63',
      green = '#5f9a4a',
      white = '#ffffff',
      blue = '#6fa8c8'
    box(0, 0, SKETCH, SKETCH, '#d9c79c')
    box(1, 1, SKETCH - 2, SKETCH - 2, '#f7edd3')
    box(SKETCH - 5, 1, 4, 1, '#efe2c0')
    const seed = (x: number, y: number) => {
      box(x - 1, y - 1, 3, 1, white)
      box(x, y, 1, 1, soft)
      box(x, y + 1, 1, 1, ink)
    }
    const clock = (x: number, y: number, stalk = 7) => {
      box(x, y + 2, 1, stalk, green)
      oval(x, y, 2, 2, soft)
      box(x - 1, y - 1, 3, 3, white)
    }
    const kin = (x: number, y: number) => {
      // Round body, two leaf ears, two eyes.
      oval(x, y, 3, 3, ink)
      oval(x, y, 2, 2, '#9fd27a')
      box(x - 3, y - 5, 2, 2, green)
      box(x + 2, y - 5, 2, 2, green)
      box(x - 1, y - 1, 1, 1, ink)
      box(x + 1, y - 1, 1, 1, ink)
    }
    const ground = (y: number, x = 3, w = SKETCH - 6) => {
      for (let i = 0; i < w; i += 2) box(x + i, y + (i % 4 ? 0 : 1), 1, 1, soft)
    }
    if (icon === 'seeds') {
      clock(7, 12)
      seed(12, 9)
      seed(16, 7)
      seed(19, 4)
      seed(15, 12)
      ground(21)
    } else if (icon === 'leap') {
      kin(10, 12)
      seed(16, 5)
      line(6, 19, 8, 17, soft)
      line(13, 19, 12, 17, soft)
      ground(21)
    } else if (icon === 'sprout') {
      ground(18)
      box(12, 13, 1, 5, green)
      box(9, 12, 3, 1, green)
      box(13, 12, 3, 1, green)
      box(10, 11, 1, 1, '#9fd27a')
      box(14, 11, 1, 1, '#9fd27a')
      seed(17, 6)
    } else if (icon === 'bloom') {
      ground(20)
      box(12, 10, 1, 9, green)
      box(7, 18, 5, 1, green)
      box(13, 18, 5, 1, green)
      box(8, 17, 2, 1, '#9fd27a')
      box(15, 17, 2, 1, '#9fd27a')
      oval(12, 7, 4, 3, '#d99a1e')
      oval(12, 7, 3, 2, '#f7d23a')
      box(11, 6, 3, 1, '#fff0a0')
      for (const [x, y] of [[12, 1], [5, 4], [19, 4]]) box(x, y, 1, 2, '#f0b530')
    } else if (icon === 'kin') {
      kin(10, 13)
      box(15, 5, 2, 2, '#e8558a')
      box(18, 5, 2, 2, '#e8558a')
      box(16, 7, 3, 1, '#e8558a')
      box(17, 8, 1, 1, '#e8558a')
      ground(20)
    } else if (icon === 'far') {
      box(4, 9, 1, 11, ink)
      oval(4, 7, 2, 2, soft)
      box(3, 6, 3, 3, white)
      for (let i = 0; i < 7; i++) box(7 + i * 2, 6 + Math.round((i * i) / 3.2), 1, 1, ink)
      seed(20, 16)
      ground(21)
    } else if (icon === 'damp') {
      box(12, 11, 1, 9, green)
      box(11, 7, 3, 4, '#8fae6a')
      box(12, 5, 1, 2, white)
      for (const [x, y] of [
        [5, 4],
        [8, 9],
        [17, 5],
        [19, 11],
        [6, 14],
      ]) {
        box(x, y, 1, 2, blue)
      }
      ground(21)
    } else if (icon === 'lift') {
      box(3, 19, SKETCH - 6, 1, '#d8b878')
      box(3, 20, SKETCH - 6, 1, soft)
      seed(12, 8)
      box(12, 12, 1, 5, '#f0b530')
      box(11, 13, 3, 1, '#f0b530')
      box(6, 14, 1, 3, '#f0b530')
      box(18, 14, 1, 3, '#f0b530')
    } else if (icon === 'leaf') {
      oval(14, 8, 3, 2, green)
      box(11, 8, 7, 1, '#9fd27a')
      box(18, 9, 2, 1, ink)
      for (let i = 0; i < 6; i++) box(5 + i * 2, 13 + Math.round(Math.sin(i * 1.1) * 2), 1, 1, soft)
      ground(21)
    } else if (icon === 'still') {
      for (let i = 0; i < 5; i++) box(4 + i * 4, 16 - (i % 2), 1, 4 + (i % 2), green)
      box(10, 12, 1, 1, ink)
      box(13, 12, 1, 1, ink)
      box(8, 9, 2, 2, green)
      box(14, 9, 2, 2, green)
      ground(21)
    } else if (icon === 'mark') {
      line(8, 15, 14, 20, ink)
      line(14, 15, 8, 20, ink)
      seed(11, 9)
      box(11, 12, 1, 2, soft)
      ground(21, 3, 4)
      ground(21, 17, 4)
    } else if (icon === 'float') {
      for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) box(3 + i * 2, 13 + r * 3 + (i % 2), 1, 1, blue)
      seed(9, 10)
      seed(16, 14)
    } else if (icon === 'remember') {
      // The kin by itself in the lee of a tree, with the wind going by over it.
      box(5, 11, 2, 9, '#8a6238')
      oval(6, 8, 4, 4, green)
      oval(5, 7, 2, 2, '#9fd27a')
      kin(14, 17)
      line(11, 5, 20, 5, blue)
      line(13, 8, 21, 8, blue)
      box(20, 4, 1, 1, blue)
      box(1, 9, 1, 1, blue)
      ground(21)
    } else if (icon === 'knock') {
      // A dark stone with sound coming off it, and a pale one with grains falling from it.
      oval(6, 16, 3, 3, ink)
      oval(6, 16, 2, 2, '#8d97a6')
      line(3, 9, 5, 8, '#f0b530')
      line(5, 8, 8, 9, '#f0b530')
      line(2, 6, 5, 4, '#f0b530')
      line(5, 4, 9, 6, '#f0b530')
      oval(17, 16, 3, 3, ink)
      oval(17, 16, 2, 2, '#d9b27a')
      for (const [x, y] of [[13, 19], [15, 20], [19, 20], [21, 18]]) box(x, y, 1, 1, '#b5894c')
      ground(21)
    } else if (icon === 'spores') {
      box(6, 12, 3, 8, white)
      box(6, 19, 3, 1, soft)
      oval(7, 9, 5, 3, ink)
      oval(7, 9, 4, 2, '#d8473c')
      box(5, 8, 1, 1, white)
      box(9, 9, 1, 1, white)
      for (const [x, y] of [[12, 13], [14, 12], [14, 14], [16, 11], [17, 13], [19, 10], [20, 12], [21, 8]]) box(x, y, 1, 1, soft)
      ground(21)
    } else if (icon === 'log') {
      box(4, 9, 14, 6, ink)
      box(5, 10, 12, 4, '#a9794a')
      box(6, 11, 8, 1, '#c99a63')
      oval(18, 12, 2, 3, ink)
      oval(18, 12, 1, 2, '#e8c890')
      for (const x of [5, 11, 17]) {
        box(x, 18, 3, 2, '#7b8190')
        box(x + 1, 20, 1, 1, ink)
      }
      ground(21)
    } else if (icon === 'question') {
      // A question on a scrap of paper, with the dot still wet.
      line(8, 8, 10, 5, ink, 2)
      line(10, 5, 14, 5, ink, 2)
      line(14, 5, 15, 9, ink, 2)
      line(15, 9, 11, 13, ink, 2)
      box(11, 13, 2, 2, ink)
      box(11, 18, 2, 2, green)
    } else {
      // A postcard of something seen in the sky: a sun and a small bow of colour over the hills, and a stamp.
      box(3, 5, 18, 14, white)
      box(4, 6, 16, 12, '#bfe0f2')
      box(4, 15, 16, 3, green)
      oval(9, 13, 3, 2, green)
      oval(16, 13, 3, 2, '#7fb84e')
      box(5, 8, 12, 1, '#e8443f')
      box(5, 9, 12, 1, '#f0b530')
      box(5, 10, 12, 1, '#6fa8c8')
      box(16, 7, 3, 3, '#f0b530')
      box(17, 5, 1, 1, ink)
    }
  })
}

/**
 * A soft glowing outline round the shape of a picture, made from the picture itself: two pixels of warm light out
 * from every opaque edge, the hollow left clear. Drawn behind the thing to say "this one".
 */
export function glowOutline(src: HTMLCanvasElement, key: string) {
  return cached('outline:' + key, src.width + 8, src.height + 8, (_p, ctx) => {
    const w = src.width,
      h = src.height,
      read = src.getContext('2d')!.getImageData(0, 0, w, h).data,
      solid = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h && read[(y * w + x) * 4 + 3] > 40
    for (let y = -4; y < h + 4; y++)
      for (let x = -4; x < w + 4; x++) {
        if (solid(x, y)) continue
        let ring = 99
        for (let dy = -4; dy <= 4; dy++)
          for (let dx = -4; dx <= 4; dx++)
            if (solid(x + dx, y + dy)) ring = Math.min(ring, Math.max(Math.abs(dx), Math.abs(dy)))
        if (ring > 4) continue
        ctx.globalAlpha = ring === 1 ? 1 : ring === 2 ? 0.85 : ring === 3 ? 0.5 : 0.22
        ctx.fillStyle = ring === 1 ? '#fffbe0' : ring === 2 ? '#ffe566' : '#ffd23a'
        ctx.fillRect(x + 4, y + 4, 1, 1)
      }
    ctx.globalAlpha = 1
  })
}
