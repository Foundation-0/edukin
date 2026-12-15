/**
 * How the valley answers the music: the small things the world draws for it. See docs/stir.md.
 *
 * Nothing here keeps time of its own. Each function is called while the valley is being drawn and asks `stir` what
 * the notes of the last moment have picked out: a few leaves in this crown, a few blades in view, a few glints.
 * What it draws is small on purpose (a pixel or two, for a third of a second) and scattered, so the valley seems to
 * breathe and nobody can say why.
 */
import { gustAt, type Breeze } from '../play/wind'
import { chance, scatter, stir } from './index'

type Ctx = CanvasRenderingContext2D

/** The light there is to catch. */
export interface Light {
  /** The Sun is up in a sky clear enough to throw shadows. */
  sunny: boolean
  /** 0 by day to 1 at night. */
  dark: number
  /** Moonlight, 0 to 1: the lit share of a Moon that is up in a clear sky. */
  moon: number
}

const ink = (c: string) => stir.ink(c)

export interface View {
  x: number
  y: number
  w: number
  h: number
}

// ---------- a ring that runs outward when something is answered ----------

interface Wave {
  x: number
  y: number
  at: number
  /** World units it runs before it is spent, and how many it covers a second. */
  reach: number
  speed: number
}
const waves: Wave[] = []
/** World units either side of the front that feel it. */
const FRONT = 26

/** Sets a ring running outward from a spot. Things it passes stir as it goes by. */
export function wave(x: number, y: number, reach = 300, speed = 250) {
  waves.push({ x, y, at: stir.now(), reach, speed })
  if (waves.length > 6) waves.shift()
}

/** How strongly a ring is passing a spot just now, 0 to 1. */
export function waveAt(x: number, y: number): number {
  if (!waves.length || stir.still()) return 0
  const now = stir.now()
  let most = 0
  for (const w of waves) {
    const r = (now - w.at) * w.speed
    if (r > w.reach || r < 0) continue
    const d = Math.hypot(x - w.x, y - w.y),
      k = (1 - Math.abs(d - r) / FRONT) * (1 - r / w.reach) ** 0.7
    if (k > most) most = k
  }
  return most
}

/** How far each kind of happening sends its ring, and how fast. Others send none. */
const RINGS: Record<string, [reach: number, speed: number]> = {
  answer: [340, 250],
  friend: [420, 230],
  first: [230, 240],
  settle: [260, 120],
  question: [120, 150],
  call: [110, 170],
  puff: [90, 200],
}

/**
 * Once a frame: a gesture the music has just begun sends a ring out from where it happened. `where` gives the spot
 * for a kind of gesture (the hero, the thing the companion is sitting by, the shy kin).
 */
export function listen(where: (gesture: string) => { x: number; y: number } | undefined) {
  const now = stir.now()
  while (waves.length && (now - waves[0].at) * waves[0].speed > waves[0].reach) waves.shift()
  for (const hit of stir.fresh()) {
    if (!hit.gesture || !hit.first) continue
    const ring = RINGS[hit.gesture]
    if (!ring) continue
    const at = where(hit.gesture)
    if (at) wave(at.x, at.y, ring[0], ring[1])
  }
}

// ---------- leaves ----------

interface Leaf {
  /** The top left corner of a cluster of leaves, in the picture's own pixels. It is `TUFT_W` by `TUFT_H`. */
  u: number
  v: number
  /** 1 at the top of the picture, 0 at its foot. */
  up: number
  /** A lighter leaf among them, for the Sun or the Moon to catch: its place in the cluster and its colours. */
  lit: string
  moonlit: string
}
const TUFT_W = 3,
  TUFT_H = 2
const leaves = new WeakMap<HTMLCanvasElement, Leaf[]>()
const rgb = (r: number, g: number, b: number) => `rgb(${Math.round(r)},${Math.round(g)},${Math.round(b)})`

/**
 * A scattering of leaf clusters in the moving part of a picture, found once from its own pixels. A cluster is kept
 * only where the picture changes across it (the edge of a bough, a line between two clumps, the rim of the crown):
 * moved a pixel there it is seen, and in a flat patch of one green it would not be.
 */
function leavesOf(art: HTMLCanvasElement, top: number, want: number): Leaf[] {
  let found = leaves.get(art)
  if (found) return found
  found = []
  leaves.set(art, found)
  const w = art.width,
    h = art.height
  let data: Uint8ClampedArray
  try {
    data = art.getContext('2d')!.getImageData(0, 0, w, h).data
  } catch {
    return found
  }
  const at = (u: number, v: number) => (v * w + u) * 4
  const alpha = (u: number, v: number) => (u < 0 || v < 0 || u >= w || v >= h ? 0 : data[at(u, v) + 3])
  const light = (u: number, v: number) => {
    const o = at(u, v)
    return alpha(u, v) < 128 ? -80 : 0.3 * data[o] + 0.59 * data[o + 1] + 0.11 * data[o + 2]
  }
  const span = Math.max(1, Math.floor(h * top)),
    salt = w * 131 + h
  for (let i = 0; i < want * 16 && found.length < want; i++) {
    const u = Math.floor(chance(i, salt) * (w - TUFT_W)),
      v = Math.floor(chance(i + 977, salt) * span)
    // Mostly leaf, not air: the middle of it is solid.
    if (alpha(u + 1, v) < 200 || alpha(u + 1, v + 1) < 200) continue
    const edge = Math.abs(light(u, v) - light(u + 2, v)) + Math.abs(light(u, v + 1) - light(u + 2, v + 1))
    if (edge < 26) continue
    if (found.some((f) => Math.abs(f.u - u) < TUFT_W + 1 && Math.abs(f.v - v) < TUFT_H + 1)) continue
    const o = at(u + 1, v),
      [r, g, b] = [data[o], data[o + 1], data[o + 2]]
    found.push({
      u,
      v,
      up: 1 - v / h,
      lit: rgb(r + (255 - r) * 0.5, g + (250 - g) * 0.5, b + (190 - b) * 0.4),
      moonlit: rgb(r + (190 - r) * 0.35, g + (212 - g) * 0.35, b + (255 - b) * 0.4),
    })
  }
  return found
}

export type Leafy = 'tree' | 'shrub' | 'flower'
const LEAFY: Record<Leafy, { top: number; want: number; ear: 'leaf' | 'bloom' }> = {
  tree: { top: 0.62, want: 26, ear: 'leaf' },
  shrub: { top: 0.85, want: 12, ear: 'leaf' },
  flower: { top: 0.7, want: 7, ear: 'bloom' },
}

/**
 * Over a plant that has just been drawn: the few clusters of its leaves that the last notes picked out move a
 * pixel with the wind and back, and one in a few catches the light. `sway` and `rooted` are what it was drawn with
 * (see `stampSway`), so a leaf stays on its branch. `seed` is the plant's own number. `blow` is which way along
 * the screen the wind goes (-1, 0 or 1).
 */
export function rustle(
  ctx: Ctx,
  m: { x: number; y: number; art: HTMLCanvasElement; scale: number; flip?: boolean; alpha?: number },
  sway: number,
  rooted: number,
  seed: number,
  kind: Leafy,
  light: Light,
  blow: number,
) {
  if (stir.still()) return
  const { top, want, ear } = LEAFY[kind]
  if (!stir.struck('fig').length && !stir.struck('mel').length && !waves.length) return
  const list = leavesOf(m.art, top, want)
  if (!list.length) return
  const w = Math.round(m.art.width * m.scale),
    h = Math.round(m.art.height * m.scale),
    fx = w / m.art.width,
    fy = h / m.art.height,
    tw = Math.max(2, Math.round(TUFT_W * fx)),
    th = Math.max(1, Math.round(TUFT_H * fy)),
    left = Math.round(m.x) - Math.floor(w / 2),
    topY = Math.round(m.y) - h,
    // `stamp` and `stampSway` mirror about slightly different lines when the width is odd.
    right = sway ? left + w : Math.round(m.x) + Math.floor(w / 2),
    bands = Math.min(12, Math.max(2, Math.floor(h / 3))),
    more = 1 + 5 * waveAt(m.x, m.y - h * 0.5)
  let saved = false
  for (let i = 0; i < list.length; i++) {
    const leaf = list[i],
      k = stir.move(ear, seed * 53 + i, 0.3 + 0.6 * leaf.up, more)
    if (k > -0.3 && k < 0.3) continue
    const ly = Math.floor(leaf.v * fy)
    let dx = 0
    if (sway) {
      const band = Math.min(bands - 1, Math.floor((ly * bands) / h)),
        y0 = Math.floor((band * h) / bands),
        y1 = Math.floor(((band + 1) * h) / bands),
        up = 1 - (y0 + y1) / 2 / h,
        lean = rooted >= 1 ? 0 : Math.max(0, (up - rooted) / (1 - rooted))
      dx = Math.round(sway * lean * lean)
    }
    // With the wind on the way out, against it on the way back; in a calm, each its own way.
    const dir = (blow || (chance(seed, i) < 0.5 ? -1 : 1)) * (k > 0 ? 1 : -1),
      lx = Math.floor(leaf.u * fx),
      x = (m.flip ? right - lx - tw : left + lx) + dx + dir,
      y = topY + ly - (k > 0.8 && chance(seed + 3, i) < 0.35 ? 1 : 0)
    if (!saved) {
      ctx.save()
      if (m.alpha) ctx.globalAlpha = m.alpha
      saved = true
    }
    if (stir.ink('') !== '') {
      ctx.fillStyle = ink('')
      ctx.fillRect(x, y, tw, th)
      continue
    }
    if (m.flip) {
      ctx.save()
      ctx.translate(x + tw, y)
      ctx.scale(-1, 1)
      ctx.drawImage(m.art, leaf.u, leaf.v, TUFT_W, TUFT_H, 0, 0, tw, th)
      ctx.restore()
    } else ctx.drawImage(m.art, leaf.u, leaf.v, TUFT_W, TUFT_H, x, y, tw, th)
    if (k > 0.5 && chance(seed + 5, i) < 0.4 && (light.sunny || light.moon > 0.4)) {
      ctx.fillStyle = light.sunny ? leaf.lit : leaf.moonlit
      ctx.fillRect(x + Math.floor(tw / 2), y, 1, 1)
    }
  }
  if (saved) ctx.restore()
}

// ---------- grass ----------

const CELL_X = 13,
  CELL_Y = 11

/**
 * Over the bare ground, before anything stands on it: a scattering of blades bend and catch the light, the ones
 * the wind's last notes picked out. More of them where a gust is passing, so the eye sees the wind cross the grass
 * in time with what it hears. `grass` says whether a spot is open grass (asked only for the few that answer).
 */
export function blades(
  ctx: Ctx,
  view: View,
  grass: (x: number, y: number) => boolean,
  wind: Breeze,
  seconds: number,
  light: Light,
) {
  if (stir.still() || (!stir.struck('fig').length && !waves.length)) return
  const blow = -Math.sin((wind.windFrom * Math.PI) / 180),
    lean = blow > 0.25 ? 1 : blow < -0.25 ? -1 : 0,
    // In a flat calm almost nothing moves; in a breeze the grass is busy.
    air = Math.min(1.6, 0.25 + wind.windSpeed / 5)
  const x0 = Math.floor(view.x / CELL_X),
    x1 = Math.floor((view.x + view.w) / CELL_X),
    y0 = Math.floor(view.y / CELL_Y),
    y1 = Math.floor((view.y + view.h) / CELL_Y)
  const tint = light.dark > 0.6 ? (light.moon > 0.3 ? '214,228,255' : '190,200,220') : '246,255,205'
  for (let cy = y0; cy <= y1; cy++)
    for (let cx = x0; cx <= x1; cx++) {
      const seed = (cx * 73856093) ^ (cy * 19349663)
      const x = cx * CELL_X + Math.floor(chance(seed, 1) * CELL_X),
        y = cy * CELL_Y + Math.floor(chance(seed, 2) * CELL_Y)
      const ring = waves.length ? waveAt(x, y) : 0
      // The most it could be picked by, first; the real gust only for the few that pass.
      let k = stir.move('blade', seed, 0.45 + 0.5 * chance(seed, 3), 2.4 * air + 9 * ring)
      if (k > -0.3 && k < 0.3 && ring < 0.35) continue
      if (ring < 0.35) {
        const gust = Math.max(0, gustAt(wind, x, y, seconds) - 0.55) / 0.9
        k = stir.move('blade', seed, 0.45 + 0.5 * chance(seed, 3), (0.4 + 2 * gust) * air)
        if (k > -0.3 && k < 0.3) continue
      } else if (chance(seed, 77) > 0.5) continue
      if (!grass(x, y)) continue
      const a = Math.min(1, 0.35 + 0.5 * Math.abs(k) + ring * 0.6)
      ctx.fillStyle = ink(`rgba(${tint},${(a * 0.62).toFixed(2)})`)
      const tip = k > 0 ? lean || (chance(seed, 4) < 0.5 ? -1 : 1) : 0
      ctx.fillRect(x, y, 1, 1)
      ctx.fillRect(x + tip, y - 1, 1, 1)
      if (ring > 0.6 && chance(seed, 78) < 0.5) {
        // The ring going by lights a drop or two outright.
        ctx.fillStyle = ink(`rgba(255,255,240,${Math.min(0.9, ring).toFixed(2)})`)
        ctx.fillRect(x - 1, y - 1, 3, 1)
        ctx.fillRect(x, y - 2, 1, 3)
      }
    }
}

// ---------- rain ----------

/**
 * Over the whole view while it rains: each of the music's high drops is seen to land, a small crown and then a
 * ring. Drawn in screen space with the falling rain.
 */
export function drops(ctx: Ctx, W: number, H: number) {
  if (stir.still()) return
  const now = stir.now()
  for (const hit of stir.struck('spark')) {
    const age = now - hit.at
    if (age > 0.5) continue
    const count = 2 + Math.round(hit.vel * 3)
    for (let i = 0; i < count; i++) {
      const x = Math.floor(scatter(hit, i) * W),
        y = Math.floor(scatter(hit, i, 1) * H)
      if (age < 0.09) {
        ctx.fillStyle = ink('#f6fbffd9')
        ctx.fillRect(x - 1, y, 3, 1)
        ctx.fillRect(x, y - 2, 1, 2)
      } else {
        const u = (age - 0.09) / 0.41,
          r = 2 + Math.round(u * 5)
        ctx.fillStyle = ink(`rgba(236,246,255,${(0.6 * (1 - u)).toFixed(2)})`)
        ctx.fillRect(x - r, y, 2, 1)
        ctx.fillRect(x + r - 1, y, 2, 1)
        ctx.fillRect(x - Math.round(r * 0.5), y - Math.max(1, Math.round(r * 0.4)), r, 1)
        ctx.fillRect(x - Math.round(r * 0.5), y + Math.max(1, Math.round(r * 0.4)), r, 1)
      }
    }
  }
}

// ---------- light ----------

/**
 * Over everything, after the light of the hour: the light itself lifts a very little each time the chord changes
 * and settles again, warm by day and blue at night. A few parts in a hundred, over some seconds.
 */
export function breath(ctx: Ctx, W: number, H: number, light: Light) {
  if (stir.still()) return
  const { turned, bar } = stir.beat()
  if (bar < 0 || turned > 9) return
  const k = Math.min(1, turned / 0.6) * Math.exp(-turned / 2) * Math.max(0.3, stir.level('pad'))
  if (k < 0.02) return
  ctx.fillStyle =
    light.dark < 0.5
      ? `rgba(255,244,210,${(0.05 * k).toFixed(3)})`
      : `rgba(160,188,255,${(0.04 * k).toFixed(3)})`
  ctx.fillRect(0, 0, W, H)
}

const SPECK_X = 23,
  SPECK_Y = 19

/**
 * In the air over the scene, with its own light: specks that glitter on the tune and the high notes. `amount` is
 * how much of it there is (0 for none: an ordinary noon has none; a low gold Sun, a wet morning, a clear moonlit
 * night or something wonderful in view have some). `focus` gathers them round a spot: something the companion has
 * noticed and is waiting by.
 */
export function glimmer(
  ctx: Ctx,
  view: View,
  amount: number,
  light: Light,
  focus?: { x: number; y: number; pull: number },
) {
  if (stir.still() || (amount < 0.02 && !focus && !waves.length)) return
  const x0 = Math.floor(view.x / SPECK_X),
    x1 = Math.floor((view.x + view.w) / SPECK_X),
    y0 = Math.floor(view.y / SPECK_Y),
    y1 = Math.floor((view.y + view.h) / SPECK_Y)
  const tint = light.dark > 0.5 ? '206,224,255' : '255,250,214'
  for (let cy = y0; cy <= y1; cy++)
    for (let cx = x0; cx <= x1; cx++) {
      const seed = (cx * 83492791) ^ (cy * 2971215073)
      const x = cx * SPECK_X + Math.floor(chance(seed, 1) * SPECK_X),
        y = cy * SPECK_Y + Math.floor(chance(seed, 2) * SPECK_Y)
      let more = amount
      if (focus) {
        const d = Math.hypot(x - focus.x, y - focus.y + 10)
        if (d < 80) more += focus.pull * 3.2 * (1 - d / 80)
      }
      if (waves.length) more += 2.5 * waveAt(x, y)
      if (more < 0.02) continue
      const k = stir.glow('star', seed, 0.55 + 0.45 * chance(seed, 3), more)
      if (k < 0.12) continue
      ctx.fillStyle = ink(`rgba(${tint},${Math.min(0.95, k * 1.1).toFixed(2)})`)
      ctx.fillRect(x, y, 1, 1)
      if (k > 0.86) {
        ctx.fillRect(x - 1, y, 3, 1)
        ctx.fillRect(x, y - 1, 1, 3)
      }
    }
}
