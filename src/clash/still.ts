/**
 * A still picture of a Together move, for the discovery card and the field book: the companions that made it on the
 * left and the move itself on the right, drawn with the same code as the battle animation at the moment it looks
 * fullest, then shrunk to pixel-art size. Browser only: in node it returns null and callers fall back to colours.
 */
import type { Id } from '../game'
import { creature } from '../art/creatures'
import { creatureScale } from '../art/curiosity'
import { drawCombo, type FxEnv } from './fx'
import type { Element } from './types'

/** A companion of each element, for entries that do not know who made the move. */
export const ELEMENT_COMPANION: Record<Element, Id> = {
  leaf: 'pip',
  fire: 'ember',
  water: 'dew',
  spark: 'volt',
  earth: 'stone',
  sky: 'luna',
}

const W = 170,
  H = 85
const NIGHT = new Set(['frost', 'moon-tide'])
/** How far into its animation each move looks its best (0..1 of the event). */
const BEST: Record<string, number> = { rainbow: 0.82, steam: 0.66, mudslide: 0.72, 'storm-spark': 0.62, 'seed-gale': 0.72, lodestone: 0.68, 'moon-tide': 0.8, frost: 0.86, thunderhead: 0.82, bloom: 0.88, 'team-up': 0.7 }
const cache = new Map<string, string>()

export function comboStill(id: string, actors: Id[]): string | null {
  if (typeof document === 'undefined') return null
  const key = id + '|' + actors.join(',')
  const hit = cache.get(key)
  if (hit) return hit
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.imageSmoothingEnabled = false
  // Sky and meadow.
  const night = NIGHT.has(id)
  const sky = ctx.createLinearGradient(0, 0, 0, H * 0.7)
  sky.addColorStop(0, night ? '#17264a' : '#7cc4ff')
  sky.addColorStop(1, night ? '#2e4678' : '#d6f0ff')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, W, H)
  ctx.fillStyle = night ? '#24402f' : '#6fbf55'
  ctx.fillRect(0, 62, W, H - 62)
  ctx.fillStyle = night ? '#1b3324' : '#5aa845'
  for (let x = 0; x < W; x += 9) ctx.fillRect(x + ((x * 7) % 5), 64 + ((x * 3) % 17), 3, 2)
  if (night)
    for (let i = 0; i < 14; i++) {
      ctx.fillStyle = '#fff6c8'
      ctx.fillRect((i * 37) % W, (i * 53) % 40, 1, 1)
    }
  // The companions, in a loose arc on the left, each as big as its art allows (whole pixels only).
  const from: { x: number; y: number }[] = []
  actors.forEach((a, i) => {
    const art = creature(a)
    const k = Math.max(1, Math.floor(34 / Math.max(art.width, art.height) / creatureScale(a)))
    const w = Math.round(art.width * creatureScale(a) * k),
      h = Math.round(art.height * creatureScale(a) * k)
    const x = 22 + i * 30 + (actors.length === 2 ? 8 : 0),
      y = 70 + (i === 1 ? -8 : 2)
    ctx.fillStyle = 'rgba(20,34,40,0.3)'
    ctx.beginPath()
    ctx.ellipse(x, y, w * 0.4, 2.4, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.drawImage(art, Math.round(x - w / 2), y - h, w, h)
    from.push({ x, y })
  })
  // The move, drawn at half size so it keeps the proportions it has in the valley.
  const env: FxEnv = {
    sun: { x: -0.6, y: -0.5 },
    sunUp: true,
    wind: { x: 1, y: 0.1 },
    windSpeed: 4,
    stormy: false,
    wet: false,
    night,
    downhill: () => ({ x: 1, y: 0.2 }),
    reduced: false,
    light: [1, 1, 1],
    view: { x0: 0, y0: 0, x1: W * 2, y1: H * 2 },
  }
  ctx.save()
  ctx.scale(0.5, 0.5)
  drawCombo(
    ctx,
    { kind: 'combo', id, actors, from: from.map((f) => ({ x: f.x * 2, y: f.y * 2 })), to: { x: 236, y: 146 }, damage: 0, found: false },
    BEST[id] ?? 0.75,
    env,
    7,
  )
  ctx.restore()
  const url = canvas.toDataURL('image/png')
  cache.set(key, url)
  return url
}
