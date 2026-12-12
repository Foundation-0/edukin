import { painter, rng, sheet } from './pixel'

type Stage = 0 | 1 | 2
type Brush = ReturnType<typeof painter>
type Landscape = {
  sky: string
  haze: string
  rim: string
  far: string
  near: string
  turf: string
  shade: string
  light: string
  flower: string
}

const width = 184
const height = 60
const ink = '#2c2b3d'
const wood = '#744239'
const grain = '#ac6843'
const gold = '#fbc87a'
const cream = '#fff1bb'
const cache = new Map<string, string>()

const meadow = {
  sky: '#68c6dd',
  haze: '#bfeadc',
  rim: '#eee6a8',
  far: '#82bbb3',
  near: '#63aa7c',
  turf: '#548b48',
  shade: '#417740',
  light: '#84ae54',
  flower: '#ffd475',
}
const spring = {
  sky: '#71b7cb',
  haze: '#c4dfd2',
  rim: '#f2e5ae',
  far: '#729ead',
  near: '#537f87',
  turf: '#527f56',
  shade: '#386b51',
  light: '#81a85f',
  flower: '#ecc3da',
}
const harvest = {
  sky: '#f1b671',
  haze: '#ffe5a0',
  rim: '#ffedb2',
  far: '#c49c78',
  near: '#9ba25d',
  turf: '#797b41',
  shade: '#63633c',
  light: '#aca852',
  flower: '#ffe19c',
}
const ridge = {
  sky: '#8f9aca',
  haze: '#e3c7dc',
  rim: '#f5d9cb',
  far: '#9988ac',
  near: '#726c91',
  turf: '#657c58',
  shade: '#4c674e',
  light: '#8f9e60',
  flower: '#f6c2ca',
}
const rain = {
  sky: '#6c859e',
  haze: '#aabcbe',
  rim: '#c7caca',
  far: '#768e9b',
  near: '#597680',
  turf: '#53765a',
  shade: '#3c6553',
  light: '#749264',
  flower: '#b6dfc7',
}
const dusk = {
  sky: '#434969',
  haze: '#7876a2',
  rim: '#bd9caf',
  far: '#656587',
  near: '#4c506d',
  turf: '#4f6c62',
  shade: '#3c5958',
  light: '#70897a',
  flower: '#c5bdcc',
}

function landscape(p: Brush, colors: Landscape, seed: number) {
  const { box, oval, line, shape } = p
  const random = rng(seed)
  box(0, 0, width, height, colors.sky)
  box(0, 12, width, 30, colors.haze)
  box(0, 25, width, 20, colors.rim)
  for (let i = 0; i < 4; i++) {
    const x = 12 + i * 46 + Math.floor(random(12))
    const y = 6 + Math.floor(random(12))
    box(x, y, 18, 1, colors.rim)
    box(x + 4, y - 1, 11, 1, colors.haze)
    box(x + 10, y + 1, 14, 1, colors.haze)
  }
  shape(
    colors.far,
    0,
    29,
    17,
    18,
    33,
    25,
    52,
    16,
    67,
    24,
    86,
    28,
    106,
    18,
    125,
    27,
    145,
    15,
    162,
    28,
    175,
    20,
    184,
    24,
    184,
    49,
    0,
    49,
  )
  shape(
    colors.near,
    0,
    33,
    21,
    30,
    42,
    38,
    67,
    29,
    89,
    37,
    112,
    32,
    132,
    39,
    160,
    31,
    184,
    37,
    184,
    49,
    0,
    49,
  )
  for (let i = 0; i < 30; i++) {
    const x = Math.floor(random(width))
    const y = 38 + Math.floor(random(7))
    const h = 2 + Math.floor(random(4))
    line(x - 1, y, x, y - h, colors.near)
    line(x, y - h, x + 1, y, colors.near)
  }
  oval(37, 56, 73, 12, colors.turf)
  oval(142, 56, 85, 12, colors.turf)
  box(0, 51, width, 9, colors.turf)
  for (let i = 0; i < 92; i++) {
    const x = Math.floor(random(width))
    const y = 45 + Math.floor(random(15))
    box(x, y, 1 + Math.floor(random(4)), 1, i % 2 ? colors.shade : colors.light)
    if (i % 8 === 0) box(x + 1, y - 2, 1, 1, colors.flower)
  }
}

function pine({ box, shape }: Brush, x: number, y: number, scale: number, dark: string, light: string) {
  box(x - 1, y - scale, 3, scale, '#755f4c')
  for (let i = 0; i < 3; i++) {
    const z = y - scale - i * 3
    const spread = Math.max(2, Math.floor(scale / 2) - i)
    shape(dark, x, z - scale, x - spread, z, x + spread, z, x + spread - 1, z + 2, x - spread + 1, z + 2)
    shape(light, x, z - scale, x - spread, z, x, z - 1)
  }
}

function nursery(p: Brush, stage: Stage) {
  const { box, oval, line, shape } = p
  landscape(p, meadow, 9)
  oval(137, 14, 8, 7, '#ffe490')
  oval(137, 14, 5, 5, '#fff1ba')
  pine(p, 28, 46, 14, '#4a865c', '#74ae62')
  pine(p, 158, 47, 20, '#458365', '#65a875')
  pine(p, 170, 48, 12, '#4f8d58', '#85b970')
  // A tiled cottage nestles behind the bean bench.
  shape('#885653', 35, 36, 36, 25, 47, 15, 66, 16, 78, 27, 78, 42, 36, 42)
  box(40, 28, 30, 13, '#e3ab6c')
  shape('#b65b57', 31, 27, 46, 13, 65, 13, 80, 25, 75, 29, 59, 18, 46, 18, 36, 29)
  line(34, 24, 46, 13, '#f89876')
  line(47, 14, 65, 14, '#ed896b')
  box(53, 29, 9, 12, '#95644d')
  box(42, 30, 6, 6, '#87544d')
  box(43, 31, 4, 4, '#bce5cb')
  box(63, 9, 5, 10, '#915c57')
  oval(96, 47, 41, 4, meadow.shade)
  box(67, 39, 5, 9, wood)
  box(122, 39, 5, 9, wood)
  box(68, 40, 2, 7, grain)
  box(123, 40, 2, 7, grain)
  box(61, 38, 72, 4, wood)
  box(62, 37, 71, 2, gold)
  box(42, 37, 22, 3, '#80564d')
  box(42, 37, 22, 1, '#b9805b')
  const shift = stage === 0 ? -21 : 4
  const lift = stage === 2 ? 3 : 0
  if (stage === 2) {
    box(69 + shift, 33, 5, 5, wood)
    box(118 + shift, 33, 5, 5, wood)
    box(70 + shift, 34, 2, 3, gold)
    box(119 + shift, 34, 2, 3, gold)
  }
  shape(
    '#633f42',
    65 + shift,
    32 - lift,
    126 + shift,
    32 - lift,
    122 + shift,
    37 - lift,
    69 + shift,
    37 - lift,
  )
  box(65 + shift, 31 - lift, 61, 2, stage === 0 ? '#986651' : '#da8656')
  box(70 + shift, 34 - lift, 51, 2, '#9c5140')
  for (let i = 0; i < 6; i++) {
    const x = 73 + i * 8 + shift
    const y = 31 - lift
    const tall = 4 + (i % 3) * 2
    box(x - 2, y, 6, 1, '#553a37')
    line(x, y, x + (i % 2), y - tall, '#2d633f')
    oval(x - 2, y - tall, 2, 1, '#65ad46')
    oval(x + 2, y - tall - 1, 2, 1, stage === 0 ? '#87b85b' : '#b6e371')
  }
}

function mist(p: Brush, stage: Stage) {
  const { box, oval, line, shape } = p
  landscape(p, spring, 81)
  pine(p, 21, 47, 16, '#4b7572', '#6d9d82')
  pine(p, 161, 47, 23, '#456e72', '#628f88')
  oval(93, 44, 49, 8, '#516b72')
  oval(92, 43, 43, 7, '#6bcfbb')
  oval(88, 43, 31, 4, '#85dfca')
  for (const [x, y, w] of [
    [48, 43, 7],
    [56, 48, 6],
    [120, 48, 9],
    [138, 42, 7],
    [130, 39, 5],
  ]) {
    oval(x, y, w, 3, '#465965')
    oval(x - 1, y - 1, w - 1, 2, '#8a9695')
    box(x - 2, y - 2, 4, 1, '#bac0b3')
  }
  for (let i = 0; i < 6; i++) {
    const x = 63 + i * 8
    line(x, 40 - (i % 3), x + 3, 36 - (i % 3), '#d2f1d9')
    line(x + 3, 36 - (i % 3), x + 2, 32 - (i % 3), '#a8ddce')
    line(x + 2, 32 - (i % 3), x + 5, 29 - (i % 3), '#c6eee0')
  }
  box(58, 16, 3, 25, '#60474a')
  box(119, 26, 3, 17, '#60474a')
  if (stage > 0) {
    shape('#4f6d80', 56, 13, 70, 9, 126, 22, 114, 29)
    shape('#91c6cc', 58, 13, 70, 10, 123, 22, 114, 26)
    line(62, 13, 112, 24, '#c9f1e7')
    line(73, 12, 121, 23, '#a8e0e0')
    line(58, 15, 113, 28, '#6694ab')
  }
  shape('#365272', 112, 39, 126, 39, 123, 48, 115, 48)
  box(112, 39, 14, 2, '#d0e9dd')
  box(114, 42, 10, 4, '#5987a1')
  if (stage === 2) {
    for (let i = 0; i < 8; i++) box(72 + 5 * i, 17 + i, 2, 1, '#e5fff0')
    oval(116, 32, 1, 2, '#dbfff0')
    oval(117, 37, 1, 1, '#e3fff3')
    box(114, 42, 10, 2, '#9debdc')
    box(116, 44, 6, 2, '#75c9ca')
  }
}

function fairLift(p: Brush, stage: Stage) {
  const { box, oval, line, shape } = p
  landscape(p, harvest, 52)
  for (const base of [0, 149]) {
    for (let i = 0; i < 5; i++) {
      const x = base + i * 8
      line(x, 48, x - 2, 32 + (i % 2) * 3, '#787642')
      line(x - 2, 36, x - 5, 32, '#deb55d')
      box(x - 3, 30 + (i % 2), 2, 5, '#f5cf71')
    }
  }
  oval(93, 50, 51, 5, harvest.shade)
  box(48, 43, 90, 5, wood)
  box(48, 42, 90, 2, gold)
  for (const x of [67, 110]) {
    const outer = x + (x < 90 ? -15 : 17)
    box(outer, 15, 4, 29, ink)
    box(outer + 1, 16, 2, 24, grain)
    line(outer, 16, x, 12, ink, 3)
    line(outer + 1, 16, x, 12, gold)
    line(outer + 1, 23, x, 13, wood)
    const rise = stage === 2 ? 10 : 0
    const magnetY = 32 - rise
    line(x, 13, x, magnetY, '#40364b')
    shape(
      ink,
      x - 6,
      magnetY,
      x + 7,
      magnetY,
      x + 7,
      magnetY + 8,
      x + 3,
      magnetY + 8,
      x + 3,
      magnetY + 4,
      x - 2,
      magnetY + 4,
      x - 2,
      magnetY + 8,
      x - 6,
      magnetY + 8,
    )
    const unpowered = stage === 2 && x > 90
    box(x - 5, magnetY + 1, 12, 2, unpowered ? '#9d7b74' : '#f27858')
    box(x - 5, magnetY + 3, 3, 3, unpowered ? '#8c6267' : '#bf4954')
    box(x + 3, magnetY + 3, 3, 3, unpowered ? '#636482' : '#677fa9')
    const held = stage === 2 && x < 90
    const packetX = held ? x - 5 : x + 5
    const packetY = held ? magnetY + 10 : 35
    box(packetX, packetY, 10, 8, '#a56d49')
    box(packetX + 1, packetY + 1, 8, 5, '#f6d590')
    oval(packetX + 5, packetY + 4, 2, 1, '#9ca252')
    if (stage > 0) {
      line(packetX + 3, packetY, packetX + 3, packetY - 3, ink)
      line(packetX + 3, packetY - 3, packetX + 6, packetY - 3, '#dce7de')
      line(packetX + 6, packetY - 3, packetX + 6, packetY, '#b5c4cc')
    }
  }
}

function clock({ box, oval, line }: Brush, x: number, y: number, minute: number) {
  box(x - 1, y + 6, 3, 7, ink)
  oval(x, y, 7, 7, ink)
  oval(x, y, 6, 6, '#dcaa67')
  oval(x, y, 5, 5, cream)
  box(x - 4, y, 1, 1, '#aa7c63')
  box(x + 4, y, 1, 1, '#aa7c63')
  box(x, y - 4, 1, 1, '#aa7c63')
  box(x, y + 4, 1, 1, '#aa7c63')
  line(x, y, x + minute, y - 3, '#7c4451')
  line(x, y, x - 2, y + 1, ink)
}

function lostLabels(p: Brush, stage: Stage) {
  const { box, oval, line, shape } = p
  landscape(p, ridge, 718)
  shape('#454460', 23, 47, 39, 31, 55, 11, 67, 11, 77, 18, 85, 19, 102, 35, 122, 44, 109, 49, 42, 50)
  shape('#656481', 26, 45, 42, 28, 55, 12, 67, 12, 77, 19, 85, 21, 92, 29, 76, 27, 64, 31, 45, 45)
  shape('#a09ab0', 45, 27, 55, 13, 67, 13, 76, 19, 67, 18, 58, 23, 53, 24)
  shape(
    '#473b52',
    67,
    17,
    78,
    20,
    85,
    23,
    82,
    27,
    93,
    30,
    103,
    38,
    96,
    40,
    88,
    34,
    75,
    31,
    78,
    27,
    68,
    25,
    60,
    24,
  )
  line(63, 23, 72, 22, '#8a627c')
  line(74, 23, 79, 25, '#725474')
  line(91, 33, 98, 37, '#725474')
  for (const [x, y] of [
    [42, 36],
    [71, 29],
    [75, 36],
    [62, 41],
    [82, 42],
    [51, 33],
  ]) {
    box(x, y, 5, 1, '#7c7994')
    box(x + 1, y + 1, 3, 1, '#514d66')
  }
  oval(132, 46, 17, 2, ridge.shade)
  clock(p, 132, 34, 2)
  clock(p, 59, 12, 0)
  if (stage > 0) {
    box(46, 8, 3, 2, cream)
    box(69, 8, 3, 2, cream)
    box(58, 1, 3, 2, cream)
  }
  if (stage === 2) {
    line(84, 27, 85, 35, ink)
    box(79, 24, 13, 6, ink)
    box(80, 25, 11, 4, '#f1bd77')
    box(82, 26, 3, 2, '#7a5b73')
    box(86, 26, 3, 2, '#504259')
  }
  pine(p, 151, 47, 12, '#486763', '#739071')
  pine(p, 163, 46, 17, '#486763', '#739071')
  pine(p, 27, 46, 10, '#486763', '#739071')
}

function fossilTrail(p: Brush, stage: Stage) {
  const { box, oval, line, shape } = p
  landscape(p, rain, 607)
  pine(p, 151, 47, 17, '#486765', '#6d8a76')
  pine(p, 31, 47, 16, '#486765', '#6d8a76')
  shape('#664d5a', 52, 39, 59, 28, 74, 24, 96, 25, 105, 33, 91, 46, 50, 46)
  shape('#ab7a65', 53, 38, 62, 29, 75, 26, 96, 27, 102, 32, 93, 39, 78, 40, 73, 43, 50, 43)
  line(59, 34, 93, 29, '#d5a579')
  line(55, 38, 82, 36, '#f7ca8d')
  line(52, 42, 73, 41, '#c58e71')
  line(72, 42, 91, 40, '#d8a477')
  line(83, 33, 98, 33, '#885d59')
  oval(73, 33, 4, 3, '#8c5d58')
  oval(73, 33, 3, 2, '#ecc08a')
  line(73, 32, 74, 34, '#996652')
  shape('#574956', 96, 45, 99, 39, 105, 30, 113, 27, 131, 27, 137, 33, 137, 45)
  shape('#866452', 97, 43, 104, 34, 113, 29, 130, 29, 135, 34, 134, 42)
  for (let i = 0; i < 12; i++) box(108 + ((i * 7) % 24), 34 + (i % 7), 2, 1, i % 3 ? '#a67c5c' : '#544752')
  const random = rng(89)
  for (let i = 0; i < 54; i++) {
    const x = Math.floor(random(width))
    const y = Math.floor(random(44))
    if (x < 49 || x > 138 || y < 25) line(x, y, x - 1, y + 3, '#b0cbd0')
  }
  if (stage > 0) {
    box(70, 21, 6, 1, cream)
    box(65, 23, 2, 1, cream)
    box(79, 23, 2, 1, cream)
  }
  if (stage === 2) {
    line(68, 35, 62, 39, '#a9e1df')
    line(62, 39, 60, 42, '#9ee0df')
    line(60, 42, 56, 43, '#d0f4de')
    shape('#344959', 48, 42, 62, 42, 60, 52, 50, 52)
    box(49, 42, 12, 2, '#c5dfd6')
    box(51, 45, 9, 5, '#6295aa')
    box(52, 45, 7, 2, '#a9e1df')
  }
}

function lantern({ box, oval }: Brush, x: number, y: number, lit: boolean) {
  if (lit) {
    oval(x, y, 10, 8, '#9a7881')
    oval(x, y, 8, 6, '#ca9983')
  }
  box(x - 3, y - 7, 7, 2, ink)
  box(x - 4, y - 5, 9, 11, ink)
  box(x - 2, y - 3, 5, 7, lit ? gold : '#6b808b')
  box(x - 1, y - 3, 2, 6, lit ? cream : '#a7b6af')
  box(x - 5, y + 5, 11, 2, '#584356')
  box(x - 1, y + 6, 4, 1, '#b67d67')
}

function summitSignals(p: Brush, stage: Stage) {
  const { box, oval, line, shape } = p
  landscape(p, dusk, 53)
  for (const [x, y] of [
    [13, 5],
    [38, 9],
    [63, 5],
    [98, 8],
    [119, 5],
    [138, 11],
    [173, 8],
  ])
    box(x, y, 1, 1, '#e9dde1')
  oval(153, 12, 7, 7, '#e9d8be')
  oval(156, 10, 6, 6, dusk.sky)
  shape('#7d7591', 21, 36, 41, 18, 55, 29, 69, 26, 82, 37, 102, 41, 22, 43)
  shape('#c6b6c1', 33, 25, 41, 18, 51, 26, 44, 23, 41, 25)
  oval(96, 49, 52, 5, dusk.shade)
  for (let x = 46; x <= 141; x += 7) {
    box(x, 40, 3, 9, '#72535a')
    box(x, 46, 3, 2, '#a57b72')
  }
  box(44, 41, 102, 2, '#425063')
  box(44, 41, 102, 1, '#9fabac')
  box(44, 45, 102, 2, '#384254')
  box(44, 45, 102, 1, '#b6bbb3')
  const cartX = stage === 2 ? 130 : 89
  if (stage === 2) {
    line(101, 33, 113, 33, '#bfadb4')
    line(94, 37, 111, 37, '#9c92ab')
  }
  lantern(p, 62, 30, stage > 0)
  clock(p, 72, 24, 1)
  box(55, 37, 22, 4, '#665061')
  box(55, 37, 22, 1, '#ba917d')
  lantern(p, cartX - 5, 29, stage > 0)
  clock(p, cartX + 5, 23, 1)
  shape(ink, cartX - 11, 36, cartX + 13, 36, cartX + 10, 42, cartX - 8, 42)
  box(cartX - 9, 37, 21, 2, '#b76860')
  oval(cartX - 6, 42, 2, 2, ink)
  oval(cartX + 7, 42, 2, 2, ink)
  box(cartX - 6, 42, 1, 1, '#aaa2aa')
  box(cartX + 7, 42, 1, 1, '#aaa2aa')
}

const scenes = new Map<string, (brush: Brush, stage: Stage) => void>([
  ['nursery', nursery],
  ['mist', mist],
  ['lift', fairLift],
  ['ridge', lostLabels],
  ['rain', fossilTrail],
  ['beacon', summitSignals],
])

export function worksite(id: string, stage: Stage): string {
  const key = `${id}:${stage}`
  const cached = cache.get(key)
  if (cached) return cached
  const ctx = sheet(width, height)
  const draw = scenes.get(id) ?? nursery
  draw(painter(ctx), stage)
  const url = ctx.canvas.toDataURL('image/png')
  cache.set(key, url)
  return url
}
