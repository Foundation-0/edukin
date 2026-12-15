/** Drawing the battle scene on the world canvas, in world coordinates: the ring, the creatures, their health bars. */
import { creature } from '../art/creatures'
import { creatureScale } from '../art/curiosity'
import { nudgePlates, type PlateBox } from './plates'
import type { Scene, Unit } from './scene'
import { stir } from '../stir'

type Ctx = CanvasRenderingContext2D
const TAU = Math.PI * 2

/** A creature picture washed with one colour, kept so a hit flash costs one draw. */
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

/** Battle creatures are drawn this much larger than they stand on the map, so a child sees them well. */
export const BATTLE_SIZE = 1.4
export const spriteOf = (u: Unit) => creature(u.id, u.evolved)
export const sizeOf = (u: Unit) => {
  const art = spriteOf(u),
    s = creatureScale(u.id) * BATTLE_SIZE
  return { w: art.width * s, h: art.height * s, s }
}

/** The dashed ring on the ground. Drawn first among the things standing in the valley. */
export function drawRing(ctx: Ctx, scene: Scene, calm: boolean) {
  if (scene.ring <= 0) return
  const { x, y } = scene.centre,
    r = scene.radius,
    t = scene.t,
    // The ring's light beats with the quick pulse of the battle's music (src/stir).
    pulse = calm ? 0.85 : Math.min(1, 0.74 + 0.14 * Math.sin(t * 2.4) + 0.3 * stir.level('tick'))
  ctx.save()
  ctx.globalAlpha = scene.ring
  // A soft lighter disc, so the ground inside reads as the arena.
  const disc = ctx.createRadialGradient(x, y, r * 0.3, x, y, r)
  disc.addColorStop(0, 'rgba(255,250,220,0.10)')
  disc.addColorStop(1, 'rgba(255,250,220,0.22)')
  ctx.fillStyle = disc
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fill()
  ctx.lineCap = 'round'
  ctx.setLineDash([14, 9])
  ctx.lineDashOffset = calm ? 0 : -t * 10
  ctx.lineWidth = 8
  ctx.strokeStyle = 'rgba(24,34,56,0.45)'
  ctx.beginPath()
  ctx.arc(x, y + 1.5, r, 0, TAU)
  ctx.stroke()
  ctx.lineWidth = 4.4
  ctx.strokeStyle = `rgba(255,246,204,${pulse.toFixed(2)})`
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.stroke()
  ctx.setLineDash([3, 10])
  ctx.lineWidth = 2.4
  ctx.strokeStyle = `rgba(255,246,204,${(pulse * 0.55).toFixed(2)})`
  ctx.beginPath()
  ctx.arc(x, y, r - 11, 0, TAU)
  ctx.stroke()
  ctx.restore()
}

/** One creature standing in the ring, with its shadow and the marker under the selected one. */
export function drawUnit(ctx: Ctx, scene: Scene, u: Unit, calm: boolean) {
  if (u.alpha <= 0.01) return
  const art = spriteOf(u),
    { w, h } = sizeOf(u),
    t = scene.t,
    idle = calm || u.sleep > 0.1 ? 0 : Math.sin(t * 3 + u.phase)
  const sel = u.who === scene.selected
  ctx.save()
  ctx.globalAlpha = u.alpha
  const gx = Math.round(u.x),
    gy = Math.round(u.y)
  // The shadow shrinks as the creature leaves the ground.
  const shrink = 1 / (1 + u.lift / 24)
  ctx.fillStyle = 'rgba(20,34,40,0.34)'
  ctx.beginPath()
  ctx.ellipse(gx, gy, w * 0.42 * shrink, 5.5 * shrink, 0, 0, TAU)
  ctx.fill()
  if (sel) {
    const p = calm ? 0.8 : 0.7 + 0.3 * Math.sin(t * 4)
    ctx.lineWidth = 2.5
    ctx.strokeStyle = `rgba(255,216,108,${p.toFixed(2)})`
    ctx.beginPath()
    ctx.ellipse(gx, gy, w * 0.55, 8, 0, 0, TAU)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.ellipse(gx, gy, w * 0.55 + 3, 10.5, 0, 0, TAU)
    ctx.stroke()
  }
  if (u.glow > 0.01) {
    ctx.globalCompositeOperation = 'lighter'
    const r = h * 0.9,
      grad = ctx.createRadialGradient(gx, gy - h / 2 - u.lift, 2, gx, gy - h / 2 - u.lift, r)
    grad.addColorStop(0, `rgba(255,236,150,${(0.55 * u.glow).toFixed(2)})`)
    grad.addColorStop(1, 'rgba(255,200,90,0)')
    ctx.fillStyle = grad
    ctx.fillRect(gx - r, gy - h / 2 - u.lift - r, r * 2, r * 2)
    ctx.globalCompositeOperation = 'source-over'
  }
  const sy = u.sy * (1 + 0.03 * idle) * (1 - 0.2 * u.sleep),
    sx = u.sx * (1 - 0.01 * idle) * (1 + 0.08 * u.sleep)
  ctx.translate(gx, gy - Math.round(u.lift - (u.sleep > 0 ? 0 : 0)))
  ctx.rotate(u.rot)
  ctx.scale(u.face * sx, sy)
  ctx.imageSmoothingEnabled = false
  ctx.drawImage(art, -Math.round(w / 2), -Math.round(h), Math.round(w), Math.round(h))
  if (u.flash > 0.02) {
    ctx.globalAlpha = Math.min(1, u.flash) * u.alpha
    ctx.drawImage(wash(art, u.id + (u.evolved ? 'e' : ''), '#ffffff'), -Math.round(w / 2), -Math.round(h), Math.round(w), Math.round(h))
  }
  ctx.restore()
}

const barColor = (f: number) => (f > 0.5 ? '#5fd35a' : f > 0.25 ? '#f2c231' : '#ec5a4a')

interface Plate extends PlateBox {
  u: Unit
  name: string
}
const PLATE_H = 26
/** The plates as last drawn, in world units, for tests. */
export const lastPlates: { who: string; x: number; y: number; w: number; h: number }[] = []

/**
 * One compact plate over each creature: its short name, a health bar and the number on the bar. Drawn over the lit
 * scene so it never dims with the evening. Two plates that come close are nudged apart sideways, never overlapped.
 */
export function drawOverlay(ctx: Ctx, scene: Scene, calm: boolean) {
  if (scene.ring <= 0) return
  ctx.save()
  ctx.font = '14px "Jersey 10", monospace'
  const plates: Plate[] = []
  for (const u of scene.units.values()) {
    if (u.alpha <= 0.05 || !u.bar) continue
    const { h } = sizeOf(u),
      name = u.name.replace(/^Wild /, ''),
      w = Math.max(54, Math.ceil(ctx.measureText(name).width) + 12)
    plates.push({ u, x: u.x, y: u.y - u.lift - h * u.sy - 6 - PLATE_H, w, h: PLATE_H, name, depth: u.y })
  }
  nudgePlates(plates)
  lastPlates.length = 0
  for (const p of plates) lastPlates.push({ who: String(p.u.who), x: p.x, y: p.y, w: p.w, h: p.h })
  for (const p of plates) {
    const u = p.u,
      f = Math.max(0, Math.min(1, u.hp / u.max)),
      foe = u.who === 'foe',
      left = Math.round(p.x - p.w / 2),
      top = Math.round(p.y)
    ctx.globalAlpha = u.alpha * Math.min(1, scene.ring * 1.5)
    ctx.fillStyle = '#16203a'
    ctx.fillRect(left, top, p.w, p.h)
    ctx.fillStyle = foe ? '#6a2f3c' : u.who === scene.selected ? '#8a6a1c' : '#2c3a5c'
    ctx.fillRect(left + 2, top + 2, p.w - 4, p.h - 4)
    ctx.textAlign = 'center'
    ctx.fillStyle = '#fff8dd'
    ctx.fillText(p.name, p.x, top + 12)
    const bx = left + 4,
      bw = p.w - 8,
      by = top + 15
    ctx.fillStyle = '#16203a'
    ctx.fillRect(bx - 1, by - 1, bw + 2, 9)
    ctx.fillStyle = '#3a4560'
    ctx.fillRect(bx, by, bw, 7)
    ctx.fillStyle = barColor(f)
    ctx.fillRect(bx, by, Math.round(bw * f), 7)
    ctx.fillStyle = 'rgba(255,255,255,0.35)'
    ctx.fillRect(bx, by, Math.round(bw * f), 2)
    ctx.font = '12px "Jersey 10", monospace'
    ctx.lineWidth = 3
    ctx.strokeStyle = '#16203a'
    const label = `${Math.ceil(u.hp)}/${u.max}`
    ctx.strokeText(label, p.x, by + 6.6)
    ctx.fillStyle = '#ffffff'
    ctx.fillText(label, p.x, by + 6.6)
    ctx.font = '14px "Jersey 10", monospace'
    if (u.who === scene.selected) {
      const bob = calm ? 0 : Math.sin(scene.t * 5) * 1.6,
        ay = top - 12 + bob
      ctx.fillStyle = '#ffd86c'
      ctx.strokeStyle = '#16203a'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(p.x - 7, ay)
      ctx.lineTo(p.x + 7, ay)
      ctx.lineTo(p.x, ay + 9)
      ctx.closePath()
      ctx.stroke()
      ctx.fill()
    }
  }
  ctx.restore()
}
