/**
 * The evolution ceremony: the timeline, where the gathering light comes from, and how it is drawn.
 *
 * A companion evolves because the player worked out a real pattern in its part of the world, so the moment
 * celebrates the world: the light that gathers into the cocoon streams in from what is really around the
 * companion (the trees, the river, the Sun's own direction, the iron, the rocks, the night sky). Everything here
 * is a pure function of the ceremony's age, so it is the same on every device and can be tested without a canvas.
 * world.ts owns the state and calls these; main.ts owns the banner and the card.
 */
import type { Id } from './game'
import type { Point, Surroundings } from './clash/types'
import { rng, type Ctx } from './art/pixel'

export type Phase = 'focus' | 'gather' | 'change' | 'burst' | 'reveal' | 'card'

/** When each phase starts, in seconds. The card opens at `card`; the ceremony then holds for the card. */
export const PLAN = {
  full: { focus: 0, gather: 1, change: 3.9, burst: 5.7, reveal: 6.4, card: 8 },
  /** Reduced motion: a calm fade, no flash, no shake, nothing flying. */
  calm: { focus: 0, gather: 0.6, change: 2.2, burst: 2.2, reveal: 2.8, card: 4.2 },
} as const
/** Taps wait this long before they can hurry the ceremony. */
export const HURRY_AFTER = { full: 2, calm: 1 } as const

export const plan = (reduced: boolean) => (reduced ? PLAN.calm : PLAN.full)

export function phaseAt(age: number, reduced: boolean): Phase {
  const p = plan(reduced)
  return age >= p.card
    ? 'card'
    : age >= p.reveal
      ? 'reveal'
      : age >= p.burst && !reduced
        ? 'burst'
        : age >= p.change
          ? 'change'
          : age >= p.gather
            ? 'gather'
            : 'focus'
}

/**
 * What a tap does: after the first couple of seconds it skips to the burst, and in the burst or reveal it skips to
 * the card. Returns the new age (or the same one when it is too early or already at the card).
 */
export function hurried(age: number, reduced: boolean): number {
  const p = plan(reduced)
  if (age < HURRY_AFTER[reduced ? 'calm' : 'full'] || age >= p.card) return age
  if (age < p.burst) return p.burst
  return p.card
}

/** The species colours: the element of each companion. */
export const TINT: Record<Id, string> = {
  pip: '#6ccf5c',
  ember: '#ff8a3a',
  dew: '#4fb8ff',
  volt: '#ffe14d',
  stone: '#b08a5a',
  luna: '#c9a8ff',
}
const PALE: Record<Id, string> = {
  pip: '#d6ffb8',
  ember: '#ffe2a0',
  dew: '#d4f0ff',
  volt: '#fffbd0',
  stone: '#e8d3a8',
  luna: '#f1e6ff',
}

/** The pattern a player worked out, for the card: its title and one plain sentence about it. */
export type Gains = { label: string; from: number; to: number }[]

// ---------- where the light comes from ----------

const jitter = (rand: () => number, spread: number) => (rand() - 0.5) * 2 * spread
const ring = (spot: Point, rand: () => number, n: number, height = 0): Point[] =>
  Array.from({ length: n }, () => {
    const a = rand() * Math.PI * 2,
      r = 80 + rand() * 55
    return { x: spot.x + Math.cos(a) * r, y: spot.y - height + Math.sin(a) * r * 0.6 }
  })
const sky = (spot: Point, rand: () => number, n: number, near = 40): Point[] =>
  Array.from({ length: n }, () => ({ x: spot.x + jitter(rand, 130), y: spot.y - near - 70 - rand() * 80 }))

/**
 * Points in the world the gathering light starts from, for a companion's element, read from what is really
 * around the spot (`s` from clash/surroundings, the nearest trees and rocks from the valley's specimens).
 * Always returns something: when the world offers nothing close, the light rises from the ground or falls from
 * the sky, so the moment never looks empty.
 */
export function gatherPoints(
  id: Id,
  spot: Point,
  s: Surroundings,
  near: { trees: Point[]; rocks: Point[] },
  rand: () => number,
): Point[] {
  const out: Point[] = []
  switch (id) {
    case 'pip': {
      // Leaves stream from the crowns of the nearest trees.
      for (const t of near.trees) out.push({ x: t.x, y: t.y - 34 })
      if (!out.length && s.plants.near) out.push({ x: s.plants.near.x, y: s.plants.near.y - 10 })
      if (!out.length) out.push(...sky(spot, rand, 6))
      break
    }
    case 'dew': {
      // Water threads lift from the river, pond or race; in rain they fall from the cloud as well.
      const w = s.water.near
      if (w && s.water.distance <= 70) for (let i = 0; i < 6; i++) out.push({ x: w.x + jitter(rand, 12), y: w.y + jitter(rand, 8) })
      if (s.sky.rain > 0 || !out.length) out.push(...sky(spot, rand, 6))
      break
    }
    case 'ember': {
      // Warm motes slide down the Sun's own beam. With the Sun down they rise from the warm stone instead.
      if (s.sky.sunElevation > 0) {
        const a = (s.sky.sunAzimuth * Math.PI) / 180,
          lift = 30 + s.sky.sunElevation * 1.1
        for (let i = 0; i < 10; i++) {
          const along = 120 + rand() * 60
          out.push({
            x: spot.x + Math.sin(a) * along + jitter(rand, 18),
            y: spot.y - Math.cos(a) * along * 0.6 - lift - rand() * 30,
          })
        }
      } else if (s.ground.nearRock) out.push(s.ground.nearRock, ...ring(spot, rand, 4))
      else out.push(...ring(spot, rand, 8))
      break
    }
    case 'volt': {
      // Sparks run in from the iron, or leap down out of a storm.
      if (s.metal) out.push(s.metal, { x: s.metal.x + 10, y: s.metal.y - 8 })
      if (s.sky.thunder) out.push(...sky(spot, rand, 8))
      // Nothing near: the sparks come from its own feathers (they build static as it moves), out and back.
      if (!out.length)
        for (let i = 0; i < 8; i++) {
          const a = rand() * Math.PI * 2,
            r = 38 + rand() * 45
          out.push({ x: spot.x + Math.cos(a) * r, y: spot.y - 17 + Math.sin(a) * r * 0.8 })
        }
      break
    }
    case 'stone': {
      // Pebbles roll in from the rocks close by.
      for (const r of near.rocks) out.push({ x: r.x, y: r.y })
      if (!out.length && s.ground.nearRock) out.push(s.ground.nearRock)
      if (!out.length) out.push(...ring(spot, rand, 8))
      break
    }
    case 'luna': {
      // Star motes come from the night sky, or the Moon when it is up. By day they are faint glints above.
      if (s.sky.moonUp && s.sky.moonLit > 0.05) {
        const a = (s.sky.moonAzimuth * Math.PI) / 180
        for (let i = 0; i < 5; i++)
          out.push({ x: spot.x + Math.sin(a) * 120 + jitter(rand, 24), y: spot.y - 130 - rand() * 30 })
      }
      out.push(...sky(spot, rand, s.sky.night ? 12 : 6, 60))
      break
    }
  }
  return out
}

/** Whether a companion's sparks are its own (no iron or storm near), so they leave its feathers and curl back. */
export const ownStatic = (s: Surroundings) => !s.metal && !s.sky.thunder
/** Dry, still air holds static charge best, so there are more sparks then. */
export const dryAir = (s: Surroundings) => s.sky.rain <= 0 && !s.sky.fog && s.sky.dewGap > 4

/** One speck of light on its way in. */
export interface Mote {
  /** Where it starts, as an offset from the companion's feet. */
  x: number
  y: number
  /** Seconds after the gathering begins. */
  start: number
  /** Seconds for one trip in. It loops while the gathering lasts. */
  dur: number
  /** Turns of the spiral. Negative turns the other way. */
  turns: number
  size: number
  /** Which of its two colours. */
  tone: number
  seed: number
  /** Leaves the companion, swings out and curls back (its own static) instead of spiralling in. */
  curl?: boolean
}

/** The motes of a gathering: `count` of them spread over the sources, set off one after another so it builds. */
export function makeMotes(sources: Point[], spot: Point, count: number, seed: number, curl = false): Mote[] {
  const rand = rng(seed * 7919 + 13)
  const out: Mote[] = []
  for (let i = 0; i < count; i++) {
    const src = sources.length ? sources[i % sources.length] : { x: spot.x + 100, y: spot.y }
    let x = src.x + jitter(rand, 6),
      y = src.y + jitter(rand, 6)
    // Far sources are drawn in from the edge of what a screen shows; near ones from a little way out.
    const d = Math.hypot(x - spot.x, y - spot.y)
    if (curl) {
      const k = Math.max(35, Math.min(85, d)) / Math.max(1, d)
      x = spot.x + (x - spot.x) * k
      y = spot.y + (y - spot.y) * k
    } else if (d > 150) {
      x = spot.x + ((x - spot.x) * 150) / d
      y = spot.y + ((y - spot.y) * 150) / d
    } else if (d < 45) {
      const a = rand() * Math.PI * 2
      x = spot.x + Math.cos(a) * 50
      y = spot.y + Math.sin(a) * 36
    }
    // Stored as an offset from the companion, so it can be drawn wherever the camera is.
    out.push({
      x: x - spot.x,
      y: y - spot.y,
      start: (i / count) * 1.7 + rand() * 0.3,
      dur: 1.1 + rand() * 0.7,
      turns: (rand() < 0.5 ? -1 : 1) * (0.3 + rand() * 0.45),
      size: 1 + Math.floor(rand() * 2),
      tone: rand(),
      seed: Math.floor(rand() * 1000),
      ...(curl ? { curl: true } : {}),
    })
  }
  return out
}

/** Where a mote is `local` seconds into the gathering, spiralling into the centre `c`. Null before it starts. */
export function motePosition(m: Mote, c: Point, local: number): { x: number; y: number; u: number } | null {
  const t = local - m.start
  if (t < 0) return null
  const u = (t % m.dur) / m.dur
  if (m.curl) {
    // Out from the feathers along its own direction, then round and back in, bending as it goes.
    const vx = m.x,
      vy = m.y,
      reach = Math.sin(Math.PI * u) ** 0.8,
      a = m.turns * Math.PI * (u - 0.3)
    return {
      x: c.x + (vx * Math.cos(a) - vy * Math.sin(a)) * reach,
      y: c.y + (vx * Math.sin(a) + vy * Math.cos(a)) * reach * 0.85,
      u,
    }
  }
  const e = u ** 1.7,
    r = 1 - e,
    a = m.turns * Math.PI * 2 * e,
    vx = m.x,
    vy = m.y
  return { x: c.x + (vx * Math.cos(a) - vy * Math.sin(a)) * r, y: c.y + (vx * Math.sin(a) + vy * Math.cos(a)) * r * 0.85, u }
}

// ---------- the creature's own movement ----------

/** The squash, stretch and hop of the new form landing, `t` seconds after the burst. Calm: none. */
export function landing(t: number, reduced: boolean): { sx: number; sy: number; dy: number } {
  if (reduced || t < 0) return { sx: 1, sy: 1, dy: 0 }
  if (t < 0.5) {
    const u = t / 0.5
    return { sx: 0.86, sy: 1.22, dy: -34 * (1 - u * u) }
  }
  if (t < 0.75) {
    const u = (t - 0.5) / 0.25
    return { sx: 1.26 - 0.26 * u, sy: 0.72 + 0.4 * u, dy: 0 }
  }
  if (t < 1.1) {
    const u = (t - 0.75) / 0.35
    return { sx: 1, sy: 1.12 - 0.12 * u, dy: 0 }
  }
  if (t < 2.1) {
    const u = (t - 1.1) / 0.5
    return { sx: 1, sy: 1, dy: -9 * Math.abs(Math.sin(u * Math.PI)) }
  }
  return { sx: 1, sy: 1, dy: 0 }
}

/** Times, from the start of the change, when the silhouette swaps between old and new: slower, then faster. */
export const FLIPS: number[] = (() => {
  const out: number[] = []
  let at = 0.35,
    gap = 0.36
  while (at < 1.78) {
    out.push(at)
    at += gap
    gap = Math.max(0.05, gap * 0.8)
  }
  // An odd number of swaps, so the last outline before the burst is the new one.
  if (out.length % 2 === 0) out.pop()
  return out
})()

/** Which form shows `t` seconds into the change: starts old, swaps at each flip, ends new at the burst. */
export function formDuringChange(t: number): 'old' | 'new' {
  let n = 0
  for (const f of FLIPS) if (t >= f) n++
  return n % 2 ? 'new' : 'old'
}

/** The screen shake in pixels, only while the change speeds up and in the burst. Zero for calm. */
export function shake(age: number, reduced: boolean): Point {
  if (reduced) return { x: 0, y: 0 }
  const p = plan(false)
  let k = 0
  if (age >= p.change && age < p.burst) k = 0.3 + 0.7 * ((age - p.change) / (p.burst - p.change)) ** 2
  else if (age >= p.burst && age < p.burst + 0.5) k = 1.4 * (1 - (age - p.burst) / 0.5)
  if (k <= 0) return { x: 0, y: 0 }
  return { x: Math.sin(age * 71) * 2.2 * k, y: Math.cos(age * 57) * 1.8 * k }
}

// ---------- drawing ----------

const washes = new Map<string, HTMLCanvasElement>()
/** A creature picture filled with one colour, kept so each frame costs one draw. */
export function washed(art: HTMLCanvasElement, key: string, color: string): HTMLCanvasElement {
  const k = key + color
  let c = washes.get(k)
  if (!c) {
    c = document.createElement('canvas')
    c.width = art.width
    c.height = art.height
    const x = c.getContext('2d')!
    x.drawImage(art, 0, 0)
    x.globalCompositeOperation = 'source-in'
    x.fillStyle = color
    x.fillRect(0, 0, c.width, c.height)
    washes.set(k, c)
  }
  return c
}

const clamp01 = (v: number) => Math.max(0, Math.min(1, v))
const hex = (c: string, a: number) => {
  const n = parseInt(c.slice(1), 16)
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a.toFixed(3)})`
}

/** How strongly the world is dimmed round the companion: in over the focus, held, out after the card. */
export function dimAt(age: number, reduced: boolean, leaving: number): number {
  const p = plan(reduced)
  const into = clamp01(age / (reduced ? 0.5 : 0.9))
  return 0.8 * into * (1 - clamp01(leaving))
}

/**
 * How much bigger the companion is drawn, so the change is the centre of the screen: it eases up over the focus
 * and gathering, holds through the burst and reveal, and eases back as the card opens. `max` is 2 (1.6 on a phone).
 */
export function zoomAt(age: number, reduced: boolean, max: number): number {
  const p = plan(reduced),
    up = clamp01((age - 0.2) / (p.change - 0.2)),
    down = clamp01((age - (p.card - 0.8)) / 1.4),
    ease = (u: number) => u * u * (3 - 2 * u)
  return 1 + (max - 1) * ease(up) * (1 - ease(down))
}

export interface View {
  id: Id
  /** How much bigger the companion is drawn now (see `zoomAt`). */
  zoom: number
  /** Seconds since the ceremony began. */
  age: number
  reduced: boolean
  /** 0 to 1: how far the ceremony has wound down after its card closed. */
  leaving: number
  /** The companion's feet, in screen pixels of the canvas. */
  x: number
  y: number
  /** The canvas size, in canvas pixels. */
  W: number
  H: number
  motes: Mote[]
}

/** Light the cocoon: how bright it is (0 to 1) at `age`. */
export function glowAt(age: number, reduced: boolean): number {
  const p = plan(reduced)
  if (age < p.gather) return 0.15 * clamp01(age / p.gather)
  if (age < p.burst || reduced) return reduced ? clamp01((age - p.gather) / (p.change - p.gather)) * (age < p.reveal ? 1 : 1 - clamp01((age - p.reveal) / 1.2)) : 0.15 + 0.85 * clamp01((age - p.gather) / (p.change - p.gather)) ** 1.4
  return 1 - clamp01((age - p.burst) / 1.4)
}

/** Everything drawn over the world and under the card: vignette, cocoon, motes, flash, rays, ring, confetti. */
export function drawCeremony(ctx: Ctx, v: View): void {
  const { id, age, reduced, W, H } = v,
    p = plan(reduced),
    tint = TINT[id],
    pale = PALE[id],
    z = v.zoom,
    cx = v.x,
    cy = v.y - 17 * z
  ctx.save()
  ctx.globalCompositeOperation = 'source-over'
  // The world dims round the companion.
  const dim = dimAt(age, reduced, v.leaving)
  if (dim > 0.01) {
    const far = Math.hypot(W, H) * 0.5,
      g = ctx.createRadialGradient(cx, cy, 30, cx, cy, far)
    g.addColorStop(0, 'rgba(8,10,34,0)')
    g.addColorStop(0.3, hex('#080a22', dim * 0.6))
    g.addColorStop(1, hex('#080a22', dim))
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
  }
  const light = glowAt(age, reduced) * (1 - clamp01(v.leaving))
  // The cocoon: a soft light that swells and pulses faster as the change comes.
  if (light > 0.01) {
    const pulse = reduced ? 1 + 0.04 * Math.sin(age * 2) : 1 + 0.08 * Math.sin(age * (5 + light * 14)),
      r = (30 + 26 * light) * pulse * z
    ctx.globalCompositeOperation = 'lighter'
    // While the silhouettes swap the light backs off so their shapes can be read.
    const swap = age >= p.change && !reduced
    for (const [k, c, a] of [
      [2.1, tint, swap ? 0.16 : 0.2],
      [1.4, pale, swap ? 0.1 : 0.3],
      [0.8, '#ffffff', swap ? 0.03 : 0.45],
    ] as const) {
      const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r * k)
      g.addColorStop(0, hex(c, a * light))
      g.addColorStop(1, hex(c, 0))
      ctx.fillStyle = g
      ctx.fillRect(cx - r * k, cy - r * k, r * k * 2, r * k * 2)
    }
    // The shell of the cocoon: two thin light egg outlines that tighten as the light grows.
    if (!reduced && age < p.burst) {
      ctx.globalCompositeOperation = 'source-over'
      ctx.lineWidth = 1
      for (let i = 0; i < 2; i++) {
        ctx.strokeStyle = hex(i ? tint : '#ffffff', (0.5 - i * 0.2) * light)
        ctx.beginPath()
        ctx.ellipse(cx, cy, (24 - i * 5) * pulse * z * (1 + (1 - light) * 0.6), (30 - i * 6) * pulse * z * (1 + (1 - light) * 0.6), 0, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
  }
  // Motes spiral in while the light gathers.
  if (!reduced && age >= p.gather && age < p.change + 0.5) {
    const fade = clamp01((p.change + 0.5 - age) / 0.6),
      local = age - p.gather
    ctx.globalCompositeOperation = 'source-over'
    for (const m of v.motes) {
      const q = motePosition(m, { x: cx, y: v.y - 10 * z }, local)
      if (!q) continue
      const a = Math.sin(Math.PI * Math.min(1, q.u * 1.1)) ** 0.7 * fade
      // Its tail points back along where it just was (nothing for the first instant of a trip).
      const back = q.u * m.dur >= 0.045 ? motePosition(m, { x: cx, y: v.y - 10 * z }, local - 0.045) : null
      drawMote(ctx, id, q.x, q.y, back ? back.x : q.x, back ? back.y : q.y, a, m, age)
    }
  }
  // The burst.
  if (!reduced && age >= p.burst) {
    const t = age - p.burst
    ctx.globalCompositeOperation = 'source-over'
    // Rays, the species colour with white at their hearts.
    if (t < 1.6) {
      const len = Math.min(1, t / 0.35) * Math.hypot(W, H) * 0.55,
        a = clamp01(1 - t / 1.6) ** 1.3
      ctx.globalCompositeOperation = 'lighter'
      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2 + t * 0.35,
          wide = 0.05 + (i % 2) * 0.03
        const g = ctx.createLinearGradient(cx, cy, cx + Math.cos(ang) * len, cy + Math.sin(ang) * len)
        g.addColorStop(0, hex(i % 3 ? pale : '#ffffff', 0.85 * a))
        g.addColorStop(0.5, hex(tint, 0.35 * a))
        g.addColorStop(1, hex(tint, 0))
        ctx.fillStyle = g
        ctx.beginPath()
        ctx.moveTo(cx, cy)
        ctx.lineTo(cx + Math.cos(ang - wide) * len, cy + Math.sin(ang - wide) * len)
        ctx.lineTo(cx + Math.cos(ang + wide) * len, cy + Math.sin(ang + wide) * len)
        ctx.closePath()
        ctx.fill()
      }
      ctx.globalCompositeOperation = 'source-over'
    }
    // The shockwave runs out along the ground.
    if (t < 1.1) {
      const u = t / 1.1,
        rad = 12 + 170 * (1 - (1 - u) ** 2)
      ctx.lineWidth = 4 * (1 - u) + 1
      ctx.strokeStyle = hex('#ffffff', 0.9 * (1 - u))
      ctx.beginPath()
      ctx.ellipse(cx, v.y, rad, rad * 0.36, 0, 0, Math.PI * 2)
      ctx.stroke()
      ctx.lineWidth = 3 * (1 - u) + 1
      ctx.strokeStyle = hex(tint, 0.8 * (1 - u))
      ctx.beginPath()
      ctx.ellipse(cx, v.y, rad * 0.8, rad * 0.8 * 0.36, 0, 0, Math.PI * 2)
      ctx.stroke()
    }
    // A shower of element confetti, falling from the top for a while, behind the card.
    drawConfetti(ctx, id, t, W, H, cx, v.leaving)
    // Sparkles round the new form as it lands.
    if (t > 0.4 && t < 3) {
      ctx.globalCompositeOperation = 'lighter'
      for (let i = 0; i < 14; i++) {
        const ph = (t * 1.3 + i * 0.37) % 1,
          a = (i * 2.4 + 1) % 6.28,
          r = 14 + ph * 34 + (i % 3) * 5
        star(ctx, cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8 - ph * 8, 1 + (i % 2), hex(i % 2 ? '#ffffff' : pale, Math.sin(ph * Math.PI) * 0.95))
      }
      ctx.globalCompositeOperation = 'source-over'
    }
    // The flash: white, over everything, gone in half a second.
    if (t < 0.55) {
      ctx.fillStyle = `rgba(255,255,255,${(0.95 * (1 - t / 0.55) ** 1.5).toFixed(3)})`
      ctx.fillRect(0, 0, W, H)
    }
  }
  ctx.restore()
}

/** One speck of the gathering, drawn the way its element looks. */
function drawMote(ctx: Ctx, id: Id, x: number, y: number, bx: number, by: number, a: number, m: Mote, age: number) {
  if (a <= 0.02) return
  const col = m.tone < 0.5 ? TINT[id] : PALE[id],
    px = Math.round(x),
    py = Math.round(y)
  ctx.globalAlpha = Math.min(1, a)
  switch (id) {
    case 'pip':
      // A leaf: two greens, turning as it comes.
      ctx.fillStyle = m.tone < 0.5 ? '#4fa844' : '#8fe070'
      ctx.fillRect(px, py, 3, 2)
      ctx.fillStyle = '#d6ffb8'
      ctx.fillRect(px + 1 + (Math.floor(age * 6 + m.seed) % 2), py, 1, 1)
      break
    case 'volt': {
      // A short zig-zag of spark with a bright head, its kinks flickering. The tail is never long.
      let dx = bx - x,
        dy = by - y
      const len = Math.hypot(dx, dy) || 1,
        tail = Math.min(10, len)
      dx = (dx / len) * tail
      dy = (dy / len) * tail
      const nx = -dy / tail || 0,
        ny = dx / tail || 0,
        k = Math.floor(age * 28 + m.seed) % 2 ? 1 : -1
      ctx.strokeStyle = m.tone < 0.5 ? '#ffe14d' : '#fffbd0'
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x + dx * 0.33 + nx * 3 * k, y + dy * 0.33 + ny * 3 * k)
      ctx.lineTo(x + dx * 0.66 - nx * 3 * k, y + dy * 0.66 - ny * 3 * k)
      ctx.lineTo(x + dx, y + dy)
      ctx.stroke()
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(px - 1, py - 1, 3, 3)
      ctx.fillStyle = '#ffe14d'
      ctx.fillRect(px, py, 1, 1)
      break
    }
    case 'dew': {
      // A thread of water, drawn back along where it just was.
      ctx.strokeStyle = '#bfe9ff'
      ctx.lineWidth = 1.5
      ctx.beginPath()
      ctx.moveTo(px, py)
      ctx.lineTo(bx, by)
      ctx.stroke()
      ctx.fillStyle = col
      ctx.fillRect(px, py, 2, 2)
      break
    }
    case 'ember':
      // A warm mote with a short bright tail.
      ctx.fillStyle = hex(TINT.ember, 0.5)
      ctx.fillRect(Math.round(bx), Math.round(by), 2, 2)
      ctx.fillStyle = m.tone < 0.5 ? '#ffd27a' : '#fff4c4'
      ctx.fillRect(px, py, m.size + 1, m.size + 1)
      break
    case 'stone':
      // A pebble, tumbling.
      ctx.fillStyle = m.tone < 0.5 ? '#9c8060' : '#c4a678'
      ctx.fillRect(px, py, 3, 3)
      ctx.fillStyle = '#e6d5b0'
      ctx.fillRect(px, py, 1, 1)
      break
    case 'luna':
      star(ctx, px, py, 1 + m.size, Math.floor(age * 8 + m.seed) % 4 ? '#f1e6ff' : '#ffffff')
      break
  }
  ctx.globalAlpha = 1
}

/** A small four-pointed twinkle. */
function star(ctx: Ctx, x: number, y: number, r: number, color: string) {
  x = Math.round(x)
  y = Math.round(y)
  ctx.fillStyle = color
  ctx.fillRect(x - r, y, r * 2 + 1, 1)
  ctx.fillRect(x, y - r, 1, r * 2 + 1)
}

/** Confetti bits of the companion's element, falling. Stateless: every bit is worked out from the time. */
function drawConfetti(ctx: Ctx, id: Id, t: number, W: number, H: number, cx: number, leaving: number) {
  const N = W < 520 ? 70 : 110,
    SPAWN = 4.5,
    fade = 1 - clamp01(leaving)
  if (fade <= 0) return
  const rand = rng(991 + id.length * 31)
  const parts = [TINT[id], PALE[id], '#ffffff', '#ffd966']
  for (let i = 0; i < N; i++) {
    const born = rand() * SPAWN,
      fall = 2.4 + rand() * 1.8,
      x0 = cx + (rand() - 0.5) * W * 1.05,
      sway = 6 + rand() * 14,
      spin = 3 + rand() * 6,
      pick = Math.floor(rand() * parts.length),
      big = rand() < 0.25,
      local = t - born
    if (local < 0 || local > fall) continue
    const u = local / fall,
      x = x0 + Math.sin(local * 2.2 + i) * sway,
      y = -8 + u * (H + 20),
      a = Math.min(1, u * 8) * Math.min(1, (1 - u) * 6) * fade
    ctx.globalAlpha = a
    const px = Math.round(x),
      py = Math.round(y),
      flip = Math.floor(local * spin + i) % 2
    switch (id) {
      case 'pip':
        ctx.fillStyle = pick % 2 ? '#8fe070' : '#4fa844'
        ctx.fillRect(px, py, flip ? 4 : 2, flip ? 2 : 4)
        break
      case 'dew':
        ctx.fillStyle = pick % 2 ? '#9ad8ff' : '#4fb8ff'
        ctx.fillRect(px, py, 2, big ? 5 : 3)
        ctx.fillStyle = '#ffffff'
        ctx.fillRect(px, py, 1, 1)
        break
      case 'ember':
        ctx.fillStyle = pick % 2 ? '#ffb347' : '#ff7a2e'
        ctx.fillRect(px, py, big ? 3 : 2, big ? 3 : 2)
        break
      case 'volt':
        ctx.fillStyle = pick % 2 ? '#ffe14d' : '#fffbd0'
        ctx.fillRect(px, py, 1, 3)
        ctx.fillRect(px + (flip ? 1 : -1), py + 1, 1, 3)
        break
      case 'stone':
        ctx.fillStyle = pick % 2 ? '#b08a5a' : '#d8c298'
        ctx.fillRect(px, py, big ? 4 : 3, big ? 4 : 3)
        break
      case 'luna':
        star(ctx, px, py, big ? 2 : 1, pick % 2 ? '#c9a8ff' : '#ffffff')
        break
    }
    // A few bits of plain gold paper among them, so it looks like a party.
    if (i % 5 === 0) {
      ctx.fillStyle = parts[(pick + 2) % parts.length]
      ctx.fillRect(px + 3, py, 2, 2)
    }
  }
  ctx.globalAlpha = 1
}

/** The glow and the "!" over a companion that is ready: gentle, so it is seen from across the screen. */
export function drawReady(ctx: Ctx, id: Id, x: number, y: number, height: number, t: number, reduced: boolean) {
  const tint = TINT[id],
    pulse = reduced ? 0.7 : 0.55 + 0.45 * Math.sin(t * 2.6),
    r = 32 + 9 * pulse
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  const cy = y - height / 2
  for (const [k, c, a] of [
    [1.8, tint, 0.45],
    [1, '#ffffff', 0.42],
  ] as const) {
    const g = ctx.createRadialGradient(x, cy, 1, x, cy, r * k)
    g.addColorStop(0, hex(c, a * (0.5 + 0.5 * pulse)))
    g.addColorStop(1, hex(c, 0))
    ctx.fillStyle = g
    ctx.fillRect(x - r * k, cy - r * k, r * k * 2, r * k * 2)
  }
  if (!reduced)
    for (let i = 0; i < 6; i++) {
      const ph = (t * 0.7 + i / 6) % 1,
        a = i * 2.1 + Math.floor(t * 0.7 + i / 6) * 1.7
      star(ctx, x + Math.cos(a) * (10 + (i % 3) * 7), cy + 12 - ph * 34 + Math.sin(a) * 4, 1 + (i % 2), hex(i % 2 ? '#ffffff' : PALE[id], Math.sin(ph * Math.PI)))
    }
  ctx.restore()
}

/** The "!" that bobs over a companion that is ready. */
export function drawBang(ctx: Ctx, x: number, y: number, t: number, reduced: boolean) {
  const bob = reduced ? 0 : Math.round(Math.sin(t * 4) * 2),
    px = Math.round(x),
    py = Math.round(y + bob)
  ctx.fillStyle = '#3a2a1c'
  ctx.fillRect(px - 4, py - 15, 8, 20)
  ctx.fillRect(px - 3, py - 16, 6, 1)
  ctx.fillStyle = '#ffe14d'
  ctx.fillRect(px - 3, py - 14, 6, 11)
  ctx.fillRect(px - 3, py - 1, 6, 5)
  ctx.fillStyle = '#fff7b8'
  ctx.fillRect(px - 2, py - 13, 2, 9)
  ctx.fillStyle = '#3a2a1c'
  ctx.fillRect(px - 3, py - 3, 6, 1)
}
