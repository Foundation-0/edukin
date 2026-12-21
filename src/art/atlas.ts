import { painter, rng } from './pixel'

/** Painted once at native resolution. The buttons on the page own the stops. */
export function drawAtlas(canvas: HTMLCanvasElement): void {
  canvas.width = 480
  canvas.height = 216
  const ctx = canvas.getContext('2d')!
  const { box, oval, line, shape } = painter(ctx)
  const random = rng(78427)
  const roll = (n: number) => Math.floor(random(n))
  const ink = '#38334b',
    wood = '#884738',
    gold = '#ffbf39',
    cream = '#fff4c8'
  const foam = '#d9fff1'
  function sparkle(x: number, y: number, c = foam) {
    box(x - 1, y, 3, 1, c)
    box(x, y - 2, 1, 5, c)
  }

  // Broad bands of deep water and scattered wavelets.
  const sea = ['#247eb3', '#228dbd', '#229dc6', '#23abcb', '#2bbbd1', '#37c7d2']
  for (let y = 0; y < 216; y += 2) {
    for (let x = 0; x < 480; x += 4) {
      const v = Math.sin(x / 46 + y / 13) + Math.cos(x / 28 - y / 24) + 0.6 * Math.sin(x / 12 + y / 7)
      box(x, y, 4, 2, sea[Math.floor(3 + v)])
    }
  }
  for (let i = 0; i < 660; i++) {
    const x = roll(480),
      y = roll(216)
    const c = ['#066a9e55', '#6aeeec77', '#86faf788'][roll(3)]
    box(x, y, 2 + roll(7), 1, c)
    if (roll(4) === 0) box(x + 4, y - 2, 3, 1, c)
    if (roll(13) === 0) sparkle(x, y)
  }

  function cloud(x: number, y: number) {
    for (const [dx, dy, w, h] of [
      [-11, 0, 10, 5],
      [9, -2, 9, 6],
      [-1, -5, 11, 9],
      [0, 1, 22, 4],
    ]) {
      oval(x + dx + 3, y + dy + 8, w, h, '#1b86b3')
      oval(x + dx, y + dy, w, h, '#abebf6')
      oval(x + dx, y + dy - 2, w, h - 1, '#f5fffb')
    }
    box(x - 16, y - 4, 30, 4, '#f5fffb')
    box(x - 14, y + 1, 27, 2, '#d8fbff')
  }
  cloud(75, 3)
  cloud(7, 184)
  cloud(280, 216)
  cloud(427, 6)
  cloud(473, 187)
  for (const [x, y] of [
    [69, 39],
    [79, 34],
    [205, 83],
    [214, 79],
    [303, 163],
    [315, 160],
    [440, 67],
  ]) {
    line(x - 3, y - 2, x, y, foam)
    line(x, y, x + 3, y - 2, foam)
  }

  // Each column of the shoreline is cut from overlapping shelves. Extrude
  // its south face into rock, then ring the foot in sand and shallow water.
  function island(x: number, y: number, w: number, h: number, depth: number) {
    const columns = []
    for (let dx = -w; dx <= w; dx += 2) {
      const a = dx / w
      const span = Math.sqrt(1 - a * a)
      const warp = Math.sin(a * 7 + x) * h * 0.15
      const top = y + Math.round((warp - h * span * (1 + 0.15 * Math.cos(a * 14))) / 2) * 2
      const foot = y + Math.round((warp + h * span * (1 + 0.12 * Math.cos(a * 13 + y))) / 2) * 2
      columns.push({ u: x + dx, top, foot })
    }
    for (const [pad, c] of [
      [11, '#25d1d5'],
      [8, '#50e6dc'],
      [5, foam],
      [3, '#f6bb6d'],
      [2, '#ffea98'],
    ] as const) {
      for (const { u, top, foot } of columns) {
        const d = Math.round(pad * 0.62)
        box(u - pad, top - d, pad * 2 + 2, foot - top + depth + d * 2 + 2, c)
      }
    }
    let rock = wood
    for (const { u, top, foot } of columns) {
      if (roll(3) === 0) rock = ['#aa5941', '#cc7346', '#e28e53', '#995040'][roll(4)]
      box(u, top, 2, foot - top + depth + 1, '#743d3d')
      box(u, foot, 2, depth - 1, rock)
      if (roll(2)) box(u, foot + roll(depth), 2, 1, '#f4ac60')
      box(u, top, 2, foot - top + 3, '#307a43')
      box(u, top, 2, foot - top + 1, '#68b844')
      box(u, top, 2, foot - top, '#c4e95a')
      box(u, top + 2, 2, Math.max(0, foot - top - 3), '#96d649')
      for (let v = top + 3; v < foot - 3; v += 4) {
        if (!roll(3)) box(u, v + roll(3), 2 + roll(3), 1, roll(2) ? '#bfea59' : '#77c147')
        if (!roll(21)) {
          box(u, v, 1, 2, '#388d46')
          box(u, v - 1, 2, 2, [cream, '#ff7652', '#ffdb38'][roll(3)])
        }
      }
      if (!roll(3)) box(u, foot + depth + 6 + roll(4), 3 + roll(3), 1, foam)
    }
  }
  const leaves = [
    ['#1b5350', '#207c4a', '#40ad44', '#91d847', '#d5ec60'],
    ['#1a4b56', '#1b7761', '#1ba465', '#47d578', '#aeed74'],
    ['#723444', '#b44236', '#ec682f', '#ffae35', '#ffdf5e'],
    ['#53365e', '#983b79', '#df579a', '#ff8eac', '#ffdac5'],
    ['#423567', '#5b4191', '#865dd7', '#bf8bff', '#ffd4f7'],
  ]
  function crown(x: number, y: number, r: number, style: number) {
    const c = leaves[style]
    oval(x, y, r, r - 1, c[0])
    oval(x, y - 1, r - 1, r - 2, c[1])
    oval(x - 1, y - 2, r - 2, r - 3, c[2])
    oval(x - 1, y - 3, r - 3, Math.max(1, r - 5), c[3])
    for (let i = 0; i < r; i++) {
      box(x - r / 2 + roll(r), y - roll(r - 2), 2, 1, c[2 + roll(3)])
    }
  }
  function tree(x: number, y: number, style: number, r = 6) {
    oval(x + 1, y, r, 2, '#549d42')
    box(x - 1, y - 6, 3, 7, ink)
    box(x - 1, y - 5, 1, 5, '#bf7642')
    crown(x, y - r - 3, r, style)
  }
  for (const [x, y] of [
    [25, 38],
    [216, 19],
    [139, 173],
    [264, 186],
    [360, 181],
  ]) {
    island(x, y, 15, 7, 4)
    tree(x + 4, y, 1, 5)
    tree(x - 4, y + 2, 0, 7)
  }
  island(62, 141, 48, 24, 9)
  island(144, 65, 43, 19, 8)
  island(245, 129, 47, 22, 10)
  island(331, 59, 43, 19, 8)
  island(415, 125, 48, 23, 10)
  for (const [x, y, s, r] of [
    [29, 135, 1, 8],
    [40, 129, 0, 9],
    [32, 143, 0, 6],
    [86, 128, 2, 7],
    [93, 136, 0, 6],
    [115, 61, 2, 8],
    [124, 55, 2, 6],
    [170, 57, 0, 7],
    [178, 64, 1, 5],
    [211, 127, 0, 7],
    [220, 118, 1, 8],
    [271, 116, 2, 6],
    [277, 124, 0, 8],
    [303, 55, 4, 7],
    [312, 49, 3, 6],
    [357, 51, 4, 8],
    [363, 59, 3, 6],
    [384, 124, 3, 7],
    [392, 118, 4, 7],
    [445, 117, 3, 8],
    [451, 125, 4, 6],
  ])
    tree(x, y, s, r)

  function flag(x: number, y: number, color: string) {
    box(x, y - 22, 2, 22, ink)
    box(x - 1, y - 24, 4, 3, gold)
    shape(ink, x + 2, y - 21, x + 14, y - 21, x + 11, y - 17, x + 14, y - 13, x + 2, y - 13)
    shape(color, x + 2, y - 20, x + 12, y - 20, x + 9, y - 17, x + 12, y - 14, x + 2, y - 14)
    box(x + 4, y - 19, 2, 4, cream)
  }

  // Sunleaf cottage
  oval(63, 129, 19, 4, '#5aa345')
  box(49, 110, 28, 20, ink)
  box(51, 113, 24, 15, '#ce7c43')
  box(51, 115, 16, 13, cream)
  box(70, 97, 6, 13, ink)
  box(71, 98, 4, 9, '#ce7342')
  shape(ink, 44, 115, 56, 99, 70, 99, 82, 115, 82, 117, 44, 117)
  shape('#a92d36', 46, 115, 56, 100, 69, 100, 80, 115)
  shape('#f24935', 47, 113, 56, 100, 69, 100, 78, 113)
  for (let i = 0; i < 4; i++) box(56 - i * 2, 100 + i * 3, 13 + i * 4, 1, '#ff8e42')
  shape(ink, 46, 116, 58, 101, 70, 116)
  shape(cream, 49, 117, 58, 104, 67, 117)
  oval(58, 112, 3, 3, wood)
  oval(58, 112, 2, 2, gold)
  box(55, 119, 7, 9, wood)
  box(56, 120, 5, 8, ink)
  box(69, 119, 5, 6, ink)
  box(70, 120, 3, 4, gold)
  for (const [x, y, r] of [
    [73, 93, 2],
    [76, 89, 3],
    [82, 85, 4],
  ])
    oval(x, y, r, r - 1, '#e3ffffbb')

  // Windmill with linen sails
  oval(144, 54, 14, 3, '#5aa345')
  shape(ink, 132, 54, 137, 29, 151, 29, 156, 54)
  shape('#d68d55', 134, 53, 138, 30, 150, 30, 154, 53)
  shape(cream, 134, 52, 138, 30, 147, 30, 148, 52)
  shape(ink, 132, 32, 144, 19, 156, 32)
  shape('#de4737', 134, 31, 144, 21, 154, 31)
  box(141, 46, 6, 7, wood)
  ctx.save()
  ctx.translate(144, 34)
  for (let i = 0; i < 4; i++) {
    line(0, 0, 17, -11, ink, 2)
    shape(wood, 5, -4, 16, -12, 20, -7, 8, 0)
    shape(cream, 6, -4, 16, -11, 19, -8, 8, -1)
    ctx.rotate(Math.PI / 2)
  }
  ctx.restore()
  oval(144, 34, 3, 3, ink)
  oval(144, 34, 2, 2, gold)

  // Arena gates
  oval(245, 116, 24, 5, '#589c47')
  for (let i = 0; i < 3; i++) {
    box(224 + i * 2, 115 - i * 3, 43 - i * 4, 3, '#686283')
    box(224 + i * 2, 115 - i * 3, 43 - i * 4, 1, '#fff1c9')
  }
  for (const x of [228, 254]) {
    flag(x + 3, 97, x === 228 ? '#ee4d3b' : '#3299f3')
    box(x, 94, 9, 17, ink)
    box(x + 1, 95, 7, 15, '#ae9cb3')
    box(x + 1, 95, 4, 15, '#ffe3ad')
    box(x - 2, 92, 13, 5, ink)
    box(x - 1, 93, 11, 3, '#fff1c9')
    box(x - 1, 98, 11, 2, gold)
  }
  for (const [r, c] of [
    [9, ink],
    [8, gold],
    [6, '#ba562f'],
    [5, ink],
  ] as const)
    oval(245, 99, r, r, c)
  shape(cream, 245, 93, 249, 99, 245, 105, 241, 99)
  box(244, 97, 3, 4, gold)

  // Copper and indigo observatory
  oval(331, 47, 17, 4, '#589c47')
  box(319, 31, 25, 17, ink)
  box(321, 32, 21, 14, '#b18787')
  box(321, 32, 15, 14, cream)
  for (const x of [323, 330, 337]) {
    box(x, 37, 4, 7, ink)
    box(x + 1, 38, 2, 4, gold)
  }
  oval(331, 30, 13, 12, ink)
  oval(331, 30, 12, 11, '#544a98')
  oval(328, 28, 8, 9, '#537cd2')
  oval(326, 24, 4, 3, '#83d8f8')
  box(316, 30, 31, 5, ink)
  box(317, 31, 29, 2, gold)
  line(331, 24, 348, 12, ink, 6)
  line(331, 24, 348, 12, '#bd6a32', 4)
  line(331, 24, 348, 12, gold, 2)
  line(346, 10, 352, 18, ink, 3)
  line(347, 10, 353, 18, cream)
  sparkle(316, 16, cream)
  sparkle(357, 23, cream)

  // A flowering mother tree shading the last stop
  oval(415, 111, 20, 5, '#568947')
  shape(ink, 400, 112, 410, 103, 407, 90, 397, 82, 412, 88, 419, 79, 420, 92, 434, 83, 420, 101, 430, 112)
  shape(wood, 404, 110, 412, 104, 409, 90, 414, 94, 418, 88, 417, 98, 426, 92, 418, 101, 424, 110)
  line(414, 95, 413, 105, '#e69352', 2)
  for (const [x, y, r, s] of [
    [415, 79, 18, 4],
    [401, 87, 11, 4],
    [430, 85, 11, 4],
    [404, 78, 12, 3],
    [425, 75, 12, 3],
    [415, 69, 13, 3],
    [415, 85, 9, 3],
  ]) {
    crown(x, y, r, s)
  }
  const bloom = rng(914)
  for (let i = 0; i < 50; i++) {
    const angle = bloom(2 * Math.PI),
      radius = Math.sqrt(bloom())
    const x = 415 + Math.cos(angle) * radius * 20
    const y = 77 + Math.sin(angle) * radius * 15
    const c = y > 86 ? '#a33785' : '#e45088'
    box(x, y, 3, 1, c)
    box(x + 1, y - 1, 2, 1, bloom() > 0.4 ? '#ffb79e' : '#ffebbb')
  }
  for (const [x, y] of [
    [394, 74],
    [403, 81],
    [412, 68],
    [422, 78],
    [434, 71],
    [425, 96],
    [399, 102],
  ])
    sparkle(x, y, cream)

  // Mechakin: a rocky islet with a signal tower and turning gears
  function gear(x: number, y: number, r: number, face: string, edge: string) {
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      const tx = x + Math.cos(a) * (r + 1),
        ty = y + Math.sin(a) * (r + 1)
      box(tx - 1, ty - 1, 3, 3, ink)
      box(tx, ty, 1, 1, edge)
    }
    oval(x, y, r + 1, r + 1, ink)
    oval(x, y, r, r, edge)
    oval(x, y - 1, r - 1, r - 1, face)
    oval(x, y, Math.max(1, r - 4), Math.max(1, r - 4), ink)
  }
  island(453, 34, 20, 10, 5)
  ctx.save()
  ctx.translate(7, 0)
  oval(446, 38, 21, 4, '#6f8ca3')
  box(430, 33, 32, 3, ink)
  box(431, 33, 30, 1, '#c5d4de')
  gear(434, 29, 5, '#e0a64a', '#a8692f')
  gear(458, 30, 4, '#cfd8de', '#7690a4')
  box(445, 10, 3, 24, ink)
  box(446, 11, 1, 22, '#8fa7b6')
  shape(ink, 439, 34, 445, 21, 448, 21, 454, 34)
  shape('#7f97a8', 441, 33, 446, 23, 447, 23, 452, 33)
  line(443, 28, 451, 28, ink, 2)
  line(442, 32, 452, 24, ink, 1)
  oval(446, 9, 3, 3, ink)
  oval(446, 9, 2, 2, '#ff5a45')
  line(439, 6, 453, 12, '#ffffff66')
  sparkle(436, 15, cream)
  sparkle(460, 18, cream)
  ctx.restore()

  function boat(x: number, y: number) {
    oval(x, y + 2, 14, 2, '#187c98')
    box(x - 14, y + 2, 10, 1, foam)
    box(x + 5, y + 2, 9, 1, foam)
    shape(ink, x - 12, y - 4, x + 12, y - 4, x + 7, y + 2, x - 7, y + 2)
    box(x - 9, y - 3, 19, 2, '#d87338')
    box(x - 1, y - 24, 2, 20, ink)
    shape(cream, x - 2, y - 21, x - 2, y - 5, x - 11, y - 5)
    shape('#ffda86', x + 1, y - 18, x + 10, y - 5, x + 1, y - 5)
    shape('#ff5037', x - 1, y - 24, x - 9, y - 22, x - 1, y - 20)
  }
  boat(52, 78)
  boat(249, 52)
  boat(182, 156)
  boat(393, 193)

  // Sample the route at even distances so the dashes survive steep turns.
  const dots: number[][] = []
  let distance = 0,
    px = 62,
    py = 145
  for (const [cx, cy, dx, dy, ex, ey] of [
    [137, 157, 84, 76, 144, 67],
    [207, 56, 176, 147, 245, 132],
    [315, 126, 261, 61, 331, 60],
    [392, 54, 357, 143, 415, 127],
  ]) {
    const ax = px,
      ay = py
    for (let i = 1; i <= 300; i++) {
      const t = i / 300,
        u = 1 - t
      const x = u ** 3 * ax + 3 * u * u * t * cx + 3 * u * t * t * dx + t ** 3 * ex
      const y = u ** 3 * ay + 3 * u * u * t * cy + 3 * u * t * t * dy + t ** 3 * ey
      distance += Math.hypot(x - px, y - py)
      if (distance % 10 < 5) dots.push([x, y])
      px = x
      py = y
    }
  }
  for (const [x, y] of dots) oval(x, y, 2, 2, '#76412d')
  for (const [x, y] of dots) box(x - 1, y - 1, 3, 3, gold)
  for (const [x, y] of dots) box(x - 1, y - 1, 2, 1, '#fffbc2')
}
