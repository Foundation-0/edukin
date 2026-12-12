import { painter, rng, sheet } from './pixel'

const greens = [
  ['#164942', '#19604c', '#207553', '#33904d', '#55ac4c', '#87c845', '#b8df5c', '#e0ef78'],
  ['#174549', '#185850', '#1d7458', '#268c57', '#39a557', '#69c551', '#a0d955', '#c3e76c'],
  ['#29493d', '#276146', '#388348', '#58a13d', '#80bc3f', '#a6d840', '#cce55b', '#f1f780'],
  ['#303957', '#3f4f77', '#53638a', '#637ba1', '#789bc2', '#8db7d9', '#b4d9ee', '#e8f7ff'],
  ['#473947', '#753945', '#a84c39', '#d96232', '#eb8633', '#ffaf38', '#ffd353', '#ffea85'],
]
export function foliage(seed: number, style: number, bush = false) {
  const random = rng(seed),
    R = (n: number) => Math.floor(random(n))
  const ctx = sheet(bush ? 46 : 90, bush ? 35 : 105),
    { box, oval, shape, line } = painter(ctx)
  const colors = greens[style],
    x = ctx.canvas.width / 2,
    y = ctx.canvas.height - 1
  ctx.translate(x, y)
  if (!bush) {
    shape(
      '#39363a',
      -14,
      1,
      -8,
      -5,
      -6,
      -23,
      -13,
      -39,
      12,
      -39,
      6,
      -21,
      8,
      -6,
      14,
      0,
      7,
      0,
      3,
      -1,
      1,
      1,
      -3,
      0,
      -7,
      -1,
    )
    shape('#724435', -10, -1, -6, -6, -5, -27, 5, -27, 6, -7, 10, -2, 3, -5, 2, -1, -1, -2, -4, -3)
    shape('#a86038', -9, -2, -6, -6, -4, -20, -1, -16, -3, -6, -3, -4)
    line(-6, -4, -4, -11, '#ce884a')
    line(4, -5, 2, -14, '#4e3435', 2)
    line(2, -9, 2, -21, '#513137')
    line(-2, -2, 0, -7, '#462b2e')
    shape('#583537', -5, -10, -16, -22, -18, -31, -3, -23, 5, -15, 17, -29, 18, -23, 4, -8)
    line(-12, -21, -5, -15, '#b57639', 2)
    for (let i = 0; i < 12; i++) {
      let tx = R(30) - 15
      line(tx, -1, tx + R(5) - 2, -1 - R(4), colors[3])
    }
  }
  // Build the canopy from overlapping, shaded sprays. Highlights face northwest.
  function spray(cx: number, cy: number, rx: number, ry: number, light: number) {
    const edges: Array<number[]> = []
    for (let i = 0; i < 16; i++) {
      const a = (i * Math.PI) / 8,
        r = 0.76 + random(0.19)
      edges.push([Math.round(cx + Math.cos(a) * rx * r), Math.round(cy + Math.sin(a) * ry * r), 2 + R(4)])
    }
    oval(cx, cy, rx, ry, colors[0])
    for (const [px, py, d] of edges) oval(px, py, d, d - 1, colors[0])
    for (const [px, py, d] of edges) oval(px, py - 1, d - 1, d - 2, colors[light - 2])
    oval(cx, cy - 1, rx - 1, ry - 1, colors[light - 2])
    oval(cx - 1, cy - 2, rx - 2, ry - 2, colors[light - 1])
    for (let j = 0; j < Math.round(rx * ry * 0.56); j++) {
      const dx = R(rx * 2) - rx,
        dy = R(ry * 2) - ry
      if ((dx / rx) ** 2 + (dy / ry) ** 2 > 1) continue
      const px = cx + dx,
        py = cy + dy
      const shade = Math.min(
        7,
        Math.max(1, light + Math.floor(0.3 - (dy / ry) * 1.7 - (dx / rx) * 0.7 + random(1.55) - 0.8)),
      )
      const color = colors[shade]
      const size = 2 + R(4)
      box(px - size / 2, py, size, 2, color)
      box(px - 1, py - 1, 2 + R(2), 1, color)
      if (R(2)) box(px - size / 2 - 1, py + 1, 2, 2, color)
      if (R(3) === 0) box(px + 1, py + 1, 2, 1, colors[shade - 1])
    }
    for (let i = 0; i < rx; i++) {
      const u = R(rx * 1.6) - rx * 0.8,
        v = cy - ry * Math.sqrt(1 - (u / rx) ** 2) + R(6) - 1
      const color = colors[Math.min(light + 1 + R(2), 7)]
      box(cx + u, v, 3, 1, color)
      box(cx + u + 1, v - 1, 2, 1, color)
    }
  }
  if (bush) {
    spray(-10, -8, 8, 6, 3)
    spray(10, -9, 8, 7, 3)
    spray(0, -13, 10, 10, 4)
    spray(-7, -7, 7, 5, 4)
  } else {
    const extra = R(9)
    for (const [cx, cy, rx, ry, l] of [
      [0, -30, 19, 13, 2],
      [-18, -34, 15, 13, 3],
      [17, -33, 14, 12, 2],
      [24, -44, 12, 11, 3],
      [-23, -46, 13, 12, 3],
      [6, -47, 19, 16, 3],
      [-9, -38, 14, 11, 3],
      [12, -58, 17, 14, 4],
      [-13, -58, 16, 14, 4],
      [0, -67 - extra, 15, 13, 5],
      [-3, -54, 12, 9, 4],
    ]) {
      spray(cx + R(5) - 2, cy + R(5) - 2, rx, ry, l)
    }
  }
  return ctx.canvas
}

export function stone(seed: number, crystal = false) {
  const random = rng(seed),
    ctx = sheet(44, 42),
    { shape, box, line } = painter(ctx)
  ctx.translate(22, 40)
  const rock = (x: number, y: number, s: number) => {
    ctx.save()
    ctx.translate(x, y)
    const poly = (c: string, ...pts: number[]) => shape(c, ...pts.map((n) => Math.round(n * s)))
    poly('#38525b', -17, 0, -18, -6, -13, -15, -6, -19, 5, -19, 12, -15, 17, -5, 15, -1, 8, 1, -8, 2)
    poly('#727c86', -15, -1, -16, -6, -11, -14, -5, -17, 5, -18, 11, -14, 15, -5, 13, -2, 4, 0)
    poly('#596777', -5, 0, 2, -6, 6, -15, 11, -13, 14, -5, 12, -2, 6, -1)
    poly('#97a2a1', -15, -6, -11, -14, -5, -17, 5, -17, 7, -13, 3, -7, -4, -5, -9, -7)
    poly('#c8c9b1', -12, -11, -9, -15, -4, -17, 5, -17, 0, -13, -7, -12)
    poly('#e3ddba', -9, -14, -5, -17, 3, -17, -3, -15)
    line(-4 * s, -5 * s, 3 * s, -7 * s, '#808987')
    for (let i = 0; i < 7; i++) box((random(18) - 9) * s, (-2 - random(10)) * s, 2, 1, '#45526866')
    ctx.restore()
  }
  rock(0, -3, 1)
  if (crystal) {
    for (const [x, y, tilt, h] of [
      [-9, -9, -4, 15],
      [7, -10, 5, 19],
      [0, -12, 0, 26],
    ]) {
      shape('#313663', x - 5, y, x - 6 + tilt, y - h + 7, x + tilt, y - h, x + 6 + tilt, y - h + 7, x + 5, y)
      shape(
        '#9759d9',
        x - 4,
        y,
        x - 4 + tilt,
        y - h + 7,
        x + tilt,
        y - h + 2,
        x + 4 + tilt,
        y - h + 7,
        x + 4,
        y,
      )
      shape('#643fb4', x, y, x + tilt, y - h + 7, x + 4 + tilt, y - h + 7, x + 4, y)
      line(x - 3 + tilt, y - h + 7, x - 2, y - 5, '#f8d6ff', 2)
      line(x - 3 + tilt, y - h + 6, x + tilt, y - h + 2, '#f9fcff')
    }
  }
  rock(11, -1, 0.49)
  rock(-12, -1, 0.39)
  return ctx.canvas
}
