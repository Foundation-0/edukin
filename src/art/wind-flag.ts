/**
 * The small flags of the valley as the alpha shows them: cloth on a pole that streams the way the wind goes, droops in
 * light air and hangs in a calm. Seen from the side, so a flag that flies toward or away from the viewer looks short.
 */
import type { Ctx } from './pixel'

export interface Wind {
  /** Metres a second. */
  windSpeed: number
  /** The compass bearing it comes from, in degrees. */
  windFrom: number
}
/** Below this a cloth this size only hangs, and from this it stands straight out. */
export const HANGS = 0.8
const STREAMS = 6

const WAYS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west']
/** What a flag shows about the wind right now, in one line. */
export function flagSays(w: Wind): string {
  if (w.windSpeed < HANGS) return 'The flag hangs straight down. There is hardly any wind.'
  const way = WAYS[Math.round(((w.windFrom + 180) % 360) / 45) % 8]
  return w.windSpeed < 3 ? `The flag lifts and falls. A light wind is going ${way}.` : `The flag flies ${way}. That is the way the wind is going.`
}

/** The cloth as a row of columns from the pole out: where each hangs, and whether it is the lit side of a fold. */
export function cloth(w: Wind, t: number, still: boolean): { dx: number; dy: number; lit: boolean }[] {
  const to = ((w.windFrom + 180) * Math.PI) / 180,
    pull = Math.min(1, Math.max(0, (w.windSpeed - HANGS) / (STREAMS - HANGS))),
    // How far out it stands: hardly at all in a calm, flat out in a fresh wind.
    out = 0.16 + 0.84 * Math.sqrt(pull),
    side = Math.sin(to),
    away = -Math.cos(to)
  const cols = 16
  return Array.from({ length: cols }, (_, i) => {
    const k = i / (cols - 1),
      wave = still ? Math.sin(k * 7) : Math.sin(k * 7 - t * (3 + w.windSpeed))
    return {
      dx: side * out * i,
      // It sags by what the wind does not hold up, and what flies toward the viewer comes down the screen.
      dy: (1 - out) * i * 0.95 + away * out * i * 0.45 + wave * k * (0.7 + pull * 1.3),
      lit: wave > 0,
    }
  })
}

/** Whether the pole or the cloth is drawn at (dx, dy) from the foot of the pole, give or take `give`. */
export function onWindFlag(dx: number, dy: number, w: Wind, t: number, still: boolean, give = 2): boolean {
  if (dx >= -1 - give && dx <= 2 + give && dy >= -33 - give && dy <= give) return true
  return cloth(w, t, still).some((c) => dx >= c.dx - give && dx <= c.dx + 2 + give && dy >= -30 + c.dy - give && dy <= -19 + c.dy + give)
}

export function drawWindFlag(ctx: Ctx, x: number, y: number, w: Wind, t: number, still: boolean) {
  const px = (dx: number, dy: number, bw: number, bh: number, c: string) => {
    ctx.fillStyle = c
    ctx.fillRect(Math.round(x + dx), Math.round(y + dy), bw, bh)
  }
  ctx.fillStyle = 'rgba(22,70,62,0.4)'
  ctx.beginPath()
  ctx.ellipse(x, y, 7, 2.4, 0, 0, Math.PI * 2)
  ctx.fill()
  const all = cloth(w, t, still)
  // Flying away from the viewer it is behind the pole, else in front.
  const behind = all[all.length - 1].dy < 0
  const flag = () => {
    for (const c of all) px(c.dx, -30 + c.dy, 2, 11, '#382940')
    for (const c of all) {
      px(c.dx, -29 + c.dy, 1, 9, c.lit ? '#f0694a' : '#d94a34')
      px(c.dx, -26 + c.dy, 1, 3, c.lit ? '#fff0c3' : '#ecd49a')
    }
  }
  if (behind) flag()
  px(-1, -31, 3, 31, '#382940')
  px(0, -30, 1, 29, '#d99a5c')
  px(-1, -33, 3, 3, '#ffc84b')
  if (!behind) flag()
}
