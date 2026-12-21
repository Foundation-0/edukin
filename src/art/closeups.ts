// Close-up scenes for investigations in the living world.
// The player reads the answer off these pictures, so every measured thing is drawn at its true place:
// scale marks, shadow tips, the thermometer column and the float are set to the device pixel.
// The art itself is painted on a coarser grid, like the lesson scenes in study.ts.
import type { Scene } from '../living/types'
import { inLeaf } from '../living/almanac'
import { painter, rng, sheet, type Ctx } from './pixel'

export interface SceneState {
  time: number
  running: boolean
  counted: number[]
  applied: string[]
  value?: number
}
export interface Hotspot {
  x: number
  y: number
  r: number
}

const ink = '#202b43',
  white = '#fffde4',
  yellow = '#ffdd59',
  gold = '#ff9b39',
  water = '#229adb',
  mint = '#97f3ed',
  brick = '#ba6241',
  red = '#d54e36',
  tapeYellow = '#ffd94f',
  shade = '#18234270'

const rad = (deg: number) => (deg * Math.PI) / 180
const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n))
const num = (v: unknown, fallback: number) =>
  typeof v === 'number' && Number.isFinite(v)
    ? v
    : typeof v === 'string' && v.trim() !== '' && Number.isFinite(+v)
      ? +v
      : fallback
const str = (v: unknown, fallback = '') =>
  typeof v === 'string' ? v : typeof v === 'number' ? String(v) : fallback
const list = (v: unknown) =>
  Array.isArray(v) ? v.filter((n): n is number => typeof n === 'number' && Number.isFinite(n)) : []
const flag = (v: unknown) => v === 1 || v === '1' || v === 'true' || v === 'yes' || (v as unknown) === true
/** The next round number at or above n: 1, 2 or 5 times a power of ten. */
function nice(n: number) {
  const power = 10 ** Math.floor(Math.log10(Math.max(n, 1e-6)))
  return ([1, 2, 5, 10].find((m) => m * power >= n - 1e-9) ?? 10) * power
}

// ---------- A 3 by 5 pixel font for scale numbers and short labels ----------

const glyphs: Record<string, string[]> = {}
for (const [chars, rows] of [
  ['0', '111/101/101/101/111'],
  ['1', '010/110/010/010/111'],
  ['2', '111/001/111/100/111'],
  ['3', '111/001/111/001/111'],
  ['4', '101/101/111/001/001'],
  ['5', '111/100/111/001/111'],
  ['6', '111/100/111/101/111'],
  ['7', '111/001/001/010/010'],
  ['8', '111/101/111/101/111'],
  ['9', '111/101/111/001/111'],
  ['A', '010/101/111/101/101'],
  ['B', '110/101/110/101/110'],
  ['C', '011/100/100/100/011'],
  ['D', '110/101/101/101/110'],
  ['E', '111/100/110/100/111'],
  ['F', '111/100/110/100/100'],
  ['G', '011/100/101/101/011'],
  ['H', '101/101/111/101/101'],
  ['I', '111/010/010/010/111'],
  ['J', '001/001/001/101/010'],
  ['K', '101/101/110/101/101'],
  ['L', '100/100/100/100/111'],
  ['M', '10001/11011/10101/10001/10001'],
  ['N', '1001/1101/1011/1001/1001'],
  ['O', '010/101/101/101/010'],
  ['P', '110/101/110/100/100'],
  ['Q', '010/101/101/110/011'],
  ['R', '110/101/110/101/101'],
  ['S', '011/100/010/001/110'],
  ['T', '111/010/010/010/010'],
  ['U', '101/101/101/101/111'],
  ['V', '101/101/101/101/010'],
  ['W', '10001/10001/10101/11011/10001'],
  ['X', '101/101/010/101/101'],
  ['Y', '101/101/010/010/010'],
  ['Z', '111/001/010/100/111'],
  ['m', '00000/11110/10101/10101/10101'],
  ['c', '000/011/100/100/011'],
  ['.', '0/0/0/0/1'],
  [':', '0/1/0/1/0'],
  ['-', '000/000/111/000/000'],
  ['+', '000/010/111/010/000'],
  ['/', '001/001/010/100/100'],
  ['°', '111/101/111/000/000'],
  [' ', '00/00/00/00/00'],
] as const)
  glyphs[chars] = rows.split('/')

function textWidth(s: string) {
  let w = -1
  for (const ch of s) w += (glyphs[ch] ?? glyphs[' ']).at(0)!.length + 1
  return Math.max(0, w)
}

// ---------- Drawing tools ----------

type Pen = ReturnType<typeof pen>
function pen(ctx: Ctx, s: number) {
  const tools = painter(ctx)
  const snap = (n: number) => Math.round(n * s) / s
  /** A box set to the device pixel, finer than the art grid. Used for everything the player measures. */
  function fine(x: number, y: number, w: number, h: number, c: string) {
    const x0 = snap(x),
      y0 = snap(y)
    ctx.fillStyle = c
    ctx.fillRect(x0, y0, Math.max(1 / s, snap(x + w) - x0), Math.max(1 / s, snap(y + h) - y0))
  }
  function fineLine(x: number, y: number, x2: number, y2: number, c: string, t = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x), Math.abs(y2 - y)) * s))
    ctx.fillStyle = c
    for (let i = 0; i <= n; i++)
      ctx.fillRect(snap(x + ((x2 - x) * i) / n - t / 2), snap(y + ((y2 - y) * i) / n - t / 2), t, t)
  }
  /** Draws grid art with its origin moved to a true, device-pixel position. */
  function at(x: number, y: number, draw: () => void) {
    ctx.save()
    ctx.translate(snap(x), snap(y))
    draw()
    ctx.restore()
  }
  /** `align` 0 puts x at the left of the text, 0.5 at its middle, 1 at its right. */
  function text(s: string, x: number, y: number, c: string, align = 0, k = 1) {
    let left = Math.round(x - textWidth(s) * k * align + 0.01)
    for (const ch of s) {
      const rows = glyphs[ch] ?? glyphs[' ']
      rows.forEach((row, j) => {
        for (let i = 0; i < row.length; i++)
          if (row[i] === '1') tools.box(left + i * k, Math.round(y) + j * k, k, k, c)
      })
      left += (rows[0].length + 1) * k
    }
  }
  function clip(x: number, y: number, w: number, h: number, draw: () => void) {
    ctx.save()
    ctx.beginPath()
    ctx.rect(x, y, w, h)
    ctx.clip()
    draw()
    ctx.restore()
  }
  /** A pointed oval from (x, y) along angle a. `fat` says how far along it is widest. */
  function lobe(x: number, y: number, a: number, len: number, wid: number, c: string, fat = 0.5) {
    const pts: number[] = [],
      cs = Math.cos(a),
      sn = Math.sin(a),
      k = Math.log(0.5) / Math.log(fat)
    for (const side of [1, -1])
      for (let i = 0; i <= 8; i++) {
        const u = side > 0 ? i / 8 : 1 - i / 8
        const w = wid * Math.sin(Math.PI * u ** k) * side
        pts.push(x + cs * u * len - sn * w, y + sn * u * len + cs * w)
      }
    tools.shape(c, ...pts)
  }
  function ring(x: number, y: number, r: number, c: string) {
    for (let i = 0; i < 40; i++) {
      const a = (i * Math.PI) / 20
      tools.box(x + Math.cos(a) * r, y + Math.sin(a) * r, 1, 1, c)
    }
  }
  return { ...tools, ctx, s, fine, fineLine, at, text, clip, lobe, ring }
}

interface Stage {
  W: number
  H: number
  scene: Scene
  state: SceneState
  p: Pen
  /** Paints the unchanging part once per scene and size, then reuses it on every frame. */
  base(paint: (p: Pen) => void, extra?: string): void
}

// ---------- Scales ----------

const decimals = (step: number) =>
  [0, 1, 2].find((places) => Math.abs(step * 10 ** places - Math.round(step * 10 ** places)) < 1e-6) ?? 3
const label = (v: number, places: number) => {
  const s = v.toFixed(places)
  return +s === 0 ? '0' : s
}
const mod = (k: number, m: number) => ((k % m) + m) % m
/**
 * How many divisions lie between numbered marks: the smallest round step (1, 2, 2.5 or 5 times a power of
 * ten) that is a whole number of divisions and keeps the numbers from touching.
 */
function numbering(division: number, pxPerDivision: number, widest: (places: number) => number) {
  for (let power = -3; power < 6; power++)
    for (const m of [1, 2, 2.5, 5]) {
      const step = m * 10 ** power,
        every = Math.round(step / division)
      if (every < 1 || Math.abs(every - step / division) > 1e-6) continue
      if (every * pxPerDivision >= widest(decimals(step)) + 4) return { every, places: decimals(step) }
    }
  return { every: 1e9, places: 0 }
}

interface Tape {
  x: number
  y: number
  h: number
  /** Pixels per unit. */
  ppu: number
  from: number
  to: number
  /** A mark is drawn at every division. */
  division: number
  ticks: 'top' | 'bottom'
  /** Top of the numbers. Left out, they sit inside the tape beside the marks. */
  labelY?: number
  labelColour?: string
  /** Numbers that would be cut off outside this span are left out, so no number is ever half shown. */
  within?: [number, number]
  /** Leave the zero unnumbered, where a zero line is drawn another way. */
  noZero?: boolean
}
function tape(p: Pen, t: Tape) {
  const X = (v: number) => t.x + (v - t.from) * t.ppu
  const perDivision = t.division * t.ppu
  p.fine(X(t.from), t.y, (t.to - t.from) * t.ppu, t.h, tapeYellow)
  p.fine(X(t.from), t.ticks === 'top' ? t.y + t.h - 1 : t.y, (t.to - t.from) * t.ppu, 1, '#d9a531')
  const { every, places } = numbering(t.division, perDivision, (places) => textWidth(label(t.to, places)))
  const long = Math.min(4, t.h - 1),
    short = Math.max(1, long - 2)
  const first = Math.ceil(t.from / t.division - 1e-6),
    last = Math.floor(t.to / t.division + 1e-6)
  for (let k = first; k <= last; k++) {
    const major = mod(k, every) === 0,
      half = every % 2 === 0 && mod(k, every / 2) === 0
    if (perDivision < 2 && !major && !half) continue
    const len = major ? long : half ? long - 1 : short,
      x = X(k * t.division)
    p.fine(x - 0.5, t.ticks === 'top' ? t.y : t.y + t.h - len, 1, len, ink)
    if (!major || (t.noZero && k === 0)) continue
    const s = label(k * t.division, places),
      // The small nudge keeps every number on the same side of a half pixel, so they sit evenly.
      left = Math.round(x - textWidth(s) / 2 + 0.01)
    if (t.within && (left < t.within[0] || left + textWidth(s) > t.within[1])) continue
    p.text(
      s,
      left,
      t.labelY ?? (t.ticks === 'top' ? t.y + long + 1 : t.y + t.h - long - 6),
      t.labelColour ?? ink,
    )
  }
}

/** A magnified look at the tape where a shadow ends, as if the player had walked up to the tip. */
function tipLens(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  tip: number,
  division: number,
  unit: string,
  seed: number,
  narrow: boolean,
) {
  // Wide enough marks that a number fits on every one or every other one.
  const perDivision = clamp(textWidth(label(tip, decimals(division))) + 4, 9, 13),
    across = Math.floor((w - 4) / perDivision),
    ppu = perDivision / division
  // The window starts on a mark near the tip but not always the same number of marks before it.
  let from = (Math.round(tip / division) - Math.floor(across / 2) + (mod(seed, 3) - 1)) * division
  from = Math.max(from, -1.6 * division)
  const X = (v: number) => x + (v - from) * ppu
  const tapeY = y + h - 15
  p.box(x - 2, y - 2, w + 4, h + 4, ink)
  p.box(x - 1, y - 1, w + 2, h + 2, white)
  p.clip(x, y, w, h, () => {
    p.box(x, y, w, h, '#a9d749')
    const r = rng(seed + 11)
    for (let i = 0; i < w * 0.7; i++) {
      const gx = x + r(w),
        gy = y + r(h)
      p.box(gx, gy, 1, 2 + r(2), i % 3 ? '#77b149' : '#d5ee6a')
    }
    tape(p, {
      x: X(Math.max(0, from)),
      y: tapeY,
      h: 13,
      ppu,
      from: Math.max(0, from),
      to: from + w / ppu,
      division,
      ticks: 'top',
      within: [x + 1, x + w - 1],
    })
    if (from < 0) {
      // The metal end of the tape, hooked at zero.
      p.fine(X(0) - 3, tapeY - 1, 3, 15, '#8d9fb7')
      p.fine(X(0) - 3, tapeY - 1, 1, 15, '#e8f7ff')
    }
    if (narrow) p.fine(X(Math.max(0, from)), tapeY - 5, X(tip) - X(Math.max(0, from)), 10, shade)
    else p.fine(x, y, X(tip) - x, h, shade)
    if (from < 0 && narrow) {
      p.box(X(0) - 2, y, 4, tapeY - y + 3, ink)
      p.box(X(0) - 1, y, 2, tapeY - y + 2, white)
      for (let by = tapeY - 6; by > y - 4; by -= 8) p.box(X(0) - 1, by, 2, 4, red)
    }
  })
  const tag = textWidth(unit) + 4
  p.box(x + w - tag - 1, y, tag + 1, 9, ink)
  p.box(x + w - tag, y, tag, 8, white)
  p.text(unit, x + w - tag + 2, y + 1, ink)
}

function leader(p: Pen, x: number, y: number, bx: number, by: number, bw: number) {
  p.ring(x, y, 4, white)
  p.fineLine(x - 3, y - 3, bx + 2, by, '#fffde4b0', 1 / p.s)
  p.fineLine(x + 3, y - 3, bx + bw - 2, by, '#fffde4b0', 1 / p.s)
}

// ---------- Shared scenery ----------

function daySky(p: Pen, W: number, horizon: number) {
  p.box(0, 0, W, horizon, '#7cd4ef')
  p.box(0, horizon * 0.42, W, horizon * 0.58 + 1, '#99e4ec')
  p.box(0, horizon * 0.7, W, horizon * 0.3 + 1, '#ccf6ec')
}
function hills(p: Pen, W: number, y: number) {
  for (let x = 4; x < W + 30; x += 37) p.oval(x, y, 30, 7 + (x % 10), '#78bf98')
  for (let x = 0; x <= W; x += 8) p.oval(x, y + 1, 6, 4 + (x % 5), '#438978')
}
function meadow(p: Pen, x: number, y: number, w: number, h: number, seed: number) {
  p.box(x, y, w, h, '#a9d749')
  const r = rng(seed + 5)
  for (let i = 0; i < (w * h) / 26; i++)
    p.box(x + r(w), y + r(h), 2, 1, i % 4 ? '#77b149' : i % 8 ? '#d5ee6a' : '#fff7aa')
}
function sun(p: Pen, x: number, y: number, r: number) {
  p.oval(x, y, r + 4, r + 4, '#fffc8a55')
  p.oval(x, y, r + 1, r + 1, gold)
  p.oval(x, y, r, r, yellow)
  p.oval(x - 1, y - 1, r - 2, r - 2, '#fff7ac')
}

// Crown colours from dark outline to highlight, in the palette family of forest.ts.
const crowns: Record<string, string[]> = {
  oak: ['#164942', '#207553', '#33904d', '#55ac4c', '#87c845'],
  willow: ['#29493d', '#388348', '#58a13d', '#80bc3f', '#cce55b'],
  birch: ['#276146', '#388348', '#58a13d', '#a6d840', '#e0ef78'],
  alder: ['#174549', '#185850', '#1d7458', '#268c57', '#39a557'],
  apple: ['#164942', '#19604c', '#33904d', '#55ac4c', '#b8df5c'],
  pine: ['#174549', '#185850', '#1d7458', '#39a557', '#69c551'],
  spruce: ['#12363d', '#174549', '#185850', '#1d7458', '#268c57'],
  autumn: ['#473947', '#a84c39', '#d96232', '#eb8633', '#ffd353'],
}
// Bark as dark crack, body and lit ridge.
const barks: Record<string, [string, string, string]> = {
  oak: ['#4a3632', '#7a5a45', '#a47b58'],
  willow: ['#4d453f', '#857564', '#b3a084'],
  birch: ['#33303a', '#e9e2d0', '#fffdf0'],
  alder: ['#2e2b30', '#5b5148', '#80705f'],
  apple: ['#513b37', '#8b6f5e', '#b39a80'],
  pine: ['#6a3b35', '#c8744a', '#eba066'],
  spruce: ['#4b2f31', '#8a5a48', '#b07e5e'],
}
const conifer = (taxon: string) => taxon === 'pine' || taxon === 'spruce'

/** A tree in side view, `h` pixels tall, its top straight above its base at (x, gy). Lit from the left. */
function sideTree(p: Pen, x: number, gy: number, h: number, taxon: string, seed: number, season: string) {
  const [dark, mid, light] = barks[taxon] ?? barks.oak
  const leafless = season === 'winter' && !conifer(taxon)
  const g = season === 'autumn' && !conifer(taxon) ? crowns.autumn : (crowns[taxon] ?? crowns.oak)
  const r = rng(seed + 3)
  const top = Math.round(gy - h)
  const tw = Math.max(
    1,
    Math.round(h * (taxon === 'oak' ? 0.1 : taxon === 'birch' || taxon === 'spruce' ? 0.05 : 0.07)),
  )
  const left = Math.round(x - tw / 2)
  const trunkTop = Math.round(
    gy - h * (taxon === 'spruce' ? 0.92 : taxon === 'pine' ? 0.86 : leafless ? 0.75 : 0.6),
  )
  p.box(left - 1, trunkTop, tw + 2, gy - trunkTop, dark)
  p.box(left, trunkTop, tw, gy - trunkTop, mid)
  p.box(left, trunkTop, Math.max(1, Math.floor(tw / 3)), gy - trunkTop, light)
  if (taxon === 'birch')
    for (let y = gy - 2; y > trunkTop; y -= 3 + r(3)) p.box(left + r(tw), y, Math.max(1, tw / 2), 1, dark)
  if (h > 20) {
    p.box(left - 2, gy - 2, tw + 4, 2, dark)
    p.box(left - 1, gy - 2, tw + 2, 1, mid)
  }
  if (taxon === 'spruce') {
    // A narrow cone of drooping tiers.
    for (let i = 0; i < 5; i++) {
      const y0 = top + (h * 0.84 * i) / 5,
        y1 = top + (h * 0.84 * (i + 1.5)) / 5,
        w = h * (0.06 + 0.035 * (i + 1))
      p.shape(g[0], x, y0 - 1, x + w + 1, y1 + 1, x - w - 1, y1 + 1)
      p.shape(g[2], x, y0, x + w, y1, x - w, y1)
      p.shape(g[3], x, y0, x - w * 0.2, y1, x - w, y1)
    }
    p.box(x, top, 1, 1, g[2])
    return
  }
  const shapes: Record<string, number[][]> = {
    oak: [
      [0, 0.3, 0.36, 0.3],
      [-0.22, 0.42, 0.24, 0.2],
      [0.22, 0.42, 0.24, 0.2],
      [0, 0.5, 0.33, 0.15],
    ],
    willow: [
      [0, 0.27, 0.33, 0.27],
      [-0.2, 0.4, 0.2, 0.2],
      [0.2, 0.4, 0.2, 0.2],
    ],
    birch: [
      [0, 0.25, 0.16, 0.25],
      [-0.1, 0.42, 0.13, 0.17],
      [0.1, 0.45, 0.13, 0.16],
    ],
    alder: [
      [0, 0.33, 0.18, 0.33],
      [0, 0.52, 0.22, 0.2],
    ],
    apple: [
      [0, 0.3, 0.4, 0.3],
      [-0.24, 0.42, 0.22, 0.18],
      [0.24, 0.42, 0.22, 0.18],
    ],
    pine: [
      [0, 0.11, 0.25, 0.11],
      [-0.14, 0.2, 0.16, 0.08],
      [0.16, 0.22, 0.16, 0.08],
    ],
  }
  const blobs = (shapes[taxon] ?? shapes.oak).map(([dx, cy, rx, ry]) => {
    const b = Math.max(1, Math.round(ry * h))
    return [Math.round(x + dx * h), top + Math.round(cy * h - ry * h) + b, Math.max(1, Math.round(rx * h)), b]
  })
  if (leafless) {
    // Bare boughs reaching to where the crown's edge would be.
    blobs.forEach(([cx, cy, rx, ry], b) => {
      for (let i = 0; i < 6; i++) {
        const a = -Math.PI * (0.1 + 0.8 * ((i + r(0.6)) / 6))
        const ex = cx + Math.cos(a) * rx,
          ey = cy + Math.sin(a) * ry
        const mx = (x + ex) / 2 + (ex - x) * 0.15,
          my = (trunkTop + b * 2 + ey) / 2 + 2
        p.line(x, trunkTop + b * 2, mx, my, dark)
        p.line(mx, my, ex, ey, i % 2 ? dark : mid)
        p.line(mx, my, mx + (ex - x) * 0.2 + 2, my - ry * 0.45, mid)
      }
    })
    p.box(x, top, 1, 2, dark)
    return
  }
  for (const [cx, cy, rx, ry] of blobs) p.oval(cx, cy, rx + 1, ry + 1, g[0])
  for (const [cx, cy, rx, ry] of blobs) p.oval(cx, cy, rx, ry, g[1])
  for (const [cx, cy, rx, ry] of blobs) p.oval(cx - rx * 0.12, cy - ry * 0.15, rx * 0.8, ry * 0.78, g[2])
  for (const [cx, cy, rx, ry] of blobs) p.oval(cx - rx * 0.3, cy - ry * 0.35, rx * 0.5, ry * 0.45, g[3])
  for (const [cx, cy, rx, ry] of blobs)
    for (let i = 0; i < rx * ry * 0.2; i++) {
      const a = r(Math.PI * 2),
        d = Math.sqrt(r(1))
      const px = cx + Math.cos(a) * rx * d,
        py = cy + Math.sin(a) * ry * d
      p.box(px, py, 2, 1, g[py < cy - ry * 0.2 && px < cx + rx * 0.3 ? 4 : px > cx + rx * 0.2 ? 0 : 3])
    }
  if (taxon === 'willow')
    // Curtains of narrow leaves hanging toward the ground.
    for (let dx = -0.34; dx <= 0.34; dx += 0.045) {
      const cx = Math.round(x + dx * h),
        y0 = top + h * (0.3 + 0.35 * Math.abs(dx)),
        len = h * (0.3 + r(0.16))
      p.box(cx, y0, 1, len, g[(Math.round(dx * 100) & 1) + 1])
      p.box(cx, y0 + len - 2, 1, 2, g[4])
    }
  // The topmost point stays exactly at the tree's height.
  p.box(x, top, 1, 1, g[0])
}

// ---------- tree-shadow ----------

function treeShadow({ W, H, scene, p, base }: Stage): Hotspot[] {
  const q = scene.params
  const height = Math.max(0.5, num(q.height, 10))
  const elevation = clamp(num(q.sunElevation, 45), 2, 88)
  const slope = Math.tan(rad(elevation))
  const treeLen = Math.max(0, num(q.treeShadow, height / slope))
  const stickLen = Math.max(0, num(q.stickShadow, 1 / slope))
  const onStick = str(q.target) === 'stick'
  const tip = onStick ? stickLen : treeLen
  const max = Math.max(num(q.max, nice(tip * 1.25)), tip, 0.1)
  const division = num(q.division, onStick ? 0.1 : max > 30 ? 1 : 0.5)
  const season = str(q.season, 'summer')
  const gy = H - 16,
    x0 = 34
  const lensW = Math.min(88, Math.round(W * 0.47)),
    lensH = 34,
    lensX = W - lensW - 4
  // One scale for heights and lengths, so every angle in the picture is the true one.
  const tall = onStick ? 1 : height
  const S = Math.min((W - x0 - 8) / max, (gy - 21) / tall)
  const tipX = x0 + tip * S
  const cos = Math.cos(rad(elevation)),
    sin = Math.sin(rad(elevation))
  // The Sun sits on the line from the shadow's tip through the top of the thing that casts it.
  const reach = Math.min((tipX - 10) / cos, (gy - 10) / sin)
  const sunX = tipX - reach * cos,
    sunY = gy - reach * sin
  // In the tree's view the stick stands in the sunshine just past the tree's shadow.
  const gap = Math.max(1.5, max * 0.05)
  const stickX = (treeLen + gap + stickLen) * S + x0 < W - 4 ? x0 + (treeLen + gap) * S : 7
  base((p) => {
    daySky(p, W, gy)
    hills(p, W, gy - 3)
    sun(p, sunX, sunY, 5)
    meadow(p, 0, gy, W, 7, scene.seed)
    p.box(0, gy + 6, W, H - gy - 6, '#3f8a4a')
    p.box(0, gy + 6, W, 1, '#2f6f45')
    if (onStick) {
      // The tree stands to one side, far too tall to fit at this scale.
      const tw = clamp(height * 0.03 * S, 10, 34),
        tx = W - tw / 2 - 2
      const [dark, mid, light] = barks[scene.taxon] ?? barks.oak
      p.box(tx - tw / 2 - 1, 0, tw + 2, gy, dark)
      p.box(tx - tw / 2, 0, tw, gy, mid)
      p.box(tx - tw / 2, 0, tw / 4, gy, light)
      p.shape(dark, tx - tw / 2 - 5, gy, tx - tw / 2, gy - 7, tx + tw / 2, gy - 7, tx + tw / 2 + 5, gy)
    } else sideTree(p, x0, gy, height * S, scene.taxon, scene.seed, season)
  })
  tape(p, {
    x: x0,
    y: gy + 1,
    h: 5,
    ppu: S,
    from: 0,
    to: max,
    division,
    ticks: 'top',
    labelY: gy + 9,
    labelColour: white,
  })
  // The light ray that grazes the top and lands on the tip.
  const dash = (x: number, y: number, len: number) => {
    for (let d = 3; d < len; d += 5)
      p.fineLine(x - d * cos, y - d * sin, x - (d + 2.5) * cos, y - (d + 2.5) * sin, '#ffb52e', 1)
  }
  dash(tipX, gy, reach - 7)
  const pole = (x: number, tall: number, wide: number) => {
    p.fine(x - wide / 2 - 0.5, gy - tall - 0.5, wide + 1, tall + 0.5, ink)
    p.fine(x - wide / 2, gy - tall, wide, tall, white)
    // Red bands every 20 cm, like a surveyor's pole.
    for (let i = 0; i < 5; i += 2) p.fine(x - wide / 2, gy - (tall * (i + 1)) / 5, wide, tall / 5, red)
  }
  if (onStick) {
    p.fine(x0, gy, tip * S, 6, shade)
    pole(x0, S, 2)
  } else {
    p.fine(x0, gy, tip * S, 6, shade)
    p.fine(stickX, gy - 2, stickLen * S, 2, shade)
    pole(stickX, S, 1)
    dash(stickX + stickLen * S, gy - 1, Math.min(S / sin + 6, 14))
    const lx = clamp(stickX, 8, W - 8)
    p.text('1m', lx, gy - S - 8, ink, 0.5)
  }
  tipLens(p, lensX, 4, lensW, lensH, tip, division, str(q.unit, 'm'), scene.seed, onStick)
  leader(p, tipX, gy + 3, lensX, 4 + lensH + 1, lensW)
  return []
}

// ---------- tree-girth ----------

function bark(p: Pen, x: number, y: number, w: number, h: number, taxon: string, seed: number) {
  const [dark, mid, light] = barks[taxon] ?? barks.oak
  const r = rng(seed * 31 + 7)
  p.clip(x, y, w, h, () => {
    p.box(x, y, w, h, mid)
    if (taxon === 'birch') {
      // Papery white bark with dark breathing pores in rows and black diamonds.
      for (let i = 0; i < (w * h) / 60; i++) p.box(x + r(w), y + r(h), 3 + r(9), 1, i % 3 ? '#b8ad9c' : dark)
      for (let i = 0; i < (w * h) / 1300; i++) {
        const bx = x + r(w - 12),
          by = y + r(h - 8)
        p.shape(dark, bx, by + 3, bx + 6, by, bx + 12, by + 3, bx + 6, by + 7)
        p.box(bx + 3, by + 3, 6, 1, '#5d5560')
      }
      for (let i = 0; i < (w * h) / 500; i++) p.box(x + r(w), y + r(h), 6 + r(10), 1, light)
    } else if (taxon === 'pine' || taxon === 'apple' || taxon === 'spruce') {
      // Plates or scales with dark cracks between them.
      const size = taxon === 'pine' ? 13 : taxon === 'apple' ? 8 : 5
      for (let by = y - 2; by < y + h; by += size) {
        for (let bx = x - r(size); bx < x + w;) {
          const bw = size * (0.7 + r(0.9)),
            off = r(3) - 1
          p.box(bx, by + off, bw, size, dark)
          p.box(bx + 1, by + off + 1, bw - 1, size - 1, mid)
          p.box(bx + 1, by + off + 1, bw - 2, 1, light)
          p.box(bx + 1, by + off + 1, 1, size - 2, light)
          if (size > 6) p.box(bx + 3 + r(bw - 5), by + off + 3 + r(size - 5), 2, 1, dark)
          bx += bw
        }
      }
    } else {
      // Deep furrows running up the trunk.
      const spacing = taxon === 'alder' ? 5 : 7
      for (let fx = x + 1; fx < x + w; fx += spacing * (0.6 + r(0.9))) {
        let cx = fx
        for (let fy = y; fy < y + h; fy++) {
          if (r(1) < 0.3) cx += Math.round(r(2.4) - 1.2)
          if (r(1) < 0.035) {
            fy += 2 + r(5)
            continue
          }
          p.box(cx, fy, 2, 1, dark)
          p.box(cx + 2, fy, 1, 1, light)
          if (taxon === 'willow' && r(1) < 0.12) p.line(cx, fy, cx + 4 + r(3), fy + 4, dark)
        }
      }
    }
    // The trunk curves away at each side.
    for (let i = 0; i < 4; i++) {
      p.box(x, y, 10 - i * 3, h, '#1a1e3a22')
      p.box(x + w - 10 + i * 3, y, 10 - i * 3, h, '#1a1e3a2c')
    }
    p.box(x + 12, y, 2, h, '#ffffff14')
  })
}

function treeGirth({ W, H, scene, p, base }: Stage): Hotspot[] {
  const q = scene.params
  const girth = Math.max(0, num(q.girth, 100))
  const max = Math.max(num(q.max, nice(girth * 1.3)), girth)
  const division = num(q.division, 1)
  const xl = 12,
    xr = W - 12,
    ppu = 9 / division
  // Where the tape's zero comes round to meet the scale. It is not always in the same place.
  const zeroX = Math.round((xl + xr) / 2 + mod(scene.seed, 23) - 11)
  const from = girth - (zeroX - xl) / ppu
  const upper = Math.round(H / 2) - 13,
    lower = upper + 13
  base((p) => {
    p.box(0, 0, W, H, '#2f6f45')
    for (let i = 0; i < 9; i++) p.oval(mod(i * 53, W), mod(i * 37, H), 16, 12, i % 2 ? '#3f8a4a' : '#276146')
    p.box(xl - 1, 0, xr - xl + 2, H, ink)
    bark(p, xl, 0, xr - xl, H, scene.taxon, scene.seed)
    // How high the tape goes: chest height, 1.3 m up the trunk.
    const ix = W - 31,
      iy = H - 31
    p.box(ix - 1, iy - 1, 29, 29, ink)
    p.box(ix, iy, 27, 27, '#ccf6ec')
    p.box(ix, iy + 22, 27, 5, '#a9d749')
    p.box(ix + 4, iy, 6, 23, (barks[scene.taxon] ?? barks.oak)[1])
    p.box(ix + 4, iy, 1, 23, (barks[scene.taxon] ?? barks.oak)[0])
    p.box(ix + 3, iy + 9, 8, 2, tapeYellow)
    // A child for scale, 1.4 m tall, with the tape level with the chest.
    p.box(ix + 17, iy + 8, 4, 4, '#f2b98c')
    p.box(ix + 16, iy + 7, 6, 2, '#6b4a3a')
    p.box(ix + 16, iy + 12, 6, 6, '#e0574a')
    p.box(ix + 17, iy + 18, 2, 4, ink)
    p.box(ix + 20, iy + 18, 2, 4, ink)
    p.box(ix + 11, iy + 10, 5, 1, red)
    p.text('1.3m', ix + 12, iy + 1, ink)
  })
  const to = Math.min(max, from + (xr - xl) / ppu)
  const low = Math.max(0, from)
  p.box(xl, upper + 26, xr - xl, 2, '#1a1e3a55')
  tape(p, {
    x: xl + (low - from) * ppu,
    y: upper,
    h: 13,
    ppu,
    from: low,
    to,
    division,
    ticks: 'bottom',
    within: [xl + 8, xr - 8],
  })
  tape(p, {
    x: zeroX,
    y: lower,
    h: 13,
    ppu,
    from: 0,
    to: (xr - zeroX) / ppu,
    division,
    ticks: 'top',
    within: [zeroX, xr - 8],
    noZero: true,
  })
  p.fine(xl, lower, xr - xl, 1 / p.s, '#b8862a')
  // The metal end of the tape and its zero line.
  p.box(zeroX - 7, lower, 7, 13, ink)
  p.box(zeroX - 6, lower + 1, 6, 11, '#8d9fb7')
  p.box(zeroX - 6, lower + 1, 6, 2, '#e8f7ff')
  p.box(zeroX - 5, lower + 5, 3, 3, ink)
  p.fine(zeroX - 0.5, lower - 5, 1, 18, red)
  for (let i = 0; i < 4; i++) {
    p.box(xl + i * 2, upper, 2, 26, '#1a1e3a30')
    p.box(xr - 2 - i * 2, upper, 2, 26, '#1a1e3a30')
  }
  const unit = str(q.unit, 'cm'),
    tag = textWidth(unit) + 4
  p.box(xl + 3, upper - 10, tag + 2, 9, ink)
  p.box(xl + 4, upper - 9, tag, 7, white)
  p.text(unit, xl + 6, upper - 8, ink)
  return []
}

// ---------- tree-core ----------

function treeCore({ W, H, scene, state, p, base }: Stage): Hotspot[] {
  const rings = list(scene.params.rings).map((w) => Math.max(0.05, w))
  const n = rings.length
  const total = rings.reduce((a, b) => a + b, 0) || 1
  const x0 = 12,
    rowW = W - 2 * x0
  // Long cores are cut into lengths and mounted in rows, bark first, as in a tree-ring lab. One scale for
  // the whole core, so a ring half as wide is drawn half as wide. More rows give a bigger scale, so rows
  // are added until the narrower rings (the fifth narrowest in a hundred) are wide enough to tell apart.
  const narrow = [...rings].sort((a, b) => a - b)[Math.floor(n / 5)] ?? 1
  const maxRows = Math.max(1, Math.floor((H - 13) / 8))
  let rows = 1
  while (rows < maxRows && ((rowW * rows) / total) * narrow < 4.5) rows++
  let ppmm = Math.min(8, (rowW * rows) / total)
  let place: { x: number; row: number; w: number }[] = []
  for (let tries = 0; tries < 80; tries++, ppmm *= 0.985) {
    place = []
    let row = 0,
      x = 0
    // Index n - 1 is this year's ring, next to the bark.
    for (let i = n - 1; i >= 0; i--) {
      const w = rings[i] * ppmm
      if (x + w > rowW + 0.01 && x > 0) {
        row++
        x = 0
      }
      place[i] = { x, row, w }
      x += w
    }
    if (row < rows) {
      rows = row + 1
      break
    }
  }
  const pitch = clamp(Math.floor((H - 13) / rows), 8, 20),
    coreH = pitch - (pitch > 12 ? 9 : pitch > 9 ? 5 : 3)
  const top = Math.round((H - rows * pitch - 4) / 2) + 6
  const rowY = (row: number) => top + row * pitch
  const ends: number[] = []
  place.forEach((b) => (ends[b.row] = Math.max(ends[b.row] ?? 0, b.x + b.w)))
  base((p) => {
    // A bench top with a grooved mount for each length of core.
    p.box(0, 0, W, H, '#b9824f')
    const r = rng(scene.seed + 2)
    for (let y = 0; y < H; y += 3) p.box(0, y + r(2), W, 1, y % 2 ? '#c48f5a' : '#a9713f')
    for (let i = 0; i < 9; i++) p.box(r(W), r(H), 12 + r(30), 1, '#99643a')
    for (let row = 0; row < rows; row++) {
      const y = rowY(row),
        w = ends[row] ?? 0
      p.box(x0 - 3, y - 1, w + 6, coreH + 2, '#523425')
      p.box(x0, y, w, coreH, '#f3d9a4')
      p.box(x0, y, w, Math.max(1, Math.floor(coreH / 5)), '#fff0c6')
      p.box(
        x0,
        y + coreH - Math.max(1, Math.floor(coreH / 5)),
        w,
        Math.max(1, Math.floor(coreH / 5)),
        '#dcb97d',
      )
    }
    if (n) {
      // Bark at the start, the pith (the tree's first year) at the far end.
      p.box(x0 - 3, rowY(0) - 1, 4, coreH + 2, '#4a3632')
      p.box(x0 - 3, rowY(0) + 1, 2, 2, '#7a5a45')
      p.box(x0 - 2, rowY(0) + coreH - 3, 2, 2, '#7a5a45')
      const end = x0 + (ends[rows - 1] ?? 0)
      p.box(end - 2, rowY(rows - 1) + coreH / 2 - 1, 2, 2, '#8a5a3c')
    }
    p.text('BARK', x0 - 3, rowY(0) - 8, white)
    const last = x0 + (ends[rows - 1] ?? 0)
    if (last + 22 < W) p.text('PITH', last + 5, rowY(rows - 1) + (coreH - 5) / 2, white)
    else p.text('PITH', last, rowY(rows - 1) + coreH + 2, white, 1)
  })
  const spots: Hotspot[] = []
  for (let i = 0; i < n; i++) {
    const { x, row, w } = place[i],
      y = rowY(row)
    // Each year ends in a thin band of dense, dark latewood on its bark side.
    if (w > 3.5) p.fine(x0 + x + 1, y, Math.min(1, w / 5), coreH, '#d9a868')
    p.fine(x0 + x, y, Math.max(1 / p.s, Math.min(1, w / 2.5)), coreH, '#8a5a3c')
    const years = n - i
    if (years % 10 === 0) {
      // Pencil dots beside every tenth ring from the bark: one for a ten, two for a fifty, three for a
      // hundred, the way people who count tree rings mark a core.
      const dots = years % 100 === 0 ? 3 : years % 50 === 0 ? 2 : 1
      for (let d = 0; d < dots; d++) p.fine(x0 + x + w / 2 - dots + d * 2 + 0.5, y + coreH + 1, 1, 1, white)
    }
    if (state.counted.includes(i)) p.fine(x0 + x + w / 2 - 0.5, y + coreH / 2 - 1, 1, 2, '#1f9a86')
    spots.push({ x: x0 + x + w / 2, y: y + coreH / 2, r: Math.max(w / 2 + 0.5, 2.5) })
  }
  return spots
}

// ---------- thermometer ----------

function thermometer({ W, H, scene, state, p, base }: Stage): Hotspot[] {
  const q = scene.params
  const min = num(q.min, -10),
    top = num(q.max, 40),
    max = top > min ? top : min + 50
  const value = clamp(num(q.value, 15), min, max)
  const division = num(q.division, 1)
  const where = str(q.where, 'air').toLowerCase()
  const wet = /water|river|stream/.test(where),
    shady = /shade/.test(where),
    sunny = /sun/.test(where) && !shady
  const tx = Math.round(W * 0.16),
    yTop = 10,
    yBot = H - 27
  const ppu = (yBot - yTop) / (max - min)
  const Y = (v: number) => yBot - (v - min) * ppu
  const lw = clamp(Math.round(W * 0.42), 64, 96),
    lx = W - lw - 6,
    ly = 6,
    lh = H - 12
  const surface = H - 34
  base((p) => {
    daySky(p, W, H)
    if (sunny) {
      sun(p, W * 0.3, 12, 7)
      for (let i = 0; i < 6; i++) {
        const a = rad(20 + i * 28)
        p.line(
          W * 0.3 + Math.cos(a) * 13,
          12 + Math.sin(a) * 13,
          W * 0.3 + Math.cos(a) * 19,
          12 + Math.sin(a) * 19,
          '#fff08a',
        )
      }
    }
    if (wet) {
      hills(p, W, surface - 2)
      p.box(0, surface, W, H - surface, water)
      p.box(0, surface, W, 1, mint)
      for (let i = 0; i < 20; i++)
        p.box(mod(i * 47, W), surface + 3 + mod(i * 13, H - surface - 4), 6, 1, i % 2 ? '#61d8ef' : '#1a7fbd')
    } else {
      hills(p, W, H - 16)
      meadow(p, 0, H - 12, W, 12, scene.seed)
    }
    if (shady) {
      // Leaves overhead keep direct sunlight off the glass.
      p.box(0, 0, W, H, '#1a2a4a30')
      const r = rng(scene.seed + 9)
      for (let i = 0; i < W / 5; i++) {
        const x = r(W),
          y = r(13)
        p.oval(x, y, 6 + r(5), 4 + r(3), i % 3 ? '#207553' : '#164942')
        p.oval(x - 1, y - 1, 3, 2, '#33904d')
      }
    }
    // The whole thermometer: a glass stem with a bulb of red spirit.
    p.box(tx - 4, yTop - 6, 9, yBot - yTop + 16, ink)
    p.box(tx - 3, yTop - 5, 7, yBot - yTop + 14, '#e8f7ff')
    p.box(tx - 3, yTop - 5, 2, yBot - yTop + 14, '#ffffff')
    p.oval(tx, yBot + 14, 5, 5, ink)
    p.oval(tx, yBot + 14, 4, 4, red)
    p.box(tx - 2, yBot + 11, 1, 2, '#ff9a80')
    p.box(tx - 1, yTop - 2, 2, yBot - yTop + 13, '#b9cbd6')
    if (wet) {
      p.box(tx - 6, surface, 13, H - surface, '#229adb70')
      p.box(tx - 7, surface, 15, 1, mint)
    }
  })
  // The column of spirit ends exactly at the temperature.
  p.fine(tx - 1, Y(value), 2, yBot + 11 - Y(value), red)
  const perDivision = division * ppu
  const { every, places } = numbering(division, perDivision, () => 6)
  for (let k = Math.ceil(min / division - 1e-6); k <= Math.floor(max / division + 1e-6); k++) {
    const major = mod(k, every) === 0,
      y = Y(k * division)
    if (!major && perDivision < 2) continue
    p.fine(tx + 1, y - 0.5 / p.s, major ? 3 : 2, 1 / p.s, ink)
    if (major) {
      const s = label(k * division, places)
      p.box(tx - 8 - textWidth(s), y - 4, textWidth(s) + 3, 7, '#fffde4c8')
      p.text(s, tx - 6, y - 3, ink, 1)
    }
  }
  // The magnified stretch of the scale around the top of the column.
  const perMark = 10,
    zoom = perMark / division,
    across = Math.floor((lh - 8) / perMark)
  const from = (Math.round(value / division) - Math.floor(across / 2) + (mod(scene.seed, 3) - 1)) * division
  const Z = (v: number) => ly + lh - 4 - (v - from) * zoom
  const gx = lx + Math.round(lw * 0.3),
    fine = decimals(division)
  p.fineLine(tx + 5, Y(value), lx - 2, ly + 2, '#fffde4b0', 1 / p.s)
  p.fineLine(tx + 5, Y(value), lx - 2, ly + lh - 2, '#fffde4b0', 1 / p.s)
  p.ring(tx, Y(value), 5, white)
  p.box(lx - 2, ly - 2, lw + 4, lh + 4, ink)
  p.box(lx - 1, ly - 1, lw + 2, lh + 2, white)
  p.clip(lx, ly, lw, lh, () => {
    p.box(lx, ly, lw, lh, '#f4ecd0')
    p.box(gx - 9, ly, 19, lh, '#8fa7bd')
    p.box(gx - 8, ly, 17, lh, '#dff2f7')
    p.box(gx - 8, ly, 3, lh, '#ffffff')
    p.box(gx + 6, ly, 3, lh, '#bfd9e4')
    p.box(gx - 3, ly, 7, lh, '#9fb6c6')
    p.box(gx - 2, ly, 5, lh, '#eef6f2')
    p.fine(gx - 2, Z(value), 5, ly + lh - Z(value), red)
    p.fine(gx - 2, Z(value), 1, ly + lh - Z(value), '#ff8a6c')
    for (let k = Math.ceil(from / division - 1); k <= from / division + across + 2; k++) {
      const v = k * division,
        y = Z(v)
      if (v < min - 1e-6 || v > max + 1e-6) continue
      const major = mod(k, 5) === 0
      p.fine(gx + 11, y - 0.5, major ? 12 : 8, 1, ink)
      p.text(label(v, fine), gx + 26, y - 2, ink)
      // Half marks help the eye judge between two lines.
      if (v + division / 2 <= max) p.fine(gx + 11, Z(v + division / 2) - 0.5 / p.s, 4, 1 / p.s, '#7485a1')
    }
  })
  const unit = str(q.unit, '°C'),
    tag = textWidth(unit) + 4
  p.box(lx + lw - tag - 1, ly, tag + 1, 9, ink)
  p.box(lx + lw - tag, ly, tag, 8, white)
  p.text(unit, lx + lw - tag + 2, ly + 1, ink)
  void state
  return []
}

// ---------- compass ----------

function compass({ W, H, scene, p, base }: Stage): Hotspot[] {
  const q = scene.params
  const bearing = mod(num(q.bearing, 0), 360)
  const length = Math.max(0, num(q.length, 1))
  // The dial is marked every 5 degrees. `division`, when given, belongs to the tape for the length.
  const division = num(q.bearingDivision, 5)
  const R = Math.min(Math.floor(H / 2) - 5, Math.floor(W * 0.27)),
    cx = R + 6,
    cy = Math.round(H / 2)
  const px = cx + R + 9,
    pw = W - px - 5
  const dir = (deg: number, r: number) => [cx + Math.sin(rad(deg)) * r, cy - Math.cos(rad(deg)) * r]
  const elevation = Math.atan2(1, Math.max(length, 0.01))
  const viewH = H - 12 - 34 - 9
  base((p) => {
    meadow(p, 0, 0, W, H, scene.seed)
    // The compass lies flat on the grass at the foot of the stick, seen from straight above.
    p.oval(cx + 1, cy + 2, R + 3, R + 3, '#3f6f3a')
    p.oval(cx, cy, R + 3, R + 3, ink)
    p.oval(cx, cy, R + 2, R + 2, '#c79a3f')
    p.oval(cx, cy, R, R, ink)
    p.oval(cx, cy, R - 1, R - 1, white)
    p.oval(cx, cy, R - 19, R - 19, '#f4ecd0')
    for (const [deg, name] of [
      [0, 'N'],
      [90, 'E'],
      [180, 'S'],
      [270, 'W'],
    ] as const) {
      const [x, y] = dir(deg, R - 24)
      p.text(name, x + 0.5, y - 2, deg ? ink : red, 0.5)
    }
    // The needle: its red end points north.
    const needle = Math.max(6, R - 31)
    p.shape(ink, cx - 4, cy, cx, cy - needle - 2, cx + 4, cy, cx, cy + needle + 2)
    p.shape(red, cx - 3, cy, cx, cy - needle, cx + 3, cy)
    p.shape('#8d9fb7', cx - 3, cy, cx, cy + needle, cx + 3, cy)
    p.shape('#ff8a6c', cx - 3, cy, cx, cy - needle, cx, cy)
    // A side view of the stick and its shadow, so the length has a meaning.
    const gy = 6 + viewH - 6
    p.box(px - 1, 5, pw + 2, viewH + 2, ink)
    p.clip(px, 6, pw, viewH, () => {
      daySky(p, px + pw, gy)
      meadow(p, px, gy, pw, 6, scene.seed + 1)
    })
  })
  // Shadows are soft at the edges, so this one is drawn smooth rather than in hard pixels.
  const [ex, ey] = dir(bearing, R * 3),
    ctx = p.ctx
  p.clip(0, 0, px - 3, H, () => {
    ctx.save()
    ctx.globalAlpha = 0.5
    ctx.strokeStyle = '#182342'
    ctx.lineWidth = 3.4
    ctx.beginPath()
    ctx.moveTo(cx, cy)
    ctx.lineTo(ex, ey)
    ctx.stroke()
    ctx.restore()
  })
  const places = decimals(division)
  for (let k = 0; k < Math.round(360 / division); k++) {
    const deg = k * division,
      major = mod(deg, 30) < 1e-6,
      half = mod(deg, 10) < 1e-6
    const [x, y] = dir(deg, R - 1),
      [x2, y2] = dir(deg, R - (major ? 7 : half ? 5 : 3))
    p.fineLine(x, y, x2, y2, ink, major ? 1 : 1 / p.s)
    if (major) {
      const [tx, ty] = dir(deg, R - 13)
      p.text(label(deg, places), tx + 0.5, ty - 2, ink, 0.5)
    }
  }
  // The foot of the stick, seen end on.
  p.oval(cx, cy, 3, 3, ink)
  p.oval(cx, cy, 2, 2, '#e9c48a')
  p.box(cx - 1, cy - 1, 1, 1, white)
  // Side view to scale: a 1 m stick, the ray past its top, the shadow on the tape.
  const gy = 6 + viewH - 6,
    sx = px + 9
  const S = Math.min((pw - 16) / Math.max(length, 0.2), viewH - 14)
  const tipX = sx + length * S
  p.clip(px, 6, pw, viewH, () => {
    p.fine(sx, gy + 1, pw - 12, 3, tapeYellow)
    p.fine(sx, gy, length * S, 5, shade)
    p.fine(sx - 1.5, gy - S - 0.5, 3, S + 0.5, ink)
    p.fine(sx - 1, gy - S, 2, S, white)
    for (let i = 0; i < 5; i += 2) p.fine(sx - 1, gy - (S * (i + 1)) / 5, 2, S / 5, red)
    for (let d = 3; d < S / Math.sin(elevation) + 8; d += 5)
      p.fineLine(
        tipX - d * Math.cos(elevation),
        gy - d * Math.sin(elevation),
        tipX - (d + 2) * Math.cos(elevation),
        gy - (d + 2) * Math.sin(elevation),
        '#ffb52e',
        1 / p.s,
      )
    p.text('1m', sx + 3, gy - S / 2 - 2, ink)
  })
  const lensY = H - 6 - 34
  tipLens(p, px, lensY, pw, 34, length, num(q.division, 0.1), str(q.unit, 'm'), scene.seed, true)
  p.fineLine(tipX, gy + 3, px + 2, lensY - 2, '#fffde4b0', 1 / p.s)
  p.fineLine(tipX, gy + 3, px + pw - 2, lensY - 2, '#fffde4b0', 1 / p.s)
  return []
}

// ---------- river-float ----------

// When each cork was let go. `state.time` may be a stopwatch that starts at zero with the cork, or a clock
// that was already running when the player pressed start. Remembering the last frame of each float lets the
// cork wait at the first stake until `state.running`, whichever of the two the caller keeps.
const floats = new Map<string, { start: number; gone: number; last: number; moving: boolean }>()
/** Seconds the cork has been afloat. */
function afloat(key: string, time: number, running: boolean) {
  let f = floats.get(key)
  // A clock that jumps back, or skips ahead while the cork waits, means the view was closed or reset: the
  // cork goes back to the start.
  if (f && (time < f.last - 1e-6 || (!running && time > f.last + 2))) f = undefined
  if (!f) {
    // Seen for the first time already moving: the time given is the time afloat.
    f = { start: running ? 0 : time, gone: 0, last: time, moving: running }
    if (floats.size > 32) floats.delete(floats.keys().next().value!)
    floats.set(key, f)
  }
  if (running) {
    // Let go on this frame: the float starts from the last frame it was seen waiting.
    if (!f.moving) f.start = time < f.last ? 0 : f.last
    f.gone = Math.max(0, time - f.start)
  } else if (!f.moving && f.gone === 0) f.start = time
  f.moving = running
  f.last = time
  // With a stopwatch the time afloat is the time given, to the frame it was stopped on.
  return f.start === 0 ? Math.max(0, time) : f.gone
}

function riverFloat({ W, H, scene, state, p, base }: Stage): Hotspot[] {
  const q = scene.params
  const speed = Math.max(0, num(q.speed, 0.6)),
    distance = Math.max(0.5, num(q.distance, 10)),
    bank = str(q.bank, 'straight')
  const x1 = 26,
    ppm = (W - x1 - 30) / distance,
    x2 = x1 + distance * ppm
  const far = 13,
    near = H - 26,
    lane = near - 12
  base((p) => {
    const r = rng(scene.seed + 21)
    p.box(0, far, W, near - far, '#1f8fd0')
    p.box(0, far + (near - far) * 0.25, W, (near - far) * 0.5, water)
    // Far bank.
    meadow(p, 0, 0, W, far, scene.seed)
    p.box(0, far - 1, W, 2, '#4f9874')
    p.box(0, far + 1, W, 1, '#17699c')
    for (let i = 0; i < W / 14; i++) {
      const x = r(W)
      p.oval(x, far - 5 - r(3), 4 + r(3), 3, '#33904d')
      p.oval(x - 1, far - 6 - r(3), 2, 1, '#87c845')
    }
    // Near bank, shaped by how the river treats it.
    meadow(p, 0, near, W, H - near, scene.seed + 4)
    if (bank === 'inner') {
      // The slow inside of a bend: the river drops sand and gravel here and the water is shallow.
      p.box(0, near - 7, W, 7, '#4fb4e0')
      for (let x = 0; x < W; x += 2) {
        const d = 3 + Math.round(2 * Math.sin(x / 17) + Math.sin(x / 5))
        p.box(x, near - d, 2, d + 4, '#e8d59a')
        p.box(x, near - d, 2, 1, '#fff3c4')
      }
      for (let i = 0; i < W / 3; i++) p.box(r(W), near - 2 + r(5), 2, 1, i % 3 ? '#b9a373' : '#8d8a86')
    } else if (bank === 'outer') {
      // The fast outside of a bend: the river cuts under the bank and the water is deep.
      p.box(0, near - 8, W, 8, '#17699c')
      for (let x = 0; x < W; x += 3) {
        const d = Math.round(1.5 + Math.sin(x / 9) + Math.sin(x / 4))
        p.box(x, near - 1 + d, 3, 4, '#5a3a2e')
        p.box(x, near + 3 + d, 3, 1, '#8a5a3c')
        p.box(x, near - 1 + d, 3, 1, '#2c2030')
      }
      for (let i = 0; i < W / 9; i++) p.box(r(W), near + 4 + r(2), 2, 2, '#55ac4c')
    } else {
      p.box(0, near - 1, W, 2, '#17699c')
      p.box(0, near + 1, W, 2, '#8a6a4a')
      p.box(0, near + 1, W, 1, '#c9a66b')
    }
    // Two stakes and the line between them.
    for (const [x, c] of [
      [x1, red],
      [x2, '#3f6fd0'],
    ] as const) {
      p.box(x - 2, near + 7, 4, 9, ink)
      p.box(x - 1, near + 8, 2, 7, '#e9c48a')
      p.shape(ink, x + 1, near + 6, x + 9, near + 9, x + 1, near + 13)
      p.shape(c, x + 2, near + 8, x + 7, near + 9, x + 2, near + 11)
    }
  })
  // The current: streaks slide downstream at the river's speed, a little slower beside the banks.
  const r = rng(scene.seed + 8)
  const travelled = speed * state.time * ppm
  for (let i = 0; i < (W * (near - far)) / 190; i++) {
    const y = far + 4 + r(near - far - 9),
      edge = Math.min(y - far, near - y) / (near - far)
    const rate = y > lane - 4 ? 1 : 0.75 + edge
    const x = mod(r(W + 24) + travelled * rate, W + 24) - 12
    p.fine(x, y, 4 + r(5), 1, i % 3 ? '#61d8ef' : mint)
  }
  // Sight lines straight across the water from each stake.
  for (const x of [x1, x2])
    for (let y = far + 2; y < near + 7; y += 4) p.fine(x - 0.5 / p.s, y, 1 / p.s, 2, '#fffde4d0')
  // The measured stretch along the bank.
  p.fine(x1, near + 18, x2 - x1, 1, white)
  for (let m = 0; m <= distance + 1e-6; m++)
    p.fine(x1 + m * ppm - 0.5 / p.s, near + 16, 1 / p.s, m % 5 ? 3 : 5, white)
  const span = label(distance, decimals(distance)) + ' m'
  p.box((x1 + x2) / 2 - textWidth(span) / 2 - 2, near + 14, textWidth(span) + 4, 9, '#3f8a4a')
  p.text(span, (x1 + x2) / 2, near + 16, white, 0.5)
  // The cork float has gone exactly speed times its time afloat past the first stake.
  const cork = x1 + speed * afloat(`${scene.seed}|${speed}|${distance}`, state.time, state.running) * ppm
  if (cork < W + 8)
    p.at(cork, lane, () => {
      if (state.running) {
        p.line(-4, -2, -9, -4, '#bff3ffb0')
        p.line(-4, 2, -9, 4, '#bff3ffb0')
      }
      p.oval(0, 1, 4, 3, '#17699c')
      p.oval(0, 0, 4, 3, ink)
      p.oval(0, 0, 3, 2, '#c98a54')
      p.box(-2, -2, 3, 1, '#f0c58a')
      p.box(0, -3, 1, 3, red)
    })
  return []
}

// ---------- stones ----------

/**
 * What a ring stone marks, read from where it stands: due north or south, or where the Sun comes up and goes
 * down at the turning points of the year. North of east or west is the summer side, south is the winter side.
 */
function stoneWord(azimuth: number) {
  const a = mod(azimuth, 360),
    fromNorth = a < 180 ? a : 360 - a
  if (fromNorth < 3) return 'NORTH'
  if (fromNorth > 177) return 'SOUTH'
  if (Math.abs(fromNorth - 90) < 3) return 'EQUINOX'
  return fromNorth < 90 ? 'SUMMER' : 'WINTER'
}

function stones({ W, H, scene, p, base }: Stage): Hotspot[] {
  const q = scene.params
  const sunAz = num(q.sunAzimuth, 90),
    marks = list(q.stones),
    setting = /set|dusk|even/i.test(str(q.event)),
    // The stones' names (SUMMER, WINTER, EQUINOX) are the answer of the stone calendar: blank plates until it is earned.
    named = num(q.named, 0) === 1
  // A flat panorama: equal steps of azimuth are equal steps across the picture.
  const field = 110,
    perDegree = W / field
  const centre = sunAz + (mod(scene.seed, 5) - 2) * 9
  const X = (az: number) => W / 2 + (mod(az - centre + 180, 360) - 180) * perDegree
  const horizon = Math.round(H * 0.5),
    strip = H - 12
  base((p) => {
    const bands = setting
      ? ['#33305e', '#5f4184', '#a5507f', '#e8663f', '#ffa23f', '#ffd27a']
      : ['#3d4a86', '#6a62a8', '#b983b5', '#f49a7a', '#ffc27a', '#ffe9a8']
    bands.forEach((c, i) => p.box(0, (horizon * i) / bands.length, W, horizon / bands.length + 1, c))
    const r = rng(scene.seed + 6)
    for (let i = 0; i < 5; i++) {
      const x = r(W),
        y = 4 + r(horizon * 0.5)
      p.box(x, y, 14 + r(16), 2, setting ? '#ffb07a' : '#ffd9c2')
      p.box(x + 3, y + 2, 8 + r(10), 1, setting ? '#c2607a' : '#d99ab0')
    }
    // Far hills, then the dewy grass of the ring.
    for (let x = -10; x < W + 30; x += 23) p.oval(x, horizon + 2, 22, 3 + mod(x * 7, 5), '#4b4a70')
    p.box(0, horizon, W, strip - horizon, '#3c5a4a')
    for (let y = horizon; y < strip; y += 2)
      for (let i = 0; i < W / 6; i++)
        p.box(r(W), y + r(2), 2, 1, y < horizon + 6 ? '#56724b' : i % 3 ? '#31503f' : '#56724b')
  })
  // The Sun, low on the skyline. Its disc is drawn much larger than its true half degree so it can be seen.
  p.at(X(sunAz), horizon - 5, () => {
    p.oval(0, 0, 12, 12, '#fff0a030')
    p.oval(0, 0, 9, 9, '#fff0a050')
    p.oval(0, 0, 6, 6, setting ? '#ff7a3a' : gold)
    p.oval(0, 0, 5, 5, setting ? '#ffb347' : yellow)
    p.oval(-1, -1, 3, 3, '#fff7ac')
  })
  p.box(0, horizon, W, 1, '#2c3d4a')
  // A faint line of light on the dew straight below the Sun, to sight along.
  for (let y = horizon + 1; y < strip; y += 2) p.fine(X(sunAz) - 0.5 / p.s, y, 1 / p.s, 1, '#ffe9a8a0')
  // Outer stones stand against the sky; from the centre stone their tops reach the skyline. Each is as wide
  // as 4 degrees to either side, so the Sun is over a stone when the line of light runs into it.
  const wide = Math.max(4, Math.round(4 * perDegree))
  const plates: number[][] = []
  marks
    .map((az, i) => ({ az, i, x: X(az) }))
    .filter(({ x }) => x > -wide && x < W + wide)
    .sort((a, b) => a.x - b.x)
    .forEach(({ az, i, x }) => {
      const r = rng(scene.seed + i * 17 + 1),
        top = -Math.floor(r(3)),
        lean = Math.floor(r(3)) - 1,
        foot = Math.round(H * 0.22)
      p.at(x, horizon, () => {
        p.oval(1, foot, wide + 4, 2, '#22344088')
        p.shape(
          '#1c2233',
          -wide,
          foot,
          -wide + 1,
          top + 4,
          lean - 2,
          top,
          lean + 2,
          top,
          wide,
          top + 5,
          wide,
          foot,
        )
        p.shape('#39425a', -wide + 2, foot, -wide + 2, top + 5, lean - 1, top + 2, lean, foot)
        p.line(-wide + 1, top + 4, lean - 2, top, setting ? '#ffb07a' : '#ffe0a8')
        p.line(lean - 2, top, lean + 2, top, setting ? '#ffb07a' : '#ffe0a8')
      })
      // A name plate at the foot of each stone, where there is room for it.
      const word = named ? stoneWord(az) : '',
        size = word ? textWidth(word) + 4 : 11
      const left = Math.round(clamp(x - size / 2, 1, W - size - 1))
      if (x < 2 || x > W - 2 || plates.some(([a, b]) => left < b + 2 && left + size > a - 2)) return
      plates.push([left, left + size])
      p.box(left, horizon + foot + 3, size, 9, '#141a2a')
      p.box(left + 1, horizon + foot + 4, size - 2, 7, '#2b3550')
      if (word) p.text(word, left + 2, horizon + foot + 5, '#e8edf7')
    })
  // A strip of bearings under the view.
  p.box(0, strip, W, H - strip, ink)
  p.box(0, strip, W, 1, '#51617b')
  const names = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
  for (let deg = Math.ceil((centre - field / 2) / 5) * 5; deg <= centre + field / 2; deg += 5) {
    const d = mod(deg, 360),
      x = X(deg)
    p.fine(
      x - 0.5 / p.s,
      strip + 1,
      d % 10 ? 1 / p.s : 1,
      d % 45 === 0 || d % 30 === 0 ? 4 : d % 10 ? 2 : 3,
      white,
    )
    if (d % 45 === 0) p.text(names[d / 45], x, strip + 6, yellow, 0.5)
    else if (d % 30 === 0) p.text(String(d), x, strip + 6, white, 0.5)
  }
  return []
}

// ---------- leaf ----------

function paper(p: Pen, W: number, H: number) {
  // A page of the field notebook, squared so sizes can be compared.
  p.box(0, 0, W, H, '#f4e9c8')
  for (let x = 9; x < W; x += 10) p.box(x, 0, 1, H, '#eadcb4')
  for (let y = 9; y < H; y += 10) p.box(0, y, W, 1, '#eadcb4')
  p.box(0, 0, W, 2, '#e0cf9e')
  p.box(0, H - 2, W, 2, '#d6c38d')
}

interface LeafInk {
  fill: string
  lit: string
  edge: string
  vein: string
}
/**
 * A flat leaf from its base at (x, y) along angle a. `half(u)` is the half width at u along the midrib, as a
 * fraction of the length.
 */
function blade(
  p: Pen,
  x: number,
  y: number,
  a: number,
  len: number,
  half: (u: number) => number,
  c: LeafInk,
  veins: number,
  notch = 0,
) {
  const cs = Math.cos(a),
    sn = Math.sin(a),
    n = 90
  const at = (u: number, w: number) => [x + cs * u * len - sn * w * len, y + sn * u * len + cs * w * len]
  const outline: number[] = [],
    upper: number[] = []
  for (let i = 0; i <= n; i++) outline.push(...at(i / n, half(i / n)))
  if (notch) outline.push(...at(1 - notch, 0))
  for (let i = n; i >= 0; i--) outline.push(...at(i / n, -half(i / n)))
  p.shape(c.fill, ...outline)
  for (let i = 0; i <= n; i++) upper.push(...at(i / n, -half(i / n) * 0.97))
  upper.push(...at(1 - notch, 0), ...at(0, 0))
  p.shape(c.lit, ...upper)
  for (let i = 0; i + 3 < outline.length; i += 2)
    p.line(outline[i], outline[i + 1], outline[i + 2], outline[i + 3], c.edge)
  const [tx, ty] = at(1 - notch, 0)
  for (let k = 1; k <= veins; k++) {
    const u = 0.05 + (k / (veins + 1)) * 0.84,
      u2 = Math.min(0.97, u + 0.12)
    for (const side of [1, -1]) {
      const [x1, y1] = at(u, 0),
        [x2, y2] = at(u2, side * half(u2) * 0.82)
      p.line(x1, y1, x2, y2, c.vein)
    }
  }
  p.line(x, y, tx, ty, c.vein, len > 60 ? 2 : 1)
}
const saw = (u: number, teeth: number, depth: number) => 1 + depth * (((u * teeth) % 1) - 0.6)

function leaf({ W, H, scene, base }: Stage): Hotspot[] {
  const q = scene.params
  const kind = str(q.shape, 'oval'),
    toothed = str(q.margin) === 'toothed',
    evergreen = flag(q.evergreen)
  base((p) => {
    paper(p, W, H)
    const r = rng(scene.seed + 13)
    if (kind === 'needle-pairs') {
      // Scots pine: stiff, slightly twisted needles in pairs, each pair held at its base in a papery sheath.
      const twig = [W * 0.05, H * 0.9, W * 0.62, H * 0.8]
      p.line(twig[0] + 1, twig[1] + 3, twig[2] + 1, twig[3] + 3, '#d6c38d', 5)
      const long = Math.min(W * 0.5, H * 0.7)
      const pairs = [0, 1, 2].map((i) => {
        const t = 0.2 + i * 0.3
        return {
          x: twig[0] + (twig[2] - twig[0]) * t,
          y: twig[1] + (twig[3] - twig[1]) * t - 2,
          a: rad(-76 + i * 18 + r(5)),
          len: long * (0.86 + r(0.14)),
        }
      })
      const needle = (
        x: number,
        y: number,
        a: number,
        len: number,
        turn: number,
        paint: (x: number, y: number, nx: number, ny: number, s: number) => void,
      ) => {
        for (let s = 0; s < len; s += 2) {
          // Each needle bows a little away from its partner.
          const dir = a + turn * (0.6 + Math.sin((s / len) * Math.PI))
          const nx = x + Math.cos(dir) * 2,
            ny = y + Math.sin(dir) * 2
          paint(x, y, nx, ny, s)
          x = nx
          y = ny
        }
      }
      for (const { x, y, a, len } of pairs)
        for (const d of [-1, 1])
          needle(x + 2, y + 3, a, len, d * rad(2.6), (x, y, nx, ny) => p.line(x, y, nx, ny, '#d6c38d', 2))
      p.line(twig[0], twig[1], twig[2], twig[3], '#5a3a2e', 5)
      p.line(twig[0], twig[1] - 1, twig[2], twig[3] - 1, '#9a6a48', 2)
      for (let t = 0.04; t < 1; t += 0.07)
        p.box(twig[0] + (twig[2] - twig[0]) * t, twig[1] + (twig[3] - twig[1]) * t + 1, 2, 1, '#3f2a26')
      for (const { x, y, a, len } of pairs) {
        for (const d of [-1, 1])
          needle(x, y, a, len, d * rad(2.6), (x, y, nx, ny, s) => {
            p.line(x, y, nx, ny, '#174549', s > len - 5 ? 1 : 3)
            if (s <= len - 5) p.line(x, y, nx, ny, d < 0 ? '#3f9a6a' : '#2b7d62', 1)
          })
        // The sheath that wraps the foot of the pair.
        const fx = Math.cos(a),
          fy = Math.sin(a)
        p.line(x - fx, y - fy, x + fx * 7, y + fy * 7, '#5a3a2e', 5)
        p.line(x, y, x + fx * 6, y + fy * 6, '#c99a6a', 3)
        for (let k = 1; k < 6; k += 2)
          p.line(x + fx * k - fy, y + fy * k + fx, x + fx * k + fy, y + fy * k - fx, '#8a5a3c', 1)
      }
    } else if (kind === 'needle-single') {
      // Norway spruce: short, stiff, pointed needles, each alone on its own woody peg, all round the twig.
      const x0 = W * 0.06,
        y0 = H * 0.84,
        x1 = W * 0.8,
        y1 = H * 0.3
      const a = Math.atan2(y1 - y0, x1 - x0),
        long = Math.hypot(x1 - x0, y1 - y0),
        needle = Math.min(H * 0.21, W * 0.12)
      const pegs: { x: number; y: number; lean: number; len: number; side: number }[] = []
      for (let s = 5, k = 0; s < long - 2; s += 3.4, k++) {
        const side = k % 3 === 2 ? 0 : k % 3 ? 1 : -1
        pegs.push({
          x: x0 + Math.cos(a) * s,
          y: y0 + Math.sin(a) * s,
          lean: a + (side ? side * rad(44 + r(26)) : rad(-14 + r(28))),
          len: needle * (side ? 0.82 + r(0.3) : 0.5 + r(0.2)),
          side,
        })
      }
      const draw = (g: (typeof pegs)[number], shadow: boolean) => {
        const sx = g.x + (g.side ? -Math.sin(a) * g.side * 2 : 0),
          sy = g.y + (g.side ? Math.cos(a) * g.side * 2 : 0)
        const ex = sx + Math.cos(g.lean) * g.len,
          ey = sy + Math.sin(g.lean) * g.len
        if (shadow) return p.line(sx + 2, sy + 3, ex + 2, ey + 3, '#d6c38d', 2)
        p.line(sx, sy, ex, ey, '#174549', 2)
        p.line(
          sx,
          sy,
          ex - Math.cos(g.lean) * 2,
          ey - Math.sin(g.lean) * 2,
          g.side < 0 ? '#39a557' : '#1d7458',
          1,
        )
        p.box(ex, ey, 1, 1, '#174549')
      }
      p.line(x0 + 2, y0 + 3, x1 + 2, y1 + 3, '#d6c38d', 4)
      for (const g of pegs) if (g.side) draw(g, true)
      for (const g of pegs) if (g.side) draw(g, false)
      p.line(x0, y0, x1, y1, '#5a3a2e', 4)
      p.line(x0, y0 - 1, x1, y1 - 1, '#a8704a', 1)
      // The pegs stay on the twig when the needles fall, which makes an old spruce twig feel rough.
      for (const g of pegs) p.box(g.x - 1, g.y - 1, 2, 2, g.side ? '#c99a6a' : '#8a5a3c')
      for (const g of pegs) if (!g.side) draw(g, false)
      p.oval(x1 + 2, y1 - 1, 3, 2, '#8a5a3c')
      p.box(x1 + 1, y1 - 2, 2, 1, '#d9a868')
    } else {
      const forms: Record<
        string,
        {
          half: (u: number) => number
          widest: number
          stalk: number
          veins: number
          notch?: number
          c: LeafInk
        }
      > = {
        // English oak: rounded lobes, a very short stalk and two small ears at the base.
        lobed: {
          half: (u) =>
            0.32 *
              Math.sin(Math.PI * u ** 1.3) ** 0.7 *
              (0.52 + 0.48 * Math.abs(Math.sin(Math.PI * (4.6 * u + 0.2))) ** 0.6) +
            (u < 0.06 ? 0.05 * Math.sin((Math.PI * u) / 0.06) : 0),
          widest: 0.32,
          stalk: 0.05,
          veins: 5,
          c: { fill: '#2f7d45', lit: '#55a34a', edge: '#164942', vein: '#b8df5c' },
        },
        // White willow: long and narrow, silky pale beneath.
        narrow: {
          half: (u) => 0.085 * Math.sin(Math.PI * u ** 0.85) ** 0.8 * (toothed ? saw(u, 36, 0.14) : 1),
          widest: 0.085,
          stalk: 0.05,
          veins: 9,
          c: { fill: '#4f8f58', lit: '#86bd74', edge: '#29493d', vein: '#dcedc8' },
        },
        // Silver birch: a triangle with a long point and teeth on its teeth.
        triangular: {
          half: (u) =>
            0.33 *
            (u < 0.2 ? Math.sqrt(u / 0.2) : ((1 - u) / 0.8) ** 0.9) *
            (toothed ? saw(u, 10, 0.2) * saw(u, 30, 0.1) : 1),
          widest: 0.34,
          stalk: 0.26,
          veins: 6,
          c: { fill: '#3f9648', lit: '#7cc24a', edge: '#1d5c3c', vein: '#d8f08a' },
        },
        // Common alder: round and leathery with a dent where the tip should be.
        round: {
          half: (u) =>
            0.43 *
            Math.sqrt(Math.max(0, 1 - (2 * Math.min(u, 0.93) - 1) ** 2)) *
            (toothed ? saw(u, 15, 0.09) : 1),
          widest: 0.44,
          stalk: 0.2,
          veins: 6,
          notch: 0.1,
          c: { fill: '#1f6a48', lit: '#3f914c', edge: '#12423a', vein: '#a6d07a' },
        },
        // Beech: an oval ending in a short point, the edge gently wavy and fringed with silky hairs, and many
        // straight veins side by side.
        beech: {
          half: (u) => 0.26 * Math.sin(Math.PI * u ** 0.85) ** 0.85 * (1 + 0.035 * Math.sin(u * 62)),
          widest: 0.27,
          stalk: 0.08,
          veins: 9,
          c: { fill: '#3a8a46', lit: '#6cb852', edge: '#1d5238', vein: '#d4ecb0' },
        },
        // Holly: thick, glossy and dark, the edge a zig-zag that ends in a sharp spine at every corner.
        holly: {
          half: (u) =>
            0.25 * Math.sin(Math.PI * u ** 0.9) ** 0.7 * (0.62 + 0.55 * Math.abs(((u * 8) % 1) * 2 - 1) ** 1.8),
          widest: 0.3,
          stalk: 0.1,
          veins: 5,
          c: { fill: '#1d5a40', lit: '#3f9a64', edge: '#0d2a27', vein: '#9ccaa4' },
        },
        // Apple: an oval with fine teeth.
        oval: {
          half: (u) => 0.27 * Math.sin(Math.PI * u ** 0.9) ** 0.8 * (toothed ? saw(u, 26, 0.07) : 1),
          widest: 0.28,
          stalk: 0.2,
          veins: 6,
          c: { fill: '#3f8a45', lit: '#72b550', edge: '#1d5238', vein: '#cbe88a' },
        },
      }
      const f = forms[scene.taxon] ?? forms[kind] ?? forms.oval
      const c = evergreen ? { ...f.c, fill: '#1d5a48', lit: '#2f7d55' } : f.c
      const a = rad(kind === 'narrow' ? -24 : -28),
        cs = Math.cos(a),
        sn = -Math.sin(a)
      const span = 1 + f.stalk
      const len = Math.min(
        (W * 0.86) / (cs * span + 2 * f.widest * sn),
        (H * 0.86) / (sn * span + 2 * f.widest * cs),
      )
      const bx = W / 2 - (cs * len * (1 - f.stalk)) / 2,
        by = H / 2 + (sn * len * (1 - f.stalk)) / 2
      const sx = bx - cs * len * f.stalk,
        sy = by + sn * len * f.stalk
      // A soft shadow on the page, then the stalk and the blade.
      blade(
        p,
        bx + 2,
        by + 3,
        a,
        len,
        f.half,
        { fill: '#dccb98', lit: '#dccb98', edge: '#dccb98', vein: '#dccb98' },
        0,
        f.notch,
      )
      p.line(sx + 2, sy + 3, bx + 2, by + 3, '#dccb98', 2)
      if (kind === 'narrow') {
        // A second leaf turned over to show its silvery underside.
        const a2 = a - rad(27)
        blade(
          p,
          sx + 3,
          sy - 2,
          a2,
          len * 0.6,
          f.half,
          { fill: '#b7ceb4', lit: '#d9e8d2', edge: '#6f927a', vein: '#f4faee' },
          8,
        )
        p.line(sx - cs * 8, sy + sn * 8 + 3, sx + 6, sy - 3, '#7a5a3a', 3)
        p.line(sx - cs * 8, sy + sn * 8 + 2, sx + 6, sy - 4, '#b98a5a', 1)
      }
      p.line(sx, sy, bx, by, c.edge, 3)
      p.line(sx, sy, bx, by, kind === 'triangular' ? '#b98a5a' : c.vein, 1)
      blade(p, bx, by, a, len, f.half, c, f.veins, f.notch)
    }
    if (kind.startsWith('needle')) {
      // A small winter view answers whether the needles stay on: green under snow, or a bare twig.
      const cw = 34,
        ch = 26,
        cx = W - cw - 5,
        cy = 5
      p.box(cx - 1, cy - 1, cw + 2, ch + 2, ink)
      p.box(cx, cy, cw, ch, '#bfe3f2')
      p.box(cx, cy + ch - 6, cw, 6, white)
      p.box(cx, cy + ch - 7, cw, 1, '#dff2f7')
      for (let i = 0; i < 7; i++)
        p.box(cx + 2 + mod(i * 13 + scene.seed, cw - 4), cy + 2 + mod(i * 7, ch - 12), 1, 1, white)
      p.line(cx + 3, cy + ch - 9, cx + cw - 5, cy + 9, '#5a3a2e', 2)
      for (let s = 3; s < cw - 9; s += 3) {
        const tx = cx + 3 + s,
          ty = cy + ch - 9 - (s * (ch - 18)) / (cw - 8)
        if (evergreen) {
          p.line(tx, ty, tx + 2, ty - 5, '#1d7458', 1)
          p.line(tx, ty + 1, tx + 3, ty + 4, '#174549', 1)
        }
        if (s % 6 === 3) p.box(tx - 1, ty - (evergreen ? 4 : 1), 3, 1, white)
      }
    }
  })
  return []
}

// ---------- shrub ----------

const shrubLooks: Record<string, { cane: string[]; leaf: string[]; thorns: boolean }> = {
  bramble: { cane: ['#5a2f4a', '#8a4a66'], leaf: ['#164942', '#2a7044', '#4f9d4c', '#a6d07a'], thorns: true },
  hazel: { cane: ['#5a4034', '#8a6a52'], leaf: ['#1d5c3c', '#3f9648', '#6fb84c', '#c3e76c'], thorns: false },
  bilberry: {
    cane: ['#3a6a3a', '#6aa84a'],
    leaf: ['#1d5c3c', '#4a9d48', '#7cc24a', '#d8f08a'],
    thorns: false,
  },
  dogrose: { cane: ['#4a5a34', '#7a9a4a'], leaf: ['#164942', '#2f7d45', '#58a84a', '#b8df5c'], thorns: true },
}

function shrub({ W, H, scene, state, p, base }: Stage): Hotspot[] {
  const q = scene.params
  const stage = str(q.state, 'bare'),
    count = Math.max(0, Math.round(num(q.count, 0)))
  const taxon = scene.taxon in shrubLooks ? scene.taxon : 'bramble'
  const look = shrubLooks[taxon]
  const r = rng(scene.seed + 17)
  // Hazel flowers (catkins) open on bare twigs in late winter, before the leaves.
  // The same rule the question uses: no leaves when the bush is not in leaf on this day of the year (the
  // scene sends `dayOfYear`, or a ready `leaf` fraction). With neither, only winter is leafless.
  const inLeafNow =
    q.dayOfYear !== undefined
      ? inLeaf(scene.taxon, num(q.dayOfYear, 0), scene.seed)
      : q.leaf !== undefined
        ? num(q.leaf, 1) >= 0.5
        : str(q.season) !== 'winter'
  const leafless = !inLeafNow || (taxon === 'hazel' && stage === 'flower')
  // A ripe bush also carries a few fruits that are not ready, so "count only the ripe ones" means something.
  // They come after the ripe ones in the list and are never hotspots.
  const unripe = stage === 'ripe' ? Math.min(3, Math.floor(count / 3)) : 0
  const wanted =
    stage === 'ripe'
      ? count + unripe
      : stage === 'bare'
        ? 0
        : count || (stage === 'flower' ? 6 : 5) + mod(scene.seed, 3)
  const canes = [
    [W * -0.04, H * 0.78, W * 0.45, H * 0.02, W * 1.04, H * 0.42],
    [W * 0.1, H * 1.06, W * 0.55, H * 0.5, W * 1.05, H * 0.86],
  ]
  const on = ([x0, y0, cx, cy, x1, y1]: number[], t: number) => [
    (1 - t) ** 2 * x0 + 2 * t * (1 - t) * cx + t * t * x1,
    (1 - t) ** 2 * y0 + 2 * t * (1 - t) * cy + t * t * y1,
  ]
  // Fruits and flowers hang on short stalks off the canes, far enough apart to tell one from the next.
  const spots: { x: number; y: number; sx: number; sy: number }[] = []
  let apart = 17
  for (let tries = 0; spots.length < wanted && tries < 6000; tries++) {
    if (tries % 300 === 299) apart = Math.max(7, apart * 0.88)
    const cane = canes[Math.floor(r(2))],
      t = 0.06 + r(0.9)
    const [sx, sy] = on(cane, t)
    const x = sx + r(26) - 13,
      y = sy + 5 + r(15)
    if (x < 9 || x > W - 9 || y < 9 || y > H - 8) continue
    if (spots.some((s) => Math.hypot(s.x - x, s.y - y) < apart)) continue
    spots.push({ x: Math.round(x), y: Math.round(y), sx, sy })
  }
  // However crowded the branch, every fruit that was asked for is drawn.
  for (let k = 0; spots.length < wanted; k++) {
    const [sx, sy] = on(canes[k % 2], 0.05 + mod(k * 0.381966, 0.9))
    spots.push({
      x: Math.round(clamp(sx, 9, W - 9)),
      y: Math.round(clamp(sy + 6 + (k % 3) * 5, 9, H - 8)),
      sx,
      sy,
    })
    apart = 7
  }
  const leafAt = (p: Pen, x: number, y: number, a: number, size: number) => {
    const [dark, mid, lit, vein] = look.leaf
    const one = (x: number, y: number, a: number, len: number, wid: number) => {
      p.lobe(x - Math.cos(a), y - Math.sin(a), a, len + 2, wid + 1, dark, 0.45)
      p.lobe(x, y, a, len, wid, mid, 0.45)
      p.lobe(x, y, a, len * 0.9, wid * 0.5, lit, 0.4)
      p.line(x, y, x + Math.cos(a) * len * 0.8, y + Math.sin(a) * len * 0.8, vein)
    }
    if (taxon === 'bramble') {
      // Leaves of three to five toothed leaflets.
      for (const d of [-0.9, 0, 0.9]) one(x, y, a + d, size * (d ? 0.8 : 1), size * 0.36)
    } else if (taxon === 'dogrose') {
      // Leaves of five to seven small leaflets in pairs.
      const ex = x + Math.cos(a) * size * 1.3,
        ey = y + Math.sin(a) * size * 1.3
      p.line(x, y, ex, ey, dark)
      for (let i = 1; i <= 3; i++) {
        const mx = x + (ex - x) * (i / 3.4),
          my = y + (ey - y) * (i / 3.4)
        if (i < 3) for (const d of [-1.1, 1.1]) one(mx, my, a + d, size * 0.5, size * 0.2)
        else one(mx, my, a, size * 0.55, size * 0.22)
      }
    } else if (taxon === 'bilberry') one(x, y, a, size * 0.55, size * 0.2)
    else one(x, y, a, size * 1.05, size * 0.5) // hazel: broad, round and soft
  }
  base((p) => {
    // Out of focus hedge and sky behind the branch.
    p.box(0, 0, W, H, '#bfeadf')
    const blur = rng(scene.seed + 4)
    for (let i = 0; i < 26; i++)
      p.oval(
        blur(W),
        blur(H),
        10 + blur(16),
        7 + blur(10),
        ['#a5dcc0', '#8fd0a8', '#d5f4e4', '#9bd6b4'][i % 4],
      )
    const draw = rng(scene.seed + 23)
    for (const cane of canes) {
      for (let t = 0; t < 1; t += 0.01) {
        const [x, y] = on(cane, t)
        p.box(x - 1, y - 1, 3, 3, look.cane[0])
      }
      for (let t = 0; t < 1; t += 0.01) {
        const [x, y] = on(cane, t)
        p.box(x - 1, y - 1, 2, 1, look.cane[1])
      }
      if (look.thorns)
        for (let t = 0.03; t < 1; t += 0.05 + draw(0.03)) {
          const [x, y] = on(cane, t),
            up = draw(1) < 0.5 ? -1 : 1
          p.line(x, y + up, x + 2, y + up * 4, look.cane[0])
          p.box(x + 2, y + up * 4, 1, 1, '#e8b0a0')
        }
      if (!leafless)
        for (let t = 0.02; t < 1; t += taxon === 'bilberry' ? 0.035 : 0.075) {
          const [x, y] = on(cane, t),
            [x2, y2] = on(cane, t + 0.01)
          const along = Math.atan2(y2 - y, x2 - x),
            side = draw(1) < 0.5 ? -1 : 1
          leafAt(p, x, y, along + side * (0.7 + draw(0.7)), (taxon === 'hazel' ? 13 : 12) * (0.8 + draw(0.4)))
        }
      else
        for (let t = 0.06; t < 1; t += 0.09) {
          // Winter buds, waiting.
          const [x, y] = on(cane, t)
          p.oval(x, y - 3, 1, 2, look.cane[1])
        }
    }
    spots.forEach(({ x, y, sx, sy }, i) => {
      p.line(sx, sy, x, y - 3, look.cane[0])
      if (stage === 'flower') {
        if (taxon === 'hazel') {
          // Male catkins shake out pollen; the tiny red tuft beside them is the female flower.
          for (const d of [-4, 0, 4]) {
            const len = 11 + mod(i + d, 4)
            p.box(x + d, y - 3, 2, len, '#a8922a')
            for (let k = 0; k < len; k += 2) p.box(x + d + ((k / 2) % 2), y - 3 + k, 1, 1, '#fff08a')
            p.box(x + d, y - 3 + len, 1, 1, '#a8922a')
          }
          p.box(x - 5, y - 6, 2, 2, look.cane[1])
          p.box(x - 6, y - 8, 1, 2, '#d8364e')
          p.box(x - 4, y - 8, 1, 2, '#d8364e')
        } else if (taxon === 'bilberry') {
          // Small waxy bells hanging mouth down.
          p.oval(x, y, 3, 3, '#a84a6a')
          p.oval(x, y, 2, 2, '#e58aa0')
          p.box(x - 1, y - 1, 1, 1, '#ffd0d8')
          p.box(x - 1, y + 3, 3, 1, '#a84a6a')
        } else {
          // Five petals round a boss of yellow stamens.
          const petal =
            taxon === 'dogrose' ? ['#d86a96', '#f7a8c4', '#fde3ea'] : ['#c9b4c4', '#fff5f0', '#ffffff']
          const size = taxon === 'dogrose' ? 7 : 6
          const at = (k: number, d: number) => {
            const a = rad(k * 72 - 90 + i * 20)
            return [Math.round(x + Math.cos(a) * size * d), Math.round(y + Math.sin(a) * size * d)]
          }
          for (let k = 0; k < 5; k++)
            p.oval(...(at(k, 0.68) as [number, number]), size * 0.5, size * 0.5, petal[0])
          for (let k = 0; k < 5; k++) {
            const [px, py] = at(k, 0.7)
            p.oval(px, py, size * 0.34, size * 0.34, petal[1])
            p.box(px, py, 1, 1, petal[2])
          }
          p.oval(x, y, 2, 2, '#c98a1e')
          p.box(x - 1, y - 1, 2, 2, '#ffd24a')
        }
      } else if (stage === 'picked') {
        // An empty stalk end where a fruit came away.
        p.box(x - 1, y - 3, 3, 1, look.leaf[1])
        p.box(x, y - 2, 1, 1, '#e8dcc0')
      } else {
        const ripe = stage === 'ripe' && i < count
        if (taxon === 'bramble') {
          // A blackberry is a knot of small juicy beads, green then red then black.
          const c = ripe ? ['#141024', '#2f2350', '#8f84c9'] : ['#7a1f3a', '#c8414a', '#ffa08a']
          p.oval(x, y + 1, ripe ? 4 : 3, ripe ? 5 : 4, c[0])
          for (const [dx, dy] of [
            [-2, -1],
            [1, -2],
            [-1, 2],
            [2, 1],
            [0, 0],
            [-2, 3],
            [1, 4],
          ])
            if (ripe || dy < 4) {
              p.box(x + dx, y + dy, 2, 2, c[1])
              p.box(x + dx, y + dy, 1, 1, c[2])
            }
          p.box(x - 2, y - 4, 5, 1, look.leaf[2])
        } else if (taxon === 'hazel') {
          // A nut sits in a ragged leafy cup.
          p.oval(x, y + 2, 4, 4, ripe ? '#6a3f24' : '#7a9a4a')
          p.oval(x, y + 2, 3, 3, ripe ? '#b9783f' : '#cfe08a')
          p.box(x - 2, y, 2, 2, ripe ? '#e9b47a' : '#f1f7b0')
          for (let k = -4; k <= 4; k += 2)
            p.box(x + k, y - 3 + Math.abs(k % 4) / 2, 2, 4, k % 4 ? '#8fb84a' : '#b8d86a')
          p.box(x - 4, y - 4, 9, 2, '#6f9a3a')
        } else if (taxon === 'bilberry') {
          // A round berry with a waxy bloom and a small crown opposite the stalk.
          p.oval(x, y, 4, 4, ripe ? '#14173a' : '#4a7a3a')
          p.oval(x, y, 3, 3, ripe ? '#2f3a8a' : '#9cc45a')
          p.oval(x - 1, y - 1, 1, 1, ripe ? '#8f9ae0' : '#e0f0a0')
          p.box(x - 1, y + 3, 3, 1, ripe ? '#0c0e24' : '#3a5a2a')
        } else {
          // A rose hip: a glossy flask with the dried flower tips still on its end.
          p.oval(x, y + 1, 4, 5, ripe ? '#7a1418' : '#3f6a2a')
          p.oval(x, y + 1, 3, 4, ripe ? '#d8362e' : '#7fae48')
          p.box(x - 2, y - 1, 1, 3, ripe ? '#ff9a7a' : '#c8e08a')
          p.box(x - 2, y + 6, 5, 1, '#3a2a22')
          p.box(x - 1, y + 7, 1, 1, '#3a2a22')
          p.box(x + 1, y + 7, 1, 1, '#3a2a22')
        }
      }
    })
  })
  if (stage !== 'ripe') return []
  for (const i of state.counted) {
    const s = i < count ? spots[i] : undefined
    if (!s) continue
    p.ring(s.x, s.y + 1, 7, white)
    p.line(s.x + 4, s.y - 6, s.x + 6, s.y - 4, white)
    p.line(s.x + 6, s.y - 4, s.x + 9, s.y - 8, white)
  }
  return spots.slice(0, count).map((s) => ({ x: s.x, y: s.y + 1, r: clamp(apart / 2, 4, 7) }))
}

// ---------- flowers ----------

const petals: [RegExp, string[]][] = [
  [/pink|rose|magenta/, ['#a8438a', '#e58ad0', '#ffc4ee']],
  [/purple|violet|mauve|lilac/, ['#6a3a98', '#b56fd6', '#e6b8f4']],
  [/yellow|gold/, ['#c98a1e', '#ffd23a', '#fff08a']],
  [/white|cream/, ['#b9c2d6', '#fffdf4', '#ffffff']],
  [/red|crimson/, ['#8a1f24', '#d8362e', '#ff8a6a']],
  [/blue/, ['#3a4a98', '#6a8ae0', '#b8d0ff']],
  [/orange/, ['#a8521e', '#f08a2a', '#ffc27a']],
]
const petalInk = (colour: string, fallback: string) =>
  (petals.find(([test]) => test.test(colour.toLowerCase())) ??
    petals.find(([test]) => test.test(fallback))!)[1]
const flowerDefaults: Record<string, string> = {
  clover: 'pink',
  dandelion: 'yellow',
  daisy: 'white',
  foxglove: 'purple',
  waterlily: 'white',
  bluebell: 'blue',
  sundew: 'red',
  reed: 'purple',
}

/** One flower head seen from above, at (x, y). Returns nothing; the insect lands on its centre. */
function bloomAbove(p: Pen, taxon: string, c: string[], x: number, y: number, i: number) {
  if (taxon === 'clover') {
    // A round head of many small pea flowers above three-part leaves with a pale mark.
    for (const a of [0.6, 2.7, 4.8]) {
      const lx = x + Math.cos(a + i) * 8,
        ly = y + Math.sin(a + i) * 7
      for (let k = 0; k < 3; k++) {
        const b = a + i + (k * Math.PI * 2) / 3
        p.oval(lx + Math.cos(b) * 3, ly + Math.sin(b) * 3, 3, 3, '#276146')
        p.oval(lx + Math.cos(b) * 3, ly + Math.sin(b) * 3, 2, 2, '#58a13d')
        p.box(lx + Math.cos(b) * 3, ly + Math.sin(b) * 3, 1, 1, '#cce55b')
      }
    }
    p.oval(x, y, 6, 6, c[0])
    p.oval(x, y, 5, 5, c[1])
    for (let k = 0; k < 14; k++) {
      const a = k * 2.4,
        d = 0.8 + (k % 4)
      p.box(x + Math.cos(a) * d, y + Math.sin(a) * d, 2, 1, k % 3 ? c[2] : c[0])
    }
  } else if (taxon === 'dandelion') {
    // A flat disc of strap-shaped florets over a rosette of jagged leaves.
    for (let k = 0; k < 6; k++) {
      const a = k * 1.05 + i
      p.lobe(x, y, a, 13, 3, '#276146', 0.6)
      p.lobe(x, y, a, 12, 2, '#58a13d', 0.6)
    }
    p.oval(x, y, 7, 7, c[0])
    for (let k = 0; k < 18; k++) {
      const a = (k * Math.PI) / 9
      p.line(x, y, x + Math.cos(a) * 6.5, y + Math.sin(a) * 6.5, k % 2 ? c[1] : c[2])
    }
    p.oval(x, y, 3, 3, c[1])
    p.oval(x, y, 1, 1, '#ffae2a')
  } else if (taxon === 'daisy') {
    // White rays round a yellow disc of tiny flowers.
    for (let k = 0; k < 14; k++) {
      const a = (k * Math.PI) / 7 + i
      p.lobe(x, y, a, 9, 2, c[0], 0.6)
      p.lobe(x, y, a, 8, 1.4, k % 2 ? c[1] : c[2], 0.6)
    }
    p.oval(x, y, 3, 3, '#c98a1e')
    p.oval(x, y, 2, 2, '#ffd23a')
    p.box(x - 1, y - 1, 1, 1, '#fff08a')
  } else if (taxon === 'foxglove') {
    // A spire seen from above: bells hang all down one side and open outward.
    p.oval(x, y + 9, 9, 4, '#276146')
    p.oval(x - 4, y + 8, 5, 2, '#58a13d')
    p.box(x, y - 8, 1, 17, '#3f7a3a')
    for (let k = 0; k < 5; k++) {
      const by = y - 8 + k * 4,
        s = 2 + k * 0.5,
        bx = x + (k % 2 ? -1 : 1) * (2 + s)
      p.oval(bx, by, s + 1, s, c[0])
      p.oval(bx, by, s, s - 1, c[1])
      if (k > 1) {
        p.oval(bx, by, s - 2, s - 2, c[2])
        p.box(bx, by, 1, 1, c[0])
      }
    }
  } else if (taxon === 'bluebell') {
    // A nodding spike seen from above: bells hang all down one side of an arching stem, over strap leaves.
    for (const a of [-2.4, -0.7, 0.9, 2.5]) {
      p.lobe(x, y, a + i * 0.3, 15, 2.6, '#276146', 0.6)
      p.lobe(x, y, a + i * 0.3, 14, 1.8, '#58a13d', 0.6)
    }
    p.line(x - 9, y + 5, x, y - 3, '#3f7a48')
    p.line(x, y - 3, x + 8, y + 2, '#3f7a48')
    for (let k = 0; k < 6; k++) {
      const bx = x - 7 + k * 3,
        by = y + 5 - Math.sin((k / 5) * Math.PI) * 7
      p.oval(bx, by, 2, 3, c[0])
      p.oval(bx, by, 1, 2, c[1])
      p.box(bx, by + 2, 1, 1, c[2])
    }
  } else if (taxon === 'sundew') {
    // A flat rosette of spoon-shaped leaves, each hair tipped with a bright drop of sticky dew.
    for (let k = 0; k < 8; k++) {
      const a = k * 0.785 + i,
        ex = x + Math.cos(a) * 8.5,
        ey = y + Math.sin(a) * 8.5
      p.lobe(x, y, a, 9, 2.8, '#7a1c24', 0.7)
      p.lobe(x, y, a, 8, 2, '#c03a30', 0.7)
      p.box(ex, ey, 1, 1, '#fff0ee')
      p.box(x + Math.cos(a) * 5, y + Math.sin(a) * 5, 1, 1, '#fff0ee')
    }
    p.oval(x, y, 2, 2, '#e8584a')
  } else if (taxon === 'reed') {
    // Long blades round a tight bunch of purple-brown plumes.
    for (let k = 0; k < 7; k++) {
      const a = k * 0.9 + i
      p.lobe(x, y, a, 13, 1.6, '#276146', 0.6)
      p.lobe(x, y, a, 12, 1, '#58a13d', 0.6)
    }
    p.oval(x, y, 5, 5, '#6a3a4a')
    p.oval(x - 1, y - 1, 4, 4, '#8a5a68')
    for (let k = 0; k < 14; k++) {
      const a = k * 0.45
      p.line(x, y, x + Math.cos(a) * 5, y + Math.sin(a) * 5, k % 2 ? '#b890a0' : '#6a3a4a')
    }
  } else if (taxon === 'waterlily') {
    // A floating pad with a slit, and a bowl of pointed petals round golden stamens.
    p.oval(x + 5, y + 4, 12, 9, '#1f6a48')
    p.oval(x + 5, y + 3, 11, 8, '#3f914c')
    p.shape('#1f8fd0', x + 5, y + 3, x + 18, y + 6, x + 18, y + 11)
    for (let ring = 0; ring < 2; ring++)
      for (let k = 0; k < 8; k++) {
        const a = (k * Math.PI) / 4 + ring * 0.39
        p.lobe(x, y, a, 9 - ring * 3, 2.6, c[0], 0.5)
        p.lobe(x, y, a, 8 - ring * 3, 1.8, ring ? c[2] : c[1], 0.5)
      }
    p.oval(x, y, 2, 2, '#c98a1e')
    p.oval(x, y, 1, 1, '#ffd23a')
  } else {
    for (let k = 0; k < 6; k++) {
      const a = (k * Math.PI) / 3
      p.lobe(x, y, a, 8, 3, c[0], 0.6)
      p.lobe(x, y, a, 7, 2, c[1], 0.6)
    }
    p.oval(x, y, 2, 2, '#ffd23a')
  }
}

// Which insects come to which flower follows the pollinator lists in src/living/taxa.ts.
const guests: Record<string, string[]> = {
  clover: ['bumblebee', 'honeybee', 'bumblebee'],
  dandelion: ['honeybee', 'butterfly', 'bumblebee'],
  daisy: ['butterfly', 'honeybee', 'hoverfly'],
  foxglove: ['bumblebee'],
  waterlily: ['hoverfly', 'honeybee'],
  bluebell: ['bumblebee', 'hoverfly'],
  sundew: ['hoverfly'],
  reed: ['hoverfly'],
}
function insect(p: Pen, kind: string, beat: number, flying: boolean) {
  const spread = flying && beat % 2 ? 1 : 0
  if (kind === 'butterfly') {
    // Wings open flat on a flower, half closed on the upstroke.
    const w = flying && beat % 2 ? 3 : 5
    for (const d of [-1, 1]) {
      p.shape('#a8521e', d, -1, d * (w + 2), -6, d * (w + 2), 0, d, 1)
      p.shape('#f08a2a', d, -1, d * (w + 1), -5, d * (w + 1), -1, d, 0)
      p.shape('#a8521e', d, 1, d * (w + 1), 1, d * w, 5, d, 3)
      p.shape('#ffc27a', d, 1, d * w, 2, d * (w - 1), 4, d, 2)
      p.box(d > 0 ? w : -w - 1, -5, 1, 1, white)
    }
    p.box(0, -3, 1, 7, '#3a2a22')
    p.box(-1, -5, 1, 2, '#3a2a22')
    p.box(1, -5, 1, 2, '#3a2a22')
    return
  }
  const wing = '#e8f7ffc0'
  p.oval(-3 - spread, 0, 2 + spread, 1, wing)
  p.oval(3 + spread, 0, 2 + spread, 1, wing)
  if (kind === 'bumblebee') {
    // Round and furry: black with yellow bands and a pale tail.
    p.oval(0, 0, 3, 4, '#1d1a22')
    p.box(-2, -3, 5, 2, '#ffcc33')
    p.box(-3, 0, 7, 1, '#ffcc33')
    p.box(-2, 3, 5, 2, '#fff6dc')
  } else if (kind === 'hoverfly') {
    // Slim and wasp striped, with large eyes and one pair of wings.
    p.box(-1, -4, 3, 9, '#1d1a22')
    for (const y of [-1, 1, 3]) p.box(-1, y, 3, 1, '#ffd23a')
    p.box(-1, -4, 3, 2, '#7a3a2a')
  } else {
    // Honeybee: amber with dark bands.
    p.box(-2, -4, 4, 9, '#3a2a22')
    p.box(-1, -3, 3, 8, '#d99a2b')
    for (const y of [0, 2, 4]) p.box(-2, y, 4, 1, '#3a2a22')
    p.box(-1, -4, 2, 2, '#3a2a22')
  }
}

function flowerPatch({ W, H, scene, state, p, base }: Stage): Hotspot[] {
  const q = scene.params
  const visitors = Math.max(0, Math.round(num(q.visitors, 0))),
    seconds = Math.max(1, num(q.seconds, 30))
  const taxon = scene.taxon
  const c = petalInk(str(q.colour), flowerDefaults[taxon] ?? 'pink')
  const r = rng(scene.seed + 29)
  const heads: number[][] = []
  const wanted = clamp(
    Math.round(num(q.count, (W * H) / 1500 + mod(scene.seed, 3))),
    3,
    Math.floor((W * H) / 900),
  )
  for (let tries = 0; heads.length < wanted && tries < 4000; tries++) {
    const x = Math.round(14 + r(W - 28)),
      y = Math.round(13 + r(H - 27))
    if (heads.every(([hx, hy]) => Math.hypot(hx - x, hy - y) > 27 - tries / 400)) heads.push([x, y])
  }
  base((p) => {
    if (taxon === 'waterlily') {
      p.box(0, 0, W, H, '#1f8fd0')
      for (let i = 0; i < (W * H) / 120; i++) p.box(r(W), r(H), 4 + r(6), 1, i % 2 ? '#61d8ef' : '#17699c')
    } else {
      p.box(0, 0, W, H, '#8fcf45')
      const g = rng(scene.seed + 30)
      for (let i = 0; i < (W * H) / 14; i++)
        p.box(g(W), g(H), 1, 2 + g(2), ['#77b149', '#a9d749', '#5c9d46', '#d5ee6a'][i % 4])
    }
    heads.forEach(([x, y], i) => bloomAbove(p, taxon, c, x, y, i))
  })
  // Each visit: fly in, settle on a flower for a moment, fly on. Times and places come from the seed.
  const v = rng(scene.seed + 31)
  // A short watch (10 real seconds standing for 30 in the field) runs three times fast, so each visitor sits
  // about three times as long as the field time would give, long enough to see and tap.
  const stay =
    seconds <= 12
      ? clamp(((seconds - 1.5) / Math.max(1, visitors)) * 0.9, 1.2, 2.8)
      : clamp(((seconds - 1.5) / Math.max(1, visitors)) * 0.75, 1.1, 2.6)
  const slot = Math.max(0, seconds - 1.2 - stay) / Math.max(1, visitors)
  const kinds = guests[taxon] ?? ['honeybee']
  const spots: Hotspot[] = []
  let last = -1
  for (let i = 0; i < visitors; i++) {
    const lands = 0.6 + (i + v(0.6)) * slot
    let head = Math.floor(v(heads.length))
    if (head === last) head = (head + 1) % heads.length
    last = head
    const from = v(Math.PI * 2),
      to = v(Math.PI * 2),
      kind = kinds[Math.floor(v(kinds.length))]
    const [hx, hy] = heads[head] ?? [W / 2, H / 2]
    const t = state.time - lands
    const sitting = t >= 0 && t <= stay
    spots.push(sitting ? { x: hx, y: hy, r: 9 } : { x: -1000, y: -1000, r: 0 })
    if (t < -0.9 || t > stay + 0.9) continue
    // Ease in along a curling path, sit, then leave another way.
    const away = t < 0 ? (-t / 0.9) ** 1.6 : t > stay ? ((t - stay) / 0.9) ** 1.6 : 0,
      a = t < 0 ? from : to
    const reach = Math.hypot(W, H) * 0.6 * away
    const x = hx + Math.cos(a + away * 1.2) * reach,
      y = hy + Math.sin(a + away * 1.2) * reach - (away ? 2 : 0)
    p.at(x, y, () => {
      if (away) p.oval(1, 5, 3, 1, '#20304a40')
      insect(p, kind, Math.floor(state.time * 14 + i), away > 0)
      if (state.counted.includes(i)) {
        p.ring(0, 0, 8, white)
        p.line(4, -7, 6, -5, white)
        p.line(6, -5, 9, -9, white)
      }
    })
  }
  return spots
}

function flower({ W, H, scene, base }: Stage): Hotspot[] {
  const q = scene.params
  const taxon = scene.taxon
  const c = petalInk(str(q.colour), flowerDefaults[taxon] ?? 'pink')
  const k = Math.min(W / 160, H / 90)
  const cx = Math.round(W * 0.33),
    cy = Math.round(H * 0.42)
  const stem = ['#1d5c3c', '#3f9648', '#8fd04a']
  // The card on the right shows the one part that explains how this plant lives.
  const kx = Math.round(W * 0.66),
    ky = 5,
    kw = W - kx - 5,
    kh = H - 10,
    mid = kx + kw / 2
  base((p) => {
    const card = (title: string, paper = '#f4ecd0') => {
      p.box(kx - 1, ky - 1, kw + 2, kh + 2, ink)
      p.box(kx, ky, kw, kh, paper)
      p.box(kx, ky + kh - 9, kw, 9, '#f4ecd0')
      p.box(kx, ky + kh - 10, kw, 1, ink)
      p.text(title, mid, ky + kh - 7, ink, 0.5)
    }
    p.box(0, 0, W, H, '#bfeadf')
    const blur = rng(scene.seed + 4)
    for (let i = 0; i < 22; i++)
      p.oval(blur(W), blur(H), 12 + blur(16), 8 + blur(10), ['#a5dcc0', '#d5f4e4', '#9bd6b4'][i % 3])
    const stalk = (x: number, y: number, x2: number, y2: number, t = 3) => {
      p.line(x, y, x2, y2, stem[0], t + 1)
      p.line(x, y, x2, y2, stem[1], t - 1)
    }
    // Land plants stand in grass, so the picture shows where the plant grows.
    const grass = () => {
      meadow(p, 0, H - 9, W, 9, scene.seed)
      const g = rng(scene.seed + 9)
      for (let x = 1; x < W; x += 2 + g(3)) {
        const tall = 3 + g(7)
        p.line(x, H - 8, x + g(3) - 1, H - 8 - tall, ['#3f9648', '#77b149', '#5c9d46'][Math.floor(g(3))])
      }
    }
    if (taxon === 'daisy') {
      // Oxeye daisy: each white ray and each yellow dot in the middle is a whole small flower.
      stalk(cx, cy, cx - 6 * k, H + 2)
      grass()
      for (let i = 0; i < 22; i++) {
        const a = (i * Math.PI) / 11
        p.lobe(cx + Math.cos(a) * 7 * k, cy + Math.sin(a) * 7 * k, a, 27 * k, 4.2 * k, c[0], 0.62)
      }
      for (let i = 0; i < 22; i++) {
        const a = (i * Math.PI) / 11
        const bx = cx + Math.cos(a) * 7 * k,
          by = cy + Math.sin(a) * 7 * k
        p.lobe(bx, by, a, 26 * k, 3.2 * k, i % 2 ? c[1] : c[2], 0.62)
        p.line(
          bx + Math.cos(a) * 5 * k,
          by + Math.sin(a) * 5 * k,
          bx + Math.cos(a) * 19 * k,
          by + Math.sin(a) * 19 * k,
          '#dfe6f0',
        )
      }
      p.oval(cx, cy, 11 * k, 10 * k, '#a86a14')
      p.oval(cx, cy, 10 * k, 9 * k, '#f2b830')
      for (let i = 0; i < 70 * k; i++) {
        const a = i * 2.4,
          d = Math.sqrt(i / (70 * k)) * 9 * k
        p.box(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 0.9, 1, 1, i % 3 ? '#ffe37a' : '#c98a1e')
      }
      card('TINY FLOWERS')
      // One ray flower and three of the tube flowers from the yellow middle, lifted out of the head.
      const fy = ky + kh - 16
      p.lobe(kx + kw * 0.24, fy - 4, rad(-84), Math.min(kh - 30, 44 * k), 5 * k, c[0], 0.6)
      p.lobe(kx + kw * 0.24, fy - 4, rad(-84), Math.min(kh - 31, 43 * k), 4 * k, c[2], 0.6)
      p.box(kx + kw * 0.24 - 1, fy - 6, 3, 8, '#8fd04a')
      for (let i = 0; i < 3; i++) {
        const dx = Math.round(kx + kw * (0.5 + i * 0.17)),
          tall = Math.round((20 + (i % 2) * 6) * k)
        p.box(dx - 2, fy - tall, 5, tall, '#c98a1e')
        p.box(dx - 1, fy - tall, 3, tall, '#ffd23a')
        p.box(dx - 1, fy - tall, 1, tall, '#fff08a')
        for (const d of [-2, 0, 2]) p.box(dx + d, fy - tall - 2, 1, 2, '#ffe37a')
        p.line(dx, fy - tall - 2, dx - 2, fy - tall - 7, '#a86a14')
        p.line(dx, fy - tall - 2, dx + 2, fy - tall - 7, '#a86a14')
        p.box(dx - 1, fy, 3, 4, '#8fd04a')
      }
    } else if (taxon === 'dandelion') {
      // Dandelion: a head made only of strap-shaped flowers on a hollow stalk.
      stalk(cx, cy + 6 * k, cx + 4 * k, H + 2, 4)
      for (let i = 0; i < 9; i++)
        p.lobe(cx, cy + 6 * k, rad(40 + i * 12.5), 16 * k, 3 * k, i % 2 ? stem[0] : stem[1], 0.5)
      grass()
      for (let ring = 0; ring < 3; ring++) {
        const n = 26 - ring * 7,
          len = (30 - ring * 9) * k
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + ring * 0.2
          p.lobe(cx, cy, a, len, 3 * k, c[0], 0.75)
        }
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + ring * 0.2
          p.lobe(cx, cy, a, len - 1, 2.2 * k, (i + ring) % 2 ? c[1] : c[2], 0.75)
        }
      }
      p.oval(cx, cy, 5 * k, 5 * k, '#ffae2a')
      for (let i = 0; i < 12; i++)
        p.box(cx + Math.cos(i * 2.4) * 3 * k, cy + Math.sin(i * 2.4) * 3 * k, 1, 2, '#c98a1e')
      card('SEED', '#bfe3f2')
      // One seed drifting under its parachute of fine hairs.
      const fy = ky + kh * 0.66,
        top = ky + kh * 0.3
      for (let i = -5; i <= 5; i++) {
        const ex = mid + i * 0.085 * kw,
          ey = top - (1 - Math.abs(i) / 5) * 0.14 * kh
        p.line(mid, top + 0.12 * kh, ex, ey, i % 2 ? '#fffdf4' : '#e8eef4')
        p.box(ex, ey, 1, 1, white)
      }
      p.line(mid, top + 0.12 * kh, mid, fy, '#b9a06a')
      p.oval(mid, fy + 3 * k, 2 * k, 4 * k, '#5a4028')
      p.oval(mid, fy + 3 * k, 1 * k, 3 * k, '#8a6a3a')
      for (const [dx, dy] of [
        [-0.3, 0.12],
        [0.32, 0.5],
        [-0.34, 0.62],
      ])
        p.box(mid + dx * kw, ky + dy * kh, 4, 1, '#e8f7ff')
    } else if (taxon === 'clover') {
      // Red clover: a ball of small pea flowers above leaves in threes, each with a pale chevron.
      stalk(cx, cy, cx + 3 * k, H + 2)
      for (const [dx, dy, a] of [
        [-30, 26, 2.6],
        [30, 28, 0.5],
      ]) {
        stalk(cx + 2 * k, cy + 34 * k, cx + dx * k, cy + dy * k, 2)
        for (let i = 0; i < 3; i++) {
          const b = a + (i - 1) * 1.15
          const lx = cx + dx * k,
            ly = cy + dy * k
          p.lobe(lx, ly, b, 17 * k, 7 * k, stem[0], 0.55)
          p.lobe(lx, ly, b, 16 * k, 6 * k, stem[1], 0.55)
          const mx = lx + Math.cos(b) * 8 * k,
            my = ly + Math.sin(b) * 8 * k
          const tx = mx + Math.cos(b) * 3 * k,
            ty = my + Math.sin(b) * 3 * k
          p.line(mx - Math.sin(b) * 4 * k, my + Math.cos(b) * 4 * k, tx, ty, '#cfe8a0')
          p.line(mx + Math.sin(b) * 4 * k, my - Math.cos(b) * 4 * k, tx, ty, '#cfe8a0')
        }
      }
      grass()
      p.oval(cx, cy - 4 * k, 22 * k, 21 * k, c[0])
      const f = rng(scene.seed + 2)
      for (let i = 0; i < 46; i++) {
        const a = i * 2.4,
          d = Math.sqrt((i + 1) / 46) * 19 * k
        const x = cx + Math.cos(a) * d,
          y = cy - 4 * k + Math.sin(a) * d
        const out = Math.atan2(y - cy - 4 * k, x - cx) * 0.6 - Math.PI / 2 + f(0.5) - 0.25
        p.lobe(x, y + 3, out, 9 * k, 2.6 * k, c[0], 0.6)
        p.lobe(x, y + 3, out, 8 * k, 1.8 * k, i % 3 ? c[1] : c[2], 0.6)
      }
      card('ROOTS', '#8a5a3c')
      // A slice of soil: the roots carry small pink lumps where the helpful bacteria live.
      p.box(kx, ky, kw, 7, '#bfeadf')
      p.box(kx, ky + 6, kw, 2, '#77b149')
      const soil = rng(scene.seed + 6)
      for (let i = 0; i < kw * 0.5; i++)
        p.box(kx + soil(kw - 2), ky + 9 + soil(kh - 21), 2, 1, i % 2 ? '#6f4634' : '#a8744a')
      p.box(mid - 1, ky, 2, 8, stem[1])
      const root = (x: number, y: number, a: number, len: number, deep: number) => {
        const ex = x + Math.cos(a) * len,
          ey = Math.min(y + Math.sin(a) * len, ky + kh - 13)
        p.line(x, y, ex, ey, '#f1dcae', deep ? 1 : 2)
        // A lump part way along.
        const nx = x + (ex - x) * 0.6,
          ny = y + (ey - y) * 0.6
        p.oval(nx + 1, ny, 2, 2, '#a84a6a')
        p.oval(nx + 1, ny, 1, 1, '#ffb0c4')
        if (deep < 2) for (const turn of [-0.7, 0.6]) root(ex, ey, a + turn + soil(0.3), len * 0.62, deep + 1)
      }
      root(mid, ky + 7, rad(92), kh * 0.3, 0)
    } else if (taxon === 'foxglove') {
      // Foxglove: a tall spire of hanging bells, each with a spotted lip where a bee lands.
      const bell = (x: number, y: number, a: number, L: number, open: boolean) => {
        const cs = Math.cos(a),
          sn = Math.sin(a)
        const at = (u: number, v: number) => [x + cs * u * L - sn * v * L, y + sn * u * L + cs * v * L]
        const profile = [
          [0, 0.08],
          [0.12, 0.13],
          [0.45, 0.2],
          [0.8, 0.25],
          [1, 0.31],
        ]
        const body = (grow: number, shift: number) => [
          ...profile.flatMap(([u, v]) => at(u, -(v + grow) + shift)),
          ...[...profile].reverse().flatMap(([u, v]) => at(u, v + grow + shift)),
        ]
        p.shape(c[0], ...body(1.2 / L, 0))
        p.shape(c[1], ...body(0, 0))
        p.shape(
          c[2],
          ...profile.flatMap(([u, v]) => at(u, -v)),
          ...[...profile].reverse().flatMap(([u, v]) => at(u, -v * 0.35)),
        )
        if (open) {
          const rim = (rx: number, ry: number) =>
            Array.from({ length: 14 }, (_, i) =>
              at(1 + Math.cos((i * Math.PI) / 7) * rx, Math.sin((i * Math.PI) / 7) * ry),
            ).flat()
          p.shape(c[0], ...rim(0.13, 0.34))
          p.shape('#f8e4f4', ...rim(0.09, 0.28))
          const dots = rng(scene.seed + Math.round(y))
          for (let i = 0; i < 5; i++) {
            const [dx, dy] = at(1 + dots(0.1) - 0.05, 0.02 + dots(0.2))
            p.box(dx, dy, 1, 1, '#6a1f5a')
          }
        }
        // The green cup the bell hangs from.
        const [gx, gy] = at(-0.04, 0)
        p.lobe(gx, gy, a - 0.5, L * 0.22, L * 0.08, stem[0], 0.5)
        p.lobe(gx, gy, a + 0.5, L * 0.22, L * 0.08, stem[1], 0.5)
      }
      const sx = Math.round(W * 0.2)
      const lean = (y: number) => sx + (H - y) * 0.05
      stalk(sx, H + 2, lean(0), -2, 3)
      for (const [y, a] of [
        [0.86, 2.6],
        [0.95, 0.4],
      ]) {
        p.lobe(lean(H * y), H * y, a, 30 * k, 8 * k, stem[0], 0.5)
        p.lobe(lean(H * y), H * y, a, 29 * k, 7 * k, stem[1], 0.5)
      }
      grass()
      // Buds at the top open in turn from the bottom up.
      for (let i = 0; i < 3; i++) {
        const y = H * (0.05 + i * 0.045)
        p.lobe(lean(y), y, rad(30), (7 + i * 3) * k, (2 + i) * k, c[0], 0.5)
        p.lobe(lean(y), y, rad(30), (6 + i * 3) * k, (1.2 + i) * k, i ? c[1] : stem[2], 0.5)
      }
      const n = clamp(Math.round(num(q.parts, 5)), 3, 7)
      // Drawn from the bottom up, so each bell hangs over the one below it as on the real spire.
      for (let i = n - 1; i >= 0; i--) {
        const y = H * (0.2 + (i * 0.5) / (n - 1))
        p.line(lean(y), y, lean(y) + 4 * k, y + 1, stem[0], 2)
        bell(lean(y) + 4 * k, y + 1, rad(52 + (i % 2) * 8), (14 + i * 1.7) * k, true)
      }
      card('INSIDE')
      // A bell cut open along its length: a bumblebee has walked up the spotted lip to the pollen in the
      // roof.
      p.clip(kx, ky, kw, kh - 10, () => {
        const bx = mid,
          by = ky + 5,
          L = Math.min(kh - 22, kw * 1.2)
        const a = rad(90),
          cs = Math.cos(a),
          sn = Math.sin(a)
        const at = (u: number, v: number) => [bx + cs * u * L - sn * v * L, by + sn * u * L + cs * v * L]
        const wall = [
          [0, 0.06],
          [0.12, 0.13],
          [0.45, 0.2],
          [0.8, 0.25],
          [0.95, 0.31],
          [1, 0.36],
        ]
        const cut = (inset: number) => [
          ...wall.flatMap(([u, v]) => at(u, -v + inset)),
          ...[...wall].reverse().flatMap(([u, v]) => at(u, v - inset)),
        ]
        p.shape(c[0], ...cut(0))
        p.shape(c[1], ...cut(0.025))
        p.shape('#f8e4f4', ...cut(0.06))
        const [gx, gy] = at(0, 0)
        p.box(gx - 3, gy - 3, 6, 4, stem[0])
        p.box(gx - 2, gy - 3, 4, 3, stem[1])
        const dots = rng(scene.seed + 3)
        for (let i = 0; i < 11; i++) {
          const [dx, dy] = at(0.5 + dots(0.45), 0.08 + dots(0.14))
          p.oval(dx, dy, 1, 1, white)
          p.box(dx, dy, 1, 1, '#6a1f5a')
        }
        // Pollen sacs hang from the roof of the bell, where they brush the bee's back.
        for (const u of [0.34, 0.5]) {
          const [ax, ay] = at(u, -0.07)
          p.line(...(at(u - 0.22, -0.1) as [number, number]), ax, ay, '#d9b8d6')
          p.oval(ax, ay, 1, 1, '#e9b430')
        }
        const [beeX, beeY] = at(0.62, -0.03)
        p.at(beeX, beeY, () => insect(p, 'bumblebee', 0, false))
      })
    } else if (taxon === 'waterlily') {
      // White water lily: many petals in rings round a crown of golden stamens, beside its floating leaf.
      p.box(0, 0, W, H, '#1f8fd0')
      for (let i = 0; i < 40; i++) p.box(blur(W), blur(H), 5 + blur(9), 1, i % 2 ? '#61d8ef' : '#17699c')
      const px = Math.round(W * 0.34),
        py = Math.round(H * 0.56),
        rx = W * 0.31,
        ry = H * 0.4
      p.oval(px, py + 2, rx, ry, '#17523c')
      p.oval(px, py, rx, ry, '#2f7d45')
      p.oval(px - 3, py - 3, rx * 0.87, ry * 0.8, '#3f914c')
      p.shape('#1f8fd0', px + rx * 0.2, py + 2, px + rx + 2, py + ry * 0.3, px + rx + 2, py + ry * 1.05)
      for (let i = 0; i < 9; i++)
        p.line(px, py, px + Math.cos(i * 0.7) * rx * 0.9, py + Math.sin(i * 0.7) * ry * 0.9, '#58a84a')
      const fx = px,
        fy = Math.round(H * 0.46)
      for (let ring = 0; ring < 3; ring++) {
        const n = 10 - ring * 2,
          len = (33 - ring * 8) * k
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2 + ring * 0.3
          p.lobe(fx, fy, a, len + 1, 8 * k, ring ? c[0] : '#8fa88a', 0.5)
          p.lobe(fx, fy, a, len, 6.8 * k, ring === 2 ? c[2] : c[1], 0.5)
          p.line(
            fx + Math.cos(a) * 6 * k,
            fy + Math.sin(a) * 6 * k,
            fx + Math.cos(a) * len * 0.8,
            fy + Math.sin(a) * len * 0.8,
            '#e4e9f2',
          )
        }
      }
      for (let i = 0; i < 26; i++) {
        const a = i * 2.4,
          d = (3 + (i % 4) * 2) * k
        p.line(fx, fy, fx + Math.cos(a) * d, fy + Math.sin(a) * d, '#c98a1e')
        p.box(fx + Math.cos(a) * d, fy + Math.sin(a) * d, 2, 2, '#ffd23a')
      }
      p.oval(fx, fy, 2 * k, 2 * k, '#ffae2a')
      card('UNDER WATER', '#229adb')
      // Seen from the side: leaf and flower float, and long stalks run down to a root in the mud.
      const top = ky + Math.round(kh * 0.16),
        mud = ky + kh - 10 - Math.round(kh * 0.2)
      p.box(kx, ky, kw, top - ky, '#ccf6ec')
      p.box(kx, top, kw, 1, '#97f3ed')
      p.box(kx, top + 1, kw, Math.round((mud - top) * 0.45), '#3aa8e0')
      p.box(kx, mud, kw, ky + kh - 10 - mud, '#5a4028')
      p.box(kx, mud, kw, 1, '#7a5a3c')
      for (let i = 0; i < kw / 5; i++)
        p.box(
          kx + mod(i * 17 + scene.seed, kw - 2),
          mud + 2 + mod(i * 5, ky + kh - 13 - mud),
          2,
          1,
          '#3f2a22',
        )
      const rootX = mid,
        rootY = mud + 3
      for (const [ex, bend] of [
        [kx + kw * 0.26, -5],
        [kx + kw * 0.72, 5],
      ]) {
        let x = rootX,
          y = rootY
        for (let s = 1; s <= 12; s++) {
          const t = s / 12
          const nx = rootX + (ex - rootX) * t + Math.sin(t * Math.PI) * bend,
            ny = rootY + (top - rootY) * t
          p.line(x, y, nx, ny, '#3f9648')
          x = nx
          y = ny
        }
      }
      p.oval(rootX, rootY + 1, 5, 2, '#c9a878')
      for (const d of [-4, -1, 2, 5]) p.line(rootX + d, rootY + 2, rootX + d * 1.6, rootY + 6, '#e8dcc0')
      // The floating leaf and the flower, edge on.
      p.box(kx + kw * 0.56, top - 1, kw * 0.34, 2, '#2f7d45')
      p.box(kx + kw * 0.56, top - 1, kw * 0.34, 1, '#58a84a')
      const lx = kx + kw * 0.26
      for (const a of [-150, -120, -90, -60, -30]) {
        p.lobe(lx, top, rad(a), 8 * k, 2.4 * k, c[0], 0.5)
        p.lobe(lx, top, rad(a), 7 * k, 1.6 * k, c[1], 0.5)
      }
      p.box(lx - 1, top - 2, 2, 2, '#ffd23a')
    } else if (taxon === 'bluebell') {
      // English bluebell: the stem arches over and every bell hangs on the same side, the tips curled back.
      grass()
      const [bx0, by0] = [cx - 8 * k, H - 8],
        [bx1, by1] = [cx - 12 * k, cy - 26 * k],
        [bx2, by2] = [cx + 30 * k, cy + 12 * k]
      const bez = (t: number) => [
        (1 - t) ** 2 * bx0 + 2 * t * (1 - t) * bx1 + t * t * bx2,
        (1 - t) ** 2 * by0 + 2 * t * (1 - t) * by1 + t * t * by2,
      ]
      for (const [dx, a] of [
        [-4, -128],
        [6, -48],
      ])
        p.lobe(bx0 + dx, by0, rad(a), 44 * k, 4.5 * k, stem[0], 0.45)
      for (let t = 0; t < 1; t += 0.02) {
        const [x, y] = bez(t),
          [x2, y2] = bez(t + 0.02)
        p.line(x, y, x2, y2, stem[0], 3)
        p.line(x, y, x2, y2, stem[1], 1)
      }
      for (let i = 0; i < 7; i++) {
        const [x, y] = bez(0.38 + i * 0.085)
        const big = 1 - i * 0.07
        p.lobe(x, y, rad(98), 15 * k * big, 5.2 * k * big, c[0], 0.4)
        p.lobe(x, y, rad(98), 14 * k * big, 4.2 * k * big, c[1], 0.4)
        p.line(x - 1, y + 3 * k, x - 1, y + 12 * k * big, c[2])
        // The lip curls back, and the creamy pollen shows in the mouth.
        p.lobe(x, y + 14 * k * big, rad(150), 4 * k, 1.2 * k, c[1], 0.5)
        p.lobe(x, y + 14 * k * big, rad(30), 4 * k, 1.2 * k, c[1], 0.5)
        p.box(x - 1, y + 13 * k * big, 2, 1, '#fff2c0')
      }
      card('BULB', '#6a4634')
      // A slice of soil: a bulb stores food through the year, so the leaves can be up before the trees'.
      p.box(kx, ky, kw, 7, '#bfeadf')
      p.box(kx, ky + 6, kw, 2, '#77b149')
      const soil = rng(scene.seed + 6)
      for (let i = 0; i < kw * 0.5; i++)
        p.box(kx + soil(kw - 2), ky + 9 + soil(kh - 21), 2, 1, i % 2 ? '#553a2c' : '#8f684c')
      for (const d of [-3, 0, 3]) p.line(mid + d, ky + 6, mid + d * 1.6, ky - 1, '#3f9648', 2)
      p.oval(mid, ky + 23, 8, 10, ink)
      p.oval(mid, ky + 23, 7, 9, '#f2ead0')
      p.oval(mid - 2, ky + 21, 3, 5, '#fffdf4')
      p.line(mid - 5, ky + 18, mid - 4, ky + 29, '#c9b890')
      p.line(mid + 4, ky + 17, mid + 5, ky + 29, '#c9b890')
      for (const d of [-5, -2, 1, 4]) p.line(mid + d, ky + 32, mid + d * 1.7, ky + kh - 14, '#f1dcae')
    } else if (taxon === 'sundew') {
      // Round-leaved sundew: sticky red hairs, each with a drop of dew that traps small insects.
      p.box(0, 0, W, H, '#6a8a3a')
      const moss = rng(scene.seed + 8)
      for (let i = 0; i < (W * H) / 8; i++)
        p.box(moss(W), moss(H), 2, 1, ['#4a7a3a', '#74a84a', '#8cc454', '#a8d86a'][i % 4])
      for (let n = 0; n < 7; n++) {
        const a = n * 0.9 + 0.3,
          lx = cx + Math.cos(a) * 26 * k,
          ly = cy + Math.sin(a) * 20 * k
        p.line(cx, cy, lx, ly, '#7a1c24', 2)
        p.oval(lx, ly, 11 * k, 8 * k, '#5a1218')
        p.oval(lx, ly, 10 * k, 7 * k, '#b0302a')
        p.oval(lx - 1, ly - 1, 8 * k, 5 * k, '#d8584a')
        for (let h = 0; h < 22; h++) {
          const ha = h * 0.29,
            hx = lx + Math.cos(ha) * 10 * k * (h % 2 ? 1 : 0.55),
            hy = ly + Math.sin(ha) * 7 * k * (h % 2 ? 1 : 0.55),
            tx = hx + Math.cos(ha) * 4 * k,
            ty = hy + Math.sin(ha) * 4 * k
          p.line(hx, hy, tx, ty, '#e8584a')
          p.oval(tx, ty, 1.5, 1.5, '#fff0ee')
          p.box(tx - 1, ty - 1, 1, 1, white)
        }
      }
      p.oval(cx, cy, 5 * k, 4 * k, '#7a1c24')
      card('CAUGHT', '#d8584a')
      // One leaf close up: a fly is stuck, and the hairs are folding slowly over it.
      p.box(kx, ky, kw, kh - 10, '#c03a30')
      p.oval(mid, ky + 20, kw * 0.46, 16, '#8a2a26')
      p.oval(mid, ky + 20, kw * 0.44, 14, '#d8584a')
      for (let h = 0; h < 14; h++) {
        const a = h * 0.45,
          hx = mid + Math.cos(a) * kw * 0.4,
          hy = ky + 20 + Math.sin(a) * 12
        p.line(hx, hy, mid + Math.cos(a) * 6, ky + 20 + Math.sin(a) * 3, '#7a1c24')
        p.oval(hx, hy, 1.5, 1.5, '#fff0ee')
      }
      p.oval(mid, ky + 20, 5, 3, '#14161e')
      p.oval(mid - 1, ky + 18, 4, 2, '#e8f7ffb0')
      p.oval(mid + 2, ky + 18, 4, 2, '#e8f7ffb0')
    } else if (taxon === 'reed') {
      // Common reed: a tall, hollow stem standing in water, long blades and a feathery purple-brown plume.
      p.box(0, 0, W, H, '#bfeadf')
      for (let i = 0; i < 18; i++)
        p.oval(blur(W), blur(H), 12 + blur(16), 8 + blur(10), ['#a5dcc0', '#d5f4e4', '#9bd6b4'][i % 3])
      const wy = H - 14
      p.box(0, wy, W, 14, '#229adb')
      p.box(0, wy, W, 2, '#97f3ed')
      for (let i = 0; i < 14; i++) p.box(blur(W), wy + 3 + blur(9), 5 + blur(7), 1, i % 2 ? '#61d8ef' : '#17699c')
      const topX = cx + 4 * k
      p.line(cx, wy, topX, 12 * k, '#1d5c3c', 4)
      p.line(cx, wy, topX, 12 * k, '#58a13d', 2)
      for (let n = 1; n < 6; n++) {
        const t = n / 6
        p.box(cx + (topX - cx) * t - 2, wy - (wy - 12 * k) * t, 5, 1, '#1d5c3c')
      }
      for (const [d, a] of [
        [-1, -150],
        [1, -30],
        [-1, -165],
      ])
        p.lobe(cx, wy - 24 * k - (d > 0 ? 6 : 0), rad(a), 36 * k, 3.2 * k, stem[0], 0.5)
      for (let n = 0; n < 160; n++) {
        const a = rad(-100 + blur(80)),
          len = (6 + blur(16)) * k,
          x = topX + (blur(8) - 4) * k * 0.4,
          y = 12 * k + 4 * k
        p.line(x, y, x + Math.cos(a) * len * 0.5, y + len * 0.9, n % 3 ? c[0] : '#b890a0')
      }
      card('HOLLOW', '#f4ecd0')
      // The stem cut across: a ring of tough wall round an empty middle, so it is light and stands in water.
      p.oval(mid, ky + 22, 17, 17, ink)
      p.oval(mid, ky + 22, 16, 16, '#58a13d')
      p.oval(mid, ky + 22, 12, 12, '#2f7d45')
      p.oval(mid, ky + 22, 10, 10, '#e8f7ff')
      p.oval(mid, ky + 22, 8, 8, '#f6fcff')
      p.oval(mid - 7, ky + 15, 4, 3, '#a6d840')
    } else {
      // Any other flower: petals in a ring round the middle.
      const n = clamp(Math.round(num(q.parts, 5)), 3, 24)
      stalk(cx, cy, cx, H + 2)
      grass()
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 - Math.PI / 2
        p.lobe(cx, cy, a, 32 * k, (60 / n + 3) * k, c[0], 0.6)
        p.lobe(cx, cy, a, 31 * k, (60 / n + 2) * k, c[1], 0.6)
      }
      p.oval(cx, cy, 6 * k, 6 * k, '#c98a1e')
      p.oval(cx, cy, 5 * k, 5 * k, '#ffd23a')
    }
  })
  return []
}

// ---------- fungus ----------

function fungus(stage: Stage): Hotspot[] {
  if (stage.scene.taxon === 'champignon') return fairyRing(stage)
  return toadstool(stage)
}

// ---------- champignon ----------
// Params: count (caps standing in the ring, default 14), diameter (metres across the ring, default 3), fruiting
// (1 when caps are showing, 0 when only the dark ring of grass is, default 1). Left: the ring from above.
// Right: a slice of soil under the grass, where the threads of the fungus spread outward and the grass
// above them grows greener.
function fairyRing({ W, H, scene, base }: Stage): Hotspot[] {
  const q = scene.params
  const caps = clamp(Math.round(num(q.count, 14)), 3, 28),
    across = Math.max(0.2, num(q.diameter, 3)),
    out = flag(q.fruiting ?? 1)
  const cx = Math.round(W * 0.29),
    cy = Math.round(H * 0.5),
    Rr = Math.round(Math.min(H * 0.38, W * 0.22))
  const px = Math.round(W * 0.6),
    pw = W - px - 5
  base((p) => {
    p.box(0, 0, W, H, '#8fcf45')
    const g = rng(scene.seed + 131)
    for (let i = 0; i < (W * H) / 14; i++)
      p.box(g(W), g(H), 1, 2 + g(2), ['#77b149', '#a9d749', '#5c9d46', '#d5ee6a'][i % 4])
    // Inside the ring the grass is thin and pale. On the ring it is dark and lush.
    p.oval(cx, cy, Rr + 7, Rr + 7, '#2f8a44')
    p.oval(cx, cy, Rr + 5, Rr + 5, '#3f9a48')
    p.oval(cx, cy, Rr - 5, Rr - 5, '#b5c15a')
    for (let i = 0; i < Rr * 7; i++) {
      const a = g(6.28),
        d = Rr - 6 + g(12)
      p.line(cx + Math.cos(a) * d, cy + Math.sin(a) * d, cx + Math.cos(a) * d + g(3) - 1, cy + Math.sin(a) * d - 2 - g(3), i % 2 ? '#1f6a3c' : '#2c8a44')
    }
    if (out)
      for (let i = 0; i < caps; i++) {
        const a = (i / caps) * 6.28 + 0.2,
          x = cx + Math.cos(a) * Rr,
          y = cy + Math.sin(a) * Rr
        p.oval(x + 1, y + 1, 4, 3, '#3a5a2a')
        p.oval(x, y, 3, 3, '#7a5a38')
        p.oval(x, y, 2, 2, '#d6b27a')
        p.box(x, y, 1, 1, '#a07a44')
      }
    // How wide the ring is, in metres.
    const t = `${label(across, decimals(across))} M ACROSS`
    p.line(cx - Rr, H - 8, cx + Rr, H - 8, white)
    for (const x of [cx - Rr, cx + Rr]) p.box(x, H - 11, 1, 7, white)
    p.box(cx - textWidth(t) / 2 - 2, H - 20, textWidth(t) + 4, 9, ink)
    p.text(t, cx, H - 18, white, 0.5)
    // The soil slice.
    const gy = Math.round(H * 0.42)
    p.box(px - 1, 4, pw + 2, H - 8, ink)
    p.box(px, 5, pw, gy - 5, '#bfeadf')
    p.box(px, gy - 3, pw, 4, '#5c9d46')
    p.box(px, gy, pw, H - 6 - gy, '#6a4634')
    for (let i = 0; i < (pw * H) / 70; i++) p.box(px + g(pw), gy + 2 + g(H - gy - 8), 2, 1, i % 3 ? '#553a2c' : '#8f684c')
    // The cap and stalk of one champignon: pale gills, spaced well apart, under a tan, knobbed cap.
    const mx = px + Math.round(pw * 0.3)
    p.box(mx - 1, gy - 18, 3, 18, '#b8a888')
    p.box(mx - 1, gy - 18, 2, 18, '#efe2c4')
    p.oval(mx, gy - 20, 11, 4, '#7a5a38')
    p.oval(mx, gy - 21, 10, 3, '#d6b27a')
    p.oval(mx - 1, gy - 23, 6, 1, '#efd9a8')
    p.box(mx, gy - 24, 1, 1, '#a07a44')
    for (let i = -8; i <= 8; i += 2) p.line(mx + i * 0.3, gy - 18, mx + i, gy - 16, '#e4d3a8')
    // White threads in the soil run out from the middle in every direction, wider each year.
    for (let n = 0; n < 12; n++) {
      let x = mx,
        y = gy + 4 + g(6)
      const dir = n % 2 ? 1 : -1
      for (let s = 0; s < 22 + g(10); s++) {
        const nx = x + dir * (1 + g(2)),
          ny = y + g(3) - 0.8
        p.line(x, y, nx, ny, '#fff6dc')
        if (s % 6 === 3) p.line(nx, ny, nx + dir * 2, ny + 3 + g(3), '#f4e6c0')
        x = nx
        y = ny
      }
    }
    // Arrows: the threads spread outward.
    p.box(px + pw - 12, gy + 4, 9, 1, yellow)
    p.shape(yellow, px + pw - 3, gy + 4, px + pw - 6, gy + 1, px + pw - 6, gy + 7)
  })
  return []
}

function toadstool({ W, H, scene, state, p, base }: Stage): Hotspot[] {
  const q = scene.params
  const partner = str(q.role, scene.taxon === 'bracket' ? 'decomposer' : 'mycorrhizal') !== 'decomposer'
  const out = flag(q.fruiting ?? 1)
  const k = Math.min(W / 160, H / 90)
  const r = rng(scene.seed + 37)
  // Threads are found once so the moving specks can follow them.
  const threads: number[][] = []
  const ground = Math.round(H * 0.57)
  const mx = Math.round(W * 0.43)
  const root = (t: number) => [
    W * (1.02 - 0.6 * t),
    ground + H * (0.12 + 0.18 * Math.sin(t * 2.2) + 0.04 * t),
  ]
  // What the lens shows under the cap. The fly agaric has gills and the bracket has pores.
  const under = str(q.underside, scene.taxon === 'bracket' || !partner ? 'pores' : 'gills')
  if (partner)
    for (let i = 0; i < 9; i++) {
      const [tx, ty] = root(0.35 + i * 0.07 + r(0.04))
      threads.push([
        mx + (i - 4) * 2.2 * k,
        ground + 3,
        mx + (i - 4) * 7 * k + r(8),
        ground + H * (0.1 + r(0.16)),
        tx,
        ty,
      ])
    }
  const along = ([x0, y0, cx, cy, x1, y1]: number[], t: number) => [
    (1 - t) ** 2 * x0 + 2 * t * (1 - t) * cx + t * t * x1,
    (1 - t) ** 2 * y0 + 2 * t * (1 - t) * cy + t * t * y1,
  ]
  const trunkX = Math.round(W * 0.16),
    trunkW = Math.round(W * 0.36)
  base((p) => {
    if (partner) {
      // Above the ground, the wood. Below it, a slice through the soil.
      p.box(0, 0, W, ground, '#bfeadf')
      for (let i = 0; i < 12; i++)
        p.oval(mod(i * 41, W), 4 + mod(i * 17, ground - 14), 14, 9, i % 2 ? '#9bd6b4' : '#a5dcc0')
      meadow(p, 0, ground - 3, W, 4, scene.seed)
      p.box(0, ground, W, H - ground, '#6a4634')
      p.box(0, ground, W, 4, '#4a3228')
      p.box(0, ground + H * 0.3, W, H, '#7a5540')
      for (let i = 0; i < (W * H) / 60; i++)
        p.box(r(W), ground + 2 + r(H - ground), 2, 1, i % 3 ? '#553a2c' : '#8f684c')
      for (let i = 0; i < 7; i++) p.oval(r(W), ground + 8 + r(H - ground - 12), 3, 2, '#8d8a86')
      // The partner tree's trunk and one of its roots.
      const tx = W - 15 * k,
        tw = 22 * k
      const [dark, mid, light] = barks.birch
      p.box(tx - tw / 2 - 1, 0, tw + 2, ground + 2, dark)
      p.box(tx - tw / 2, 0, tw, ground + 2, mid)
      p.box(tx - tw / 2, 0, tw / 3, ground + 2, light)
      for (let y = 4; y < ground; y += 6) p.box(tx - tw / 2 + mod(y * 7, tw - 6), y, 6, 1, dark)
      // A leafy twig: this tree is alive.
      p.line(tx - tw / 2, ground * 0.3, tx - tw / 2 - 12 * k, ground * 0.18, dark, 2)
      for (let i = 0; i < 5; i++) {
        const lx = tx - tw / 2 - (3 + i * 2.6) * k,
          ly = ground * (0.27 - i * 0.025)
        p.lobe(lx, ly, rad(i % 2 ? -130 : 110), 7 * k, 3 * k, '#1d5c3c', 0.5)
        p.lobe(lx, ly, rad(i % 2 ? -130 : 110), 6 * k, 2.2 * k, i % 2 ? '#7cc24a' : '#3f9648', 0.5)
      }
      for (let t = 0; t <= 1; t += 0.004) {
        const [x, y] = root(t),
          w = (7 - 5 * t) * k
        p.oval(x, y, w / 2 + 1, w / 2 + 1, '#3f2a22')
      }
      for (let t = 0; t <= 1; t += 0.004) {
        const [x, y] = root(t),
          w = (7 - 5 * t) * k
        p.oval(x, y - 1, w / 2, w / 2, '#a8704a')
      }
      for (const t of [0.35, 0.55, 0.75, 0.92]) {
        const [x, y] = root(t)
        p.line(x, y, x - 9 * k, y + 9 * k, '#a8704a', 2)
        p.line(x - 9 * k, y + 9 * k, x - 16 * k, y + 11 * k, '#a8704a')
      }
      // Fine white threads in the soil wrap the root tips like a glove.
      for (const th of threads) {
        for (let t = 0; t <= 1; t += 0.01) {
          const [x, y] = along(th, t)
          p.box(x, y, 1, 1, '#fff6dc')
        }
        const [ex, ey] = along(th, 1)
        for (let j = 0; j < 4; j++) p.line(ex, ey, ex + r(10) - 5, ey + r(8) - 3, '#fff6dc')
      }
      for (let i = 0; i < 16; i++) {
        const x = mx + (r(70) - 35) * k,
          y = ground + 5 + r(H * 0.3)
        p.line(x, y, x + r(12) - 6, y + r(8) - 2, '#f4e6c0')
      }
    } else {
      // A standing trunk with a window cut into it to show the wood inside.
      p.box(0, 0, W, H, '#bfeadf')
      for (let i = 0; i < 14; i++)
        p.oval(mod(i * 41, W), mod(i * 29, H), 15, 10, i % 2 ? '#9bd6b4' : '#a5dcc0')
      // A dead trunk, snapped off at the top, with a bare stub of a branch.
      const snap = Math.round(H * 0.07)
      p.line(trunkX, H * 0.3, trunkX - 9 * k, H * 0.2, '#4a3632', 3)
      p.line(trunkX - 9 * k, H * 0.2, trunkX - 12 * k, H * 0.12, '#4a3632', 1)
      p.box(trunkX - 1, snap, trunkW + 2, H - snap, ink)
      bark(p, trunkX, snap, trunkW, H - snap, 'birch', scene.seed)
      for (let x = trunkX - 1; x < trunkX + trunkW + 1; x += 4) {
        const up = 2 + mod(x * 7 + scene.seed, 6)
        p.shape(ink, x - 1, snap + 1, x + 2, snap - up - 1, x + 5, snap + 1)
        p.shape('#c9a878', x, snap + 1, x + 2, snap - up, x + 4, snap + 1)
      }
      const wx = trunkX + trunkW * 0.3,
        wy = H * 0.14,
        ww = trunkW * 0.7,
        wh = H * 0.72
      p.box(wx - 1, wy - 1, ww + 2, wh + 2, '#33303a')
      p.box(wx, wy, ww, wh, '#f3d9a4')
      for (let x = wx + 3; x < wx + ww; x += 5) p.box(x, wy, 1, wh, '#e4c488')
      // Where the fungus has fed, the wood turns brown and crumbles into cubes.
      p.clip(wx, wy, ww, wh, () => {
        p.oval(wx + ww, wy + wh * 0.5, ww * 0.75, wh * 0.42, '#b9824f')
        p.oval(wx + ww, wy + wh * 0.5, ww * 0.5, wh * 0.3, '#8a5a3c')
        for (let i = 0; i < 26; i++) {
          const x = wx + ww * (0.45 + r(0.55)),
            y = wy + wh * (0.2 + r(0.6))
          p.box(x, y, 3, 1, '#5a3a2e')
          p.box(x, y, 1, 3, '#5a3a2e')
        }
        for (let i = 0; i < 16; i++) {
          let x = wx + ww,
            y = wy + wh * (0.25 + r(0.5))
          for (let s = 0; s < 14; s++) {
            const nx = x - 2 - r(3),
              ny = y + r(5) - 2.5
            p.line(x, y, nx, ny, '#fffdf4')
            x = nx
            y = ny
          }
        }
      })
    }
    if (!out) return
    // The lens view of the underside: gills are thin plates side by side, pores are a field of tiny holes.
    const lens = (x: number, y: number, rr: number, tx: number, ty: number) => {
      p.fineLine(x, y, tx, ty, white, 1)
      p.ring(tx, ty, 3, white)
      p.oval(x, y, rr + 2, rr + 2, ink)
      p.oval(x, y, rr + 1, rr + 1, white)
      p.oval(x, y, rr, rr, '#fff3d6')
      for (let dy = -rr + 1; dy < rr; dy++) {
        const half = Math.floor(Math.sqrt(rr * rr - dy * dy)) - 1
        for (let dx = -half; dx <= half; dx++) {
          if (under === 'gills') {
            const m = mod(dx, 4)
            if (m < 2) p.box(x + dx, y + dy, 1, 1, m ? '#e4d3a8' : '#a8946a')
          } else if (mod(dy, 4) < 2 && mod(dx + (mod(dy, 8) < 4 ? 0 : 2), 4) < 2)
            p.box(x + dx, y + dy, 1, 1, mod(dy, 4) ? '#6f5438' : '#8a6a4a')
        }
      }
    }
    if (partner) {
      // Fly agaric: stalk with a ring and a swollen foot, white gills under a red cap with white warts.
      const top = ground - 45 * k
      p.oval(mx, ground - 1, 8 * k, 5 * k, '#b9a98a')
      p.oval(mx, ground - 2, 7 * k, 4 * k, '#fff6dc')
      p.box(mx - 5 * k, top + 14 * k, 10 * k, 31 * k, '#b9a98a')
      p.box(mx - 4 * k, top + 14 * k, 8 * k, 31 * k, '#fffdf4')
      p.box(mx + 1 * k, top + 14 * k, 3 * k, 31 * k, '#eadfc4')
      // Gills: thin plates under the cap where the spores are made, seen a little from below.
      p.oval(mx, top + 15 * k, 27 * k, 9 * k, '#8a7a5a')
      p.oval(mx, top + 15 * k, 26 * k, 8 * k, '#fff6dc')
      for (let i = -13; i <= 13; i++) {
        const a = Math.PI / 2 + i * 0.115
        p.line(
          mx + i * 0.35 * k,
          top + 16 * k,
          mx + Math.cos(a) * 25 * k,
          top + 15 * k + Math.sin(a) * 7.5 * k,
          i % 2 ? '#b9a98a' : '#e4d3a8',
        )
      }
      p.box(mx - 4 * k, top + 14 * k, 8 * k, 9 * k, '#fffdf4')
      p.box(mx + 1 * k, top + 14 * k, 3 * k, 9 * k, '#eadfc4')
      // The ring left on the stalk when the young cap opened.
      p.shape(
        '#b9a98a',
        mx - 9 * k,
        top + 31 * k,
        mx + 9 * k,
        top + 31 * k,
        mx + 6 * k,
        top + 26 * k,
        mx - 6 * k,
        top + 26 * k,
      )
      p.shape(
        '#fffdf4',
        mx - 8 * k,
        top + 30 * k,
        mx + 8 * k,
        top + 30 * k,
        mx + 5 * k,
        top + 26 * k,
        mx - 5 * k,
        top + 26 * k,
      )
      const cap = (grow: number) =>
        [
          [-28, 15],
          [-23, 5],
          [-10, 0],
          [10, 0],
          [23, 5],
          [28, 15],
        ].flatMap(([x, y]) => [
          mx + (x + Math.sign(x) * grow) * k,
          top + (y - (y < 15 ? grow : 0)) * k + (y === 15 ? grow : 0),
        ])
      p.shape('#6a1418', ...cap(1))
      p.shape('#d8362e', ...cap(0))
      p.shape(
        '#f0563e',
        mx - 22 * k,
        top + 9 * k,
        mx - 18 * k,
        top + 4 * k,
        mx - 8 * k,
        top + 1,
        mx + 2 * k,
        top + 1,
        mx - 6 * k,
        top + 5 * k,
      )
      for (let i = 0; i < 13; i++) {
        const wx = mx + (r(46) - 23) * k,
          wy = top + 2 + r(10) * k
        if (Math.abs(wx - mx) > 19 * k && wy < top + 7 * k) continue
        p.oval(wx, wy, 1.5 * k, 1 * k, '#fffdf4')
      }
      lens(Math.round(17 * k), Math.round(19 * k), Math.round(13 * k), mx - 15 * k, top + 19 * k)
    } else {
      // A bracket: a tough shelf with a banded, domed top and a flat underside full of fine pores.
      const bx = trunkX + trunkW,
        by = Math.round(H * 0.5),
        rx = 40 * k
      const arc = (ry: number, from: number, to: number, shrink = 0) =>
        Array.from({ length: 13 }, (_, i) => {
          const a = from + ((to - from) * i) / 12
          return [bx - 1 + Math.cos(a) * (rx - shrink), by - Math.sin(a) * ry]
        }).flat()
      p.shape(
        ink,
        bx - 1,
        by - 17 * k,
        ...arc(17 * k, Math.PI / 2, 0, -1.5),
        ...arc(-9 * k, 0, Math.PI / 2, -1.5),
        bx - 1,
        by + 10 * k,
      )
      // Each band on the top is a season's growth, the newest at the pale rim.
      const bands = ['#fff0c6', '#d9a868', '#8a5a3c', '#b9824f', '#6f4634', '#a8704a']
      bands.forEach((colour, i) => {
        const f = 1 - i / bands.length
        p.shape(colour, bx - 1, by - 16 * k * f, ...arc(16 * k * f, Math.PI / 2, 0, rx * (1 - f)), bx - 1, by)
      })
      p.shape('#fff6dc', bx - 1, by, ...arc(-8 * k, 0, Math.PI / 2), bx - 1, by + 8 * k)
      p.box(bx - 1, by, rx, 1, '#e4d3a8')
      for (let y = by + 2; y < by + 8 * k; y += 2)
        for (
          let x = bx + 1 + (Math.round(y - by) % 4 ? 0 : 1);
          x < bx - 3 + rx * Math.sqrt(Math.max(0, 1 - ((y - by) / (8 * k)) ** 2));
          x += 3
        )
          p.box(x, y, 1, 1, '#a8946a')
      lens(W - Math.round(18 * k), Math.round(20 * k), Math.round(13 * k), bx + 20 * k, by + 4 * k)
    }
  })
  if (partner) {
    // The trade: sugar from the tree's leaves comes down to the fungus, water and minerals go up to the tree.
    threads.forEach((th, i) => {
      const t = mod(state.time * 0.22 + i * 0.37, 1)
      const [x, y] = along(th, i % 2 ? t : 1 - t)
      p.at(x, y, () => p.box(-1, -1, 2, 2, i % 2 ? mint : yellow))
    })
  }
  return []
}

// ---------- rocks ----------

const rockLooks: Record<string, { texture: string; layered: boolean }> = {
  granite: { texture: 'coarse crystals', layered: false },
  standingstone: { texture: 'coarse crystals', layered: false },
  basalt: { texture: 'fine crystals', layered: false },
  sandstone: { texture: 'sand grains', layered: true },
  limestone: { texture: 'shelly grains', layered: true },
  marble: { texture: 'sugary crystals', layered: false },
  slate: { texture: 'flat sheets', layered: true },
  quartz: { texture: 'glassy', layered: false },
  magnetite: { texture: 'metallic', layered: false },
  flowstone: { texture: 'drapery', layered: false },
}
/** Magnetite and flowstone have their own surface whatever texture name arrives. */
const surfaceOf = (taxon: string, texture: string) =>
  taxon === 'magnetite' ? 'metallic' : taxon === 'flowstone' ? 'drapery' : texture
const tints: [RegExp, string][] = [
  [/pink|rose/, '#f08aa0'],
  [/red|rust/, '#c8482e'],
  [/orange/, '#e8863a'],
  [/tan|sand|buff|brown/, '#c9965a'],
  [/yellow|gold/, '#ffd23a'],
  [/green/, '#5aa64a'],
  [/blue/, '#5a7ad0'],
  [/purple|violet/, '#a05ac8'],
  [/black|dark/, '#20222c'],
  [/white|cream|pale|clear/, '#fff8e8'],
  [/gr[ae]y/, '#8a909c'],
]

/** Crystals that grew until they met: every pixel belongs to the nearest seed, with a seam where two meet. */
function mosaic(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  size: number,
  seed: number,
  pick: (r: (max?: number) => number) => string,
  seam: string | null,
) {
  const r = rng(seed)
  const cols = Math.ceil(w / size) + 2,
    rows = Math.ceil(h / size) + 2
  const sx: number[] = [],
    sy: number[] = [],
    sc: string[] = []
  for (let j = 0; j < rows; j++)
    for (let i = 0; i < cols; i++) {
      sx.push((i - 1 + r()) * size)
      sy.push((j - 1 + r()) * size)
      sc.push(pick(r))
    }
  for (let py = 0; py < h; py++) {
    let start = 0,
      run = ''
    for (let px = 0; px <= w; px++) {
      let c = ''
      if (px < w) {
        const ci = Math.floor(px / size) + 1,
          cj = Math.floor(py / size) + 1
        let best = Infinity,
          second = Infinity,
          who = 0
        for (let j = Math.max(0, cj - 1); j <= Math.min(rows - 1, cj + 1); j++)
          for (let i = Math.max(0, ci - 1); i <= Math.min(cols - 1, ci + 1); i++) {
            const k = j * cols + i,
              d = (sx[k] - px) ** 2 + (sy[k] - py) ** 2
            if (d < best) {
              second = best
              best = d
              who = k
            } else if (d < second) second = d
          }
        c = seam && Math.sqrt(second) - Math.sqrt(best) < 1 ? seam : sc[who]
      }
      if (c !== run) {
        if (run) p.box(x + start, y + py, px - start, 1, run)
        start = px
        run = c
      }
    }
  }
}

function rockSurface(
  p: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  texture: string,
  seed: number,
  layered: boolean,
  fossil: boolean,
  colour: string,
) {
  const r = rng(seed + 41)
  const any = (list: string[]) => list[Math.floor(r(list.length))]
  p.clip(x, y, w, h, () => {
    if (texture === 'coarse crystals') {
      // Granite: big interlocking crystals of pink feldspar, grey glassy quartz and black mica.
      mosaic(
        p,
        x,
        y,
        w,
        h,
        11,
        seed,
        (r) => {
          const n = r()
          return n < 0.4
            ? ['#e9a99c', '#dc9488', '#f2bcae'][Math.floor(r(3))]
            : n < 0.68
              ? ['#cfcdc9', '#b9b8b8', '#dedcd6'][Math.floor(r(3))]
              : n < 0.85
                ? ['#f6efe0', '#ece3d0'][Math.floor(r(2))]
                : ['#2d2a33', '#3a3640'][Math.floor(r(2))]
        },
        '#8f7a82',
      )
      for (let i = 0; i < (w * h) / 220; i++) p.box(x + r(w), y + r(h), 1, 1, '#ffffff')
    } else if (texture === 'sugary crystals') {
      // Marble: small, even, sparkling crystals like sugar, with a few grey veins.
      mosaic(
        p,
        x,
        y,
        w,
        h,
        5,
        seed,
        (r) => ['#ffffff', '#f4f1ea', '#e9e7e4', '#dfe0e6'][Math.floor(r(4))],
        '#cfced6',
      )
      // Veins wander and fork in any direction. They are not layers.
      for (let v = 0; v < 2; v++) {
        let vx = x + w * (v ? 0.62 + r(0.2) : 0.12 + r(0.2)),
          lean = v ? -0.5 : 0.7
        for (let vy = y - 2; vy < y + h + 2; vy++) {
          lean = clamp(lean + r(0.5) - 0.25, v ? -1.1 : 0.2, v ? -0.1 : 1.2)
          vx += lean
          p.box(vx, vy, 1 + (Math.round(vy) % 9 < 5 ? 1 : 0), 1, v ? '#b4b8c6' : '#9ea3b5')
          if (Math.round(vy - y) === Math.round(h * (v ? 0.3 : 0.55)))
            for (let k = 1; k < h * 0.3; k++) p.box(vx + k * (v ? 1.3 : -1.1), vy + k * 0.8, 1, 1, '#c3c6d2')
        }
      }
      for (let i = 0; i < (w * h) / 90; i++) p.box(x + r(w), y + r(h), 1, 1, '#ffffff')
    } else if (texture === 'glassy') {
      // Quartz: no grains at all, just clear glassy faces and curved breaks.
      mosaic(
        p,
        x,
        y,
        w,
        h,
        36,
        seed,
        (r) => ['#f6fbff', '#e3edf5', '#cbdae8', '#b3c5d9'][Math.floor(r(4))],
        '#ffffff',
      )
      for (let i = 0; i < 5; i++) {
        const ax = x + r(w),
          ay = y + r(h),
          ar = 8 + r(14)
        for (let a = 0.4; a < 1.9; a += 0.05)
          p.box(ax + Math.cos(a) * ar, ay + Math.sin(a) * ar * 0.6, 1, 1, '#9fb4cc')
        for (let a = 0.5; a < 1.8; a += 0.05)
          p.box(ax + Math.cos(a) * (ar - 3), ay + Math.sin(a) * (ar - 3) * 0.6, 1, 1, '#ffffff')
      }
      for (let i = 0; i < 9; i++) {
        const gx = x + r(w),
          gy = y + r(h)
        p.box(gx - 2, gy, 5, 1, '#ffffff')
        p.box(gx, gy - 2, 1, 5, '#ffffff')
      }
    } else if (texture === 'metallic') {
      // Magnetite: tight, dark grains with a hard metallic shine, a few bright glints and rust specks.
      mosaic(
        p,
        x,
        y,
        w,
        h,
        8,
        seed,
        (r) => ['#262a36', '#303544', '#1e2230', '#3a4052'][Math.floor(r(4))],
        '#12141c',
      )
      for (let d = -h; d < w; d += 26) p.line(x + d, y + h, x + d + h, y, '#b4c4da22', 5)
      for (let i = 0; i < (w * h) / 240; i++) {
        const gx = x + r(w),
          gy = y + r(h)
        p.box(gx - 1, gy, 3, 1, '#8fa0b8')
        p.box(gx, gy - 1, 1, 3, '#8fa0b8')
        p.box(gx, gy, 1, 1, '#e8f2ff')
      }
      for (let i = 0; i < (w * h) / 700; i++) p.box(x + r(w), y + r(h), 2, 1, '#7a4a38')
    } else if (texture === 'drapery') {
      // Flowstone: cream calcite laid down by dripping water in smooth folds, like a curtain, with fine growth lines.
      const folds = ['#b89a6a', '#d8bc8a', '#f0dcb0', '#fff4d8']
      for (let row = 0; row < h; row++) {
        let start = 0,
          run = ''
        for (let col = 0; col <= w; col++) {
          let c = ''
          if (col < w) {
            const f = Math.sin((col + Math.sin((row + seed) / 9) * 3) / 3.2)
            c = f > 0.55 ? folds[3] : f > 0 ? folds[2] : f > -0.6 ? folds[1] : folds[0]
          }
          if (c !== run) {
            if (run) p.box(x + start, y + row, col - start, 1, run)
            start = col
            run = c
          }
        }
      }
      for (let ly = 6; ly < h; ly += 9 + Math.floor(r(6))) p.box(x, y + ly, w, 1, '#c8a87a60')
      for (let i = 0; i < (w * h) / 400; i++) p.box(x + r(w), y + r(h), 1, 1, '#ffffff')
    } else if (texture === 'fine crystals') {
      // Basalt: crystals too small to pick out, a few pale needles and gas bubble holes.
      p.box(x, y, w, h, '#3b3f4b')
      for (let i = 0; i < (w * h) / 5; i++)
        p.box(x + r(w), y + r(h), 1, 1, any(['#474c5a', '#2f323d', '#474c5a', '#585e6e']))
      for (let i = 0; i < (w * h) / 300; i++) {
        const lx = x + r(w),
          ly = y + r(h)
        if (r() < 0.5) p.box(lx, ly, 3, 1, '#8d93a3')
        else p.box(lx, ly, 1, 3, '#8d93a3')
      }
      for (let i = 0; i < (w * h) / 900; i++) p.box(x + r(w), y + r(h), 2, 1, '#7a8f4a')
      for (let i = 0; i < (w * h) / 1400; i++) {
        const vx = x + r(w),
          vy = y + r(h),
          vr = 1 + r(2)
        p.oval(vx + 1, vy + 1, vr, vr, '#686e80')
        p.oval(vx, vy, vr, vr, '#1f2129')
      }
    } else if (texture === 'flat sheets') {
      // Slate: many fine, flat sheets that split apart, each a little step above the next.
      p.box(x, y, w, h, '#4a5266')
      let sy = y - 3
      for (let i = 0; sy < y + h; i++) {
        const thick = 3 + r(4)
        p.box(x, sy, w, thick, ['#4a5266', '#525b70', '#434a5c'][i % 3])
        let edge = sy
        for (let ex = x; ex < x + w; ex += 3 + r(9)) {
          edge = clamp(edge + r(3) - 1.5, sy - 1, sy + 1)
          p.box(ex, edge, 12, 1, '#8a94ac')
          p.box(ex, edge + 1, 12, 1, '#2c3142')
        }
        for (let k = 0; k < thick / 3; k++) p.box(x + r(w), sy + 2 + r(thick - 2), 10 + r(30), 1, '#566078')
        sy += thick
      }
      for (let i = 0; i < 12; i++) p.box(x + r(w), y + r(h), 6 + r(8), 1, '#a8b2c8')
    } else if (texture === 'shelly grains') {
      // Limestone: pale limy grains. Broken bits of shell show only on a piece that has shell marks, so the
      // picture agrees with the "shell marks" answer.
      p.box(x, y, w, h, '#d5cfbc')
      for (let gy = 0; gy < h; gy += 3)
        for (let gx = (gy % 2) * 2; gx < w; gx += 4)
          p.oval(x + gx + r(2), y + gy + r(2), 1, 1, any(['#e9e4d2', '#c6bfaa', '#f4f0e2', '#e0d9c4']))
      for (let i = 0; fossil && i < (w * h) / 420; i++) {
        const ax = x + r(w),
          ay = y + r(h),
          ar = 3 + r(4),
          a0 = r(Math.PI * 2)
        for (let a = a0; a < a0 + 1.8; a += 0.12) {
          p.box(ax + Math.cos(a) * ar, ay + Math.sin(a) * ar + 1, 1, 1, '#a39a84')
          p.box(ax + Math.cos(a) * ar, ay + Math.sin(a) * ar, 1, 1, '#fffdf4')
        }
      }
      for (let i = 0; i < (w * h) / 900; i++) {
        const ox = x + r(w),
          oy = y + r(h)
        p.oval(ox, oy, 2, 2, '#a39a84')
        p.oval(ox, oy, 1, 1, '#f4f0e2')
      }
    } else {
      // Sandstone: rounded sand grains held together by cement.
      p.box(x, y, w, h, '#8f6240')
      for (let row = -1; row * 5 < h + 4; row++)
        for (let gx = (row % 2 ? 3 : 0) - 3; gx < w + 3; gx += 6) {
          const cx = Math.round(x + gx + r(2)),
            cy = Math.round(y + row * 5 + r(2)),
            big = r() < 0.5
          // Every grain is a separate rounded bead with cement showing all round it.
          p.oval(
            cx,
            cy,
            big ? 2 : 1.5,
            big ? 2 : 1.5,
            any(['#e9c98f', '#f3dba8', '#d9a968', '#c98f58', '#f7e9c8', '#e9c98f']),
          )
          p.box(cx - 1, cy - 1, 1, 1, '#fff3d0')
        }
    }
    const tint = tints.find(([test]) => test.test(colour.toLowerCase()))
    if (/^#[0-9a-f]{6}$/i.test(colour)) p.box(x, y, w, h, colour + '2a')
    else if (tint) p.box(x, y, w, h, tint[1] + '24')
    if (layered && texture !== 'flat sheets') {
      // Beds laid down one on another show as bands across the face.
      let ly = y - 4 + r(8)
      for (let i = 0; ly < y + h; i++) {
        const thick = h / 6 + r(h / 7)
        for (let lx = x; lx < x + w; lx += 2) {
          const wave = Math.round(Math.sin(lx / 23 + i) * 2 + Math.sin(lx / 7 + i * 3))
          if (i % 2) p.box(lx, ly + wave, 2, thick, '#5a3a2034')
          p.box(lx, ly + wave, 2, 1, '#5a3a2090')
        }
        ly += thick
      }
    }
    if (fossil) {
      // A shell pressed into the rock when it was still soft mud or sand.
      const fx = x + w * (0.3 + r(0.4)),
        fy = y + h * (0.4 + r(0.3)),
        fr = Math.min(w, h) * 0.17
      const fan: number[] = [fx, fy + fr * 0.55]
      for (let a = -2.75; a <= -0.39; a += 0.2)
        fan.push(fx + Math.cos(a) * fr, fy + Math.sin(a) * fr * 0.9 + fr * 0.3)
      p.shape('#8a826e', ...fan.map((v, i) => v + (i % 2 ? 1 : 1)))
      p.shape('#f6f0de', ...fan)
      for (let a = -2.75; a <= -0.39; a += 0.2) {
        p.line(fx, fy + fr * 0.55, fx + Math.cos(a) * fr, fy + Math.sin(a) * fr * 0.9 + fr * 0.3, '#b3a98f')
        p.box(
          fx + Math.cos(a + 0.1) * fr * 0.96,
          fy + Math.sin(a + 0.1) * fr * 0.86 + fr * 0.3,
          1,
          1,
          '#ffffff',
        )
      }
      for (const d of [0.45, 0.7])
        for (let a = -2.7; a <= -0.4; a += 0.08)
          p.box(fx + Math.cos(a) * fr * d, fy + Math.sin(a) * fr * 0.9 * d + fr * 0.42, 1, 1, '#c9bfa4')
      p.box(fx - 3, fy + fr * 0.5, 7, 2, '#b3a98f')
    }
  })
}

function rockFace({ W, H, scene, base }: Stage): Hotspot[] {
  const q = scene.params
  const look = rockLooks[scene.taxon] ?? rockLooks.granite
  base((p) => {
    rockSurface(
      p,
      0,
      0,
      W,
      H,
      surfaceOf(scene.taxon, str(q.texture, look.texture)),
      scene.seed,
      q.layered === undefined ? look.layered : flag(q.layered),
      flag(q.fossil),
      str(q.colour),
    )
    // The round edge of the hand lens.
    for (const [cx, cy] of [
      [0, 0],
      [W, 0],
      [0, H],
      [W, H],
    ])
      for (let i = 0; i < 12; i++) {
        const len = Math.round(12 - Math.sqrt(144 - (12 - i) ** 2))
        p.box(cx ? W - len : 0, cy ? H - 1 - i : i, len, 1, ink)
      }
    p.box(0, 0, W, 1, ink)
    p.box(0, H - 1, W, 1, ink)
    p.box(0, 0, 1, H, ink)
    p.box(W - 1, 0, 1, H, ink)
  })
  return []
}

// What the three tools in the scratch kit are, softest first. Hardness on the Mohs scale.
const scratchers = [
  { name: 'FINGERNAIL', hardness: 2.5, test: /finger|thumb/, mark: '#f6e3d4' },
  { name: 'COPPER COIN', hardness: 3.5, test: /coin|copper|penny/, mark: '#e08a4a' },
  { name: 'STEEL NAIL', hardness: 5.5, test: /steel|iron|nail|knife/, mark: '#d5dde6' },
]
const scratcher = (id: string) => {
  const found = scratchers.findIndex((t) => t.test.test(id.toLowerCase()))
  return found >= 0 ? found : scratchers.findIndex((t) => t.hardness === +id)
}

function rockScratch({ W, H, scene, state, p, base }: Stage): Hotspot[] {
  const hardness = num(scene.params.hardness, 5)
  const look = rockLooks[scene.taxon] ?? rockLooks.granite
  const sx = 7,
    sy = 5,
    sw = W - 14,
    sh = H - 37
  const lane = (i: number) => sx + (sw * (i + 0.5)) / 3
  const used = state.applied.map(scratcher)
  base((p) => {
    // A bench, the rock, and the three tools laid out below it.
    p.box(0, 0, W, H, '#b9824f')
    for (let y = 0; y < H; y += 3) p.box(0, y, W, 1, y % 2 ? '#c48f5a' : '#a9713f')
    p.box(sx - 1, sy + 3, sw + 4, sh + 1, '#6e4630')
    p.shape(
      ink,
      sx + 4,
      sy - 1,
      sx + sw - 6,
      sy - 1,
      sx + sw + 1,
      sy + 5,
      sx + sw + 1,
      sy + sh - 3,
      sx + sw - 4,
      sy + sh + 1,
      sx + 3,
      sy + sh + 1,
      sx - 1,
      sy + sh - 5,
      sx - 1,
      sy + 4,
    )
    rockSurface(p, sx, sy, sw, sh, surfaceOf(scene.taxon, look.texture), scene.seed, look.layered, false, '')
    // Chipped corners.
    p.shape(ink, sx - 1, sy - 1, sx + 5, sy - 1, sx - 1, sy + 5)
    p.shape(ink, sx + sw + 1, sy - 1, sx + sw - 7, sy - 1, sx + sw + 1, sy + 6)
    p.shape(ink, sx + sw + 1, sy + sh + 1, sx + sw - 5, sy + sh + 1, sx + sw + 1, sy + sh - 4)
    p.shape(ink, sx - 1, sy + sh + 1, sx + 4, sy + sh + 1, sx - 1, sy + sh - 6)
    p.box(0, 0, sx - 1, H, '#b9824f')
    p.box(sx + sw + 1, 0, W, H, '#b9824f')
    p.box(sx, sy, sw, 1, '#ffffff40')
    scratchers.forEach((t, i) => {
      const x = Math.round(lane(i)),
        y = H - 28
      p.box(x - 25, y, 50, 26, ink)
      p.box(x - 24, y + 1, 48, 24, '#f4ecd0')
      p.text(t.name, x, y + 18, ink, 0.5)
      p.text(t.hardness.toFixed(1), x + 8, y + 6, red)
      const ix = x - 12,
        iy = y + 9
      if (i === 0) {
        // A fingertip, nail up.
        p.oval(ix, iy, 8, 6, ink)
        p.oval(ix, iy, 7, 5, '#f2b98c')
        p.oval(ix + 2, iy - 1, 4, 3, '#c98a6a')
        p.oval(ix + 2, iy - 1, 3, 2, '#fde3d4')
        p.box(ix + 4, iy - 3, 2, 5, white)
      } else if (i === 1) {
        p.oval(ix, iy, 7, 7, ink)
        p.oval(ix, iy, 6, 6, '#c9703a')
        p.oval(ix, iy, 4, 4, '#e08a4a')
        p.box(ix - 3, iy - 4, 3, 1, '#ffc08a')
        p.box(ix, iy - 2, 1, 5, '#8a4424')
      } else {
        p.line(ix - 7, iy + 4, ix + 6, iy - 4, ink, 3)
        p.line(ix - 6, iy + 4, ix + 6, iy - 3, '#aab4c0', 1)
        p.box(ix + 5, iy - 7, 4, 6, ink)
        p.box(ix + 6, iy - 6, 2, 4, '#d5dde6')
        p.box(ix - 9, iy + 5, 2, 2, ink)
      }
    })
  })
  scratchers.forEach((t, i) => {
    if (!used.includes(i)) return
    const x = lane(i),
      y = sy + sh / 2
    const x0 = x - 15,
      y0 = y - sh * 0.24,
      x1 = x + 13,
      y1 = y + sh * 0.24
    const r = rng(scene.seed + i * 7 + 1)
    if (t.hardness >= hardness) {
      // The tool is at least as hard as the rock: it bites in and leaves a groove with powdered rock
      // beside it.
      p.line(x0, y0 + 2, x1, y1 + 2, '#ffffff90', 1)
      p.line(x0, y0, x1, y1, '#14182a', 2)
      p.line(x0 + 1, y0 - 1, x1, y1 - 1, '#00000050', 1)
      for (let k = 0; k < 16; k++) {
        const u = r()
        p.box(x0 + (x1 - x0) * u + r(7) - 3, y0 + (y1 - y0) * u + 3 + r(4), 1, 1, '#fffdf4')
      }
    } else {
      // The rock is harder: the tool wears away instead and leaves a streak of itself on the surface.
      p.line(x0, y0, x1, y1, t.mark + 'd0', 3)
      p.line(x0 + 2, y0, x1 - 2, y1 - 1, '#ffffffb0', 1)
    }
    p.box(Math.round(x) - 25, H - 28, 50, 1, yellow)
    p.box(Math.round(x) - 25, H - 3, 50, 1, yellow)
    p.box(Math.round(x) - 25, H - 28, 1, 26, yellow)
    p.box(Math.round(x) + 24, H - 28, 1, 26, yellow)
  })
  return []
}

function rockAcid({ W, H, scene, state, p, base }: Stage): Hotspot[] {
  const fizzes = flag(scene.params.fizzes)
  const look = rockLooks[scene.taxon] ?? rockLooks.granite
  const dropped = state.applied.length > 0
  const top = Math.round(H * 0.5),
    cx = Math.round(W * 0.5),
    tipY = top - 13
  base((p) => {
    p.box(0, 0, W, H, '#c7e6e0')
    for (let x = 0; x < W; x += 16) p.box(x, 0, 8, top, '#bfdfd9')
    rockSurface(p, 0, top, W, H - top, surfaceOf(scene.taxon, look.texture), scene.seed, look.layered, false, '')
    for (let x = 0; x < W; x += 3)
      p.box(x, top, 3, Math.round(1.5 + Math.sin(x / 11) + Math.sin(x / 4)), '#c7e6e0')
    p.box(0, H - 1, W, 1, ink)
    // The vinegar bottle.
    const bx = Math.round(W * 0.16),
      by = top - 2
    p.box(bx - 17, by - 24, 34, 26, ink)
    p.box(bx - 16, by - 23, 32, 24, '#e8f7ff')
    p.box(bx - 16, by - 18, 32, 19, '#f4e08a')
    p.box(bx - 15, by - 22, 2, 22, '#ffffff')
    p.box(bx - 5, by - 31, 10, 8, ink)
    p.box(bx - 4, by - 30, 8, 6, brick)
    p.box(bx - 16, by - 13, 32, 9, white)
    p.text('VINEGAR', bx + 0.5, by - 11, ink, 0.5)
    // The dropper: a rubber bulb on a glass tube.
    p.box(cx - 4, 0, 9, tipY - 16, ink)
    p.box(cx - 3, 0, 7, tipY - 17, brick)
    p.box(cx - 3, 0, 2, tipY - 17, '#e08a6a')
    p.box(cx - 3, tipY - 17, 7, 13, ink)
    p.box(cx - 2, tipY - 17, 5, 12, '#e8f7ff')
    p.box(cx - 2, tipY - 12, 5, 7, '#f4e08a')
    p.box(cx - 1, tipY - 5, 3, 5, ink)
    p.box(cx, tipY - 5, 1, 4, '#f4e08a')
  })
  if (!dropped) {
    // A drop hangs ready at the tip.
    p.oval(cx, tipY + 2, 2, 3, '#b9a030')
    p.oval(cx, tipY + 2, 1, 2, '#f4e08a')
    p.box(cx, tipY + 1, 1, 1, white)
    return []
  }
  // The drop has landed and spread into a small pool.
  p.oval(cx, top + 6, 17, 5, '#00000030')
  p.oval(cx, top + 5, 16, 4, '#f4e08a90')
  p.oval(cx - 3, top + 4, 9, 2, '#fff7c4a0')
  p.box(cx - 9, top + 3, 5, 1, white)
  if (fizzes) {
    // Acid on a carbonate rock makes carbon dioxide gas, which fizzes up through the pool.
    const r = rng(scene.seed + 51)
    for (let x = -13; x <= 13; x += 3) {
      p.oval(cx + x, top + 4 + (mod(x, 2) ? 1 : 0), 2, 2, '#7f9aae')
      p.oval(cx + x, top + 4 + (mod(x, 2) ? 1 : 0), 2, 1, white)
    }
    for (let i = 0; i < 34; i++) {
      const life = mod(state.time * (0.6 + r(0.6)) + r(), 1),
        bx = cx + r(28) - 14 + Math.sin(life * 5 + i) * 1.5,
        by = top + 4 + r(3) - life * (9 + r(14)),
        size = life < 0.88 ? Math.round(1 + life * 2.2) : 0
      p.at(bx, by, () => {
        if (size) {
          // A dark rim keeps each bubble clear against pale rock.
          p.oval(0, 0, size, size, '#6f8aa0')
          p.oval(0, 0, size - 1, size - 1, white)
          if (size > 2) p.box(0, 0, 1, 1, '#cfe6f2')
        } else {
          // Pop.
          p.box(-3, 0, 2, 1, '#6f8aa0')
          p.box(2, 0, 2, 1, '#6f8aa0')
          p.box(0, -3, 1, 2, '#6f8aa0')
        }
      })
    }
  }
  return []
}

// ---------- Curious valley scenes ----------
// Each scene below lists the `Scene.params` it reads. Numbers may arrive as numbers or numeric strings.

/** The stopwatch the player is holding, so a scene can draw its face: it counts only while `running`. */
const watches = new Map<string, { from: number; shown: number; last: number; running: boolean }>()
function watchReading(key: string, time: number, running: boolean) {
  let w = watches.get(key)
  if (!w || time < w.last - 1e-6) w = { from: time, shown: 0, last: time, running: false }
  if (running && !w.running) w.from = time
  if (running) w.shown = Math.max(0, time - w.from)
  w.running = running
  w.last = time
  if (watches.size > 32) watches.delete(watches.keys().next().value!)
  watches.set(key, w)
  return w.shown
}
/** A round stopwatch face with one hand that sweeps a turn a minute, and the seconds in numbers. */
function stopwatchFace(p: Pen, x: number, y: number, r: number, seconds: number) {
  p.oval(x, y + 1, r + 2, r + 2, '#00000050')
  p.oval(x, y, r + 2, r + 2, ink)
  p.oval(x, y, r + 1, r + 1, '#c0c8d8')
  p.oval(x, y, r, r, white)
  p.box(x - 2, y - r - 5, 4, 3, ink)
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    p.fineLine(x + Math.sin(a) * (r - 1), y - Math.cos(a) * (r - 1), x + Math.sin(a) * (r - 3), y - Math.cos(a) * (r - 3), ink, 1)
  }
  const a = rad(seconds * 6)
  p.fineLine(x, y, x + Math.sin(a) * (r - 3), y - Math.cos(a) * (r - 3), red, 1)
  p.oval(x, y, 1, 1, ink)
  const t = seconds.toFixed(1)
  p.box(x - textWidth(t) / 2 - 2, y + r + 3, textWidth(t) + 4, 9, ink)
  p.box(x - textWidth(t) / 2 - 1, y + r + 4, textWidth(t) + 2, 7, white)
  p.text(t, x, y + r + 5, ink, 0.5)
}

// ---------- storm ----------
// Params: gap (seconds from flash to bang, the true answer), delay (seconds after the view opens before the
// flash, default 2.5), dark (0 to 1, how black the sky is, default 0.7). The flash and bang repeat every
// delay + gap + 5 seconds, so the player can try again. The picture shows the player's own stopwatch.
function storm({ W, H, scene, state, p, base }: Stage): Hotspot[] {
  const q = scene.params
  const gap = clamp(num(q.gap, 6), 0.3, 40),
    delay = clamp(num(q.delay, 2.5), 0.5, 20),
    dark = clamp(num(q.dark, 0.7), 0, 1)
  const t = mod(state.time, delay + gap + 5),
    since = t - delay,
    horizon = Math.round(H * 0.64)
  const bx = Math.round(W * (0.22 + 0.2 * ((scene.seed % 7) / 7)))
  base((p) => {
    const sky = dark > 0.5 ? ['#2c3448', '#3a4660', '#4c5c78'] : ['#58688a', '#7084a2', '#98acc0']
    p.box(0, 0, W, horizon, sky[0])
    p.box(0, horizon * 0.35, W, horizon * 0.65 + 1, sky[1])
    p.box(0, horizon * 0.7, W, horizon * 0.3 + 1, sky[2])
    const r = rng(scene.seed + 61)
    // A towering thundercloud, flat underneath, its top lit pale.
    for (let i = 0; i < 26; i++) {
      const x = r(W),
        y = 4 + r(horizon * 0.38),
        s = 9 + r(14)
      p.oval(x, y + 3, s + 2, s * 0.6, '#1c2236')
      p.oval(x, y, s, s * 0.6, i % 3 ? '#3a4258' : '#4a546c')
      p.oval(x - 2, y - 3, s * 0.6, s * 0.3, '#6a7690')
    }
    p.box(0, Math.round(horizon * 0.5), W, 2, '#1c2236')
    for (let x = 0; x <= W; x += 6) p.oval(x, horizon - 3 - ((x * 7) % 5), 14, 6 + ((x * 3) % 4), '#2a4a46')
    for (let x = 0; x <= W; x += 9) p.oval(x + 3, horizon, 10, 5 + ((x * 5) % 4), '#1f3a38')
    p.box(0, horizon, W, H - horizon, '#2c5238')
    for (let i = 0; i < (W * (H - horizon)) / 16; i++)
      p.box(r(W), horizon + r(H - horizon), 2, 1, i % 3 ? '#244630' : '#3a6a44')
  })
  ctxShake(p, since >= gap && since < gap + 0.35 ? 1 : 0, () => {
    // Rain in slanting streaks.
    if (dark > 0.4) {
      const r = rng(scene.seed + 62)
      for (let i = 0; i < 40; i++) {
        const x = mod(r(W) - state.time * 14, W),
          y = mod(r(H) + state.time * 90, H)
        p.fine(x, y, 1, 4, '#b8c8e060')
      }
    }
    if (since >= 0 && since < 0.5) {
      // The flash: the whole sky goes white for a moment, then fades, and a bolt forks to the ground.
      const k = 1 - since / 0.5
      p.fine(0, 0, W, horizon, `#ffffff${Math.round(k * 120 + 20).toString(16).padStart(2, '0')}`)
      const pts: number[][] = [[bx, Math.round(H * 0.1)]]
      const r = rng(scene.seed + 63)
      while (pts[pts.length - 1][1] < horizon) {
        const [x, y] = pts[pts.length - 1]
        pts.push([x + r(12) - 6, y + 6 + r(7)])
      }
      for (let i = 1; i < pts.length; i++) {
        p.fineLine(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], '#fff3a8', 3)
        p.fineLine(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], white, 1)
      }
      p.oval(bx, horizon, 7, 3, '#fffde4a0')
    }
    // The bang: a ring of sound crosses the meadow toward us, and BOOM shows when it arrives.
    if (since >= 0 && since < gap) {
      const k = since / gap,
        rr = 3 + k * (W * 0.45)
      for (let a = -0.9; a < 0.9; a += 0.06)
        p.box(bx + Math.sin(a) * rr, horizon + 4 + (1 - Math.cos(a)) * rr * 0.5, 2, 1, '#e8f0ff90')
    } else if (since >= gap && since < gap + 0.9) {
      const k = (since - gap) / 0.9
      p.text('BOOM', W / 2, Math.round(H * 0.74 - k * 4), k < 0.7 ? yellow : '#e8c040', 0.5, 2)
    }
  })
  stopwatchFace(p, W - 22, 24, 13, watchReading(`storm|${scene.seed}|${gap}`, state.time, state.running))
  return []
}
/** The outline of an ellipse, one pixel thick. */
function halo(p: Pen, x: number, y: number, rx: number, ry: number, c: string) {
  const n = Math.max(12, Math.round(rx * 4))
  for (let i = 0; i < n; i++) {
    const a = (i * Math.PI * 2) / n
    p.box(x + Math.cos(a) * rx, y + Math.sin(a) * ry, 1, 1, c)
  }
}
/** Runs `draw` shifted a pixel when `amount` is set, for the jolt of a loud noise. */
function ctxShake(p: Pen, amount: number, draw: () => void) {
  if (!amount) return draw()
  p.ctx.save()
  p.ctx.translate(1, 1)
  draw()
  p.ctx.restore()
}

// ---------- lodestone ----------
// Params: deflection (degrees the needle's north end sits from north, positive toward the east, so the
// boulder stands on the right; negative puts it on the left), distance (centimetres from the compass rim to
// the boulder, default 30), division (degrees between dial marks, default 5).
function lodestone({ W, H, scene, state, p, base }: Stage): Hotspot[] {
  const q = scene.params
  const deflection = clamp(num(q.deflection, 0), -180, 180),
    distance = Math.max(1, num(q.distance, 30)),
    division = num(q.division, 5)
  const R = Math.min(Math.floor(H / 2) - 6, Math.floor(W * 0.22)),
    cx = Math.round(W / 2),
    cy = Math.round(H / 2) - 3
  const side = deflection < 0 ? -1 : 1
  const bw = Math.round(W * 0.17),
    bxm = clamp(cx + side * Math.round(W * 0.36), bw + 4, W - bw - 4)
  const dir = (deg: number, r: number) => [cx + Math.sin(rad(deg)) * r, cy - Math.cos(rad(deg)) * r]
  base((p) => {
    meadow(p, 0, 0, W, H, scene.seed)
    // The boulder: dark, heavy and glinting, with the grass flattened at its foot.
    const by = cy + 6
    p.oval(bxm, by + bw * 0.5, bw + 3, Math.round(bw * 0.28), '#2f6a36')
    p.shape(ink, bxm - bw - 1, by + bw * 0.5, bxm - bw + 3, by - bw * 0.5, bxm - 3, by - bw * 0.95, bxm + bw * 0.5, by - bw * 0.8, bxm + bw, by - bw * 0.1, bxm + bw + 1, by + bw * 0.5)
    p.shape('#363a46', bxm - bw, by + bw * 0.5, bxm - bw + 4, by - bw * 0.45, bxm - 3, by - bw * 0.9, bxm + bw * 0.48, by - bw * 0.75, bxm + bw - 1, by - bw * 0.08, bxm + bw, by + bw * 0.5)
    p.shape('#505a6a', bxm - bw + 4, by - bw * 0.2, bxm - 3, by - bw * 0.9, bxm + bw * 0.3, by - bw * 0.72, bxm - 2, by - bw * 0.2)
    p.shape('#22252f', bxm + 2, by + bw * 0.5, bxm + bw * 0.4, by - bw * 0.1, bxm + bw, by - bw * 0.05, bxm + bw, by + bw * 0.5)
    const r = rng(scene.seed + 71)
    for (let i = 0; i < 34; i++) p.box(bxm - bw + 3 + r(bw * 2 - 5), by - bw * 0.8 + r(bw * 1.2), 1 + (i % 4 === 0 ? 1 : 0), 1, i % 2 ? '#e8f2ff' : '#8fa0b8')
    // The dial lies flat on the grass beside it.
    p.oval(cx + 1, cy + 2, R + 3, R + 3, '#3f6f3a')
    p.oval(cx, cy, R + 3, R + 3, ink)
    p.oval(cx, cy, R + 2, R + 2, '#c79a3f')
    p.oval(cx, cy, R, R, ink)
    p.oval(cx, cy, R - 1, R - 1, white)
    p.oval(cx, cy, R - 17, R - 17, '#f4ecd0')
    for (const [deg, name] of [
      [0, 'N'],
      [90, 'E'],
      [180, 'S'],
      [270, 'W'],
    ] as const) {
      const [x, y] = dir(deg, R - 22)
      p.text(name, x + 0.5, y - 2, deg ? ink : red, 0.5)
    }
  })
  const places = decimals(division)
  for (let k = 0; k < Math.round(360 / division); k++) {
    const deg = k * division,
      major = mod(deg, 30) < 1e-6,
      half = mod(deg, 10) < 1e-6
    const [x, y] = dir(deg, R - 1),
      [x2, y2] = dir(deg, R - (major ? 7 : half ? 5 : 3))
    p.fineLine(x, y, x2, y2, ink, major ? 1 : 1 / p.s)
    if (major) {
      const [tx, ty] = dir(deg, R - 12)
      p.text(label(deg, places), tx + 0.5, ty - 2, ink, 0.5)
    }
  }
  // The needle swings to the boulder, overshoots a little and settles. Standing still (time 0) it shows its true place.
  const wobble = 14 * Math.exp(-state.time * 1.1) * Math.sin(state.time * 9) * Math.sign(deflection || 1)
  const heading = deflection + wobble,
    len = Math.max(6, R - 24)
  const [nx, ny] = dir(heading, len),
    [sx, sy] = dir(heading + 180, len)
  // Half the needle's width, across its length.
  const lx = Math.cos(rad(heading)) * 3,
    ly = Math.sin(rad(heading)) * 3
  p.shape(ink, cx - lx * 1.4, cy - ly * 1.4, nx, ny, cx + lx * 1.4, cy + ly * 1.4, sx, sy)
  p.shape(red, cx - lx, cy - ly, nx, ny, cx + lx, cy + ly)
  p.shape('#8d9fb7', cx - lx, cy - ly, sx, sy, cx + lx, cy + ly)
  p.oval(cx, cy, 2, 2, ink)
  p.box(cx - 1, cy - 1, 1, 1, white)
  // How far the boulder is from the compass, in centimetres.
  const x0 = side > 0 ? cx + R + 4 : bxm + bw + 1,
    x1 = side > 0 ? bxm - bw - 1 : cx - R - 4,
    yy = H - 8
  if (x1 - x0 > 14) {
    p.fine(x0, yy, x1 - x0, 1, white)
    for (const x of [x0, x1]) p.fine(x - 0.5, yy - 3, 1, 7, white)
    const tag = `${label(distance, decimals(distance))} cm`
    p.box((x0 + x1) / 2 - textWidth(tag) / 2 - 2, yy - 11, textWidth(tag) + 4, 9, '#3f8a4a')
    p.text(tag, (x0 + x1) / 2, yy - 9, white, 0.5)
  }
  return []
}

// ---------- waterwheel ----------
// Params: turns (whole turns the wheel makes in the watch, the true answer), seconds (length of the watch,
// default 30), flow (0 to 1, how much water the race carries, default 0.5). The wheel turns at turns/seconds
// every second. One board is painted red; each time it reaches the top there is one tappable spot there for
// about a second, and spot i is turn i (counted turns are ringed). The tally of taps shows in the corner.
/** When the red board of turn `i` is at the top, in seconds into the watch. */
export function wheelTopTime(turn: number, turns: number, seconds: number) {
  return ((turn + 0.5) * seconds) / Math.max(turns, 1e-9)
}
function waterwheel({ W, H, scene, state, p, base }: Stage): Hotspot[] {
  const q = scene.params
  const turns = Math.max(0, Math.round(num(q.turns, 6))),
    seconds = Math.max(1, num(q.seconds, 30)),
    flow = clamp(num(q.flow, 0.5), 0, 1)
  const tps = turns / seconds
  const R = Math.min(Math.floor(H * 0.36), Math.floor(W * 0.2)),
    cx = Math.round(W * 0.4),
    cy = Math.round(H * 0.46)
  const surface = cy + R - 5 - Math.round(flow * 3)
  const angle = 2 * Math.PI * tps * state.time + Math.PI / 2
  base((p) => {
    p.box(0, 0, W, H, '#bfeadf')
    for (let i = 0; i < 8; i++) p.oval(mod(i * 41, W), 6 + mod(i * 23, 24), 14, 7, i % 2 ? '#a5dcc0' : '#d5f4e4')
    // The mill wall behind the wheel.
    p.box(cx - R - 14, 0, 1 + 2 * (R + 14), surface + 4, '#6b5a50')
    p.box(cx - R - 13, 0, 2 * (R + 14) - 1, surface + 4, '#a89a88')
    const r = rng(scene.seed + 81)
    for (let y = 2; y < surface; y += 7)
      for (let x = cx - R - 13 + ((y / 7) % 2 ? 0 : 8); x < cx + R + 14; x += 16) {
        p.box(x, y, 15, 1, '#6b5a50')
        p.box(x + 15, y, 1, 7, '#6b5a50')
        if (r() < 0.2) p.box(x + 2, y + 2, 4, 2, '#8a7c6a')
      }
    meadow(p, 0, surface + 4, W, H - surface - 4, scene.seed)
  })
  // The wheel: eight spokes, a rim of two rings, eight boards.
  const wood = ['#2e1f1a', '#5e3a2a', '#8a5a3a', '#b88050']
  const at = (a: number, r: number) => [cx + Math.cos(a) * r, cy + Math.sin(a) * r]
  for (let i = 0; i < 8; i++) {
    const a = angle + (i * Math.PI) / 4,
      [x0, y0] = at(a, 3),
      [x1, y1] = at(a, R - 3)
    p.line(x0, y0, x1, y1, wood[0], 3)
    p.line(x0, y0, x1, y1, wood[2], 1)
  }
  for (const r of [R, R - 6])
    for (let k = 0; k < 90; k++) {
      const [x, y] = at((k * Math.PI * 2) / 90, r)
      p.box(x - 1, y - 1, 3, 3, wood[0])
    }
  for (const r of [R, R - 6])
    for (let k = 0; k < 90; k++) {
      const [x, y] = at((k * Math.PI * 2) / 90, r)
      p.box(x, y, 1, 1, k % 3 ? wood[2] : wood[3])
    }
  for (let i = 0; i < 8; i++) {
    const a = angle + (i * Math.PI) / 4 + Math.PI / 8,
      [x0, y0] = at(a, R - 1),
      [x1, y1] = at(a, R + 7),
      marked = i === 0
    p.line(x0, y0, x1, y1, ink, 5)
    p.line(x0, y0, x1, y1, marked ? red : wood[3], 3)
    if (marked) p.line(x0, y0, x1, y1, '#ff8a6c', 1)
  }
  p.oval(cx, cy, 6, 6, ink)
  p.oval(cx, cy, 5, 5, '#8a96a8')
  p.oval(cx - 1, cy - 1, 2, 2, white)
  // The water in the race runs under the wheel, right to left, and covers the foot of it.
  const w2 = W
  p.fine(0, surface, w2, H - surface, '#1c7ab0')
  p.fine(0, surface, w2, 4, '#56c0dc')
  const r = rng(scene.seed + 82)
  for (let i = 0; i < 30; i++) {
    const y = surface + 2 + r(H - surface - 4),
      x = mod(r(W + 20) - state.time * (6 + flow * 26) * (0.6 + r(0.6)), W + 20) - 10
    p.fine(x, y, 4 + r(6), 1, i % 3 ? '#8adaee' : '#c4f4f8')
  }
  // Spots at the top, and the tally.
  const spots: Hotspot[] = []
  for (let i = 0; i < Math.min(turns, 60); i++) {
    const near = Math.abs(state.time - wheelTopTime(i, turns, seconds)) < 0.45
    spots.push(near ? { x: cx, y: cy - R - 4, r: 14 } : { x: -1000, y: -1000, r: 0 })
    if (near && state.counted.includes(i)) p.ring(cx, cy - R - 4, 9, white)
  }
  const done = state.counted.length,
    bx = W - 52,
    by = 6
  p.box(bx - 1, by - 1, 47, 33, ink)
  p.box(bx, by, 45, 31, '#f4ecd0')
  p.text('TALLY', bx + 22, by + 3, ink, 0.5)
  for (let i = 0; i < Math.min(done, 30); i++) {
    const group = Math.floor(i / 5),
      inGroup = i % 5,
      gx = bx + 4 + (group % 3) * 14,
      gy = by + 11 + Math.floor(group / 3) * 10
    if (inGroup < 4) p.box(gx + inGroup * 2, gy, 1, 7, ink)
    else p.line(gx - 1, gy + 6, gx + 8, gy, red)
  }
  p.text(String(done), bx + 22, by + 24, ink, 0.5)
  return spots
}

// ---------- log-under ----------
// Params: liceDamp, liceDry, beetlesDamp, beetlesDry (how many woodlice and beetles sit on each side),
// view ('both', 'damp' or 'dry': which side fills the picture, default 'both'). Every creature shown is a
// tappable spot, in the order: damp woodlice, damp beetles, dry woodlice, dry beetles.
function woodlouse(p: Pen, flick: number) {
  p.oval(0, 0, 5, 3, '#2c3038')
  p.oval(0, -1, 4, 2, '#8a93a0')
  for (let i = -3; i <= 3; i += 2) p.box(i, -2, 1, 4, '#5a626e')
  p.box(-4, -1, 2, 1, '#c4ccd8')
  for (const d of [-1, 1]) {
    p.box(5, d * 1 + flick * d, 2, 1, '#2c3038')
    for (let i = -3; i <= 3; i += 2) p.box(i, d * 3, 1, 1, '#2c3038')
  }
}
function groundBeetle(p: Pen, flick: number) {
  p.oval(0, 0, 5, 3, '#0e1018')
  p.oval(0, 0, 4, 2, '#222a3a')
  p.box(-1, -1, 4, 1, '#4a6a8a')
  p.box(-4, -1, 1, 3, '#0e1018')
  p.box(0, -2, 1, 5, '#0e1018')
  for (const d of [-1, 1]) {
    p.box(5, d + flick * d, 2, 1, '#0e1018')
    for (let i = -2; i <= 2; i += 2) p.box(i, d * 3, 1, 1, '#0e1018')
  }
}
/** Places for `n` creatures inside a box, kept apart, in a repeatable order. */
function scatter(seed: number, n: number, x: number, y: number, w: number, h: number, gap: number) {
  const r = rng(seed),
    out: number[][] = []
  for (let tries = 0; out.length < n && tries < 3000; tries++) {
    const px = x + r(w),
      py = y + r(h)
    if (out.every(([u, v]) => Math.hypot(u - px, v - py) > gap - tries / 300)) out.push([px, py])
  }
  return out
}
function logUnder({ W, H, scene, state, p, base }: Stage): Hotspot[] {
  const q = scene.params
  const view = str(q.view, 'both')
  const lice = [Math.round(num(q.liceDamp, 0)), Math.round(num(q.liceDry, 0))],
    beetles = [Math.round(num(q.beetlesDamp, 0)), Math.round(num(q.beetlesDry, 0))]
  const sides = view === 'damp' ? [0] : view === 'dry' ? [1] : [0, 1]
  const top = 20,
    width = W / sides.length
  base((p) => {
    p.box(0, 0, W, H, '#3a2a20')
    sides.forEach((side, i) => {
      const x0 = Math.round(i * width),
        w = Math.round(width)
      const r = rng(scene.seed + 91 + side)
      if (side === 0) {
        // Damp: dark, wet ground with a sheen, pale threads of fungus and wet leaf scraps.
        p.box(x0, top, w, H - top, '#3b2a1e')
        for (let k = 0; k < w * 1.4; k++) p.box(x0 + r(w), top + r(H - top), 2 + r(3), 1, ['#2c1e16', '#4a3626', '#33241a'][k % 3])
        for (let k = 0; k < 16; k++) p.box(x0 + r(w), top + 2 + r(H - top - 4), 3, 1, '#8ab8c8a0')
        for (let k = 0; k < 8; k++) {
          const tx = x0 + r(w),
            ty = top + r(H - top)
          p.line(tx, ty, tx + r(14) - 7, ty + r(8) - 4, '#e8e0c8')
        }
        for (let k = 0; k < 4; k++) p.oval(x0 + r(w), top + 6 + r(H - top - 12), 5, 2, '#5a4a28')
      } else {
        // Dry: pale, crumbly soil with cracks and bits of dry bark.
        p.box(x0, top, w, H - top, '#c4a474')
        for (let k = 0; k < w * 1.4; k++) p.box(x0 + r(w), top + r(H - top), 2 + r(3), 1, ['#d8bc8a', '#b8955f', '#e4cc9c'][k % 3])
        for (let k = 0; k < 5; k++) {
          let x = x0 + r(w),
            y = top + r(H - top)
          for (let s = 0; s < 10; s++) {
            const nx = x + r(5) - 2.5,
              ny = y + r(4) - 1
            p.line(x, y, nx, ny, '#7a5a38')
            x = nx
            y = ny
          }
        }
        for (let k = 0; k < 4; k++) p.box(x0 + r(w - 8), top + 4 + r(H - top - 8), 6, 2, '#8a6a46')
      }
      if (i) p.box(x0, top, 1, H - top, ink)
    })
    // The log, rolled back along the top: its underside, dark and soft.
    p.box(0, 0, W, top, ink)
    p.box(0, 0, W, top - 2, '#4e3830')
    for (let x = 0; x < W; x += 3) p.box(x, mod(x * 7, 5), 2, top - 3 - mod(x * 5, 4), x % 2 ? '#5e4438' : '#42302a')
    for (let x = 0; x < W; x += 11) p.box(x, top - 4, 6, 2, '#2c6a3a')
    sides.forEach((side, i) => {
      const t = side ? 'DRY' : 'DAMP',
        cx = Math.round(i * width + width / 2)
      p.box(cx - textWidth(t) / 2 - 2, 2, textWidth(t) + 4, 9, ink)
      p.text(t, cx, 4, side ? yellow : mint, 0.5)
    })
  })
  const spots: Hotspot[] = []
  let n = 0
  sides.forEach((side, i) => {
    const x0 = i * width
    const all: [number, boolean][] = [
      ...Array.from({ length: Math.max(0, lice[side]) }, (): [number, boolean] => [0, true]),
      ...Array.from({ length: Math.max(0, beetles[side]) }, (): [number, boolean] => [1, false]),
    ]
    scatter(scene.seed + 7 + side * 13, all.length, x0 + 9, top + 8, width - 18, H - top - 16, 14).forEach(([x, y], k) => {
      const flick = Math.round(Math.sin(state.time * 6 + k * 1.7)),
        turn = (k * 2.4) % (Math.PI * 2)
      p.at(x, y, () => {
        p.ctx.rotate(turn)
        if (all[k][1]) woodlouse(p, flick)
        else groundBeetle(p, flick)
      })
      spots.push({ x, y, r: 9 })
      if (state.counted.includes(n)) p.ring(x, y, 8, white)
      n++
    })
  })
  return spots
}

// ---------- pond-tray ----------
// Params: tadpoles, snails, nymphs, beetles, shrimp, newts (how many of each the net caught), weed (0 to 1,
// how much pondweed is in the tray), count ('all', or one of those names: only that kind can be tapped).
// Spots follow the creatures in the order of the list above, each kind in turn.
const trayKinds = ['tadpoles', 'snails', 'nymphs', 'beetles', 'shrimp', 'newts'] as const
function trayCreature(p: Pen, kind: string, wag: number) {
  if (kind === 'tadpoles') {
    p.oval(0, 0, 3, 2, '#1c1c24')
    p.oval(-1, -1, 2, 1, '#4a4a58')
    for (let i = 0; i < 5; i++) p.box(-4 - i, Math.round(Math.sin(i + wag) * 1), 1, 1, i < 4 ? '#2c2c38' : '#6a6a78')
    p.box(2, -1, 1, 1, white)
  } else if (kind === 'snails') {
    p.oval(-1, 0, 4, 2, '#b8a888')
    p.oval(-1, -3, 4, 4, '#4a3a22')
    p.oval(-1, -3, 3, 3, '#a8864a')
    p.oval(-1, -3, 1, 1, '#4a3a22')
    p.box(-2, -4, 3, 1, '#d8bc7a')
    p.box(3, -1, 2, 1, '#a09070')
    p.box(4, -3, 1, 2, '#a09070')
  } else if (kind === 'nymphs') {
    p.box(-4, -1, 8, 2, '#5a5a30')
    p.box(-3, -1, 5, 1, '#8a8a48')
    p.oval(5, 0, 2, 2, '#3a3a20')
    for (const d of [-2, 0, 2]) p.box(-7, d + Math.round(Math.sin(wag + d)), 3, 1, '#8a8a48')
    for (let i = -2; i <= 2; i += 2) {
      p.box(i, -3, 1, 2, '#3a3a20')
      p.box(i, 2, 1, 2, '#3a3a20')
    }
  } else if (kind === 'beetles') {
    p.oval(0, 0, 4, 3, '#14161e')
    p.oval(0, 0, 3, 2, '#2c3a2c')
    p.box(-1, -1, 3, 1, '#7a9a5a')
    p.box(-4, -2, 8, 1, '#c8a838')
    for (const d of [-1, 1]) p.box(Math.round(Math.sin(wag * 2) * 2) - 1, d * 4, 4, 1, '#14161e')
  } else if (kind === 'shrimp') {
    p.shape('#6a6a62', -5, 0, -3, -3, 3, -3, 5, 1, 3, 3, -2, 2)
    p.shape('#a8a89a', -4, 0, -3, -2, 3, -2, 4, 0)
    for (let i = -3; i <= 3; i += 2) p.box(i, 3, 1, 2, '#8a8a7c')
    p.box(-6, -1, 2, 1, '#6a6a62')
    p.box(5, 1, 2, 1, '#6a6a62')
  } else {
    // A small newt: olive on top, orange below, with a flat tail.
    p.shape('#3a4a2a', -7, 0, -3, -2, 3, -2, 6, 0, 3, 2, -3, 2)
    p.shape('#6a7a3a', -5, 0, -3, -1, 3, -1, 5, 0)
    p.box(-3, 2, 6, 1, '#e08a2a')
    p.oval(7, 0, 2, 2, '#3a4a2a')
    p.box(8, -1, 1, 1, '#f4e08a')
    for (let i = 0; i < 5; i++) p.box(-8 - i, Math.round(Math.sin(i * 0.9 + wag)), 1, 1, '#3a4a2a')
    for (const x of [-3, 3]) p.box(x, -3, 1, 2, '#3a4a2a')
  }
}
function pondTray({ W, H, scene, state, p, base }: Stage): Hotspot[] {
  const q = scene.params
  const which = str(q.count, 'all'),
    weed = clamp(num(q.weed, 0.4), 0, 1)
  const counts = trayKinds.map((k) => Math.max(0, Math.round(num(q[k], 0))))
  const tx = 6,
    ty = 6,
    tw = W - 12,
    th = H - 12
  base((p) => {
    p.box(0, 0, W, H, '#8a6a46')
    for (let y = 0; y < H; y += 4) p.box(0, y, W, 1, y % 8 ? '#9a7a54' : '#7a5a3a')
    // The white tray: a thick rim, then shallow water over a pale floor.
    p.box(tx - 1, ty + 2, tw + 3, th + 2, '#00000040')
    p.box(tx - 1, ty - 1, tw + 2, th + 2, ink)
    p.box(tx, ty, tw, th, '#f4f4f0')
    p.box(tx + 4, ty + 4, tw - 8, th - 8, '#c8c8c4')
    p.box(tx + 5, ty + 5, tw - 10, th - 10, '#cfe7e6')
    p.box(tx + 5, ty + 5, tw - 10, 2, '#a8c8c8')
    p.box(tx + 5, ty + 5, 2, th - 10, '#b4d4d4')
    const r = rng(scene.seed + 101)
    for (let i = 0; i < (tw * th) / 220; i++) p.box(tx + 6 + r(tw - 12), ty + 6 + r(th - 12), 3 + r(5), 1, '#e4f2f2')
    // Pondweed: green strands and a few round leaves, over the bottom of the tray.
    const strands = Math.round(weed * 9)
    for (let i = 0; i < strands; i++) {
      let x = tx + 8 + r(tw - 16),
        y = ty + th - 7
      for (let s = 0; s < 8 + r(6); s++) {
        const nx = x + r(5) - 2.5,
          ny = y - 3
        p.line(x, y, nx, ny, i % 2 ? '#3f914c' : '#2a6a40')
        if (s % 2) p.box(nx - 1, ny, 3, 1, '#74c868')
        x = nx
        y = ny
      }
    }
  })
  const spots: Hotspot[] = []
  let n = 0
  trayKinds.forEach((kind, ki) => {
    scatter(scene.seed + 11 + ki * 5, counts[ki], tx + 14, ty + 12, tw - 28, th - 24, 17).forEach(([x, y], k) => {
      const wag = state.time * 5 + k,
        dx = Math.sin(state.time * 0.7 + k * 2 + ki) * 1.5,
        dy = Math.cos(state.time * 0.6 + k * 3) * 1
      p.at(x + dx, y + dy, () => {
        if (ki % 2) p.ctx.scale(-1, 1)
        trayCreature(p, kind, wag)
      })
      const live = which === 'all' || which === kind
      spots.push(live ? { x: x + dx, y: y + dy, r: 9 } : { x: -1, y: -1, r: 0 })
      if (live && state.counted.includes(n)) p.ring(x + dx, y + dy, 8, '#1a6a50')
      n++
    })
  })
  return spots
}

// ---------- moss-squeeze ----------
// Params: ml (millilitres of water in the jug, the true reading), jugMax (top of the jug's scale, default
// 250), division (millilitres between marks, default 10), grams (the moss's dry weight, shown on its label,
// optional). A hand squeezes a clump of sphagnum and drops fall into the jug.
function mossSqueeze({ W, H, scene, state, p, base }: Stage): Hotspot[] {
  const q = scene.params
  const ml = Math.max(0, num(q.ml, 100)),
    jugMax = Math.max(10, num(q.jugMax, 250)),
    division = Math.max(0.5, num(q.division, 10))
  const jx = Math.round(W * 0.56),
    jw = Math.round(W * 0.3),
    jb = H - 8,
    jt = 38
  const ppu = (jb - jt - 4) / jugMax
  const Y = (v: number) => jb - 2 - v * ppu
  base((p) => {
    p.box(0, 0, W, H, '#bfeadf')
    p.box(0, H - 6, W, 6, '#8a6a46')
    p.box(0, H - 6, W, 1, '#b8905a')
    // The jug: clear, thick walls and a spout at the top left.
    p.box(jx - 2, jt - 1, jw + 4, jb - jt + 3, ink)
    p.box(jx - 1, jt, jw + 2, jb - jt + 1, '#e8f7ff')
    p.box(jx, jt + 1, jw, jb - jt - 2, '#f6fcff')
    p.box(jx - 5, jt - 2, 5, 3, ink)
    p.box(jx - 4, jt - 1, 4, 1, '#e8f7ff')
    p.box(jx + 3, jt + 3, 2, jb - jt - 8, white)
    // The hand and the moss are drawn each frame below.
  })
  // Water in the jug: the level is exactly ml on the scale.
  if (ml > 0) {
    p.fine(jx, Y(ml), jw, jb - 1 - Y(ml), '#229adb')
    p.fine(jx, Y(ml), jw, 1.2, '#97f3ed')
    p.fine(jx + 3, Y(ml) + 1, 2, jb - 3 - Y(ml), '#61d8ef')
  }
  // The scale down the right-hand side of the jug.
  const { every, places } = numbering(division, division * ppu, (pl) => textWidth(label(jugMax, pl)))
  for (let k = 0; k * division <= jugMax + 1e-6; k++) {
    const major = mod(k, every) === 0,
      y = Y(k * division),
      len = major ? 7 : mod(k, every / 2) === 0 && every % 2 === 0 ? 5 : 3
    p.fine(jx + jw - len, y - 0.5, len, 1, ink)
    if (major) p.text(label(k * division, places), jx + jw - 9, y - 2, ink, 1)
  }
  p.text('ML', jx + jw + 4, jt - 1, ink, 0)
  // The hand: a fist round a clump of sphagnum, held over the jug's mouth.
  const hx = jx + Math.round(jw * 0.45),
    hy = 11,
    squeeze = 0.5 + 0.5 * Math.sin(state.time * 3)
  const red2 = '#d06a48'
  p.oval(hx, hy + 8, 13, 10, '#6a2a2a')
  p.oval(hx, hy + 7, 12, 9, '#4a9a48')
  const r = rng(scene.seed + 111)
  for (let i = 0; i < 50; i++) {
    const a = r(6.28),
      d = Math.sqrt(r()) * 11
    p.box(hx + Math.cos(a) * d, hy + 7 + Math.sin(a) * d * 0.75, 2, 1, ['#7cc454', '#b4e078', '#4a9a48', red2][i % 4])
  }
  p.oval(hx + 1, hy - 2 + squeeze, 10, 4, '#c98a6a')
  p.oval(hx, hy - 3 + squeeze, 10, 3, '#f2b98c')
  for (let i = 0; i < 4; i++) {
    p.oval(hx - 9 + i * 6, hy + 5 - squeeze, 3, 5, '#c98a6a')
    p.oval(hx - 9 + i * 6, hy + 4 - squeeze, 2, 4, '#f2b98c')
  }
  p.oval(hx + 12, hy + 9, 3, 5, '#f2b98c')
  // Water runs from the moss in drops that fall into the jug.
  const dropFrom = hy + 18,
    dropTo = Math.max(dropFrom + 2, Y(ml) - 1)
  for (let i = 0; i < 4; i++) {
    const life = mod(state.time * 0.9 + i * 0.25, 1)
    p.oval(hx - 3 + (i % 2) * 6, dropFrom + life * life * (dropTo - dropFrom), 1, 2, '#97f3ed')
  }
  if (num(q.grams, 0) > 0) {
    const t = `${label(num(q.grams, 0), decimals(num(q.grams, 0)))} G MOSS`
    p.box(4, H - 17, textWidth(t) + 4, 9, ink)
    p.box(5, H - 16, textWidth(t) + 2, 7, white)
    p.text(t, 6, H - 15, ink, 0)
  }
  return []
}

// ---------- cave-drip ----------
// Params: interval (seconds between one drip landing and the next, the true answer, default 4), lantern
// (1 lit, 0 unlit, default 1). A drop swells at the tip, falls and lands every `interval` seconds, the first
// landing `interval` seconds after the view opens.
function caveDrip({ W, H, scene, state, p, base }: Stage): Hotspot[] {
  const q = scene.params
  const interval = clamp(num(q.interval, 4), 0.5, 30),
    lit = q.lantern === undefined ? true : flag(q.lantern)
  const sx = Math.round(W * 0.58),
    floor = Math.round(H * 0.86),
    tipY = Math.round(H * 0.58),
    lx = Math.round(W * 0.2),
    ly = floor - 6
  base((p) => {
    p.box(0, 0, W, H, '#14121a')
    const r = rng(scene.seed + 121)
    for (let i = 0; i < (W * H) / 30; i++) p.box(r(W), r(H), 2 + r(4), 1, ['#1c1a24', '#221e2a', '#100e16'][i % 3])
    // Ceiling and walls close in; the floor is wet rock.
    for (let x = 0; x < W; x += 5) p.box(x, 0, 6, 4 + mod(x * 7, 9), '#0c0a10')
    p.box(0, floor, W, H - floor, '#1e1c26')
    p.box(0, floor, W, 1, '#3a3648')
    // The stalactite: cream calcite hanging from a stub in the roof, ridged along its length.
    p.shape(ink, sx - 14, 0, sx + 14, 0, sx + 8, 8, sx + 2, tipY + 1, sx, tipY + 4, sx - 2, tipY + 1, sx - 8, 8)
    p.shape('#a8946a', sx - 13, 0, sx + 13, 0, sx + 7, 8, sx + 1, tipY, sx, tipY + 3, sx - 1, tipY, sx - 7, 8)
    p.shape('#e0cca0', sx - 13, 0, sx - 2, 0, sx - 4, 8, sx - 1, tipY, sx, tipY + 3, sx - 7, 8)
    p.shape('#7a6848', sx + 3, 0, sx + 13, 0, sx + 7, 8, sx + 1, tipY)
    for (let y = 6; y < tipY; y += 4) p.box(sx - 5 + Math.round((y / tipY) * 5), y, 1, 3, '#fff0c8')
    // The puddle beneath it.
    p.oval(sx, floor + 6, 20, 4, '#0a0810')
    p.oval(sx, floor + 5, 19, 3, '#1c2a3a')
  })
  const t = state.time
  if (lit) {
    // Lantern light in steps: warm rings that die away into the dark.
    const flick = 1 + 0.025 * Math.sin(t * 11) + 0.02 * Math.sin(t * 17)
    for (let i = 6; i >= 1; i--) {
      const rr = Math.round(i * (W * 0.075) * flick)
      p.oval(lx + 6, ly - 6, rr, Math.round(rr * 0.8), `#ffc864${(0x1a + (7 - i) * 0x10).toString(16)}`)
    }
  }
  // The lantern itself.
  p.box(lx - 1, ly - 5, 9, 12, ink)
  p.box(lx, ly - 4, 7, 10, '#6a4a2a')
  p.box(lx + 1, ly - 3, 5, 7, lit ? '#ffe9a0' : '#3a3a40')
  if (lit) p.box(lx + 2, ly - 2 + Math.round(Math.sin(t * 9)), 3, 4, '#ffb52e')
  p.box(lx + 2, ly - 8, 3, 3, ink)
  // The drop: it swells at the tip, falls, and rings the puddle where it lands.
  const phase = mod(t, interval),
    fall = 0.4
  const lands = interval - phase
  if (lit) {
    if (lands > fall) {
      const k = 1 - (lands - fall) / (interval - fall),
        rr = 0.5 + k * 1.6
      p.oval(sx, tipY + 4 + rr, Math.max(1, Math.round(rr - 0.4)), Math.max(1, Math.round(rr)), '#bfe4f4')
      p.box(sx, tipY + 4, 1, 1, white)
    } else {
      const k = 1 - lands / fall,
        y = tipY + 5 + k * k * (floor + 5 - tipY - 5)
      p.oval(sx, y, 1, 2, '#bfe4f4')
      p.box(sx, y - 1, 1, 1, white)
    }
    // Ripples spread from where the last drop landed.
    const since = phase < interval ? phase : 0
    if (since < 1.6) {
      const k = since / 1.6
      for (let ring = 0; ring < 2; ring++) {
        const rr = 2 + (k - ring * 0.18) * 18
        if (rr > 2 && k - ring * 0.18 > 0)
          halo(p, sx, floor + 5, rr, rr * 0.22, `#bfe4f4${Math.round((1 - k) * 160 + 30).toString(16).padStart(2, '0')}`)
      }
    }
  }
  return []
}

// ---------- The one way in ----------

const scenes: Record<string, (stage: Stage) => Hotspot[]> = {
  'tree-shadow': treeShadow,
  'tree-girth': treeGirth,
  'tree-core': treeCore,
  leaf,
  shrub,
  'flower-patch': flowerPatch,
  flower,
  fungus,
  'rock-face': rockFace,
  'rock-scratch': rockScratch,
  'rock-acid': rockAcid,
  'river-float': riverFloat,
  thermometer,
  compass,
  stones,
  storm,
  lodestone,
  waterwheel,
  'log-under': logUnder,
  'pond-tray': pondTray,
  'moss-squeeze': mossSqueeze,
  'cave-drip': caveDrip,
}

const layers = new Map<string, HTMLCanvasElement>()

/**
 * Paints the magnified view for one step into the w by h canvas and returns its tappable spots,
 * in canvas pixels and in a stable order. A spot that cannot be tapped right now has r 0.
 */
export function paintScene(
  ctx: CanvasRenderingContext2D,
  scene: Scene,
  w: number,
  h: number,
  state: SceneState,
): Hotspot[] {
  // Art is drawn on a grid of at least 160 by 90 and scaled up by a whole number so pixels stay square.
  const fit = Math.min(w / 160, h / 90)
  const s = fit >= 1 ? Math.floor(fit) : fit
  const W = Math.max(1, Math.floor(w / s)),
    H = Math.max(1, Math.floor(h / s))
  const ox = Math.floor((w - W * s) / 2),
    oy = Math.floor((h - H * s) / 2)
  ctx.save()
  ctx.imageSmoothingEnabled = false
  ctx.globalAlpha = 1
  ctx.fillStyle = ink
  ctx.fillRect(0, 0, w, h)
  ctx.translate(ox, oy)
  ctx.scale(s, s)
  ctx.beginPath()
  ctx.rect(0, 0, W, H)
  ctx.clip()
  const stage: Stage = {
    W,
    H,
    scene,
    state: {
      time: num(state?.time, 0),
      running: !!state?.running,
      counted: list(state?.counted),
      applied: Array.isArray(state?.applied) ? state.applied.map((id) => String(id)) : [],
      value: state?.value,
    },
    p: pen(ctx, s),
    base(paint, extra = '') {
      const key = [scene.id, scene.taxon, scene.seed, W, H, extra, JSON.stringify(scene.params)].join('|')
      let layer = layers.get(key)
      if (!layer) {
        const art = sheet(W, H)
        paint(pen(art, 1))
        layer = art.canvas
        layers.set(key, layer)
        if (layers.size > 16) layers.delete(layers.keys().next().value!)
      }
      ctx.drawImage(layer, 0, 0)
    },
  }
  let spots: Hotspot[] = []
  try {
    spots = (scenes[scene.id] ?? (() => []))(stage)
  } finally {
    ctx.restore()
  }
  return spots.map(({ x, y, r }) =>
    r > 0 ? { x: ox + x * s, y: oy + y * s, r: r * s } : { x: -1, y: -1, r: 0 },
  )
}
