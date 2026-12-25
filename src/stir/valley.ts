/**
 * How the valley answers the music: the small things the world draws for it. See docs/stir.md.
 *
 * Nothing here keeps time of its own. Each function is called while the valley is being drawn and asks `stir` what
 * the notes of the last moment have picked out: a few leaves in this crown, a few blades in view, a few glints.
 * What it draws is small on purpose (a pixel or two, for a third of a second) and scattered, so the valley seems to
 * breathe and nobody can say why.
 */
import { gustAt, type Breeze } from '../play/wind'
import { echoed, near, picks } from './answer'
import { EARS, among, chance, scatter, stir, sway, swell } from './index'
import { keeper } from './kept'
import type { Hit } from './stream'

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
const FRONT = 30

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
  // The first light of the day crosses the whole valley, slowly.
  dawn: [640, 150],
  // Stepping out into the Sun: the light lands on what is right round the player.
  sunlit: [56, 150],
  // A new part of a piece of work, and a run of things going right.
  turn: [110, 210],
  flourish: [170, 230],
}

/**
 * Once a frame: a gesture the music has just begun sends a ring out from where it happened. `where` gives the spot
 * for a kind of gesture (the hero, the thing the companion is sitting by, the shy kin).
 */
export function listen(
  where: (gesture: string) => { x: number; y: number } | undefined,
  feet?: (paw: boolean) => { x: number; y: number } | undefined,
) {
  const now = stir.now()
  while (waves.length && (now - waves[0].at) * waves[0].speed > waves[0].reach) waves.shift()
  while (prints.length && now - prints[0].at > (MARK[prints[0].tread] ?? 0.5)) prints.shift()
  for (const hit of stir.fresh()) {
    if (hit.part === 'step') {
      // A footfall, or a kin's landing: it leaves its mark where the foot is now.
      const at = hit.tread ? feet?.(hit.tread === 'paw') : undefined
      if (at) {
        prints.push({ x: at.x, y: at.y, at: hit.at, tread: hit.tread!, n: hit.n })
        if (prints.length > 40) prints.shift()
      }
      continue
    }
    if (!hit.gesture || !hit.first) continue
    const ring = RINGS[hit.gesture]
    if (!ring) continue
    const at = where(hit.gesture)
    if (at) wave(at.x, at.y, ring[0], ring[1])
  }
  brushed.length = 0
  for (const p of prints) if (now - p.at < EARS.brush.life + EARS.brush.late) brushed.push(p)
}

// ---------- what a footfall leaves ----------

interface Print {
  x: number
  y: number
  at: number
  tread: string
  n: number
}
/** The footfalls and landings still showing, oldest first. */
const prints: Print[] = []
/** Those of them new enough that what is next to them is still stirring. */
const brushed: Print[] = []
/** Seconds each ground shows where a foot came down. Only snow keeps a print. */
const MARK: Record<string, number> = {
  grass: 0.5,
  path: 0.5,
  stone: 0.55,
  wood: 0.4,
  water: 0.8,
  snow: 4,
  paw: 0.35,
}
/** World units from a footfall within which a bush or a flower is brushed by it. */
const BRUSH = 24

/** How closely a spot was just passed by a foot, 0 (not at all) to 1 (trodden on). */
function brushAt(x: number, y: number): number {
  let most = 0
  for (const p of brushed) {
    const k = 1 - Math.hypot(x - p.x, (y - p.y) * 1.6) / BRUSH
    if (k > most) most = k
  }
  return most
}

function dots(ctx: Ctx, x: number, y: number, rx: number, ry: number) {
  const n = Math.max(8, Math.round((rx + ry) * 1.5))
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    ctx.fillRect(Math.round(x + Math.cos(a) * rx), Math.round(y + Math.sin(a) * ry), 1, 1)
  }
}
function disc(ctx: Ctx, x: number, y: number, rx: number, ry: number) {
  for (let dy = -ry; dy <= ry; dy++) {
    const half = Math.round(rx * Math.sqrt(1 - (dy / (ry + 0.5)) ** 2))
    ctx.fillRect(x - half, y + dy, half * 2 + 1, 1)
  }
}

/**
 * Over the stepping stones: the one that has just been stepped on lights for a moment, like a bar of a xylophone
 * that has just been struck. `stones` is the row.
 */
export function struck(ctx: Ctx, light: Light, stones: readonly { x: number; y: number }[]) {
  if (stir.still() || !prints.length) return
  const now = stir.now(),
    before = ctx.globalAlpha
  ctx.fillStyle = ink(light.dark > 0.6 ? '#ced8fa' : '#fffce2')
  for (const p of prints) {
    if (p.tread !== 'stone') continue
    const u = (now - p.at) / MARK.stone
    if (u < 0 || u >= 1) continue
    for (const s of stones)
      if (Math.abs(s.x - p.x) < 8 && Math.abs(s.y - p.y) < 12) {
        ctx.globalAlpha = before * 0.42 * swell(u)
        disc(ctx, Math.round(s.x), Math.round(s.y), 7, 3)
        break
      }
  }
  ctx.globalAlpha = before
}

/**
 * On the ground, under everything that stands on it: where each footfall the music played came down. What shows
 * depends on what was trodden: a ring on water, a glint on stone, the plank lit for a moment, a puff of dust off
 * a path, a print in snow.
 */
export function trodden(ctx: Ctx, light: Light) {
  if (stir.still() || !prints.length) return
  const now = stir.now(),
    pale = light.dark > 0.6 ? '206,220,250' : '255,252,226',
    before = ctx.globalAlpha,
    // When the marks are being shown in one colour (`stir.show`), they are shown whole.
    shown = stir.ink('') !== '',
    faint = (k: number) => (ctx.globalAlpha = shown ? before : before * k)
  for (const p of prints) {
    const u = (now - p.at) / (MARK[p.tread] ?? 0.5)
    if (u < 0 || u >= 1) continue
    // Left foot, right foot.
    const x = Math.round(p.x) + (p.tread === 'paw' ? 0 : p.n % 2 ? -2 : 2),
      y = Math.round(p.y)
    switch (p.tread) {
      case 'water':
        // A ring going out.
        faint(0.8 * (1 - u))
        ctx.fillStyle = ink('#eef8ff')
        dots(ctx, x, y, 2 + u * 7, 1 + u * 3)
        break
      case 'stone':
        // A glint off the rock.
        faint(0.85 * swell(u))
        ctx.fillStyle = ink(`rgb(${pale})`)
        ctx.fillRect(x, y, 1, 1)
        if (u < 0.4) {
          ctx.fillRect(x - 1, y, 3, 1)
          ctx.fillRect(x, y - 1, 1, 3)
        }
        break
      case 'wood':
        // The plank, lit like a bar of a xylophone that has just been struck.
        faint(0.45 * swell(u))
        ctx.fillStyle = ink(`rgb(${pale})`)
        ctx.fillRect(Math.round(p.x) - 2, y - 6, 4, 13)
        break
      case 'path': {
        // Dust: a puff either side that lifts and thins.
        faint(0.7 * (1 - u))
        ctx.fillStyle = ink('#f0e0b8')
        const out = Math.round(2 + u * 4),
          up = Math.round(u * 3)
        ctx.fillRect(x - out - 1, y - up, 2, 1)
        ctx.fillRect(x + out, y - up - 1, 2, 1)
        ctx.fillRect(x + (p.n % 2 ? 1 : -1), y - up * 2 - 1, 1, 1)
        break
      }
      case 'snow':
        // A print, which stays a while.
        faint(0.55 * (1 - u) ** 0.6)
        ctx.fillStyle = ink('#8fa3c4')
        ctx.fillRect(x, y, 2, 1)
        ctx.fillRect(x, y + 1, 1, 1)
        break
      case 'paw': {
        // A kin coming down: the ground gives a little either side.
        faint(0.7 * (1 - u))
        ctx.fillStyle = ink(`rgb(${pale})`)
        const out = Math.round(3 + u * 4)
        ctx.fillRect(x - out, y, 2, 1)
        ctx.fillRect(x + out - 1, y, 2, 1)
        break
      }
      default: {
        // Grass: a seed or a drop knocked loose, up and gone. The blades round it bend (`blades`).
        faint(0.7 * (1 - u))
        ctx.fillStyle = ink(`rgb(${pale})`)
        ctx.fillRect(x + (chance(p.n, 3) < 0.5 ? -3 : 3), y - 1 - Math.round(u * 4), 1, 1)
        ctx.fillRect(x + (chance(p.n, 4) < 0.5 ? -1 : 2), y - 2 - Math.round(u * 3), 1, 1)
      }
    }
  }
  ctx.globalAlpha = before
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
 * pixel with the wind and back, and one in a few catches the light. `bend` and `rooted` are what it was drawn with
 * (see `stampSway`), so a leaf stays on its branch. `seed` is the plant's own number. `blow` is which way along
 * the screen the wind goes (-1, 0 or 1).
 */
export function rustle(
  ctx: Ctx,
  m: { x: number; y: number; art: HTMLCanvasElement; scale: number; flip?: boolean; alpha?: number },
  bend: number,
  rooted: number,
  seed: number,
  kind: Leafy,
  light: Light,
  blow: number,
) {
  if (stir.still()) return
  const { top, want, ear: name } = LEAFY[kind]
  const hits = stir.heard(name)
  // A bush or a flower right by a foot that has just come down is brushed by it. A tree's crown is out of reach.
  const passed = brushed.length && kind !== 'tree' ? brushAt(m.x, m.y) : 0
  if (!hits.length && passed <= 0.15) return
  const ear = EARS[name],
    h = Math.round(m.art.height * m.scale),
    ring = waves.length ? waveAt(m.x, m.y - h * 0.5) : 0,
    loud = stir.loud(),
    now = stir.now()
  let list: Leaf[] | undefined
  touched.length = 0
  if (ring > 0.2) {
    // A ring is going by: every note reaches this plant, and many more of its leaves.
    list = leavesOf(m.art, top, want)
    const more = ((1 + 5 * ring) / PLANTS) * loud
    for (let i = 0; i < list.length; i++) {
      const k = among(hits, now, ear, seed * 53 + i, 0.3 + 0.6 * list[i].up, sway, more) * loud
      if (k > -0.3 && k < 0.3) continue
      best[i] = k
      touched.push(i)
    }
  } else {
    // A note picks some of the plants, and then a few leaves on each of those: a tree here and a bush there are
    // touched, never the whole wood. Which, is worked out once when the note sounds and kept by the plant, so a
    // plant no note has picked costs one look a frame.
    const newest = stir.newest(name)
    let plant = plants.get(seed)
    if (!plant) plants.set(seed, (plant = { newest: -1, loud, picked: [], art: m.art }))
    if (plant.newest !== newest || plant.loud !== loud || plant.art !== m.art) {
      const was = plant.loud === loud && plant.art === m.art ? plant.picked : []
      plant.picked = []
      for (const hit of hits) {
        let chosen = was.find((p) => p.hit === hit)
        if (!chosen && chance(hit.n, seed ^ 0x5bd1e995) < PLANTS) {
          list ??= leavesOf(m.art, top, want)
          const mine: Stirred[] = []
          for (let i = 0; i < list.length; i++)
            if (picks(hit, seed * 53 + i, (ear.share / PLANTS) * loud, 0.3 + 0.6 * list[i].up))
              mine.push({ i, late: ear.late * chance(hit.n + 7919, seed * 53 + i) })
          if (mine.length) chosen = { hit, list: mine }
        }
        if (chosen) plant.picked.push(chosen)
      }
      plant.newest = newest
      plant.loud = loud
      plant.art = m.art
    }
    if (!plant.picked.length && passed <= 0.15) return
    for (const { hit, list: chosen } of plant.picked) {
      const age = now - hit.at,
        strength = (0.55 + 0.45 * hit.vel) * loud
      for (let c = 0; c < chosen.length; c++) {
        const u = (age - chosen[c].late) / ear.life
        if (u <= 0 || u >= 1) continue
        const k = sway(u) * strength,
          i = chosen[c].i
        if (k > -0.3 && k < 0.3) continue
        // Picked by two notes at once, a leaf goes with the stronger.
        if (best[i] === 0) touched.push(i)
        if (Math.abs(k) > Math.abs(best[i])) best[i] = k
      }
    }
  }
  if (passed > 0.15) {
    const steps = stir.heard('brush'),
      more = 1.7 * passed * loud
    list ??= leavesOf(m.art, top, want)
    for (let i = 0; i < list.length; i++) {
      const k = among(steps, now, EARS.brush, seed * 53 + i, undefined, sway, more) * loud
      if (k > -0.3 && k < 0.3) continue
      if (best[i] === 0) touched.push(i)
      if (Math.abs(k) > Math.abs(best[i])) best[i] = k
    }
  }
  if (!touched.length) return
  list ??= leavesOf(m.art, top, want)
  const w = Math.round(m.art.width * m.scale),
    fx = w / m.art.width,
    fy = h / m.art.height,
    tw = Math.max(2, Math.round(TUFT_W * fx)),
    th = Math.max(1, Math.round(TUFT_H * fy)),
    left = Math.round(m.x) - Math.floor(w / 2),
    topY = Math.round(m.y) - h,
    // `stamp` and `stampSway` mirror about slightly different lines when the width is odd.
    right = bend ? left + w : Math.round(m.x) + Math.floor(w / 2),
    bands = Math.min(12, Math.max(2, Math.floor(h / 3))),
    marked = stir.ink('') !== '',
    before = ctx.globalAlpha
  if (m.alpha) ctx.globalAlpha = m.alpha
  for (let t = 0; t < touched.length; t++) {
    const i = touched[t],
      leaf = list[i],
      k = best[i]
    best[i] = 0
    const ly = Math.floor(leaf.v * fy)
    let dx = 0
    if (bend) {
      const band = Math.min(bands - 1, Math.floor((ly * bands) / h)),
        y0 = Math.floor((band * h) / bands),
        y1 = Math.floor(((band + 1) * h) / bands),
        up = 1 - (y0 + y1) / 2 / h,
        lean = rooted >= 1 ? 0 : Math.max(0, (up - rooted) / (1 - rooted))
      dx = Math.round(bend * lean * lean)
    }
    // With the wind on the way out, against it on the way back; in a calm, each its own way.
    const dir = (blow || (chance(seed, i) < 0.5 ? -1 : 1)) * (k > 0 ? 1 : -1),
      lx = Math.floor(leaf.u * fx),
      x = (m.flip ? right - lx - tw : left + lx) + dx + dir,
      y = topY + ly - (k > 0.8 && chance(seed + 3, i) < 0.35 ? 1 : 0)
    if (marked) {
      ctx.fillStyle = ink('')
      ctx.fillRect(x, y, tw, th)
      continue
    }
    // A plant drawn facing the other way takes its leaves from a picture of it facing that way.
    if (m.flip)
      ctx.drawImage(turned(m.art), m.art.width - leaf.u - TUFT_W, leaf.v, TUFT_W, TUFT_H, x, y, tw, th)
    else ctx.drawImage(m.art, leaf.u, leaf.v, TUFT_W, TUFT_H, x, y, tw, th)
    if (k > 0.5 && chance(seed + 5, i) < 0.4 && (light.sunny || light.moon > 0.4)) {
      ctx.fillStyle = light.sunny ? leaf.lit : leaf.moonlit
      ctx.fillRect(x + Math.floor(tw / 2), y, 1, 1)
    }
  }
  if (m.alpha) ctx.globalAlpha = before
}
/** The share of plants a note picks out. */
const PLANTS = 0.45
/** A leaf a note picked: which of its plant's leaves, and how late it starts. */
interface Stirred {
  i: number
  late: number
}
/** What the notes still sounding picked on one plant, as of the newest of them. */
interface Plant {
  newest: number
  loud: number
  picked: { hit: Hit; list: readonly Stirred[] }[]
  /** The picture the leaves were picked on. Another one, of the next season, has leaves of its own. */
  art: HTMLCanvasElement
}
const plants = new Map<number, Plant>()
// Each plant picture facing the other way, made the first time a plant facing that way has a leaf moved.
const mirrored = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>()
function turned(art: HTMLCanvasElement): HTMLCanvasElement {
  let other = mirrored.get(art)
  if (!other) {
    other = document.createElement('canvas')
    other.width = art.width
    other.height = art.height
    const c = other.getContext('2d')!
    c.translate(art.width, 0)
    c.scale(-1, 1)
    c.drawImage(art, 0, 0)
    mirrored.set(art, other)
  }
  return other
}
// How far each leaf of the plant in hand is moved, and which of them are: emptied again before the next plant.
const best = new Float32Array(64),
  touched: number[] = []

// ---------- stone ----------

interface Face {
  u: number
  v: number
}
const faces = new WeakMap<HTMLCanvasElement, Face[]>()

/** A few of the lightest spots on a picture of a stone, found once: where a crystal face would catch the light. */
function facesOf(art: HTMLCanvasElement): Face[] {
  let found = faces.get(art)
  if (found) return found
  found = []
  faces.set(art, found)
  const w = art.width,
    h = art.height
  let data: Uint8ClampedArray
  try {
    data = art.getContext('2d')!.getImageData(0, 0, w, h).data
  } catch {
    return found
  }
  const light = (i: number) =>
    data[i * 4 + 3] < 200 ? -1 : 0.3 * data[i * 4] + 0.59 * data[i * 4 + 1] + 0.11 * data[i * 4 + 2]
  let most = 0
  for (let i = 0; i < w * h; i++) most = Math.max(most, light(i))
  const salt = w * 137 + h
  for (let i = 0; i < 240 && found.length < 6; i++) {
    const u = Math.floor(chance(i, salt) * w),
      v = Math.floor(chance(i + 613, salt) * h * 0.8)
    // Among the lightest of the stone, and not next to one already found.
    if (light(v * w + u) < most - 30) continue
    if (found.some((f) => Math.abs(f.u - u) < 3 && Math.abs(f.v - v) < 3)) continue
    found.push({ u, v })
  }
  return found
}

/**
 * Over a stone with crystals in it that has just been drawn (granite, marble, quartz): one of its faces winks when
 * a note picks it, if there is Sun or Moon to catch. A big stone answers the low notes, the ones that come with
 * walking, and a small one the high, as a big bell rings lower than a small one.
 */
export function glisten(
  ctx: Ctx,
  m: { x: number; y: number; art: HTMLCanvasElement; scale: number; flip?: boolean },
  seed: number,
  light: Light,
) {
  if (stir.still() || !(light.sunny || light.moon > 0.3)) return
  const hits = stir.heard('glint')
  if (!hits.length) return
  const h = Math.round(m.art.height * m.scale),
    pitch = Math.max(0.06, Math.min(0.95, 1.05 - h / 44)),
    loud = stir.loud(),
    now = stir.now(),
    spots = facesOf(m.art)
  for (let i = 0; i < spots.length; i++) {
    const k = Math.min(1, among(hits, now, EARS.glint, seed * 29 + i, pitch, swell, 1.3 * loud) * loud)
    if (k < 0.25) continue
    const w = Math.round(m.art.width * m.scale),
      lx = Math.floor((spots[i].u * w) / m.art.width),
      x = m.flip ? Math.round(m.x) + Math.floor(w / 2) - lx - 1 : Math.round(m.x) - Math.floor(w / 2) + lx,
      y = Math.round(m.y) - h + Math.floor((spots[i].v * h) / m.art.height)
    ctx.fillStyle = ink(`rgba(${light.sunny ? '255,253,232' : '214,228,255'},${(0.3 + 0.65 * k).toFixed(2)})`)
    ctx.fillRect(x, y, 1, 1)
    if (k > 0.8) {
      ctx.fillRect(x - 1, y, 3, 1)
      ctx.fillRect(x, y - 1, 1, 3)
    }
  }
}

// ---------- grass ----------

/** World units from a footfall within which the grass feels it. */
const REACH = 16
const CELL_X = 13,
  CELL_Y = 11

// Whether each blade stands on open grass, kept for each ground it has been asked of: the land does not change.
const ground = new WeakMap<object, Map<number, boolean>>()

/** A blade a note picked: where it stands and how late it starts. */
interface Blade {
  x: number
  y: number
  seed: number
  late: number
}
/** The blades one note picked, in a block of cells a little wider than the view was when it was worked out. */
interface Sward {
  hit: Hit
  loud: number
  x0: number
  x1: number
  y0: number
  y1: number
  list: Blade[]
}
/** What choosing blades needs to know of the moment: the cells in view, the wind and the ground. */
interface Meadow {
  x0: number
  x1: number
  y0: number
  y1: number
  wind: Breeze
  seconds: number
  air: number
  loud: number
  open: (cx: number, cy: number, x: number, y: number) => boolean
}
/** Cells beyond the view that are chosen too, so a walk of a few steps needs no choosing again. */
const BEYOND = 4
const bladeSeed = (cx: number, cy: number) => (cx * 73856093) ^ (cy * 19349663)

const swards = keeper<Sward, Meadow>(
  (hit, c) => {
    const ear = EARS.blade,
      x0 = c.x0 - BEYOND,
      x1 = c.x1 + BEYOND,
      y0 = c.y0 - BEYOND,
      y1 = c.y1 + BEYOND,
      list: Blade[] = [],
      // How many it picks: more for a loud note, more in a breeze, and most where a gust is passing.
      share = ear.share * (0.45 + 0.55 * hit.vel) * c.air * c.loud
    for (let cy = y0; cy <= y1; cy++)
      for (let cx = x0; cx <= x1; cx++) {
        const seed = bladeSeed(cx, cy),
          lot = chance(hit.n, seed)
        // The most it could be picked by, first; where it stands and the real gust only for the few that pass.
        if (lot >= share * 2.4) continue
        const x = cx * CELL_X + Math.floor(chance(seed, 1) * CELL_X),
          y = cy * CELL_Y + Math.floor(chance(seed, 2) * CELL_Y),
          gust = Math.max(0, gustAt(c.wind, x, y, c.seconds) - 0.55) / 0.9,
          pitch = 0.45 + ((seed >>> 9) & 255) / 510
        if (lot >= share * (0.4 + 2 * gust) * near(pitch, hit.height)) continue
        if (c.open(cx, cy, x, y)) list.push({ x, y, seed, late: ear.late * chance(hit.n + 7919, seed) })
      }
    return { hit, loud: c.loud, x0, x1, y0, y1, list }
  },
  (s, c) => s.loud === c.loud && c.x0 >= s.x0 && c.x1 <= s.x1 && c.y0 >= s.y0 && c.y1 <= s.y1,
)

/**
 * Over the bare ground, before anything stands on it: a scattering of blades bend and catch the light, the ones
 * the wind's last notes picked out. More of them where a gust is passing, so the eye sees the wind cross the grass
 * in time with what it hears. `grass` says whether a spot is open grass: it is asked once for each blade and the
 * answer kept, so it must be the same function each time and give a spot the same answer.
 */
export function blades(
  ctx: Ctx,
  view: View,
  grass: (x: number, y: number) => boolean,
  wind: Breeze,
  seconds: number,
  light: Light,
) {
  if (stir.still()) return
  const hits = stir.heard('blade'),
    rings = waves.length > 0
  if (!hits.length && !rings && !brushed.length) return
  let known = ground.get(grass)
  if (!known) ground.set(grass, (known = new Map()))
  const land = known
  const open = (cx: number, cy: number, x: number, y: number) => {
    const cell = (cx + 8192) * 16384 + cy + 8192
    let is = land.get(cell)
    if (is === undefined) land.set(cell, (is = grass(x, y)))
    return is
  }
  const blow = -Math.sin((wind.windFrom * Math.PI) / 180),
    lean = blow > 0.25 ? 1 : blow < -0.25 ? -1 : 0,
    loud = stir.loud(),
    now = stir.now(),
    ear = EARS.blade,
    x0 = Math.floor(view.x / CELL_X),
    x1 = Math.floor((view.x + view.w) / CELL_X),
    y0 = Math.floor(view.y / CELL_Y),
    y1 = Math.floor((view.y + view.h) / CELL_Y),
    tint = light.dark > 0.6 ? (light.moon > 0.3 ? '214,228,255' : '190,200,220') : '246,255,205',
    before = ctx.globalAlpha
  if (hits.length) {
    const meadow: Meadow = {
      x0,
      x1,
      y0,
      y1,
      wind,
      seconds,
      // In a flat calm almost nothing moves; in a breeze the grass is busy.
      air: Math.min(1.6, 0.25 + wind.windSpeed / 5),
      loud,
      open,
    }
    const kept = swards(hits, meadow)
    ctx.fillStyle = ink(`rgb(${tint})`)
    for (let j = 0; j < kept.length; j++) {
      const { hit, list } = kept[j],
        age = now - hit.at,
        strength = (0.55 + 0.45 * hit.vel) * loud
      for (let i = 0; i < list.length; i++) {
        const b = list[i],
          u = (age - b.late) / ear.life
        if (u <= 0 || u >= 1) continue
        const k = sway(u) * strength
        if (k > -0.3 && k < 0.3) continue
        if (b.x < view.x - 1 || b.x > view.x + view.w || b.y < view.y || b.y > view.y + view.h + 1) continue
        // Where a ring is passing, the ring lights it instead (below).
        if (rings && waveAt(b.x, b.y) >= 0.35) continue
        ctx.globalAlpha = before * Math.min(1, 0.35 + 0.5 * Math.abs(k)) * 0.62
        ctx.fillRect(b.x, b.y, 1, 1)
        ctx.fillRect(b.x + (k > 0 ? lean || (chance(b.seed, 4) < 0.5 ? -1 : 1) : 0), b.y - 1, 1, 1)
      }
    }
  }
  ctx.globalAlpha = before
  // The grass right by a foot that has just come down bends away from it and springs back.
  for (const p of brushed) {
    if (p.tread !== 'grass' && p.tread !== 'paw') continue
    const age = now - p.at,
      cx0 = Math.floor((p.x - REACH) / CELL_X),
      cx1 = Math.floor((p.x + REACH) / CELL_X),
      cy0 = Math.floor((p.y - REACH * 0.6) / CELL_Y),
      cy1 = Math.floor((p.y + REACH * 0.6) / CELL_Y)
    ctx.fillStyle = ink(`rgb(${tint})`)
    for (let cy = cy0; cy <= cy1; cy++)
      for (let cx = cx0; cx <= cx1; cx++) {
        const seed = bladeSeed(cx, cy)
        if (chance(seed, 77) > 0.7) continue
        const x = cx * CELL_X + Math.floor(chance(seed, 1) * CELL_X),
          y = cy * CELL_Y + Math.floor(chance(seed, 2) * CELL_Y),
          close = 1 - Math.hypot(x - p.x, (y - p.y) * 1.6) / REACH
        if (close <= 0 || !open(cx, cy, x, y)) continue
        const k = sway((age - 0.05 * chance(p.n, seed)) / ear.life) * loud
        if (k > -0.3 && k < 0.3) continue
        ctx.globalAlpha = before * Math.min(1, 0.35 + 0.5 * Math.abs(k)) * 0.62 * Math.min(1, 0.4 + close)
        ctx.fillRect(x, y, 1, 1)
        // Away from the foot on the way out.
        ctx.fillRect(x + (k > 0 ? (x < p.x ? -1 : 1) : 0), y - 1, 1, 1)
      }
  }
  ctx.globalAlpha = before
  if (!rings) return
  // A ring running outward lights most of the blades it passes, whatever the notes picked.
  for (let cy = y0; cy <= y1; cy++)
    for (let cx = x0; cx <= x1; cx++) {
      const seed = bladeSeed(cx, cy)
      if (chance(seed, 77) > 0.7) continue
      const x = cx * CELL_X + Math.floor(chance(seed, 1) * CELL_X),
        y = cy * CELL_Y + Math.floor(chance(seed, 2) * CELL_Y),
        ring = waveAt(x, y)
      if (ring < 0.35 || !open(cx, cy, x, y)) continue
      ctx.fillStyle = ink(`rgba(${tint},${(Math.min(1, 0.35 + ring * 0.6) * 0.62).toFixed(2)})`)
      ctx.fillRect(x, y, 1, 1)
      ctx.fillRect(x + (chance(seed, 5) < 0.5 ? lean || (chance(seed, 4) < 0.5 ? -1 : 1) : 0), y - 1, 1, 1)
      if (ring > 0.6 && chance(seed, 78) < 0.5) {
        // And a drop or two outright.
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
  const hits = stir.heard('star')
  if (!hits.length) return
  const x0 = Math.floor(view.x / SPECK_X),
    x1 = Math.floor((view.x + view.w) / SPECK_X),
    y0 = Math.floor(view.y / SPECK_Y),
    y1 = Math.floor((view.y + view.h) / SPECK_Y)
  const tint = light.dark > 0.5 ? '206,224,255' : '255,250,214',
    plain = !focus && !waves.length,
    loud = stir.loud(),
    now = stir.now(),
    ear = EARS.star
  for (let cy = y0; cy <= y1; cy++)
    for (let cx = x0; cx <= x1; cx++) {
      const seed = (cx * 83492791) ^ (cy * 2971215073),
        pitch = 0.55 + 0.45 * chance(seed, 3)
      // With nothing to gather round, every speck has the same chance: ask first, and place only the few lit.
      let k = plain ? among(hits, now, ear, seed, pitch, swell, amount * loud) * loud : 0
      if (plain && k < 0.12) continue
      const x = cx * SPECK_X + Math.floor(chance(seed, 1) * SPECK_X),
        y = cy * SPECK_Y + Math.floor(chance(seed, 2) * SPECK_Y)
      if (!plain) {
        let more = amount
        if (focus) {
          const d = Math.hypot(x - focus.x, y - focus.y + 10)
          if (d < 80) more += focus.pull * 3.2 * (1 - d / 80)
        }
        if (waves.length) more += 2.5 * waveAt(x, y)
        if (more < 0.02) continue
        k = among(hits, now, ear, seed, pitch, swell, more * loud) * loud
        if (k < 0.12) continue
      }
      if (k > 1) k = 1
      ctx.fillStyle = ink(`rgba(${tint},${Math.min(0.95, k * 1.1).toFixed(2)})`)
      ctx.fillRect(x, y, 1, 1)
      if (k > 0.86) {
        ctx.fillRect(x - 1, y, 3, 1)
        ctx.fillRect(x, y - 1, 1, 3)
      }
    }
}

/**
 * Inside a cave, by lantern light: specks of wet rock glint on every note, and each goes on glinting, fainter, as
 * the echoes come back, the way the sound itself lingers there. `at` is the cave floor, an oval in the world.
 */
export function cave(ctx: Ctx, at: { x: number; y: number; rx: number; ry: number }) {
  if (stir.still()) return
  const hits = stir.heard('echo')
  if (!hits.length) return
  const loud = stir.loud(),
    now = stir.now()
  for (let i = 0; i < 46; i++) {
    const k = Math.min(1, among(hits, now, EARS.echo, 4100 + i, chance(i, 91), echoed, loud) * loud)
    if (k < 0.15) continue
    // Scattered over the floor and a little way up the walls round it.
    const turn = chance(i, 92) * Math.PI * 2,
      out = Math.sqrt(chance(i, 93)) * 1.2,
      x = Math.round(at.x + Math.cos(turn) * out * at.rx),
      y = Math.round(at.y + Math.sin(turn) * out * at.ry)
    ctx.fillStyle = ink(`rgba(255,232,180,${Math.min(0.9, k).toFixed(2)})`)
    ctx.fillRect(x, y, 1, 1)
    if (k > 0.8) {
      ctx.fillRect(x - 1, y, 3, 1)
      ctx.fillRect(x, y - 1, 1, 3)
    }
  }
}
