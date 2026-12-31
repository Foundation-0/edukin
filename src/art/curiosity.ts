// Drawings for the Curious Valley: tells, the notice bubble, wonders, emergence reveals, wild creature
// idles, stirring signs and instruments lying in the world.
//
// Conventions (match src/world.ts): the canvas is in world units, one unit is one canvas pixel, and the
// caller has already translated by the camera. `x, y` is where a thing touches the ground unless the
// parameter says otherwise. `time` is seconds on the world clock (it only drives animation).
// Every function is pure drawing over (ctx, params, time): no game state, no Math.random. Jitter comes
// from a hash of the seed. Static sprites are cached; moving things are a few fillRects a frame.
import type { Id } from '../game'
import type { InstrumentId, SpecimenKind } from '../living/types'
import { creature } from './creatures'
import { painter, sheet, type Ctx } from './pixel'
import { stir } from '../stir'

// ---------- small tools ----------

const TAU = Math.PI * 2
const clamp01 = (x: number) => Math.min(1, Math.max(0, x))
const ease = (x: number) => x * x * (3 - 2 * x)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Progress of `p` inside the window [a, b], 0 to 1. */
const seg = (p: number, a: number, b: number) => clamp01((p - a) / (b - a))
const frac = (x: number) => x - Math.floor(x)

/** A stable number in [0, 1) from up to three integers. */
export function hash(a: number, b = 0, c = 0): number {
  let n = Math.imul(Math.floor(a), 374761393) ^ Math.imul(Math.floor(b), 668265263) ^ Math.imul(Math.floor(c), 1274126177)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

function box(ctx: Ctx, x: number, y: number, w: number, h: number, c: string, a = 1) {
  if (a <= 0) return
  const old = ctx.globalAlpha
  if (a !== 1) ctx.globalAlpha = old * a
  ctx.fillStyle = c
  ctx.fillRect(Math.round(x), Math.round(y), w, h)
  if (a !== 1) ctx.globalAlpha = old
}
function disc(ctx: Ctx, cx: number, cy: number, r: number, c: string, a = 1) {
  const ri = Math.max(0, Math.round(r))
  for (let j = -ri; j <= ri; j++) {
    const span = Math.round(Math.sqrt(Math.max(0, (ri + 0.3) ** 2 - j * j)))
    box(ctx, cx - span, cy + j, 1 + 2 * span, 1, c, a)
  }
}
function ringOf(ctx: Ctx, cx: number, cy: number, rx: number, ry: number, c: string, a = 1) {
  const n = Math.max(8, Math.ceil(TAU * Math.max(rx, ry)))
  for (let i = 0; i < n; i++) box(ctx, cx + Math.cos((i / n) * TAU) * rx, cy + Math.sin((i / n) * TAU) * ry, 1, 1, c, a)
}
function star4(ctx: Ctx, x: number, y: number, r: number, c: string, core = '#ffffff', a = 1) {
  const ri = Math.max(1, Math.round(r))
  for (let i = 1; i <= ri; i++) {
    const f = a * (1 - (i - 1) / (ri + 1))
    box(ctx, x - i, y, 1, 1, c, f)
    box(ctx, x + i, y, 1, 1, c, f)
    box(ctx, x, y - i, 1, 1, c, f)
    box(ctx, x, y + i, 1, 1, c, f)
  }
  box(ctx, x, y, 1, 1, core, a)
}

/** Paint a small cached sprite once. `paint` draws on an (w x h) sheet with the pen at the top left. */
const sprites = new Map<string, HTMLCanvasElement>()
function cached(key: string, w: number, h: number, paint: (ctx: Ctx, p: ReturnType<typeof painter>) => void) {
  let s = sprites.get(key)
  if (!s) {
    const ctx = sheet(w, h)
    paint(ctx, painter(ctx))
    s = ctx.canvas
    if (sprites.size > 200) sprites.clear()
    sprites.set(key, s)
  }
  return s
}
function blit(ctx: Ctx, art: HTMLCanvasElement, x: number, y: number, alpha = 1) {
  if (alpha <= 0) return
  const old = ctx.globalAlpha
  ctx.globalAlpha = old * alpha
  ctx.drawImage(art, Math.round(x), Math.round(y))
  ctx.globalAlpha = old
}

interface PutOptions {
  flip?: boolean
  dx?: number
  dy?: number
  sx?: number
  sy?: number
  rot?: number
  alpha?: number
  /** Turn about the feet (a tilt) or the middle of the body (a roll). */
  pivot?: 'foot' | 'mid'
}
/** The creature sprite stands with its feet at (x, y), like world.ts draws it. */
function putCreature(ctx: Ctx, id: Id, x: number, y: number, scale: number, o: PutOptions = {}) {
  const art = creature(id)
  const w = Math.max(1, Math.round(art.width * scale * (o.sx ?? 1)))
  const h = Math.max(1, Math.round(art.height * scale * (o.sy ?? 1)))
  const old = ctx.globalAlpha
  ctx.save()
  ctx.globalAlpha = old * (o.alpha ?? 1)
  ctx.translate(Math.round(x + (o.dx ?? 0)), Math.round(y + (o.dy ?? 0)))
  if (o.rot) {
    if (o.pivot === 'mid') {
      ctx.translate(0, -Math.round(h / 2))
      ctx.rotate(o.rot)
      ctx.translate(0, Math.round(h / 2))
    } else ctx.rotate(o.rot)
  }
  if (o.flip) ctx.scale(-1, 1)
  ctx.drawImage(art, -Math.floor(w / 2), -h, w, h)
  ctx.restore()
  return h
}
/** World scale of each creature (Horolune is drawn a little larger). */
export const creatureScale = (id: Id) => (id === 'luna' ? 1 : 0.78)

// ---------- 1. Tells for unexamined specimens ----------

export type TellKind = 'leaf' | 'pollen' | 'glint' | 'ripple' | 'spore' | 'creak'

/** Which tell fits which kind of specimen. */
export function tellKindFor(kind: SpecimenKind): TellKind {
  switch (kind) {
    case 'tree':
    case 'shrub':
      return 'leaf'
    case 'flower':
      return 'pollen'
    case 'rock':
      return 'glint'
    case 'water':
      return 'ripple'
    case 'fungus':
    case 'moss':
      return 'spore'
    default:
      return 'creak'
  }
}

/**
 * When a tell shows. Returns the phase (0 to 1) while it is on, null while it rests. Each specimen
 * (by seed) has its own rhythm, so they never pulse together: about 3.2 seconds on in every 8 to 12, long
 * enough for a child walking past to catch it.
 */
export function tellPhase(time: number, seed: number, window = 3.2): number | null {
  const period = 8 + hash(seed, 1) * 4
  const t = (time + hash(seed, 2) * period) % period
  return t < window ? t / window : null
}

export interface TellParams {
  kind: TellKind
  /** Canopy middle for a leaf, otherwise the middle of the specimen on the ground. */
  x: number
  y: number
  /** 0 to 1 within the tell, from tellPhase. Anything outside draws nothing. */
  phase: number
  seed: number
  /** Direction of the Sun, degrees clockwise from north, for the rock glint. */
  sunAzimuth?: number
  /** 0 to 1: how much direct sunlight reaches the rock. Under 0.35 it only has a dull sheen. */
  light?: number
  /** Half width of the specimen, how far out the glint sits. Default 8. */
  reach?: number
  /** How big to draw it: 2 draws every speck as a 2 by 2 block, twice as far out. Default 1. */
  size?: number
}

/**
 * A tell: a short burst of the specimen's own kind of life (falling leaves, pollen, a glint, a ripple,
 * spores, a creak and a bird), always crowned with a white twinkle so it never reads as the ordinary bees
 * and butterflies of the meadow.
 */
export function drawTell(ctx: Ctx, p: TellParams, time: number) {
  const ph = p.phase
  if (!(ph > 0 && ph < 1)) return
  const k = p.size ?? 1
  if (k !== 1) {
    ctx.save()
    ctx.translate(Math.round(p.x), Math.round(p.y))
    ctx.scale(k, k)
    drawTell(ctx, { ...p, x: 0, y: 0, size: 1, reach: (p.reach ?? 8) / k }, time)
    ctx.restore()
    return
  }
  const env = Math.sin(Math.PI * ph)
  const x = Math.round(p.x),
    y = Math.round(p.y)
  // The twinkle: a four-point star that swells and fades once, above the middle of the tell.
  const tw = Math.sin(Math.PI * clamp01((ph - 0.15) / 0.7))
  if (tw > 0) star4(ctx, x + (p.kind === 'glint' ? 0 : 1), y - (p.kind === 'leaf' ? 8 : 12), 1 + Math.round(tw * 2), '#fffbe0', '#fffef6', tw)
  switch (p.kind) {
    case 'leaf': {
      // Two leaves shake loose and drift down, and the canopy flickers where they left.
      for (let i = 0; i < 2; i++) {
        const lag = i * 0.18
        const u = clamp01((ph - lag) / (1 - lag))
        const lx = x + (i ? 5 : -4) + Math.sin(u * 9 + i * 2) * 3
        const ly = y + u * 15
        box(ctx, lx, ly, 2, 1, '#8bd459', env)
        box(ctx, lx + (i ? -1 : 2), ly + 1, 1, 1, '#43a454', env)
      }
      box(ctx, x - 6, y - 1, 1, 1, '#e3f694', env * 0.8)
      box(ctx, x + 6, y - 2, 1, 1, '#e3f694', env * 0.8)
      break
    }
    case 'pollen': {
      for (let i = 0; i < 6; i++) {
        const u = clamp01(ph * 1.1 - i * 0.04)
        box(ctx, x - 6 + hash(p.seed, i) * 12 + Math.sin(u * 7 + i) * 2, y - 3 - u * 14, 1, 1, i % 2 ? '#ffe27a' : '#fff5a1', env)
      }
      // A golden puff where the pollen lifted off (no bee: the meadow's own bees are not tells).
      if (ph < 0.4) disc(ctx, x, y - 3, 1 + ph * 6, '#ffe27a', (0.4 - ph) * 1.5)
      break
    }
    case 'glint': {
      const light = p.light ?? 1
      if (light < 0.35) {
        // Night or thick cloud: no sparkle, only a dull sheen that comes and goes.
        box(ctx, x - 3, y - 6, 5, 1, '#aab4cc', env * 0.45)
        box(ctx, x - 2, y - 5, 3, 1, '#c6cde0', env * 0.35)
        break
      }
      const az = ((p.sunAzimuth ?? 180) * Math.PI) / 180
      const dx = Math.sin(az),
        dy = -Math.cos(az) * 0.6
      const r = p.reach ?? 8
      const gx = Math.round(x + dx * r),
        gy = Math.round(y - 5 + dy * r)
      // A short streak from the rock toward the Sun, then a star flare at its end.
      for (let i = 1; i <= 3; i++) box(ctx, gx - dx * i * 1.5, gy - dy * i * 1.5, 1, 1, '#fff5a1', env * (1 - i * 0.25) * light)
      star4(ctx, gx, gy, 1 + Math.round(env * 2), '#fffbe0', '#ffffff', env * light)
      break
    }
    case 'ripple': {
      for (let i = 0; i < 3; i++) {
        const r = 1 + ph * 11 - i * 3
        if (r < 1) continue
        ringOf(ctx, x, y, r, r * 0.4, i === 0 ? '#e6fbff' : '#7ad9ec', (1 - ph) * (1 - i * 0.25))
      }
      break
    }
    case 'spore': {
      for (let i = 0; i < 9; i++) {
        const a = hash(p.seed, i) * TAU
        const rr = ph * (4 + hash(p.seed, i, 1) * 6)
        box(ctx, x + Math.cos(a) * rr, y - 4 - ph * 8 + Math.sin(a) * rr * 0.5, 1, 1, i % 3 ? '#e8dcc0' : '#c9b78f', 1 - ph)
      }
      if (ph < 0.25) box(ctx, x - 1, y - 5, 3, 2, '#f6ecd2', 1 - ph * 4)
      break
    }
    case 'creak': {
      // The structure shivers, two small creak marks, and a bird drops in, sits, then leaves.
      const shake = ph < 0.3 ? Math.round(Math.sin(ph * 80)) : 0
      box(ctx, x - 9 + shake, y - 6, 1, 3, '#f2ead2', env * 0.7)
      box(ctx, x - 11 + shake, y - 5, 1, 1, '#f2ead2', env * 0.5)
      box(ctx, x + 9 + shake, y - 6, 1, 3, '#f2ead2', env * 0.7)
      box(ctx, x + 11 + shake, y - 5, 1, 1, '#f2ead2', env * 0.5)
      const fly = ph < 0.5 ? ease(ph / 0.5) : ph > 0.85 ? ease((ph - 0.85) / 0.15) : -1
      let bx: number, by: number
      if (ph < 0.5) {
        bx = x + 3 + (1 - fly) * 22
        by = y - 6 - (1 - fly) * 20
      } else if (ph > 0.85) {
        bx = x + 3 - fly * 22
        by = y - 6 - fly * 20
      } else {
        bx = x + 3
        by = y - 6 - (Math.floor(time * 4) % 2 === 0 && ph < 0.7 ? 1 : 0)
      }
      songbird(ctx, bx, by, fly >= 0 && fly < 1 && !(ph > 0.5 && ph < 0.85), time)
      break
    }
  }
}

const rims = new WeakMap<HTMLCanvasElement, Map<number, HTMLCanvasElement>>()
/**
 * A two-pixel outline of light round a picture drawn at `scale`, made once per picture and size: a bright
 * inner line and a softer gold one outside it.
 */
function rimOf(art: HTMLCanvasElement, scale: number) {
  let bySize = rims.get(art)
  if (!bySize) rims.set(art, (bySize = new Map()))
  const key = Math.round(scale * 1000)
  let rim = bySize.get(key)
  if (rim) return rim
  const w = Math.max(1, Math.round(art.width * scale)),
    h = Math.max(1, Math.round(art.height * scale)),
    pad = 2,
    W = w + pad * 2,
    H = h + pad * 2
  const src = sheet(W, H)
  src.imageSmoothingEnabled = false
  src.drawImage(art, pad, pad, w, h)
  const a = src.getImageData(0, 0, W, H).data
  const out = sheet(W, H),
    img = out.createImageData(W, H),
    d = img.data
  const solid = (x: number, y: number) => x >= 0 && y >= 0 && x < W && y < H && a[(y * W + x) * 4 + 3] > 100
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      if (solid(x, y)) continue
      let near = 0
      for (let dy = -2; dy <= 2 && near < 1; dy++)
        for (let dx = -2; dx <= 2; dx++)
          if (solid(x + dx, y + dy)) {
            near = Math.max(Math.abs(dx), Math.abs(dy)) === 1 ? 1 : Math.max(near, 0.5)
            if (near === 1) break
          }
      if (!near) continue
      const i = (y * W + x) * 4
      d[i] = 255
      d[i + 1] = near === 1 ? 248 : 200
      d[i + 2] = near === 1 ? 168 : 64
      d[i + 3] = near === 1 ? 255 : 200
    }
  out.putImageData(img, 0, 0)
  rim = out.canvas
  if (bySize.size > 4) bySize.clear()
  bySize.set(key, rim)
  return rim
}
/** The lit outline of a picture at a size, by itself: two pixels wider than the picture all round. */
export const rimArt = (art: HTMLCanvasElement, scale: number) => rimOf(art, scale)
/**
 * Lights the outline of a specimen's own picture for a tell, the way a low Sun catches an edge. The picture
 * stands with its feet at (x, y) at `scale`, as world.ts stamps it; `alpha` 0 to 1 fades it in and out.
 */
export function drawRim(ctx: Ctx, art: HTMLCanvasElement, x: number, y: number, scale: number, alpha: number, flip = false) {
  if (alpha <= 0.02) return
  const rim = rimOf(art, scale),
    w = Math.round(art.width * scale),
    h = Math.round(art.height * scale)
  const old = ctx.globalAlpha
  ctx.save()
  ctx.globalAlpha = old * Math.min(1, alpha)
  ctx.translate(Math.round(x), Math.round(y))
  if (flip) ctx.scale(-1, 1)
  ctx.drawImage(rim, -Math.floor(w / 2) - 2, -h - 2)
  ctx.restore()
  ctx.globalAlpha = old
}

/** A small brown bird. Feet at (x, y). `flapping` swaps in raised wings. */
function songbird(ctx: Ctx, x: number, y: number, flapping: boolean, time: number) {
  const bx = Math.round(x),
    by = Math.round(y)
  box(ctx, bx - 2, by - 3, 5, 3, '#7a5a3c')
  box(ctx, bx - 1, by - 1, 3, 1, '#e8d4a8')
  box(ctx, bx + 2, by - 4, 2, 2, '#7a5a3c')
  box(ctx, bx + 3, by - 4, 1, 1, '#232038')
  box(ctx, bx + 4, by - 3, 1, 1, '#ffa34a')
  if (flapping) box(ctx, bx - 2, by - 5 - (Math.floor(time * 14) % 2), 3, 2, '#5a3d2c')
  else box(ctx, bx - 3, by - 3, 1, 2, '#5a3d2c')
}

// ---------- 2. The companion's notice bubble ----------

export type NoticeIcon = 'leaf' | 'stone' | 'drop' | 'sun' | 'spark' | 'star'

/** Which icon a companion shows for what it noticed. */
export function noticeIconFor(kind: SpecimenKind, opts: { night?: boolean; electric?: boolean } = {}): NoticeIcon {
  if (opts.electric) return 'spark'
  if (opts.night) return 'star'
  switch (kind) {
    case 'rock':
      return 'stone'
    case 'water':
      return 'drop'
    case 'structure':
      return 'sun'
    default:
      return 'leaf'
  }
}

const ICON_COLOURS: Record<string, string> = {
  d: '#236050',
  l: '#8bd459',
  m: '#43a454',
  s: '#91603f',
  g: '#3d3d55',
  b: '#9aa0b4',
  h: '#e9fbff',
  e: '#6b6f8a',
  o: '#203151',
  u: '#409cd4',
  y: '#ffda52',
  r: '#ffa34a',
  w: '#fff5a1',
}
const ICONS: Record<NoticeIcon, string[]> = {
  leaf: ['.....ddd.', '...ddllld', '..dllllmd', '.dlllllmd', '.dllllmd.', 'dlllmmd..', 'dlmmd....', 'sdd......', 's........'],
  stone: ['.........', '..ggggg..', '.gbhhbbg.', 'gbhhbbbbg', 'gbbbbbeeg', 'gbbbbeebg', '.geeeeeg.', '..ggggg..', '.........'],
  drop: ['....o....', '...ouo...', '...ouo...', '..ouuuo..', '.ouhuuuo.', '.ouhuuuo.', '.ouuuuuo.', '..ouuuo..', '...ooo...'],
  sun: ['....r....', '.r..r..r.', '..yyyyy..', '..yywyy..', 'rryyyyyrr', '..yyyyy..', '.r.yyy.r.', '....r....', '.........'],
  spark: ['.....yyy.', '....yyy..', '...yyy...', '..yyyyyy.', '.....yy..', '....yy...', '...yy....', '..y......', '.y.......'],
  star: ['....w....', '....w....', '...www...', 'wwwwhwwww', '..wwhww..', '...www...', '..ww.ww..', '..w...w..', '.........'],
}
const BUBBLE_W = 17,
  BUBBLE_H = 18

function noticeSprite(icon: NoticeIcon) {
  return cached('notice:' + icon, BUBBLE_W, BUBBLE_H, (ctx, p) => {
    const edge = '#344261',
      fill = '#fff7e0'
    // Rounded body 17 x 13, then two thought dots trailing down-left toward the companion.
    p.box(2, 0, 13, 13, edge)
    p.box(0, 2, 17, 9, edge)
    p.box(2, 1, 13, 11, fill)
    p.box(1, 2, 15, 9, fill)
    p.box(3, 12, 3, 1, edge)
    p.box(4, 13, 1, 1, fill)
    p.box(4, 14, 3, 2, edge)
    p.box(5, 14, 1, 1, fill)
    p.box(2, 16, 2, 2, edge)
    const rows = ICONS[icon]
    for (let j = 0; j < 9; j++)
      for (let i = 0; i < 9; i++) {
        const c = ICON_COLOURS[rows[j][i]]
        if (c) p.box(4 + i, 2 + j, 1, 1, c)
      }
    ctx.fillStyle = '#fff7e0'
  })
}

export interface NoticeParams {
  /** Above the companion's head, the middle of the bubble's tail end. */
  x: number
  y: number
  icon: NoticeIcon
  /** Seconds since the bubble appeared (it pops in over 0.25 s). */
  age: number
  /** Seconds the bubble stays before it should be dropped. Fades over its last 0.5 s. Default 3. */
  life?: number
  /** Size: 2 draws the bubble twice as big, for a child to spot from across the screen. Default 1. */
  scale?: number
}
/** The thought bubble. No text, an icon only. Returns false once its life is over. */
export function drawNotice(ctx: Ctx, p: NoticeParams, time: number): boolean {
  const life = p.life ?? 3
  if (p.age < 0 || p.age > life) return false
  const art = noticeSprite(p.icon)
  const pop = p.age < 0.25 ? ease(p.age / 0.25) : 1
  const fade = clamp01((life - p.age) / 0.5)
  const k = p.scale ?? 1
  const w = Math.max(1, Math.round(art.width * k * (0.4 + 0.6 * pop))),
    h = Math.max(1, Math.round(art.height * k * (0.4 + 0.6 * pop)))
  const bob = Math.round(Math.sin(time * 3) * k)
  const old = ctx.globalAlpha
  ctx.globalAlpha = old * fade
  ctx.drawImage(art, Math.round(p.x) - 3 - Math.floor(w / 3), Math.round(p.y) - h + bob, w, h)
  ctx.globalAlpha = old
  return true
}

// ---------- 3. Wonder drawings ----------

const RAINBOW = ['#e8443f', '#f2883a', '#f6d54a', '#59b85a', '#43a8d9', '#4a58b8', '#8a4fb4'] as const

export interface BowParams {
  /** Centre of the circle on screen. A rainbow's centre is the point opposite the Sun. */
  cx: number
  cy: number
  /** Screen pixels for one degree of sky. */
  pxPerDeg: number
  /** Screen y of the horizon: nothing is drawn below it. */
  horizonY: number
  strength: number
}
function bowSprite(r42: number, cy: number, horizon: number, band: number, secondary: boolean) {
  const key = `bow:${r42}:${Math.round(horizon - cy)}:${band}:${secondary ? 2 : 1}`
  const out = Math.ceil(r42 * (secondary ? 1.3 : 1.02)) + 2
  const below = Math.max(0, Math.round(horizon - cy))
  return {
    out,
    art: cached(key, out * 2 + 2, out + below + 2, (ctx, p) => {
      const ox = out + 1,
        oy = out + 1 // the circle's centre inside the sprite
      const cut = oy + below // the horizon row
      const ring = (inner: number, outer: number, colour: string) => {
        for (let x = -Math.ceil(outer); x <= Math.ceil(outer); x++) {
          const yo = outer * outer - x * x
          if (yo < 0) continue
          const yTop = -Math.sqrt(yo)
          const yi = inner * inner - x * x
          const yBot = yi > 0 ? -Math.sqrt(yi) : 0
          let a = oy + Math.round(yTop),
            b = oy + Math.round(yBot)
          b = Math.min(b, cut)
          if (b > a) p.box(ox + x, a, 1, b - a, colour)
        }
      }
      for (let i = 0; i < 7; i++) {
        // Red outside at 42 degrees, violet inside at about 40.
        const outer = r42 - (i * band) / 7,
          inner = r42 - ((i + 1) * band) / 7
        ring(inner, outer, RAINBOW[i])
      }
      if (secondary) {
        // The fainter second bow, 51 to 54 degrees, with the colours the other way round.
        const k = r42 / 42
        for (let i = 0; i < 7; i++) {
          const inner = (50.5 + i * 0.5) * k,
            outer = (51 + i * 0.5) * k
          ring(inner, outer, RAINBOW[i])
        }
      }
    }),
  }
}
/** A rainbow: 42 degrees across from the point opposite the Sun, red on the outside. */
export function drawRainbow(ctx: Ctx, p: BowParams, time: number) {
  if (p.strength <= 0) return
  const r42 = Math.round(42 * p.pxPerDeg)
  const band = Math.max(7, Math.round(2.2 * p.pxPerDeg))
  const second = p.strength > 0.6
  const { out, art } = bowSprite(r42, p.cy, p.horizonY, band, second)
  const shimmer = 0.92 + 0.08 * Math.sin(time * 0.8)
  const old = ctx.globalAlpha
  ctx.globalAlpha = old * 0.62 * p.strength * shimmer
  ctx.drawImage(art, Math.round(p.cx) - out - 1, Math.round(p.cy) - out - 1)
  ctx.globalAlpha = old
}

export interface HaloParams {
  /** The Moon's place on screen. */
  x: number
  y: number
  pxPerDeg: number
  strength: number
}
/** A ring 22 degrees from the Moon: reddish inside, white, bluish out. */
export function drawMoonHalo(ctx: Ctx, p: HaloParams, time: number) {
  if (p.strength <= 0) return
  const r = Math.max(6, Math.round(22 * p.pxPerDeg))
  const art = cached('halo:' + r, r * 2 + 8, r * 2 + 8, (c, pen) => {
    const o = r + 4
    for (let i = 0; i < 360; i++) {
      const a = (i / 360) * TAU
      const cs = Math.cos(a),
        sn = Math.sin(a)
      const px = (k: number, col: string) => pen.box(o + cs * (r + k), o + sn * (r + k), 1, 1, col)
      px(-1, '#e8b6a8') // red inside, where light bends least
      px(0, '#fff6e0')
      px(1, '#fff6e0')
      px(2, '#cfdcff')
    }
    c.fillStyle = '#fff'
  })
  const old = ctx.globalAlpha
  ctx.globalAlpha = old * 0.55 * p.strength * (0.92 + 0.08 * Math.sin(time * 0.6))
  ctx.drawImage(art, Math.round(p.x) - r - 4, Math.round(p.y) - r - 4)
  ctx.globalAlpha = old
}

export interface PatchParams {
  /** Top left of the patch on the ground, and its size. */
  x: number
  y: number
  w: number
  h: number
  seed: number
  strength: number
}

function puff(size: 0 | 1 | 2) {
  const rx = [14, 22, 32][size],
    ry = [3, 4, 5][size]
  return cached('puff:' + size, rx * 2 + 2, ry * 2 + 2, (c, p) => {
    for (let j = -ry; j <= ry; j++) {
      const span = Math.round(rx * Math.sqrt(1 - (j / (ry + 0.4)) ** 2))
      for (let i = -span; i <= span; i++) {
        // A loose dither so the edge is soft but still pixel art.
        const edge = Math.abs(i) / (span + 1)
        if (edge > 0.7 && (i + j) % 2 !== 0) continue
        if (edge > 0.9 && i % 2 !== 0) continue
        p.box(rx + i, ry + j, 1, 1, '#ffffff')
      }
    }
    c.fillStyle = '#fff'
  })
}
/** Mist drifting over a patch of water. */
export function drawMist(ctx: Ctx, p: PatchParams, time: number) {
  if (p.strength <= 0) return
  const n = Math.max(4, Math.min(22, Math.round((p.w * p.h) / 700) * (0.4 + 0.6 * p.strength)))
  const old = ctx.globalAlpha
  for (let i = 0; i < n; i++) {
    const size = (Math.floor(hash(p.seed, i, 3) * 3)) as 0 | 1 | 2
    const art = puff(size)
    const speed = 1.2 + hash(p.seed, i, 4) * 2
    const u = frac(hash(p.seed, i, 5) + (time * speed) / (p.w + 60))
    const x = p.x - 30 + u * (p.w + 60)
    const y = p.y + hash(p.seed, i, 6) * p.h + Math.sin(time * 0.3 + i) * 2
    const edge = Math.min(u, 1 - u) * 6 // thin out at the patch's ends
    ctx.globalAlpha = old * (0.1 + 0.17 * p.strength) * clamp01(edge) * (0.8 + 0.2 * Math.sin(time * 0.5 + i * 1.7))
    ctx.drawImage(art, Math.round(x - art.width / 2), Math.round(y - art.height / 2))
  }
  ctx.globalAlpha = old
}

export interface WebParams {
  /** The middle of the web. */
  x: number
  y: number
  seed: number
  strength: number
  /** Whether the Sun is up: beads sparkle only in light. */
  sunny?: boolean
}
function webSprite(variant: number) {
  return cached('web:' + variant, 21, 17, (c, p) => {
    const cx = 10,
      cy = 8
    const spokes = 6 + (variant % 3)
    const pts: [number, number][] = []
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * TAU + variant * 0.4
      const rx = 9 - (variant % 2),
        ry = 7
      p.line(cx, cy, cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, '#e9f1f4')
      for (const k of [0.4, 0.7, 1]) pts.push([Math.round(cx + Math.cos(a) * rx * k), Math.round(cy + Math.sin(a) * ry * k)])
    }
    for (const k of [0.4, 0.7]) {
      const ring = pts.filter((_, i) => i % 3 === (k === 0.4 ? 0 : 1))
      for (let i = 0; i < ring.length; i++) {
        const a = ring[i],
          b = ring[(i + 1) % ring.length]
        p.line(a[0], a[1], b[0], b[1], '#dfe9ef')
      }
    }
    for (const [x, y] of pts) p.box(x, y, 1, 1, '#bff3ff')
    c.fillStyle = '#fff'
  })
}
/** A spider web hung with dew beads that twinkle. */
export function drawDewWeb(ctx: Ctx, p: WebParams, time: number) {
  if (p.strength <= 0) return
  const art = webSprite(Math.floor(hash(p.seed) * 6))
  const x = Math.round(p.x) - 10,
    y = Math.round(p.y) - 8
  blit(ctx, art, x, y, 0.55 + 0.35 * p.strength)
  if (p.sunny === false) return
  const n = 3 + Math.round(2 * p.strength)
  for (let i = 0; i < n; i++) {
    const tw = frac(time * 0.5 + hash(p.seed, i, 7)),
      // A drop on the web flashes in its turn, and now and then on a note of the music (src/stir).
      lit = stir.glow('dew', Math.round(p.seed * 61 + i * 29), 0.85)
    if (tw > 0.18 && lit < 0.35) continue
    const a = hash(p.seed, i, 8) * TAU,
      r = 2 + hash(p.seed, i, 9) * 6
    star4(ctx, p.x + Math.cos(a) * r, p.y + Math.sin(a) * r * 0.8, 1 + (tw < 0.09 || lit > 0.7 ? 1 : 0), '#e9fbff', '#ffffff', p.strength)
  }
}

/** Rime on a patch of grass: white crystals and the odd feathery frost fern. */
export function drawHoarFrost(ctx: Ctx, p: PatchParams, time: number) {
  if (p.strength <= 0) return
  const cell = 3,
    cols = Math.ceil(p.w / cell),
    rows = Math.ceil(p.h / cell)
  const dens = 0.12 + 0.55 * p.strength
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const h = hash(p.seed, i, j)
      if (h > dens) continue
      const x = p.x + i * cell + (h * 977) % 2,
        y = p.y + j * cell + (h * 331) % 2
      const tone = h < dens * 0.35 ? '#ffffff' : h < dens * 0.7 ? '#e0f2fb' : '#b9dcf0'
      box(ctx, x, y, 1, 1, tone, 0.9)
      if (h < dens * 0.08) {
        // A little frost fern: a stem with side shoots.
        box(ctx, x, y - 1, 1, 3, '#f6fbff')
        box(ctx, x - 1, y, 1, 1, '#dff1fa')
        box(ctx, x + 1, y, 1, 1, '#dff1fa')
      }
    }
  const sparkles = 2 + Math.round(4 * p.strength)
  for (let i = 0; i < sparkles; i++) {
    const tw = frac(time * 0.4 + hash(p.seed, i, 40))
    if (tw < 0.1)
      star4(ctx, p.x + hash(p.seed, i, 41) * p.w, p.y + hash(p.seed, i, 42) * p.h, 1, '#e9fbff', '#ffffff', 0.9)
  }
}

export interface MeteorParams {
  /** The patch of sky they cross, in screen pixels. */
  x: number
  y: number
  w: number
  h: number
  seed: number
  strength: number
}
/** Meteors: bright streaks from one direction, more of them as the shower strengthens. */
export function drawMeteors(ctx: Ctx, p: MeteorParams, time: number) {
  if (p.strength <= 0) return
  const slot = 0.8,
    dur = 0.65
  const s0 = Math.floor(time / slot)
  for (let s = s0 - 1; s <= s0; s++) {
    if (hash(p.seed, s, 1) > 0.15 + 0.6 * p.strength) continue
    const u = (time - s * slot) / dur
    if (u < 0 || u > 1.5) continue
    // All the streaks fan out from one radiant up and to the left.
    const a = 0.45 + hash(p.seed, s, 2) * 0.5
    const dx = Math.cos(a),
      dy = Math.sin(a)
    const len = 44 + hash(p.seed, s, 3) * 50
    const sx = p.x + hash(p.seed, s, 4) * p.w * 0.7,
      sy = p.y + hash(p.seed, s, 5) * p.h * 0.55
    const head = Math.min(u, 1) * len
    const fadeAll = u > 1 ? 1 - (u - 1) * 2 : 1
    // A 2 px head, then a tail that thins from 2 px to 1 px and fades, bright enough to read at canvas scale.
    for (let i = 0; i < 26; i++) {
      const d = head - i * 2.2
      if (d < 0) break
      const col = i === 0 ? '#ffffff' : i < 5 ? '#f2fbff' : i < 12 ? '#bfdcff' : '#86a8e0'
      const size = i < 9 ? 2 : 1
      const alpha = Math.min(1, 1.2 - i / 28) * fadeAll
      if (i === 0) box(ctx, sx + dx * d - 1, sy + dy * d - 1, 4, 4, '#bfe0ff', 0.3 * fadeAll)
      box(ctx, Math.round(sx + dx * d), Math.round(sy + dy * d), size, size, col, alpha)
    }
  }
}

export interface RingParams {
  /** Middle of the ring on the ground. */
  x: number
  y: number
  /** Half width in pixels. The ring is drawn squashed to look flat on the ground. */
  r: number
  seed: number
  strength: number
}
function champignon(variant: number) {
  return cached('champ:' + variant, 7, 7, (c, p) => {
    const w = 5 - (variant % 2)
    const x0 = Math.floor((7 - w) / 2)
    p.box(3, 4, 1, 3, '#f4ead2')
    p.box(x0, 2, w, 2, '#d9b680')
    p.box(x0 + 1, 1, w - 2, 1, '#f0d9a8')
    p.box(x0 + 1, 3, w - 2, 1, '#b98f58')
    c.fillStyle = '#fff'
  })
}
/** Fairy ring champignons: a ring of tan mushrooms around a slightly greener band of grass. */
export function drawFairyRing(ctx: Ctx, p: RingParams, time: number) {
  if (p.strength <= 0) return
  const rx = p.r,
    ry = p.r * 0.42
  const n = 16
  // The grass is a deeper, lusher green in a band where the threads feed it, a little paler just inside,
  // and nothing else grows in the band: no flowers, only grass.
  const band = Math.max(3, Math.round(rx * 0.16)),
    ox = Math.ceil(rx + band),
    oy = Math.ceil(ry + band)
  const grass = cached(`ringgrass:${Math.round(rx)}:${p.seed}`, ox * 2 + 1, oy * 2 + 1, (_c, pen) => {
    for (let j = -oy; j <= oy; j++)
      for (let i = -ox; i <= ox; i++) {
        const across = (Math.hypot(i / rx, j / ry) - 1) * rx
        if (Math.abs(across) <= band / 2 + 0.5) pen.box(ox + i, oy + j, 1, 1, hash(p.seed, i + 99, j + 99) < 0.3 ? '#2f6a2a' : '#3b7a2f')
        else if (across < -band / 2 && across > -band * 1.6) pen.box(ox + i, oy + j, 1, 1, '#9fcf6359')
      }
  })
  blit(ctx, grass, p.x - ox, p.y - oy, 0.5 + 0.4 * clamp01(p.strength * 2))
  const shown = Math.max(1, Math.ceil(n * p.strength))
  const order: { i: number; y: number }[] = []
  for (let i = 0; i < n; i++) order.push({ i, y: Math.sin((i / n) * TAU) })
  order.sort((a, b) => a.y - b.y)
  for (const o of order) {
    // Mushrooms pop up in a scattered order as the strength grows.
    const rank = Math.floor(hash(p.seed, o.i, 9) * n)
    if (rank >= shown) continue
    const a = (o.i / n) * TAU + (hash(p.seed, o.i, 10) - 0.5) * 0.2
    const x = p.x + Math.cos(a) * rx,
      y = p.y + Math.sin(a) * ry
    const grow = clamp01(p.strength * 2 - rank / n * 0.5)
    const art = champignon(o.i % 2)
    if (grow < 1) {
      box(ctx, x - 1, y - 2, 3, 2, '#d9b680', grow)
    } else blit(ctx, art, x - 3, y - 6)
    box(ctx, x - 2, y, 5, 1, '#3d6b2e', 0.25)
  }
  void time
}

export interface PondLifeParams extends PatchParams {
  stage: 'spawn' | 'tadpoles'
  /** 0 early in the stage to 1 late (tadpoles grow back legs). */
  growth?: number
}
/** Frogspawn clumps floating in the shallows, or tadpoles wriggling through them. */
export function drawFrogLife(ctx: Ctx, p: PondLifeParams, time: number) {
  if (p.strength <= 0) return
  const n = 3 + Math.round(5 * p.strength)
  if (p.stage === 'spawn') {
    for (let k = 0; k < n; k++) {
      const cx = p.x + hash(p.seed, k, 1) * p.w,
        cy = p.y + hash(p.seed, k, 2) * p.h + Math.sin(time * 0.8 + k) * 0.6
      for (let e = 0; e < 9; e++) {
        const ex = cx + Math.round((hash(p.seed, k, 10 + e) - 0.5) * 8),
          ey = cy + Math.round((hash(p.seed, k, 30 + e) - 0.5) * 4)
        box(ctx, ex, ey, 3, 2, '#bfe9e3', 0.75)
        box(ctx, ex, ey, 3, 1, '#e9fff9', 0.5)
        box(ctx, ex + 1, ey, 1, 1, '#1d2a33')
      }
    }
    return
  }
  const g = p.growth ?? 0.5
  for (let k = 0; k < n * 2; k++) {
    const sway = Math.sin(time * 0.6 + hash(p.seed, k, 3) * TAU)
    const x = p.x + hash(p.seed, k, 1) * p.w * 0.7 + (0.15 + 0.15 * hash(p.seed, k, 4)) * p.w * (0.5 + 0.5 * sway)
    const y = p.y + hash(p.seed, k, 2) * p.h + Math.sin(time * 0.9 + k) * 1.2
    const tail = Math.round(Math.sin(time * 9 + k * 2))
    const dir = Math.cos(time * 0.6 + hash(p.seed, k, 3) * TAU) > 0 ? 1 : -1
    box(ctx, x, y, 2, 2, '#2b3326')
    box(ctx, x - dir * 1, y, 1, 1, '#2b3326')
    box(ctx, x - dir * 2, y + tail, 1, 1, '#3d4635')
    box(ctx, x - dir * 3, y + tail * 1, 1, 1, '#3d4635', 0.7)
    if (g > 0.6) box(ctx, x - dir * 1, y + 2, 1, 1, '#6e8a42') // hind legs
  }
}

export interface BranchParams {
  /** Left end of the branch and its length. */
  x: number
  y: number
  w: number
  seed: number
  strength: number
}
/** A branch with songbirds on it, singing in turn. */
export function drawDawnChorus(ctx: Ctx, p: BranchParams, time: number) {
  if (p.strength <= 0) return
  const rise = Math.round(p.w * 0.08)
  for (let i = 0; i <= p.w; i++) box(ctx, p.x + i, p.y - Math.round((i / p.w) * rise), 1, 2, '#5a3d2c')
  for (const t of [0.25, 0.6, 0.85]) box(ctx, p.x + p.w * t, p.y - 3 - Math.round(t * rise), 1, 3, '#5a3d2c')
  const birds = 1 + Math.floor(p.strength * 4)
  for (let i = 0; i < Math.min(birds, 5); i++) {
    const bx = p.x + 4 + (p.w - 8) * ((i + hash(p.seed, i) * 0.6) / Math.min(birds, 5))
    const by = p.y - Math.round(((bx - p.x) / p.w) * rise)
    const singing = Math.sin(time * 2.2 + hash(p.seed, i, 2) * TAU) > -0.2
    const hop = singing && Math.sin(time * 11 + i) > 0.8 ? 1 : 0
    const x = Math.round(bx),
      y = by - hop
    // Robin-like: brown back, orange breast, head thrown back when singing.
    box(ctx, x - 2, y - 3, 5, 3, '#8a5a3a')
    box(ctx, x, y - 2, 3, 2, '#e8793c')
    box(ctx, x + 2, y - 5 + (singing ? 0 : 1), 2, 2, '#8a5a3a')
    box(ctx, x + 3, y - 5 + (singing ? 0 : 1), 1, 1, '#232038')
    box(ctx, x - 3, y - 2, 1, 2, '#5a3d2c')
    if (singing) {
      box(ctx, x + 4, y - 6, 1, 1, '#ffa34a')
      const note = frac(time * 1.3 + i * 0.37)
      box(ctx, x + 5 + note * 4, y - 7 - note * 6, 1, 2, '#f2ead2', 1 - note)
      box(ctx, x + 6 + note * 4, y - 7 - note * 6, 1, 1, '#f2ead2', 1 - note)
    }
  }
}

/** Glow-worm lights low in the grass, each one pulsing at its own slow rate. */
export function drawGlowWorms(ctx: Ctx, p: PatchParams, time: number) {
  if (p.strength <= 0) return
  const n = 2 + Math.round(10 * p.strength)
  const oldOp = ctx.globalCompositeOperation
  ctx.globalCompositeOperation = 'lighter'
  for (let i = 0; i < n; i++) {
    const x = Math.round(p.x + hash(p.seed, i, 1) * p.w),
      y = Math.round(p.y + hash(p.seed, i, 2) * p.h)
    const s = Math.max(0, Math.sin(time * (0.9 + hash(p.seed, i, 3) * 0.8) + hash(p.seed, i, 4) * TAU))
    // Each brightens of its own accord, and a few of them on a note of the music (src/stir).
    const g = Math.min(1, s * s + 0.8 * stir.glow('flame', Math.round(p.seed * 131 + i * 17), 0.6))
    if (g < 0.05) continue
    box(ctx, x - 2, y, 5, 1, '#7be04a', 0.1 * g)
    box(ctx, x, y - 2, 1, 5, '#7be04a', 0.1 * g)
    box(ctx, x - 1, y - 1, 3, 3, '#7be04a', 0.3 * g)
    box(ctx, x, y, 1, 1, '#e4ffb0', 0.5 + 0.5 * g)
  }
  ctx.globalCompositeOperation = oldOp
}

export interface FlightParams {
  /** Flight box: top left and size. */
  x: number
  y: number
  w: number
  h: number
  seed: number
  strength: number
}
/** Swallows hawking insects: fast, low, swooping, with a forked tail. */
export function drawSwallows(ctx: Ctx, p: FlightParams, time: number) {
  if (p.strength <= 0) return
  const n = 1 + Math.round(4 * p.strength)
  for (let i = 0; i < n; i++) {
    const dir = hash(p.seed, i, 1) < 0.5 ? 1 : -1
    const speed = 0.045 + hash(p.seed, i, 2) * 0.03
    const u = frac(time * speed + hash(p.seed, i, 3))
    const x = Math.round(p.x + (dir > 0 ? u : 1 - u) * p.w)
    const swoop = Math.sin(u * TAU * 2 + hash(p.seed, i, 4) * TAU)
    const y = Math.round(p.y + p.h * (0.55 + 0.4 * swoop))
    const flap = Math.floor(time * 9 + i * 3) % 8 < 3
    const up = flap ? -2 : 0
    // Dark blue back and wings, pale belly, red throat, forked tail behind.
    box(ctx, x - dir * 2, y, 4, 2, '#1d2a44')
    box(ctx, x - dir * 1, y + 1, 3, 1, '#e9e2cf')
    box(ctx, x + dir * 2, y, 1, 1, '#c8483c')
    box(ctx, x - dir * 3, y - (flap ? 0 : 0), 1, 1, '#1d2a44')
    box(ctx, x - dir * 4, y - 1, 1, 1, '#1d2a44')
    box(ctx, x - dir * 4, y + 1, 1, 1, '#1d2a44')
    box(ctx, x - dir * 1, y - 1 + up, 2, 1, '#2a3a5c')
    box(ctx, x, y - 2 + up, 2, 1, '#2a3a5c')
    box(ctx, x - dir * 2, y - 1 + up, 1, 1, '#2a3a5c')
  }
}

/** A carpet of bluebells under the trees, swaying a little. */
export function drawBluebells(ctx: Ctx, p: PatchParams, time: number) {
  if (p.strength <= 0) return
  const cell = 4,
    cols = Math.ceil(p.w / cell),
    rows = Math.ceil(p.h / cell)
  const dens = 0.2 + 0.6 * p.strength
  // A faint violet haze under the flowers, thicker at the peak.
  for (let j = 0; j < rows; j += 2)
    for (let i = 0; i < cols; i += 2)
      if (hash(p.seed, i, j + 500) < dens) box(ctx, p.x + i * cell, p.y + j * cell + 1, cell * 2, 2, '#6c6cd8', 0.06 * p.strength)
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      const h = hash(p.seed, i, j)
      if (h > dens) continue
      const x = p.x + i * cell + Math.floor(hash(p.seed, i, j + 100) * 3),
        y = p.y + j * cell + Math.floor(hash(p.seed, i, j + 200) * 3)
      // A bell nods in its turn, and a few of them on a note of the tune (src/stir).
      const bend =
        Math.sin(time * 1.2 + h * 40) > 0.75 || stir.move('bloom', Math.round(p.seed * 97 + i * 131 + j), 0.7) > 0.4 ? 1 : 0
      box(ctx, x, y, 1, 3, '#3f7a3b')
      box(ctx, x - 1, y + 2, 1, 1, '#5aa04a')
      const head = h < dens * 0.4 ? '#6c6cd8' : h < dens * 0.75 ? '#5a54c4' : '#8c8cec'
      box(ctx, x + bend, y - 1, 2, 2, head)
      box(ctx, x + 1 + bend, y + 1, 1, 1, '#4a43a8')
    }
}

/** A mayfly swarm: males bobbing up and down in a loose cloud, wings catching the evening light. */
export function drawMayflies(ctx: Ctx, p: PatchParams, time: number) {
  if (p.strength <= 0) return
  const n = 8 + Math.round(28 * p.strength)
  for (let i = 0; i < n; i++) {
    const ph = hash(p.seed, i, 1)
    // Each rises with quick wing beats, then parachutes down slowly: a sawtooth.
    const saw = frac(time * (0.45 + hash(p.seed, i, 2) * 0.3) + ph)
    const lift = saw < 0.35 ? saw / 0.35 : 1 - (saw - 0.35) / 0.65
    const x = p.x + hash(p.seed, i, 3) * p.w + Math.sin(time * 0.7 + ph * TAU) * 6
    const y = p.y + p.h * (1 - lift) * 0.9 + hash(p.seed, i, 4) * p.h * 0.1
    box(ctx, x, y, 1, 1, '#f1ead2')
    box(ctx, x, y + 1, 1, 2, '#c9c1a6', 0.7)
    const flick = Math.floor(time * 20 + i) % 2
    box(ctx, x - 1, y - 1 + flick, 1, 1, '#ffffff', 0.75)
    box(ctx, x + 1, y - 1 + flick, 1, 1, '#ffffff', 0.75)
  }
}

// ---------- 4. Emergence reveals ----------

const trembling = (p: number) => Math.round(Math.sin(p * 90))

/**
 * Where a creature first shows itself. `progress` 0 to 1: the scene plays out and at 1 only the
 * creature is left, standing at (x, y) exactly as the world draws it. Position is where its feet land.
 *
 * pip    a leaf curls up and unfurls into Spriglet, pollen drifting up
 * stone  a geode splits, crystals catch the light, Shardle blinks out of it
 * dew    a drop climbs out of the river and rounds into Rillip
 * ember  heat shimmer gathers into a curl of warm air, Cindrift
 * volt   a spark runs down the oak's scar and shakes itself into Zipfinch
 * luna   a slow falling star rings like a bell and unfolds into Horolune
 */
export function drawReveal(ctx: Ctx, id: Id, x: number, y: number, progress: number) {
  const p = clamp01(progress)
  const sc = creatureScale(id)
  x = Math.round(x)
  y = Math.round(y)
  switch (id) {
    case 'pip': {
      const roll = ease(seg(p, 0.12, 0.45))
      const open = ease(seg(p, 0.45, 0.8))
      const gone = seg(p, 0.5, 0.72)
      if (gone < 1) {
        // The leaf lies flat, trembles, rolls into a tube standing on end, then lets go.
        const a = 1 - gone
        const w = Math.round(lerp(7, 2, roll)),
          len = Math.round(lerp(10, 15, roll))
        const lift = Math.round(roll * 5)
        const sh = p < 0.15 ? trembling(p) : 0
        box(ctx, x - w / 2 + sh, y - lift - len, w, len, '#43a454', a)
        box(ctx, x - w / 2 + sh, y - lift - len, Math.max(1, Math.round(w / 2)), len, '#8bd459', a)
        box(ctx, x + sh, y - lift - len + 1, 1, len - 2, '#236050', a)
        box(ctx, x - 1, y - lift, 3, 1, '#91603f', a)
      }
      if (p > 0.42)
        putCreature(ctx, id, x, y, sc, { sx: lerp(0.25, 1, open), sy: lerp(0.55, 1, open), alpha: ease(seg(p, 0.42, 0.7)) })
      // Pollen: a yellow cloud lifting off as it opens, thinning out by the end.
      for (let i = 0; i < 14; i++) {
        const start = 0.5 + hash(i, 1) * 0.2
        const u = seg(p, start, Math.min(1, start + 0.35))
        if (u <= 0 || u >= 1) continue
        const mx = x + (hash(i, 2) - 0.5) * 16 + Math.sin(u * 6 + i) * 3
        box(ctx, mx, y - 10 - u * 26, 1, 1, i % 3 ? '#ffe27a' : '#fff5a1', 1 - u)
      }
      break
    }
    case 'stone': {
      const split = ease(seg(p, 0.3, 0.55))
      const shake = p < 0.3 ? trembling(p) : 0
      const blink = seg(p, 0.55, 0.85)
      const cy = y - 7
      if (p < 0.9) {
        const fade = 1 - seg(p, 0.8, 0.9)
        // The inside: a cavity of crystals that shows as the halves part.
        if (split > 0) {
          const half = Math.round(split * 6)
          box(ctx, x - 5, cy - 4, 10, 8, '#574079', fade)
          const spikes = [-4, -2, 0, 2, 4]
          for (const sx of spikes) {
            const hgt = 3 + ((sx + 4) % 3)
            box(ctx, x + sx, cy - 4 + (4 - hgt), 1, hgt, '#bd83e4', fade)
            box(ctx, x + sx, cy - 4 + (4 - hgt), 1, 1, '#efd7ff', fade)
          }
          const tw = Math.floor(p * 40) % 3
          star4(ctx, x - 3 + tw * 3, cy - 4, 2, '#efd7ff', '#ffffff', fade * split)
          // Two halves slide apart and tip away.
          for (const side of [-1, 1]) {
            const hx = x + side * (3 + half)
            box(ctx, hx - 3, cy - 5 + Math.round(split * 2) * (side > 0 ? 1 : 0), 7, 9, '#7d746d', fade)
            box(ctx, hx - 3, cy - 5, 7, 1, '#a39b94', fade)
            box(ctx, hx - 3, cy + 3, 7, 1, '#4a4048', fade)
          }
        } else {
          disc(ctx, x + shake, cy, 7, '#7d746d')
          box(ctx, x - 3 + shake, cy - 6, 5, 1, '#a39b94')
          box(ctx, x - 5 + shake, cy + 5, 9, 1, '#4a4048')
          // The crack grows and glows.
          const k = seg(p, 0.05, 0.3)
          for (let j = 0; j < Math.round(k * 12); j++) box(ctx, x + shake + (j % 2 ? 1 : -1), cy - 6 + j, 1, 1, '#ffe27a')
        }
      }
      if (blink > 0) {
        // It blinks in: on, off, on, off, then stays.
        const on = blink >= 1 || Math.floor(blink * 5) % 2 === 0
        if (on) putCreature(ctx, id, x, y, sc, { alpha: blink >= 1 ? 1 : 0.85 })
      }
      if (p >= 0.9 && p < 1) star4(ctx, x + 6, y - 14, 2, '#efd7ff', '#ffffff', 1 - seg(p, 0.9, 1))
      break
    }
    case 'dew': {
      const climb = seg(p, 0, 0.5)
      const round = ease(seg(p, 0.5, 0.78))
      const real = ease(seg(p, 0.68, 0.95))
      // Ripples on the water where the drop left.
      for (let i = 0; i < 3; i++) {
        const u = frac(p * 3 - i * 0.2)
        if (p < 0.9) ringOf(ctx, x, y - 1, 2 + u * 9, (2 + u * 9) * 0.4, i ? '#7ad9ec' : '#e6fbff', (1 - u) * 0.8)
      }
      if (real < 1) {
        const a = 1 - real
        const dy = climb * 20 + round * 2
        const dx = Math.sin(climb * 8) * 1.5
        // A thin neck of water holds the drop to the river as it climbs.
        for (let j = 0; j < Math.round(dy); j += 1) box(ctx, x - 1 + (j % 3 === 0 ? 1 : 0), y - j, 2, 1, '#409cd4', a * 0.6 * (1 - climb))
        const r = lerp(2.5, 8, round)
        const cy = y - dy - r
        disc(ctx, x + dx, cy, r, '#409cd4', a)
        disc(ctx, x + dx, cy + 1, Math.max(0, r - 2), '#7ad9ec', a)
        box(ctx, x + dx - r / 2, cy - r / 2, 2, 2, '#c2fcf0', a)
        if (round < 0.3) box(ctx, x + dx, cy - r - 2, 1, 2, '#409cd4', a) // the pointed top
      }
      if (real > 0) putCreature(ctx, id, x, y, sc, { alpha: real, dy: Math.round((1 - real) * 3) })
      if (p > 0.45 && p < 0.65)
        for (let i = 0; i < 5; i++) box(ctx, x + (hash(i, 3) - 0.5) * 16, y - 4 - hash(i, 4) * 10 - (p - 0.45) * 20, 1, 1, '#c2fcf0', 1 - seg(p, 0.45, 0.65))
      break
    }
    case 'ember': {
      const gather = ease(seg(p, 0.05, 0.55))
      const sprite = ease(seg(p, 0.5, 0.85))
      // Wavering streaks of hot air rise at first, wide apart, then draw in to one place.
      if (p < 0.8) {
        const fade = 1 - seg(p, 0.55, 0.8)
        for (let i = 0; i < 7; i++) {
          const off = (i - 3) * 4 * (1 - gather)
          for (let j = 0; j < 30; j += 1) {
            const wx = Math.sin(j * 0.55 + p * 38 + i) * (2.2 - gather * 1.4)
            box(ctx, x + off + wx, y - 2 - j * (0.55 + gather * 0.15) - i % 2 * 3, 1, 1, i % 2 ? '#ffdf83' : '#ffd0a0', 0.2 * fade * (1 - j / 34))
          }
        }
        // A curl of warm air at the middle.
        const curl = seg(p, 0.3, 0.6)
        for (let k = 0; k < Math.round(curl * 24); k++) {
          const a = k * 0.5 + p * 12,
            rr = 2 + k * 0.35 * (1 - sprite)
          box(ctx, x + Math.cos(a) * rr, y - 12 + Math.sin(a) * rr * 0.8, 1, 1, k % 3 ? '#ffa34a' : '#ffdf83', fade)
        }
      }
      if (sprite > 0) {
        const oldOp = ctx.globalCompositeOperation
        ctx.globalCompositeOperation = 'lighter'
        disc(ctx, x, y - 10, 11, '#e85935', 0.12 * (1 - seg(p, 0.85, 1)) * sprite)
        ctx.globalCompositeOperation = oldOp
        putCreature(ctx, id, x, y, sc, { alpha: sprite, sy: lerp(0.9, 1, sprite) })
      }
      break
    }
    case 'volt': {
      const run = seg(p, 0, 0.45)
      const flash = seg(p, 0.45, 0.62)
      // The spark follows a jagged line down the scar.
      if (p < 0.62) {
        const top = y - 46
        const pts: [number, number][] = []
        for (let i = 0; i <= 8; i++) pts.push([x + (i === 0 || i === 8 ? 0 : (hash(i, 5) - 0.5) * 7), top + (i / 8) * 44])
        const head = run * 8
        for (let i = 0; i < 8; i++) {
          const a = pts[i],
            b = pts[i + 1]
          const k = clamp01(head - i)
          if (k <= 0) continue
          const age = Math.max(0, head - i - 1) / 8
          const col = k >= 1 && head - i > 1.2 ? '#ffda52' : '#fff5a1'
          const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) * k))
          for (let s = 0; s <= n; s++) {
            const f = (s / n) * k
            box(ctx, lerp(a[0], b[0], f), lerp(a[1], b[1], f), 1, 1, col, 1 - age * 0.8)
          }
        }
        if (run < 1) {
          const i = Math.min(7, Math.floor(head)),
            f = head - i
          star4(ctx, lerp(pts[i][0], pts[i + 1][0], clamp01(f)), lerp(pts[i][1], pts[i + 1][1], clamp01(f)), 2, '#fff5a1', '#ffffff')
        }
      }
      if (flash > 0 && flash < 1) {
        const oldOp = ctx.globalCompositeOperation
        ctx.globalCompositeOperation = 'lighter'
        disc(ctx, x, y - 8, 12 - Math.round(flash * 6), '#fff5a1', 0.5 * (1 - flash))
        ctx.globalCompositeOperation = oldOp
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * TAU
          box(ctx, x + Math.cos(a) * flash * 14, y - 8 + Math.sin(a) * flash * 10, 1, 1, '#ffda52', 1 - flash)
        }
      }
      if (p >= 0.5) {
        const pop = seg(p, 0.5, 0.7)
        const ruffle = p > 0.7 && p < 0.92 ? trembling(p * 3) : 0
        const s = pop < 1 ? lerp(0.5, 1.12, ease(pop)) : p < 0.78 ? 1.06 : 1
        putCreature(ctx, id, x, y, sc, { sx: s, sy: s, dx: ruffle, alpha: clamp01(pop * 2) })
      }
      break
    }
    case 'luna': {
      const fall = seg(p, 0, 0.55)
      const unfold = ease(seg(p, 0.58, 0.9))
      const land = y - 16
      if (p < 0.6) {
        // Slow: it eases in, drifts, and settles. The trail is a fading line of light behind it.
        const e = 1 - (1 - fall) * (1 - fall)
        const sx = x + 14 * (1 - e),
          sy = land - 70 * (1 - e)
        for (let i = 0; i < 18; i++) {
          const d = i * 2.2
          box(ctx, sx + d * 0.25, sy - d, 1, 1, i < 4 ? '#ded2ff' : '#a989e2', (1 - i / 18) * 0.8 * (1 - seg(p, 0.5, 0.6)))
        }
        star4(ctx, sx, sy, 3, '#ded2ff', '#ffffff', 1 - seg(p, 0.5, 0.6))
      }
      // It rings like a bell: two rings spread over the ground.
      for (let r = 0; r < 2; r++) {
        const u = seg(p, 0.55 + r * 0.1, 0.98)
        if (u > 0 && u < 1) ringOf(ctx, x, y - 3, 3 + u * 22, (3 + u * 22) * 0.4, r ? '#a989e2' : '#ded2ff', (1 - u) * 0.9)
      }
      if (unfold > 0) putCreature(ctx, id, x, y, sc, { sx: lerp(0.3, 1, unfold), sy: lerp(0.55, 1, unfold), alpha: unfold })
      if (p > 0.75 && p < 1)
        for (let i = 0; i < 5; i++) {
          const a = hash(i, 8) * TAU
          const u = seg(p, 0.75, 1)
          star4(ctx, x + Math.cos(a) * (8 + u * 12), y - 14 + Math.sin(a) * (8 + u * 10), 1, '#ded2ff', '#ffffff', (1 - u) * (0.6 + 0.4 * Math.sin(p * 50 + i)))
        }
      break
    }
    default:
      putCreature(ctx, id, x, y, sc, { alpha: ease(p) })
  }
}

// ---------- 5. Wild creature idles ----------

export interface IdleParams {
  /** Feet. */
  x: number
  y: number
  /** 0 night to 1 full day, from the sky's light. Only Horolune cares. */
  daylight?: number
  /** Whether the Sun shines on this spot (Cindrift basks, Spriglet sits). */
  sunny?: boolean
  /** 0 to 1: how near a storm is (Zipfinch ruffles faster as the pressure falls). */
  stormy?: number
  flip?: boolean
  /** Makes each wild one's rhythm its own. */
  seed?: number
}
/**
 * A wild creature doing what its species does when no one is looking, from the creature bible:
 * Spriglet sniffs and sits in the Sun, Cindrift basks tilted on warm ground, Rillip hops and splashes,
 * Zipfinch perches and ruffles, Shardle sits for ages and now and then rolls, Horolune hovers, faint
 * by day. Returns the y of the top of its head so a bubble can sit above it.
 */
export function drawIdle(ctx: Ctx, id: Id, p: IdleParams, time: number): number {
  const sc = creatureScale(id)
  const tt = time + (p.seed ?? 0) * 1.73
  const o: PutOptions = { flip: p.flip }
  const breathe = 1 + 0.025 * Math.sin(tt * 2)
  const blink = tt % 4.3 < 0.12 ? 0.94 : 1 // a quick squash is the blink
  o.sy = breathe * blink
  switch (id) {
    case 'pip': {
      const c = tt % 8
      if (!p.sunny && c >= 3 && c < 6) {
        // Sniffing: nose down and up three times, once a second.
        const nod = Math.max(0, Math.sin((c - 3) * TAU))
        o.rot = (p.flip ? -1 : 1) * 0.09 * nod
        o.dy = nod > 0.5 ? 1 : 0
      }
      break
    }
    case 'ember': {
      if (p.sunny) {
        // Basking: sprawled and tilted, slow deep breaths.
        o.rot = -0.14 * (p.flip ? -1 : 1)
        o.dy = 1
        o.sy = 0.96 + 0.03 * Math.sin(tt * 0.9)
      } else o.dx = Math.round(Math.sin(tt * 0.7))
      break
    }
    case 'dew': {
      const c = tt % 3.4
      const hop = c < 0.6 ? Math.sin((c / 0.6) * Math.PI) * 4 : 0
      o.dy = -Math.round(hop)
      if (c >= 0.6 && c < 1.6) {
        const u = (c - 0.6) / 1
        ringOf(ctx, p.x, p.y, 2 + u * 9, (2 + u * 9) * 0.4, '#c2fcf0', (1 - u) * 0.8)
        ringOf(ctx, p.x, p.y, 1 + u * 5, (1 + u * 5) * 0.4, '#7ad9ec', (1 - u) * 0.8)
        o.sy = u < 0.15 ? 0.92 : 1 // squashes on landing
      }
      break
    }
    case 'volt': {
      const every = 7 - 5 * clamp01(p.stormy ?? 0)
      const c = tt % every
      if (c < 0.5) {
        o.dx = Math.round(Math.sin(c * 70))
        o.sx = 1.06
      }
      o.dy = Math.round(Math.sin(tt * 0.8) * 0.6)
      break
    }
    case 'stone': {
      const c = tt % 14
      if (c < 1.6) {
        const u = c / 1.6
        const dir = Math.floor(tt / 14) % 2 ? -1 : 1
        o.dx = dir * ease(u) * 8
        o.rot = dir * u * TAU
        o.pivot = 'mid'
      }
      break
    }
    case 'luna': {
      const day = clamp01(p.daylight ?? 0)
      // Fully there at night, a faint ghost by day.
      o.alpha = 0.22 + 0.78 * (1 - day)
      o.dy = Math.round(-3 + Math.sin(tt * 1.4) * 2)
      if (day < 0.5) star4(ctx, p.x + Math.sin(tt * 0.9) * 9, p.y - 22 - Math.cos(tt * 0.7) * 4, 1, '#ded2ff', '#ffffff', (0.5 - day) * (0.5 + 0.5 * Math.sin(tt * 3)))
      break
    }
  }
  const h = putCreature(ctx, id, p.x, p.y, sc, o)
  return Math.round(p.y + (o.dy ?? 0) - h)
}

// ---------- 6. Stirring signs ----------

export interface SignParams {
  x: number
  y: number
  /** Degrees the wind blows from (the leaf turns to face it). */
  windFrom?: number
  /** Unit direction of upstream on the map. The river here runs south, so upstream is north: {0, -1}. */
  upstream?: { x: number; y: number }
}
/**
 * The sign each species leaves while it is stirring:
 * pip a leaf that turns against the wind; stone a pebble that clinks by itself; dew a ripple running
 * upstream; ember heat shimmer over warm ground; volt a compass needle that wobbles; luna a moving star.
 */
export function drawSign(ctx: Ctx, id: Id, p: SignParams, time: number) {
  const x = Math.round(p.x),
    y = Math.round(p.y)
  switch (id) {
    case 'pip': {
      const from = ((p.windFrom ?? 225) * Math.PI) / 180
      // The leaf's tip points toward where the wind comes from; grass around it leans the other way.
      const wob = Math.sin(time * 1.3) * 0.25
      const a = from + wob
      const tx = Math.sin(a),
        ty = -Math.cos(a) * 0.6
      for (let i = 0; i < 3; i++) {
        const gx = x - 6 + i * 6,
          lean = Math.round(-tx * 2 + Math.sin(time * 3 + i) * 0.6)
        box(ctx, gx, y - 1, 1, 2, '#43a454')
        box(ctx, gx + lean, y - 3, 1, 2, '#8bd459')
      }
      box(ctx, x, y - 2, 1, 2, '#91603f') // the stem it stands on
      for (let k = -4; k <= 5; k++) {
        const w = k < 0 ? 1 + (k + 4) * 0.5 : 2.5 - k * 0.45
        const lx = x + tx * k,
          ly = y - 5 + ty * k
        box(ctx, lx, ly, 1, 1, '#8bd459')
        if (w > 1.2) box(ctx, lx - (tx > 0 ? 0 : 0), ly + 1, 1, 1, '#43a454')
      }
      box(ctx, x + tx * 6, y - 5 + ty * 6, 1, 1, '#e3f694')
      break
    }
    case 'stone': {
      const c = time % 3.2
      const hop = c < 0.18 ? 1 : 0
      box(ctx, x - 2, y - 2 - hop, 5, 3, '#8f94ab')
      box(ctx, x - 1, y - 3 - hop, 3, 1, '#b9bdd1')
      box(ctx, x - 2, y, 5, 1, '#5d607a')
      if (c < 0.5) {
        // clink: two small bright ticks and a little ring
        const u = c / 0.5
        star4(ctx, x + 4, y - 6, 1 + (u < 0.5 ? 1 : 0), '#efd7ff', '#ffffff', 1 - u)
        box(ctx, x - 5, y - 5, 1, 1, '#efd7ff', 1 - u)
        box(ctx, x + 7, y - 3, 1, 1, '#efd7ff', 1 - u)
      }
      break
    }
    case 'dew': {
      const up = p.upstream ?? { x: 0, y: -1 }
      // V-shaped ripples travel against the current, one after another.
      for (let i = 0; i < 3; i++) {
        const u = frac(time * 0.45 + i / 3)
        const d = u * 22 - 4
        const cx = x + up.x * d,
          cy = y + up.y * d * 0.55
        const a = Math.sin(Math.PI * u)
        for (let k = -3; k <= 3; k++) {
          const px = cx + (up.y !== 0 ? k : -up.x * Math.abs(k)) * 1.0
          const py = cy + (up.y !== 0 ? -up.y * -Math.abs(k) * 0.5 : k * 0.5)
          box(ctx, px, py, 1, 1, k === 0 ? '#e6fbff' : '#7ad9ec', a * 0.85)
        }
      }
      break
    }
    case 'ember': {
      // Heat shimmer: wavy pale streaks over the rock, the kind you see over a road in summer.
      for (let i = 0; i < 4; i++) {
        for (let j = 0; j < 18; j++) {
          const wx = Math.sin(j * 0.6 + time * 3 + i * 1.7) * 1.6
          box(ctx, x - 7 + i * 5 + wx, y - 8 - j, 1, 1, i % 2 ? '#fff0d0' : '#ffdfb0', 0.28 * (1 - j / 20))
        }
      }
      break
    }
    case 'volt': {
      // A pocket compass whose needle should point north but shivers and swings.
      const bezel = cached('sign-compass', 13, 13, (c, pen) => {
        pen.oval(6, 6, 5, 5, '#6b5a3a')
        pen.oval(6, 6, 4, 4, '#fff7e8')
        pen.box(6, 0, 1, 1, '#c8483c')
        c.fillStyle = '#fff'
      })
      blit(ctx, bezel, x - 6, y - 8)
      const swing = Math.sin(time * 9) * 0.9 + Math.sin(time * 3.7) * 0.7
      const cx = x,
        cy = y - 2
      for (let k = 1; k <= 4; k++) {
        box(ctx, cx + Math.sin(swing) * k, cy - Math.cos(swing) * k, 1, 1, '#c8483c')
        box(ctx, cx - Math.sin(swing) * k, cy + Math.cos(swing) * k, 1, 1, '#2f3447')
      }
      box(ctx, cx, cy, 1, 1, '#ffda52')
      if (Math.sin(time * 5) > 0.9) box(ctx, x + 6, y - 9, 1, 2, '#ffda52')
      break
    }
    case 'luna': {
      // A star that is not on the chart: it glints, then drifts slowly across.
      const u = frac(time * 0.05)
      const sx = x + (u - 0.5) * 36,
        sy = y - 4 - Math.sin(u * Math.PI) * 5
      for (let i = 1; i <= 7; i++) box(ctx, sx - i * 1.2, sy + i * 0.3, 1, 1, '#a989e2', 0.5 * (1 - i / 8))
      star4(ctx, sx, sy, 2 + (Math.sin(time * 6) > 0.6 ? 1 : 0), '#ded2ff', '#ffffff', 0.9)
      break
    }
  }
}

// ---------- 7. Instruments waiting to be found ----------

const INSTRUMENT_DRAW: Record<InstrumentId, (c: Ctx, p: ReturnType<typeof painter>) => void> = {
  stick: (_c, p) => {
    p.line(2, 12, 14, 4, '#c89455', 2)
    for (let i = 0; i < 5; i++) p.box(4 + i * 2, 11 - i * 1.3 + 0, 1, 1, '#5a3d2c')
    p.oval(4, 11, 3, 3, '#ffd23f')
    p.oval(4, 11, 1, 1, '#7a4a24')
  },
  lens: (_c, p) => {
    p.line(10, 10, 14, 14, '#5a3d2c', 2)
    p.oval(7, 7, 5, 5, '#5a3d2c')
    p.oval(7, 7, 4, 4, '#bff3ff')
    p.box(5, 5, 2, 1, '#ffffff')
  },
  thermometer: (_c, p) => {
    p.line(3, 13, 13, 4, '#e9f4f8', 2)
    p.line(7, 10, 13, 4, '#e04040', 1)
    p.oval(3, 13, 2, 2, '#e04040')
    p.box(10, 6, 1, 1, '#5d607a')
  },
  stopwatch: (_c, p) => {
    p.oval(6, 9, 5, 5, '#8d96a8')
    p.oval(6, 9, 4, 4, '#fff7e8')
    p.box(5, 4, 3, 1, '#cfd4de')
    p.box(6, 5, 1, 1, '#8d96a8')
    p.line(6, 9, 6, 6, '#c8483c')
    p.line(6, 9, 8, 9, '#2f3447')
    p.oval(13, 12, 2, 1, '#c89a62') // the cork float
    p.box(12, 11, 2, 1, '#e0b983')
  },
  compass: (_c, p) => {
    p.oval(8, 8, 6, 6, '#c8a24a')
    p.oval(8, 8, 5, 5, '#fff7e8')
    p.line(8, 8, 8, 4, '#c8483c')
    p.line(8, 8, 8, 12, '#2f3447')
    p.box(8, 8, 1, 1, '#ffda52')
  },
  borer: (_c, p) => {
    p.line(1, 3, 6, 3, '#91603f', 2)
    p.line(3, 3, 3, 4, '#91603f', 2)
    p.line(4, 5, 14, 14, '#9aa4b2', 2)
    for (let i = 0; i < 4; i++) p.box(6 + i * 2, 7 + i * 2, 1, 1, '#5d607a')
  },
  scratch: (_c, p) => {
    p.box(2, 7, 10, 6, '#8d96a8')
    p.box(2, 7, 10, 1, '#cfd4de')
    p.box(2, 12, 10, 1, '#5d607a')
    p.box(3, 5, 8, 2, '#a7adbb')
    p.oval(13, 11, 2, 2, '#d9824a')
    p.line(1, 14, 10, 14, '#5d607a')
  },
  dropper: (_c, p) => {
    p.box(5, 6, 6, 8, '#7a4a24')
    p.box(6, 7, 1, 5, '#b9783f')
    p.box(6, 4, 4, 2, '#f4f4f4')
    p.box(7, 1, 2, 3, '#2f3447')
    p.box(5, 14, 6, 1, '#4a2f18')
  },
  tally: (_c, p) => {
    p.box(3, 5, 10, 9, '#a7adbb')
    p.box(3, 5, 10, 1, '#d6dae6')
    p.box(5, 7, 6, 3, '#2f3447')
    p.box(6, 8, 1, 1, '#7be04a')
    p.box(7, 8, 2, 1, '#7be04a')
    p.oval(8, 12, 2, 1, '#c8483c')
  },
  almanac: (_c, p) => {
    p.box(3, 3, 10, 11, '#365395')
    p.box(3, 3, 1, 11, '#203151')
    p.box(12, 4, 1, 9, '#f4ead2')
    p.box(7, 6, 3, 3, '#ffda52')
    p.box(8, 5, 1, 5, '#ffda52')
    p.box(6, 7, 5, 1, '#ffda52')
  },
  lantern: (_c, p) => {
    p.box(5, 3, 6, 1, '#3b3b4a')
    p.box(6, 1, 4, 2, '#3b3b4a')
    p.box(4, 4, 8, 9, '#3b3b4a')
    p.box(5, 5, 6, 7, '#ffd37a')
    p.box(7, 8, 2, 3, '#ffa34a')
    p.box(4, 13, 8, 1, '#3b3b4a')
  },
  net: (_c, p) => {
    p.line(2, 14, 9, 7, '#91603f', 2)
    p.oval(11, 5, 4, 4, '#5a3d2c')
    p.oval(11, 5, 3, 3, '#9fd0a8')
    p.line(8, 5, 14, 5, '#5aa06a')
    p.line(11, 2, 11, 8, '#5aa06a')
  },
}
function instrumentSprite(id: InstrumentId) {
  return cached('tool:' + id, 17, 16, (c, p) => {
    p.oval(8, 14, 6, 1, '#00000033')
    INSTRUMENT_DRAW[id](c, p)
  })
}
/** An instrument lying in the world. Feet (x, y) is the middle of its underside. A soft glint says "pick me up". */
export function drawInstrument(ctx: Ctx, id: InstrumentId, p: { x: number; y: number }, time: number) {
  const art = instrumentSprite(id)
  const x = Math.round(p.x) - 8,
    y = Math.round(p.y) - 14
  blit(ctx, art, x, y)
  const seed = id.length * 7 + id.charCodeAt(0)
  if (id === 'lantern') {
    const oldOp = ctx.globalCompositeOperation
    ctx.globalCompositeOperation = 'lighter'
    const f = 0.5 + 0.5 * Math.sin(time * 7 + seed)
    disc(ctx, x + 8, y + 8, 6, '#ffa34a', 0.05 + 0.05 * f)
    ctx.globalCompositeOperation = oldOp
  }
  const c = frac(time / 3.6 + hash(seed) )
  if (c < 0.16) {
    const u = Math.sin((c / 0.16) * Math.PI)
    star4(ctx, x + 12, y + 3, 1 + Math.round(u * 2), '#fffbe0', '#ffffff', u)
  }
}
