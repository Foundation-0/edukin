/**
 * Drawing a kin moment on the world canvas, in world units: the ground that reacts (fire, steam, ice, mud, flood...),
 * wind streaks, the ground tell of a wind-up, goal marks (orchard, beds, seedlings), the kin and the small icons over
 * them, pop words. Only draws; nothing here changes the moment.
 */
import { creature } from '../art/creatures'
import { creatureScale } from '../art/curiosity'
import { COLOR } from '../clash/fx'
import type { Element } from '../clash/types'
import { moveEffect } from './moves'
import { paintMood, poseOf, type Mood } from './mood'
import { cellCentre, windToward } from './surfaces'
import { CELL, COLS, ROWS, type Effect, type Moment, type Plan, type Point, type Unit, type Windup } from './types'

type Ctx = CanvasRenderingContext2D
const TAU = Math.PI * 2

/** Cheap repeatable noise in 0..1 for variety between cells. */
export const hash = (a: number, b = 0) => {
  let h = (Math.imul(a + 374761393, 668265263) ^ Math.imul(b + 1274126177, 2246822519)) >>> 0
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

// ---- Icons ----------------------------------------------------------------------------------------------------------

export type IconName = 'flame' | 'drop' | 'bolt' | 'shield' | 'zz' | 'star' | 'arrow' | 'rock' | 'leaf' | 'wave' | 'sun' | 'cloud' | 'heart' | 'wind' | 'cover' | 'bank' | 'eye' | 'pause' | 'come' | 'bold' | 'steady'

export const EFFECT_ICON: Record<Effect, IconName> = {
  ignite: 'flame', drench: 'drop', mist: 'cloud', flood: 'wave', zap: 'bolt', roll: 'rock', vines: 'leaf', gust: 'wind', warm: 'sun', bank: 'bank', cover: 'cover', shade: 'cloud', soothe: 'heart', none: 'star',
}
export const EFFECT_COLOR: Record<Effect, string> = {
  ignite: '#ff8a3a', drench: '#4fb8ff', mist: '#cfe6f0', flood: '#4a90e2', zap: '#ffe14d', roll: '#b08a5a', vines: '#6ccf5c', gust: '#c9a8ff', warm: '#ffb04a', bank: '#b08a5a', cover: '#e6d28a', shade: '#9bb0c8', soothe: '#ff9fb0', none: '#fff1b8',
}
/** A short plain word for what an effect does (the label under a ground tell). */
export const EFFECT_WORD: Record<Effect, string> = {
  ignite: 'Fire', drench: 'Water', mist: 'Mist', flood: 'Flood', zap: 'Zap', roll: 'Rocks', vines: 'Shoots', gust: 'Gust', warm: 'Warmth', bank: 'Earth', cover: 'Cover', shade: 'Shade', soothe: 'Calm', none: '',
}

/** An icon centred on (x, y), about 2 * r across. Simple filled shapes that stay readable at 8 px. */
export function drawIcon(ctx: Ctx, name: IconName, x: number, y: number, r: number, color: string) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(r, r)
  ctx.fillStyle = color
  ctx.strokeStyle = color
  ctx.lineWidth = 0.28
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.beginPath()
  switch (name) {
    case 'flame':
      ctx.moveTo(0, -1)
      ctx.bezierCurveTo(0.9, -0.2, 0.9, 0.9, 0, 1)
      ctx.bezierCurveTo(-0.9, 0.9, -0.8, 0, -0.3, -0.35)
      ctx.bezierCurveTo(-0.3, 0, -0.1, 0.2, 0.05, 0.1)
      ctx.bezierCurveTo(0.2, -0.3, 0, -0.7, 0, -1)
      ctx.fill()
      break
    case 'drop':
      ctx.moveTo(0, -1)
      ctx.bezierCurveTo(0.8, -0.1, 0.8, 0.9, 0, 0.95)
      ctx.bezierCurveTo(-0.8, 0.9, -0.8, -0.1, 0, -1)
      ctx.fill()
      break
    case 'bolt':
      ctx.moveTo(0.35, -1)
      ctx.lineTo(-0.6, 0.1)
      ctx.lineTo(-0.05, 0.1)
      ctx.lineTo(-0.3, 1)
      ctx.lineTo(0.65, -0.2)
      ctx.lineTo(0.1, -0.2)
      ctx.closePath()
      ctx.fill()
      break
    case 'shield':
      ctx.moveTo(-0.8, -0.8)
      ctx.lineTo(0.8, -0.8)
      ctx.lineTo(0.8, 0.1)
      ctx.quadraticCurveTo(0.7, 0.8, 0, 1)
      ctx.quadraticCurveTo(-0.7, 0.8, -0.8, 0.1)
      ctx.closePath()
      ctx.fill()
      break
    case 'zz':
      ctx.lineWidth = 0.34
      for (const [dx, dy, s] of [[-0.35, 0.3, 0.55], [0.3, -0.35, 0.45]]) {
        ctx.moveTo(dx - s / 2, dy - s / 2)
        ctx.lineTo(dx + s / 2, dy - s / 2)
        ctx.lineTo(dx - s / 2, dy + s / 2)
        ctx.lineTo(dx + s / 2, dy + s / 2)
      }
      ctx.stroke()
      break
    case 'star':
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * TAU - Math.PI / 2,
          q = i % 2 ? 0.45 : 1
        ctx.lineTo(Math.cos(a) * q, Math.sin(a) * q)
      }
      ctx.closePath()
      ctx.fill()
      break
    case 'arrow':
      ctx.moveTo(-0.9, -0.3)
      ctx.lineTo(0.1, -0.3)
      ctx.lineTo(0.1, -0.85)
      ctx.lineTo(0.95, 0)
      ctx.lineTo(0.1, 0.85)
      ctx.lineTo(0.1, 0.3)
      ctx.lineTo(-0.9, 0.3)
      ctx.closePath()
      ctx.fill()
      break
    case 'come':
      ctx.arc(0, -0.45, 0.42, 0, TAU)
      ctx.moveTo(-0.8, 0.95)
      ctx.quadraticCurveTo(0, -0.2, 0.8, 0.95)
      ctx.closePath()
      ctx.fill()
      break
    case 'rock':
      ctx.moveTo(-0.9, 0.7)
      ctx.lineTo(-0.7, -0.3)
      ctx.lineTo(-0.1, -0.85)
      ctx.lineTo(0.6, -0.5)
      ctx.lineTo(0.95, 0.7)
      ctx.closePath()
      ctx.fill()
      break
    case 'leaf':
      ctx.moveTo(-0.9, 0.9)
      ctx.quadraticCurveTo(-0.9, -0.9, 0.9, -0.9)
      ctx.quadraticCurveTo(0.9, 0.9, -0.9, 0.9)
      ctx.fill()
      break
    case 'wave':
      ctx.lineWidth = 0.34
      for (const dy of [-0.45, 0.35]) {
        ctx.moveTo(-0.95, dy)
        ctx.bezierCurveTo(-0.5, dy - 0.5, -0.1, dy - 0.5, 0.15, dy)
        ctx.bezierCurveTo(0.4, dy + 0.5, 0.7, dy + 0.5, 0.95, dy)
      }
      ctx.stroke()
      break
    case 'sun':
      ctx.arc(0, 0, 0.5, 0, TAU)
      ctx.fill()
      ctx.beginPath()
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU
        ctx.moveTo(Math.cos(a) * 0.72, Math.sin(a) * 0.72)
        ctx.lineTo(Math.cos(a) * 1, Math.sin(a) * 1)
      }
      ctx.stroke()
      break
    case 'cloud':
      ctx.arc(-0.35, 0.15, 0.5, 0, TAU)
      ctx.arc(0.3, 0.1, 0.6, 0, TAU)
      ctx.arc(-0.05, -0.3, 0.5, 0, TAU)
      ctx.fill()
      break
    case 'heart':
      ctx.moveTo(0, 0.95)
      ctx.bezierCurveTo(-1.3, 0, -0.8, -1, 0, -0.35)
      ctx.bezierCurveTo(0.8, -1, 1.3, 0, 0, 0.95)
      ctx.fill()
      break
    case 'wind':
      ctx.lineWidth = 0.3
      for (const [dy, len] of [[-0.55, 0.9], [0, 1], [0.55, 0.7]]) {
        ctx.moveTo(-0.95, dy)
        ctx.lineTo(-0.95 + len * 1.7, dy)
      }
      ctx.stroke()
      break
    case 'cover':
      ctx.moveTo(-0.95, 0.8)
      ctx.quadraticCurveTo(0, -1.3, 0.95, 0.8)
      ctx.closePath()
      ctx.fill()
      break
    case 'bank':
      ctx.moveTo(-1, 0.7)
      ctx.quadraticCurveTo(0, -1.2, 1, 0.7)
      ctx.closePath()
      ctx.fill()
      break
    case 'eye':
      ctx.moveTo(-1, 0)
      ctx.quadraticCurveTo(0, -1, 1, 0)
      ctx.quadraticCurveTo(0, 1, -1, 0)
      ctx.fill()
      ctx.beginPath()
      ctx.fillStyle = '#16203a'
      ctx.arc(0, 0, 0.38, 0, TAU)
      ctx.fill()
      break
    case 'pause':
      ctx.fillRect(-0.65, -0.8, 0.45, 1.6)
      ctx.fillRect(0.2, -0.8, 0.45, 1.6)
      break
    case 'bold':
      ctx.moveTo(0, -1)
      ctx.lineTo(0.9, 0.1)
      ctx.lineTo(0.35, 0.1)
      ctx.lineTo(0.35, 0.95)
      ctx.lineTo(-0.35, 0.95)
      ctx.lineTo(-0.35, 0.1)
      ctx.lineTo(-0.9, 0.1)
      ctx.closePath()
      ctx.fill()
      break
    case 'steady':
      ctx.fillRect(-0.9, -0.9, 1.8, 0.55)
      ctx.fillRect(-0.9, 0.35, 1.8, 0.55)
      break
  }
  ctx.restore()
}

const iconCache = new Map<string, string>()
/** A small data URL of an icon for the HUD cards. */
export function iconURL(name: IconName, px: number, color: string): string {
  const key = name + px + color
  let u = iconCache.get(key)
  if (!u) {
    const c = document.createElement('canvas')
    c.width = c.height = px * 2
    const x = c.getContext('2d')!
    drawIcon(x, name, px, px, px * 0.8, color)
    u = c.toDataURL()
    iconCache.set(key, u)
  }
  return u
}

/** Icon and colour for what a kin is doing, or null when it is only standing around. */
export function planIcon(u: Unit): { icon: IconName; color: string; word: string } | null {
  if (u.downed) return { icon: 'zz', color: '#aab6cf', word: 'Fainted' }
  if (u.stun > 0) return { icon: 'star', color: '#ffe14d', word: 'Dizzy' }
  const p: Plan = u.plan
  switch (p.kind) {
    case 'work':
    case 'dash':
    case 'attack':
    case 'big':
    case 'signature': {
      const e = p.move !== undefined ? moveEffect(u.species, p.move) : 'none'
      return { icon: EFFECT_ICON[e], color: EFFECT_COLOR[e], word: 'Helping' }
    }
    case 'move':
      return { icon: 'arrow', color: '#fff1b8', word: 'Moving' }
    case 'come':
      return { icon: 'come', color: '#fff1b8', word: 'Coming' }
    case 'guard':
      return { icon: 'shield', color: '#9cc4ff', word: 'Guarding' }
    case 'rest':
      return { icon: 'zz', color: '#cfe6f0', word: 'Resting' }
    case 'focus':
      return { icon: 'star', color: '#ffd86c', word: 'Together' }
    default:
      return null
  }
}

// ---- Ground ---------------------------------------------------------------------------------------------------------

interface GroundEnv {
  t: number
  /** Unit vector the wind blows toward, and its speed in m/s. */
  wind: Point
  windSpeed: number
  reduced: boolean
  view: { x0: number; y0: number; x1: number; y1: number }
}

const ell = (ctx: Ctx, x: number, y: number, rx: number, ry: number) => {
  ctx.beginPath()
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU)
  ctx.fill()
}

function blob(ctx: Ctx, x: number, y: number, r: number, color: string, alpha: number) {
  const g = ctx.createRadialGradient(x, y, r * 0.15, x, y, r)
  g.addColorStop(0, color)
  g.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.globalAlpha = alpha
  ctx.fillStyle = g
  ctx.fillRect(x - r, y - r, r * 2, r * 2)
}

/**
 * Flood water as one smooth shape: every flooded cell is a soft round blob, drawn in three passes (a pale rim, the water,
 * and a deeper middle where the neighbours are wet too), so the edge is round and shallow water at the edge is lighter.
 * The blobs breathe a little with the clock so the edge laps; `t` is 0 when motion is reduced. One fill per pass.
 */
function paintFlood(ctx: Ctx, f: Moment, t: number) {
  const g = f.grid
  const wet: number[] = []
  const isWater = (i: number) => g.ground[i] === 'flood' || g.ground[i] === 'water'
  for (let i = 0; i < COLS * ROWS; i++) if (g.ground[i] === 'flood') wet.push(i)
  if (!wet.length) return
  const deep = wet.filter((i) => {
    const c = i % COLS,
      r = Math.floor(i / COLS)
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++) {
        const cc = c + dx,
          rr = r + dy
        if (cc < 0 || rr < 0 || cc >= COLS || rr >= ROWS) continue
        if (!isWater(rr * COLS + cc)) return false
      }
    return true
  })
  const pass = (cells: number[], radius: number, fill: string) => {
    const path = new Path2D()
    for (const i of cells) {
      const c = i % COLS,
        r = Math.floor(i / COLS),
        x = g.origin.x + c * CELL + CELL / 2 + Math.sin(t * 0.9 + c * 1.3 + r * 0.7) * 1.2,
        y = g.origin.y + r * CELL + CELL / 2 + Math.cos(t * 0.8 + c * 0.6 + r * 1.1) * 1,
        rad = radius * (1 + 0.07 * Math.sin(t * 1.7 + c * 0.9 - r * 1.4))
      path.moveTo(x + rad, y)
      path.arc(x, y, rad, 0, TAU)
    }
    ctx.fillStyle = fill
    ctx.fill(path)
  }
  ctx.save()
  pass(wet, CELL * 0.98, 'rgba(150,212,246,0.26)')
  pass(wet, CELL * 0.8, 'rgba(70,150,222,0.42)')
  if (deep.length) pass(deep, CELL * 0.78, 'rgba(34,98,184,0.3)')
  // A few light ripples, drifting across the deeper water.
  ctx.strokeStyle = 'rgba(224,244,255,0.5)'
  ctx.lineWidth = 1
  ctx.beginPath()
  for (const i of deep) {
    if (hash(i, f.seed + 3) > 0.45) continue
    const x0 = g.origin.x + (i % COLS) * CELL,
      y0 = g.origin.y + Math.floor(i / COLS) * CELL,
      sh = (t * 5 + hash(i, 5) * 16) % 16
    ctx.moveTo(x0 + 2, y0 + sh)
    ctx.quadraticCurveTo(x0 + 6, y0 + sh - 2, x0 + 9, y0 + sh)
    ctx.quadraticCurveTo(x0 + 12, y0 + sh + 2, x0 + 14, y0 + sh)
  }
  ctx.stroke()
  ctx.restore()
}

/** The land: what is on every cell, as soft marks on the ground. Drawn under the creatures. */
export function paintSurfaces(ctx: Ctx, f: Moment, env: GroundEnv) {
  const g = f.grid,
    t = env.reduced ? 0 : env.t,
    fire = f.goal.kind === 'fire'
  ctx.save()
  paintFlood(ctx, f, t)
  for (let i = 0; i < COLS * ROWS; i++) {
    const k = g.ground[i],
      col = i % COLS,
      row = Math.floor(i / COLS),
      x0 = g.origin.x + col * CELL,
      y0 = g.origin.y + row * CELL
    if (x0 > env.view.x1 || y0 > env.view.y1 || x0 + CELL < env.view.x0 || y0 + CELL < env.view.y0) continue
    const cx = x0 + CELL / 2,
      cy = y0 + CELL / 2,
      h = hash(i, f.seed),
      ox = (h - 0.5) * 4,
      oy = (hash(i, 9) - 0.5) * 3
    ctx.globalAlpha = 1
    if (k === 'puddle') {
      ctx.fillStyle = 'rgba(96,170,226,0.42)'
      ell(ctx, cx + ox, cy + oy, 7.5, 4.5)
      const s = 0.5 + 0.5 * Math.sin(t * 2 + h * 9)
      ctx.strokeStyle = `rgba(255,255,255,${(0.25 + 0.4 * s).toFixed(2)})`
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(cx + ox - 4, cy + oy - 1)
      ctx.lineTo(cx + ox + 1, cy + oy - 2)
      ctx.stroke()
    } else if (k === 'wet') {
      ctx.fillStyle = 'rgba(40,70,100,0.2)'
      ell(ctx, cx + ox, cy + oy, 8, 5)
    } else if (k === 'mud') {
      ctx.fillStyle = 'rgba(100,70,40,0.5)'
      ell(ctx, cx + ox * 1.5, cy + oy * 1.6, 8 + hash(i, 5) * 5, 5 + hash(i, 6) * 4)
      if (hash(i, 7) < 0.4) {
        ctx.fillStyle = 'rgba(60,40,22,0.45)'
        ell(ctx, cx + ox * 2, cy + oy * 2 + 1, 3, 1.8)
      }
      ctx.fillStyle = `rgba(255,236,200,${(0.25 + 0.2 * Math.sin(t * 1.6 + h * 7)).toFixed(2)})`
      ell(ctx, cx + ox - 2, cy + oy - 1.5, 1.6, 0.9)
    } else if (k === 'leaves' || k === 'grass') {
      if (fire) {
        // Dry fuel: a warm tint with dry stalks, so a child can see what will burn.
        ctx.fillStyle = k === 'leaves' ? 'rgba(206,140,52,0.34)' : 'rgba(214,190,84,0.3)'
        ell(ctx, cx + ox * 1.6, cy + oy * 2, 5 + hash(i, 5) * 6, 3 + hash(i, 6) * 3.5)
        ctx.strokeStyle = 'rgba(160,110,40,0.55)'
        ctx.lineWidth = 1
        ctx.beginPath()
        for (let n = 0; n < 3; n++) {
          const sx = cx - 4 + n * 4 + ox * 1.6,
            sy = cy + oy * 2
          ctx.moveTo(sx, sy + 3)
          ctx.lineTo(sx + (n - 1) * 1.2, sy - 1 - hash(i, 20 + n) * 3)
        }
        ctx.stroke()
      }
    } else if (k === 'fire') {
      const fl = 0.7 + 0.3 * Math.sin(t * 9 + h * 20)
      ctx.globalCompositeOperation = 'lighter'
      blob(ctx, cx, cy - 2, 17, 'rgba(255,128,40,1)', 0.5 * fl)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = 1
      for (let n = 0; n < 3; n++) {
        const fx = cx - 5 + n * 5 + Math.sin(t * 7 + n * 2 + h * 9) * 1.2,
          ht = 7 + 5 * (0.5 + 0.5 * Math.sin(t * 8 + n * 2.1 + h * 13)),
          base = cy + 4
        ctx.fillStyle = n === 1 ? '#ff7a2a' : '#ff5a22'
        flame(ctx, fx, base, 3.8, ht * 1.25)
        ctx.fillStyle = '#ffc83a'
        flame(ctx, fx, base, 2.5, ht * 0.85)
        ctx.fillStyle = '#fff3a8'
        flame(ctx, fx, base, 1.3, ht * 0.48)
      }
    } else if (k === 'ash') {
      ctx.fillStyle = 'rgba(48,46,50,0.5)'
      ell(ctx, cx + ox * 1.6, cy + oy * 2, 8 + hash(i, 5) * 6, 5.5 + hash(i, 6) * 3.5)
      ctx.fillStyle = 'rgba(200,196,190,0.4)'
      ell(ctx, cx - 3 + ox * 0.2, cy - 1, 1.6, 1)
      ell(ctx, cx + 3, cy + 1.5, 1.2, 0.8)
    } else if (k === 'frost') {
      ctx.fillStyle = 'rgba(226,242,255,0.4)'
      ell(ctx, cx + ox * 1.6, cy + oy * 2, 5 + hash(i, 5) * 6, 3 + hash(i, 6) * 3.5)
      twinkle(ctx, cx + ox, cy + oy - 1, 2.6, 0.5 + 0.5 * Math.sin(t * 2.4 + h * 11), '#ffffff')
    } else if (k === 'ice') {
      ctx.fillStyle = 'rgba(176,222,250,0.62)'
      ell(ctx, cx + ox * 0.3, cy + oy * 0.3, 8.5, 6)
      const s = (t * 0.6 + h) % 1
      ctx.strokeStyle = `rgba(255,255,255,${(0.75 * Math.sin(s * Math.PI)).toFixed(2)})`
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(x0 + 2 + s * 8, y0 + 12)
      ctx.lineTo(x0 + 7 + s * 8, y0 + 4)
      ctx.stroke()
    } else if (k === 'rocks') {
      for (const [dx, dy, r] of [[-3.5, 1.5, 3.6], [3, 2.5, 3], [0.5, -2, 2.6]]) {
        ctx.fillStyle = '#7c7a76'
        ell(ctx, cx + dx, cy + dy, r, r * 0.8)
        ctx.fillStyle = 'rgba(255,255,255,0.3)'
        ell(ctx, cx + dx - r * 0.3, cy + dy - r * 0.3, r * 0.4, r * 0.3)
      }
    } else if (k === 'vines') {
      ctx.strokeStyle = '#3f9a47'
      ctx.lineWidth = 1.6
      ctx.beginPath()
      ctx.moveTo(x0 + 2, y0 + 13)
      ctx.bezierCurveTo(x0 + 3, y0 + 2, x0 + 12, y0 + 13, x0 + 13, y0 + 3)
      ctx.stroke()
      ctx.fillStyle = '#6ccf5c'
      ell(ctx, x0 + 5, y0 + 7, 2.4, 1.4)
      ell(ctx, x0 + 11, y0 + 8, 2.4, 1.4)
    } else if (k === 'bank') {
      ctx.fillStyle = 'rgba(80,56,30,0.5)'
      ell(ctx, cx, cy + 3, 8.5, 3)
      ctx.fillStyle = '#9d794a'
      ctx.beginPath()
      ctx.moveTo(x0 + 1, cy + 3)
      ctx.quadraticCurveTo(cx, cy - 11, x0 + CELL - 1, cy + 3)
      ctx.closePath()
      ctx.fill()
      ctx.fillStyle = 'rgba(255,230,180,0.3)'
      ell(ctx, cx - 2, cy - 1.5, 2.6, 1.2)
    }
    // Charged water or wet ground: little yellow sparks.
    if (g.charge[i] > 0) {
      const a = Math.min(1, g.charge[i] / 2)
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = 0.55 * a
      ctx.fillStyle = 'rgba(255,226,80,0.9)'
      ell(ctx, cx, cy, 9, 6)
      ctx.globalCompositeOperation = 'source-over'
      ctx.globalAlpha = a
      ctx.strokeStyle = '#fff6a8'
      ctx.lineWidth = 1.4
      const s = Math.floor(t * 12 + h * 40) % 3
      ctx.beginPath()
      ctx.moveTo(cx - 6 + s, cy - 2)
      ctx.lineTo(cx - 2, cy + 2)
      ctx.lineTo(cx, cy - 3)
      ctx.lineTo(cx + 4, cy + 2)
      ctx.lineTo(cx + 7 - s, cy - 1)
      ctx.stroke()
    }
  }
  ctx.restore()
}

function flame(ctx: Ctx, x: number, base: number, w: number, h: number) {
  ctx.beginPath()
  ctx.moveTo(x - w, base)
  ctx.quadraticCurveTo(x - w * 1.1, base - h * 0.55, x, base - h)
  ctx.quadraticCurveTo(x + w * 1.1, base - h * 0.55, x + w, base)
  ctx.closePath()
  ctx.fill()
}
function twinkle(ctx: Ctx, x: number, y: number, r: number, a: number, color: string) {
  ctx.globalAlpha = a
  ctx.strokeStyle = color
  ctx.lineWidth = 1
  ctx.beginPath()
  ctx.moveTo(x - r, y)
  ctx.lineTo(x + r, y)
  ctx.moveTo(x, y - r)
  ctx.lineTo(x, y + r)
  ctx.stroke()
  ctx.globalAlpha = 1
}

/** Steam and mist above the ground, drifting with the wind. Drawn over the kin. */
export function paintAir(ctx: Ctx, f: Moment, env: GroundEnv) {
  const g = f.grid,
    t = env.reduced ? 0 : env.t,
    drift = Math.min(14, 3 + env.windSpeed * 2.2)
  ctx.save()
  for (let i = 0; i < COLS * ROWS; i++) {
    const k = g.air[i]
    if (k === 'none') continue
    const c = cellCentre(g, i),
      h = hash(i, 3)
    if (c.x > env.view.x1 + 20 || c.y > env.view.y1 + 20 || c.x < env.view.x0 - 20 || c.y < env.view.y0 - 20) continue
    const fade = Math.min(1, g.airT[i] / 3)
    if (k === 'steam') {
      for (let n = 0; n < 3; n++) {
        const life = (t * 0.45 + h + n / 3) % 1,
          // Rises, and leans the way the wind blows.
          px = c.x + (n - 1) * 4 + env.wind.x * life * drift * 2.2 + Math.sin(t + n + h * 6) * 1.5,
          py = c.y + 3 - life * 18 + env.wind.y * life * drift * 2.2,
          r = 4 + life * 7
        ctx.globalAlpha = 0.5 * Math.sin(Math.PI * life) * fade
        ctx.fillStyle = '#f4faff'
        ctx.beginPath()
        ctx.arc(px, py, r, 0, TAU)
        ctx.fill()
      }
    } else {
      const sway = ((t * 0.15 * drift) % 6) - 3
      ctx.globalAlpha = 0.26 * fade
      ctx.fillStyle = '#e6f0f4'
      ctx.beginPath()
      ctx.ellipse(c.x + env.wind.x * sway * 2 + (h - 0.5) * 6, c.y + env.wind.y * sway * 2, 12, 8, 0, 0, TAU)
      ctx.fill()
    }
  }
  ctx.restore()
}

/** Thin streaks that travel the way the wind blows, so the drift of steam and smoke reads. */
export function paintWind(ctx: Ctx, f: Moment, env: GroundEnv) {
  if (env.windSpeed < 0.8) return
  const g = f.grid,
    w = COLS * CELL,
    h = ROWS * CELL,
    t = env.reduced ? 0.4 : env.t,
    speed = 10 + env.windSpeed * 7,
    len = 7 + env.windSpeed * 1.6
  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineWidth = 1.4
  ctx.strokeStyle = '#ffffff'
  for (let n = 0; n < 16; n++) {
    const life = (t * speed * 0.04 + hash(n, 1)) % 1
    // Lanes are spread across the grid; each streak wraps round along the wind.
    const lane = hash(n, 2) * w,
      along = life * (w + 40) - 20
    // Perpendicular and along components, in the wind's frame.
    const px = g.origin.x + (0.5 + (lane / w - 0.5) * (-env.wind.y) * 0.9) * w + (along - w / 2) * env.wind.x,
      py = g.origin.y + (0.5 + (lane / h - 0.5) * env.wind.x * 0.9) * h + (along - h / 2) * env.wind.y
    ctx.globalAlpha = 0.34 * Math.sin(Math.PI * life)
    ctx.beginPath()
    ctx.moveTo(px, py)
    ctx.lineTo(px + env.wind.x * len, py + env.wind.y * len)
    ctx.stroke()
  }
  ctx.restore()
}

// ---- Tells and marks -------------------------------------------------------------------------------------------------

/** The ground tell of a wind-up: a ring and a glow that fill as the move gets ready, with its plain name. */
/** `named` is how visible the move's name is (0 to 1): only the newest wind-up of a kin shows it, and briefly. */
export function paintWindup(ctx: Ctx, w: Windup, t: number, reduced: boolean, by: Unit | undefined, named = 1) {
  const k = 1 - w.left / w.total,
    col = EFFECT_COLOR[w.effect] ?? COLOR[w.element],
    pulse = reduced ? 0.8 : 0.7 + 0.3 * Math.sin(t * 10)
  ctx.save()
  // A thin dotted line from where it comes from.
  ctx.setLineDash([2, 5])
  ctx.strokeStyle = col
  ctx.globalAlpha = 0.5
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(w.from.x, w.from.y)
  ctx.lineTo(w.to.x, w.to.y)
  ctx.stroke()
  ctx.setLineDash([])
  // The glow where it will land.
  const g = ctx.createRadialGradient(w.to.x, w.to.y, 2, w.to.x, w.to.y, w.radius)
  g.addColorStop(0, hexA(col, 0.15 + 0.5 * k))
  g.addColorStop(1, hexA(col, 0.05 + 0.2 * k))
  ctx.globalAlpha = 1
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(w.to.x, w.to.y, w.radius, w.radius * 0.72, 0, 0, TAU)
  ctx.fill()
  ctx.lineWidth = 2.4
  ctx.strokeStyle = '#16203a'
  ctx.globalAlpha = 0.5
  ctx.beginPath()
  ctx.ellipse(w.to.x, w.to.y + 1, w.radius, w.radius * 0.72, 0, 0, TAU)
  ctx.stroke()
  ctx.lineWidth = 2
  ctx.strokeStyle = col
  ctx.globalAlpha = pulse
  ctx.setLineDash([5, 4])
  ctx.beginPath()
  ctx.ellipse(w.to.x, w.to.y, w.radius, w.radius * 0.72, 0, 0, TAU)
  ctx.stroke()
  ctx.setLineDash([])
  // A shrinking ring inside shows the time left.
  ctx.globalAlpha = 0.9
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.ellipse(w.to.x, w.to.y, w.radius * (1 - k) + 1, (w.radius * (1 - k) + 1) * 0.72, 0, 0, TAU)
  ctx.stroke()
  ctx.restore()
  drawIcon(ctx, EFFECT_ICON[w.effect], w.to.x, w.to.y, 6, '#ffffff')
  if (named > 0.02) {
    ctx.save()
    ctx.globalAlpha = named
    label(ctx, w.name, w.to.x, w.to.y + w.radius * 0.72 + 9, 9, '#fff8dd')
    ctx.restore()
  }
  void by
}

const hexA = (hex: string, a: number) => {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a.toFixed(2)})`
}

/** Small outlined text, centred. */
export function label(ctx: Ctx, text: string, x: number, y: number, size: number, color = '#fff8dd') {
  ctx.save()
  ctx.font = `${size}px "Jersey 10", monospace`
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  ctx.lineWidth = Math.max(2, size * 0.32)
  ctx.strokeStyle = '#16203a'
  ctx.strokeText(text, x, y)
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
  ctx.restore()
}

/** A dashed ring round an area the goal protects (the orchard, the seed beds), with its name. */
export function paintArea(ctx: Ctx, name: string, at: Point, r: number, saved: number, t: number, reduced: boolean, named = true) {
  ctx.save()
  ctx.lineWidth = 3.4
  ctx.strokeStyle = 'rgba(24,34,56,0.6)'
  ctx.setLineDash([9, 6])
  ctx.lineDashOffset = reduced ? 0 : -t * 6
  ctx.beginPath()
  ctx.ellipse(at.x, at.y + 1, r, r * 0.78, 0, 0, TAU)
  ctx.stroke()
  ctx.lineWidth = 2.4
  ctx.strokeStyle = saved > 0.5 ? '#d4ffb8' : '#ffd08a'
  ctx.beginPath()
  ctx.ellipse(at.x, at.y, r, r * 0.78, 0, 0, TAU)
  ctx.stroke()
  ctx.restore()
  if (named) label(ctx, name, at.x, at.y - r * 0.78 - 8, 9, '#e8ffd4')
}

interface Plant {
  at: Point
  temp: number
  cover: number
  spray: number
  hurt: number
  lost: boolean
}
/**
 * A young plant, covering and coat of ice. Half as big again
 * as the plants round it, so it can be seen what the cold does: its leaves droop as it gets colder, and a frozen one
 * hangs brown. The world draws the same plant by day, so the one the child saved is the one that stands there.
 */
export function paintPlant(ctx: Ctx, s: Plant, t: number, reduced: boolean, k = 0) {
  const { x, y } = s.at,
    // 0 stands up well, 1 hangs right down.
    droop = s.lost ? 1 : Math.max(0, Math.min(0.85, s.hurt / 12 + Math.max(0, -s.temp) * 0.08))
  ctx.save()
  ctx.lineCap = 'round'
  ctx.fillStyle = 'rgba(20,24,40,0.5)'
  ell(ctx, x, y + 2, 13, 5)
  ctx.fillStyle = '#7a5230'
  ell(ctx, x, y + 1, 11, 4)
  ctx.fillStyle = '#94683f'
  ell(ctx, x - 1, y, 8, 2.4)
  // The stem bends over, and two leaves hang from it.
  const sway = reduced || s.lost ? 0 : Math.sin(t * 1.6 + k * 2) * 0.7
  const top = { x: x + droop * 9 + sway, y: y - 19 + droop * 8 },
    mid = { x: x + droop * 1, y: y - 16 }
  const stem = (w: number, c: string) => {
    ctx.strokeStyle = c
    ctx.lineWidth = w
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.quadraticCurveTo(mid.x, mid.y, top.x, top.y)
    ctx.stroke()
  }
  stem(5, '#16203a')
  stem(2.6, s.lost ? '#8a6a44' : '#6b9c3a')
  const leaf = (at: Point, side: number, c: string) => {
    ctx.save()
    ctx.translate(at.x, at.y)
    ctx.rotate(side * (-0.45 + droop * 1.7))
    ctx.fillStyle = '#16203a'
    ell(ctx, side * 5.5, 0, 6.8, 3.9)
    ctx.fillStyle = c
    ell(ctx, side * 5.5, 0, 5.6, 2.7)
    ctx.restore()
  }
  const green = s.lost ? ['#9c7a4c', '#7f6038'] : s.temp < -1.5 ? ['#a9c46a', '#8aa656'] : ['#a8e06a', '#7cc653']
  leaf({ x: (x + top.x) / 2, y: (y + top.y) / 2 }, -1, green[1])
  leaf(top, 1, green[0])
  leaf(top, -1, green[1])
  if (s.lost) {
    // White rime on it.
    for (const [dx, dy] of [[-6, 2], [4, 5], [9, 9]]) twinkle(ctx, top.x + dx, top.y + dy, 2, 0.9, '#eaf6ff')
    ctx.restore()
    return
  }
  if (s.spray > 0) {
    ctx.fillStyle = 'rgba(190,232,255,0.5)'
    ell(ctx, (x + top.x) / 2, y - 11, 13, 12)
    ctx.strokeStyle = '#eaf8ff'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.ellipse((x + top.x) / 2, y - 11, 13, 12, 0, 0, TAU)
    ctx.stroke()
    twinkle(ctx, x + 6, y - 18, 3, reduced ? 0.9 : 0.5 + 0.5 * Math.sin(t * 4), '#ffffff')
  }
  if (s.cover > 0) {
    // A little tent of leaves, open enough to see the plant inside.
    const thin = s.cover < 6 && !reduced ? 0.15 * Math.sin(t * 8) : 0
    ctx.fillStyle = `rgba(222,190,110,${(0.6 + thin).toFixed(2)})`
    ctx.strokeStyle = '#6b4a2a'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(x - 15, y + 3)
    ctx.quadraticCurveTo(x - 9, y - 27, x, y - 28)
    ctx.quadraticCurveTo(x + 9, y - 27, x + 15, y + 3)
    ctx.closePath()
    ctx.fill()
    ctx.stroke()
    ctx.strokeStyle = 'rgba(107,74,42,0.6)'
    ctx.lineWidth = 1.2
    for (const dx of [-8, 0, 8]) {
      ctx.beginPath()
      ctx.moveTo(x, y - 27)
      ctx.lineTo(x + dx, y + 2)
      ctx.stroke()
    }
  }
  ctx.restore()
}

/** A young plant with its thermometer beside it, as the moment draws it. */
export function paintSeedling(ctx: Ctx, s: Plant, t: number, reduced: boolean) {
  paintPlant(ctx, s, t, reduced)
  if (s.lost) return
  const { x, y } = s.at
  ctx.save()
  // Thermometer: a bulb and a column; the liquid is blue below zero.
  const tx = x + 21,
    ty = y - 19,
    frac = Math.max(0, Math.min(1, (s.temp + 6) / 12))
  ctx.fillStyle = '#16203a'
  ctx.fillRect(tx - 3, ty - 1, 6, 20)
  ctx.beginPath()
  ctx.arc(tx, ty + 20, 4.6, 0, TAU)
  ctx.fill()
  ctx.fillStyle = '#f4f6fa'
  ctx.fillRect(tx - 1.6, ty, 3.2, 18)
  ctx.fillStyle = s.temp < 0 ? '#4fa8ff' : '#ff6a4a'
  ctx.fillRect(tx - 1.6, ty + 18 - frac * 18, 3.2, frac * 18)
  ctx.beginPath()
  ctx.arc(tx, ty + 20, 3.2, 0, TAU)
  ctx.fill()
  // The freezing line.
  ctx.fillStyle = '#f4f6fa'
  ctx.fillRect(tx + 3, ty + 9, 3, 1)
  ctx.restore()
  label(ctx, `${Math.round(s.temp) || 0}°`, tx, ty - 8, 11, s.temp < 0 ? '#bfe3ff' : '#ffd9a8')
}

// ---- Kin ------------------------------------------------------------------------------------------------------------

const washed = new Map<string, HTMLCanvasElement>()
function wash(art: HTMLCanvasElement, key: string, color: string) {
  const k = key + color
  let c = washed.get(k)
  if (!c) {
    c = document.createElement('canvas')
    c.width = art.width
    c.height = art.height
    const x = c.getContext('2d')!
    x.drawImage(art, 0, 0)
    x.globalCompositeOperation = 'source-atop'
    x.fillStyle = color
    x.fillRect(0, 0, c.width, c.height)
    washed.set(k, c)
  }
  return c
}

/** Kin are drawn this much larger than the map's creatures so a child can see what each one is doing. */
export const KIN_SIZE = 1.25
export const kinSize = (u: Unit, form: boolean = u.evolved) => {
  const a = creature(u.species, form),
    s = creatureScale(u.species) * KIN_SIZE
  return { w: a.width * s, h: a.height * s, s }
}

export interface KinLook {
  x: number
  y: number
  /** 1 faces right, -1 left. */
  face: 1 | -1
  /** Height off the ground (a hop). */
  lift: number
  flash: number
  picked: boolean
  /** 1..3 for the ally keys. */
  n: number
  t: number
  /** The form the player has seen (a kin that evolved but has not been watched keeps its old look). */
  form: boolean
  /** How a kin in trouble feels (see mood.ts). */
  mood?: Mood | null
  /** How far its head is tilted (it wonders), in radians. */
  tilt?: number
  /** Its size and how solid it is, as shares of the usual (it grows as it steps out, and fades as it goes). */
  size?: number
  alpha?: number
}

export function paintKin(ctx: Ctx, u: Unit, k: KinLook, reduced: boolean, castColor: string | null) {
  const art = creature(u.species, k.form),
    full = kinSize(u, k.form),
    w = full.w * (k.size ?? 1),
    h = full.h * (k.size ?? 1),
    pose = k.mood ? poseOf(k.mood, k.t, reduced) : null,
    gx = Math.round(k.x) + (pose?.dx ?? 0),
    gy = Math.round(k.y),
    idle = reduced || pose ? 0 : Math.sin(k.t * 3 + u.key.length),
    solid = k.alpha ?? 1,
    face = pose?.turn ? -k.face : k.face
  if (solid <= 0.01) return
  ctx.save()
  ctx.globalAlpha = solid
  const shrink = 1 / (1 + k.lift / 24)
  ctx.fillStyle = 'rgba(20,34,40,0.34)'
  ctx.beginPath()
  ctx.ellipse(gx, gy, w * 0.4 * shrink, 4.5 * shrink, 0, 0, TAU)
  ctx.fill()
  if (k.picked) {
    ctx.lineWidth = 2
    ctx.strokeStyle = 'rgba(255,216,108,0.95)'
    ctx.beginPath()
    ctx.ellipse(gx, gy, w * 0.52, 7, 0, 0, TAU)
    ctx.stroke()
  }
  if (castColor) {
    const p = reduced ? 0.8 : 0.6 + 0.4 * Math.sin(k.t * 12)
    ctx.globalCompositeOperation = 'lighter'
    const gl = ctx.createRadialGradient(gx, gy - h * 0.5, 2, gx, gy - h * 0.5, h * 0.9)
    gl.addColorStop(0, hexA(castColor, 0.6 * p))
    gl.addColorStop(1, hexA(castColor, 0))
    ctx.fillStyle = gl
    ctx.fillRect(gx - h, gy - h * 1.5, h * 2, h * 2)
    ctx.globalCompositeOperation = 'source-over'
  }
  ctx.globalAlpha = (u.downed ? 0.55 : 1) * solid
  if (pose?.sunk) {
    // Stuck: the ground hides its feet.
    ctx.beginPath()
    ctx.rect(gx - w, gy - h * 2, w * 2, h * 2 + 1)
    ctx.clip()
  }
  ctx.translate(gx, gy - Math.round(k.lift) + Math.round(pose?.sunk ?? 0))
  if (u.downed) ctx.rotate(0.9 * k.face)
  else if (k.tilt) ctx.rotate(k.tilt * k.face)
  ctx.scale(face * (1 - 0.01 * idle) * (pose?.sx ?? 1), (1 + 0.03 * idle) * (pose?.sy ?? 1))
  ctx.imageSmoothingEnabled = false
  // A thin dark outline keeps the kin readable against trees and grass.
  const edge = wash(art, u.species + (k.form ? 'e' : '') + 'o', '#16203a')
  for (const [ox, oy] of [[-1, 0], [1, 0], [0, -1], [0, 1]])
    ctx.drawImage(edge, -Math.round(w / 2) + ox, -Math.round(h) + oy, Math.round(w), Math.round(h))
  ctx.drawImage(art, -Math.round(w / 2), -Math.round(h), Math.round(w), Math.round(h))
  if (k.flash > 0.02) {
    ctx.globalAlpha = Math.min(1, k.flash) * solid
    ctx.drawImage(wash(art, u.species + (k.form ? 'e' : ''), '#ffffff'), -Math.round(w / 2), -Math.round(h), Math.round(w), Math.round(h))
  }
  ctx.restore()
  if (k.mood && solid > 0.5) paintMood(ctx, k.mood, gx, gy - Math.round(k.lift), w, h, k.t, reduced)
}

/** The little round badge over a kin: what it is doing, and its key number. */
export function paintBadge(ctx: Ctx, u: Unit, x: number, y: number, n: number) {
  const p = planIcon(u)
  const bx = x,
    by = y
  if (n > 0) label(ctx, String(n), bx - (p ? 14 : 0), by, 10, '#ffd86c')
  if (!p) return
  ctx.save()
  ctx.fillStyle = 'rgba(22,32,58,0.82)'
  ctx.beginPath()
  ctx.arc(bx, by, 8.5, 0, TAU)
  ctx.fill()
  ctx.lineWidth = 1.4
  ctx.strokeStyle = p.color
  ctx.stroke()
  ctx.restore()
  drawIcon(ctx, p.icon, bx, by, 5.2, p.color)
}

/** The calm bar over the wild kin: warm colours, a heart, no health. */
export function paintCalmBar(ctx: Ctx, x: number, y: number, calm: number) {
  const w = 42,
    h = 7,
    f = Math.max(0, Math.min(1, calm / 100))
  ctx.save()
  ctx.fillStyle = 'rgba(46,24,24,0.85)'
  ctx.beginPath()
  ctx.roundRect(x - w / 2 - 2, y - 2, w + 4, h + 4, 5)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,230,200,0.22)'
  ctx.beginPath()
  ctx.roundRect(x - w / 2, y, w, h, 3.5)
  ctx.fill()
  if (f > 0.02) {
    const g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0)
    g.addColorStop(0, '#ff8f6b')
    g.addColorStop(0.6, '#ffc766')
    g.addColorStop(1, '#ffe9a0')
    ctx.fillStyle = g
    ctx.beginPath()
    ctx.roundRect(x - w / 2, y, Math.max(5, w * f), h, 3.5)
    ctx.fill()
  }
  ctx.restore()
  drawIcon(ctx, 'heart', x - w / 2 - 8, y + h / 2, 5.2, '#ff9fa8')
}

// ---- Pop words ------------------------------------------------------------------------------------------------------

export interface Pop {
  text: string
  x: number
  y: number
  color: string
  age: number
  life: number
  size: number
}

/** Where a pop word is drawn this frame: its rise and pop scale applied, and the box it covers. */
interface PopPlace {
  p: Pop
  font: string
  x: number
  y: number
  w: number
  h: number
}

const popFont = (p: Pop, scale: number) => `${Math.round(p.size * scale)}px "Jersey 10", monospace`

/**
 * Draws the live pop words so that no two overlap and none leaves the screen. Older words keep their place; a newer
 * word that would land on one waits below it (or above it when there is no room below), and every word is pulled
 * inside the view by `margin` world pixels, however near the edge it happens. They stay as big as they were made.
 */
export function paintPops(ctx: Ctx, pops: Pop[], reduced: boolean, view: { x0: number; x1: number; y0: number; y1: number }, margin = 8, avoid: { x: number; y: number; w: number; h: number }[] = []) {
  const placed: PopPlace[] = avoid.map((a) => ({ p: null as unknown as Pop, font: '', ...a }))
  ctx.save()
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.lineJoin = 'round'
  for (const p of [...pops].filter((q) => q.age >= 0).sort((a, b) => b.age - a.age)) {
    const u = p.age / p.life,
      scale = reduced ? 1 : 1 + 0.3 * Math.max(0, 1 - u * 6),
      font = popFont(p, scale)
    ctx.font = font
    const w = ctx.measureText(p.text).width + 8,
      h = p.size * 1.15 * scale
    const rise = reduced ? 8 : 6 + 22 * (1 - (1 - Math.min(1, u * 1.4)) ** 2)
    const x = Math.min(view.x1 - margin - w / 2, Math.max(view.x0 + margin + w / 2, p.x))
    let y = p.y - rise
    const clash = (yy: number) => placed.find((o) => Math.abs(o.x - x) < (o.w + w) / 2 && Math.abs(o.y - yy) < (o.h + h) / 2)
    for (let i = 0; i < 8; i++) {
      const o = clash(y)
      if (!o) break
      y = o.y + (o.h + h) / 2 + 1 // under the older word
    }
    y = Math.min(view.y1 - margin - h / 2, Math.max(view.y0 + margin + h / 2, y))
    placed.push({ p, font, x, y, w, h })
  }
  for (const { p, font, x, y } of placed) {
    if (!p) continue
    const u = p.age / p.life
    ctx.globalAlpha = Math.min(1, u * 10) * Math.min(1, (1 - u) * 3)
    ctx.font = font
    ctx.lineWidth = Math.max(4, p.size * 0.3)
    ctx.strokeStyle = '#16203a'
    ctx.strokeText(p.text, x, y)
    ctx.fillStyle = '#fff8dd'
    ctx.fillText(p.text, x, y)
    ctx.globalAlpha *= 0.4
    ctx.fillStyle = p.color
    ctx.fillText(p.text, x, y)
  }
  ctx.restore()
}

export const elementColor = (e: Element) => COLOR[e]
