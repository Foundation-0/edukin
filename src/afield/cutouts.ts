// Everything that stands in the valley is one of the classic game's own pictures, stood up like a figure in a
// pop-up book. This file packs those pictures onto one sheet and writes the corners of each figure.

/** Where a picture sits on the sheet (as fractions of the sheet) and its size in pixels. */
export interface Cell {
  u0: number
  v0: number
  u1: number
  v1: number
  w: number
  h: number
}

/**
 * Rows of pictures, tallest first, in a sheet `width` wide. Returns where each goes (in the order given) and
 * the height used. `pad` pixels are left clear round each so neighbours do not bleed into one another.
 */
export function pack(sizes: readonly { w: number; h: number }[], width = 2048, pad = 2) {
  const order = sizes.map((_, i) => i).sort((a, b) => sizes[b].h - sizes[a].h || a - b),
    places: { x: number; y: number }[] = new Array(sizes.length)
  let x = pad,
    y = pad,
    row = 0
  for (const i of order) {
    const { w, h } = sizes[i]
    if (w + 2 * pad > width) throw new Error('A picture is wider than the sheet.')
    if (x + w + pad > width) {
      x = pad
      y += row + pad
      row = 0
    }
    places[i] = { x, y }
    x += w + pad
    row = Math.max(row, h)
  }
  return { places, height: y + row + pad }
}

export function sheetOf(arts: readonly HTMLCanvasElement[], width = 2048) {
  const { places, height } = pack(
      arts.map((a) => ({ w: a.width, h: a.height })),
      width,
    ),
    canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = 2 ** Math.ceil(Math.log2(height))
  const ctx = canvas.getContext('2d')!,
    cells = new Map<HTMLCanvasElement, Cell>()
  arts.forEach((art, i) => {
    const { x, y } = places[i]
    ctx.drawImage(art, x, y)
    cells.set(art, {
      u0: x / width,
      v0: y / canvas.height,
      u1: (x + art.width) / width,
      v1: (y + art.height) / canvas.height,
      w: art.width,
      h: art.height,
    })
  })
  return { canvas, cells }
}

/**
 * One corner of a figure: its foot, how far this corner is across and up from it, where on the sheet, how it
 * sways, its colour, how it lies for its shadow (the slope of the ground under it east and south, and how
 * high its foot is off the ground; a height below zero means it casts none), and how tall the whole figure is
 * (nothing for a picture fixed in place), which decides whether it can come between the camera and the hero.
 */
export const CUTOUT_LAYOUT = [
  ['aBase', 3],
  ['aOff', 2],
  ['aUv', 2],
  ['aSway', 2],
  ['aTone', 3],
  ['aLie', 3],
  ['aTall', 1],
] as const
/** Floats in one corner, and in one figure (six corners). */
export const CORNER = 16
export const CUTOUT_FLOATS = CORNER * 6

export type Tone = readonly [number, number, number]
const PLAIN: Tone = [1, 1, 1],
  LEVEL: Tone = [0, 0, 0],
  NO_SHADOW: Tone = [0, 0, -1]

/** Collects figures into one array of corners. `reset` empties it for the next frame. */
export function figures(room = 64) {
  let data = new Float32Array(room * CUTOUT_FLOATS),
    n = 0
  const corner = (
    x: number,
    y: number,
    z: number,
    ox: number,
    oy: number,
    u: number,
    v: number,
    sway: number,
    phase: number,
    tone: Tone,
    lie: Tone,
    tall: number,
  ) => {
    if (n + CORNER > data.length) {
      const bigger = new Float32Array(data.length * 2)
      bigger.set(data)
      data = bigger
    }
    data[n++] = x
    data[n++] = y
    data[n++] = z
    data[n++] = ox
    data[n++] = oy
    data[n++] = u
    data[n++] = v
    data[n++] = sway
    data[n++] = phase
    data[n++] = tone[0]
    data[n++] = tone[1]
    data[n++] = tone[2]
    data[n++] = lie[0]
    data[n++] = lie[1]
    data[n++] = lie[2]
    data[n++] = tall
  }
  return {
    /**
     * A figure standing at (x, y, z), w wide and h tall, that turns to face the camera. `sway` is how far its
     * top moves in the wind (0 for rock), `phase` sets it apart from its neighbours, `flip` mirrors it. `lie` is
     * the ground's slope under it (east, south) and how far its foot is off the ground, for its shadow.
     */
    stand(
      c: Cell,
      x: number,
      y: number,
      z: number,
      w: number,
      h: number,
      sway = 0,
      phase = 0,
      flip = false,
      tone: Tone = PLAIN,
      lie: Tone = LEVEL,
    ) {
      const l = flip ? c.u1 : c.u0,
        r = flip ? c.u0 : c.u1,
        a = -w / 2,
        b = w / 2
      corner(x, y, z, a, 0, l, c.v1, 0, phase, tone, lie, h)
      corner(x, y, z, b, 0, r, c.v1, 0, phase, tone, lie, h)
      corner(x, y, z, b, h, r, c.v0, sway, phase, tone, lie, h)
      corner(x, y, z, a, 0, l, c.v1, 0, phase, tone, lie, h)
      corner(x, y, z, b, h, r, c.v0, sway, phase, tone, lie, h)
      corner(x, y, z, a, h, l, c.v0, sway, phase, tone, lie, h)
    },
    /** A picture fixed in the world by its four corners (near-left, near-right, far-right, far-left): a top view lying on the ground, or a fence standing in its line. */
    fix(c: Cell, p: readonly (readonly [number, number, number])[], tone: Tone = PLAIN) {
      const uv = [
        [c.u0, c.v1],
        [c.u1, c.v1],
        [c.u1, c.v0],
        [c.u0, c.v0],
      ]
      for (const i of [0, 1, 2, 0, 2, 3])
        corner(p[i][0], p[i][1], p[i][2], 0, 0, uv[i][0], uv[i][1], 0, 0, tone, NO_SHADOW, 0)
    },
    reset() {
      n = 0
    },
    get data() {
      return data
    },
    /** How many corners have been written. */
    get count() {
      return n / CORNER
    },
  }
}
export type Figures = ReturnType<typeof figures>

/** One corner of a speck of light, mist or dust: its centre, its offset across the screen, where in its disc, its colour. */
export const MOTE_LAYOUT = [
  ['aBase', 3],
  ['aOff', 2],
  ['aUv', 2],
  ['aCol', 4],
] as const

export function motes(room = 256) {
  let data = new Float32Array(room * 66),
    n = 0
  return {
    /** A round speck `size` units across at (x, y, z). */
    add(x: number, y: number, z: number, size: number, r: number, g: number, b: number, a: number) {
      if (n + 66 > data.length) {
        const bigger = new Float32Array(data.length * 2)
        bigger.set(data)
        data = bigger
      }
      const h = size / 2
      for (const [ox, oy] of [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, -1],
        [1, 1],
        [-1, 1],
      ]) {
        data[n++] = x
        data[n++] = y
        data[n++] = z
        data[n++] = ox * h
        data[n++] = oy * h
        data[n++] = ox
        data[n++] = oy
        data[n++] = r
        data[n++] = g
        data[n++] = b
        data[n++] = a
      }
    },
    reset() {
      n = 0
    },
    get data() {
      return data
    },
    get count() {
      return n / 11
    },
  }
}
export type Motes = ReturnType<typeof motes>
