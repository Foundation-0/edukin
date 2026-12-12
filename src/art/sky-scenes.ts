import { painter, rng, sheet, type Ctx } from './pixel'

type Theme = {
  sky: string[]
  cloud: string[]
  ridges: string[]
  cliff: string[]
  leaf: string[]
  water: string[]
}
const islands: Theme[] = [
  {
    sky: ['#439edb', '#81d9f8', '#ffface'],
    cloud: ['#b9e2f3', '#e6fafb', '#fffef2'],
    ridges: ['#9dcfe2', '#69b1ce', '#518eae'],
    cliff: ['#364663', '#556985', '#839696', '#ced89e'],
    leaf: ['#175561', '#318459', '#67b84f', '#acd954', '#ffef8b'],
    water: ['#429bc0', '#71d8e3', '#def7ed'],
  },
  {
    sky: ['#447ace', '#7cdbef', '#ffefdb'],
    cloud: ['#a7caef', '#d2f3f7', '#fffaf4'],
    ridges: ['#97c2e4', '#629cc6', '#3e7aa5'],
    cliff: ['#2d4161', '#49698a', '#739baa', '#c3dbd3'],
    leaf: ['#19475e', '#177274', '#2b9e84', '#70d190', '#e9f7af'],
    water: ['#1578a2', '#20c7ca', '#b2fff6'],
  },
  {
    sky: ['#8c4a94', '#fe8463', '#ffde8c'],
    cloud: ['#cb5670', '#fa8871', '#ffbf77'],
    ridges: ['#de7166', '#ac5163', '#793b5b'],
    cliff: ['#3a2949', '#683852', '#a35659', '#ed9461'],
    leaf: ['#461d40', '#8a2642', '#d84533', '#ff7c35', '#ffcb5d'],
    water: ['#ae495a', '#f88b51', '#ffda81'],
  },
  {
    sky: ['#322268', '#7851bf', '#ffc0e0'],
    cloud: ['#7561be', '#c39def', '#ffe4fe'],
    ridges: ['#a17bd6', '#7555ae', '#493989'],
    cliff: ['#26204c', '#463572', '#7953ad', '#de9dec'],
    leaf: ['#272051', '#52358c', '#9860c3', '#dea3ff', '#fef4fc'],
    water: ['#6146a9', '#987beb', '#ffd4fb'],
  },
]

function panorama(ctx: Ctx, island: number) {
  const { shape, box, line, oval } = painter(ctx)
  const { sky, cloud, ridges, cliff, leaf, water } = islands[island]
  const random = rng(8461 + island * 2381)
  const r = (n: number) => Math.floor(random(n))
  const night = island === 3
  const dusk = island === 2
  const skyWash = ctx.createLinearGradient(0, 0, 0, 109)
  sky.forEach((color, index) => skyWash.addColorStop(index * 0.5, color))
  ctx.fillStyle = skyWash
  ctx.fillRect(0, 0, 400, 170)

  function glint(x: number, y: number, c: string) {
    box(x - 1, y, 3, 1, c)
    box(x, y - 2, 1, 5, c)
  }
  if (night)
    for (let j = 0; j < 116; j++) {
      const x = r(400),
        y = r(72)
      if (j % 11 === 0) glint(x, y, cloud[2])
      else box(x, y, 1, 1, cloud[1])
    }
  const sunX = dusk ? 165 : night ? 250 : island === 1 ? 130 : 263
  const sunY = dusk ? 52 : night ? 31 : 30
  const size = dusk ? 24 : night ? 18 : 12
  for (let s = size + 32; s > size; s -= 8) oval(sunX, sunY, s, s, '#fffdd416')
  oval(sunX, sunY, size, size, dusk ? '#ffed9b' : '#fffeed')
  if (night) oval(sunX - 6, sunY - 5, 16, 16, '#8865ce')

  function billow(x: number, y: number, w: number, h: number) {
    const lumps = Array.from({ length: 10 }, (_, j) => {
      const dx = ((j - 5) * w) / 5
      const height = Math.round(h * (1 - Math.abs(dx / w) * 0.7) * (0.55 + random(0.6)))
      return { x: x + dx, y: y - height, w: r(w / 6) + w / 6, h: height }
    })
    for (const a of lumps) oval(a.x, a.y, a.w, a.h, cloud[2])
    for (const a of lumps) oval(a.x - 2, a.y + 2, a.w, a.h, cloud[1])
    for (const a of lumps) oval(a.x - 3, a.y + 4, a.w, a.h * 0.8, cloud[0])
    for (let j = 0; j < 6; j++) box(x + r(w * 2) - w, y + r(6), r(25) + 6, 1, cloud[1])
  }
  for (let j = 0; j < 14; j++) box(r(400), r(70), r(35) + 10, 1, '#fffcd347')
  billow(33, 52, 65, 18)
  billow(368, 43, 62, 15)
  billow(106, 66, 69, 10)
  billow(278, 69, 53, 8)
  for (let j = 0; j < 6; j++) {
    const x = 123 + j * 6 + r(10),
      y = 23 + r(17)
    line(x - 3, y - 1, x, y + 1, ridges[2])
    line(x, y + 1, x + 3, y - 1, ridges[2])
  }
  // Split facets keep the far peaks cool against the warm horizon.
  for (let layer = 0; layer < 3; layer++) {
    const base = 101 + layer * 8
    const color = ridges[layer]
    for (let x = -30; x < 470; x += r(36) + 19) {
      const h = 14 + r(34) + (x < 100 || x > 295 ? 18 : 0) - layer * 3
      const y = base - h
      const w = (dusk || night ? 11 : 22) + r(34)
      shape(color, x - w, base, x - w * 0.35, y + 9, x, y, x + 5, y + 1, x + w, base, x + w, 130, x - w, 130)
      shape('#291b521e', x, y, x + 6, y + 1, x + w, base, x + 9, base, x + 1, y + 16, x + 6, y + 19)
      if (h > 46 && !dusk)
        shape(
          '#fff7ec82',
          x - w * 0.4,
          y + 11,
          x,
          y,
          x + 5,
          y + 1,
          x + w * 0.25,
          y + 12,
          x + 4,
          y + 7,
          x - 1,
          y + 13,
          x - 1,
          y + 6,
        )
      if (layer === 2)
        for (let j = 0; j < 13; j++) {
          const dx = r(w) - w / 2,
            py = y + 7 + Math.abs(dx / w) * h
          shape(color, x + dx - 2, py, x + dx, py - 4 - r(9), x + dx + 3, py)
        }
    }
    if (layer === 0) for (let j = 0; j < 9; j++) box(r(400), 79 + r(9), r(60) + 15, 1, '#fff7f340')
  }

  function crown(x: number, y: number, s: number, fruit = false) {
    oval(x, y, s, s * 0.71, leaf[0])
    for (let j = 0; j < 14; j++) {
      const dx = r(s * 1.7) - s * 0.85
      const yy = y - r(s * 0.6) + Math.abs(dx) * 0.24
      oval(x + dx, yy, s * 0.37, s * 0.34, leaf[1])
      oval(x + dx + 1, yy - 2, s * 0.31, s * 0.27, leaf[2])
      oval(x + dx + 2, yy - 3, s * 0.21, s * 0.16, leaf[3])
      if (s > 7) box(x + dx + 2, yy - 4, 2, 1, leaf[4])
    }
    if (s > 9)
      for (let j = 0; j < 16; j++) {
        const dx = r(s * 1.6) - s * 0.8
        const yy = y - r(s * 0.83) + Math.abs(dx) * 0.17
        const tone = yy < y - s * 0.42 ? 3 : 2
        box(x + dx, yy, 2 + r(3), 2, leaf[tone])
        box(x + dx + 2, yy - 1, 2, 1, leaf[tone + 1])
        box(x + dx - 1, yy + 2, 3, 1, leaf[tone - 1])
      }
    if (fruit)
      for (let j = 0; j < 8; j++) {
        const xx = x + r(s * 1.5) - s * 0.75,
          yy = y + r(s * 0.9) - s * 0.6
        oval(xx, yy, 1, 1, '#bb3943')
        box(xx, yy - 1, 2, 1, '#ff8141')
      }
  }
  function tree(x: number, y: number, s: number) {
    box(x - s * 0.14, y - s * 1.5, s * 0.26, s * 1.5, cliff[0])
    line(x, y - s * 0.5, x + s * 0.65, y - s * 1.5, cliff[0], 2)
    crown(x, y - s * 1.5, s, !island)
    crown(x - s * 0.68, y - s * 1.08, s * 0.55, !island)
  }
  function bank(left: number, right: number, y: number, depth: number) {
    const w = right - left
    shape(
      cliff[0],
      left,
      y,
      right,
      y,
      right - 6,
      y + depth * 0.55,
      left + w * 0.45,
      y + depth,
      left + 8,
      y + depth * 0.66,
    )
    for (let x = left + 2; x < right - 3;) {
      const width = 4 + r(9)
      const length = depth * (1 - Math.abs((x - left) / w - 0.5)) * (0.52 + random(0.48))
      shape(cliff[1], x, y, x + width, y, x + width - 1, y + length - 5, x + 1, y + length)
      box(x + width - 3, y, 3, length * 0.66, cliff[2])
      box(x + width - 2, y + length * 0.72, 1, 3, cliff[2])
      x += width + 1
    }
    for (let x = left; x < right; x += 6) {
      oval(x, y, 8, 4, leaf[0])
      oval(x, y - 1, 7, 3, leaf[2])
      box(x - 3, y - 4, 7, 1, leaf[3])
      if (r(3) === 1) box(x, y + 1, 2, r(6) + 3, leaf[1])
    }
  }

  function pool(y: number) {
    box(0, y, 400, 170 - y, water[0])
    for (let j = 0; j < 390; j++) {
      const x = r(400),
        yy = y + r(170 - y)
      box(x, yy, 3 + r(25), 1, Math.abs(x - sunX) < r(27) || j % 6 === 0 ? water[2] : water[1])
    }
  }
  function falls(x: number, y: number, w: number, bottom: number) {
    box(x, y, w, bottom - y, water[1])
    for (let j = 0; j < w; j += 2) box(x + j, y, 2, r(bottom - y), j % 4 ? water[0] : water[2])
    box(x, y, 1, bottom - y, water[2])
    box(x, y, w, 2, water[2])
    oval(x + w / 2, bottom, w + 7, 2, water[1])
    for (let j = 0; j < 10; j++) oval(x + r(w + 6) - 3, bottom - r(3), 3, r(4) + 1, water[2])
  }

  if (!island) {
    pool(110)
    bank(-6, 264, 100, 51)
    bank(304, 427, 85, 72)
    falls(242, 99, 13, 137)
    falls(314, 84, 8, 129)
    for (let j = 0; j < 9; j++) tree(18 + j * 18, 96 - r(4), 5 + r(5))
    for (let j = 0; j < 6; j++) tree(325 + j * 16, 82 - r(3), 6 + r(8))
    const mill = (x: number, y: number, scale: number) => {
      ctx.save()
      ctx.translate(x, y)
      ctx.scale(scale, scale)
      shape('#4b374a', -19, 1, -12, -45, 12, -45, 20, 1)
      shape('#e6ae7b', -17, 0, -11, -44, 11, -44, 18, 0)
      shape('#fff3bc', -6, 0, -3, -44, 10, -44, 17, 0)
      for (let j = 0; j < 22; j++) box(-11 + r(22), -r(34) - 2, 3, 1, '#bb745865')
      for (let j = 0; j < 2; j++) {
        box(-13 - j * 2, -33 + j * 17, 28 + j * 4, 3, '#914752')
        box(-3, -30 + j * 17, 7, 10 + j * 3, cliff[0])
        box(0, -29 + j * 17, 2, 6, '#ffc552')
      }
      shape('#593044', -19, -42, -1, -65, 18, -42, 15, -39, -16, -39)
      shape('#c44539', -16, -42, 0, -63, 16, -42)
      shape('#ff8448', 0, -62, 15, -42, 2, -42)
      box(0, -72, 1, 11, cliff[0])
      shape('#e64a39', 1, -72, 16, -68, 1, -66)
      for (let k = 0; k < 4; k++) {
        const a = (k * Math.PI) / 2 + 0.58
        const px = (l: number, m: number) => l * Math.cos(a) - m * Math.sin(a)
        const py = (l: number, m: number) => l * Math.sin(a) + m * Math.cos(a) - 43
        shape('#874147', px(9, 0), py(9, 0), px(39, 0), py(39, 0), px(39, 9), py(39, 9), px(9, 5), py(9, 5))
        shape(
          '#fff3bf',
          px(10, 1),
          py(10, 1),
          px(38, 1),
          py(38, 1),
          px(38, 8),
          py(38, 8),
          px(10, 4),
          py(10, 4),
        )
        for (let j = 14; j < 39; j += 6)
          line(px(j, 1), py(j, 1), px(j, 4 + j / 9), py(j, 4 + j / 9), '#d18b62')
        line(0, -43, px(40, 0), py(40, 0), '#5a3745', 2)
      }
      oval(0, -43, 5, 5, '#65354a')
      oval(1, -44, 3, 3, '#ffc574')
      ctx.restore()
    }
    mill(343, 81, 0.51)
    mill(192, 97, 1)
    for (let x = 109; x < 245; x += 9) box(x, 90, 2, 8, '#754047')
    box(108, 92, 137, 2, '#eaa462')
    tree(223, 96, 9)
    tree(137, 96, 12)
  }
  if (island === 1) {
    pool(108)
    const masonry = ['#445477', '#697da1', '#abc3c6', '#fff2ce']
    for (let x = -32; x < 420; x += 46) {
      // The space below each arch is open to the mountains behind it.
      for (let j = 0; j < 46; j++) {
        const h = 33 - Math.round(Math.sqrt(Math.max(0, 18 ** 2 - (j - 23) ** 2)))
        box(x + j, 59, 1, h, masonry[0])
        box(x + j, 59, 1, h - 3, masonry[1])
        box(x + j, 59, 1, h - 7, masonry[2])
        if (j % 5) box(x + j, 59 + h - 7, 1, 1, masonry[3])
      }
      box(x - 6, 83, 12, 28, masonry[1])
      box(x - 2, 83, 8, 28, masonry[2])
      for (let j = 0; j < 5; j++) {
        box(x - 6, 85 + j * 5, 12, 1, masonry[1])
        box(x + 5, 86 + j * 5, 1, 3, masonry[3])
      }
      box(x - 8, 82, 16, 4, masonry[0])
      box(x - 8, 82, 16, 2, masonry[3])
      box(x - 9, 105, 18, 6, masonry[0])
      box(x - 6, 106, 15, 3, masonry[2])
      box(x - 2, 49, 4, 11, masonry[1])
      box(x - 3, 48, 6, 2, masonry[3])
      box(x + 20, 68, 6, 8, masonry[1])
      box(x + 21, 68, 4, 6, masonry[3])
    }
    box(0, 54, 400, 5, water[1])
    box(0, 55, 400, 1, water[2])
    box(0, 58, 400, 3, masonry[0])
    box(0, 58, 400, 1, masonry[3])
    for (let j = 0; j < 25; j++) crown(r(400), 60, 3 + r(3))
    // Bronze river bell held above the aqueduct by a copper dome.
    ctx.save()
    ctx.beginPath()
    ctx.rect(170, 12, 40, 19)
    ctx.clip()
    oval(189, 30, 16, 15, leaf[0])
    oval(191, 30, 13, 14, leaf[1])
    oval(194, 29, 9, 11, leaf[2])
    oval(196, 25, 3, 4, leaf[3])
    ctx.restore()
    for (const x of [172, 201]) {
      box(x, 31, 6, 23, masonry[0])
      box(x + 2, 31, 4, 23, masonry[2])
      box(x + 4, 31, 2, 23, masonry[3])
      box(x - 2, 51, 10, 3, masonry[1])
    }
    box(188, 29, 2, 9, masonry[0])
    oval(189, 43, 7, 8, '#af5051')
    oval(190, 43, 6, 7, '#ffac39')
    box(191, 38, 2, 7, '#fff996')
    box(180, 46, 18, 3, '#b36145')
    box(182, 46, 16, 2, '#ffdf73')
    oval(189, 50, 2, 2, '#ffcc65')
    box(169, 30, 41, 4, masonry[0])
    box(169, 30, 41, 2, '#ffd175')
    box(188, 10, 2, 7, masonry[0])
    glint(189, 11, '#ffe37c')
    bank(121, 235, 98, 43)
    bank(244, 425, 102, 38)
    bank(-10, 96, 95, 53)
    falls(137, 56, 8, 91)
    falls(199, 56, 21, 91)
    falls(273, 56, 6, 98)
    for (let j = 0; j < 4; j++) {
      const x = [181, 306, 60, 391][j]
      const y = [94, 98, 91, 97][j]
      oval(x, y, 50, 4, water[1])
      oval(x, y, 46, 2, water[2])
      oval(x, y, 41, 1, water[0])
      tree(x - 33, y + 1, 8 + r(10))
      tree(x + 42, y + 1, 6 + r(7))
    }
    falls(167, 95, 19, 133)
    falls(315, 99, 10, 138)
    falls(39, 92, 20, 131)
    for (let j = 0; j < 21; j++) glint(r(400), 114 + r(36), cloud[2])
  }

  if (dusk) {
    pool(111)
    bank(154, 412, 96, 53)
    bank(-10, 140, 105, 45)
    function roof(x: number, y: number, w: number) {
      shape(
        cliff[0],
        x - w,
        y - 6,
        x - w + 6,
        y - 3,
        x - 4,
        y - 10,
        x + 4,
        y - 10,
        x + w - 6,
        y - 3,
        x + w,
        y - 6,
        x + w - 3,
        y + 1,
        x - w + 3,
        y + 1,
      )
      shape('#63345b', x - w + 5, y - 2, x, y - 10, x + w - 4, y - 2)
      for (const s of [-1, 1]) {
        line(x, y - 10, x + s * (w - 7), y - 3, '#a14c56')
        line(x + s * (w - 7), y - 3, x + s * w, y - 6, '#ffb052')
        box(x + s * (w - 5), y + 2, 1, 4, '#fd7954')
      }
      box(x - w + 4, y, w * 2 - 8, 1, '#f57346')
    }
    function hall(x: number, y: number, levels: number) {
      for (let j = 0; j < levels; j++) {
        const w = 12 + levels * 2 - j * 2
        const yy = y - j * 13
        box(x - w, yy - 13, w * 2, 14, cliff[0])
        for (let k = -w + 2; k < w - 3; k += 5) {
          box(x + k, yy - 11, 4, 11, '#ac3444')
          box(x + k, yy - 9, 3, 6, '#ff9636')
          box(x + k, yy - 8, 2, 4, '#ffea7d')
        }
        box(x - w - 2, yy - 2, w * 2 + 4, 2, '#6f2642')
        roof(x, yy - 13, w + 8)
      }
      const top = y - levels * 13 - 10
      box(x, top - 10, 1, 12, cliff[0])
      oval(x, top - 5, 2, 2, '#ffd05b')
    }
    hall(213, 93, 4)
    hall(287, 93, 2)
    hall(82, 102, 3)
    for (let j = 0; j < 13; j++) {
      const x = j * 36 - 12
      if ((x > 112 && x < 170) || (x > 194 && x < 235)) continue
      hall(x, x > 144 ? 95 : 102, 1)
      tree(x + 16, x > 144 ? 94 : 102, r(6) + 6)
    }
    tree(175, 94, 9)
    for (let j = 0; j < 17; j++) {
      const x = r(400),
        y = 12 + r(54)
      if (Math.abs(x - 210) < 32) continue
      box(x, y, 3, 4, '#ff813d')
      box(x + 1, y + 1, 1, 3, '#fff085')
    }
    for (const side of [0, 1]) {
      for (let j = 0; j <= 164; j++) {
        const x = side ? 399 - j : j
        const y = 6 + Math.round(39 * Math.sin(j * 0.012))
        box(x, y, 1, 1, cliff[0])
        if (j % 25 !== 13) continue
        box(x - 2, y + 1, 5, 14, cliff[0])
        oval(x, y + 8, 5, 6, redLantern)
        oval(x, y + 8, 3, 5, '#ff8c32')
        box(x - 1, y + 5, 2, 6, '#ffed84')
        box(x, y + 15, 1, 5, '#f05430')
      }
    }
  }

  if (night) {
    for (const x of [25, 128, 303, 376]) {
      shape('#e7e0ff', x, 32, x - 14, 61, x - 4, 59, x - 19, 91, x + 3, 55, x - 8, 56)
    }
    function spire(x: number, y: number, h: number, w: number) {
      const top = y - h
      box(x - w, top, 2 * w, h, cliff[0])
      box(x - w + 1, top, 2 * w - 2, h, cliff[1])
      box(x + 1, top, w - 2, h, cliff[2])
      box(x + w - 2, top, 1, h, cliff[3])
      for (let j = top + 5; j < y - 5; j += 11) {
        box(x - w, j - 3, w * 2, 1, cliff[0])
        box(x - 2, j, 4, 7, cliff[0])
        box(x - 1, j, 2, 5, '#ffdb83')
      }
      shape(cliff[0], x - w - 4, top + 1, x, top - w * 2 - 7, x + w + 4, top + 1)
      shape('#9061d9', x - w - 2, top, x, top - w * 2 - 5, x + w + 1, top)
      shape('#ef9aec', x, top - w * 2 - 4, x + w, top, x + 2, top)
      box(x - w - 3, top, w * 2 + 6, 2, '#ffbd76')
      glint(x, top - w * 2 - 7, '#fff7a3')
    }
    for (const x of [66, 332]) {
      bank(x - 25, x + 24, 73, 33)
      spire(x, 70, 22, 6)
      spire(x + 13, 70, 10, 4)
    }
    bank(132, 265, 90, 54)
    for (let j = -3; j <= 3; j++) spire(198 + j * 15, 86, 58 - Math.abs(j) * 12, 8)
    for (const x of [141, 164, 183, 212, 232, 254]) spire(x, 88, 13 + r(17), 6)
    spire(198, 89, 25, 12)
    oval(198, 81, 6, 10, cliff[0])
    oval(198, 82, 4, 8, '#faad82')
    glint(198, 80, '#fffecd')
    for (let j = 0; j < 6; j++) billow(j * 80, 134 + r(20), 61, 16 + r(13))
    falls(167, 89, 7, 129)
    falls(238, 89, 5, 119)
    billow(214, 152, 112, 14)
  }

  // Low-contrast footing leaves clear space for the two battle silhouettes.
  function shelf(x: number, y: number, w: number) {
    const turf = !island || dusk
    oval(x, y + 12, w, 19, cliff[0])
    for (let i = x - w + 3; i < x + w - 3; i += 8) {
      const base = y + Math.round(8 * (1 - ((i - x) / w) ** 2))
      box(i, base, 7, 15 + r(12), cliff[1])
      box(i + 4, base, 3, 10 + r(7), cliff[2])
    }
    oval(x, y, w, 12, leaf[0])
    oval(x, y - 2, w - 1, 11, turf ? leaf[2] : cliff[2])
    oval(x, y - 4, w - 5, 9, turf ? leaf[3] : cliff[3])
    for (let j = 0; j < 68; j++) {
      const dx = r(2 * w - 22) - w + 11
      const dy = Math.sin(Math.acos(dx / w)) * (r(15) - 7)
      box(x + dx, y + dy - 4, r(8) + 1, 1, r(3) ? '#31235126' : '#fff2ae7f')
    }
    for (let j = 0; j < 45; j++) {
      const dx = r(w * 2) - w
      const yy = y + 8 - Math.round(10 * (dx / w) ** 2)
      if (Math.abs(dx) < w * 0.5 && r(3)) continue
      crown(x + dx, yy, 2 + r(3))
      if (j % 2 === 0) {
        const color = j % 4 ? '#ff9084' : leaf[4]
        oval(x + dx, yy - 4, 1, 1, color)
        box(x + dx, yy - 5, 1, 1, '#fff7da')
      }
    }
  }
  shelf(311, 127, 96)
  shelf(88, 155, 120)
  for (const edge of [0, 400]) {
    tree(edge, 146, 29)
    for (let j = 0; j < 12; j++) crown(edge + r(106) - 53, 151 + r(31), 9 + r(17))
    for (let j = 0; j < 5; j++) crown(edge + r(55) - 27, r(16), 12 + r(11))
  }
}
const redLantern = '#e73d27'
const views = new Map<number, HTMLCanvasElement>()

export function skyScene(i: number): HTMLCanvasElement {
  const island = i & 3
  const cached = views.get(island)
  if (cached) return cached
  const ctx = sheet(400, 170)
  panorama(ctx, island)
  views.set(island, ctx.canvas)
  return ctx.canvas
}
