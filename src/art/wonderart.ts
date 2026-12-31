/**
 * A sketch of each valley wonder, as if the child had drawn it on a postcard: brown pencil on cream paper with a few
 * crayon colours, the same size and hand as the first-time sketches in art/play.ts. The colours are the true ones where
 * they matter: a rainbow has red on the outside, and a glow-worm's light is green.
 */
import type { WonderId } from '../curiosity/types'
import { painter, sheet } from './pixel'

const SIZE = 24
const made = new Map<WonderId, HTMLCanvasElement>()
const ink = '#6a4b2f',
  soft = '#a88b63',
  green = '#5f9a4a',
  leaf = '#9fd27a',
  blue = '#6fa8c8',
  pale = '#bfe0f2',
  night = '#33406b',
  gold = '#f0b530',
  white = '#ffffff'

type Pen = ReturnType<typeof painter>
const bowl = (x: number, r: number) => Math.round(Math.sqrt(Math.max(0, r * r - x * x)))

const draw: Record<WonderId, (p: Pen) => void> = {
  rainbow: ({ box, oval }) => {
    box(1, 1, 22, 22, '#dcecf4')
    // Red outside, violet inside.
    const bands = ['#e8443f', '#f08a2c', '#f4cf3c', '#6db84e', '#4a8fd0', '#8a62b8']
    bands.forEach((c, i) => {
      const r = 10 - i
      for (let x = -r; x <= r; x++) box(12 + x, 18 - bowl(x, r), 1, bowl(x, r), c)
    })
    for (let x = -4; x <= 4; x++) box(12 + x, 18 - bowl(x, 4), 1, bowl(x, 4), '#dcecf4')
    oval(5, 20, 5, 3, green)
    oval(17, 21, 8, 4, leaf)
    box(1, 20, 22, 3, green)
  },
  'river-mist': ({ box, line }) => {
    box(1, 1, 22, 9, '#f6d9b8')
    box(1, 14, 22, 9, blue)
    line(3, 13, 3, 5, ink)
    line(5, 13, 5, 7, green, 2)
    line(20, 13, 20, 6, green, 2)
    for (const [x, y, w] of [[2, 10, 13], [8, 12, 14], [1, 14, 12], [11, 16, 11]] as const) {
      box(x, y, w, 2, white)
      box(x + 1, y + 2, w - 3, 1, pale)
    }
    box(3, 20, 5, 1, pale)
    box(13, 21, 6, 1, pale)
  },
  'dew-webs': ({ box, line }) => {
    line(3, 21, 3, 2, green, 2)
    line(21, 21, 21, 3, green, 2)
    for (const [x, y] of [[4, 3], [20, 4], [4, 20], [20, 20], [12, 2], [12, 21]] as const) line(12, 12, x, y, soft)
    for (const r of [4, 8]) {
      line(12 - r, 12, 12, 12 - r, soft)
      line(12, 12 - r, 12 + r, 12, soft)
      line(12 + r, 12, 12, 12 + r, soft)
      line(12, 12 + r, 12 - r, 12, soft)
    }
    for (const [x, y] of [[8, 12], [12, 8], [16, 12], [12, 16], [4, 12], [12, 4], [20, 12], [12, 20], [8, 8], [16, 8], [16, 16], [8, 16]] as const) {
      box(x - 1, y - 1, 2, 2, blue)
      box(x - 1, y - 1, 1, 1, white)
    }
  },
  'hoar-frost': ({ box, line }) => {
    box(1, 1, 22, 22, '#dfeaf4')
    for (const [x, y, h] of [[7, 21, 15], [16, 22, 12]] as const) {
      line(x, y, x, y - h, green)
      for (let i = 2; i < h; i += 3) {
        line(x, y - i, x - 3, y - i - 3, white)
        line(x, y - i, x + 3, y - i - 3, white)
        box(x - 4, y - i - 4, 1, 1, blue)
        box(x + 4, y - i - 4, 1, 1, blue)
      }
    }
    box(1, 21, 22, 2, white)
  },
  'meteor-shower': ({ box, line }) => {
    box(1, 1, 22, 22, night)
    for (const [x, y] of [[4, 5], [18, 3], [21, 12], [3, 14], [12, 17]] as const) box(x, y, 1, 1, white)
    for (const [x, y, n] of [[15, 6, 8], [9, 11, 6], [20, 15, 5]] as const) {
      line(x, y, x - n, y + n, '#8f9fd0')
      line(x - n + 2, y + n - 2, x - n, y + n, '#ffe9a6')
      box(x - n - 1, y + n - 1, 2, 2, white)
    }
    box(1, 21, 22, 2, '#1f2a4a')
  },
  'moon-halo': ({ box, oval }) => {
    box(1, 1, 22, 22, night)
    oval(12, 11, 9, 9, '#c9d3ee')
    oval(12, 11, 7, 7, '#3e4c7c')
    oval(12, 11, 3, 3, '#fff4cf')
    box(13, 10, 1, 1, '#e0cf98')
    box(10, 12, 2, 1, '#e0cf98')
    box(2, 18, 9, 1, '#6d7bab')
    box(11, 20, 11, 1, '#6d7bab')
    box(15, 3, 7, 1, '#6d7bab')
  },
  'fairy-ring': ({ box }) => {
    box(1, 1, 22, 22, leaf)
    for (const [x, y] of [[12, 4], [17, 6], [20, 11], [17, 16], [12, 18], [7, 16], [4, 11], [7, 6]] as const) {
      box(x, y + 2, 1, 2, white)
      box(x - 2, y, 5, 2, ink)
      box(x - 1, y - 1, 3, 2, '#d79a55')
    }
    for (const [x, y] of [[11, 10], [14, 12], [9, 13]] as const) box(x, y, 1, 2, green)
  },
  frogspawn: ({ box, oval, line }) => {
    box(1, 1, 22, 22, blue)
    line(20, 22, 20, 4, green, 2)
    line(3, 22, 3, 9, green)
    for (const [x, y] of [[7, 8], [12, 7], [16, 10], [9, 12], [14, 14], [7, 16], [11, 17]] as const) {
      oval(x, y, 3, 3, pale)
      oval(x, y, 2, 2, '#e6f5fb')
      box(x, y, 2, 2, ink)
    }
  },
  'dawn-chorus': ({ box, oval, line, shape }) => {
    box(1, 1, 22, 22, '#f8d8b0')
    oval(5, 20, 5, 5, gold)
    box(1, 20, 22, 3, green)
    line(8, 17, 22, 14, ink, 2)
    oval(14, 11, 4, 3, soft)
    oval(12, 8, 3, 3, ink)
    oval(14, 12, 2, 2, '#e07a4a')
    box(11, 7, 1, 1, white)
    shape(gold, 9, 7, 6, 6, 9, 8)
    shape(gold, 9, 9, 6, 11, 9, 10)
    line(18, 11, 22, 8, ink, 2)
    line(3, 3, 3, 7, ink)
    box(2, 7, 2, 2, ink)
    line(3, 3, 6, 4, ink)
    line(19, 2, 19, 5, ink)
    box(18, 5, 2, 2, ink)
  },
  'glow-worms': ({ box, oval, line }) => {
    box(1, 1, 22, 22, night)
    for (const [x, h] of [[3, 9], [6, 14], [10, 8], [15, 15], [18, 9], [21, 12]] as const) line(x, 22, x + 1, 22 - h, '#3f6d4c')
    for (const [x, y] of [[7, 11], [16, 8], [11, 17]] as const) {
      oval(x, y, 3, 3, '#4d7d3e')
      oval(x, y, 2, 2, '#8fd13f')
      box(x, y, 1, 1, '#eaffb0')
    }
    box(5, 4, 1, 1, white)
    box(20, 3, 1, 1, white)
  },
  swallows: ({ box, line }) => {
    box(1, 1, 22, 22, '#dcecf4')
    const bird = (x: number, y: number) => {
      // Long curved wings, a red throat and the two tail streamers.
      line(x, y, x - 6, y - 3, '#2f4a7c', 2)
      line(x, y, x + 5, y - 4, '#2f4a7c', 2)
      box(x - 1, y - 1, 3, 3, '#2f4a7c')
      box(x - 2, y, 1, 1, '#d0483a')
      line(x + 1, y + 1, x + 4, y + 4, '#2f4a7c')
      line(x + 1, y + 1, x + 1, y + 5, '#2f4a7c')
    }
    bird(9, 7)
    bird(17, 13)
    box(1, 20, 22, 3, green)
    for (const x of [4, 8, 13, 19]) box(x, 19, 1, 1, gold)
  },
  bluebells: ({ box, line }) => {
    line(4, 21, 4, 1, ink, 2)
    line(21, 21, 21, 1, ink, 2)
    box(1, 20, 22, 3, green)
    for (const [x, y] of [[9, 20], [15, 21]] as const) {
      line(x, y, x, y - 13, green)
      line(x, y - 13, x + 3, y - 14, green)
      for (let i = 0; i < 4; i++) {
        box(x + (i % 2 ? 1 : 2), y - 14 + i * 3, 2, 2, '#5560c0')
        box(x + (i % 2 ? 1 : 2), y - 12 + i * 3, 3, 1, '#7f88dc')
      }
    }
    for (const x of [6, 12, 18]) box(x, 19, 2, 2, '#6a74cc')
  },
  'mayfly-swarm': ({ box, line }) => {
    box(1, 1, 22, 14, '#f8d8b0')
    box(1, 15, 22, 8, blue)
    box(3, 18, 6, 1, pale)
    box(13, 20, 7, 1, pale)
    for (const [x, y] of [[6, 7], [13, 4], [18, 9], [11, 12]] as const) {
      // Upright wings, a thin body and long tail threads.
      line(x, y, x - 2, y - 4, white, 2)
      line(x, y, x + 1, y - 4, white)
      line(x - 1, y, x + 2, y + 1, ink)
      line(x + 2, y + 1, x + 5, y + 3, soft)
      line(x + 2, y + 1, x + 5, y, soft)
    }
  },
}

export function wonderArt(id: WonderId): HTMLCanvasElement {
  const hit = made.get(id)
  if (hit) return hit
  const ctx = sheet(SIZE, SIZE),
    pen = painter(ctx)
  pen.box(0, 0, SIZE, SIZE, '#d9c79c')
  pen.box(1, 1, SIZE - 2, SIZE - 2, '#f7edd3')
  draw[id](pen)
  // The paper's edge goes on last, so no drawing spills over it.
  pen.box(0, 0, SIZE, 1, '#d9c79c')
  pen.box(0, SIZE - 1, SIZE, 1, '#d9c79c')
  pen.box(0, 0, 1, SIZE, '#d9c79c')
  pen.box(SIZE - 1, 0, 1, SIZE, '#d9c79c')
  made.set(id, ctx.canvas)
  return ctx.canvas
}
