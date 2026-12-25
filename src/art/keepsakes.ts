/**
 * Small pictures of things that are found and kept: a fir cone that opens in dry air and shuts in damp air, a boat of
 * bark that came down the river, the marks somebody left in the sand, the rain barrel by the cottage wall, and the
 * pencil sketches of the days with a friend.
 */
import { looseArt } from './loose'
import { painter, sheet, type Ctx } from './pixel'

type Pen = ReturnType<typeof painter>

const made = new Map<string, HTMLCanvasElement>()
function cached(key: string, w: number, h: number, paint: (p: Pen, ctx: Ctx) => void) {
  let art = made.get(key)
  if (!art) {
    const ctx = sheet(w, h)
    paint(painter(ctx), ctx)
    made.set(key, (art = ctx.canvas))
  }
  return art
}

const EDGE = '#33262b',
  INK = '#292333'

// ---------- Things to pick up ----------

/** The same square as every loose thing (`looseArt`), with the middle of the thing in the middle, so it can be turned. */
export const KEEP = 19
export const KEEP_MID = 9

/**
 * A fir cone, 0 shut in damp air, 1 half open, 2 wide open in dry air. Its scales bend by themselves: the outer side of
 * each swells more than the inner when it is wet. Half open is the cone the valley has always had.
 */
export function coneArt(open: 0 | 1 | 2): HTMLCanvasElement {
  if (open === 1) return looseArt('cone', 0)
  return cached('cone:' + open, KEEP, KEEP, ({ box, oval }) => {
    if (open === 0) {
      // Every scale lies flat on the next: slim, smooth and darker, for it is damp too.
      oval(9, 10, 3, 5, EDGE)
      box(8, 3, 3, 3, EDGE)
      oval(9, 10, 2, 4, '#744430')
      box(9, 4, 1, 2, '#744430')
      for (let r = 0; r < 4; r++) {
        const y = 7 + r * 2,
          d = r % 2
        box(7 + d, y, 1, 1, '#a9714a')
        box(9 + d, y, 1, 1, '#a9714a')
        box(8 + d, y + 1, 1, 1, '#523028')
        box(10, y + 1, 1, 1, '#523028')
      }
      box(8, 6, 1, 2, '#c98d5c')
      box(9, 4, 1, 1, '#c98d5c')
      box(8, 14, 3, 1, '#523028')
      return
    }
    // Every scale stands off, with gaps between them where the seeds were.
    const rows = [
      [6, 3],
      [9, 5],
      [12, 6],
      [15, 5],
    ]
    const scale = (y: number, w: number, side: number, c: string, tip: string, edge: boolean) => {
      for (let i = 1; i <= w; i++) {
        const x = 9 + side * i,
          up = y - Math.round((i / w) * 2)
        if (edge) box(x - 1, up - 1, 3, 3, EDGE)
        else box(x, up, 1, 1, i >= w - 1 ? tip : c)
      }
    }
    box(8, 1, 3, 15, EDGE)
    box(8, 16, 3, 1, EDGE)
    for (const edge of [true, false]) {
      for (const [y, w] of rows)
        for (const side of [-1, 1]) scale(y, w, side, '#8a5534', side < 0 ? '#e8b278' : '#c98d5c', edge)
    }
    box(9, 2, 1, 14, '#8a5534')
    for (const y of [4, 7, 10, 13]) {
      box(8, y, 3, 1, '#d79a5c')
      box(8, y + 1, 3, 1, '#6a3d2a')
    }
    box(9, 2, 1, 1, '#f0bd7c')
    box(9, 16, 1, 1, '#6a3d2a')
  })
}

/**
 * A little boat: a curl of bark, a twig for a mast and a beech leaf for a sail. Somebody upstream made it. The same
 * square as a loose thing. `lean` -1 or 1 lies over to that side, as it does on the sand.
 */
export function boatArt(lean: -1 | 0 | 1 = 0): HTMLCanvasElement {
  return cached('boat:' + lean, KEEP, KEEP, ({ box, shape }) => {
    const tip = lean * 2
    // The sail: a red leaf with its rib, run through by the twig in two places.
    shape(EDGE, 9 + tip, 0, 14 + tip, 3, 15 + lean, 8, 10, 11, 8, 11, 8 + tip, 1)
    shape('#d8642c', 10 + tip, 2, 13 + tip, 4, 14 + lean, 7, 10, 10, 9, 10, 9 + tip, 2)
    box(10 + tip, 3, 2, 2, '#f39a3e')
    box(10 + lean, 5, 3, 2, '#f39a3e')
    box(11 + lean, 6, 3, 1, '#8d3a22')
    box(10 + lean, 8, 2, 1, '#8d3a22')
    for (let i = 0; i < 12; i++)
      box(8 + Math.round(tip * (1 - i / 11)), 1 + i, 1, 1, i % 4 === 1 ? '#c08a56' : '#5e3a28')
    // The hull: rough outside, pale inside, turned up at both ends.
    shape(EDGE, 0, 10, 3, 11, 15, 11, 18, 9, 17, 14, 14, 17, 5, 17, 2, 15)
    box(1, 11, 2, 1, '#e6bd86')
    box(3, 12, 12, 1, '#f0cf9c')
    box(15, 11, 2, 1, '#e6bd86')
    box(3, 13, 13, 1, '#8a5a38')
    box(2, 12, 1, 2, '#8a5a38')
    box(16, 11, 1, 2, '#8a5a38')
    box(4, 14, 11, 1, '#6f4630')
    box(5, 15, 8, 1, '#5e3a28')
    for (const [x, y, w] of [
      [4, 13, 3],
      [9, 13, 2],
      [6, 14, 2],
      [12, 14, 2],
    ])
      box(x, y, w, 1, '#b57f52')
    box(12, 13, 2, 1, '#9fb08a')
  })
}

// ---------- Marks in the sand ----------

const HOLE = '#a98652',
  DEEP = '#8a6a42',
  RIM = '#f8e9bf'

export const PRINT_W = 9
export const PRINT_H = 9
/** What a foot presses in, on its way north: blocks of x, y, width and height. */
const SOLES = {
  web: [
    [1, 2, 1, 2],
    [4, 1, 1, 6],
    [7, 2, 1, 2],
    [2, 3, 2, 2],
    [5, 3, 2, 2],
    [2, 5, 5, 1],
    [3, 6, 3, 1],
  ],
  boot: [
    [2, 1, 4, 1],
    [2, 2, 5, 3],
    [3, 5, 3, 3],
  ],
}
/**
 * One print in wet sand, its middle in the middle: a webbed foot of three toes, or the boot of a child. `way` is where it
 * goes, in quarter turns to the right from north. The light does not turn with the foot: the far edge of a print is in
 * its own shadow and the near one catches the light, or it would look like a bump.
 */
export function printArt(foot: 'web' | 'boot', left: boolean, way = 0): HTMLCanvasElement {
  const turn = ((Math.round(Number.isFinite(way) ? way : 0) % 4) + 4) % 4
  return cached(`print:${foot}:${left}:${turn}`, PRINT_W, PRINT_H, ({ box }) => {
    const last = PRINT_W - 1,
      pressed = (x: number, y: number) => {
        // Back to the foot that goes north.
        for (let i = 0; i < turn; i++) [x, y] = [y, last - x]
        if (left) x = last - x
        return SOLES[foot].some(([u, v, w, h]) => x >= u && x < u + w && y >= v && y < v + h)
      }
    for (let y = 0; y < PRINT_H; y++)
      for (let x = 0; x < PRINT_W; x++)
        if (pressed(x, y)) box(x, y, 1, 1, pressed(x, y - 1) ? HOLE : DEEP)
        else if (pressed(x, y - 1)) box(x, y, 1, 1, RIM)
  })
}

/**
 * A row of prints from one place to another, left and right in turn, each fainter toward the end: the sea has been at
 * them. Always whole prints, so a short way has few of them.
 */
export function drawPrints(
  ctx: Ctx,
  foot: 'web' | 'boot',
  from: { x: number; y: number },
  to: { x: number; y: number },
  gap = 9,
  alpha = 1,
) {
  const far = Math.hypot(to.x - from.x, to.y - from.y),
    n = Math.min(60, Math.floor(far / Math.max(4, gap)))
  if (!(far > 0)) return
  const ux = (to.x - from.x) / far,
    uy = (to.y - from.y) / far
  // Feet point the way they went, in quarter turns, so every pixel stays a pixel.
  const way = Math.round(Math.atan2(ux, -uy) / (Math.PI / 2))
  ctx.save()
  for (let i = 0; i <= n; i++) {
    const left = i % 2 === 0,
      side = left ? -3 : 3,
      s = n ? i / n : 0
    ctx.globalAlpha = alpha * (1 - 0.6 * s)
    ctx.drawImage(
      printArt(foot, left, way),
      Math.round(from.x + ux * far * s - uy * side) - (PRINT_W >> 1),
      Math.round(from.y + uy * far * s + ux * side * 0.6) - (PRINT_H >> 1),
    )
  }
  ctx.restore()
}

/** The groove a thing leaves when it is pushed over the sand to its place in the row. */
export function drawDrag(
  ctx: Ctx,
  from: { x: number; y: number },
  to: { x: number; y: number },
  wide = 5,
  alpha = 1,
) {
  const n = Math.min(200, Math.ceil(Math.max(Math.abs(to.x - from.x), Math.abs(to.y - from.y)))),
    w = Math.max(2, Math.round(wide)),
    { box } = painter(ctx)
  if (!(n > 0)) return
  const steep = Math.abs(to.y - from.y) > Math.abs(to.x - from.x)
  ctx.save()
  for (const [off, thick, c] of [
    [0, w, HOLE],
    [0, 1, DEEP],
    [w, 1, RIM],
  ] as const)
    for (let i = 0; i <= n; i++) {
      const s = i / n,
        x = Math.round(from.x + (to.x - from.x) * s),
        y = Math.round(from.y + (to.y - from.y) * s)
      // It begins faint and is deepest where the thing came to rest. Here and there a grain has fallen back in.
      if ((i * 7 + off) % 11 === 0 && c !== HOLE) continue
      ctx.globalAlpha = alpha * (0.25 + 0.55 * s)
      if (steep) box(x - (w >> 1) + off, y, thick, 1, c)
      else box(x, y - (w >> 1) + off, 1, thick, c)
    }
  ctx.restore()
}

// ---------- By the cottage wall ----------

export const BARREL_W = 28
export const BARREL_H = 24
/**
 * Where in its picture the barrel stands, and the middle of the water in it. The water is as high over the foot as
 * `BARREL_WATER` in src/play/homestead.ts, so who sits in it there sits in this one.
 */
export const BARREL_FOOT = Object.freeze({ x: 14, y: 21 })
export const BARREL_WATER = Object.freeze({ x: 14, y: 5 })
/**
 * The rain barrel, wide enough for a Rillip. Draw 'back' first, then whoever sits in it, then 'front', which hides
 * everything below the rim. Full, the water stands at the brim; in a dry week it is low and dark.
 */
export function barrelArt(part: 'back' | 'front', full = true): HTMLCanvasElement {
  return cached(`barrel:${part}:${full}`, BARREL_W, BARREL_H, ({ box, oval }) => {
    const { x, y: rim } = BARREL_WATER,
      foot = BARREL_FOOT.y
    if (part === 'back') {
      oval(x, rim, 12, 4, INK)
      oval(x, rim, 11, 3, '#8a5a40')
      oval(x, rim, 9, 2, '#3a2b38')
      if (full) {
        oval(x, rim, 9, 2, '#2b6f94')
        oval(x - 1, rim, 7, 1, '#4a9cc0')
        box(x - 6, rim - 1, 5, 1, '#a8dcea')
        box(x + 1, rim + 1, 4, 1, '#7cc3da')
      } else {
        oval(x, rim + 1, 7, 1, '#26465c')
        box(x - 4, rim + 2, 4, 1, '#3f718c')
      }
      return
    }
    // Staves bulge in the middle; two iron hoops hold them. The near half of the rim curves down over the front.
    const near = (u: number) => rim + Math.round(3 * Math.sqrt(1 - (u / 11.4) ** 2))
    for (let y = rim + 1; y <= foot; y++) {
      const t = (y - rim) / (foot - rim),
        w = Math.round(11 + 1.6 * Math.sin(Math.PI * t)) - (y === foot ? 1 : 0),
        hoop = [rim + 6, rim + 12].find((h) => y === h || y === h + 1)
      for (let u = -w; u <= w; u++) {
        if (Math.abs(u) <= 11 && y <= near(u)) continue
        const from = u + w,
          c =
            from === 0 || from === 2 * w || y === foot
              ? INK
              : hoop
                ? y > hoop
                  ? '#4c5a6c'
                  : from > 3 && from < 8
                    ? '#b9c9d2'
                    : '#74879a'
                : [-7, -2, 3, 7].includes(u) && (y + u) % 9
                  ? '#5b3a34'
                  : from < 4
                    ? '#a86c48'
                    : from < 8
                      ? '#c08656'
                      : from > 2 * w - 6
                        ? '#694438'
                        : '#8a5a40'
        box(x + u, y, 1, 1, c)
      }
    }
    for (let u = -11; u <= 11; u++) {
      box(x + u, near(u), 1, 1, u < 3 ? '#dba56e' : '#b57f52')
      box(x + u, near(u) + 1, 1, 1, INK)
    }
    for (const [dx, h] of [
      [-13, 3],
      [-11, 2],
      [11, 4],
      [13, 2],
    ])
      box(x + dx, foot + 2 - h, 1, h, h > 2 ? '#7fb84e' : '#4a8f46')
  })
}

// ---------- Pencil sketches ----------

/** The same page corner as `sketchArt` and the show sketches. */
export const PAGE = 24
export const WARM_SKETCHES = [
  'first-little',
  'first-told',
  'first-skip',
  'first-beach',
  'first-giant',
  'first-story',
  'first-echo',
] as const
export type WarmSketch = (typeof WARM_SKETCHES)[number]
export const isWarmSketch = (id: string): id is WarmSketch =>
  (WARM_SKETCHES as readonly string[]).includes(id)

/** A sketch of one of those days, as if the child had drawn it: brown pencil and one or two crayons on cream paper. */
export function warmSketch(id: WarmSketch): HTMLCanvasElement {
  return cached('sketch:' + id, PAGE, PAGE, ({ box, oval, line }) => {
    const ink = '#6a4b2f',
      soft = '#a88b63',
      green = '#5f9a4a',
      leaf = '#9fd27a',
      white = '#ffffff',
      blue = '#6fa8c8',
      sun = '#f0b530'
    box(0, 0, PAGE, PAGE, '#d9c79c')
    box(1, 1, PAGE - 2, PAGE - 2, '#f7edd3')
    box(PAGE - 5, 1, 4, 1, '#efe2c0')
    const ground = (y: number, x = 3, w = PAGE - 6) => {
      for (let i = 0; i < w; i += 2) box(x + i, y + (i % 4 ? 0 : 1), 1, 1, soft)
    }
    const kin = (x: number, y: number) => {
      oval(x, y, 3, 3, ink)
      oval(x, y, 2, 2, leaf)
      box(x - 3, y - 5, 2, 2, green)
      box(x + 2, y - 5, 2, 2, green)
      box(x - 1, y - 1, 1, 1, ink)
      box(x + 1, y - 1, 1, 1, ink)
    }
    const small = (x: number, y: number) => {
      oval(x, y, 2, 2, ink)
      oval(x, y, 1, 1, leaf)
      box(x - 1, y - 4, 1, 2, green)
      box(x + 1, y - 4, 1, 2, green)
    }
    const waves = (y: number, x = 3, n = 9) => {
      for (let i = 0; i < n; i++) box(x + i * 2, y + (i % 2), 1, 1, blue)
    }
    if (id === 'first-little') {
      // The friend lies flat. Between blades of grass somebody small comes closer.
      oval(6, 17, 4, 2, ink)
      oval(6, 17, 3, 1, leaf)
      box(2, 13, 2, 2, green)
      box(6, 13, 2, 2, green)
      box(4, 16, 1, 1, ink)
      box(8, 16, 1, 1, ink)
      small(17, 17)
      for (const [x, h] of [
        [13, 4],
        [20, 6],
        [22, 4],
      ])
        box(x, 21 - h, 1, h, green)
      ground(21)
    } else if (id === 'first-told') {
      // It says it: a bubble with a seed in the wind, for one who listens.
      kin(6, 17)
      small(18, 18)
      box(7, 3, 13, 7, ink)
      box(8, 4, 11, 5, white)
      box(8, 10, 2, 1, ink)
      box(8, 11, 1, 1, ink)
      box(10, 4, 1, 3, soft)
      box(9, 5, 3, 1, soft)
      box(10, 7, 1, 2, green)
      box(13, 5, 4, 1, blue)
      box(15, 7, 3, 1, blue)
      ground(21, 3, 18)
    } else if (id === 'first-skip') {
      // One low throw, and rings where it touched, closer and closer together.
      for (const [x, w] of [
        [5, 3],
        [13, 2],
      ]) {
        oval(x, 17, w, 1, blue)
        box(x - w + 1, 17, 2 * w - 1, 1, '#f7edd3')
      }
      box(17, 17, 3, 1, blue)
      for (const [x0, x1, h] of [
        [5, 13, 6],
        [13, 18, 4],
      ])
        for (let x = x0; x <= x1; x += 2) {
          const t = (x - x0) / (x1 - x0)
          box(x, 15 - Math.round(4 * h * t * (1 - t)), 1, 1, soft)
        }
      oval(20, 12, 2, 1, ink)
      box(19, 12, 3, 1, '#b9bfc9')
      waves(20)
    } else if (id === 'first-beach') {
      // A row on the sand, smallest first, and the sea behind it.
      waves(6)
      waves(9)
      box(2, 12, 20, 1, '#d8b878')
      box(3, 19, 4, 1, '#d8642c')
      box(4, 18, 3, 1, '#d8642c')
      box(7, 17, 1, 1, ink)
      oval(11, 17, 1, 2, ink)
      box(11, 16, 1, 3, '#b57f52')
      box(15, 18, 7, 1, ink)
      box(16, 19, 5, 1, ink)
      box(18, 13, 1, 5, ink)
      box(19, 14, 2, 3, '#d8642c')
      ground(21)
    } else if (id === 'first-giant') {
      // Somebody small by the lamp, and somebody very large on the sheet.
      box(8, 3, 14, 17, ink)
      box(9, 4, 12, 15, '#fbe3a6')
      oval(15, 9, 3, 3, '#7a6480')
      box(11, 12, 9, 7, '#7a6480')
      box(10, 8, 11, 1, '#7a6480')
      box(4, 14, 2, 2, ink)
      box(3, 16, 4, 4, ink)
      box(4, 17, 2, 2, '#e2745c')
      box(2, 19, 1, 2, sun)
      box(1, 21, 3, 1, ink)
      ground(21, 5, 16)
    } else if (id === 'first-story') {
      // The sheet between its poles, with a friend and a stone thrown in the air on it.
      box(3, 3, 1, 18, ink)
      box(20, 3, 1, 18, ink)
      box(4, 4, 16, 1, soft)
      box(5, 5, 14, 13, '#fbe3a6')
      const c = '#7a6480'
      oval(9, 14, 2, 2, c)
      box(7, 9, 1, 3, c)
      box(11, 9, 1, 3, c)
      for (const [x, y] of [
        [12, 10],
        [14, 8],
        [16, 9],
      ])
        box(x, y, 1, 1, soft)
      box(16, 11, 2, 2, c)
      box(11, 19, 2, 2, sun)
      box(10, 21, 4, 1, ink)
    } else {
      // The call goes to the rock, and comes back.
      for (let y = 4; y < 22; y++) {
        const x = 18 - Math.round((y - 4) / 7) + (y > 9 && y < 12 ? 1 : 0)
        box(x, y, 22 - x, 1, '#b9b3b0')
        box(x, y, 1, 1, ink)
      }
      box(18, 3, 4, 1, ink)
      box(19, 9, 3, 1, soft)
      box(18, 15, 3, 1, soft)
      kin(5, 17)
      for (const [x, h] of [
        [10, 3],
        [13, 5],
      ]) {
        box(x, 13 - h, 1, 2 * h - 1, sun)
        box(x - 1, 12 - h, 1, 1, sun)
        box(x - 1, 12 + h, 1, 1, sun)
      }
      line(15, 20, 10, 20, blue)
      box(11, 19, 1, 1, blue)
      box(11, 21, 1, 1, blue)
      ground(21, 3, 6)
    }
  })
}
