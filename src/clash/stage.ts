/** Drawing the battle scene on the world canvas, in world coordinates: the ring, the creatures, their health bars. */
import { creature } from '../art/creatures'
import { creatureScale } from '../art/curiosity'
import type { Scene, Unit } from './scene'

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

export const spriteOf = (u: Unit) => creature(u.id, u.evolved)
export const sizeOf = (u: Unit) => {
  const art = spriteOf(u),
    s = creatureScale(u.id) * 1.15
  return { w: art.width * s, h: art.height * s, s }
}

/** The dashed ring on the ground. Drawn first among the things standing in the valley. */
export function drawRing(ctx: Ctx, scene: Scene, calm: boolean) {
  if (scene.ring <= 0) return
  const { x, y } = scene.centre,
    r = scene.radius,
    t = scene.t,
    pulse = calm ? 0.7 : 0.62 + 0.28 * Math.sin(t * 2.4)
  ctx.save()
  ctx.globalAlpha = scene.ring
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.fillStyle = 'rgba(255,255,255,0.07)'
  ctx.fill()
  ctx.lineCap = 'round'
  ctx.lineWidth = 3
  ctx.strokeStyle = 'rgba(30,40,60,0.35)'
  ctx.setLineDash([9, 7])
  ctx.lineDashOffset = calm ? 0 : -t * 9
  ctx.beginPath()
  ctx.arc(x, y + 1, r, 0, TAU)
  ctx.stroke()
  ctx.lineWidth = 2.4
  ctx.strokeStyle = `rgba(255,248,214,${pulse.toFixed(2)})`
  ctx.beginPath()
  ctx.arc(x, y, r, 0, TAU)
  ctx.stroke()
  ctx.setLineDash([2, 8])
  ctx.lineWidth = 1.5
  ctx.strokeStyle = `rgba(255,248,214,${(pulse * 0.5).toFixed(2)})`
  ctx.beginPath()
  ctx.arc(x, y, r - 7, 0, TAU)
  ctx.stroke()
  ctx.restore()
}

/** One creature standing in the ring, with its shadow and the marker under the selected one. */
export function drawUnit(ctx: Ctx, scene: Scene, u: Unit, calm: boolean, ghost = false) {
  if (u.alpha <= 0.01) return
  const art = spriteOf(u),
    { w, h } = sizeOf(u),
    t = scene.t,
    idle = calm || u.sleep > 0.1 ? 0 : Math.sin(t * 3 + u.phase)
  const sel = u.who === scene.selected
  ctx.save()
  ctx.globalAlpha = u.alpha * (ghost ? 0.5 : 1)
  const gx = Math.round(u.x),
    gy = Math.round(u.y)
  // The shadow shrinks as the creature leaves the ground.
  const shrink = 1 / (1 + u.lift / 24)
  if (!ghost) {
  ctx.fillStyle = 'rgba(20,34,40,0.34)'
  ctx.beginPath()
  ctx.ellipse(gx, gy, (w * 0.42) * shrink, 4.2 * shrink, 0, 0, TAU)
  ctx.fill()
  }
  if (sel && !ghost) {
    const p = calm ? 0.8 : 0.7 + 0.3 * Math.sin(t * 4)
    ctx.lineWidth = 2.5
    ctx.strokeStyle = `rgba(255,216,108,${p.toFixed(2)})`
    ctx.beginPath()
    ctx.ellipse(gx, gy, w * 0.55, 6.5, 0, 0, TAU)
    ctx.stroke()
    ctx.strokeStyle = 'rgba(255,255,255,0.45)'
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.ellipse(gx, gy, w * 0.55 + 3, 8.5, 0, 0, TAU)
    ctx.stroke()
  }
  if (u.glow > 0.01 && !ghost) {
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

/** Health bars and the selection marker, over the lit scene so they never dim with the evening. */
export function drawOverlay(ctx: Ctx, scene: Scene, calm: boolean) {
  if (scene.ring <= 0) return
  const sorted = [...scene.units.values()].sort((a, b) => a.y - b.y)
  for (const u of sorted) {
    if (u.alpha <= 0.05 || !u.bar) continue
    const { h } = sizeOf(u),
      w = 44,
      bx = Math.round(u.x - w / 2),
      by = Math.round(u.y - u.lift - h * u.sy - 17),
      f = Math.max(0, Math.min(1, u.hp / u.max))
    ctx.save()
    ctx.globalAlpha = u.alpha * Math.min(1, scene.ring * 1.5)
    ctx.fillStyle = '#16203a'
    ctx.fillRect(bx - 2, by - 2, w + 4, 11)
    ctx.fillStyle = '#3a4560'
    ctx.fillRect(bx, by, w, 7)
    ctx.fillStyle = barColor(f)
    ctx.fillRect(bx, by, Math.round(w * f), 7)
    ctx.fillStyle = 'rgba(255,255,255,0.35)'
    ctx.fillRect(bx, by, Math.round(w * f), 2)
    ctx.font = '14px "Jersey 10", monospace'
    ctx.textAlign = 'center'
    ctx.lineWidth = 3
    ctx.strokeStyle = '#16203a'
    const label = u.who === 'foe' ? u.name : `${Math.ceil(u.hp)}/${u.max}`
    ctx.strokeText(label, u.x, by - 4)
    ctx.fillStyle = '#fff8dd'
    ctx.fillText(label, u.x, by - 4)
    if (u.who === scene.selected) {
      const bob = calm ? 0 : Math.sin(scene.t * 5) * 1.6,
        ay = by - 20 + bob
      ctx.fillStyle = '#ffd86c'
      ctx.strokeStyle = '#16203a'
      ctx.lineWidth = 2
      ctx.beginPath()
      ctx.moveTo(u.x - 6, ay)
      ctx.lineTo(u.x + 6, ay)
      ctx.lineTo(u.x, ay + 8)
      ctx.closePath()
      ctx.stroke()
      ctx.fill()
    }
    ctx.restore()
  }
}
