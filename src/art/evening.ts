/**
 * The pictures of the evening: a bed sheet on a line between two poles, the lamp on its stump, the pool of warm light,
 * and the shadows on the cloth.
 *
 * The light is worked out the way light goes. The flame is small but not a point, so a body near the cloth has a
 * sharp shadow and a body near the lamp a soft one. The cloth is brightest straight across from the flame. Where a
 * body stands in the light, the grass behind it stays dark all the way to the foot of the sheet, and there its shadow
 * climbs the cloth. Nothing here keeps any state: the same scene painted twice is the same picture.
 */
import { stamp, stampPosed, type Sprite } from '../scenery'
import { painter, sheet, type Ctx } from './pixel'

type Pen = ReturnType<typeof painter>
type Point = { x: number; y: number }

const made = new Map<string, HTMLCanvasElement>()
function cached(key: string, w: number, h: number, paint: (p: Pen, ctx: Ctx) => void) {
  let art = made.get(key)
  if (!art) {
    const ctx = sheet(w, h)
    paint(painter(ctx), ctx)
    made.set(key, (art = ctx.canvas))
  }
  return art
}

const INK = '#292333'
const clampTo = (v: number, most: number) => (Number.isFinite(v) ? Math.max(-most, Math.min(most, v)) : 0)

// ---------- The sheet ----------

/** The cloth that shadows fall on. Its foot is the ground, so a body right at it throws a shadow of its own size. */
export const CLOTH_W = 56
export const CLOTH_H = 40
export const SHEET_W = 92
export const SHEET_H = 72
/** Where in its picture the sheet stands: the ground under the middle of the cloth. */
export const SHEET_FOOT: Readonly<Point> = Object.freeze({ x: 46, y: 54 })
/** How far the hem swings to either side, in pixels, when the cloth is dry, and when it is heavy with rain. */
export const SWAY_MOST = 6
export const SWAY_WET = 2
/** How far down the picture the hem comes when the cloth blows out toward us, and how far up when it blows away. */
export const OUT_MOST = 14
export const BACK_MOST = 18

const POLE_X = 33,
  POLE_Z = 47
/** The sway a picture is made for: whole pixels, and far less of them when the cloth is wet. */
export const swayStep = (sway: number, wet: boolean) =>
  Math.round(clampTo(sway, wet ? SWAY_WET : SWAY_MOST)) + 0
/**
 * How far the hem has come toward us, in the whole steps of two pixels that pictures are made for. For a cloth that hangs
 * out at an angle that is what it goes south less what it is lifted: seen from here the two are one.
 */
export const outStep = (out: number) =>
  2 * Math.round((Number.isFinite(out) ? Math.max(-BACK_MOST, Math.min(OUT_MOST, out)) : 0) / 2) + 0
/** Height of the washing line `x` from the middle. Wet cloth pulls it down. */
const lineZ = (x: number, wet: boolean) =>
  Math.round(POLE_Z - 1 - (wet ? 5.4 : 3.6) * (1 - (x / POLE_X) ** 2))
/** How far the row at height `z` has swung. The top is pegged, the hem goes furthest. */
const swung = (z: number, sway: number) => Math.round(sway * Math.max(0, Math.min(1, (43 - z) / 42)) ** 1.35)
/** The hem at column `u`: a dry one is lifted a little here and there, a wet one hangs on the grass. */
const hemZ = (u: number, sway: number, wet: boolean) =>
  wet ? 0 : Math.max(0, Math.round(0.5 + 0.9 * Math.sin(u * 0.29 + sway * 0.8) + Math.abs(sway) * 0.16))

const DRY = ['#fffdf2', '#f7efdc', '#e6dac6', '#cdbdb0'],
  WET = ['#d5d3cb', '#bdb9b3', '#a29b9b', '#857d86'],
  STRIPE = ['#a9c6d2', '#93b3c4', '#7f9db2', '#6b869f'],
  STRIPE_WET = ['#87a3b2', '#7590a4', '#647c93', '#546981'],
  PATCH = ['#f4bd98', '#e9a884', '#d49174', '#b87a68']

/**
 * Calls `put` for every pixel of the cloth, with the shade of the fold it is in: 0 the brightest, 3 the deepest. `z` is
 * the row of the cloth itself, counted from the hem, however long the cloth looks from here.
 */
function weave(
  sway: number,
  wet: boolean,
  out: number,
  put: (x: number, y: number, u: number, z: number, fold: number, hem: boolean) => void,
) {
  for (let u = 0; u < CLOTH_W; u++) {
    const top = lineZ(u - CLOTH_W / 2 + 0.5, wet) - 1,
      hem = hemZ(u, sway, wet) - out
    for (let up = hem; up <= top; up++) {
      const down = (top - up) / (top + out),
        z = Math.round(((up + out) * CLOTH_H) / (CLOTH_H + out)),
        // Folds run down from the pegs. Dry cloth is nearly flat and its folds travel as it swings. Wet cloth hangs in
        // straight, narrow, heavy ones.
        light =
          (wet
            ? 0.72 * Math.sin(u * 0.62 + 0.8) + 0.42 * Math.sin(u * 1.37 + 0.3) - 0.2 * down
            : (0.34 + 0.5 * down) * Math.sin(u * 0.3 - down * 1.1 + sway * 0.42 + out * 0.13 + 0.6) +
              0.3 * Math.sin(u * 0.71 + down * 1.6 - sway * 0.25) +
              0.24 * (1 - down) * Math.cos((u - 1) * 0.47)) -
          // Blown toward us it looks down at the grass, blown away it looks up at the sky.
          out * 0.022 * down,
        fold = light > 0.46 ? 0 : light > (wet ? -0.3 : -0.6) ? 1 : light > (wet ? -0.72 : -0.98) ? 2 : 3
      put(SHEET_FOOT.x - CLOTH_W / 2 + u + swung(z, sway), SHEET_FOOT.y - up, u, z, fold, up === hem)
    }
  }
}

const PEGS = [1, 14, 27, 40, 53]
function paintSheet({ box, line }: Pen, sway: number, wet: boolean, out: number) {
  const { x: mx, y: my } = SHEET_FOOT
  for (const side of [-1, 1]) {
    // A rope from each pole to a peg in the grass, so the pull of the line cannot tip it over.
    line(mx + side * (POLE_X + 1), my - POLE_Z + 4, mx + side * (POLE_X + 10), my - 1, '#7d6358')
    box(mx + side * (POLE_X + 10) - 1, my - 2, 2, 4, INK)
    box(mx + side * (POLE_X + 10) - 1, my - 2, 1, 3, '#b57f52')
    const x = mx + side * POLE_X - 2
    box(x, my - POLE_Z - 2, 5, POLE_Z + 4, INK)
    box(x + 1, my - POLE_Z - 1, 3, POLE_Z + 2, '#905d43')
    box(x + 1, my - POLE_Z, 1, POLE_Z, '#d69a60')
    box(x + 3, my - POLE_Z + 3, 1, POLE_Z - 3, '#6d4438')
    box(x + 1, my - POLE_Z - 1, 3, 1, '#efbf7a')
    for (const [dy, w] of [
      [9, 2],
      [20, 1],
      [31, 2],
    ])
      box(x + 2, my - dy, w, 1, '#6d4438')
    // The knot of the line, and blades of grass round the foot.
    box(x, my - POLE_Z + 1, 5, 2, '#efe0bd')
    box(x, my - POLE_Z + 2, 5, 1, '#b99f7c')
    for (const [dx, h] of [
      [-2, 2],
      [-1, 4],
      [1, 2],
      [5, 3],
      [6, 2],
    ])
      box(x + dx, my + 2 - h, 1, h, h > 2 ? '#7fb84e' : '#4a8f46')
  }
  for (let x = -POLE_X + 3; x <= POLE_X - 3; x++) box(mx + x, my - lineZ(x, wet), 1, 1, '#efe0bd')
  const tones = wet ? WET : DRY,
    stripe = wet ? STRIPE_WET : STRIPE
  // The dark edge first, one pixel out from the cloth on every side but the top.
  weave(sway, wet, out, (x, y, u, _z, _fold, hem) => {
    if (u === 0) box(x - 1, y, 1, 1, '#5b4c5c')
    if (u === CLOTH_W - 1) box(x + 1, y, 1, 1, '#5b4c5c')
    if (hem) box(x, y + 1, 1, 1, '#5b4c5c')
  })
  weave(sway, wet, out, (x, y, u, z, fold) => {
    let c = tones[fold]
    if (z === 4 || z === 5 || z === 7) c = stripe[fold]
    // Somebody mended it once.
    if (u >= 45 && u <= 51 && z >= 11 && z <= 17) {
      const edge = u === 45 || u === 51 || z === 11 || z === 17
      c =
        edge && (u + z) % 2 ? (wet ? '#7c5a5c' : '#a9685a') : wet ? PATCH[Math.min(3, fold + 2)] : PATCH[fold]
    }
    box(x, y, 1, 1, c)
  })
  PEGS.forEach((u, i) => {
    const x = mx - CLOTH_W / 2 + u,
      y = my - lineZ(u - CLOTH_W / 2 + 0.5, wet)
    box(x, y - 1, 2, 4, '#6d4438')
    box(x, y - 1, 1, 3, ['#e8b878', '#e2745c', '#e8b878', '#6fa8c8', '#e8b878'][i])
  })
  if (wet)
    // Drops gather along the hem.
    for (const u of [5, 16, 30, 38, 50]) box(mx - CLOTH_W / 2 + u, my + out + 1, 1, 2, '#cfe8f4')
}

/**
 * The sheet on its line. `sway` is how far the hem has swung, in pixels, east of straight down. Wet, it hangs heavy:
 * darker, in straight folds, the line pulled low, and it hardly swings. `out` is how far the hem has come toward us in
 * the picture, below 0 when it blows away from us. Draw it with `SHEET_FOOT` on the ground. While the lamp is lit the
 * cloth is taken to hang flat (`out` 0), or the shadows would run about on it.
 */
export function sheetArt(sway = 0, wet = false, out = 0): HTMLCanvasElement {
  const s = swayStep(sway, wet),
    o = outStep(out)
  return cached(`sheet:${s}:${wet}:${o}`, SHEET_W, SHEET_H, (p) => paintSheet(p, s, wet, o))
}

/** Only the cloth, in one flat colour: where a shadow can fall. The same size and place as `sheetArt`. */
export function clothArt(sway = 0, wet = false): HTMLCanvasElement {
  const s = swayStep(sway, wet)
  return cached(`cloth:${s}:${wet}`, SHEET_W, SHEET_H, ({ box }) =>
    weave(s, wet, 0, (x, y) => box(x, y, 1, 1, '#ffffff')),
  )
}

/** The heights of the lamp's flame over the ground, and how far the lamp stands from the cloth. */
export const FLAME_Z = 10
export const LAMP_AWAY = 60
/**
 * How bright a flat cloth is `r` from the point straight across from a small flame that is `away` from it: 1 at that
 * point. Light spreads out over a larger ball and meets the cloth at a slant, which together is a cosine cubed.
 */
export const clothLight = (r: number, away = LAMP_AWAY) => (away / Math.hypot(away, r)) ** 3

const GLOW = ['#fff3c9', '#ffe7ae', '#ffd992', '#fbc87c', '#f2b46a', '#e39f5c', '#cf8a52']
/** The sheet as the lamp lights it, from the middle of the cloth out. The same size and place as `sheetArt`. */
export function litSheetArt(sway = 0, wet = false): HTMLCanvasElement {
  const s = swayStep(sway, wet)
  return cached(`lit:${s}:${wet}`, SHEET_W, SHEET_H, ({ box }, ctx) => {
    ctx.drawImage(sheetArt(s, wet), 0, 0)
    ctx.globalCompositeOperation = 'multiply'
    for (let y = 0; y < SHEET_H; y++)
      for (let x = 0; x < SHEET_W; x++) {
        const dim = 1 - clothLight(Math.hypot(x - SHEET_FOOT.x, SHEET_FOOT.y - y - FLAME_Z)),
          band = dim * 13,
          // Where one band of light ends, every second pixel belongs to the next: a soft step, and no hard ring.
          next = band % 1 > 0.66 && (x + y) % 2 ? 1 : 0
        box(x, y, 1, 1, GLOW[Math.min(GLOW.length - 1, Math.floor(band) + next)])
      }
    // The colour is laid on what is there, not round it.
    ctx.globalCompositeOperation = 'destination-in'
    ctx.drawImage(sheetArt(s, wet), 0, 0)
  })
}

// ---------- The lamp ----------

export const LAMP_W = 27
export const LAMP_H = 30
/** Where in its picture the lamp stands: the ground under the middle of the stump. The flame is `FLAME_Z` over it. */
export const LAMP_FOOT: Readonly<Point> = Object.freeze({ x: 13, y: 26 })

/** An old lantern on a tree stump. `flame` 0 to 2 are three shapes of the same small flame. */
export function lampArt(lit: boolean, flame = 0): HTMLCanvasElement {
  const f = lit ? ((Math.trunc(Number.isFinite(flame) ? flame : 0) % 3) + 3) % 3 : 0
  return cached(`lamp:${lit}:${f}`, LAMP_W, LAMP_H, ({ box, oval }) => {
    const { x, y } = LAMP_FOOT
    // The stump: roots, bark, and the rings of its cut top.
    box(x - 10, y - 1, 21, 3, INK)
    box(x - 8, y - 5, 17, 6, INK)
    oval(x, y - 5, 8, 3, INK)
    box(x - 9, y, 19, 1, lit ? '#6b3f35' : '#724435')
    box(x - 7, y - 4, 15, 5, lit ? '#8a5038' : '#8a5539')
    box(x - 7, y - 4, 4, 5, lit ? '#a5633f' : '#a86c44')
    box(x + 4, y - 3, 3, 4, '#5e3a34')
    for (const [dx, h] of [
      [-5, 3],
      [-1, 4],
      [2, 3],
    ])
      box(x + dx, y - h, 1, h, '#5e3a34')
    oval(x, y - 5, 7, 2, lit ? '#ffd58c' : '#d8a468')
    oval(x, y - 5, 5, 1, lit ? '#e9ab62' : '#b98350')
    // Moss on the shady side, and grass at the root.
    if (!lit) box(x + 3, y - 4, 4, 1, '#7fa84e')
    for (const [dx, h] of [
      [-11, 3],
      [-10, 2],
      [9, 2],
      [10, 4],
      [11, 2],
    ])
      box(x + dx, y + 2 - h, 1, h, h > 2 ? '#7fb84e' : '#4a8f46')
    // The lantern: foot, glass between four thin bars, cap and ring.
    const brass = lit ? ['#fff0b4', '#f3c775', '#b57a3c'] : ['#e9c27a', '#b98a4c', '#7c5836']
    box(x - 5, y - 7, 11, 3, INK)
    box(x - 4, y - 7, 9, 2, brass[1])
    box(x - 4, y - 7, 5, 1, brass[0])
    box(x - 4, y - 16, 9, 10, INK)
    box(x - 3, y - 15, 7, 8, lit ? '#ffb552' : '#5d7480')
    if (lit) {
      box(x - 2, y - 14, 5, 7, '#ffd676')
      const [dx, h] = [
        [0, 5],
        [-1, 4],
        [1, 6],
      ][f]
      box(x - 1, y - 11, 3, 3, '#fff6cf')
      box(x + (dx > 0 ? 0 : dx), y - 8 - h, 2, h - 1, '#fff6cf')
      box(x + dx, y - 9 - h, 1, 2, '#ffffff')
      box(x, y - 9, 1, 2, '#ffffff')
      box(x, y - 8, 1, 1, '#7aa7d8')
    } else {
      box(x - 3, y - 15, 2, 6, '#86a3ab')
      box(x - 2, y - 14, 1, 3, '#d3e6e6')
      box(x, y - 9, 1, 2, '#33262b')
      box(x - 1, y - 7, 3, 1, '#7c5836')
    }
    box(x - 4, y - 15, 1, 8, brass[1])
    box(x + 4, y - 15, 1, 8, brass[2])
    box(x - 5, y - 17, 11, 2, INK)
    box(x - 4, y - 17, 9, 1, brass[1])
    box(x - 4, y - 17, 4, 1, brass[0])
    box(x - 3, y - 19, 7, 2, INK)
    box(x - 2, y - 19, 5, 2, brass[1])
    box(x - 2, y - 19, 2, 1, brass[0])
    box(x - 3, y - 23, 7, 1, INK)
    box(x - 4, y - 22, 1, 3, INK)
    box(x + 4, y - 22, 1, 3, INK)
    box(x - 2, y - 22, 5, 1, brass[1])
  })
}

// ---------- Light on the grass ----------

/** How far over the grass the pool of light reaches. */
export const POOL_R = 104
/**
 * What the lamp adds is not a fog of orange over the grass. It is more red and yellow light for the grass to throw
 * back, so everything keeps its own colour and becomes warm: each colour is raised by a share of itself, which is what
 * 'color-dodge' does. Black raises nothing.
 */
function poolArt() {
  return cached('pool', POOL_R * 2, POOL_R * 2, (_p, ctx) => {
    const g = ctx.createRadialGradient(POOL_R, POOL_R, 2, POOL_R, POOL_R, POOL_R)
    for (let i = 0; i <= 12; i++) {
      const r = i / 12,
        near = (1 / (1 + (r / 0.5) ** 2) - 1 / (1 + 0.5 ** -2)) / (1 - 1 / (1 + 0.5 ** -2))
      // Right under the lamp a pale path at dusk would burn out to plain yellow, so the middle is held back.
      g.addColorStop(r, `rgba(196,126,34,${(0.74 * Math.max(0, near) ** 0.75).toFixed(3)})`)
    }
    ctx.fillStyle = g
    ctx.fillRect(0, 0, POOL_R * 2, POOL_R * 2)
    // Of what stands on our side of the lamp we see the back, where its light does not come. Less of it there.
    const fade = ctx.createLinearGradient(0, POOL_R + 6, 0, POOL_R + 62)
    fade.addColorStop(0, 'rgba(0,0,0,1)')
    fade.addColorStop(1, 'rgba(0,0,0,0.12)')
    ctx.globalCompositeOperation = 'destination-in'
    ctx.fillStyle = fade
    ctx.fillRect(0, 0, POOL_R * 2, POOL_R * 2)
  })
}
/** The air round a flame, a little brighter than the dusk: the same fire as behind the panes of the cottage. */
function haloArt() {
  return cached('halo', 64, 64, (_p, ctx) => {
    const g = ctx.createRadialGradient(32, 32, 1, 32, 32, 32)
    g.addColorStop(0, '#ffcf7a90')
    g.addColorStop(0.3, '#ffa64e48')
    g.addColorStop(0.65, '#ff8a3a16')
    g.addColorStop(1, '#ff8a3a00')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, 64, 64)
  })
}
/** The warm glow: everything within `r` of (x, y) is lit as by fire. `strength` 0 to 1. */
export function drawGlow(ctx: Ctx, x: number, y: number, r: number, strength: number) {
  if (!(strength > 0) || !(r > 0)) return
  const at = [Math.round(x - r), Math.round(y - r), Math.round(r * 2), Math.round(r * 2)] as const
  ctx.save()
  ctx.globalAlpha = Math.min(1, strength)
  ctx.globalCompositeOperation = 'color-dodge'
  ctx.drawImage(poolArt(), ...at)
  ctx.restore()
}
/** The bright air close round a flame. */
export function drawHalo(ctx: Ctx, x: number, y: number, r: number, strength: number) {
  if (!(strength > 0) || !(r > 0)) return
  ctx.save()
  ctx.globalAlpha = Math.min(1, strength)
  ctx.globalCompositeOperation = 'lighter'
  ctx.drawImage(haloArt(), Math.round(x - r), Math.round(y - r), Math.round(r * 2), Math.round(r * 2))
  ctx.restore()
}

// ---------- Shadows on the cloth ----------

/**
 * Something that stands in the light, just as the valley draws it: a mob of src/world.ts can be handed over as it is.
 * `y` is the foot of the picture, so of somebody who hops it is above the `ground`.
 */
export interface LitBody extends Omit<Sprite, 'scale'> {
  scale?: number
  /** Where on the map it stands, or is over. `y` when left out. */
  ground?: number
  /** How it holds itself (`Pose` in src/play/kinlife.ts): a friend who sits throws the shadow of one who sits. */
  pose?: Posed
  /** A thing turned about its middle, in radians, as `drawLoose` turns it. */
  turn?: number
}
interface Posed {
  sy: number
  rot: number
  dx: number
}
const groundOf = (b: LitBody) => b.ground ?? b.y

/** A shadow on the cloth: `x` from its middle, `foot` and `tall` in pixels up from the ground, not cut to the cloth. */
export interface Shade {
  art: HTMLCanvasElement
  x: number
  foot: number
  tall: number
  /** How many times larger than the body. It also says how soft the edge is. */
  k: number
  flip?: boolean
  pose?: Posed
  turn?: number
  /** The width of its soft edge, when the caller has worked it out. `softEdge` of `k` when left out. */
  soft?: number
}

/** How wide the flame is, as it is drawn. It is what makes the edge of a shadow soft. */
export const FLAME_W = 3
/** The width of the soft edge of a shadow `k` times its body: none for a body at the cloth. */
export const softEdge = (k: number) => FLAME_W * Math.max(0, k - 1)

/** Nothing nearer the lamp than this throws a shadow: its picture would only be a smear. */
export const LAMP_CLEAR = 6
/** Similar triangles: the shadow a body throws from the lamp onto the cloth, or null when it is not between them. */
export function shadeOf(b: LitBody, lamp: Point, sheetAt: Point): Shade | null {
  const away = lamp.y - sheetAt.y,
    ground = groundOf(b),
    d = lamp.y - ground
  if (!(d >= LAMP_CLEAR) || !(d <= away)) return null
  const k = away / d,
    x = lamp.x + (b.x - lamp.x) * k - sheetAt.x,
    foot = FLAME_Z + (ground - b.y - FLAME_Z) * k,
    tall = b.art.height * (b.scale ?? 1) * k
  if (![x, foot, tall].every(Number.isFinite)) return null
  return { art: b.art, x, foot, tall, k, flip: b.flip, pose: b.pose, turn: b.turn }
}

/** The points of the flame that light the cloth, across and up, as shares of its width. */
const SPARKS = [
  [0, 0],
  [-0.5, 0.1],
  [0.5, -0.1],
  [-0.26, -0.42],
  [0.26, 0.42],
  [-0.24, 0.5],
  [0.24, -0.5],
] as const
/** What the shadow of a body looks like on warm cloth: the dusk that is left there, not black. */
const SHADE_INK = '#3b2a4e'
const SHADE_DEEP = 0.86

let mask: Ctx | undefined, one: Ctx | undefined, screen: Ctx | undefined, floor: Ctx | undefined
const wiped = (ctx: Ctx) => {
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.globalAlpha = 1
  ctx.globalCompositeOperation = 'source-over'
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height)
  return ctx
}

function stampShade(ctx: Ctx, s: Shade, dx: number, dz: number) {
  const h = Math.round(s.tall),
    w = Math.round((s.art.width * s.tall) / s.art.height),
    x = SHEET_FOOT.x + s.x + dx,
    // The foot of a body stands on the last row of its picture, so its shadow does too.
    y = Math.round(SHEET_FOOT.y + 1 - s.foot - dz),
    // However it is turned, it is no farther than this from its foot.
    far = w + h
  if (
    !(w >= 1 && h >= 1) ||
    !(Math.abs(x - SHEET_W / 2) < SHEET_W / 2 + far) ||
    !(y > -far && y - far < SHEET_H)
  )
    return
  ctx.save()
  // The left edge falls on a whole pixel, whichever way it faces.
  ctx.translate(Math.round(x - w / 2) + w / 2, y)
  if (s.pose) {
    ctx.translate(Math.round(s.pose.dx * s.k), 0)
    ctx.rotate(s.pose.rot)
    ctx.scale(1, s.pose.sy)
  }
  if (s.turn) {
    ctx.translate(0, -h / 2)
    ctx.rotate(s.turn)
    ctx.translate(0, h / 2)
  }
  if (s.flip) ctx.scale(-1, 1)
  ctx.drawImage(s.art, -w / 2, -h, w, h)
  ctx.restore()
}

/**
 * The shadows of all the bodies at once, in one dark colour, cut to the cloth: a picture the size of `sheetArt`, good
 * until the next call. Each spark of the flame throws its own hard shadow and the cloth adds them up, so the edge is as
 * soft as it should be, and two bodies that overlap are no darker than one.
 */
export function shadesArt(shades: readonly Shade[], sway = 0, wet = false): HTMLCanvasElement {
  mask = wiped((mask ??= sheet(SHEET_W, SHEET_H)))
  mask.imageSmoothingEnabled = false
  const blurred = shades.some((s) => (s.soft ?? softEdge(s.k)) >= 1),
    sparks = blurred ? SPARKS : SPARKS.slice(0, 1)
  for (const [across, up] of sparks) {
    one = wiped((one ??= sheet(SHEET_W, SHEET_H)))
    one.imageSmoothingEnabled = false
    for (const s of shades) {
      const soft = s.soft ?? softEdge(s.k)
      stampShade(one, s, -across * soft, -up * soft)
    }
    mask.globalCompositeOperation = 'lighter'
    mask.globalAlpha = 1 / sparks.length
    mask.drawImage(one.canvas, 0, 0)
  }
  mask.globalAlpha = 1
  mask.globalCompositeOperation = 'source-in'
  mask.fillStyle = SHADE_INK
  mask.fillRect(0, 0, SHEET_W, SHEET_H)
  mask.globalCompositeOperation = 'destination-in'
  mask.drawImage(clothArt(sway, wet), 0, 0)
  return mask.canvas
}

/** One shadow by itself, painted with the sheet's foot at (x, y). For several use `shadesArt`: they do not add up. */
export function drawShade(
  ctx: Ctx,
  s: Shade,
  x: number,
  y: number,
  sway = 0,
  wet = false,
  alpha = SHADE_DEEP,
) {
  ctx.save()
  ctx.globalAlpha *= alpha
  ctx.drawImage(shadesArt([s], sway, wet), Math.round(x) - SHEET_FOOT.x, Math.round(y) - SHEET_FOOT.y)
  ctx.restore()
}

const warm = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>()
/** The same picture as fire lights it. Kept for as long as the picture itself is. */
export function firelit(art: HTMLCanvasElement): HTMLCanvasElement {
  let out = warm.get(art)
  if (!out) {
    const ctx = sheet(art.width, art.height)
    ctx.drawImage(art, 0, 0)
    ctx.globalCompositeOperation = 'multiply'
    ctx.fillStyle = '#ffcf94'
    ctx.fillRect(0, 0, art.width, art.height)
    ctx.globalCompositeOperation = 'destination-in'
    ctx.drawImage(art, 0, 0)
    warm.set(art, (out = ctx.canvas))
  }
  return out
}

/** A body where the valley has drawn it, to the pixel, or its light would lie beside it. */
function stampBody(ctx: Ctx, b: LitBody, art = b.art) {
  const at = { x: b.x, y: b.y, art, scale: b.scale ?? 1, flip: b.flip, pad: b.pad }
  if (b.turn) {
    const w = Math.round(art.width * at.scale),
      h = Math.round(art.height * at.scale)
    ctx.save()
    ctx.translate(Math.round(b.x), Math.round(b.y) - h + Math.floor(h / 2))
    ctx.rotate(b.turn)
    if (b.flip) ctx.scale(-1, 1)
    ctx.drawImage(art, -Math.floor(w / 2), -Math.floor(h / 2), w, h)
    ctx.restore()
  } else if (b.pose) stampPosed(ctx, at, b.pose)
  else stamp(ctx, at)
}

/** How much of the lamp's light a body `d` from it catches on the side we see. */
export const catches = (d: number) => 0.95 / (1 + (Math.max(0, d) / 60) ** 2)

export interface Evening {
  /** The ground under the middle of the cloth, and under the lamp. */
  sheet: Point
  lamp: Point
  /** 0 by day to 1 at night: the same number that lights the panes of the cottage. */
  dark: number
  sway?: number
  wet?: boolean
  /** The flame's shape, 0 to 2, and how high it burns, 0 to 1. Leave both out and it burns still. */
  flame?: number
  burn?: number
  /** 0 to 1: how solid the cloth is. Less than 1 while somebody stands behind it (`behindSheet`), so they stay in sight. */
  cloth?: number
  /** Everybody and everything in the light, by their live pictures. They light up, and they throw the shadows. */
  bodies: readonly LitBody[]
}

/**
 * The whole evening, painted over the finished valley in world coordinates, after the tint of the hour. It only adds
 * light: the sheet, the lamp and the bodies have been drawn before, as they are by day.
 */
export function paintEvening(ctx: Ctx, e: Evening) {
  const share = (v: number | undefined, or: number) =>
      Number.isFinite(v) ? Math.max(0, Math.min(1, v!)) : or,
    dark = share(e.dark, 0)
  if (!(dark > 0.05)) return
  const burn = 0.9 + 0.1 * share(e.burn, 0.6),
    sway = e.sway ?? 0,
    wet = e.wet ?? false,
    lamp = { x: Math.round(e.lamp.x), y: Math.round(e.lamp.y) },
    at = { x: Math.round(e.sheet.x), y: Math.round(e.sheet.y) }

  // 1. Light on the grass, with a dark lane behind everybody who stands in it.
  const size = POOL_R * 2
  floor = wiped((floor ??= sheet(size, size)))
  floor.drawImage(poolArt(), 0, 0)
  floor.globalCompositeOperation = 'destination-out'
  floor.fillStyle = '#000'
  const ox = lamp.x - POOL_R,
    oy = lamp.y - POOL_R,
    lane = (points: Point[], alpha: number) => {
      floor!.globalAlpha = alpha
      floor!.beginPath()
      points.forEach((p, i) => (i ? floor!.lineTo(p.x - ox, p.y - oy) : floor!.moveTo(p.x - ox, p.y - oy)))
      floor!.closePath()
      floor!.fill()
    },
    beyond = (p: Point, far: number) => ({
      x: lamp.x + (p.x - lamp.x) * far,
      y: lamp.y + (p.y - lamp.y) * far,
    })
  for (const b of e.bodies) {
    const dx = b.x - lamp.x,
      dy = groundOf(b) - lamp.y,
      d = Math.hypot(dx, dy)
    if (!(d >= 5 && d <= POOL_R)) continue
    const lift = groundOf(b) - b.y,
      tall = b.art.height * (b.scale ?? 1) + lift,
      // Where a ray from the flame that passes at height `z` meets the ground, in times the way to the body. What is
      // lower than the flame has a shadow that ends. All others reach as far as the light does. The light goes under
      // whoever hops, and its shadow begins farther off, or nowhere.
      meets = (z: number) => (z < FLAME_Z - 1 ? FLAME_Z / (FLAME_Z - z) : Infinity),
      from = meets(Math.max(0, lift)),
      far = Math.min(meets(tall), (POOL_R * 1.5) / d),
      wide = Math.min(9, b.art.width * (b.scale ?? 1) * 0.3)
    if (from < far)
      for (const w of [1.25, 1, 0.7]) {
        const n = { x: (-dy / d) * wide * w, y: (dx / d) * wide * w },
          l = { x: b.x + n.x, y: groundOf(b) + n.y },
          r = { x: b.x - n.x, y: groundOf(b) - n.y }
        lane([beyond(l, from), beyond(l, far), beyond(r, far), beyond(r, from)], 0.42)
      }
  }
  // Behind the sheet no light falls on the grass.
  const [l, r] = [-1, 1].map((side) => ({ x: at.x + (side * CLOTH_W) / 2, y: at.y }))
  lane([l, beyond(l, 3), beyond(r, 3), r], 1)
  ctx.save()
  ctx.globalCompositeOperation = 'color-dodge'
  ctx.globalAlpha = dark * burn
  ctx.drawImage(floor.canvas, ox, oy)
  ctx.restore()

  // 2. The cloth, bright, with the shadows on it. Whoever stands in front of it stays in front of it.
  screen = wiped((screen ??= sheet(SHEET_W, SHEET_H)))
  screen.drawImage(litSheetArt(sway, wet), 0, 0)
  const shades = e.bodies.map((b) => shadeOf(b, lamp, at)).filter((s): s is Shade => !!s)
  if (shades.length) {
    screen.globalAlpha = SHADE_DEEP
    screen.drawImage(shadesArt(shades, sway, wet), 0, 0)
    screen.globalAlpha = 1
  }
  screen.globalCompositeOperation = 'destination-out'
  screen.translate(SHEET_FOOT.x - at.x, SHEET_FOOT.y - at.y)
  for (const b of e.bodies) if (groundOf(b) >= at.y) stampBody(screen, b)
  ctx.save()
  ctx.globalAlpha = dark * burn * share(e.cloth, 1)
  ctx.drawImage(screen.canvas, at.x - SHEET_FOOT.x, at.y - SHEET_FOOT.y)
  ctx.restore()

  // 3. Firelight on everybody the lamp shines on from our side.
  for (const b of e.bodies) {
    const y = groundOf(b)
    if (!(y <= lamp.y && y >= at.y)) continue
    ctx.save()
    ctx.globalAlpha = dark * burn * catches(Math.hypot(b.x - lamp.x, y - lamp.y)) * share(b.alpha, 1)
    stampBody(ctx, b, firelit(b.art))
    ctx.restore()
  }

  // 4. The lamp itself, and the air round the flame.
  screen = wiped(screen)
  screen.drawImage(lampArt(true, e.flame), 0, 0)
  screen.globalCompositeOperation = 'destination-out'
  screen.translate(LAMP_FOOT.x - lamp.x, LAMP_FOOT.y - lamp.y)
  for (const b of e.bodies) if (groundOf(b) > lamp.y) stampBody(screen, b)
  ctx.save()
  ctx.globalAlpha = dark
  ctx.drawImage(screen.canvas, lamp.x - LAMP_FOOT.x, lamp.y - LAMP_FOOT.y)
  ctx.restore()
  drawHalo(ctx, lamp.x, lamp.y - FLAME_Z, 30, 0.8 * dark * burn)
}
