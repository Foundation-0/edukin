/**
 * The kin: bodies that move by themselves in the real valley, drawn new for every heading and every moment.
 *
 *   const k = newKin('volt', 'young', 7)
 *   stepKin(k, dt, intent, sense)       // each frame; runs in fixed steps of 1/60 s
 *   const p = paintKin(k)               // draw p.image at (round(x) - p.ox, round(y) - p.oy)
 *
 * No clock, no unseeded chance: the same wishes and the same air give the same film. `kinPixels` needs no page.
 */
import { CP, DT, SP, clamp } from './math'
import { makeKin, stepOnce } from './body'
import { FAMILIES, type KinId } from './families'
import { Paper } from './paper'
import { calmSense, type KinSense } from './sense'
import type { Act, Intent, Kin, Mood, Pixels, ShadowPicture, Stage } from './types'

export { FAMILIES, type KinId } from './families'
export { intentOf } from './intent'
export { STAGES } from './types'
export type { Act, Family, Intent, Kin, Mood, Pixels, Stage } from './types'
export { calmSense, senseOf, type KinSense } from './sense'
export { BED_WORDS, ROOM, bedOf, layBed, slipNow, type BedKind, type StoneBed, type StoneOwn } from './beds'

export function newKin(id: KinId, stage: Stage, seed: number, own?: unknown, at?: Partial<Intent>, sense: KinSense = calmSense()): Kin {
  const family = FAMILIES[id]
  if (!family) throw new Error(`No such kin: ${id}`)
  return makeKin(id, stage, seed, family.design(stage, seed, own), sense, at)
}

/** Moves it on. What is less than a step is kept for the next time; a long wait is not made up for. */
export function stepKin(k: Kin, dt: number, intent: Intent, sense: KinSense) {
  k.intent = intent
  k.sense = sense
  // Between two calls a few game minutes go by at most. More, and the child has slept or waited.
  const gone = Math.abs(sense.minute - k.minute)
  k.minute = sense.minute
  if (gone > JUMP) catchUp(k, gone)
  k.over = Math.min(k.over + dt, DT * 4)
  while (k.over >= DT - 1e-7) {
    k.over -= DT
    stepOnce(k)
  }
}

/** Game minutes between two calls that count as a jump of the clock, and the longest that a body remembers. */
const JUMP = 6
const MEMORY = 360
/**
 * The clock has jumped. All that runs on game minutes in a body (warmth, drying, wilting) lives through what it missed,
 * in the air that there is now, so that it does not go on telling of last night.
 */
function catchUp(k: Kin, gone: number) {
  const { step } = k.design
  if (!step) return
  const { sense, intent } = k
  const n = 24
  const fast: KinSense = { ...sense, rate: (Math.min(gone, MEMORY) * 60) / n }
  k.sense = fast
  // Standing in place. Moving air and leaps are of the moment and not of the hours.
  k.intent = { ...intent, vx: 0, vy: 0, still: false }
  for (let i = 0; i < n; i++) step(k, fast)
  // What is eased from day to day is there at once, as with less motion.
  k.sense = { ...sense, rate: 0 }
  k.intent = { ...intent, still: true }
  step(k, k.sense)
  k.sense = sense
  k.intent = intent
}

const MOUTHS = ['smile', 'open', 'flat', 'o', 'chew']

interface Shown {
  pic: Pixels
  px: Uint32Array
  glow: Uint32Array
  /** What the last picture was made of besides the drawing. */
  wade: number
  sun: number
  late: boolean
  /** When the shadow was made; in which turn the picture on the canvas was painted, and where. */
  dark0: number
  t: number
  x: number
  y: number
  /** From where to where the last picture reached in each row. */
  from: Int16Array
  to: Int16Array
  bits?: Uint8Array
  canvas?: Canvas
  light?: Canvas
  dark?: Canvas
  put: number
  /** The box of the picture that is on the canvas. */
  box: [number, number, number, number]
  image?: ImageData
  bright?: ImageData
}
type Canvas = HTMLCanvasElement
const shown = new WeakMap<Kin, Shown>()

/** The picture as numbers. The same object each time; `n` tells whether it changed. `force` paints it anew. */
export function kinPixels(k: Kin, force = false): Pixels {
  const paper = (k.paper ??= new Paper(k.design.pal))
  let s = shown.get(k)
  if (!s) {
    const px = new Uint32Array(paper.n)
    s = { px, glow: new Uint32Array(paper.n), wade: 0, sun: -1, late: false, dark0: -9, t: -9, x: 0, y: 0, put: -1, from: new Int16Array(paper.h), to: new Int16Array(paper.h), box: [paper.w, paper.h, 0, 0], pic: { w: paper.w, h: paper.h, ox: paper.ox, oy: paper.oy, px, n: 0 } }
    shown.set(k, s)
  }
  const lift = Math.round(k.h)
  s.pic.oy = paper.oy + lift
  const y0 = paper.y0
  const y1 = paper.y1
  const { from, to } = s
  from.set(paper.from)
  to.set(paper.to)
  paper.begin()
  k.design.draw(paper, k)
  // The face is drawn by hand, on top of the shapes. All that it shows is told here, for every kin.
  paper.key(k.blink > 0.02 ? -1 : Math.round(clamp(k.open.x, 0, 1) * 40))
  paper.key(k.gazeX * 3 + k.gazeY)
  paper.key((k.face.glad ? 8 : 0) + MOUTHS.indexOf(k.face.mouth))
  const level = Math.round(Math.max(0, k.wade - (k.h - k.z)) * 2) / 2
  const done = paper.finish(force)
  let news = false
  if (done || level !== s.wade) {
    s.wade = level
    news = words(paper, s, y0, y1, level)
    if (news) s.pic.n++
  }
  // Where its shadow falls: away from the Sun, as long as the thing is high over the tangent of the Sun's height.
  const { sun } = k.sense
  const lit = sun.lit > 0.05 && sun.height > 2 && !level
  const long = lit ? Math.min(3, 1 / Math.tan((sun.height * Math.PI) / 180)) : 0
  const away = ((sun.bearing + 180) * Math.PI) / 180
  const kx = Math.round(Math.sin(away) * long * 32) / 32
  const ky = Math.round(-Math.cos(away) * long * 32) / 32
  const at = level ? -7 : kx * 1000 + ky * 7 + lift * 0.37
  // The shadow is made anew for every second picture only: it is one step late then, which nobody sees.
  const due = news || s.late
  s.late = news && !s.late && s.pic.shadow !== undefined && at === s.sun && !force && k.t - s.dark0 < DT * 2.5
  if ((due && !s.late) || at !== s.sun) {
    s.sun = at
    s.dark0 = k.t
    s.pic.shadow = level ? undefined : shadowOf(paper, s, k, kx, ky, lift)
    k.shadowAt = s.pic.shadow
    if (!news) s.pic.n++
  }
  return s.pic
}

/** Colour numbers to words; what stands in water is seen through it, with a bright line where it goes in. True if a pixel changed. */
function words(p: Paper, s: Shown, y0: number, y1: number, level: number): boolean {
  const { w, col, depth, pal, oy } = p
  const { px, glow: gl } = s
  const lut = pal.words
  const glow = pal.glow
  let shines = false
  let news = false
  for (let y = Math.min(y0, p.y0), end = Math.max(y1, p.y1); y < end; y++)
    // What this picture has in the row, or the last one had.
    for (let i = y * w + Math.min(s.from[y], p.from[y]), e = y * w + Math.max(s.to[y], p.to[y]); i < e; i++) {
      const c = col[i]
      let v = lut[c]
      let g = 0
      if (c && level && -(y - oy + 0.5) * CP + depth[i] * SP < level) v = -(y - oy + 0.5) * CP + depth[i] * SP > level - 1.1 ? 0xfff2f4c9 : through(v)
      else if (glow[c]) {
        shines = true
        g = ((v & 0xffffff) | (Math.round(glow[c] * 255) << 24)) >>> 0
      }
      if (px[i] !== v) {
        px[i] = v
        news = true
      }
      gl[i] = g
    }
  s.pic.glow = shines ? gl : undefined
  return news
}
const through = (c: number) => {
  // Seen through river water: 0.45 of itself, the rest #2f8fd0.
  const r = (c & 255) * 0.45 + 0x2f * 0.55
  const g = ((c >> 8) & 255) * 0.45 + 0x8f * 0.55
  const b = ((c >> 16) & 255) * 0.45 + 0xd0 * 0.55
  return ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0
}

const SW = 336
const SH = 336
/** A piece of shadow with fewer pixels than this, apart from the rest, is only dirt on the ground. */
const SPECK = 26
const heap = new Int32Array(SW * SH)
/**
 * Thin things high over the ground (a thread, the tip of an ear, whiskers) throw no shadow with an edge: the light of the
 * sky fills it. So what is thinner than two pixels goes, and so does every small piece that lies apart.
 */
function tidy(bits: Uint8Array, box: number[]) {
  const [x0, y0, x1, y1] = box
  for (let y = y0; y < y1; y++)
    for (let i = y * SW + x0, e = y * SW + x1; i < e; i++) {
      if (!bits[i]) continue
      const l = bits[i - 1] > 0
      const r = bits[i + 1] > 0
      const u = bits[i - SW] > 0
      const d = bits[i + SW] > 0
      // It stays (2) if it is in some square of four.
      if ((l && ((u && bits[i - SW - 1]) || (d && bits[i + SW - 1]))) || (r && ((u && bits[i - SW + 1]) || (d && bits[i + SW + 1])))) bits[i] = 2
    }
  box[0] = box[1] = SW
  box[2] = box[3] = 0
  for (let y = y0; y < y1; y++)
    for (let x = x0, i = y * SW + x0; x < x1; x++, i++) {
      if (bits[i] === 1) bits[i] = 0
      if (bits[i] !== 2) continue
      // All that hangs together with it.
      let n = 1
      heap[0] = i
      bits[i] = 3
      for (let q = 0; q < n; q++) for (const w of ROUND) if (bits[heap[q] + w] === 2) {
        bits[heap[q] + w] = 3
        heap[n++] = heap[q] + w
      }
      for (let q = 0; q < n; q++) {
        const j = heap[q]
        if (n < SPECK) {
          bits[j] = 0
          continue
        }
        const v = (j / SW) | 0
        const h = j - v * SW
        if (h < box[0]) box[0] = h
        if (h >= box[2]) box[2] = h + 1
        if (v < box[1]) box[1] = v
        if (v >= box[3]) box[3] = v + 1
      }
    }
}
const ROUND = [-1, 1, -SW, SW]
/** The colour of the shadow picture. The game lays its own light over it; what counts is where it is. */
const DARK = 0xff3c3214
function shadowOf(p: Paper, s: Shown, k: Kin, kx: number, ky: number, lift: number): ShadowPicture {
  const bits = (s.bits ??= new Uint8Array(SW * SH))
  const was = k.shadowAt
  if (was) for (let y = 0; y < was.h; y++) bits.fill(0, (y + SH / 2 - was.oy) * SW + SW / 2 - was.ox, (y + SH / 2 - was.oy) * SW + SW / 2 - was.ox + was.w)
  const box = [SW, SH, 0, 0]
  p.shadow(bits, SW, SH, SW / 2, SH / 2, 0, 0, lift, box, true)
  // Under the middle of its body the ground is always a little darker, or it would hover. Under a leap that patch stays,
  // the smaller the higher it is: it says over which spot it flies, and where it will come down.
  if (lift < 100) {
    const r = clamp(k.design.size.w * 0.3, 7, 14) * (1 - lift / 130)
    const b = r * SP
    for (let y = Math.ceil(-b); y <= b; y++) {
      const a = Math.round(r * Math.sqrt(Math.max(0, 1 - (y * y) / (b * b))))
      bits.fill(1, (y + SH / 2) * SW + SW / 2 - a, (y + SH / 2) * SW + SW / 2 + a)
      if (SW / 2 - a < box[0]) box[0] = SW / 2 - a
      if (SW / 2 + a > box[2]) box[2] = SW / 2 + a
      if (y + SH / 2 < box[1]) box[1] = y + SH / 2
      if (y + SH / 2 >= box[3]) box[3] = y + SH / 2 + 1
    }
  }
  if (kx || ky) p.shadow(bits, SW, SH, SW / 2, SH / 2, kx, ky, lift, box)
  tidy(bits, box)
  const [x0, y0, x1, y1] = box
  if (x1 <= x0) return { w: 1, h: 1, px: new Uint32Array(1), ox: 0, oy: 0 }
  const w = x1 - x0
  const h = y1 - y0
  const px = was && was.px.length >= w * h ? was.px : new Uint32Array(w * h + 256)
  for (let y = 0, i = 0; y < h; y++) for (let b = (y + y0) * SW + x0, e = b + w; b < e; b++) px[i++] = bits[b] ? DARK : 0
  return { w, h, px, ox: SW / 2 - x0, oy: SH / 2 - y0 }
}

export interface Painted {
  image: HTMLCanvasElement
  /** The pixel of the picture that is laid on the ground point of the kin (round its x and y). */
  ox: number
  oy: number
  /** What shines by itself, to be laid over the night. Drawn at the same place. */
  glow?: HTMLCanvasElement
  /** Its shadow on the ground, to be laid before the picture and tinted as all shadows are. */
  shadow?: { image: HTMLCanvasElement; ox: number; oy: number }
  /** The same as numbers, for `onKin`. */
  pixels: Pixels
}
const canvas = (w: number, h: number): Canvas => {
  // Without a page (a worker) it is a canvas that is drawn in the same way; only `toDataURL` is missing.
  if (typeof document === 'undefined') return new OffscreenCanvas(w, h) as unknown as Canvas
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
const pen = (c: Canvas) => c.getContext('2d', { willReadFrequently: true }) as CanvasRenderingContext2D
const data = (px: Uint32Array, w: number, h: number) => new ImageData(new Uint8ClampedArray(px.buffer as ArrayBuffer, px.byteOffset, w * h * 4), w, h)
const put = (c: Canvas, px: Uint32Array, w: number, h: number) => pen(c).putImageData(data(px, w, h), 0, 0)

/**
 * The picture on a canvas of its own, painted again only when a pixel of it changed.
 *
 * `every` 2 is for a slow machine: it is painted at every second step at most, and in between it stays where it stood,
 * so that its feet do not slip. `every` 0 lets each choose for itself, and suits all but the one the child looks at: at
 * every second step while it moves about, at every third while it stands, sits or sleeps.
 */
export function paintKin(k: Kin, every = 1): Painted {
  if (every < 1) every = k.speed > 6 || k.air || k.act === 'glad' || k.act === 'shake' ? 2 : 3
  const x = Math.round(k.x)
  const y = Math.round(k.y)
  const had = shown.get(k)
  // Each has its own turn, by its seed, so that not all are painted in the same frame.
  const turn = Math.floor((Math.round(k.t / DT) + k.seed) / every)
  const wait = every > 1 && had?.canvas !== undefined && turn === had.t
  const p = wait ? had.pic : kinPixels(k)
  const s = shown.get(k)!
  if (!wait) {
    s.t = turn
    s.x = x
    s.y = y
  }
  s.canvas ??= canvas(p.w, p.h)
  if (s.put !== p.n) {
    s.put = p.n
    // Only the box that this picture or the last one covers.
    const { x0, y0, x1, y1 } = k.paper!
    const [a, b, c, d] = s.box
    const x = Math.min(a, x0)
    const y = Math.min(b, y0)
    const w = Math.max(c, x1) - x
    const h = Math.max(d, y1) - y
    s.box = [x0, y0, x1, y1]
    pen(s.canvas).putImageData((s.image ??= data(p.px, p.w, p.h)), 0, 0, x, y, w, h)
    // Also when it has just stopped shining, or its last light would stay on the canvas.
    if (p.glow || s.light) pen((s.light ??= canvas(p.w, p.h))).putImageData((s.bright ??= data(s.glow, p.w, p.h)), 0, 0, x, y, w, h)
    if (p.shadow) {
      const { w, h, px } = p.shadow
      // It only ever grows: a canvas that changes its size is a new one each time.
      if (!s.dark || s.dark.width < w || s.dark.height < h) s.dark = canvas(Math.max(w + 12, s.dark?.width ?? 0), Math.max(h + 12, s.dark?.height ?? 0))
      else pen(s.dark).clearRect(0, 0, s.dark.width, s.dark.height)
      put(s.dark, px, w, h)
    }
  }
  return {
    image: s.canvas, ox: p.ox + x - s.x, oy: p.oy + y - s.y, pixels: p,
    ...(p.glow ? { glow: s.light } : {}),
    ...(p.shadow ? { shadow: { image: s.dark!, ox: p.shadow.ox + x - s.x, oy: p.shadow.oy + y - s.y } } : {}),
  }
}

export interface KinSize {
  w: number
  h: number
  /** Where to touch it, from its feet: a box a little larger than the picture. */
  tap: { x: number; y: number; w: number; h: number }
  /** How high over its feet its name goes, px (less than 0: up). */
  name: number
}
/** How big it stands, calm. World px. */
export function kinSize(id: KinId, stage: Stage): KinSize {
  const { w, h } = sizeOf(id, stage)
  // A finger is about 8 mm wide: the young ones get a little more room.
  const pad = Math.max(3, Math.round((44 - Math.min(w, h)) / 4))
  return { w, h, tap: { x: -Math.ceil(w / 2) - pad, y: -h - pad, w: w + pad * 2, h: h + pad * 2 }, name: -h - 4 }
}
const sizes = new Map<string, { w: number; h: number }>()
const sizeOf = (id: KinId, stage: Stage) => {
  const key = `${id}:${stage}`
  let s = sizes.get(key)
  if (!s) sizes.set(key, (s = FAMILIES[id].design(stage, 1).size))
  return s
}

/**
 * Whether the point (from the ground point of the kin, world px) is on its picture, or within `slack` of it. `p` is the
 * kin itself, its numbers, or what `paintKin` and `stillKin` gave.
 */
export function onKin(p: Kin | Pixels | Painted, x: number, y: number, slack = 0): boolean {
  const pic = 'px' in p ? p : 'pixels' in p ? p.pixels : (shown.get(p)?.pic ?? kinPixels(p))
  const at = 'pixels' in p ? p : pic
  const cx = Math.floor(x) + at.ox
  const cy = Math.floor(y) + at.oy
  const r = Math.ceil(slack)
  for (let j = Math.max(0, cy - r); j <= Math.min(pic.h - 1, cy + r); j++)
    for (let i = Math.max(0, cx - r); i <= Math.min(pic.w - 1, cx + r); i++)
      if (pic.px[j * pic.w + i] && (i - cx) ** 2 + (j - cy) ** 2 <= slack * slack + 0.01) return true
  return false
}

export interface StillWish {
  /** 0 east, PI/2 to the viewer. A portrait looks a little to the left. */
  heading?: number
  face?: Mood
  act?: Act
  /** Whole times larger. */
  scale?: number
  sense?: KinSense
  own?: unknown
  seed?: number
}
/** A calm portrait, cut close: numbers, for pages, icons and battles. */
export function stillPixels(id: KinId, stage: Stage, o: StillWish = {}): Pixels {
  const sense = o.sense ?? calmSense()
  const at: Intent = { x: 0, y: 0, vx: 0, vy: 0, facing: o.heading ?? Math.PI * 0.72, act: o.act ?? 'stand', mood: o.face ?? 'open', still: true }
  const k = newKin(id, stage, o.seed ?? 1, o.own, at, sense)
  for (let i = 0; i < 100; i++) stepKin(k, DT, at, sense)
  k.blink = 0
  const p = kinPixels(k, true)
  const paper = k.paper!
  const n = Math.max(1, Math.round(o.scale ?? 1))
  // The box of the paper is a little too large at times. A portrait is cut at its last pixel.
  let { x0, y0, x1, y1 } = paper
  const any = (a: number, b: number, c: number, d: number) => {
    for (let y = b; y < d; y++) for (let x = a; x < c; x++) if (p.px[y * p.w + x]) return true
    return false
  }
  while (x0 < x1 && !any(x0, y0, x0 + 1, y1)) x0++
  while (x0 < x1 && !any(x1 - 1, y0, x1, y1)) x1--
  while (y0 < y1 && !any(x0, y0, x1, y0 + 1)) y0++
  while (y0 < y1 && !any(x0, y1 - 1, x1, y1)) y1--
  const w = x1 - x0
  const h = y1 - y0
  const cut = (from: Uint32Array) => {
    const px = new Uint32Array(w * n * h * n)
    for (let y = 0; y < h * n; y++) for (let x = 0; x < w * n; x++) px[y * w * n + x] = from[(((y / n) | 0) + y0) * p.w + ((x / n) | 0) + x0]
    return px
  }
  return { w: w * n, h: h * n, ox: (p.ox - x0) * n, oy: (p.oy - y0) * n, px: cut(p.px), ...(p.glow ? { glow: cut(p.glow) } : {}), n: 1 }
}
/** Portraits that were painted already, the one used longest ago first. */
const portraits = new Map<string, Painted>()
const KEEP = 96
const named = new WeakMap<object, number>()
let names = 0
const nameOf = (o: unknown): string => {
  if (typeof o !== 'object' || o === null) return String(o)
  let n = named.get(o)
  if (!n) named.set(o, (n = ++names))
  return `#${n}`
}
/**
 * The same on a canvas. It is kept: asking again with the same wishes costs nothing, so it may be asked for in every
 * frame. `own` and `sense` count as the same only if they are the same object. Do not draw on it.
 *
 * Mind the feet: the picture goes on a few rows under the ground point (toes, a tail). Draw it at `y - oy`, and not at
 * `y - image.height` as `creature()` was.
 */
export function stillKin(id: KinId, stage: Stage, o: StillWish = {}): Painted {
  const key = [id, stage, o.heading, o.face, o.act, o.scale, o.seed, nameOf(o.sense), nameOf(o.own)].join('|')
  const had = portraits.get(key)
  if (had) {
    portraits.delete(key)
    portraits.set(key, had)
    return had
  }
  const p = stillPixels(id, stage, o)
  const image = canvas(p.w, p.h)
  put(image, p.px, p.w, p.h)
  let glow: Canvas | undefined
  if (p.glow) put((glow = canvas(p.w, p.h)), p.glow, p.w, p.h)
  const out: Painted = { image, ox: p.ox, oy: p.oy, pixels: p, ...(glow ? { glow } : {}) }
  portraits.set(key, out)
  if (portraits.size > KEEP) portraits.delete(portraits.keys().next().value!)
  return out
}
