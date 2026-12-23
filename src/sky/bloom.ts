// What a repair does to its island, drawn over the island itself: water running to the pear trees, bells ringing
// together, lanterns coming on in pairs and a ferry answering them. Each repaired island then keeps a small
// coloured light, and three of those lights are what opens the way to Stormcrown. The timing is in cine.ts.
import { painter, rng, type Ctx } from '../art/pixel'
import { islands } from './encounter'
import type { BloomState } from './cine'
import { drawGuardian } from './greet'
import type { Works } from './state'

const clamp = (x: number, l = 0, h = 1) => Math.max(l, Math.min(x, h))
type Spot = { x: number; y: number }

/** Where each repaired island carries its light, measured from the island's middle. */
export const lights: Spot[] = [
  { x: 13, y: -66 },
  { x: -6, y: -76 },
  { x: 3, y: -72 },
]
export function drawSignal(ctx: Ctx, i: number, strength: number, t: number) {
  if (strength <= 0.01 || !lights[i]) return
  const { oval } = painter(ctx)
  const { x, y } = lights[i]
  const base = ctx.globalAlpha,
    breath = 0.75 + 0.25 * Math.sin(t * 2.2 + i * 2)
  ctx.globalAlpha = base * strength * 0.3 * breath
  oval(x, y, 11, 11, islands[i].color)
  ctx.globalAlpha = base * strength * 0.5
  oval(x, y, 6, 6, islands[i].color)
  ctx.globalAlpha = base * strength
  oval(x, y, 2, 2, '#fffef0')
  ctx.globalAlpha = base
}
/** A thread of coloured light from one island to another, `k` of the way there. */
export function drawThread(ctx: Ctx, from: Spot, to: Spot, color: string, k: number, strength: number, t: number) {
  if (k <= 0.01 || strength <= 0.01) return
  const { box } = painter(ctx)
  const base = ctx.globalAlpha
  const n = Math.ceil(Math.hypot(to.x - from.x, to.y - from.y) / 3)
  for (let j = 0; j <= n * k; j++) {
    const u = j / n
    const x = from.x + (to.x - from.x) * u,
      y = from.y + (to.y - from.y) * u - Math.sin(u * Math.PI) * 34
    const run = 0.5 + 0.5 * Math.sin(u * 40 - t * 5)
    ctx.globalAlpha = base * strength * (0.35 + 0.65 * run)
    box(x - 1, y - 1, 3, 3, color)
    ctx.globalAlpha = base * strength * run
    box(x, y, 1, 1, '#fffef0')
  }
  ctx.globalAlpha = base
}

// ---- Windmill Reach -----------------------------------------------------------------------------------------------
const PUMP = 17,
  LEFT = 92,
  RIGHT = 62
/** The pear trees as skyIsland draws them: where they stand and how wide they are. */
const orchard = [
  [27, -4, 10],
  [44, -4, 14],
  [57, -4, 10],
  [-39, -4, 10],
  [-45, 6, 9],
  [-54, -4, 10],
]
/** How far along the water must be to have reached a point on the grass. */
const reached = (x: number) => (x < PUMP ? (PUMP - x) / LEFT : (x - PUMP) / RIGHT)
/** Water running along the grass from the pump. It keeps running afterwards. */
export function drawRunnel(ctx: Ctx, flow: number, t: number) {
  if (flow <= 0) return
  const { box, oval } = painter(ctx)
  const from = PUMP - 74 * Math.min(1, (flow * LEFT) / 74),
    to = PUMP + 46 * Math.min(1, (flow * RIGHT) / 46)
  const level = (x: number) => 4 + Math.sin(x * 0.16) * 1.6 - Math.abs(x) * 0.035
  for (let x = Math.round(from); x < to; x++) {
    box(x, level(x), 1, 3, '#2a91c8')
    box(x, level(x), 1, 1, '#79ffff')
  }
  for (let k = 0; k < 9; k++) {
    const d = (t * 22 + k * 9) % 81
    for (const x of [PUMP - d, PUMP + d]) if (x > from && x < to) box(x, level(x), 2, 1, '#fffef0')
  }
  if (flow < 1)
    for (const x of [from, to]) {
      if (x <= PUMP - 74 || x >= PUMP + 46) continue
      const y = level(x) - 2 - Math.abs(Math.sin(t * 9)) * 4
      oval(x, y, 2, 3, '#1d4f86')
      oval(x, y, 1, 2, '#79ffff')
    }
}
/** The green orchard, uncovered from the pump outward as the water arrives. Each tree perks up as it drinks. */
export function drawOrchard(ctx: Ctx, lush: HTMLCanvasElement, flow: number) {
  const { box } = painter(ctx)
  const left = PUMP - LEFT * flow * 1.1,
    right = PUMP + RIGHT * flow * 1.4
  ctx.save()
  ctx.beginPath()
  ctx.rect(Math.round(left), -92, Math.round(right - left), 160)
  ctx.clip()
  ctx.drawImage(lush, -100, -92)
  ctx.restore()
  const base = ctx.globalAlpha
  for (const [x, y, r] of orchard) {
    const p = (flow - reached(x)) / 0.16
    if (p <= 0 || p >= 1) continue
    const w = r * 2 + 6,
      h = r * 2 + 8,
      up = Math.round(Math.sin(p * Math.PI) * 3)
    ctx.drawImage(lush, 100 + x - w / 2, 92 + y - h - 2, w, h, x - w / 2, y - h - 2 - up, w, h)
    ctx.globalAlpha = base * (1 - p)
    for (const [dx, dy] of [
      [-r, -r * 1.6],
      [r, -r * 1.2],
      [0, -r * 2.4],
    ]) {
      box(x + dx - 3, y + dy, 7, 1, '#fffef0')
      box(x + dx, y + dy - 3, 1, 7, '#fffef0')
    }
    ctx.globalAlpha = base
  }
}

// ---- Bellwater and Lantern Peak ---------------------------------------------------------------------------------
/** The repair as it looks part way through its scene. The numbers end at what the child made. */
export function during(i: number, works: Works, flow: number): Works {
  if (i === 1) {
    const k = clamp(flow / 0.16)
    return { ...works, tanks: works.tanks.map((n, j) => Math.round([7, 4, 1][j] + (n - [7, 4, 1][j]) * k)) }
  }
  if (i === 2)
    return { ...works, lights: works.lights.map((on, j) => on && flow > (j === 0 || j === 4 ? 0.08 : 0.28)) }
  return works
}
/** Rings of sound spreading from the three domes, all at the same moment. */
function drawPeals(ctx: Ctx, flow: number) {
  const { box } = painter(ctx)
  const base = ctx.globalAlpha
  for (const at of [0.2, 0.52, 0.84]) {
    const p = (flow - at) / 0.24
    if (p <= 0 || p >= 1) continue
    ctx.globalAlpha = base * (1 - p)
    for (const [x, y] of [
      [-46, -36],
      [-6, -49],
      [35, -36],
    ])
      for (const r of [9 + p * 22, 3 + p * 18])
        for (let a = 0; a < 6.28; a += 2.4 / r) box(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.8, 2, 2, '#fffef0')
  }
  ctx.globalAlpha = base
}
export const dusk = (ctx: Ctx, w: number, h: number, night: number, strength: number) => {
  if (night <= 0.01) return
  ctx.fillStyle = `rgba(28,26,78,${(strength * night).toFixed(3)})`
  ctx.fillRect(0, 0, w, h)
}
/** Where the night ferry is on its way in, or nowhere yet. */
function ferryAt(flow: number, t: number, still: boolean): Spot | null {
  const come = clamp((flow - 0.36) / 0.34)
  if (come <= 0) return null
  return { x: Math.round(118 - 52 * (1 - (1 - come) ** 2)), y: Math.round(-64 + (still ? 0 : Math.sin(t * 1.4) * 1.5)) }
}
/** The night ferry behind Lantern Peak, dark until it has seen the signal. */
export function drawFerry(ctx: Ctx, flow: number, t: number, still: boolean) {
  const at = ferryAt(flow, t, still)
  if (!at) return
  const { box, oval } = painter(ctx)
  const { x, y } = at
  oval(x, y - 9, 17, 6, '#1a1838')
  oval(x, y - 9, 16, 5, '#4d4a86')
  oval(x - 2, y - 11, 11, 2, '#6f6cae')
  box(x - 9, y - 4, 1, 4, '#1a1838')
  box(x + 9, y - 4, 1, 4, '#1a1838')
  box(x - 14, y, 29, 6, '#1a1838')
  box(x - 12, y + 6, 25, 2, '#1a1838')
  box(x - 13, y + 1, 27, 1, '#8a6a58')
}
/** Its windows, drawn over the dusk: it shows the same signal back. */
function drawAnswer(ctx: Ctx, flow: number, pattern: boolean[], t: number, still: boolean) {
  const at = ferryAt(flow, t, still)
  if (!at) return
  const { box, oval } = painter(ctx)
  // Two slow blinks, then it holds.
  const since = (flow - 0.72) / 0.28
  const on = since > 0 && (since >= 1 || still || Math.floor(since * 4) % 2 === 0)
  pattern.forEach((lit, j) => {
    const u = at.x + (j - 2) * 5
    if (on && lit) {
      oval(u, at.y + 3, 6, 6, '#ffcf3838')
      oval(u, at.y + 3, 3, 3, '#ffcf3870')
    }
    box(u - 1, at.y + 2, 3, 3, on && lit ? '#ffe479' : '#3a3668')
  })
}

/** Everything that goes over the island: rings of sound, then the guardian hopping out to see. */
export function drawBloom(ctx: Ctx, i: number, b: BloomState, works: Works, t: number, still: boolean) {
  if (i === 1 && !still) drawPeals(ctx, b.flow)
  drawSignal(ctx, i, b.guardian, t)
  if (i === 2) {
    drawAnswer(ctx, b.flow, works.lights, t, still)
    const rand = rng(911)
    const { box } = painter(ctx)
    const base = ctx.globalAlpha
    ctx.globalAlpha = base * b.night * 0.8
    for (let k = 0; k < 14; k++) box(rand(190) - 95, -86 + rand(34), 1, 1, '#fffef0')
    ctx.globalAlpha = base
  }
  if (b.guardian <= 0) return
  const g = b.guardian
  const [x, y, from] = [
    [-2, 13, 14],
    [52, 11, 30],
    [-62, -14, -30],
  ][i]
  const base = ctx.globalAlpha
  ctx.globalAlpha = base * clamp(g * 3)
  const hop = still ? 0 : g < 1 ? Math.abs(Math.sin(g * Math.PI * 2)) * 9 : i === 2 ? Math.sin(t * 2) * 2 + 2 : Math.max(0, Math.sin(t * 2.6)) ** 6 * 4
  drawGuardian(ctx, i, still ? x : from + (x - from) * g, y, 36, hop, i === 2 ? 1 : -1)
  ctx.globalAlpha = base
}
