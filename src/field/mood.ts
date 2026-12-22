/**
 * How a kin in trouble shows it with its body, so a child can read it before any word: panting under heat lines,
 * shivering with drips, looking about in the fog, sunk in the mud, crouched and trembling at the thunder. `left` is how
 * much of the trouble is left (1 to 0): every sign fades with it as the right help lands. With reduced motion the poses
 * and marks stay and nothing shakes. Also the small ideas a kin tries, and the bits that fly when help lands.
 */
import { label } from './paint'
import type { Need, Point } from './types'

type Ctx = CanvasRenderingContext2D
export interface Mood {
  need: Need
  left: number
}
export interface Pose {
  /** Stretch across and up, a small shift, and how far the feet are under the ground line. */
  sx: number
  sy: number
  dx: number
  lift: number
  sunk: number
  /** It looks the other way for now. */
  turn: boolean
}

const wave = (t: number, hz: number) => Math.sin(t * hz * Math.PI * 2)
/** The body's pose for a mood at a moment in time. */
export function poseOf(m: Mood, t: number, reduced: boolean): Pose {
  const p: Pose = { sx: 1, sy: 1, dx: 0, lift: 0, sunk: 0, turn: false },
    k = Math.max(0, Math.min(1, m.left)),
    live = reduced ? 0 : k
  if (m.need === 'hot') {
    // Drooping, and panting fast.
    p.sy = 1 - 0.05 * k + 0.05 * live * wave(t, 3.4)
    p.sx = 1 + 0.03 * k - 0.03 * live * wave(t, 3.4)
  } else if (m.need === 'coldwet') {
    p.sy = 1 - 0.07 * k
    p.dx = live > 0.12 ? Math.sign(wave(t, 9)) : 0
  } else if (m.need === 'fog') {
    p.turn = live > 0.1 && t % 1.7 < 0.8
  } else if (m.need === 'mud') {
    // Sunk, with a tug to get out now and then that does not work.
    const tug = t % 1.6
    p.sunk = 11 * k - (tug < 0.5 ? 5 * live * Math.sin((tug / 0.5) * Math.PI) : 0)
    p.sy = 1 + (tug < 0.5 ? 0.09 * live * Math.sin((tug / 0.5) * Math.PI) : 0)
  } else {
    p.sy = 1 - 0.2 * k
    p.sx = 1 + 0.08 * k
    p.dx = live > 0.12 && t % 1.4 < 1 ? Math.sign(wave(t, 11)) : 0
  }
  return p
}

const px = (ctx: Ctx, x: number, y: number, w: number, h: number, c: string) => {
  ctx.fillStyle = c
  ctx.fillRect(Math.round(x), Math.round(y), w, h)
}
/** A drop of water, three pixels tall. */
const drop = (ctx: Ctx, x: number, y: number, c = '#8fd4ff') => {
  px(ctx, x, y - 1, 1, 1, '#e8f8ff')
  px(ctx, x - 1, y, 3, 2, c)
  px(ctx, x, y + 2, 1, 1, c)
}

/** The marks round a kin in trouble. `w` and `h` are the kin's size on the ground, (x, y) its feet. */
export function paintMood(ctx: Ctx, m: Mood, x: number, y: number, w: number, h: number, t: number, reduced: boolean) {
  const k = Math.max(0, Math.min(1, m.left))
  if (k < 0.08) return
  ctx.save()
  ctx.globalAlpha = Math.min(1, 0.35 + k * 0.75)
  if (m.need === 'hot') {
    // Three wavy lines of heat over its back, and sweat that flicks off.
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    for (let i = 0; i < 3; i++) {
      const sway = reduced ? i : t * 5 + i * 2,
        bx = x + (i - 1) * Math.max(8, w * 0.28),
        by = y - h - 3 - (reduced ? 0 : 2 * wave(t, 0.6 + i * 0.1))
      ctx.strokeStyle = i === 1 ? '#ffb04a' : '#ff8a5a'
      ctx.beginPath()
      for (let s = 0; s <= 8; s++) {
        const q = { x: bx + Math.sin(s * 0.9 + sway) * 2, y: by - s * 1.3 }
        if (s) ctx.lineTo(q.x, q.y)
        else ctx.moveTo(q.x, q.y)
      }
      ctx.stroke()
    }
    for (const side of [-1, 1]) {
      const a = reduced ? 0.35 : (t * 0.9 + (side > 0 ? 0.5 : 0)) % 1
      drop(ctx, x + side * (w * 0.38 + a * 9), y - h * 0.72 - Math.sin(a * Math.PI) * 6 + a * 9)
    }
  } else if (m.need === 'coldwet') {
    for (let i = 0; i < 4; i++) {
      const a = reduced ? 0.25 * i : (t * 0.8 + i * 0.27) % 1
      drop(ctx, x + (i - 1.5) * w * 0.24, y - h * 0.62 + a * h * 0.55)
    }
    // Shiver marks on both sides.
    ctx.strokeStyle = '#bfe3ff'
    ctx.lineWidth = 2
    for (const side of [-1, 1]) {
      const bx = x + side * (w * 0.5 + 5)
      ctx.beginPath()
      ctx.moveTo(bx, y - h * 0.75)
      ctx.lineTo(bx + side * 3, y - h * 0.62)
      ctx.lineTo(bx, y - h * 0.5)
      ctx.lineTo(bx + side * 3, y - h * 0.37)
      ctx.stroke()
    }
  } else if (m.need === 'fog') {
    const up = reduced ? 0 : Math.round(wave(t, 0.5) * 1.5)
    label(ctx, '?', x + w * 0.42, y - h + 1 + up, 15, '#e6ecf6')
  } else if (m.need === 'mud') {
    // The mud closes over its feet.
    ctx.globalAlpha = 1
    const r = w * (0.34 + 0.16 * k)
    ctx.fillStyle = '#5c4126'
    ctx.beginPath()
    ctx.ellipse(x, y + 1, r, 5, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#7d5a34'
    ctx.beginPath()
    ctx.ellipse(x, y + 0.5, r * 0.86, 3.4, 0, 0, Math.PI * 2)
    ctx.fill()
    if (!reduced && t % 1.6 < 0.6) for (const side of [-1, 1]) px(ctx, x + side * (r + (t % 1.6) * 8), y - Math.sin(((t % 1.6) / 0.6) * Math.PI) * 6, 2, 2, '#7d5a34')
  } else {
    // Little marks of fright round its head.
    ctx.strokeStyle = '#fff1b8'
    ctx.lineWidth = 2
    ctx.lineCap = 'round'
    const out = reduced ? 2 : 2 + 1.5 * Math.abs(wave(t, 1.4))
    for (const a of [-2.5, -2, -1.14, -0.64]) {
      const r = w * 0.44 + out
      ctx.beginPath()
      ctx.moveTo(x + Math.cos(a) * r, y - h * 0.72 + Math.sin(a) * r * 0.7)
      ctx.lineTo(x + Math.cos(a) * (r + 5), y - h * 0.72 + Math.sin(a) * (r + 5) * 0.7)
      ctx.stroke()
    }
  }
  ctx.restore()
}

/** A small bit that flies up from a kin when the help it needed lands. */
export interface Bit {
  x: number
  y: number
  vx: number
  vy: number
  age: number
  color: string
}
const BIT_COLOR: Record<Need, string> = { hot: '#eef6fa', coldwet: '#ffc766', fog: '#dfe8f2', mud: '#7d5a34', fright: '#ff9fb0' }
/** Six bits that suit the trouble: steam from a hot kin, warm sparks for a cold one, mud flung off a stuck one. */
export const reliefBits = (need: Need, at: Point): Bit[] =>
  Array.from({ length: 7 }, (_, i) => {
    const a = -Math.PI / 2 + (i - 3) * 0.42
    return { x: at.x + (i - 3) * 4, y: at.y - 12, vx: Math.cos(a) * 34, vy: Math.sin(a) * 34, age: 0, color: BIT_COLOR[need] }
  })
export const BIT_LIFE = 0.8
export function paintBits(ctx: Ctx, bits: Bit[]) {
  for (const b of bits) {
    const k = b.age / BIT_LIFE,
      s = Math.round(4 - 2 * k)
    ctx.globalAlpha = Math.max(0, 1 - k)
    px(ctx, b.x + b.vx * b.age, b.y + b.vy * b.age + 26 * b.age * b.age, s, s, b.color)
  }
  ctx.globalAlpha = 1
}

/** An idea being tried in the guided moment: a rock the Sun has warmed, or a patch of full sunshine. */
export function paintIdea(ctx: Ctx, key: string, at: Point, t: number, reduced: boolean) {
  const { x, y } = at
  ctx.save()
  if (key === 'sun') {
    ctx.globalCompositeOperation = 'lighter'
    const g = ctx.createRadialGradient(x, y, 4, x, y, 34)
    g.addColorStop(0, 'rgba(255,226,120,0.6)')
    g.addColorStop(0.7, 'rgba(255,206,90,0.3)')
    g.addColorStop(1, 'rgba(255,200,80,0)')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.ellipse(x, y, 34, 19, 0, 0, Math.PI * 2)
    ctx.fill()
    // Rays that slant down on to it.
    ctx.fillStyle = 'rgba(255,232,150,0.2)'
    for (let i = 0; i < 3; i++) {
      ctx.beginPath()
      ctx.moveTo(x - 6 + i * 14, y - 62)
      ctx.lineTo(x + 2 + i * 14, y - 62)
      ctx.lineTo(x - 14 + i * 14, y + 6)
      ctx.lineTo(x - 24 + i * 14, y + 6)
      ctx.fill()
    }
  } else {
    ctx.fillStyle = 'rgba(20,34,40,0.34)'
    ctx.beginPath()
    ctx.ellipse(x, y + 1, 15, 5, 0, 0, Math.PI * 2)
    ctx.fill()
    const rows: [number, number, number][] = [[-13, -7, 26], [-12, -11, 23], [-9, -15, 18], [-5, -17, 10]]
    for (const [dx, dy, w] of rows) px(ctx, x + dx - 1, y + dy - 1, w + 2, 9, '#3a2f2c')
    for (const [dx, dy, w] of rows) px(ctx, x + dx, y + dy, w, 7, '#a8815c')
    px(ctx, x - 7, y - 14, 10, 3, '#d9ae7c')
    px(ctx, x - 10, y - 10, 4, 2, '#d9ae7c')
    px(ctx, x + 4, y - 5, 7, 3, '#7e5d42')
    ctx.strokeStyle = '#ffb04a'
    ctx.lineWidth = 2
    for (let i = 0; i < 3; i++) {
      ctx.beginPath()
      for (let s = 0; s <= 7; s++) {
        const q = { x: x + (i - 1) * 8 + Math.sin(s + (reduced ? i : t * 5 + i * 2)) * 2, y: y - 20 - s * 1.4 }
        if (s) ctx.lineTo(q.x, q.y)
        else ctx.moveTo(q.x, q.y)
      }
      ctx.stroke()
    }
  }
  ctx.restore()
}
