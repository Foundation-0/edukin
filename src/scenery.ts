import { foliage, stone } from './art/forest'
import { home, sign, type Block, type Point, halfW, halfH, wild, water, distance, trails } from './land'
import { cottage, signpost } from './art/village'
import { painter, rng, type Ctx } from './art/pixel'
import { paintField } from './art/terrain'

export interface Sprite extends Point {
  art: HTMLCanvasElement
  scale: number
  flip?: boolean
  priority?: number
  alpha?: number
}
export function stamp(ctx: Ctx, { x, y, art, scale, flip, alpha }: Sprite) {
  const w = Math.round(art.width * scale),
    h = Math.round(art.height * scale)
  ctx.save()
  if (alpha) ctx.globalAlpha = alpha
  ctx.translate(Math.round(x), Math.round(y))
  if (flip) ctx.scale(-1, 1)
  ctx.drawImage(art, -Math.floor(w / 2), -h, w, h)
  ctx.restore()
}

export function scenery() {
  const ground = paintField(),
    ctx = ground.getContext('2d')!
  const R = rng(768),
    rand = (n: number) => Math.floor(R(n))
  const { oval, box, line } = painter(ctx)
  const trees = Array.from({ length: 5 }, (_, style) =>
    Array.from({ length: 7 }, (_, i) => foliage(92131235 + i * 7652, style)),
  )
  const bushes = Array.from({ length: 5 }, (_, style) =>
    Array.from({ length: 4 }, (_, i) => foliage(1132 + i * 947, style, true)),
  )
  const rocks = [stone(14476), stone(82, true)]
  const sprites: Sprite[] = [],
    blocks: Block[] = []
  const block = (x: number, y: number, rx: number, ry: number) => blocks.push({ x, y, rx, ry })
  const sprite = (x: number, y: number, art: HTMLCanvasElement, scale = 1) =>
    sprites.push({ x, y, art, scale })
  function canopy(x: number, y: number, scale = 1, style = rand(3)) {
    if (y < -217) style = 3
    if (y > 214) style = 4
    const options = trees[style]
    oval(x + 6, y - 5, 32 * scale, 11 * scale, '#14564745')
    oval(x + 14, y + 1, 25 * scale, 9 * scale, '#27613c38')
    oval(x, y, 16 * scale, 5 * scale, '#1d604a63')
    sprite(x, y, options[rand(options.length)], scale)
    block(x, y - 8, 13 * scale, 10 * scale)
  }
  function bush(x: number, y: number, scale = 1) {
    const opts = bushes[y < -218 ? 3 : y > 215 ? 4 : rand(3)]
    oval(x + 2, y - 1, 20 * scale, 5 * scale, '#25593e55')
    sprite(x, y, opts[rand(opts.length)], scale)
    block(x, y - 4, 12 * scale, 5 * scale)
  }
  function rock(x: number, y: number, crystal = false, scale = 1) {
    oval(x + 3, y - 1, 21 * scale, 6 * scale, '#25593e65')
    sprite(x, y, rocks[+crystal], scale)
    block(x, y - 5, 16 * scale, 8 * scale)
  }
  const path = new Path2D(trails.join(' '))
  ctx.lineWidth = 66
  function clear(x: number, y: number) {
    return (
      !ctx.isPointInStroke(path, x + halfW, y + halfH) &&
      !water(x, y) &&
      !water(x - 22, y) &&
      !water(x + 22, y) &&
      wild.every((p) => distance(p, { x, y }) > 53)
    )
  }
  // The north cliff, orchard and crystal grove have different foliage.
  for (let iy = -halfH + 2; iy < halfH + 80; iy += 36) {
    for (let ix = -halfW; ix < halfW + 10; ix += 46) {
      const x = ix + rand(24),
        y = iy + rand(18)
      if (Math.abs(x) < 305 && y > -175 && y < 222) continue
      if (!clear(x, y)) continue
      const edge = Math.abs(x) > halfW - 83 || Math.abs(y) > halfH - 65
      const thicket = Math.sin(x / 70 + y / 32) + Math.sin(y / 53 - x / 70) > -0.2
      if (edge || (thicket && rand(5) > 0)) canopy(x, y, 0.78 + R(0.42))
      else if (x < -240 && rand(2) === 0) rock(x, y, true, 0.8 + R(0.55))
      else if (rand(4) === 0) bush(x, y)
      else if (rand(6) === 1) rock(x, y, false, 0.5 + R(0.52))
    }
  }
  for (const [x, y, s] of [
    [-285, -78, 1.1],
    [-252, -110, 1.2],
    [-217, -130, 1.03],
    [-166, -149, 1.1],
    [-112, -138, 1.12],
    [-67, -122, 0.98],
    [-36, -154, 1.22],
    [-231, -53, 1.05],
    [-280, -34, 0.95],
    [-80, -102, 0.88],
    [68, -141, 1.18],
    [113, -122, 0.95],
    [142, -157, 1.06],
    [255, -133, 0.96],
    [297, -98, 1.2],
    [233, -88, 0.98],
    [274, -60, 1.05],
    [289, -29, 0.92],
    [-278, 75, 1.04],
    [-240, 105, 1.13],
    [-285, 134, 1.06],
    [-189, 145, 1.16],
    [-245, 159, 1.05],
    [-151, 167, 0.97],
    [-100, 192, 1.04],
    [-269, 212, 1.2],
    [-210, 195, 0.92],
    [-161, 218, 1.04],
    [-82, 222, 1.03],
    [65, 190, 1.05],
    [123, 203, 1.03],
    [286, 107, 1.18],
    [255, 141, 1.04],
    [306, 170, 0.96],
    [222, 172, 1.15],
    [272, 203, 1.09],
  ])
    canopy(x, y, s)
  for (const [x, y, s] of [
    [-261, -37, 1],
    [-220, -40, 0.8],
    [-87, -59, 0.9],
    [-76, -65, 0.78],
    [-48, -105, 1.04],
    [-30, -115, 0.9],
    [42, -119, 0.92],
    [113, -103, 0.86],
    [127, -87, 0.75],
    [267, -30, 1],
    [248, -34, 0.8],
    [-213, 57, 0.91],
    [-186, 70, 1.1],
    [-165, 91, 1.1],
    [-143, 105, 0.86],
    [-92, 150, 1.21],
    [-71, 163, 0.73],
    [116, 147, 1],
    [104, 153, 0.85],
    [78, 165, 0.94],
    [242, 108, 0.97],
    [276, 69, 0.9],
  ])
    bush(x, y, s)
  for (const [x, y, s] of [
    [-210, 40, 0.8],
    [-185, 54, 0.5],
    [-63, -92, 0.6],
    [99, -110, 0.57],
    [136, 42, 0.46],
    [233, -47, 0.8],
    [-71, 131, 0.68],
    [64, 146, 0.82],
    [244, 76, 1.05],
    [-106, -58, 0.53],
  ])
    rock(x, y, false, s)
  rock(-412, -155, true, 1.4)
  rock(-331, -132, true)
  // The last few steps to the cottage and the garden fence.
  const { x, y } = home
  oval(x + 5, y - 7, 60, 13, '#26684355')
  for (let i = 0; i < 4; i++) {
    box(x - 25 + i * 3, y - 1 + i * 5, 18, 4, '#998554')
    box(x - 24 + i * 3, y - 1 + i * 5, 16, 3, '#e9d69d')
  }
  sprite(x, y, cottage())
  block(x, y - 28, 52, 29)
  sprite(sign.x, sign.y, signpost())
  oval(sign.x, sign.y, 7, 2, '#25654d77')
  block(sign.x, sign.y - 3, 5, 4)
  const fence = (x: number, y: number, n: number) => {
    const w = 17 * n
    for (const j of [5, 11]) {
      box(x, y - j, w, 5, '#663d36')
      box(x, y - j, w, 3, '#c5753b')
      box(x, y - j, w, 1, '#ffca75')
    }
    for (let i = 0; i <= w; i += 17) {
      const u = x + i
      oval(u + 2, y + 1, 6, 2, '#44734564')
      box(u - 3, y - 15, 7, 18, '#563c32')
      box(u - 2, y - 14, 5, 16, '#995836')
      box(u - 2, y - 14, 3, 14, '#cf8146')
      box(u - 2, y - 14, 5, 2, '#ffd991')
      box(u - 1, y - 10, 2, 2, '#915338')
    }
    block(x + w / 2, y - 3, w / 2 + 3, 5)
  }
  fence(-247, -28, 3)
  fence(-117, -37, 3)
  fence(242, -16, 4)
  // A ring of standing stones on Starfall Ridge.
  for (let i = 0; i < 9; i++) {
    const a = (i * Math.PI) / 6 + Math.PI * 0.84
    const sx = -77 + Math.cos(a) * 54,
      sy = -328 + Math.sin(a) * 37
    rock(sx, sy, true, 0.92 + R(0.4))
  }
  for (const [u, v] of [
    [-230, 18],
    [-110, 92],
    [81, -114],
    [37, 103],
    [140, 102],
    [-58, -62],
    [255, 121],
    [-361, -39],
    [269, -135],
  ]) {
    for (let i = 0; i < 3; i++) {
      const a = u + rand(13),
        b = v + rand(8)
      line(a, b, a, b - 5, '#683d39', 2)
      line(a, b - 1, a, b - 4, '#ffe5ac')
      oval(a, b - 5, 3, 2, '#b84035')
      box(a - 2, b - 6, 4, 2, '#fc6540')
      box(a - 1, b - 7, 2, 2, '#fff3ce')
    }
  }
  sprites.sort((a, b) => a.y - b.y)
  return { ground, sprites, blocks }
}
