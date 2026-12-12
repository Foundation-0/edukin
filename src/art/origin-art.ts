import { painter, sheet } from './pixel'

type Colors = readonly [outline: string, shadow: string, body: string, light: string, shine: string]
type Brush = ReturnType<typeof brush>

const purple: Colors = ['#30234e', '#594586', '#8a68c1', '#ba9be7', '#f0d8ff']
const blue: Colors = ['#253752', '#416c9d', '#6ca8e0', '#a9ddf7', '#e5faff']
const sky: Colors = ['#254660', '#5693b4', '#86d1e0', '#c1f0ed', '#f2fff5']
const iron: Colors = ['#303242', '#525a72', '#8591a5', '#bbc9d1', '#ecf4ef']
const rock: Colors = ['#382e45', '#65566b', '#98818a', '#c2a4a0', '#ead3bc']
const earth: Colors = ['#472a40', '#874749', '#c47950', '#eba96a', '#ffde9f']
const gold: Colors = ['#633146', '#bd5945', '#f49a46', '#ffd363', '#fff4b5']
const ember: Colors = ['#562543', '#9b3e57', '#e15f60', '#ff9374', '#ffda9b']
const light: Colors = ['#4a3664', '#7d6eb3', '#bdc5f1', '#e8e7fd', '#fffdf0']

function brush() {
  const ctx = sheet(48, 48)
  const { box, oval, line, shape } = painter(ctx)
  function blob(c: Colors, x: number, y: number, w: number, h: number) {
    oval(x, y, w + 1, h + 1, c[0])
    oval(x, y, w, h, c[1])
    oval(x - 1, y - 1, w - 1, h - 1, c[2])
    oval(x - Math.round(w / 3), y - Math.round(h / 2), Math.max(1, Math.round(w / 2)), 1, c[3])
  }
  function form(c: Colors, base: number[], shadow: number[], highlight: number[]) {
    for (let i = 0; i < base.length; i += 2) {
      const next = (i + 2) % base.length
      line(base[i], base[i + 1], base[next], base[next + 1], c[0], 2)
    }
    shape(c[2], ...base)
    shape(c[1], ...shadow)
    shape(c[3], ...highlight)
  }
  function face(
    c: Colors,
    x: number,
    y: number,
    gap: number,
    expression: 'smile' | 'open' | 'wink' = 'smile',
  ) {
    for (const eye of [x, x + gap]) {
      if (eye !== x && expression === 'wink') {
        line(eye - 2, y + 2, eye, y, c[0])
        line(eye, y, eye + 2, y + 2, c[0])
      } else {
        oval(eye, y + 1, 2, 3, '#29223d')
        box(eye - 1, y - 1, 2, 2, '#fff8e6')
        box(eye + 1, y + 3, 1, 1, c[3])
      }
    }
    const mouth = x + Math.floor(gap / 2)
    box(x - 4, y + 4, 2, 1, '#e68b96')
    box(x + gap + 3, y + 4, 2, 1, '#e68b96')
    if (expression === 'open') {
      oval(mouth, y + 5, 1, 1, '#42243a')
      box(mouth, y + 6, 1, 1, '#f59d9c')
    } else {
      box(mouth - 1, y + 5, 3, 1, '#42243a')
      box(mouth, y + 6, 1, 1, '#42243a')
    }
  }
  function gleam(c: string, x: number, y: number, r = 2) {
    line(x - r, y, x + r, y, c)
    line(x, y - r, x, y + r, c)
  }
  return { ctx, box, oval, line, shape, blob, form, face, gleam }
}

function gravity(p: Brush) {
  p.line(5, 31, 11, 22, purple[1], 2)
  p.line(36, 15, 42, 17, purple[1], 2)
  p.line(42, 17, 44, 21, purple[2], 2)
  p.blob(purple, 24, 33, 11, 9)
  p.blob(purple, 16, 39, 5, 3)
  p.blob(purple, 31, 39, 5, 3)
  p.blob(purple, 14, 17, 5, 5)
  p.blob(purple, 33, 16, 5, 5)
  p.blob(purple, 23, 24, 13, 10)
  p.oval(23, 28, 7, 4, purple[3])
  p.gleam(purple[4], 23, 17)
  p.face(purple, 17, 23, 11)
  p.line(5, 31, 7, 34, purple[3], 2)
  p.line(7, 34, 20, 35, purple[4], 2)
  p.line(20, 35, 35, 30, purple[3], 2)
  p.line(35, 30, 44, 21, purple[2], 2)
  p.gleam('#fff0a8', 39, 28)
  p.box(10, 9, 2, 2, purple[2])
}

function cloud(p: Brush) {
  p.blob(blue, 35, 30, 8, 6)
  p.blob(blue, 14, 31, 7, 6)
  p.blob(blue, 30, 18, 9, 7)
  p.blob(blue, 19, 17, 9, 8)
  p.blob(blue, 10, 25, 5, 5)
  p.blob(blue, 23, 27, 13, 10)
  p.oval(19, 20, 7, 2, blue[3])
  p.oval(15, 20, 2, 1, blue[4])
  p.face(blue, 16, 26, 13, 'open')
  p.box(9, 39, 3, 2, blue[3])
  p.box(13, 43, 2, 2, blue[2])
  p.gleam(sky[2], 37, 9)
  p.box(41, 23, 2, 1, blue[3])
}

function em(p: Brush) {
  p.form(
    blue,
    [20, 23, 14, 15, 4, 11, 4, 21, 8, 29, 18, 33, 11, 36, 14, 40, 23, 35],
    [6, 22, 11, 28, 23, 31, 19, 37, 14, 39, 12, 36, 18, 33, 8, 28],
    [6, 13, 13, 17, 17, 22, 11, 21, 8, 18],
  )
  p.form(
    ember,
    [27, 23, 33, 15, 43, 10, 44, 20, 40, 29, 32, 32, 38, 35, 35, 39, 27, 36],
    [42, 21, 39, 28, 29, 32, 33, 36, 36, 37, 35, 38, 28, 35, 32, 32],
    [42, 12, 35, 17, 31, 22, 37, 20, 41, 16],
  )
  p.line(20, 22, 15, 12, purple[0], 2)
  p.line(27, 21, 33, 11, purple[0], 2)
  p.blob(blue, 15, 11, 2, 2)
  p.blob(ember, 33, 10, 2, 2)
  p.blob(purple, 24, 33, 5, 8)
  p.blob(purple, 24, 25, 8, 6)
  p.gleam(blue[4], 10, 24, 1)
  p.gleam(ember[4], 38, 24, 1)
  p.face(purple, 20, 24, 8)
  p.box(23, 34, 3, 2, purple[3])
}

function ferret(p: Brush, magnetic: boolean) {
  const c = magnetic ? blue : iron
  const tail = magnetic ? ember : iron
  p.form(
    tail,
    [29, 33, 36, 31, 39, 26, 35, 22, 32, 23, 31, 19, 36, 16, 42, 18, 45, 24, 43, 33, 36, 38, 31, 39],
    [41, 29, 44, 23, 43, 32, 36, 37, 31, 38, 32, 35],
    [34, 19, 37, 17, 41, 19, 43, 23, 41, 22, 37, 20, 33, 21],
  )
  p.blob(c, 24, 33, 12, 7)
  p.blob(c, 27, 39, 5, 3)
  p.blob(c, 15, 39, 4, 3)
  p.blob(c, 10, 18, 4, 4)
  p.blob(magnetic ? ember : c, 22, 17, 4, 5)
  p.form(
    c,
    [5, 25, 9, 20, 16, 18, 23, 20, 28, 24, 27, 30, 23, 34, 15, 35, 8, 32, 5, 29],
    [5, 27, 11, 30, 18, 31, 26, 27, 26, 30, 22, 33, 15, 34, 8, 31],
    [7, 25, 11, 21, 16, 19, 23, 21, 25, 23, 19, 22, 13, 23],
  )
  p.oval(14, 29, 7, 3, c[3])
  p.face(c, 10, 25, 10, magnetic ? 'wink' : 'smile')
  if (magnetic) {
    p.gleam(ember[4], 26, 9)
    p.line(32, 22, 36, 21, iron[4], 2)
    p.line(40, 29, 37, 27, sky[3])
    p.box(39, 12, 2, 2, ember[3])
  } else {
    p.line(29, 34, 34, 32, c[1], 2)
    p.line(34, 31, 39, 27, c[3])
    p.box(17, 20, 3, 1, c[4])
    p.box(13, 39, 2, 1, c[3])
  }
}

function air(p: Brush) {
  p.form(
    sky,
    [29, 26, 34, 19, 40, 18, 44, 19, 39, 24, 44, 22, 40, 29, 34, 33],
    [33, 26, 43, 23, 40, 28, 33, 32, 31, 29],
    [34, 21, 41, 19, 38, 22, 31, 27],
  )
  p.blob(sky, 24, 31, 11, 7)
  p.form(
    sky,
    [23, 32, 24, 25, 30, 21, 38, 22, 34, 27, 38, 25, 33, 32, 27, 35],
    [25, 31, 31, 29, 36, 27, 33, 31, 27, 34],
    [26, 27, 30, 23, 35, 22, 31, 25],
  )
  p.form(
    sky,
    [12, 22, 12, 15, 17, 9, 26, 7, 21, 12, 28, 11, 24, 16, 23, 21],
    [14, 19, 17, 16, 24, 13, 22, 19, 19, 22],
    [15, 15, 18, 11, 23, 9, 20, 13, 17, 16],
  )
  p.blob(sky, 16, 24, 10, 8)
  p.oval(13, 27, 6, 3, sky[4])
  p.face(sky, 12, 23, 9)
  p.shape(gold[0], 3, 26, 7, 23, 11, 26, 8, 30)
  p.shape(gold[3], 5, 26, 7, 25, 10, 26, 7, 28)
  p.line(7, 38, 18, 38, sky[2])
  p.line(14, 41, 32, 41, sky[3])
  p.line(32, 41, 37, 38, sky[3])
}

function fuel(p: Brush) {
  p.form(
    earth,
    [30, 33, 38, 29, 40, 22, 44, 16, 45, 17, 42, 23, 42, 27, 46, 25, 46, 27, 41, 31, 33, 37],
    [31, 35, 40, 30, 44, 27, 41, 31, 33, 36],
    [35, 31, 39, 29, 41, 25, 40, 30],
  )
  p.blob(earth, 25, 33, 11, 7)
  p.blob(earth, 26, 39, 5, 3)
  p.blob(earth, 14, 39, 4, 3)
  p.blob(earth, 11, 16, 5, 5)
  p.blob(earth, 23, 15, 5, 6)
  p.oval(23, 15, 3, 3, ember[3])
  p.blob(earth, 17, 26, 11, 9)
  p.oval(15, 30, 7, 4, earth[4])
  p.face(earth, 11, 24, 11)
  p.box(5, 29, 3, 2, earth[0])
  p.line(29, 30, 34, 33, earth[1])
  p.line(26, 32, 30, 35, earth[3])
  p.box(12, 13, 2, 1, earth[4])
}

function craggle(p: Brush) {
  p.blob(rock, 20, 36, 15, 6)
  p.blob(rock, 14, 40, 4, 2)
  p.blob(rock, 29, 40, 4, 2)
  p.form(
    rock,
    [4, 31, 7, 23, 15, 16, 25, 14, 33, 19, 37, 26, 35, 35, 24, 38, 11, 36],
    [5, 31, 16, 33, 27, 30, 35, 23, 36, 27, 34, 34, 24, 37, 12, 35],
    [8, 25, 16, 18, 23, 16, 31, 19, 24, 20, 18, 24, 12, 32, 8, 30],
  )
  p.line(18, 24, 22, 27, rock[0])
  p.line(22, 27, 27, 25, rock[0])
  p.line(22, 27, 21, 32, rock[0])
  p.line(15, 19, 18, 24, rock[1])
  p.box(11, 24, 3, 1, rock[4])
  p.blob(rock, 33, 31, 10, 7)
  p.oval(34, 34, 7, 3, rock[3])
  p.face(rock, 29, 29, 9)
  p.box(10, 13, 1, 1, rock[4])
  p.box(6, 16, 2, 1, rock[3])
}

function heat(p: Brush) {
  p.form(
    ember,
    [25, 42, 15, 39, 11, 31, 13, 24, 19, 18, 19, 11, 25, 15, 28, 21, 32, 18, 36, 23, 38, 31, 34, 37, 30, 40],
    [13, 31, 17, 35, 25, 37, 33, 34, 37, 28, 36, 33, 33, 37, 26, 41, 17, 38],
    [15, 26, 20, 20, 21, 15, 24, 18, 25, 23, 31, 22, 26, 26, 20, 26, 16, 30],
  )
  p.face(ember, 19, 29, 11, 'wink')
  p.line(7, 26, 8, 22, ember[3], 2)
  p.line(8, 22, 12, 18, ember[3], 2)
  p.line(33, 12, 36, 14, ember[3], 2)
  p.line(39, 15, 42, 21, ember[3], 2)
  p.gleam(ember[4], 10, 12)
  p.box(40, 33, 2, 2, ember[2])
}

function star(p: Brush) {
  p.form(
    gold,
    [
      22, 10, 26, 3, 30, 13, 34, 17, 44, 16, 40, 23, 36, 29, 42, 38, 34, 39, 29, 37, 23, 45, 19, 38, 13, 34,
      5, 34, 9, 26, 6, 17, 15, 18,
    ],
    [10, 27, 16, 30, 22, 34, 33, 32, 39, 25, 35, 29, 40, 37, 34, 38, 29, 36, 23, 43, 19, 37, 12, 33, 7, 33],
    [8, 18, 16, 19, 22, 12, 26, 6, 29, 14, 34, 19, 42, 17, 38, 22, 31, 23, 27, 19, 19, 20, 14, 24],
  )
  p.oval(24, 27, 12, 9, gold[3])
  p.oval(22, 27, 9, 5, '#ffe393')
  p.face(gold, 18, 25, 12, 'open')
  p.gleam(gold[4], 24, 15, 2)
  p.gleam(gold[3], 9, 9, 2)
  p.gleam(gold[4], 42, 10, 2)
  p.box(6, 40, 2, 2, gold[3])
  p.box(39, 43, 2, 1, gold[3])
}

function spark(p: Brush) {
  p.form(
    light,
    [
      22, 17, 29, 5, 29, 14, 35, 10, 32, 20, 42, 21, 37, 29, 42, 32, 34, 35, 33, 39, 26, 39, 19, 44, 20, 36,
      13, 36, 8, 29, 15, 24, 9, 19, 17, 18,
    ],
    [15, 29, 21, 34, 32, 32, 36, 28, 37, 30, 41, 32, 33, 34, 32, 38, 26, 38, 20, 42, 21, 35, 14, 35, 9, 29],
    [14, 20, 21, 19, 28, 9, 28, 17, 33, 13, 30, 21, 39, 22, 34, 26, 27, 23, 22, 24, 19, 22],
  )
  p.oval(24, 27, 9, 6, light[4])
  p.face(light, 19, 24, 11, 'open')
  p.gleam(gold[3], 6, 15)
  p.gleam(sky[2], 41, 15)
  p.gleam(light[2], 10, 39)
  p.box(42, 39, 2, 2, gold[3])
}

function fire(p: Brush) {
  p.line(9, 38, 36, 42, earth[0], 4)
  p.line(13, 43, 37, 36, earth[0], 4)
  p.line(10, 39, 35, 42, earth[2], 2)
  p.line(14, 43, 36, 37, earth[3], 2)
  p.form(
    gold,
    [
      11, 30, 12, 24, 18, 17, 17, 24, 21, 22, 25, 14, 25, 6, 31, 11, 34, 18, 32, 24, 36, 21, 39, 28, 37, 35,
      31, 40, 19, 40, 13, 36,
    ],
    [11, 31, 17, 34, 27, 35, 35, 31, 38, 28, 36, 35, 31, 39, 19, 39, 14, 36],
    [15, 29, 21, 27, 25, 20, 27, 11, 30, 15, 29, 23, 32, 25, 35, 24, 36, 30, 31, 35, 17, 35],
  )
  p.face(gold, 18, 28, 12)
  p.gleam(ember[3], 12, 12)
  p.box(36, 12, 2, 2, gold[3])
  p.box(42, 22, 2, 2, gold[2])
}

function melt(p: Brush) {
  p.form(
    iron,
    [26, 5, 28, 13, 34, 21, 37, 29, 36, 36, 30, 40, 23, 42, 15, 39, 10, 34, 11, 27, 15, 19, 22, 12],
    [12, 27, 16, 32, 23, 35, 30, 33, 36, 28, 36, 35, 30, 39, 23, 41, 16, 38, 11, 34],
    [13, 26, 18, 19, 25, 12, 26, 8, 27, 14, 31, 21, 26, 19, 20, 24, 17, 29],
  )
  p.shape('#fff8dc', 16, 24, 23, 22, 34, 25, 35, 28, 23, 27, 16, 29, 13, 28)
  p.oval(24, 31, 10, 4, iron[3])
  p.face(iron, 18, 27, 11)
  p.line(16, 36, 20, 38, gold[3])
  p.line(28, 38, 34, 34, gold[3])
  p.gleam(ember[3], 39, 16)
  p.gleam(gold[3], 10, 19, 1)
  p.box(41, 24, 2, 2, ember[2])
}

function magma(p: Brush) {
  p.blob(rock, 22, 34, 14, 9)
  p.blob(rock, 9, 35, 6, 4)
  p.blob(rock, 38, 34, 6, 5)
  p.form(
    rock,
    [7, 29, 9, 19, 15, 12, 25, 11, 34, 16, 39, 24, 37, 34, 30, 38, 16, 37],
    [8, 27, 19, 31, 28, 30, 38, 24, 36, 33, 30, 37, 17, 36, 9, 32],
    [10, 23, 15, 14, 24, 12, 31, 16, 27, 18, 20, 18, 15, 21],
  )
  p.line(23, 12, 20, 17, gold[1], 2)
  p.line(20, 17, 25, 21, gold[1], 2)
  p.line(25, 21, 30, 20, gold[1], 2)
  p.line(23, 12, 20, 17, gold[3])
  p.line(20, 17, 25, 21, gold[3])
  p.line(25, 21, 30, 20, gold[3])
  p.oval(24, 30, 11, 6, earth[2])
  p.face(earth, 18, 26, 12)
  p.box(22, 32, 4, 2, earth[0])
  p.box(23, 32, 2, 1, ember[3])
  p.line(5, 33, 9, 35, gold[4])
  p.line(39, 32, 42, 33, gold[4])
  p.gleam(ember[3], 34, 9)
  p.box(11, 9, 2, 2, gold[3])
}

const portraits = new Map<string, (p: Brush) => void>([
  ['gravity', gravity],
  ['cloud', cloud],
  ['em', em],
  ['iron', (p) => ferret(p, false)],
  ['air', air],
  ['fuel', fuel],
  ['rock', craggle],
  ['heat', heat],
  ['star', star],
  ['magnet', (p) => ferret(p, true)],
  ['spark', spark],
  ['fire', fire],
  ['melt', melt],
  ['magma', magma],
])
const spriteCache = new Map<string, string>()

export function originArt(id: string): string {
  const draw = portraits.get(id)
  if (!draw) return ''
  const cached = spriteCache.get(id)
  if (cached) return cached
  const p = brush()
  draw(p)
  const sprite = p.ctx.canvas.toDataURL()
  spriteCache.set(id, sprite)
  return sprite
}
