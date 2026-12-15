import { sheet, painter, rng, type Ctx } from './pixel'
import { bridges, river, riverWidth, water, halfW, halfH, trails } from '../land'
import type { Season } from '../living/types'

function noise(seed: number) {
  const rnd = rng(seed)
  const values = Float32Array.from({ length: 512 * 512 }, () => rnd() - 0.5)
  return (x: number, y: number, s: number) => {
    x /= s
    y /= s
    const ix = Math.floor(x),
      iy = Math.floor(y),
      a = x - ix,
      b = y - iy
    const v = (u: number, w: number) => values[(u & 511) + (w & 511) * 512]
    return (
      ((1 - a) * v(ix, iy) + a * v(ix + 1, iy)) * (1 - b) +
      ((1 - a) * v(ix, iy + 1) + a * v(ix + 1, iy + 1)) * b
    )
  }
}

const grasses = [
  [0x60b451, 0x75c653, 0x88cf56, 0x92d558, 0x9ddc5b, 0xafe268, 0xb9e76a],
  [0x57a78f, 0x6fb897, 0x7bc8a4, 0x85d2aa, 0x9bdab3, 0xaee2bb, 0xb7e9bb],
  [0x599b67, 0x68ad72, 0x7cbd70, 0x8bca71, 0x96d279, 0xa9d97b, 0xb6df86],
  [0x98ac46, 0xa7b84a, 0xbec854, 0xcbd359, 0xd6d95d, 0xe4dd63, 0xece76b],
]
export function paintField() {
  const width = halfW * 2,
    height = halfH * 2
  const ctx = sheet(width, height),
    path = sheet(width, height),
    random = rng(813),
    n = noise(9341)
  path.translate(halfW, halfH)
  path.lineCap = 'round'
  for (const [w, t] of [
    [49, 50],
    [42, 110],
    [36, 156],
    [30, 205],
    [22, 253],
  ]) {
    path.strokeStyle = 'rgb(' + t + ',0,0)'
    path.lineWidth = w
    for (const route of trails) path.stroke(new Path2D(route))
  }
  const mask = path.getImageData(0, 0, width, height).data
  const img = ctx.createImageData(width, height),
    data = img.data
  for (let y = -halfH; y < halfH; y++) {
    const middle = river(y),
      half = riverWidth(y)
    for (let x = -halfW; x < halfW; x++) {
      const idx = (x + halfW + (y + halfH) * width) * 4
      const ripple = n(x * 0.4, y, 4),
        f = n(x, y, 4),
        b = n(x, y, 17),
        c = n(x, y, 65)
      const grass =
        grasses[y + b * 42 + c * 44 < -215 ? 1 : x + c * 70 < -280 ? 2 : y + c * 100 > 190 ? 3 : 0]
      const g = Math.max(0, Math.min(6, Math.floor(3.45 + f * 1.8 + b * 3.2 + c * 3.9)))
      const bank = Math.abs(x - middle) - half + f * 4 + ripple * 2
      const p = mask[idx] + n(x + 133, y, 13) * 119 + f * 115 + random(22)
      let color = grass[g]
      if (bank < 5) {
        const depth = bank + ripple * 5
        if (bank < 0)
          color =
            depth < -20
              ? 0x279cd1
              : depth < -13
                ? 0x2ba9d7
                : depth < -7
                  ? 0x33b9de
                  : depth < -3
                    ? 0x40cde2
                    : 0x77e6e1
        if (bank >= -1 && bank < 0.25) color = 0xcef7d2
        if (bank >= 0.25) color = bank < 1.45 ? 0x45867a : bank < 3.6 ? 0x8a7346 : 0xdeb966
      } else if (mask[idx] > 10 && p > 60) {
        color = p < 90 ? 0xc4c25e : p < 115 ? 0xe5be68 : p < 158 ? 0xefca74 : p < 225 ? 0xf8d787 : 0xffe29a
        if (random() < 0.035) color = 0xeec77c
      }
      data[idx] = color >> 16
      data[idx + 1] = (color >> 8) & 255
      data[idx + 2] = color & 255
      data[idx + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  ctx.translate(halfW, halfH)
  const { box, oval, line } = painter(ctx)
  const R = (k: number) => Math.floor(random(k))
  function tuft(x: number, y: number, tall = false) {
    const shift = y < -208 || x < -268,
      autumn = y > 191
    const shade = shift ? '#338874' : autumn ? '#9aa83e' : '#4ba342'
    const mid = shift ? '#60b687' : autumn ? '#b6c13f' : '#6cbc43'
    const hi = shift ? '#b1e5aa' : autumn ? '#f6e96c' : '#c4e959'
    const len = tall ? 5 + R(4) : 2 + R(2)
    if (tall) oval(x, y, 5, 2, shade)
    for (const d of [-1, 0, 1]) {
      const h = len - R(2),
        tip = x + d * (tall ? 4 : 3),
        base = x + d * 2
      line(base, y, tip, y - h, tall ? shade : mid, tall ? 2 : 1)
      line(base - 1, y - 1, tip - 1, y - h - 1, tall ? mid : hi, tall ? 2 : 1)
      if (tall) box(tip - 1, y - h - 2, 2, 2, hi)
    }
  }
  const spot = (x: number, y: number) => mask[(x + halfW + (y + halfH) * width) * 4]
  for (let i = 0; i < 26500; i++) {
    const x = R(width) - halfW,
      y = R(height) - halfH
    const p = spot(x, y)
    if (water(x, y)) {
      if (R(6) === 1) {
        box(x, y, R(7) + 2, 1, '#b2ffff66')
        box(x + 3, y - 1, R(4) + 1, 1, '#ffffff55')
      }
    } else if (p > 120) {
      const k = R(6)
      if (k <= 3) box(x, y, 1 + R(4), 1, k < 2 ? '#dca75588' : '#fff1b8')
      else if (k === 5) {
        const w = 2 + R(3)
        oval(x, y, w, 1, '#dcad5f')
        box(x - w + 1, y - 1, w + 1, 1, '#fff0ad')
      }
    } else if (R(6) === 1 || (p > 75 && p < 120)) tuft(x, y)
    else {
      const color = R(3) ? '#36854c2b' : '#ffff933d'
      box(x, y, 1 + R(5), 1 + R(2), color)
      if (R(4) === 0) box(x + 3, y - 2, 3, 1, color)
    }
  }
  // Small meadows of tall grass.
  const patches = [
    [-132, 49, 56, 30],
    [102, -81, 43, 20],
    [80, 103, 41, 22],
    [-81, -90, 28, 19],
    [-268, -43, 32, 21],
    [285, 34, 43, 31],
  ]
  for (let i = 0; i < 95; i++) {
    const x = R(width) - halfW,
      y = R(height) - halfH
    if (Math.abs(x) > 270 || Math.abs(y) > 135) patches.push([x, y, 30 + R(28), 16 + R(22)])
  }
  for (const [cx, cy, w, h] of patches) {
    for (let y = -h; y < h; y += 4)
      for (let x = -w; x < w; x += 6) {
        const px = cx + x + R(4),
          py = cy + y + R(3)
        if ((x / w) ** 2 + (y / h) ** 2 + n(px, py, 9) < 0.94 && !water(px, py) && spot(px, py) < 50 && R(5))
          tuft(px, py, true)
      }
  }
  // Flowers, lilies and stones are specimens now (src/living/specimens.ts), so none are painted here.
  for (const y of bridges) bridge(ctx, Math.round(river(y)), y)
  return ctx.canvas
}

function bridge(ctx: Ctx, cx: number, cy: number) {
  const { box, oval } = painter(ctx),
    random = rng(cx * 29)
  ctx.save()
  ctx.translate(cx, cy)
  // No baked shadow: the world casts the deck's real one from the Sun.
  box(-56, -20, 112, 42, '#533d32')
  box(-55, 17, 110, 3, '#965736')
  for (let i = 0; i < 14; i++) {
    let x = -55 + i * 8
    box(x, -18, 7, 35, random() > 0.46 ? '#da8d4c' : '#e8a155')
    box(x, -18, 2, 35, '#ffc977')
    box(x + 6, -18, 1, 35, '#a2673b')
    box(x, -13, 7, 5, '#71423460')
    for (let k = 0; k < 6; k++) box(x + random(4) + 2, random(27) - 14, 1, 2 + random(5), '#95563688')
    box(x + 3, -14, 1, 1, '#65412e')
    box(x + 3, 10, 1, 1, '#65412e')
  }
  for (const y of [-19, 20]) {
    box(-55, y - 10, 110, 6, '#543231')
    box(-55, y - 9, 110, 3, '#bf6c38')
    box(-55, y - 9, 110, 1, '#ffcc74')
    for (let i = -3; i <= 3; i++) {
      const x = i * 18
      box(x - 4, y - 13, 9, 15, '#533330')
      box(x - 3, y - 11, 7, 12, '#99502d')
      box(x - 3, y - 9, 3, 10, '#d6813d')
      oval(x, y - 13, 4, 3, '#57392b')
      oval(x, y - 13, 3, 2, '#ffcb6c')
      box(x - 1, y - 13, 3, 1, '#c78845')
    }
  }
  ctx.restore()
}

// How the grass changes through the year. Each row is a red, green and blue gain, then how far the
// colour is pulled toward grey. Spring is the painting as it stands.
const turf: Record<Season, [number, number, number, number]> = {
  spring: [1, 1, 1, 0],
  summer: [1.02, 0.97, 0.84, 0.04],
  autumn: [1.1, 0.95, 0.76, 0.14],
  winter: [1.02, 0.94, 0.86, 0.42],
}
const seasons = new WeakMap<HTMLCanvasElement, Partial<Record<Season, HTMLCanvasElement>>>()
/**
 * The ground as it looks in a season. Only grass changes: water, soil and timber keep their colours.
 * Simplification: one tint for the whole valley, where real meadows brown and green up in patches.
 */
export function seasonGround(base: HTMLCanvasElement, season: Season): HTMLCanvasElement {
  if (season === 'spring') return base
  let made = seasons.get(base)
  if (!made) seasons.set(base, (made = {}))
  const hit = made[season]
  if (hit) return hit
  const ctx = sheet(base.width, base.height)
  ctx.drawImage(base, 0, 0)
  const img = ctx.getImageData(0, 0, base.width, base.height),
    d = img.data,
    [kr, kg, kb, grey] = turf[season]
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i],
      g = d[i + 1],
      b = d[i + 2]
    // Grass is the only thing on the ground that is clearly greener than it is blue or red.
    if (g < b + 24 || g < r - 10) continue
    const l = 0.3 * r + 0.59 * g + 0.11 * b
    d[i] = Math.min(255, (r + (l - r) * grey) * kr)
    d[i + 1] = Math.min(255, (g + (l - g) * grey) * kg)
    d[i + 2] = Math.min(255, (b + (l - b) * grey) * kb)
  }
  ctx.putImageData(img, 0, 0)
  return (made[season] = ctx.canvas)
}
