// Map sprites for the living world. Every specimen is drawn from its taxon and its own data, so a
// child who knows the real tree, shrub or rock can name it from the map. Sprites are symbols, larger
// than life, drawn full size with the base on the bottom row; the caller scales by `specimen.scale`.
import type { FruitState } from '../living/specimens'
import type { Season, Specimen, TaxonId } from '../living/types'
import { painter, rng, sheet } from './pixel'
import { cottage, signpost } from './village'

export interface Look {
  season: Season
  fruit?: FruitState
  flowering?: boolean
  fruiting?: boolean
  /** How much of the crown is in leaf, 0 bare to 1 full (from the almanac's leafState). */
  leaf?: number
  /** How far the leaves have turned to their autumn colour, 0 green to 1 fully turned. */
  colour?: number
}

type Ramp = readonly string[]
/** Outline, shadow, body, light, shine. */
type Bark = readonly [string, string, string, string, string]
type Dab = 'leaf' | 'fine' | 'round' | 'needle'
type Blob = number[]

const TAU = Math.PI * 2
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n))
function hash(text: string) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619)
  return (h >>> 0) | 1
}

function pen(w: number, h: number, seed: number, v = 1) {
  const ctx = sheet(w, h)
  ctx.translate(Math.floor(w / 2), h - 1)
  const random = rng(seed | 1)
  for (let i = 0; i < 4; i++) random()
  const R = (n: number) => Math.floor(random(n))
  return { ctx, random, R, v, leaf: 1, colour: 0, ...painter(ctx) }
}
type Pen = ReturnType<typeof pen>

/** Paint only over pixels that are already drawn, for grain, veins and lichen. */
function atop(p: Pen, paint: () => void) {
  p.ctx.globalCompositeOperation = 'source-atop'
  paint()
  p.ctx.globalCompositeOperation = 'source-over'
}
/** A filled polygon from a flat list of x, y pairs. */
const area = (p: Pen, c: string, pts: number[]) => p.shape(c, ...pts)
/** A small picture given as rows of text, X for a filled pixel. */
function bits(p: Pen, x: number, y: number, c: string, rows: string[]) {
  rows.forEach((row, j) => [...row].forEach((ch, i) => ch === 'X' && p.box(x + i, y + j, 1, 1, c)))
}
/** A filled polygon with a one pixel outline. */
function blob(p: Pen, ink: string, fill: string, pts: number[]) {
  for (const [dx, dy] of [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ])
    p.shape(ink, ...pts.map((n, i) => n + (i % 2 ? dy : dx)))
  p.shape(fill, ...pts)
}

// ---------- Colour ----------

// Eight steps from outline to shine, in the family of the old forest's greens.
const leaves: Record<string, Record<'spring' | 'summer' | 'autumn', Ramp>> = {
  oak: {
    spring: ['#29493d', '#276146', '#388348', '#58a13d', '#80bc3f', '#a6d840', '#cce55b', '#f1f780'],
    summer: ['#164942', '#19604c', '#207553', '#33904d', '#55ac4c', '#87c845', '#b8df5c', '#e0ef78'],
    autumn: ['#473947', '#6f3b3f', '#96503a', '#bd6a33', '#d98a36', '#eeaa42', '#f9cb5c', '#ffe58a'],
  },
  birch: {
    spring: ['#2c4c3c', '#33694a', '#4c8a4c', '#72a846', '#98c44a', '#bcdc58', '#daea78', '#f4f8a0'],
    summer: ['#1f4a40', '#27634a', '#3a8050', '#589c4c', '#7cb650', '#a2cf58', '#c6e270', '#e8f294'],
    autumn: ['#4d3f36', '#80582e', '#b07e28', '#d6a42a', '#efc636', '#fbdc4e', '#ffeb78', '#fff6ac'],
  },
  willow: {
    spring: ['#2a4c40', '#3a6c4c', '#588c52', '#7cab56', '#a0c660', '#c0dc70', '#dcec90', '#f2f8b8'],
    summer: ['#1d4648', '#286053', '#3c7c60', '#589a6c', '#7cb47a', '#a0cc8c', '#c2e0a4', '#e2f2c6'],
    autumn: ['#463f38', '#6e5c34', '#978032', '#bca43c', '#d8c24e', '#eada6a', '#f6ea90', '#fcf6bc'],
  },
  // Alder leaves stay on late and never turn bright. They darken and wither, so its autumn is a dull olive.
  alder: {
    spring: ['#173f3c', '#1c5444', '#256b4a', '#34844c', '#4e9c4e', '#72b454', '#98cc62', '#bee07c'],
    summer: ['#12393a', '#154a40', '#1a5c45', '#237048', '#34884a', '#52a04c', '#78b856', '#a0d068'],
    autumn: ['#2c3a30', '#3a4c34', '#4e6238', '#687a3a', '#869040', '#a6a84c', '#c4c060', '#dcd884'],
  },
  apple: {
    spring: ['#24493e', '#2a6448', '#3f844a', '#5fa248', '#84bc4a', '#a8d456', '#cce66e', '#eef690'],
    summer: ['#1a4840', '#1f5f48', '#2c7a4c', '#44944a', '#64ac4a', '#8cc650', '#b6dc64', '#dcee84'],
    autumn: ['#473c40', '#74483a', '#a06234', '#c88434', '#e2a63a', '#f4c448', '#fcdc68', '#fff09a'],
  },
  bramble: {
    spring: ['#173f3c', '#1c5444', '#286e4a', '#3c8a4c', '#58a44e', '#7cbc54', '#a4d264', '#c8e480'],
    summer: ['#12393a', '#154a40', '#1a5c45', '#237048', '#34884a', '#52a04c', '#78b856', '#a0d068'],
    autumn: ['#2a3038', '#3a3a40', '#4c5040', '#5c6c40', '#7a8444', '#9a6a4a', '#b8584c', '#d87a5c'],
  },
  bilberry: {
    spring: ['#2c4c3c', '#33694a', '#4c8a4c', '#72a846', '#98c44a', '#bcdc58', '#daea78', '#f4f8a0'],
    summer: ['#1f4a40', '#27634a', '#3a8050', '#589c4c', '#7cb650', '#a2cf58', '#c6e270', '#e8f294'],
    autumn: ['#42303a', '#6e3038', '#9c3a38', '#c44a3a', '#de6a42', '#f08c50', '#f8b070', '#fcd09a'],
  },
}
leaves.hazel = { spring: leaves.oak.spring, summer: leaves.oak.summer, autumn: leaves.birch.autumn }
leaves.dogrose = { spring: leaves.apple.spring, summer: leaves.apple.summer, autumn: leaves.apple.autumn }
const pineNeedles: Ramp = [
  '#15363c',
  '#1a4a48',
  '#225f52',
  '#2f7558',
  '#458c5e',
  '#64a468',
  '#8cbc78',
  '#b4d490',
]
const spruceNeedles: Ramp = [
  '#0f2e33',
  '#12403c',
  '#165244',
  '#1c644a',
  '#2a7850',
  '#3f8c58',
  '#5ea264',
  '#84b874',
]
const leafRamp = (id: string, season: Season) => leaves[id][season === 'winter' ? 'summer' : season]
const mixHex = (a: string, b: string, t: number) => {
  const n = (c: string, i: number) => parseInt(c.slice(1 + 2 * i, 3 + 2 * i), 16)
  return (
    '#' +
    [0, 1, 2]
      .map((i) =>
        Math.round(n(a, i) + (n(b, i) - n(a, i)) * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  )
}
/** The crown's colours today: green (spring's lighter green early in the year), turning to autumn's. */
function leafColours(p: Pen, id: string, season: Season): Ramp {
  const green = leaves[id][season === 'spring' ? 'spring' : 'summer'],
    turned = leaves[id].autumn
  if (p.colour <= 0) return green
  if (p.colour >= 1) return turned
  return green.map((c, i) => mixHex(c, turned[i], p.colour))
}
/**
 * A crown with leaves on only part of it: clumps are kept in a fixed scattered order, so as the leaf
 * fraction rises the same clumps fill in, and as it falls they drop out in the same order.
 */
function leafyClumps(p: Pen, list: Blob[]): Blob[] {
  if (p.leaf <= 0.05 || p.leaf >= 0.95) return list
  const keep = Math.max(1, Math.round(p.leaf * list.length))
  const order = list.map((_, i) => i).sort((a, b) => ((a * 0.618034) % 1) - ((b * 0.618034) % 1))
  const chosen = new Set(order.slice(0, keep))
  return list.filter((_, i) => chosen.has(i))
}
/** The first pale green of budburst on a bare crown, before real leaves: a haze of tiny dots. */
function haze(p: Pen, list: Blob[], ramp: Ramp) {
  for (const [cx, cy, rx, ry] of list) {
    const n = Math.round(rx * ry * 0.5 * (0.15 + p.leaf * 2))
    for (let i = 0; i < n; i++) {
      const dx = p.R(rx * 2) - rx,
        dy = p.R(ry * 2) - ry
      if ((dx / rx) ** 2 + (dy / ry) ** 2 <= 1) p.box(cx + dx, cy + dy, 1, 1, ramp[4 + p.R(3)])
    }
  }
}
/**
 * Bare wood first while the crown is not full, then the leaves over it: a haze while the buds are only
 * breaking, thinned clumps while leaves open or fall.
 */
function foliage(p: Pen, ramp: Ramp, list: Blob[], bare: () => void, dab: Dab = 'leaf', jitter = 2, rim = 0) {
  if (p.leaf < 0.95) bare()
  if (p.leaf <= 0.05) return
  if (p.leaf < 0.3 && p.colour === 0) haze(p, list, leaves.oak.spring as Ramp)
  else crown(p, ramp, leafyClumps(p, list), dab, jitter, rim)
}

const INK = '#39363a'
const barks: Record<string, Bark> = {
  oak: [INK, '#5b4039', '#83593f', '#ab7a4c', '#d2a268'],
  willow: ['#3a3839', '#575049', '#7b705f', '#a09478', '#c4b894'],
  birch: ['#3c3a44', '#b9b6c2', '#e9e5dc', '#fbf8ee', '#ffffff'],
  alder: ['#2e2a30', '#463a3e', '#62504c', '#80695a', '#a0866c'],
  apple: [INK, '#5a443f', '#7e604e', '#a3805e', '#c8a478'],
  pine: [INK, '#6a4840', '#8f6048', '#b47c58', '#d49c70'],
  pineTop: ['#4a2f33', '#a24e34', '#d5733b', '#f09a4e', '#ffc47a'],
  spruce: [INK, '#553a38', '#7a5042', '#9c6c50', '#be8c66'],
  hazel: ['#3a3236', '#5e4a44', '#876a56', '#b08e70', '#d2b490'],
}
const turf = ['#33904d', '#55ac4c', '#2c7a4c']

// ---------- Shared forms ----------

/** A leafy mass built as in the old forest: dark rim, two fills, dabs lit from the north-west. */
function clump(
  p: Pen,
  ramp: Ramp,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  light: number,
  dab: Dab = 'leaf',
  rim = 0,
) {
  const { box, oval, random, R } = p
  const knob = clamp(Math.round(Math.min(rx, ry) / 3), 2, 4)
  const edges: number[][] = []
  for (let i = 0; i < 16; i++) {
    const a = (i * Math.PI) / 8,
      r = 0.76 + random(0.19)
    edges.push([Math.round(cx + Math.cos(a) * rx * r), Math.round(cy + Math.sin(a) * ry * r), 2 + R(knob)])
  }
  oval(cx, cy, rx, ry, ramp[rim])
  for (const [px, py, d] of edges) oval(px, py, d, d - 1, ramp[rim])
  for (const [px, py, d] of edges) oval(px, py - 1, d - 1, d - 2, ramp[light - 2])
  oval(cx, cy - 1, rx - 1, ry - 1, ramp[light - 2])
  oval(cx - 1, cy - 2, rx - 2, ry - 2, ramp[light - 1])
  const n = Math.round(rx * ry * (dab === 'fine' ? 0.75 : 0.56))
  for (let j = 0; j < n; j++) {
    const dx = R(rx * 2) - rx,
      dy = R(ry * 2) - ry
    if ((dx / rx) ** 2 + (dy / ry) ** 2 > 1) continue
    const px = cx + dx,
      py = cy + dy
    const shade = clamp(
      light + Math.floor(0.3 - (dy / ry) * 1.7 - (dx / rx) * 0.7 + random(1.55) - 0.8),
      1,
      7,
    )
    const c = ramp[shade]
    if (dab === 'leaf') {
      const size = 2 + R(4)
      box(px - size / 2, py, size, 2, c)
      box(px - 1, py - 1, 2 + R(2), 1, c)
      if (R(2)) box(px - size / 2 - 1, py + 1, 2, 2, c)
      if (R(3) === 0) box(px + 1, py + 1, 2, 1, ramp[shade - 1])
    } else if (dab === 'fine') {
      box(px, py, 1 + R(2), 1, c)
      if (R(2)) box(px + 1, py - 1, 1, 1, c)
    } else if (dab === 'round') {
      box(px - 1, py, 3, 2, c)
      box(px, py - 1, 2, 1, c)
      if (R(3) === 0) box(px, py + 2, 2, 1, ramp[shade - 1])
    } else {
      box(px - 2, py, 4 + R(3), 1, c)
      box(px - 1, py - 1, 2, 1, c)
      if (R(2)) box(px + 1, py + 1, 3, 1, ramp[shade - 1])
    }
  }
  for (let i = 0; i < rx; i++) {
    const u = R(rx * 1.6) - rx * 0.8,
      v = cy - ry * Math.sqrt(1 - (u / rx) ** 2) + R(Math.min(6, ry / 2 + 1)) - 1
    const c = ramp[Math.min(light + 1 + R(2), 7)]
    box(cx + u, v, dab === 'fine' ? 2 : 3, 1, c)
    box(cx + u + 1, v - 1, dab === 'fine' ? 1 : 2, 1, c)
  }
}
function crown(p: Pen, ramp: Ramp, list: Blob[], dab: Dab = 'leaf', jitter = 2, rim = 0) {
  for (const [cx, cy, rx, ry, light] of list)
    clump(
      p,
      ramp,
      cx + p.R(jitter * 2 + 1) - jitter,
      cy + p.R(jitter * 2 + 1) - jitter,
      rx,
      ry,
      light,
      dab,
      rim,
    )
}
/**
 * No two trees are alike. The three variants of a species differ in build: 0 is slimmer, taller and
 * leans a little left, 2 is broader, lower and leans right.
 */
function sway(p: Pen, x: number, y: number) {
  const d = p.v - 1
  return [Math.round(x * (1 + 0.07 * d) - (d * y) / 30), Math.round(y * (1 - 0.05 * d))]
}
const build = (p: Pen, list: Blob[]) => list.map(([x, y, ...rest]) => [...sway(p, x, y), ...rest])
/** Boughs given as start, end and two widths. The far end moves with the variant's build. */
function boughs(p: Pen, bark: Bark, list: number[][]) {
  for (const part of [1, 2])
    for (const [x0, y0, x1, y1, w0, w1] of list) {
      const [ex, ey] = sway(p, x1, y1)
      limb(p, x0, y0, ex, ey, w0, w1, bark, part)
    }
}
/** A random point inside one of the crown's clumps, for blossom, fruit and cones. */
function within(p: Pen, list: Blob[], reach = 0.8) {
  const [cx, cy, rx, ry] = list[p.R(list.length)]
  const a = p.random(TAU),
    r = Math.sqrt(p.random()) * reach
  return [Math.round(cx + Math.cos(a) * rx * r), Math.round(cy + Math.sin(a) * ry * r)]
}

/** An upright trunk with a root flare, lit from the left. `a` and `b` are half widths at foot and top. */
function trunk(p: Pen, bark: Bark, a: number, b: number, h: number, lean = 0, flare = 4) {
  const [ink, dark, mid, lit, shine] = bark
  area(p, ink, [
    -a - flare - 1,
    1,
    -a - 1,
    -flare - 1,
    lean - b - 1,
    -h - 1,
    lean + b + 1,
    -h - 1,
    a + 1,
    -flare - 1,
    a + flare + 1,
    1,
  ])
  p.shape(mid, -a - flare, 0, -a, -flare, lean - b, -h, lean + b, -h, a, -flare, a + flare, 0)
  p.shape(dark, a * 0.2, 0, lean + b * 0.2, -h, lean + b, -h, a, -flare, a + flare, 0)
  p.shape(lit, -a - flare + 1, 0, -a + 1, -flare, lean - b + 1, -h, lean - b * 0.3, -h, -a * 0.3, 0)
  p.line(-a + 1, -flare - 1, lean - b + 1, -h + 2, shine)
}
/**
 * A bough of any direction, tapering from width `w0` to `w1`. Joined boughs are drawn in two passes,
 * every outline first (`part` 1) and then every fill (`part` 2), so no outline cuts across a joint.
 */
function limb(
  p: Pen,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  w0: number,
  w1: number,
  bark: Bark,
  part = 0,
) {
  const [ink, dark, mid, lit] = bark
  if (w0 <= 1) {
    if (part !== 1) p.line(x0, y0, x1, y1, dark)
    return
  }
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)))
  const at = (i: number) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, w0 + ((w1 - w0) * i) / n]
  if (part !== 2)
    for (let i = 0; i <= n; i++) {
      const [x, y, w] = at(i)
      p.box(x - w / 2 - 1, y - w / 2 - 1, w + 2, w + 2, ink)
    }
  if (part !== 1)
    for (let i = 0; i <= n; i++) {
      const [x, y, w] = at(i)
      p.box(x - w / 2, y - w / 2, w, w, w < 2 ? mid : dark)
      if (w >= 2) p.box(x - w / 2, y - w / 2, Math.max(1, w - 1), Math.max(1, w - 1), mid)
      if (w >= 3) p.box(x - w / 2, y - w / 2, 1, 1, lit)
    }
}
function tufts(p: Pen, half: number, n = 12) {
  for (let i = 0; i < n; i++) {
    const tx = p.R(half * 2) - half
    p.line(tx, 0, tx + p.R(5) - 2, -1 - p.R(4), turf[i % 3 === 0 ? 1 : 0])
  }
}

interface Bare {
  bark: Bark
  /** Twig colours, dark to light. */
  twig: string[]
  /** How far twig tips sag, 0 for stiff twigs. */
  droop: number
  /** Length of hanging tails on the twig tips, in pixels. */
  hang: number
  density: number
  thick: number
  /** How crooked the twigs are, in pixels. */
  kink: number
  /** For a tree with one straight leader: the trunk's x at height y. Boughs then leave the trunk itself. */
  spine?: (y: number) => number
}
/** A leafless crown: boughs grow from the fork to each clump of the summer crown, then twigs fan out. */
function bareCrown(p: Pen, fork: number[], targets: Blob[], o: Bare) {
  const { line, random, R } = p
  const nodes: number[][] = [[fork[0], fork[1], o.thick]]
  const lines: number[][] = []
  const from = new Map<Blob, number[]>()
  for (const target of [...targets].sort((a, b) => b[1] - a[1])) {
    const [cx, cy, , ry] = target
    const end = [cx + R(3) - 1, Math.round(cy + ry * 0.25)]
    let best = nodes[0],
      near = Infinity
    if (o.spine) {
      const y0 = Math.min(fork[1], end[1] + 9 + Math.round(Math.abs(cx) * 0.3))
      best = [o.spine(y0), y0, o.thick]
    } else
      for (const node of nodes) {
        const d = Math.hypot(node[0] - cx, (node[1] - cy) * 0.8)
        if (node[1] >= cy + 4 && d < near) {
          near = d
          best = node
        }
      }
    const w = Math.max(1, best[2] - 1)
    lines.push([best[0], best[1], end[0], end[1], best[2], w])
    nodes.push([end[0], end[1], w])
    from.set(target, best)
  }
  // Boughs leave the trunk steeply and level out, so the bend sits below the straight line.
  for (const line of lines)
    line.push(line[0] + (line[2] - line[0]) * 0.4 + R(3) - 1, line[1] + (line[3] - line[1]) * 0.6 + R(3) - 1)
  for (const part of [1, 2])
    for (const [x0, y0, x1, y1, w0, w1, mx, my] of lines) {
      limb(p, x0, y0, mx, my, w0, (w0 + w1) / 2, o.bark, part)
      limb(p, mx, my, x1, y1, (w0 + w1) / 2, w1, o.bark, part)
    }
  const tone = (i: number) => o.twig[Math.min(i, o.twig.length - 1)]
  for (const target of targets) {
    const [cx, cy, rx, ry] = target
    const sx = cx,
      sy = Math.round(cy + ry * 0.25),
      [fx, fy] = from.get(target)!
    const out = Math.atan2(sy - fy - 5, sx - fx)
    const n = Math.round((rx + ry) * o.density)
    for (let i = 0; i < n; i++) {
      const a = out + (random(2) - 1) * 1.5
      const reach = (0.75 + random(0.35)) / Math.hypot(Math.cos(a) / rx, Math.sin(a) / ry)
      const ex = sx + Math.cos(a) * reach,
        ey = sy + Math.sin(a) * reach + o.droop * reach * 0.35
      const mx = sx + (ex - sx) * 0.5 + (R(3) - 1) * o.kink,
        my = sy + (ey - sy) * 0.5 - o.droop * reach * 0.2 + (R(3) - 1) * o.kink
      line(sx, sy, mx, my, tone(0))
      line(mx, my, ex, ey, tone(R(2)))
      for (const [bx, by] of [
        [mx, my],
        [mx + (ex - mx) * 0.6, my + (ey - my) * 0.6],
      ]) {
        const dir = Math.atan2(ey - my, ex - mx) + (R(2) ? 0.65 : -0.65),
          len = reach * (0.25 + random(0.2))
        line(bx, by, bx + Math.cos(dir) * len, by + Math.sin(dir) * len + o.droop * 2, tone(1 + R(2)))
      }
      if (o.hang) {
        const len = 3 + R(o.hang)
        line(ex, ey, ex + (ex > fork[0] ? 1 : -1), ey + len, tone(1))
      }
    }
  }
}

// ---------- Trees ----------

function oak(p: Pen, season: Season) {
  const bark = barks.oak
  trunk(p, bark, 9, 8, 37, 0, 6)
  for (let i = 0; i < 10; i++) {
    const x = -7 + p.R(15),
      y = -3 - p.R(30)
    p.line(x, y, x + p.R(3) - 1, y - 3 - p.R(5), i % 3 ? bark[1] : bark[4])
  }
  // A short thick trunk that splits low into heavy, wide boughs.
  if (p.leaf > 0.05)
    boughs(p, bark, [
      [-5, -33, -28, -45, 7, 4],
      [5, -33, 29, -47, 7, 4],
      [-2, -35, -12, -60, 6, 3],
      [3, -35, 14, -62, 6, 3],
    ])
  const list = build(p, [
    [0, -45, 24, 13, 2],
    [-31, -41, 17, 12, 2],
    [31, -42, 17, 12, 2],
    [-42, -53, 13, 12, 3],
    [42, -55, 13, 11, 2],
    [-21, -58, 18, 14, 3],
    [22, -60, 18, 14, 3],
    [0, -63, 18, 14, 3],
    [-31, -74, 16, 13, 4],
    [30, -76, 16, 12, 3],
    [-9, -82, 18, 14, 4],
    [13, -86, 17, 13, 4],
    [0, -95, 15, 10, 5],
    [-13, -47, 12, 9, 3],
    [15, -46, 11, 8, 3],
  ])
  foliage(p, leafColours(p, 'oak', season), list, () =>
    bareCrown(p, [0, -34], list.slice(3, 13), {
      bark,
      twig: ['#4e3435', '#63453c', '#7c5844'],
      droop: 0,
      hang: 0,
      density: 0.5,
      thick: 6,
      kink: 2,
    }),
  )
  tufts(p, 17)
}

function willow(p: Pen, season: Season) {
  const bark = barks.willow
  const { box, R, random } = p
  trunk(p, bark, 8, 6, 38, -2, 5)
  for (let i = 0; i < 9; i++) {
    const x = -7 + R(13),
      y = -3 - R(30)
    p.line(x, y, x + R(3) - 1, y - 4 - R(6), i % 3 ? bark[1] : bark[4])
  }
  boughs(p, bark, [
    [-4, -36, -24, -64, 6, 3],
    [2, -37, 25, -62, 6, 3],
    [-1, -38, 2, -76, 5, 3],
    [-16, -52, -36, -62, 3, 2],
    [17, -50, 37, -60, 3, 2],
  ])
  // White willow twigs are slender and grey-brown; its leaves are silvery beneath.
  const ramp = leafColours(p, 'willow', season)
  // A tall, irregular crown that leans a little to one side. Silvery-green clumps climb on upswept
  // boughs, and only the tips of the twigs hang.
  const list = build(p, [
    [-6, -48, 18, 10, 2],
    [14, -52, 18, 10, 3],
    [-20, -60, 14, 10, 2],
    [26, -64, 13, 10, 3],
    [0, -68, 17, 11, 3],
    [-10, -80, 14, 10, 4],
    [14, -80, 14, 10, 4],
    [3, -92, 12, 9, 5],
    [-24, -74, 9, 7, 3],
    [-2, -58, 10, 7, 2],
  ])
  foliage(
    p,
    ramp,
    list,
    () =>
      bareCrown(p, [0, -36], list.slice(1, 9), {
        bark,
        twig: ['#58502f', '#6d6540', '#827a55'],
        droop: 0.25,
        hang: 4,
        density: 0.55,
        thick: 5,
        kink: 1,
      }),
    'fine',
    2,
    1,
  )
  if (p.leaf > 0.3)
    // Slim twig tips hang from the lower edge of each clump, a hand's width or so.
    for (const [cx, cy, rx, ry, light] of leafyClumps(p, list))
      for (let i = 0; i < 2 + (rx >> 2); i++) {
        const x = cx + R(rx * 2) - rx,
          len = 4 + R(7)
        for (let j = 0; j < len; j++)
          box(x, cy + ry - 2 + j, 1, 1, ramp[clamp(light + (j % 3) - (j > len - 3 ? 2 : 0), 1, 7)])
      }
  tufts(p, 15)
}

function birch(p: Pen, season: Season) {
  const bark = barks.birch
  const { box, R } = p
  const twig = ['#4a3438', '#5e4046', '#7a5458']
  const wood: Bark = [twig[0], twig[0], twig[1], twig[2], twig[2]]
  const back = build(p, [
    [0, -58, 11, 10, 2],
    [-2, -80, 10, 10, 2],
  ])
  const front = build(p, [
    [-15, -44, 8, 6, 3],
    [14, -47, 8, 6, 3],
    [-21, -57, 8, 7, 3],
    [20, -60, 8, 7, 3],
    [-9, -63, 6, 5, 4],
    [10, -70, 7, 6, 4],
    [-16, -73, 8, 7, 4],
    [16, -78, 8, 7, 3],
    [-7, -86, 8, 7, 4],
    [8, -92, 7, 6, 4],
    [0, -101, 7, 6, 5],
    [-24, -47, 5, 4, 3],
    [23, -50, 5, 4, 3],
  ])
  const ramp = leafColours(p, 'birch', season)
  const bare = p.leaf <= 0.05
  const lean = p.v - 1
  const axis = (y: number) => Math.round(Math.sin(-y / 31) * 2 - (lean * y) / 30)
  const opts: Bare = { bark: wood, twig, droop: 0.7, hang: 7, density: 0.55, thick: 1, kink: 1, spine: axis }
  if (p.leaf < 0.95) bareCrown(p, [axis(-36), -36], [...back, ...front], opts)
  if (!bare) {
    if (p.leaf < 0.3 && p.colour === 0) haze(p, [...back, ...front], leaves.birch.spring as Ramp)
    else crown(p, ramp, leafyClumps(p, back), 'fine', 1, 1)
    // Thin branches climb steeply, then the twigs hang.
    for (const [cx, cy, , ry] of front) {
      const y0 = Math.min(-34, cy + 12)
      p.line(axis(y0), y0, cx, cy + ry * 0.25, twig[1])
    }
  }
  // The trunk stays white right up into the crown, with dark diamonds where old branches were.
  for (let y = -2; y >= -94; y--) {
    const w = Math.round(7 + (4.5 * y) / 94),
      x = axis(y) - (w >> 1)
    box(x - 1, y, w + 2, 1, bark[0])
    box(x, y, w, 1, bark[2])
    box(x + w - Math.max(1, w >> 2), y, Math.max(1, w >> 2), 1, bark[1])
    box(x, y, 1, 1, bark[4])
  }
  p.shape(bark[0], -9, 1, -5, -5, 5, -5, 9, 1)
  p.shape('#57535c', -8, 0, -4, -5, 4, -5, 8, 0)
  for (let y = -6; y > -90; y -= 3 + R(5)) {
    const w = Math.round(7 + (4.5 * y) / 94),
      x = axis(y) - (w >> 1)
    box(R(2) ? x + w - 3 : x, y, Math.min(w, 2 + R(3)), 1, '#34313a')
    if (w > 4 && R(3) === 0) box(x + 1, y - 1, 2, 1, '#34313a')
  }
  for (let y = -3; y > -14; y -= 2) box(-3 + R(5), y, 2, 2, '#34313a')
  if (!bare && !(p.leaf < 0.3 && p.colour === 0)) {
    const leafy = leafyClumps(p, front)
    crown(p, ramp, leafy, 'fine', 1, 1)
    for (const [cx, cy, rx, ry, light] of leafy)
      for (let i = 0; i < 3 + (rx >> 2); i++) {
        const x = cx + R(rx * 2) - rx,
          len = 4 + R(6)
        for (let j = 0; j < len; j++)
          box(
            x + (j > 4 ? Math.sign(cx) : 0),
            cy + ry - 2 + j,
            1,
            1,
            ramp[clamp(light + (j % 3) - (j > len - 3 ? 2 : 0), 1, 7)],
          )
      }
  }
  tufts(p, 10, 8)
}

function alder(p: Pen, season: Season) {
  const bark = barks.alder
  const { box, R } = p
  trunk(p, bark, 4, 2, 84, p.v - 1, 4)
  for (let i = 0; i < 8; i++) {
    const y = -4 - R(26)
    box(-3 + R(5), y, 1, 2 + R(3), i % 2 ? bark[1] : bark[4])
  }
  // A second, thinner stem: alders often grow several from one stool.
  limb(p, -4, -3, -11, -34, 4, 2, bark)
  const list = build(p, [
    [-18, -37, 13, 10, 2],
    [18, -39, 13, 10, 2],
    [0, -43, 16, 11, 2],
    [-22, -53, 12, 10, 3],
    [22, -55, 12, 10, 2],
    [0, -59, 16, 12, 3],
    [-14, -71, 12, 10, 3],
    [15, -73, 12, 10, 3],
    [0, -79, 13, 11, 4],
    [-6, -91, 10, 9, 4],
    [7, -93, 9, 8, 4],
    [0, -101, 7, 6, 5],
  ])
  const bare = p.leaf < 0.3
  foliage(
    p,
    leafColours(p, 'alder', season),
    list,
    () =>
      bareCrown(p, [1, -30], list, {
        bark,
        twig: ['#3e3038', '#544048', '#6a5058'],
        droop: 0,
        hang: 0,
        density: 0.36,
        thick: 2,
        kink: 1,
        spine: (y) => Math.round(1 + ((p.v - 1) * -y) / 84),
      }),
    'round',
  )
  // Alder is the only broadleaf here with woody cones. Old ones stay on the twigs all year.
  for (let i = 0; i < 16; i++) {
    const [x, y] = within(p, list, 0.95)
    box(x, y, 1, 2, bare ? '#544048' : '#12393a')
    for (const dx of [-1, 1, 3]) {
      if (R(4) === 0) continue
      box(x + dx - 1, y + 2 + (dx === 1 ? 1 : 0), 2, 3, '#2e2226')
      box(x + dx - 1, y + 2 + (dx === 1 ? 1 : 0), 1, 2, '#7a5440')
    }
  }
  // Catkins hang from late winter into spring, before the leaves.
  if (bare || (season === 'spring' && p.leaf < 0.6))
    for (let i = 0; i < 12; i++) {
      const [x, y] = within(p, list, 1)
      box(x, y, 1, 4 + R(2), bare ? '#8a5a6a' : '#c8a850')
    }
  tufts(p, 11, 9)
}

function apple(p: Pen, look: Look) {
  const bark = barks.apple
  const { box, R } = p
  const { season } = look
  trunk(p, bark, 5, 5, 22, -2, 4)
  for (let i = 0; i < 5; i++) box(-5 + R(8), -4 - R(15), 2 + R(2), 1, i % 2 ? bark[1] : bark[4])
  if (p.leaf > 0.05)
    boughs(p, bark, [
      [-4, -20, -24, -32, 5, 3],
      [1, -20, 22, -31, 5, 3],
      [-2, -22, -6, -44, 4, 2],
      [0, -22, 10, -45, 4, 2],
    ])
  const list = build(p, [
    [-22, -30, 14, 11, 2],
    [22, -30, 14, 11, 2],
    [0, -33, 16, 11, 2],
    [-31, -42, 11, 10, 3],
    [31, -42, 11, 10, 3],
    [-12, -46, 15, 12, 3],
    [14, -48, 15, 12, 3],
    [0, -58, 16, 10, 4],
    [-19, -56, 11, 9, 4],
    [20, -57, 11, 9, 4],
  ])
  const bare = p.leaf <= 0.05
  foliage(
    p,
    leafColours(p, 'apple', season),
    list,
    () =>
      bareCrown(p, [-2, -20], list.slice(3), {
        bark,
        twig: ['#4e3a3a', '#644a44', '#80604e'],
        droop: 0,
        hang: 0,
        density: 0.45,
        thick: 4,
        kink: 2,
      }),
    'round',
  )
  const fruit = look.fruit ?? (season === 'autumn' ? 'ripe' : season === 'summer' ? 'unripe' : 'bare')
  const blossom = look.flowering ?? (look.fruit ? look.fruit === 'flower' : season === 'spring')
  if (blossom)
    for (let i = 0; i < 60; i++) {
      const [x, y] = within(p, list, 0.92)
      const pale = R(3) === 0
      box(x - 1, y, 3, 1, pale ? '#fff6f4' : '#ffd9e6')
      box(x, y - 1, 1, 3, pale ? '#fff6f4' : '#ffd9e6')
      box(x, y, 1, 1, R(2) ? '#f79ac0' : '#ffe9a8')
    }
  if (!bare && (fruit === 'ripe' || fruit === 'unripe')) {
    const ripe = fruit === 'ripe'
    for (let i = 0; i < (ripe ? 16 : 13); i++) {
      const [x, y] = within(p, list, 0.8)
      if (ripe) {
        box(x - 1, y, 5, 3, '#5c1f2c')
        box(x, y - 1, 3, 5, '#5c1f2c')
        box(x, y, 3, 3, '#cf2f36')
        box(x, y, 2, 2, '#f0524a')
        box(x, y, 1, 1, '#ffb09a')
        box(x + 1, y - 2, 1, 2, '#3f2a2c')
      } else {
        box(x - 1, y - 1, 4, 4, '#2c6a40')
        box(x, y, 2, 2, '#a8cf52')
        box(x, y, 1, 1, '#e2f08c')
      }
    }
  }
  tufts(p, 12, 9)
}

function pine(p: Pen) {
  const low = barks.pine,
    top = barks.pineTop
  const { box, R } = p
  // The trunk sways a little and loses its lower branches. High up the bark flakes to orange.
  const lean = p.v - 1
  const axis = (y: number) => Math.round(Math.sin(-y / 26 + lean) * 3 - (lean * y) / 30)
  for (let y = 0; y >= -94; y--) {
    const t = -y / 94,
      w = Math.round(11 - 5 * t),
      x = axis(y) - (w >> 1)
    const bark = y > -30 ? low : top
    box(x - 1, y, w + 2, 1, y > -30 ? low[0] : top[0])
    box(x, y, w, 1, bark[2])
    box(x + w - Math.max(2, w >> 1) + 1, y, Math.max(2, w >> 1) - 1, 1, bark[1])
    box(x, y, 2, 1, bark[3])
    if (y < -30 && y > -36) box(x, y, w, 1, R(2) ? low[2] : top[2])
  }
  p.shape(low[0], -11, 1, -6, -6, 6, -6, 11, 1)
  p.shape(low[2], -10, 0, -5, -6, 0, -6, 2, 0)
  p.shape(low[1], 2, 0, 0, -6, 5, -6, 10, 0)
  for (let i = 0; i < 34; i++) {
    const y = -3 - R(88),
      x = axis(y) - 4 + R(8)
    if (y > -32) box(x, y, 2 + R(2), 1, i % 2 ? low[0] : low[4])
    else box(x, y, 1 + R(2), 2, i % 3 ? top[4] : top[1])
  }
  // Stubs of dead lower branches.
  for (const [y, dir, len] of [
    [-44, -1, 7],
    [-56, 1, 6],
    [-66, -1, 5],
  ]) {
    const x = axis(y) + dir * 4
    limb(p, x, y, x + dir * len, y - 3, 2, 1, ['#3a3438', '#5a5054', '#7c7074', '#a0969a', '#a0969a'])
  }
  boughs(p, top, [
    [axis(-78), -78, -24, -90, 4, 2],
    [axis(-80), -80, 26, -88, 4, 2],
    [axis(-62), -62, 26, -74, 3, 2],
    [axis(-92), -92, -4, -106, 3, 2],
  ])
  // The crown is carried high: flat pads of needles, wider than they are deep.
  const pads = build(p, [
    [27, -76, 11, 6, 2],
    [-24, -90, 16, 8, 2],
    [24, -89, 15, 8, 2],
    [0, -94, 19, 9, 3],
    [-31, -98, 9, 6, 3],
    [-13, -102, 16, 8, 3],
    [15, -103, 16, 8, 3],
    [32, -97, 8, 5, 3],
    [0, -110, 18, 7, 4],
    [-20, -108, 10, 5, 4],
  ])
  crown(p, pineNeedles, pads, 'needle', 1)
  tufts(p, 12, 8)
}

function spruce(p: Pen, season: Season) {
  const bark = barks.spruce,
    ramp = spruceNeedles
  const { box, shape, R, random } = p
  trunk(p, bark, 4, 3, 16, 0, 3)
  const tiers = 9 + (2 - p.v),
    gap = [10, 11, 12][p.v],
    girth = [25, 28, 30][p.v]
  for (let i = 0; i < tiers; i++) {
    const t = i / (tiers - 1)
    const y = -9 - i * gap,
      w = Math.round(girth - (girth - 5) * t ** 0.9),
      rise = 21 - 5 * t
    // The skirt of one whorl: a peak, sweeping boughs, upturned tips and a ragged hem.
    const hem: number[] = []
    for (let x = w - 3; x > -w + 3;) {
      const step = 3 + R(3)
      hem.push(x, y - 2 - R(2), x - step / 2, y + 1 + R(3))
      x -= step
    }
    const pts = [
      0,
      y - rise,
      w * 0.5,
      y - rise * 0.42,
      w,
      y - 2,
      w - 1,
      y + 1,
      ...hem,
      -w + 1,
      y + 1,
      -w,
      y - 2,
      -w * 0.5,
      y - rise * 0.42,
    ]
    blob(p, ramp[0], ramp[2], pts)
    shape(ramp[1], 0, y - rise, w * 0.5, y - rise * 0.42, w * 0.8, y - 5, w * 0.3, y - 6, 0, y - rise * 0.5)
    area(p, ramp[3], [
      0,
      y - rise + 1,
      -w * 0.5,
      y - rise * 0.42,
      -w + 1,
      y - 2,
      -w * 0.3,
      y - 3,
      -1,
      y - rise * 0.4,
    ])
    for (let j = 0; j < w * 2.2; j++) {
      const v = random(),
        u = (random(2) - 1) * (0.25 + 0.75 * v)
      const px = u * (w - 2),
        py = y - rise + 3 + v * (rise - 3)
      const tone = clamp(Math.round(3.2 - u * 1.6 + (v > 0.7 ? 1.2 : 0) + random(1.4) - 0.7), 1, 6)
      box(px, py, 2, 1, ramp[tone])
      box(px + (u < 0 ? -1 : 1), py + 1, 2, 1, ramp[tone])
    }
    for (let x = -w + 2; x < 0; x += 3) box(x, y - 1 - R(2), 2, 1, ramp[5 + R(2)])
  }
  const tip = -9 - (tiers - 1) * gap - 16
  box(-1, tip - 5, 2, 7, ramp[0])
  box(0, tip - 4, 1, 6, ramp[4])
  // Spruce cones are long, red-brown and hang down. Simplification: they are shown in autumn and
  // winter only, the months between ripening and the seeds being shed in spring.
  if (season === 'autumn' || season === 'winter')
    for (const [x, f] of [
      [-6, 0.62],
      [5, 0.72],
      [-3, 0.8],
      [8, 0.52],
      [-10, 0.44],
    ]) {
      const y = Math.round(tip * f)
      box(x - 1, y, 4, 5, ramp[0])
      box(x, y - 1, 2, 7, ramp[0])
      box(x, y, 2, 5, '#8f5a36')
      box(x, y, 1, 4, '#c08a52')
    }
  tufts(p, 9, 7)
}

// ---------- Shrubs ----------

/** A cane that rises from (x0, 0) and arches over to (x1, y1). Returns the points along it. */
function cane(
  p: Pen,
  x0: number,
  x1: number,
  y1: number,
  peak: number,
  dark: string,
  lit: string,
  thorn?: string,
) {
  const n = Math.ceil(Math.abs(x1 - x0) + peak)
  const path: number[][] = []
  let px = x0,
    py = 0
  for (let i = 1; i <= n; i++) {
    const t = i / n
    const x = Math.round(x0 + (x1 - x0) * t),
      y = Math.round(y1 * t - peak * 4 * t * (1 - t))
    p.line(px, py, x, y, dark)
    if (i % 3 === 0) p.box(x, y, 1, 1, lit)
    if (thorn && i % 5 === 0) p.box(x + (i % 10 ? 1 : -1), y + (i % 10 ? -1 : 1), 1, 1, thorn)
    path.push([x, y])
    px = x
    py = y
  }
  return path
}
function berries(p: Pen, list: Blob[], n: number, draw: (x: number, y: number) => void) {
  for (let i = 0; i < n; i++) {
    const [x, y] = within(p, list, 0.85)
    draw(x, y)
  }
}
const showFlowers = (look: Look) => look.flowering ?? look.fruit === 'flower'

function bramble(p: Pen, look: Look) {
  const { box } = p
  const bare = p.leaf <= 0.05
  const ramp = leafColours(p, 'bramble', look.season)
  const stem = ['#4c2e40', '#8c5266', '#d8b0b4'] as const
  cane(p, -6, -27, -2, 9, stem[0], stem[1], stem[2])
  cane(p, 5, 27, -1, 10, stem[0], stem[1], stem[2])
  // Simplification: bramble often keeps leaves through a mild winter, so the mound is drawn
  // thinned, with its canes showing, but not bare.
  const list = bare
    ? [
        [-12, -7, 8, 5, 2],
        [11, -7, 8, 5, 2],
        [0, -11, 9, 6, 3],
      ]
    : [
        [-15, -8, 10, 6, 3],
        [13, -8, 11, 7, 2],
        [0, -13, 13, 9, 3],
        [-4, -7, 9, 5, 4],
        [21, -5, 6, 4, 3],
        [-22, -5, 6, 4, 3],
      ]
  crown(p, ramp, leafyClumps(p, list), 'leaf', 1)
  cane(p, -2, -24, -9, 10, stem[0], stem[1], stem[2])
  cane(p, 3, 25, -12, 9, stem[0], stem[1], stem[2])
  cane(p, 0, 12, -20, 5, stem[0], stem[1], stem[2])
  for (const [x, y] of [
    [-18, -15],
    [-24, -10],
    [17, -17],
    [24, -13],
    [8, -22],
    [12, -21],
  ]) {
    box(x - 1, y, 3, 2, ramp[3])
    box(x, y - 1, 2, 1, ramp[5])
  }
  if (showFlowers(look))
    berries(p, list, 9, (x, y) => {
      box(x - 1, y, 3, 1, '#fff4f6')
      box(x, y - 1, 1, 3, '#ffe0ea')
      box(x, y, 1, 1, '#f2c84e')
    })
  if (look.fruit === 'unripe')
    berries(p, list, 9, (x, y) => {
      box(x - 1, y - 1, 4, 4, '#5a2434')
      box(x, y, 2, 2, p.R(3) ? '#d8484c' : '#a8c850')
      box(x, y, 1, 1, '#ffa48c')
    })
  if (look.fruit === 'ripe')
    berries(p, list, 11, (x, y) => {
      box(x - 1, y - 1, 5, 5, '#1c1630')
      box(x, y, 3, 3, '#352850')
      box(x, y, 2, 1, '#7a68b4')
      box(x, y, 1, 1, '#d8d0ff')
    })
  tufts(p, 24, 10)
}

function hazel(p: Pen, look: Look) {
  const bark = barks.hazel
  const { box, R } = p
  const bare = p.leaf < 0.3
  // Hazel sends up many straight rods from one stool.
  const rods = [
    [-5, -24, -20],
    [5, 24, -21],
    [-4, -19, -29],
    [4, 19, -31],
    [-2, -10, -34],
    [2, 10, -36],
    [0, 1, -39],
  ]
  for (const [x0, x1, y1] of rods) p.line(x0 - 1, 0, x1 - 1, y1, bark[0], 2)
  for (const [x0, x1, y1] of rods) {
    p.line(x0, 0, x1, y1, bark[2], 1)
    p.line(x0 - 1, 0, x1 - 1, y1, bark[3], 1)
  }
  p.shape(bark[0], -8, 1, -6, -3, 6, -3, 8, 1)
  p.shape(bark[2], -7, 0, -5, -2, 5, -2, 7, 0)
  const list = build(p, [
    [-16, -26, 10, 8, 2],
    [16, -27, 10, 8, 2],
    [0, -29, 11, 9, 3],
    [-20, -36, 9, 8, 3],
    [20, -38, 9, 8, 3],
    [-7, -39, 10, 9, 3],
    [9, -41, 10, 9, 4],
    [0, -48, 10, 7, 4],
    [-14, -46, 7, 6, 4],
    [15, -47, 7, 6, 4],
  ])
  foliage(
    p,
    leafColours(p, 'hazel', look.season),
    list,
    () =>
      bareCrown(p, [0, -14], list, {
        bark,
        twig: ['#4e3c3a', '#6a5248', '#8a6e5a'],
        droop: 0,
        hang: 0,
        density: 0.34,
        thick: 1,
        kink: 1,
      }),
    'round',
  )
  // Catkins hang on the bare twigs from late winter until the leaves open.
  if (bare && look.fruit !== 'unripe' && look.fruit !== 'ripe' && !showFlowers(look))
    berries(p, list, 14, (x, y) => {
      const len = 3 + R(3)
      box(x - 1, y, 2, len + 1, '#6a5a2c')
      box(x, y, 1, len, '#cdbb58')
    })
  // The catkins are the male flowers. They open on bare twigs in late winter.
  if (showFlowers(look))
    berries(p, list, 22, (x, y) => {
      const len = 4 + R(3)
      box(x - 1, y, 3, len + 1, '#7a6428')
      box(x, y, 1, len, '#f6e468')
      box(x + 1, y + 1, 1, len - 1, '#c8a83c')
    })
  if (look.fruit === 'unripe' || look.fruit === 'ripe') {
    const ripe = look.fruit === 'ripe'
    // Nuts sit in twos and threes, each in a ragged leafy cup.
    berries(p, list, 9, (x, y) => {
      box(x - 1, y, 5, 3, ripe ? '#3e2a22' : '#2a6240')
      box(x, y - 1, 3, 5, ripe ? '#3e2a22' : '#2a6240')
      box(x, y, 3, 3, ripe ? '#7c4420' : '#b4d870')
      box(x, y, 3, 1, ripe ? '#b8cc6a' : '#e4f4a4')
      box(x, y + 1, 1, 1, ripe ? '#cf8e4c' : '#d0e88c')
    })
  }
  tufts(p, 12, 8)
}

function bilberry(p: Pen, look: Look) {
  const { box, R } = p
  const bare = p.leaf <= 0.05
  const ramp = leafColours(p, 'bilberry', look.season)
  const list = [
    [-15, -5, 9, 4, 3],
    [13, -5, 10, 4, 3],
    [0, -8, 12, 6, 4],
    [-6, -4, 8, 3, 4],
    [19, -3, 5, 3, 3],
    [-21, -3, 4, 3, 3],
  ]
  // Bilberry twigs are green and angled, and stay green after the leaves fall.
  const twigs = (n: number, tones: string[]) => {
    for (let i = 0; i < n; i++) {
      const [x, y] = within(p, list, 1)
      const up = 2 + R(4),
        c = tones[R(tones.length)]
      p.line(x, Math.min(0, y + 3), x + R(3) - 1, y - up, c)
      p.line(x, y - 1, x + (R(2) ? 2 : -2), y - up + 1, c)
    }
  }
  if (bare) {
    crown(
      p,
      ['#1c4a3c', '#1c4a3c', '#235a40', '#2a6a44', '#35784a', '#35784a', '#46884c', '#46884c'],
      list,
      'fine',
      1,
    )
    twigs(70, ['#1c4a3c', '#2c7044', '#4a9a4e', '#6cb458'])
  } else {
    crown(p, ramp, list, 'fine', 1)
    twigs(8, ['#3f7a44', '#5c9a4a', '#84bc5c'])
  }
  if (showFlowers(look))
    berries(p, list, 9, (x, y) => {
      box(x, y, 2, 2, '#f08c9c')
      box(x, y, 1, 1, '#ffd0d8')
    })
  if (look.fruit === 'unripe')
    berries(p, list, 9, (x, y) => {
      box(x, y, 2, 2, R(2) ? '#c8607a' : '#9cc45c')
      box(x, y, 1, 1, '#f4b4c0')
    })
  if (look.fruit === 'ripe')
    berries(p, list, 12, (x, y) => {
      box(x - 1, y, 4, 2, '#1c2040')
      box(x, y - 1, 2, 4, '#1c2040')
      box(x, y, 2, 2, '#3a4684')
      box(x, y, 1, 1, '#93a6ec')
    })
  tufts(p, 22, 8)
}

function dogrose(p: Pen, look: Look) {
  const { box, R } = p
  const bare = p.leaf <= 0.05
  const ramp = leafColours(p, 'dogrose', look.season)
  const stem = bare
    ? (['#4a3e34', '#7a6248', '#d8c8a0'] as const)
    : (['#34482e', '#6a884a', '#d8c8a0'] as const)
  // Long canes arch up and over, armed with hooked thorns. Leaves and flowers sit along them.
  const canes = [
    [-3, -32, -9, 13],
    [3, 32, -10, 13],
    [-2, -24, -27, 9],
    [2, 25, -28, 9],
    [-1, -9, -41, 4],
    [1, 11, -40, 4],
  ]
  const heart = [
    [-13, -9, 11, 7, 2],
    [13, -9, 11, 7, 2],
    [0, -15, 14, 9, 3],
    [-10, -23, 9, 7, 3],
    [11, -24, 9, 7, 4],
    [0, -30, 8, 6, 4],
  ]
  if (!bare) crown(p, ramp, leafyClumps(p, heart), 'fine', 1)
  const sprays: Blob[] = bare ? [] : heart.slice(2).map(([x, y, rx, ry]) => [x, y, rx - 2, ry - 2])
  for (const [x0, x1, y1, peak] of canes) {
    const path = cane(p, x0, x1, y1, peak, stem[0], stem[1], stem[2])
    for (let i = 6; i < path.length; i += 2) {
      const [x, y] = path[i]
      if (i % 6 === 0 && (bare || i > path.length * 0.55)) sprays.push([x, y, 3, 2])
      if (bare || R(4) === 0 || R(100) >= p.leaf * 100) continue
      // Leaves of five or seven small leaflets, set along the cane.
      const tone = 3 + R(3)
      box(x - 1, y - 3, 3, 2, ramp[tone])
      box(x - 1, y - 3, 2, 1, ramp[tone + 1])
      box(x, y + 1, 2, 2, ramp[tone - 1])
      box(x + 1, y + 2, 1, 1, ramp[1])
    }
  }
  if (showFlowers(look))
    berries(p, sprays, 9, (x, y) => {
      // Five pale pink petals round a yellow middle.
      box(x - 2, y - 1, 5, 3, '#ffc0d4')
      box(x - 1, y - 2, 3, 5, '#ffc0d4')
      box(x - 1, y - 1, 2, 2, '#ffe6ee')
      box(x, y, 1, 1, '#f2c030')
    })
  if (look.fruit === 'unripe')
    berries(p, sprays, 10, (x, y) => {
      box(x - 1, y - 1, 4, 5, '#2c5a38')
      box(x, y, 2, 3, '#a4c050')
      box(x, y, 1, 1, '#e4f090')
    })
  // Hips show whenever the specimen's fruit is ripe, on bare winter canes too.
  if (look.fruit === 'ripe')
    berries(p, sprays, 12, (x, y) => {
      box(x - 1, y, 4, 3, '#6a1c24')
      box(x, y - 1, 2, 5, '#6a1c24')
      box(x, y, 2, 3, '#e23a28')
      box(x, y, 1, 1, '#ffa070')
      box(x, y + 3, 2, 1, '#3a2a2c')
    })
  tufts(p, 12, 8)
}

// ---------- Flowers and fungi ----------

/** Seeded spots inside a ground ellipse, back to front. */
function spots(p: Pen, n: number, rx: number, ry: number, gap: number) {
  const out: number[][] = []
  // The spacing eases off as tries run out, so a crowded patch still gets every plant.
  for (let tries = 0; out.length < n; tries++) {
    const a = p.random(TAU),
      r = Math.sqrt(p.random())
    const x = Math.round(Math.cos(a) * rx * r),
      y = Math.round(-ry + Math.sin(a) * ry * r)
    const space = gap * Math.max(0, 1 - tries / 400)
    if (out.every(([u, v]) => Math.abs(u - x) >= space || Math.abs(v - y) >= space / 2)) out.push([x, y])
  }
  return out.sort((a, b) => a[1] - b[1])
}
/** Plants to draw: the patch's real count, up to what the picture can hold. */
const plants = (s: Specimen, most: number) => clamp(Math.round(s.patch?.count ?? 5), 1, most)
/** A patch with more plants covers more ground. */
const spread = (count: number, most: number): [number, number] => [
  clamp(7 + count * 1.1, 9, most),
  clamp(3 + count * 0.3, 4, 9),
]

function clover(p: Pen, count: number, look: Look) {
  const { box, oval, R } = p
  const dull = look.season === 'winter'
  const green = dull ? ['#2c5a44', '#3f7a4a', '#6c9a5c'] : ['#2a6a44', '#3f9048', '#8ccc64']
  const leaf = (x: number, y: number) => {
    box(x - 2, y - 1, 2, 2, green[1])
    box(x + 1, y - 1, 2, 2, green[1])
    box(x - 1, y - 3, 3, 2, green[1])
    box(x - 2, y - 2, 5, 1, green[0])
    box(x, y - 2, 1, 1, green[2])
    box(x - 1, y - 3, 1, 1, green[2])
  }
  const [rx, ry] = spread(count, 28)
  for (const [x, y] of spots(p, Math.round((dull ? 0.8 : 1.6) * count) + 6, rx + 2, ry + 1, 4)) leaf(x, y)
  if (!look.flowering) return
  for (const [x, y] of spots(p, count, rx, ry, 6)) {
    leaf(x - 2, y)
    box(x, y - 4, 1, 3, '#4a8a48')
    // A round head of many tiny pink-purple flowers.
    oval(x, y - 6, 2, 2, '#8a2c68')
    oval(x, y - 7, 2, 2, '#c8469a')
    box(x - 1, y - 9, 3, 2, '#ea82be')
    box(x - 1, y - 9, 1, 1, '#ffd0ec')
    if (R(2)) box(x + 1, y - 6, 1, 1, '#a23478')
  }
}

function dandelion(p: Pen, count: number, look: Look) {
  const { box, oval, R } = p
  const dull = look.season === 'winter'
  const green = dull ? ['#2c5a44', '#4a7a4c'] : ['#256a44', '#4a9a48']
  // A flat rosette of toothed leaves.
  const rosette = (x: number, y: number) => {
    box(x - 4, y - 1, 9, 1, green[0])
    box(x - 3, y - 2, 2, 1, green[1])
    box(x + 2, y - 2, 2, 1, green[1])
    box(x - 2, y, 2, 1, green[1])
    box(x + 1, y, 2, 1, green[1])
    box(x - 1, y - 2, 3, 3, green[0])
    box(x, y - 3, 1, 2, green[1])
  }
  for (const [x, y] of spots(p, count, ...spread(count, 27), 7)) {
    rosette(x, y)
    if (!look.flowering) continue
    const h = 3 + R(3)
    box(x, y - 1 - h, 1, h, '#a8cc7c')
    // A flat disc of yellow rays on a hollow stalk.
    oval(x, y - 2 - h, 3, 1, '#a8701a')
    oval(x, y - 3 - h, 3, 1, '#f4ae1c')
    box(x - 2, y - 4 - h, 5, 1, '#ffd83a')
    box(x - 1, y - 4 - h, 2, 1, '#fff29a')
  }
}

function daisy(p: Pen, count: number, look: Look) {
  const { box, oval, R } = p
  const dull = look.season === 'winter'
  const green = dull ? ['#2c5a44', '#4a7a4c'] : ['#2f7a48', '#58a44c']
  for (const [x, y] of spots(p, count, ...spread(count, 27), 7)) {
    box(x - 3, y - 1, 7, 2, green[0])
    box(x - 2, y - 2, 2, 1, green[1])
    box(x + 1, y - 2, 3, 1, green[1])
    if (!look.flowering) continue
    const h = 6 + R(5)
    box(x, y - 1 - h, 1, h, green[1])
    box(x + 1, y - h + 2, 2, 1, green[0])
    const top = y - h - 5
    // White rays round a yellow disc.
    oval(x, top + 3, 3, 2, '#8a96ae')
    oval(x, top + 2, 3, 2, '#fffdf4')
    box(x - 2, top + 3, 5, 1, '#d6dcec')
    box(x - 1, top + 4, 3, 1, '#d6dcec')
    box(x - 1, top + 1, 3, 2, '#f09a1c')
    box(x - 1, top + 1, 2, 1, '#ffd23c')
  }
}

function foxglove(p: Pen, count: number, look: Look) {
  const { box, R } = p
  const dull = look.season === 'winter'
  const green = dull ? ['#2c5a44', '#4a7a50', '#6c9a68'] : ['#2a6a48', '#4c9450', '#86c06c']
  for (const [x, y] of spots(p, count, clamp(5 + count * 2, 8, 20), clamp(3 + count * 0.4, 4, 6), 8)) {
    // The soft grey-green rosette lasts through the first winter.
    box(x - 5, y - 1, 11, 2, green[0])
    box(x - 4, y - 2, 4, 2, green[1])
    box(x + 1, y - 2, 4, 2, green[1])
    box(x - 2, y - 3, 5, 2, green[1])
    box(x - 3, y - 2, 2, 1, green[2])
    box(x, y - 3, 2, 1, green[2])
    if (!look.flowering) continue
    const h = 20 + R(9),
      side = R(2) ? 1 : -1
    box(x, y - h, 1, h - 2, '#3f7a48')
    box(x, y - h, 1, 1, '#a8cc7c')
    // Bells hang down one side of the spike and open from the bottom up.
    const first = y - Math.round(h * 0.3)
    for (let by = first, i = 0; by > y - h + 1; by -= 3, i++) {
      const t = (first - by) / (h * 0.7)
      if (t > 0.78) {
        box(x + side, by, 1, 2, '#9cc470')
        box(x + side, by, 1, 1, '#e6a0cc')
        continue
      }
      // Lower bells are older, bigger and stand further out.
      const big = t < 0.45,
        w = big ? 4 : 3,
        bx = side > 0 ? x + 1 : x - w
      box(bx - 1, by - 1, w + 2, 4, '#6a2058')
      box(bx, by, w, 3, '#c84a9e')
      box(bx, by, w, 1, '#f08ccc')
      box(side > 0 ? bx : bx + w - 1, by, 1, 1, '#ffd4f0')
      box(side > 0 ? bx + w - 1 : bx, by + 2, 1, 1, '#ffe8f6')
    }
  }
}

function waterlily(p: Pen, count: number, look: Look) {
  const { box, oval, ctx, R } = p
  // The pads die back in winter and the plant rests as a stem in the mud.
  const dull = look.season === 'winter'
  const pads = dull ? Math.min(3, count) : count + 3
  const green = dull ? ['#3a4c44', '#5c6a4c', '#7c8458'] : ['#1c6458', '#3c9a58', '#74c868']
  const where = spots(p, pads, clamp(10 + count * 1.7, 12, 26), clamp(4 + count * 0.4, 5, 8), 8)
  where.forEach(([x, y], i) => {
    const rx = dull ? 3 : 4 + R(2)
    oval(x, y - 2, rx + 1, 3, green[0])
    oval(x, y - 3, rx, 2, green[1])
    box(x - rx + 1, y - 5, rx, 1, green[2])
    // Each round pad has one slit to the middle.
    const side = i % 2 ? 1 : -1
    ctx.clearRect(x + side, y - 2, 1, 1)
    ctx.clearRect(x + side * 2, y - 2, 2, 2)
    box(x, y - 3, 1, 1, green[0])
  })
  if (!look.flowering || dull) return
  for (const [x, y] of where.slice(-count)) {
    const fx = x + 3,
      fy = y - 5
    box(fx - 4, fy - 1, 9, 4, '#7c94a8')
    box(fx - 3, fy - 3, 7, 5, '#7c94a8')
    box(fx - 3, fy, 7, 2, '#dfeaf2')
    box(fx - 2, fy - 2, 5, 3, '#ffffff')
    box(fx - 3, fy - 1, 1, 1, '#ffffff')
    box(fx + 3, fy - 1, 1, 1, '#ffffff')
    box(fx - 1, fy - 1, 3, 2, '#f2a81c')
    box(fx - 1, fy - 1, 2, 1, '#ffe04c')
  }
}

function litter(p: Pen, half: number, mid = 0) {
  for (let i = 0; i < 9; i++) {
    const x = mid + p.R(half * 2) - half,
      y = -p.R(5)
    p.box(x, y, 2 + p.R(2), 1, ['#8a6a3c', '#b08a44', '#6a5a3a'][i % 3])
  }
}

function flyagaric(p: Pen, count: number, look: Look) {
  const { box, oval, R } = p
  litter(p, 14)
  // Out of season the fungus is only threads in the soil: nothing shows above ground.
  if (!look.fruiting) return
  spots(p, count, 6 + count * 1.6, 4, 8).forEach(([x, y], i) => {
    const big = (i + count) % 3 !== 0,
      r = big ? 5 + R(2) : 3,
      h = big ? 7 + R(3) : 4
    box(x - 2, y - h, 4, h + 1, '#6a5a4c')
    box(x - 1, y - h, 2, h, '#fff6e0')
    box(x, y - h, 1, h, '#dccdb4')
    if (big) {
      // The ring left behind when the young cap tore free.
      box(x - 3, y - h + 3, 6, 2, '#6a5a4c')
      box(x - 2, y - h + 3, 4, 1, '#fff6e0')
    }
    const cy = y - h - (big ? 1 : 2),
      ry = big ? 3 : 3
    oval(x, cy, r + 1, ry + 1, '#5a1c2c')
    oval(x, cy, r, ry, '#c8242c')
    oval(x - 1, cy - 1, r - 2, ry - 1, '#ee4a38')
    if (big) {
      box(x - r, cy + ry - 1, r * 2 + 1, 1, '#f4e4c0')
      box(x - r + 1, cy + ry, r * 2 - 1, 1, '#b89a84')
    }
    // White warts, scraps of the veil it grew inside.
    for (let j = 0; j < (big ? 6 : 4); j++) {
      const wx = x - r + 1 + R(r * 2 - 1),
        wy = cy - ry + 1 + R(ry + 1)
      box(wx, wy, 1 + (big && j % 2 ? 1 : 0), 1, '#fffaf0')
    }
  })
}

function bracket(p: Pen, count: number, look: Look) {
  const { box, oval, shape, R } = p
  // A fallen birch limb beside the tree it came from. Bracket fungi feed on dead and dying wood.
  blob(p, '#3c3a44', '#d9d5cc', [-7, -1, -8, -6, -5, -10, 22, -12, 26, -9, 26, -3, 23, 0])
  shape('#f6f2e8', -7, -6, -5, -10, 22, -12, 25, -10, -4, -7)
  shape('#a9a6b0', -7, -2, 23, -3, 23, 0, -6, -1)
  oval(24, -6, 3, 4, '#3c3a44')
  oval(24, -6, 2, 3, '#d8b484')
  box(23, -7, 2, 2, '#a07a50')
  for (let i = 0; i < 9; i++) box(-4 + R(24), -9 + R(7), 2 + R(3), 1, '#34313a')
  litter(p, 16, 9)
  const n = look.fruiting ? count : 1
  for (let i = 0; i < n; i++) {
    const x = Math.round(-3 + (i + 0.5) * (24 / n)) + R(3) - 1,
      y = -10 - (i % 2) * 2,
      r = look.fruiting ? 4 + ((i + count) % 2) : 2
    if (!look.fruiting) {
      // Last year's bracket, dried dark.
      oval(x, y, r + 1, 2, '#3a2e2c')
      oval(x, y - 1, r, 1, '#6a5244')
      continue
    }
    oval(x, y - 1, r + 1, 3, '#5a4638')
    oval(x, y - 2, r, 2, '#c4a078')
    box(x - r + 1, y - 4, r, 1, '#e8cc9c')
    box(x - r, y, r * 2 + 1, 2, '#fff6e2')
    box(x - r + 1, y + 2, r * 2 - 1, 1, '#d8c8b0')
  }
}

// ---------- Rocks ----------

interface Stone {
  ink: string
  mid: string
  shade: string
  light: string
  top: string
  shine: string
}
/** A rounded boulder, the old forest stone in any rock's colours. */
function boulder(p: Pen, c: Stone, x: number, y: number, s: number) {
  p.ctx.save()
  p.ctx.translate(x, y)
  const poly = (color: string, ...pts: number[]) => p.shape(color, ...pts.map((n) => Math.round(n * s)))
  poly(c.ink, -17, 0, -18, -6, -13, -15, -6, -19, 5, -19, 12, -15, 17, -5, 15, -1, 8, 1, -8, 2)
  poly(c.mid, -15, -1, -16, -6, -11, -14, -5, -17, 5, -18, 11, -14, 15, -5, 13, -2, 4, 0)
  poly(c.shade, -5, 0, 2, -6, 6, -15, 11, -13, 14, -5, 12, -2, 6, -1)
  poly(c.light, -15, -6, -11, -14, -5, -17, 5, -17, 7, -13, 3, -7, -4, -5, -9, -7)
  poly(c.top, -12, -11, -9, -15, -4, -17, 5, -17, 0, -13, -7, -12)
  poly(c.shine, -9, -14, -5, -17, 3, -17, -3, -15)
  p.ctx.restore()
}
function speckle(p: Pen, n: number, half: number, top: number, colours: string[]) {
  atop(p, () => {
    for (let i = 0; i < n; i++)
      p.box(p.R(half * 2) - half, -p.R(top), 1 + (p.R(5) === 0 ? 1 : 0), 1, colours[p.R(colours.length)])
  })
}
const granitePaint: Stone = {
  ink: '#4a3d4c',
  mid: '#b3959a',
  shade: '#84707e',
  light: '#d5b7ae',
  top: '#ecd3c4',
  shine: '#fbeadb',
}
const graniteFlecks = ['#3a3340', '#3a3340', '#fff6ea', '#fff6ea', '#e58e86', '#e58e86', '#6e6470']

function granite(p: Pen) {
  boulder(p, granitePaint, 0, -3, 1)
  boulder(p, granitePaint, 12, -1, 0.5)
  boulder(p, granitePaint, -13, -1, 0.4)
  speckle(p, 75, 22, 24, graniteFlecks)
}

function basalt(p: Pen) {
  const { shape, box, R } = p
  const ink = '#1a1b24'
  // Basalt often cracks into six-sided columns as the lava cools and shrinks.
  const column = (x: number, base: number, h: number, r: number) => {
    const top = base - h,
      q = Math.round(r * 0.5),
      d = Math.max(2, Math.round(r * 0.45))
    area(p, ink, [
      x - r - 1,
      top,
      x - q,
      top - d - 1,
      x + q,
      top - d - 1,
      x + r + 1,
      top,
      x + r + 1,
      base,
      x + q,
      base + d + 1,
      x - q,
      base + d + 1,
      x - r - 1,
      base,
    ])
    shape('#444856', x - r, top, x - q, top + d, x - q, base + d, x - r, base)
    shape('#333641', x - q, top + d, x + q, top + d, x + q, base + d, x - q, base + d)
    shape('#24262f', x + q, top + d, x + r, top, x + r, base, x + q, base + d)
    shape('#6c7080', x - r, top, x - q, top - d, x + q, top - d, x + r, top, x + q, top + d, x - q, top + d)
    shape('#8c90a0', x - r + 1, top, x - q, top - d + 1, x + q - 1, top - d + 1, x - q + 1, top)
    box(x - q, top + d, q * 2, 1, '#565a68')
    for (let y = top + d + 3 + R(4); y < base + d - 1; y += 4 + R(5))
      box(x - q + R(2), y, q + R(q), 1, '#1f2029')
  }
  for (const [x, base, h, r] of [
    [-15, -10, 20, 6],
    [-4, -11, 27, 6],
    [8, -10, 23, 6],
    [19, -9, 13, 5],
    [-21, -3, 8, 5],
    [-10, -4, 13, 6],
    [2, -4, 16, 6],
    [14, -3, 9, 6],
    [23, -2, 4, 4],
  ])
    column(x, base, h, r)
}

function sandstone(p: Pen) {
  const { shape, box, line, R } = p
  const ink = '#5a3c36'
  shape(ink, -23, 1, -25, -8, -23, -19, -18, -27, -8, -31, 9, -31, 19, -28, 24, -19, 25, -7, 22, 1)
  shape('#d6a565', -22, 0, -24, -8, -22, -18, -17, -26, -8, -30, 9, -30, 18, -27, 23, -18, 24, -7, 21, 0)
  shape('#b07f4f', 6, 0, 10, -22, 18, -27, 23, -18, 24, -7, 21, 0)
  shape('#f0cf90', -22, -19, -17, -26, -8, -30, 9, -30, 17, -27, 10, -22, -6, -21)
  shape('#fbe6b4', -16, -25, -8, -29, 8, -29, 2, -26, -10, -24)
  // Beds of sand laid one on another show as bands.
  atop(p, () => {
    for (const [y, tint] of [
      [-17, '#c8804c66'],
      [-12, '#f4d89455'],
      [-8, '#b86c4066'],
      [-3, '#e8c07c55'],
    ] as const)
      box(-25, y, 50, 3 + R(2), tint)
    for (const y of [-19, -14, -9, -4]) {
      for (let x = -25; x < 26; x += 3) {
        const dip = Math.round(Math.sin((x + y) / 9))
        box(x, y + dip, 3, 1, '#8a5a3c')
        box(x, y + dip + 1, 3, 1, x < 6 ? '#f4d498' : '#cfa068')
      }
    }
    // Sloping lines inside one bed: sand dropped on the lee side of a ripple or dune.
    for (let x = -20; x < 4; x += 5) line(x, -10, x + 3, -13, '#a06c44')
    for (let i = 0; i < 40; i++) box(R(46) - 23, -R(20), 1, 1, i % 2 ? '#f8dca4' : '#a87448')
  })
}

function limestone(p: Pen, fossil: boolean) {
  const { shape, box, R } = p
  const ink = '#47555c'
  shape(ink, -24, 1, -26, -9, -23, -18, -13, -23, 10, -24, 22, -20, 26, -10, 24, 1)
  shape('#c2c7bd', -23, 0, -25, -9, -22, -17, -13, -22, 10, -23, 21, -19, 25, -10, 23, 0)
  shape('#949e9c', 8, 0, 11, -15, 21, -19, 25, -10, 23, 0)
  shape('#e2e5d8', -22, -17, -13, -22, 10, -23, 21, -19, 11, -15, -8, -14)
  shape('#f6f6ea', -17, -18, -11, -21, 8, -22, 2, -19, -8, -17)
  atop(p, () => {
    // Rain widens the joints of limestone into deep cracks.
    for (const [x, lean] of [
      [-9, 1],
      [4, -1],
      [15, 1],
    ]) {
      for (let y = -24; y < 1; y++) {
        const cx = x + Math.round(((y + 24) / 24) * lean * 2)
        box(cx, y, y < -15 ? 2 : 1, 1, '#5c6a6e')
        if (y > -15) box(cx + 1, y, 1, 1, '#dfe2d6')
      }
    }
    box(-25, -7, 50, 1, '#8c9896')
    // Shell fragments: little curved marks all through the rock.
    for (let i = 0; i < 16; i++) {
      const x = R(44) - 22,
        y = -1 - R(21),
        c = y < -14 ? '#aab2aa' : '#7c8a8a'
      box(x, y, 2, 1, c)
      box(x - 1, y + 1, 1, 1, c)
      if (R(2)) box(x + 2, y + 1, 1, 1, c)
    }
    if (fossil) {
      // A coiled shell in the face.
      box(-19, -15, 10, 10, '#eceee0')
      bits(p, -18, -14, '#4f5e64', [
        '..XXXX..',
        '.X....X.',
        'X..XX..X',
        'X.X..X.X',
        'X.X.XX.X',
        'X.X....X',
        'X..XXXX.',
        '.X......',
      ])
    }
  })
}

function marble(p: Pen) {
  const { box, R } = p
  const paint: Stone = {
    ink: '#56627c',
    mid: '#e6e8ee',
    shade: '#aab4c8',
    light: '#f6f7fa',
    top: '#ffffff',
    shine: '#ffffff',
  }
  boulder(p, paint, -2, -3, 1.05)
  boulder(p, paint, 13, -1, 0.5)
  // Veins are streaks of other minerals, smeared out when the limestone was squeezed and heated.
  atop(p, () => {
    for (const [x0, y0, dx, c] of [
      [-18, -6, 1, '#8794ac'],
      [-12, -19, 1, '#9aa6bc'],
      [-2, -22, 1, '#8794ac'],
      [-16, -13, 1, '#c9b78e'],
      [6, -3, 1, '#7a88a2'],
    ] as const) {
      let y = y0
      for (let x = x0; x < x0 + 26; x += dx) {
        y += R(3) - 1 + (R(4) === 0 ? 1 : 0)
        box(x, y, 1 + R(2), 1, c)
      }
    }
    for (let i = 0; i < 14; i++) box(R(40) - 20, -2 - R(20), 1, 1, '#ffffff')
  })
}

function slate(p: Pen) {
  const { shape, box, R } = p
  const ink = '#1c2230'
  // Slate splits into thin flat sheets. This stack has slid apart along those sheets.
  const sheetAt = (x0: number, x1: number, y: number, rise: number, top: boolean) => {
    shape(ink, x0 - 1, y + 1, x0 - 1, y - 4, x1 + 1, y - 4 - rise, x1 + 1, y + 1 - rise)
    shape('#2c3446', x0, y, x0, y - 3, x1, y - 3 - rise, x1, y - rise)
    shape('#8c9cb2', x0, y - 3, x1, y - 3 - rise, x1, y - 2 - rise, x0, y - 2)
    if (top) {
      shape(ink, x0 - 1, y - 3, x0 + 7, y - 10, x1 - 3, y - 10 - rise, x1 + 1, y - 3 - rise)
      shape('#5c6c84', x0, y - 4, x0 + 7, y - 9, x1 - 4, y - 9 - rise, x1, y - 4 - rise)
      shape('#7e8fa8', x0 + 2, y - 5, x0 + 7, y - 8, x0 + 18, y - 9, x0 + 12, y - 5)
      box(x0 + 9, y - 8, 7, 1, '#b4c2d4')
    }
  }
  const stack = [
    [-22, 20, 0],
    [-24, 16, -4],
    [-19, 22, -8],
    [-22, 17, -12],
    [-17, 21, -16],
    [-20, 15, -20],
  ]
  stack.forEach(([x0, x1, y], i) => sheetAt(x0, x1, y, 3, i === stack.length - 1))
  atop(p, () => {
    for (let i = 0; i < 12; i++) box(R(40) - 20, -R(24), 3 + R(4), 1, '#3a445866')
  })
  // A broken sheet lying at the foot.
  shape(ink, 14, 1, 17, -5, 27, -4, 25, 1)
  shape('#5c6c84', 15, 0, 18, -4, 26, -3, 24, 0)
  box(18, -4, 6, 1, '#a8b8cc')
}

function quartz(p: Pen) {
  const { shape, line } = p
  boulder(
    p,
    { ink: '#3f4450', mid: '#7c7f86', shade: '#5c6068', light: '#a2a39c', top: '#c4c2ae', shine: '#dcd8c0' },
    0,
    -1,
    0.8,
  )
  const ink = '#4a6488'
  // Quartz grows as six-sided columns that end in a six-sided point.
  const point = (x: number, y: number, tilt: number, h: number, r: number) => {
    const tx = x + tilt,
      ty = y - h,
      cap = Math.round(r * 1.5),
      q = Math.round(r / 2)
    blob(p, ink, '#d4e6f4', [x - r, y, tx - r, ty + cap, tx, ty, tx + r, ty + cap, x + r, y])
    shape('#f4fbff', x - r, y, tx - r, ty + cap, tx - q, ty + cap + 1, x - q, y)
    shape('#9cbad8', x + q, y, tx + q, ty + cap + 1, tx + r, ty + cap, x + r, y)
    shape('#ffffff', tx - r, ty + cap, tx, ty, tx - q, ty + cap + 1)
    shape('#e6f2fa', tx - q, ty + cap + 1, tx, ty, tx + q, ty + cap + 1)
    shape('#b8d0e6', tx + q, ty + cap + 1, tx, ty, tx + r, ty + cap)
    line(tx - q, ty + cap + 1, tx + q, ty + cap + 1, '#88a8cc')
    line(tx - q + 1, ty + cap + 3, x - q + 1, y - 2, '#ffffff')
  }
  for (const [x, y, tilt, h, r] of [
    [-11, -7, -7, 16, 4],
    [10, -8, 8, 19, 4],
    [0, -9, 1, 31, 6],
    [-5, -5, -10, 10, 3],
    [15, -4, 9, 10, 3],
    [5, -4, 5, 12, 3],
  ])
    point(x, y, tilt, h, r)
}

/** Moss and lichen creep over the top from the shaded north side. */
function lichen(p: Pen, level: number, half: number, top: number) {
  if (!level) return
  atop(p, () => {
    for (let i = 0; i < level * 7; i++) {
      const x = p.R(half * 2) - half,
        y = -top + p.R(Math.round(top * 0.45)),
        c = ['#c9b044', '#93ac7c', '#5d9a4a', '#dcc860'][p.R(4)]
      p.box(x, y, 2 + p.R(2), 1, c)
      if (p.R(2)) p.box(x, y + 1, 2, 1, c)
    }
  })
}

/** The low stone in the middle of the ring, where you stand to sight along the others. */
function lowstone(p: Pen) {
  boulder(p, granitePaint, 0, -1, 0.95)
  speckle(p, 50, 18, 20, graniteFlecks)
  lichen(p, 2, 18, 20)
  tufts(p, 17, 10)
}
function standingstone(p: Pen, v: number) {
  const { shape } = p
  const c = granitePaint
  const lean = [0, -2, 2][v],
    h = [53, 49, 55][v]
  // A tall slab of granite set on end by people long ago.
  area(p, c.ink, [
    -12,
    1,
    -13,
    -10,
    -11 + lean,
    -32,
    -9 + lean,
    -h + 8,
    -4 + lean,
    -h,
    5 + lean,
    -h - 1,
    10 + lean,
    -h + 6,
    12 + lean,
    -30,
    13,
    -10,
    13,
    1,
  ])
  area(p, c.mid, [
    -11,
    0,
    -12,
    -10,
    -10 + lean,
    -32,
    -8 + lean,
    -h + 8,
    -4 + lean,
    -h + 1,
    5 + lean,
    -h,
    9 + lean,
    -h + 6,
    11 + lean,
    -30,
    12,
    -10,
    12,
    0,
  ])
  shape(c.shade, 3, 0, 4 + lean, -h + 4, 9 + lean, -h + 6, 11 + lean, -30, 12, -10, 12, 0)
  area(p, c.light, [
    -11,
    -4,
    -12,
    -10,
    -10 + lean,
    -32,
    -8 + lean,
    -h + 8,
    -4 + lean,
    -h + 1,
    0 + lean,
    -h + 1,
    -4 + lean,
    -30,
    -5,
    -8,
  ])
  area(p, c.top, [
    -9 + lean,
    -34,
    -8 + lean,
    -h + 8,
    -4 + lean,
    -h + 1,
    3 + lean,
    -h + 1,
    -3 + lean,
    -h + 7,
    -6 + lean,
    -36,
  ])
  speckle(p, 70, 13, h, graniteFlecks)
  lichen(p, 2, 13, h)
  tufts(p, 14, 10)
}

// ---------- Structures ----------

/** One run of post and rail fence, `panels` panels long. Taken from the old ground painter. */
function fence(panels: number) {
  const w = 17 * panels,
    ctx = sheet(w + 7, 18),
    { box } = painter(ctx)
  ctx.translate(3, 15)
  for (const j of [5, 11]) {
    box(0, -j, w, 5, '#663d36')
    box(0, -j, w, 3, '#c5753b')
    box(0, -j, w, 1, '#ffca75')
  }
  for (let u = 0; u <= w; u += 17) {
    box(u - 3, -15, 7, 18, '#563c32')
    box(u - 2, -14, 5, 16, '#995836')
    box(u - 2, -14, 3, 14, '#cf8146')
    box(u - 2, -14, 5, 2, '#ffd991')
    box(u - 1, -10, 2, 2, '#915338')
  }
  return ctx.canvas
}

// ---------- The public face ----------

const sizes: Partial<Record<TaxonId, [number, number]>> = {
  oak: [126, 116],
  willow: [118, 108],
  birch: [72, 116],
  alder: [82, 116],
  apple: [98, 78],
  pine: [96, 126],
  spruce: [66, 140],
  bramble: [62, 34],
  hazel: [66, 62],
  bilberry: [54, 20],
  dogrose: [74, 52],
  clover: [66, 30],
  dandelion: [66, 32],
  daisy: [66, 38],
  foxglove: [52, 46],
  waterlily: [66, 28],
  flyagaric: [46, 26],
  bracket: [58, 22],
  granite: [46, 28],
  basalt: [58, 46],
  sandstone: [54, 34],
  limestone: [56, 28],
  marble: [46, 28],
  slate: [58, 36],
  quartz: [46, 46],
  standingstone: [34, 58],
}
const lowSize: [number, number] = [42, 26]
/** The most plants each patch picture can hold. */
const patchMost: Partial<Record<TaxonId, number>> = { foxglove: 8, waterlily: 10, flyagaric: 6, bracket: 4 }
const blank = () => sheet(1, 1).canvas
const spare = 16
/** Cut away the empty border, keeping the base on the bottom row and the centre line in the middle. */
function trim(art: HTMLCanvasElement) {
  const { width, height } = art,
    data = art.getContext('2d')!.getImageData(0, 0, width, height).data
  let left = width,
    right = -1,
    top = height,
    bottom = -1
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (data[(y * width + x) * 4 + 3]) {
        left = Math.min(left, x)
        right = Math.max(right, x)
        top = Math.min(top, y)
        bottom = Math.max(bottom, y)
      }
  if (right < 0) return blank()
  const mid = Math.floor(width / 2),
    half = Math.max(mid - left, right - mid)
  const ctx = sheet(half * 2 + 1, bottom - top + 1)
  ctx.drawImage(art, half - mid, -top)
  return ctx.canvas
}
const lichenLevel = (s: Specimen) => clamp(Math.round((s.rock?.lichen ?? 0) * 3), 0, 3)
/** Panels in a fence: its `patch.count`, or else read from its collision box (half the run plus 3). */
const panelsOf = (s: Specimen) =>
  clamp(Math.round(s.patch?.count ?? (s.block ? ((s.block.rx - 3) * 2) / 17 : 3)), 1, 16)
/** A standing stone under 1.5 m is the low one you look out from. */
const lowStone = (s: Specimen) => (s.structure?.height ?? 2) < 1.5

// What picks the picture. Two specimens with the same key share one canvas.
/** Leaf and colour in tenths, so the sprite cache holds a few steps per tree, not one per day. */
const tenths = (n: number | undefined) => (n === undefined ? '-' : Math.round(n * 10))
const foliageKey = (look: Look) => `${look.season}:${tenths(look.leaf)}:${tenths(look.colour)}`
function keyOf(s: Specimen, look: Look) {
  const id = s.taxon,
    v = (s.seed >>> 0) % 3
  switch (s.kind) {
    case 'tree': {
      if (id === 'pine') return `pine:${v}`
      if (id === 'spruce') return `spruce:${v}:${look.season === 'autumn' || look.season === 'winter'}`
      if (id === 'apple') return `apple:${v}:${foliageKey(look)}:${look.fruit}:${look.flowering}`
      return `${id}:${v}:${foliageKey(look)}`
    }
    case 'shrub':
      return `${id}:${v}:${foliageKey(look)}:${look.fruit}:${!!showFlowers(look)}`
    case 'flower':
      return `${id}:${v}:${plants(s, patchMost[id] ?? 20)}:${look.season === 'winter'}:${!!look.flowering}`
    case 'fungus':
      return `${id}:${v}:${plants(s, patchMost[id] ?? 6)}:${!!look.fruiting}`
    case 'rock':
      return `${id}:${v}:${lichenLevel(s)}:${!!s.rock?.hasFossil}`
    default:
      if (id === 'fence') return `fence:${panelsOf(s)}`
      return id === 'standingstone' ? `standingstone:${lowStone(s) ? 'low' : v}` : id
  }
}

function paint(s: Specimen, look: Look, key: string): HTMLCanvasElement {
  const id = s.taxon
  if (id === 'cottage') return cottage()
  if (id === 'signpost') return signpost()
  if (id === 'fence') return fence(panelsOf(s))
  const size = id === 'standingstone' && lowStone(s) ? lowSize : sizes[id]
  // Bridges and the river are part of the ground painting.
  if (!size) return blank()
  const v = (s.seed >>> 0) % 3
  // Paint with room to spare, then trim, so a leaning or broad variant is never cut off.
  const p = pen(size[0] + 2 * spare, size[1] + spare, hash(key.split(':').slice(0, 2).join(':')), v)
  const season = look.season
  // Without an almanac reading, the old whole-season look: bare in winter, full otherwise.
  p.leaf = look.leaf ?? (season === 'winter' ? (id === 'bramble' ? 0.3 : 0) : 1)
  p.colour = look.colour ?? (season === 'autumn' ? 1 : 0)
  switch (id) {
    case 'oak':
      oak(p, season)
      break
    case 'willow':
      willow(p, season)
      break
    case 'birch':
      birch(p, season)
      break
    case 'alder':
      alder(p, season)
      break
    case 'apple':
      apple(p, look)
      break
    case 'pine':
      pine(p)
      break
    case 'spruce':
      spruce(p, season)
      break
    case 'bramble':
      bramble(p, look)
      break
    case 'hazel':
      hazel(p, look)
      break
    case 'bilberry':
      bilberry(p, look)
      break
    case 'dogrose':
      dogrose(p, look)
      break
    case 'clover':
      clover(p, plants(s, 20), look)
      break
    case 'dandelion':
      dandelion(p, plants(s, 20), look)
      break
    case 'daisy':
      daisy(p, plants(s, 20), look)
      break
    case 'foxglove':
      foxglove(p, plants(s, 8), look)
      break
    case 'waterlily':
      waterlily(p, plants(s, 10), look)
      break
    case 'flyagaric':
      flyagaric(p, plants(s, 6), look)
      break
    case 'bracket':
      bracket(p, plants(s, 4), look)
      break
    case 'granite':
      granite(p)
      break
    case 'basalt':
      basalt(p)
      break
    case 'sandstone':
      sandstone(p)
      break
    case 'limestone':
      limestone(p, !!s.rock?.hasFossil)
      break
    case 'marble':
      marble(p)
      break
    case 'slate':
      slate(p)
      break
    case 'quartz':
      quartz(p)
      break
    case 'standingstone':
      if (lowStone(s)) lowstone(p)
      else standingstone(p, v)
      break
  }
  if (s.kind === 'rock') lichen(p, lichenLevel(s), size[0] / 2, size[1] - 2)
  return trim(p.ctx.canvas)
}

const sprites = new Map<string, HTMLCanvasElement>()
/** The map picture of one specimen, as it looks now. Cached, so do not draw on the result. */
export function specimenSprite(s: Specimen, look: Look): HTMLCanvasElement {
  const key = keyOf(s, look)
  let art = sprites.get(key)
  if (!art) sprites.set(key, (art = paint(s, look, key)))
  return art
}

const shades = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>()
const shadowInk = '#14323c'
/** The same pixels in one flat dark colour, for casting a shadow. The caller sets the opacity. */
export function silhouette(art: HTMLCanvasElement): HTMLCanvasElement {
  let flat = shades.get(art)
  if (!flat) {
    const ctx = sheet(art.width, art.height)
    ctx.drawImage(art, 0, 0)
    ctx.globalCompositeOperation = 'source-in'
    ctx.fillStyle = shadowInk
    ctx.fillRect(0, 0, art.width, art.height)
    shades.set(art, (flat = ctx.canvas))
  }
  return flat
}

// ---------- Field book icons ----------

const kinds: Record<TaxonId, Specimen['kind']> = {
  oak: 'tree',
  willow: 'tree',
  birch: 'tree',
  alder: 'tree',
  apple: 'tree',
  pine: 'tree',
  spruce: 'tree',
  bramble: 'shrub',
  hazel: 'shrub',
  bilberry: 'shrub',
  dogrose: 'shrub',
  clover: 'flower',
  dandelion: 'flower',
  daisy: 'flower',
  foxglove: 'flower',
  waterlily: 'flower',
  flyagaric: 'fungus',
  bracket: 'fungus',
  granite: 'rock',
  basalt: 'rock',
  sandstone: 'rock',
  limestone: 'rock',
  marble: 'rock',
  slate: 'rock',
  quartz: 'rock',
  river: 'water',
  cottage: 'structure',
  signpost: 'structure',
  fence: 'structure',
  bridge: 'structure',
  standingstone: 'structure',
}
/** Each taxon at its most recognisable: in leaf, in flower or in fruit. */
function portrait(id: TaxonId): HTMLCanvasElement {
  if (id === 'river') return riverIcon()
  if (id === 'bridge') return bridgeIcon()
  const kind = kinds[id]
  const s: Specimen = {
    id: `icon:${id}`,
    region: 'valley',
    kind,
    taxon: id,
    x: 0,
    y: 0,
    altitude: 0,
    seed: 1,
    scale: 1,
  }
  if (kind === 'flower' || kind === 'fungus') s.patch = { count: id === 'foxglove' ? 3 : 5, shaded: false }
  if (id === 'limestone') s.rock = { sampleMass: 0, sampleVolume: 0, lichen: 0, hasFossil: true }
  if (id === 'fence') s.block = { rx: 20, ry: 5, dy: -3 }
  const look: Look = { season: 'summer', flowering: kind === 'flower' || id === 'dogrose', fruiting: true }
  if (id === 'apple' || id === 'bramble' || id === 'bilberry' || id === 'hazel') look.fruit = 'ripe'
  if (id === 'apple') look.season = 'autumn'
  return specimenSprite(s, look)
}
function riverIcon() {
  const ctx = sheet(32, 32),
    { box } = painter(ctx)
  for (let y = 0; y < 32; y++) {
    const x = 9 + Math.round(Math.sin(y / 5) * 5)
    box(x - 1, y, 15, 1, '#2c6a8c')
    box(x, y, 13, 1, '#3aa4cc')
    box(x + 2, y, 9, 1, '#56c0dc')
    if (y % 6 === 2) box(x + 3, y, 5, 1, '#c4f4f8')
    if (y % 6 === 5) box(x + 7, y, 4, 1, '#9ee4f0')
  }
  return ctx.canvas
}
function bridgeIcon() {
  const ctx = sheet(32, 32),
    { box } = painter(ctx)
  box(0, 8, 32, 18, '#3aa4cc')
  for (let x = 2; x < 30; x += 7) box(x, 11 + (x % 3), 4, 1, '#c4f4f8')
  box(1, 5, 30, 22, '#563c32')
  for (let x = 2; x < 30; x += 4) {
    box(x, 6, 3, 20, '#c5753b')
    box(x, 6, 1, 20, '#ffca75')
  }
  for (const y of [4, 25]) {
    box(0, y, 32, 4, '#563c32')
    box(1, y + 1, 30, 2, '#995836')
    box(1, y + 1, 30, 1, '#ffd991')
  }
  return ctx.canvas
}

const icons = new Map<string, string>()
/** A 32 pixel picture for the field book. Until the taxon is identified only its grey outline shows. */
export function taxonIcon(id: TaxonId, known: boolean): string {
  const key = `${id}:${known}`
  const cached = icons.get(key)
  if (cached) return cached
  const art = portrait(id)
  const fit = Math.min(30 / art.width, 30 / art.height, 2),
    w = Math.max(1, Math.round(art.width * fit)),
    h = Math.max(1, Math.round(art.height * fit))
  const x = Math.floor((32 - w) / 2),
    y = Math.min(31 - h, Math.floor((32 - h) / 2) + 2)
  const ctx = sheet(32, 32)
  // Big sprites are smoothed on the way down so thin twigs do not vanish. Small ones stay crisp.
  ctx.imageSmoothingEnabled = fit < 1
  ctx.imageSmoothingQuality = 'high'
  if (known) ctx.drawImage(art, x, y, w, h)
  else {
    const flat = silhouette(art)
    for (const [dx, dy] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ])
      ctx.drawImage(flat, x + dx, y + dy, w, h)
    ctx.globalCompositeOperation = 'source-in'
    ctx.fillStyle = '#8a909c'
    ctx.fillRect(0, 0, 32, 32)
    ctx.globalCompositeOperation = 'destination-out'
    ctx.drawImage(flat, x, y, w, h)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 0.16
    ctx.drawImage(flat, x, y, w, h)
  }
  const url = ctx.canvas.toDataURL()
  icons.set(key, url)
  return url
}
