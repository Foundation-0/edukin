import type { Works } from '../sky/state'
import { painter, rng, sheet, type Ctx } from './pixel'

const ink = '#24203f',
  wine = '#783346',
  red = '#d93435',
  coral = '#ff6c36'
const bronze = '#a95930',
  gold = '#ffa82e',
  sun = '#ffe479',
  cream = '#fff7ce'
const pine = '#185151',
  leaf = '#43934e',
  lime = '#92cc47'
const ships: HTMLCanvasElement[] = []
/** The middle of the lamp at the bow, in the ship's own picture. */
export const LAMP = { x: 58, y: 31 }

// Four poses of the pennant and propeller, shared with the valley mooring.
export function skyship(frame: number): HTMLCanvasElement {
  const f = Math.floor(frame) & 3
  if (ships[f]) return ships[f]
  const ctx = sheet(72, 48)
  const { shape, box, line, oval } = painter(ctx)
  for (const x of [21, 52]) line(x, 20, x < 30 ? 28 : 47, 39, ink)
  const flutter = [0, 1, 0, -1][f]
  shape(ink, 24, 13, 12, 12, 3, 9 + flutter, 7, 15, 2, 19 + flutter, 14, 18, 20, 21)
  shape(red, 23, 14, 12, 13, 5, 11 + flutter, 9, 15, 5, 18 + flutter, 14, 17, 20, 20)
  for (const y of [0, 25]) {
    shape(ink, 30, 16, 17, y + 2, 10, y + 2, 16, 16, 11, y + 5, 18, y + 6)
    shape('#258884', 29, 16, 17, y + 3, 12, y + 3, 17, 16)
    line(13, y + 4, 19, 15, sun)
  }
  oval(40, 16, 28, 14, ink)
  oval(40, 16, 27, 13, bronze)
  oval(40, 14, 26, 11, '#f6be63')
  oval(40, 12, 24, 8, cream)
  for (const s of [-1, 1]) {
    for (let y = -12; y <= 12; y++) {
      const d = Math.sqrt(1 - (y / 13) ** 2)
      const x = 40 + s * Math.round(17 * d)
      box(x - 3, 16 + y, 7, 1, wine)
      box(x - 2, 16 + y, 5, 1, y > 7 ? '#af2b3c' : y > -3 ? red : coral)
      if (y < -5) box(x - 1, 16 + y, 3, 1, '#ffab62')
      box(40 + s * 22 * d, 16 + y, 1, 1, bronze)
    }
  }
  line(14, 16, 66, 16, bronze)
  line(15, 15, 65, 15, sun)
  oval(40, 16, 10, 10, ink)
  oval(40, 16, 9, 9, gold)
  oval(40, 16, 8, 8, '#154e63')
  oval(40, 15, 7, 6, '#178f96')
  shape(sun, 40, 6, 42, 14, 48, 16, 42, 18, 40, 26, 38, 18, 32, 16, 38, 14)
  oval(40, 16, 2, 2, cream)
  oval(67, 16, 2, 4, ink)
  box(66, 13, 2, 5, gold)
  box(67, 14, 2, 2, cream)
  // Pilot, goggles and scarf
  oval(43, 33, 5, 5, ink)
  oval(43, 33, 4, 4, bronze)
  box(42, 33, 6, 4, '#ffbd74')
  box(46, 34, 1, 2, ink)
  box(39, 31, 10, 3, ink)
  box(42, 31, 2, 2, '#79efea')
  box(46, 31, 2, 2, '#79efea')
  line(44, 37, 33, 35 + flutter, red, 2)
  box(20, 37, 12, 4, ink)
  const blade = [6, 3, 1, 3][f]
  box(19, 39 - blade, 3, blade * 2 + 1, ink)
  box(20, 39 - blade, 1, blade * 2, sun)
  oval(21, 39, 2, 2, bronze)
  shape(ink, 24, 36, 48, 36, 55, 33, 52, 42, 46, 47, 31, 47, 26, 43)
  shape(bronze, 26, 38, 48, 38, 53, 35, 51, 41, 45, 45, 31, 45)
  box(27, 38, 22, 2, sun)
  box(31, 44, 16, 1, gold)
  for (const x of [33, 39, 45]) {
    oval(x, 41, 2, 2, ink)
    box(x - 1, 40, 2, 2, '#7adeeb')
  }
  // The brass lamp at the bow: round, and polished so well that one can see oneself in it. Nothing burns in it.
  box(LAMP.x - 5, LAMP.y + 3, 6, 2, ink)
  box(LAMP.x - 4, LAMP.y + 3, 4, 1, gold)
  oval(LAMP.x, LAMP.y, 4, 4, ink)
  oval(LAMP.x, LAMP.y, 3, 3, bronze)
  oval(LAMP.x, LAMP.y - 1, 2, 2, gold)
  box(LAMP.x - 1, LAMP.y - 2, 2, 1, cream)
  ships[f] = ctx.canvas
  return ctx.canvas
}

function tree(ctx: Ctx, x: number, y: number, r: number, autumn = false, thirsty = false) {
  const { box, oval } = painter(ctx)
  const rand = rng(x * 7529 + y)
  const [shade, mid, lit, tip] = autumn
    ? [wine, '#c53635', '#ff6b25', '#ffbc2a']
    : thirsty
      ? ['#5f5236', '#94843f', '#bda74e', '#d9c878']
      : [pine, leaf, lime, '#d8ef68']
  oval(x, y, r, 2, shade)
  box(x - 2, y - r, 4, r, ink)
  box(x - 1, y - r, 1, r, bronze)
  oval(x, y - r - 2, r + 1, r + 1, ink)
  oval(x, y - r - 2, r, r, shade)
  for (let i = 0; i < 14; i++) {
    const a = rand(6.28),
      dx = Math.cos(a) * rand(r * 0.78),
      dy = Math.sin(a) * rand(r * 0.78)
    const z = Math.ceil(r * 0.37)
    oval(x + dx, y - r - 3 + dy, z, z, dy + dx * 0.4 > 1 ? mid : lit)
    box(x + dx - 1, y - r - 4 + dy - z, 2, 2, dy > 1 ? lit : tip)
  }
  if (!autumn)
    for (let i = 0; i < r / 2; i++) {
      const a = x + rand(r * 1.5) - r * 0.75,
        b = y - r - 2 + rand(r) - r / 2
      box(a, b, 2, 3, wine)
      box(a, b, 2, 2, thirsty ? '#a98b52' : coral)
    }
}

function crag(ctx: Ctx, seed: number, grass: string, shadow: string) {
  const { shape, box, oval, line } = painter(ctx)
  const rand = rng(9238 + seed)
  const stone = ['#383258', '#534260', '#805469', '#ac6963', '#d88961', '#ffb978']
  shape(ink, -75, -4, 75, -4, 67, 15, 42, 24, 28, 38, 7, 46, -6, 51, -39, 31, -65, 20)
  for (let x = -73; x < 69;) {
    const w = Math.floor(rand(10)) + 7
    const bottom = 17 + Math.round((1 - Math.abs(x) / 73) * (23 + rand(18)))
    const l = Math.floor(rand(2)) + (x < 0 ? 2 : 1)
    shape(ink, x - 2, -2, x + w + 1, -2, x + w - 1, bottom - 6, x + w / 2, bottom + 2, x, bottom - 1)
    shape(stone[l - 1], x - 1, 0, x + w, 0, x + w - 2, bottom - 7, x + w / 2, bottom, x + 1, bottom - 2)
    shape(stone[l], x, 0, x + w * 0.65, 0, x + w * 0.5, bottom - 8, x + 2, bottom - 3)
    line(x, 7, x + 1, bottom - 6, stone[l + 1])
    for (let k = 0; k < 4; k++) box(x + rand(w - 2), 7 + rand(bottom - 11), 2, rand(7), stone[l - 1])
    x += w - 1
  }
  oval(0, 0, 76, 16, ink)
  oval(0, -1, 75, 15, shadow)
  oval(0, -3, 74, 13, grass)
  for (let j = 0; j < 100; j++) {
    const x = rand(144) - 72,
      y = Math.sqrt(1 - (x / 75) ** 2) * 12
    if (j < 32) {
      const h = 2 + rand(15)
      box(x, y - 2, 2, h, shadow)
      box(x - 1, y - 3, 2, h * 0.6, grass)
      box(x + 1, y + h - 2, 2, 2, shadow)
    } else box(x, rand(y * 2) - y - 3, rand(4) + 1, 1, j % 3 ? shadow : cream)
  }
}

// Spilled water fades into spray before it reaches the next bank of clouds.
const falls: [number, number, number, number][][] = [[], [], [], [[-23, 7, 5, 37]]]
function waterfall(ctx: Ctx, x: number, y: number, w: number, h: number, t: number) {
  const { box, oval } = painter(ctx)
  const rand = rng(8744 + x)
  // The island may be fading in, so every strength here is a part of the one already set.
  const base = ctx.globalAlpha
  for (let i = 0; i < w; i++) {
    const len = h - rand(9)
    ctx.globalAlpha = base * 0.85
    box(x + i, y, 1, len, ['#2a91c8', '#57e5ed', '#91fafa', '#fffdeb'][i % 4])
    ctx.globalAlpha = base * 0.45
    box(x + i, y + len, 1, rand(8), '#fffdeb')
    ctx.globalAlpha = base
    const yy = (rand(h) + t * 51) % h
    box(x + i, y + yy, 1, rand(6) + 1, cream)
    if (i % 2) oval(x + i, y, 2, 1, '#d9fffa')
  }
}

/** An island's rock, plants and buildings. `cleared` is how it looks once it is repaired: the orchard drinks, the storm lifts. */
export function skyIsland(index: number, cleared: boolean) {
  const ctx = sheet(200, 160)
  ctx.translate(100, 92)
  const { box, oval, shape, line } = painter(ctx)
  crag(
    ctx,
    index,
    [cleared ? lime : '#c3bd62', '#54d6be', '#fa963d', cleared ? '#8fdcc5' : '#9884cb'][index],
    index === 3 ? '#544780' : pine,
  )
  if (index === 0) {
    for (const x of [-54, -39, 27, 44, 57]) tree(ctx, x, -4, x === 44 ? 14 : 10, false, !cleared)
    shape(cream, -8, 1, -3, -19, 6, -19, 23, 7, 14, 8, 1, -8)
    for (const [x, y, w] of [
      [-14, 0, 15],
      [13, -8, 9],
    ]) {
      shape(ink, x - w, y, x - w * 0.6, y - 35, x + w * 0.6, y - 35, x + w, y)
      shape('#e2a778', x - w + 2, y - 1, x - w * 0.6 + 1, y - 34, x + w * 0.6 - 1, y - 34, x + w - 2, y - 1)
      shape(cream, x - w + 2, y - 2, x - w * 0.6 + 1, y - 33, x + 2, y - 33, x + 3, y - 2)
      oval(x, y - 7, 4, 5, ink)
      box(x - 4, y - 7, 9, 7, ink)
      box(x - 3, y - 7, 6, 6, bronze)
      box(x - 4, y - 21, 4, 6, '#34465b')
      box(x - 3, y - 20, 2, 4, '#59bfcc')
      box(x - w, y - 26, w * 2, 4, wine)
      box(x - w, y - 26, w * 2, 1, gold)
      shape(ink, x - w - 1, y - 33, x, y - 52, x + w + 1, y - 33)
      shape(red, x - w + 1, y - 34, x, y - 50, x + w - 1, y - 34)
      shape(coral, x - w + 1, y - 34, x, y - 50, x - 2, y - 34)
      box(x - 1, y - 56, 2, 6, ink)
    }
    tree(ctx, -45, 6, 9, false, !cleared)
    for (let j = 0; j < 6; j++) box(-35 + j * 7, 2, 2, 7, bronze)
    box(-36, 4, 39, 2, cream)
    oval(38, 5, 10, 3, '#52dfdb')
  } else if (index === 1) {
    oval(0, 0, 56, 10, '#e7fcce')
    oval(0, 0, 54, 9, '#2189b4')
    oval(-2, 2, 49, 6, '#50ece3')
    for (let x = -57; x <= 55; x += 22) {
      box(x, -32, 8, 30, '#27536c')
      box(x, -32, 5, 29, '#f6daaa')
      box(x, -32, 2, 29, cream)
      box(x - 1, -10, 10, 3, '#b59680')
      box(x - 2, -5, 12, 3, cream)
      if (x > 40) continue
      for (let j = 0; j < 15; j++) {
        const height = 13 - Math.sqrt(50 - (j - 7) ** 2)
        box(x + 8 + j, -32, 1, height + 2, '#265474')
        box(x + 8 + j, -32, 1, height, '#e7bc96')
        box(x + 8 + j, -32, 1, height - 2, cream)
      }
    }
    box(-59, -37, 122, 6, '#2c526b')
    box(-59, -34, 122, 2, cream)
    box(-59, -37, 122, 2, '#86ffff')
    for (const [x, y] of [
      [-46, -31],
      [35, -31],
      [-6, -44],
    ]) {
      box(x - 9, y - 14, 19, 15, ink)
      box(x - 8, y - 13, 17, 14, cream)
      box(x + 5, y - 14, 4, 14, '#c78d68')
      oval(x, y - 7, 4, 5, '#194974')
      box(x - 4, y - 7, 9, 7, '#194974')
      oval(x, y - 15, 10, 10, '#14476b')
      oval(x - 1, y - 16, 8, 8, '#038398')
      oval(x - 3, y - 18, 5, 5, '#45e8da')
      box(x - 11, y - 16, 23, 3, bronze)
      box(x - 11, y - 16, 23, 2, sun)
      box(x - 1, y - 30, 2, 6, bronze)
      oval(x, y - 28, 2, 2, sun)
    }

    waterfall(ctx, -10, -49, 9, 47, 0)
    tree(ctx, -59, 3, 9)
    tree(ctx, 56, 4, 7)
  } else if (index === 2) {
    for (const x of [-58, -34, 42, 57]) tree(ctx, x, -6, x === 42 ? 15 : 11, true)
    for (const [x, y, n] of [
      [-34, 0, 2],
      [35, -2, 1],
      [3, 1, 3],
    ]) {
      box(x - 1, y - n * 18 - 16, 2, 18, ink)
      oval(x, y - n * 18 - 15, 2, 2, gold)
      for (let i = 0; i < n; i++) {
        const a = y - i * 18,
          w = 17 - i * 3
        box(x - w, a - 14, w * 2 + 1, 15, ink)
        box(x - w + 1, a - 13, w * 2 - 1, 12, wine)
        for (let j = x - w + 3; j < x + w - 3; j += 6) {
          box(j, a - 10, 4, 7, gold)
          box(j, a - 10, 3, 5, cream)
        }
        box(x - w - 2, a - 2, w * 2 + 5, 2, red)
        box(x - w - 2, a - 2, w * 2 + 5, 1, sun)
        shape(
          ink,
          x - w - 7,
          a - 18,
          x - w,
          a - 16,
          x,
          a - 26,
          x + w,
          a - 16,
          x + w + 7,
          a - 18,
          x + w,
          a - 11,
          x - w,
          a - 11,
        )
        shape(
          red,
          x - w - 5,
          a - 17,
          x - w,
          a - 15,
          x,
          a - 24,
          x + w,
          a - 15,
          x + w + 5,
          a - 17,
          x + w,
          a - 13,
          x - w,
          a - 13,
        )
        line(x - w, a - 15, x, a - 24, coral, 2)
        box(x - w, a - 14, w * 2, 1, gold)
      }
    }
    tree(ctx, -47, 6, 10, true)
    tree(ctx, 51, 5, 8, true)
  } else {
    const light = cleared ? cream : '#bba4eb',
      shade = cleared ? '#767abc' : '#544282'
    for (const [x, h, w] of [
      [-46, 33, 7],
      [39, 41, 8],
      [-23, 53, 9],
      [13, 67, 12],
      [0, 32, 15],
      [29, 22, 8],
    ]) {
      box(x - w, -h, w * 2, h, ink)
      box(x - w + 1, -h, w * 2 - 2, h - 1, shade)
      box(x - w + 1, -h, w - 2, h - 1, light)
      box(x - w + 1, -h, 2, h - 1, cleared ? cream : '#ebe0fc')
      for (let j = -h + 5; j < -4; j += 12) {
        oval(x, j, 2, 3, ink)
        box(x - 2, j, 5, 5, ink)
        box(x - 1, j, 2, 4, sun)
      }
      shape(ink, x - w - 3, -h, x, -h - 22, x + w + 3, -h)
      shape(cleared ? '#408fd3' : '#684ca7', x - w - 1, -h, x, -h - 20, x + w, -h)
      shape(cleared ? '#7dd5e0' : '#9273dc', x - w, -h, x, -h - 20, x - 2, -h)
      box(x - w - 2, -h, w * 2 + 4, 2, gold)
      oval(x, -h - 21, 1, 2, sun)
    }
    oval(0, -3, 6, 8, ink)
    box(-6, -3, 13, 6, ink)
    box(-6, 3, 13, 2, light)
    box(-8, 5, 17, 2, shade)
    box(-10, 7, 21, 2, light)
  }
  return ctx.canvas
}

// Moving elements stay separate so the cliff faces and buildings can be cached.
export function animateIsland(
  ctx: Ctx,
  index: number,
  t: number,
  cleared: boolean,
  complete: boolean,
  repairs: Works,
  wind: number,
  windDistance: number,
  roll = 0,
  /** How hard Bellwater's bells are being rung, 0 for their usual gentle swing. */
  ringing = 0,
) {
  const { box, oval, line, shape } = painter(ctx)
  for (const [x, y, w, h] of falls[index]) waterfall(ctx, x, y, w, h, t)
  if (index === 0) {
    // The pump shaft and wind pennants share the same signed air flow.
    for (const [x, y] of [
      [13, -64],
      [-14, -56],
    ]) {
      if (wind) shape(red, x, y - 1, x + Math.sign(wind) * 13, y + 2 + Math.sin(t * 6), x, y + 5)
      else shape(red, x, y - 1, x + 4, y + 9, x, y + 5)
    }
    const { sails: scoops, turns } = repairs
    const x = -14,
      y = -35,
      r = 28
    const rotation = windDistance / 45
    const wheelX = 43,
      wheelY = -14
    for (const offset of [-3, 3]) line(x, y + offset, wheelX, wheelY + offset, ink)
    oval(wheelX, wheelY, 13, 13, ink)
    oval(wheelX, wheelY, 12, 12, bronze)
    oval(wheelX, wheelY, 10, 10, '#304264')
    for (let j = 0; j < scoops; j++) {
      const a = rotation + ((j + 0.5) * 2 * Math.PI) / scoops
      const u = wheelX + 11 * Math.cos(a),
        v = wheelY + 11 * Math.sin(a)
      line(wheelX, wheelY, u, v, gold, 2)
      box(u - 4, v - 3, 8, 7, ink)
      box(u - 3, v - 2, 6, 5, gold)
      box(u - 2, v - 2, 4, 3, '#78fbff')
    }
    oval(wheelX, wheelY, 3, 3, ink)
    oval(wheelX, wheelY, 2, 2, sun)
    for (let i = 0; i < 4; i++) {
      const a = 0.52 + (i * Math.PI) / 2 + rotation
      const dx = Math.cos(a),
        dy = Math.sin(a)
      const point = (l: number, b: number) => [x + l * dx - b * dy, y + l * dy + b * dx]
      shape(ink, ...point(3, -1), ...point(r, -1), ...point(r, 6), ...point(7, 4))
      shape(cream, ...point(6, 0), ...point(r - 1, 0), ...point(r - 1, 5), ...point(7, 3))
      shape(coral, ...point(r - 4, 0), ...point(r - 2, 0), ...point(r - 2, 5), ...point(r - 4, 5))
      line(x, y, x + r * dx, y + r * dy, bronze)
    }
    oval(x, y, 4, 4, ink)
    oval(x, y, 3, 3, gold)
    oval(x, y, 1, 1, wine)
    // One drop per scoop per turn. The cistern holds a batch of up to 6 × 6.
    const total = scoops * turns
    box(6, -30, 22, 26, ink)
    box(7, -29, 20, 24, '#245975')
    box(5, -32, 24, 2, bronze)
    box(5, -32, 24, 1, sun)
    box(5, -5, 24, 2, bronze)
    box(5, -5, 24, 1, sun)
    box(26, -29, 1, 24, '#46839a')
    for (let row = 0; row < turns; row++)
      for (let col = 0; col < scoops; col++) {
        box(9 + col * 3, -9 - row * 4, 2, 3, '#68ffff')
        box(9 + col * 3, -9 - row * 4, 2, 1, cream)
      }
    if (wind && total)
      waterfall(ctx, 36, 5, Math.max(1, Math.round(total * 0.55)), 40, (t * Math.abs(wind)) / 4)
  } else if (index === 1) {
    // Each filled unit is two pixels tall and supplies two pixels of outflow.
    waterfall(ctx, -10, -49, 9, 19, t)
    repairs.tanks.forEach((level, i) => {
      const x = (i - 1) * 34
      box(x - 11, -27, 23, 25, '#1d365b')
      box(x - 10, -26, 21, 22, '#37668c')
      box(x - 9, -25, 19, 20, '#204369')
      if (level > 0) {
        box(x - 9, -5 - level * 2, 19, level * 2, '#168fcd')
        box(x - 9, -5 - level * 2, 19, 2, '#79ffff')
        waterfall(ctx, x - level, 6, level * 2, 48, t)
      }
      for (let j = 0; j < 8; j++) box(x - 9, -7 - j * 2, 3, 1, cream)
      box(x - 12, -28, 25, 2, sun)
      box(x - 12, -5, 25, 2, bronze)
    })
    // Each pool swings the bell in the dome above it, a full pool more slowly. Equal pools swing them in step.
    for (const [x, y, pool] of [
      [-46, -31, 0],
      [-6, -44, 1],
      [35, -31, 2],
    ]) {
      const swing = Math.sin(t * (4.6 - repairs.tanks[pool] * 0.32)) * (1.6 + ringing * 1.6)
      const bx = x + swing
      line(x, y - 11, bx, y - 7, '#c78d3a')
      box(bx - 1, y - 8, 3, 1, sun)
      box(bx - 2, y - 7, 5, 3, gold)
      box(bx - 3, y - 4, 7, 1, sun)
      box(bx + Math.sign(swing), y - 3, 1, 2, cream)
    }
    for (let i = 0; i < 12; i++) box(-42 + ((t * 8 + i * 7) % 82), 1 + Math.sin(i * 12) * 4, 3, 1, cream)
  } else if (index === 2) {
    for (const x of [-53, 53]) {
      box(x - 1, -25, 3, 31, ink)
      box(x, -25, 1, 30, bronze)
      oval(x, -26, 2, 2, sun)
    }
    for (let x = -53; x <= 53; x++) box(x, -24 + 7 * (1 - (x / 53) ** 2), 1, 2, ink)
    repairs.lights.forEach((lit, i) => {
      const x = (i - 2) * 23,
        y = -6 - 6 * ((i - 2) / 2) ** 2
      box(x - 1, y - 12, 3, 8, ink)
      if (lit) {
        oval(x, y, 13, 14, '#ffb62f52')
        oval(x, y, 10, 12, '#ffcf385e')
      }
      oval(x, y, 8, 9, ink)
      oval(x, y, 7, 8, lit ? red : '#444061')
      oval(x, y, 5, 8, lit ? gold : '#656180')
      oval(x, y, 3, 7, lit ? cream : '#363956')
      box(x - 4, y - 9, 9, 2, ink)
      box(x - 4, y + 7, 9, 2, ink)
      box(x - 1, y + 9, 3, 4, lit ? gold : wine)
    })
  } else if (!cleared) {
    // `roll` pushes the storm apart and thins it: a little when a way in opens, and right away when the lighthouse is
    // lit. Squared, so a storm that has only been parted still stands on both sides of the castle.
    const spread = roll * roll * 120
    ctx.save()
    ctx.globalAlpha *= 1 - roll * roll
    for (const s of [-1, 1]) {
      const lobes = [
        [22, -7, 9],
        [36, -12, 12],
        [46, -20, 17],
        [61, -25, 15],
        [74, -21, 10],
        [59, -13, 14],
        [38, -9, 11],
      ]
      for (let layer = 0; layer < 3; layer++)
        for (const [u, v, r] of lobes) {
          const x = s * (u + spread + Math.sin(t + u) * 2),
            y = v + Math.cos(u + t) * 2
          oval(x, y - layer * 3, r, r * 0.72, ['#3b3763', '#62528e', '#8a79b8'][layer])
        }
      for (const [u, v, r] of lobes) {
        oval((u + spread) * s, v - 4, r * 0.82, r * 0.59, '#7061a4')
        oval((u + spread) * s + 4, v - 2, r * 0.76, r * 0.45, '#564a8a')
        box((u + spread) * s, v + 6, r, 1, '#8874bc')
      }
      const x = s * 62
      if ((t + s + 1) % 4 < 0.76)
        shape('#fff3a0', x, -20, x - 9, -3, x - 2, -4, x - 10, 12, x + 7, -9, x, -8, x + 6, -20)
    }
    ctx.restore()
  }
  if (index === 3 && complete) {
    // Each of the five lenses follows its matching village lantern.
    const y = -77
    box(-34, y - 8, 94, 17, ink)
    box(-33, y - 7, 92, 15, bronze)
    box(-32, y - 5, 90, 11, '#303065')
    box(-33, y - 7, 92, 1, sun)
    repairs.lights.forEach((lit, i) => {
      const x = 13 + 18 * (i - 2)
      if (lit) {
        shape('#fff1a550', x - 3, y, x - 12, y - 24, x + 12, y - 24, x + 3, y)
        oval(x, y, 12, 12, '#ffe97852')
      }
      oval(x, y, 7, 7, ink)
      oval(x, y, 6, 6, lit ? gold : '#606592')
      oval(x, y, 5, 5, lit ? sun : '#313061')
      if (lit) oval(x, y, 3, 4, cream)
    })
  }
  if (complete) {
    box(57, -36, 2, 35, ink)
    ctx.save()
    ctx.translate(58, -36)
    if (wind === 0) ctx.rotate(Math.PI / 2)
    else ctx.scale(Math.sign(wind), 1)
    ctx.translate(-58, 29)
    shape(ink, 58, -30, 78, -28, 74, -21, 78, -15, 58, -16)
    shape('#148669', 58, -29, 76, -27, 72, -21, 76, -16, 58, -17)
    line(62, -23, 65, -20, cream, 2)
    line(65, -20, 71, -26, cream, 2)
    ctx.restore()
  }
}

// Cloud banks repeat far beyond the play area. Upper edges catch warm sunlight.
export function cloudBank(seed: number, distant: boolean) {
  const ctx = sheet(1120, 260),
    { oval, box } = painter(ctx),
    rand = rng(seed)
  ctx.translate(80, 0)
  const colors = distant
    ? ['#91c7ea', '#abdff6', '#d5f5ff', '#fffff1']
    : ['#a1bfe6', '#b7d6ef', '#dfebff', '#fff3e6']
  for (let x = 0; x < 960; x += 18) {
    const y = 92 + Math.sin(x * 0.026) * 19 + Math.cos(x * 0.013) * 26 + rand(17)
    const r = rand(28) + 14
    for (let i = 3; i >= 0; i--) {
      oval(x, y - i * 5, r + 8, r * 0.78, colors[i])
      oval(x + 18, y + 7 - i * 4, r * 0.72, r * 0.62, colors[i])
    }
    box(x - 9, y + 27, 19, 240, colors[0])
    for (let j = 0; j < 6; j++) box(x + rand(24), y + rand(31), rand(27), 1, colors[1])
  }
  const tile = sheet(960, 260)
  for (const offset of [-960, 0, 960]) tile.drawImage(ctx.canvas, offset - 80, 0)
  return tile.canvas
}

export function farSpires() {
  const ctx = sheet(960, 220),
    { shape, box, oval } = painter(ctx),
    rand = rng(867)
  for (let i = 0; i < 12; i++) {
    const x = rand(870) + 45,
      y = rand(99) + 63,
      w = rand(30) + 12
    const shade = i % 2 ? '#699bd0' : '#79aed9'
    shape(shade, x - w, y, x + w, y, x + w * 0.4, y + 47, x - 4, y + 81, x - w * 0.5, y + 44)
    shape('#8ec7e4', x - w, y, x - 4, y, x - 4, y + 81, x - w * 0.5, y + 44)
    for (let k = 0; k < 8; k++) {
      const u = x - w * 0.76 + rand(w * 1.52),
        h = rand(34),
        r = rand(6) + 4
      shape(shade, u - r, y, u - r * 0.6, y - h, u, y - h * 1.6, u + r, y)
      shape('#87bde1', u - r, y, u - r * 0.6, y - h, u, y - h * 1.6, u - 1, y)
      oval(u, y, 6, 4, shade)
    }
    oval(x, y, w, 5, shade)
    box(x - w * 0.54, y, 2, 64, '#b7ebf5')
    box(x - w * 0.54 + 5, y, 1, 46, '#b7ebf5')
  }
  return ctx.canvas
}

const dusk: HTMLCanvasElement[] = []
/** The moored ship before anyone can fly it: lamps out, sails slack, the colours gone dim. */
export function skyshipDusk(frame: number): HTMLCanvasElement {
  const f = Math.floor(frame) & 3
  if (dusk[f]) return dusk[f]
  const base = skyship(f)
  const ctx = sheet(base.width, base.height)
  ctx.drawImage(base, 0, 0)
  ctx.globalCompositeOperation = 'source-atop'
  ctx.fillStyle = '#2b3470a6'
  ctx.fillRect(0, 0, base.width, base.height)
  return (dusk[f] = ctx.canvas)
}

let valley: HTMLCanvasElement | undefined
/**
 * Sunleaf Valley seen from just above, for the moment of takeoff: rolling green hills, the river, a cottage
 * and the two mooring posts. 720 wide and 260 high; the ship's hull rests at the top of the centre.
 */
export function valleyFromAbove(): HTMLCanvasElement {
  if (valley) return valley
  const ctx = sheet(720, 260)
  const { box, oval, shape, line } = painter(ctx)
  const rand = rng(4172)
  const top = 34
  box(0, top, 720, 226, '#5aa84a')
  for (const [x, y, w, h, c] of [
    [90, top + 4, 190, 28, '#8ed15a'],
    [320, top + 12, 230, 34, '#7cc855'],
    [600, top + 2, 190, 26, '#8ed15a'],
    [200, top + 70, 260, 46, '#4b9a46'],
    [500, top + 90, 260, 52, '#438d44'],
    [60, top + 130, 200, 60, '#3d8442'],
    [380, top + 170, 360, 60, '#37793f'],
  ] as const)
    oval(x, y, w, h, c)
  // River
  for (let x = 0; x < 720; x += 2) {
    const y = top + 38 + Math.sin(x * 0.02) * 9 + x * 0.05
    box(x, y, 2, 7, '#3aa0cf')
    box(x, y, 2, 2, '#9fe3f5')
  }
  // Trees and fences
  for (let i = 0; i < 46; i++) {
    const x = rand(700) + 10,
      y = top + 20 + rand(210)
    if (Math.abs(x - 360) < 62 && y < top + 42) continue
    oval(x, y + 5, 7, 3, '#2d6a3c')
    box(x - 1, y, 3, 6, '#5b3a2e')
    oval(x, y - 3, 7, 7, '#2f7a3a')
    oval(x - 1, y - 5, 5, 5, '#4da148')
  }
  // The cottage on the left, and a windmill sail on the right
  box(168, top + 54, 28, 18, '#e8d4a8')
  shape('#c0463f', 164, top + 55, 182, top + 40, 200, top + 55)
  box(178, top + 62, 7, 10, '#6b3f2a')
  box(560, top + 50, 12, 24, '#f2e4c4')
  line(566, top + 48, 580, top + 36, '#7a5438', 2)
  line(566, top + 48, 552, top + 60, '#7a5438', 2)
  // Mooring posts and the landing green the ship rested on
  oval(360, top + 4, 54, 9, '#6fbe52')
  for (const x of [330, 390]) {
    box(x - 2, top - 8, 5, 14, '#5b3a2e')
    box(x - 3, top - 9, 7, 3, '#b8854f')
  }
  for (let i = 0; i < 90; i++) box(rand(720), top + 8 + rand(240), 1, 2, '#9edc6e')
  valley = ctx.canvas
  return valley
}
