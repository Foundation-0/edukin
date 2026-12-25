// The player's explorer, drawn from their chosen look. The classic look draws the original explorer pixel for pixel.
import { classicLook, type HairColor, type Look, type OutfitColor, type Skin } from '../look'

/** The frame of `explorer` in which they sit on the ground. 0 stands, 1 and 2 walk. */
export const SITTING = 3

type Direction = 'up' | 'down' | 'left' | 'right'
type Point = readonly [number, number]

const ink = '#292333'
const leather = '#6b3c35'
const leatherLight = '#a06042'
const brass = '#f3c775'
const navy = '#2d3d58'
const blue = '#49617b'
const sky = '#678592'
const hatShade = '#aa744c'
const hat = '#d8a267'
const hatLight = '#efc68a'
const eyeShine = '#fff2c8'
const cream = '#f6eedc'
const creamShade = '#cfc0a4'
const denim = '#3b5578'
const denimLight = '#53749a'

const skins: Record<Skin, { shade: string; base: string; light: string; blush: string }> = {
  light: { shade: '#d9977a', base: '#f7cfb0', light: '#ffe6d0', blush: '#f29a8a' },
  fair: { shade: '#cc8660', base: '#f0b88e', light: '#ffd6ae', blush: '#e88b72' },
  tan: { shade: '#c07950', base: '#e9a966', light: '#ffca83', blush: '#d9815d' },
  brown: { shade: '#85492f', base: '#b06a44', light: '#d18c5e', blush: '#a3523b' },
  deep: { shade: '#4f2d20', base: '#7a4a33', light: '#9b6446', blush: '#7d3e2e' },
}
const hairs: Record<HairColor, { base: string; light: string }> = {
  brown: { base: '#443035', light: '#704638' },
  black: { base: '#25222f', light: '#454056' },
  blonde: { base: '#c48a38', light: '#f0c45e' },
  ginger: { base: '#a2402b', light: '#dc6c3a' },
  pink: { base: '#d0548c', light: '#ff9cc6' },
  purple: { base: '#74479f', light: '#ab7ad8' },
  blue: { base: '#3a68a8', light: '#6fb0e8' },
  mint: { base: '#2f8c80', light: '#68d4bc' },
}
const cloths: Record<OutfitColor, { dark: string; base: string; light: string }> = {
  red: { dark: '#a73237', base: '#dd4934', light: '#ff8042' },
  purple: { dark: '#5b3a8e', base: '#8a5cc8', light: '#bb98f0' },
  pink: { dark: '#b0427a', base: '#e8679f', light: '#ffa6cb' },
  blue: { dark: '#2c4f8e', base: '#3f80d2', light: '#7fbaf2' },
  green: { dark: '#2d6c45', base: '#46a058', light: '#8ad27c' },
  yellow: { dark: '#b0702a', base: '#eab23a', light: '#ffe17c' },
}

function canvas(width: number, height: number) {
  const image = document.createElement('canvas')
  image.width = width
  image.height = height
  const ctx = image.getContext('2d')!
  const box = (color: string, x: number, y: number, w: number, h = 1) => {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  // Sample at pixel centers so angled edges have hard, fully opaque steps.
  const shape = (color: string, ...points: Point[]) => {
    const top = Math.min(...points.map(([, y]) => y))
    const bottom = Math.max(...points.map(([, y]) => y))
    for (let y = top; y < bottom; y++) {
      const edges: number[] = []
      for (let i = 0; i < points.length; i++) {
        const [ax, ay] = points[i]
        const [bx, by] = points[(i + 1) % points.length]
        const row = y + 0.5
        if (ay > row !== by > row) edges.push(ax + ((row - ay) * (bx - ax)) / (by - ay))
      }
      edges.sort((a, b) => a - b)
      for (let edge = 0; edge + 1 < edges.length; edge += 2) {
        const left = Math.ceil(edges[edge] - 0.5)
        const right = Math.ceil(edges[edge + 1] - 0.5)
        box(color, left, y, right - left)
      }
    }
  }
  return { image, box, shape }
}

let worn: Look = classicLook
const drawn = new Map<string, HTMLCanvasElement>()
const keyOf = (look: Look) =>
  [look.body, look.skin, look.hair, look.hairColor, look.outfit, look.color, look.hat].join('.')

/** Dresses the explorer that the world, the HUD and the skill tree draw. */
export function wear(look: Look | undefined) {
  worn = look ?? classicLook
}

export function explorer(dir: Direction, frame: number, look: Look = worn): HTMLCanvasElement {
  const key = `${keyOf(look)}:${dir}:${frame}`
  const cached = drawn.get(key)
  if (cached) return cached
  const { image, box, shape } = canvas(30, 38)
  if (dir === 'left') {
    const ctx = image.getContext('2d')!
    ctx.translate(30, 0)
    ctx.scale(-1, 1)
    ctx.drawImage(explorer('right', frame, look), 0, 0)
  } else {
    paint(look, dir, frame, box, shape)
  }
  drawn.set(key, image)
  return image
}

type Box = (color: string, x: number, y: number, w: number, h?: number) => void
type Shape = (color: string, ...points: Point[]) => void

function paint(look: Look, dir: 'up' | 'down' | 'right', frame: number, box: Box, shape: Shape) {
  const side = dir === 'right'
  const back = dir === 'up'
  const front = !side && !back
  /** Sitting on the ground: all of the body six pixels lower, and the boots out in front. */
  const sits = frame === SITTING
  const bob = sits ? 6 : frame === 0 ? 0 : 1
  const near = frame === 2 ? -2 : 0
  const far = frame === 1 ? -2 : 0
  const skin = skins[look.skin]
  const hair = hairs[look.hairColor]
  const cloth = cloths[look.color]
  const dress = look.outfit === 'sundress'
  const overalls = look.outfit === 'overalls'
  const hoodie = look.outfit === 'hoodie'
  const coat = look.outfit === 'explorer'
  const hatted = look.hat === 'explorer' || look.hat === 'sunhat'

  const body = (color: string, ...points: Point[]) =>
    shape(color, ...points.map(([x, y]) => [x, y + bob] as const))
  const detail = (color: string, x: number, y: number, w: number, h = 1) => box(color, x, y + bob, w, h)
  const mirror = (points: Point[]) => points.map(([x, y]) => [29 - x, y] as const)

  // Shoes: leather boots with the coat, sneakers with the hoodie and overalls, little shoes with the dress.
  const shoe = coat
    ? { dark: leather, light: leatherLight, glint: brass, shade: leatherLight }
    : dress
      ? { dark: cloth.dark, light: cloth.base, glint: cloth.light, shade: cloth.base }
      : { dark: creamShade, light: cream, glint: cloth.base, shade: '#ffffff' }
  const boot = (x: number, y: number, w: number, light: boolean) => {
    shape(ink, [x, y], [x + w - 1, y], [x + w - 1, y + 2], [x + w, y + 2], [x + w, y + 5], [x, y + 5])
    box(light ? shoe.light : shoe.dark, x + 1, y + 1, w - 2, 3)
    box(light ? shoe.glint : shoe.shade, x + 2, y + 2, w - 3)
    box(ink, x + 1, y + 4, w - 1)
  }

  // Hair that hangs behind the head and body.
  if (look.hair === 'ponytail' && !back) {
    if (side) {
      body(ink, [6, 7], [11, 7], [10, 12], [7, 17], [5, 24], [3, 27], [1, 25], [2, 18], [4, 11])
      body(hair.base, [7, 8], [10, 8], [9, 12], [6, 17], [4, 24], [3, 25], [2, 24], [3, 18], [5, 11])
      body(hair.light, [7, 9], [8, 9], [6, 14], [5, 13])
      detail(cloth.base, 7, 9, 3, 2)
    } else {
      body(ink, [20, 6], [26, 5], [29, 11], [28, 21], [25, 26], [24, 21], [23, 13])
      body(hair.base, [21, 7], [26, 6], [28, 11], [27, 20], [25, 24], [25, 20], [24, 13])
      detail(hair.light, 26, 10, 1, 6)
      if (!hatted) detail(cloth.base, 22, 6, 3, 2)
    }
  }

  if (!sits) {
    boot(side ? 14 + (frame === 1 ? 3 : 0) : 16, 33 + far, 6, false)
    boot(side ? 12 - (frame === 2 ? 3 : 0) : 8, 33 + near, 6, true)
  }

  // Legs: trousers, or bare legs under the dress.
  const leg = overalls ? cloth : hoodie ? { dark: '#22324a', base: denim, light: denimLight } : null
  if (sits) {
    // Drawn over the body, further down: they lie in front of it.
  } else if (dress) {
    if (side) {
      shape(ink, [11, 28], [19, 28], [19, 34], [11, 34])
      box(skin.base, 12, 28, 6, 6)
      box(skin.shade, 15, 28, 1, 6)
    } else {
      shape(ink, [9, 28], [21, 28], [21, 34], [9, 34])
      box(skin.base, 10, 28, 4, 6)
      box(skin.base, 16, 28, 4, 6)
      box(skin.shade, 14, 28, 2, 6)
      box(ink, 14, 30, 2, 4)
    }
  } else {
    shape(ink, [8, 26], [22, 26], [22, 34], [16, 35], [14, 33], [13, 35], [8, 34])
    shape(leg ? leg.base : navy, [9, 27], [21, 27], [21, 33], [17, 34], [15, 32], [12, 34], [9, 33])
    box(leg ? leg.light : blue, 10, 30, 3, 3)
    box(leg ? leg.light : blue, 17, 31, 2, 2)
  }

  // The body: coat, hoodie, shirt under overalls, or the dress.
  const top = coat
    ? { dark: navy, base: navy, light: blue }
    : hoodie
      ? cloth
      : overalls
        ? { dark: creamShade, base: cream, light: '#ffffff' }
        : cloth
  if (dress) {
    body(ink, [9, 20], [20, 20], [23, 24], [25, 29], [23, 32], [6, 32], [4, 29], [6, 24])
    body(cloth.base, [9, 22], [20, 22], [22, 25], [24, 29], [22, 31], [7, 31], [5, 29], [7, 25])
    body(cloth.dark, [5, 28], [24, 28], [24, 29], [22, 31], [7, 31], [5, 29])
    body(cloth.light, [8, 26], [10, 26], [8, 30], [6, 30])
    detail(cloth.dark, 9, 25, 12)
    detail('#ffffff', 14, 25, 2)
    detail(cloth.light, 12, 27, 1)
    detail(cloth.light, 17, 27, 1)
    detail(cloth.light, 20, 26, 1)
  } else {
    body(ink, [9, 20], [20, 20], [24, 24], [24, 30], [21, 32], [8, 32], [5, 29], [6, 24])
    body(top.base, [9, 22], [20, 22], [23, 25], [22, 29], [20, 31], [9, 31], [6, 28], [7, 24])
    detail(top.light, 8, 25, 3, 4)
    detail(top.light, 17, 26, 3, 3)
    if (coat) {
      detail(ink, 9, 30, 12)
      detail(leatherLight, 10, 30, 8)
      detail(brass, 14, 30, 2)
    } else if (hoodie) {
      detail(top.dark, 8, 30, 14)
      if (front) {
        detail(top.dark, 11, 27, 8, 3)
        detail(ink, 11, 27, 8)
      }
    } else {
      // Overalls: the bib in front, straps crossing behind.
      detail(cloth.base, 8, 29, 14, 2)
      if (front) {
        body(ink, [10, 24], [20, 24], [20, 31], [10, 31])
        body(cloth.base, [11, 25], [19, 25], [19, 31], [11, 31])
        detail(cloth.light, 12, 26, 2, 4)
        detail(cloth.dark, 14, 27, 3, 2)
        detail(brass, 11, 25, 1)
        detail(brass, 18, 25, 1)
      } else if (back) {
        body(cloth.base, [10, 22], [12, 22], [19, 29], [17, 29])
        body(cloth.base, [17, 22], [19, 22], [12, 29], [10, 29])
      } else {
        body(ink, [12, 24], [19, 24], [19, 31], [12, 31])
        body(cloth.base, [13, 25], [19, 25], [19, 31], [13, 31])
        detail(cloth.light, 14, 26, 2, 4)
      }
    }
  }
  // The backpack every explorer carries; its straps show from the front with the coat and the hoodie.
  if (back) {
    body(ink, [9, 22], [19, 22], [21, 24], [21, 30], [19, 32], [10, 32], [8, 30], [8, 24])
    body(leatherLight, [10, 23], [19, 23], [20, 25], [20, 30], [18, 31], [10, 31], [9, 29], [9, 24])
    detail(leather, 9, 26, 11)
    detail(hat, 11, 24, 7)
    detail(leather, 11, 28, 7, 3)
    detail(brass, 14, 26, 2, 2)
  } else if (side) {
    body(ink, [7, 22], [12, 22], [14, 26], [12, 31], [6, 31], [5, 28], [5, 24])
    body(leatherLight, [7, 23], [11, 23], [12, 26], [11, 30], [7, 30], [6, 28], [6, 24])
    detail(hat, 7, 24, 4)
    detail(leather, 6, 26, 6)
    detail(brass, 8, 26, 2, 2)
  } else if (coat || hoodie) {
    detail(leatherLight, 9, 23, 2, 6)
    detail(leatherLight, 19, 23, 2, 6)
    if (coat) {
      detail(blue, 12, 26, 5, 3)
      detail(sky, 13, 27, 3)
    }
  }

  // Arms: sleeves end at the wrist; the dress leaves them bare.
  const handX = side ? (sits ? 20 : frame === 2 ? 15 : 19) : 6
  const arm = (x: number) => {
    if (!dress) return
    detail(ink, x, 22, 4, 6)
    detail(skin.base, x + 1, 23, 2, 5)
    detail(cloth.light, x, 22, 4, 2)
    detail(cloth.base, x, 23, 4, 1)
  }
  arm(handX)
  if (!side) arm(21)
  detail(ink, handX, 27, 4, 4)
  detail(skin.shade, handX + 1, 28, 2, 2)
  detail(skin.base, handX + 1, 28, 2)
  if (!side) {
    detail(ink, 21, 27, 4, 4)
    detail(skin.shade, 22, 28, 2, 2)
    detail(skin.base, 22, 28, 2)
  }

  // Sitting, the legs lie on the ground: straight out to the side, or toward whoever looks. From behind they are hidden.
  if (sits && !back) {
    const cloths = dress ? { base: skin.base, light: skin.light } : leg ? leg : { base: navy, light: blue }
    if (side) {
      box(ink, 13, 31, 11, 7)
      box(cloths.base, 13, 32, 10, 5)
      box(cloths.light, 14, 32, 7, 2)
      boot(22, 33, 5, true)
      box(ink, 22, 31, 5, 2)
      box(shoe.light, 23, 32, 3, 2)
      if (dress) {
        // The skirt over the knee.
        box(cloth.base, 13, 31, 5, 6)
        box(cloth.light, 14, 32, 2, 4)
        box(cloth.dark, 17, 31, 1, 6)
      }
      // A hand on the knee.
      box(ink, 15, 29, 4, 4)
      box(skin.base, 16, 30, 2)
      box(skin.shade, 16, 31, 2)
    } else {
      box(ink, 7, 31, 16, 3)
      box(cloths.base, 8, 31, 14, 6)
      box(ink, 8, 37, 14)
      box(cloths.light, 9, 31, 4)
      box(cloths.light, 17, 31, 4)
      if (dress) box(cloth.base, 8, 31, 14, 2)
      for (const x of [8, 16]) {
        // The soles, toes up.
        box(ink, x, 33, 6, 5)
        box(x === 8 ? shoe.light : shoe.dark, x + 1, 34, 4, 3)
        box(x === 8 ? shoe.glint : shoe.shade, x + 2, 35, 2)
      }
    }
  }
  // The collar: the explorer's scarf, the hood, the shirt collar, or the dress straps.
  if (coat || hoodie) {
    const scarf = coat ? cloth : { dark: cloth.dark, base: cloth.dark, light: cloth.base }
    body(ink, [8, 20], [21, 20], [23, 23], [23, 25], [19, 26], [14, 27], [8, 25])
    body(scarf.dark, [9, 21], [21, 21], [22, 24], [18, 25], [13, 26], [9, 24])
    detail(scarf.base, 9, 23, 13)
    detail(scarf.light, 11, 23, 6)
    const drop = Math.min(bob, 1)
    if (coat && (side || back)) {
      body(ink, [9, 22], [11, 24], [8, 27], [3, 29 - drop], [1, 27 - drop], [5, 26], [6, 23])
      body(scarf.base, [8, 23], [10, 24], [7, 27], [3, 28 - drop], [3, 27 - drop], [6, 26])
      detail(scarf.light, 5, 26, 2)
    } else if (coat) {
      body(ink, [17, 23], [21, 23], [22, 25], [21, 28], [18, 29], [16, 27])
      body(scarf.dark, [18, 24], [20, 24], [21, 26], [19, 28], [17, 27])
      detail(scarf.light, 18, 25, 2)
    } else if (back) {
      // The hood lies on the shoulders.
      body(ink, [8, 20], [21, 20], [22, 23], [19, 27], [10, 27], [7, 23])
      body(cloth.base, [9, 21], [20, 21], [21, 23], [18, 26], [11, 26], [8, 23])
      detail(cloth.dark, 11, 24, 7)
    } else if (side) {
      body(ink, [7, 20], [13, 20], [13, 26], [8, 26], [6, 23])
      body(cloth.base, [8, 21], [12, 21], [12, 25], [9, 25], [7, 23])
    } else {
      detail('#ffffff', 12, 25, 1, 3)
      detail('#ffffff', 17, 25, 1, 3)
    }
  } else if (overalls) {
    body(ink, [9, 20], [21, 20], [22, 23], [8, 23])
    body(cream, [10, 21], [20, 21], [21, 22], [9, 22])
    if (front) {
      detail(cloth.base, 10, 22, 2, 3)
      detail(cloth.base, 18, 22, 2, 3)
    }
  } else {
    // The dress: a neckline and two straps.
    body(ink, [10, 20], [20, 20], [20, 23], [10, 23])
    detail(skin.base, 11, 20, 8, 3)
    detail(skin.shade, 11, 20, 8)
    if (!side) {
      detail(cloth.base, 10, 20, 2, 3)
      detail(cloth.base, 18, 20, 2, 3)
    } else {
      detail(cloth.base, 13, 20, 2, 3)
    }
  }

  // The head.
  body(ink, [6, 10], [22, 10], [25, 13], [25, 17], [23, 19], [22, 22], [18, 24], [11, 24], [7, 21], [5, 18], [5, 13])
  // Without a wide hat, the top of the head shows.
  if (!hatted) {
    const crown = look.hair === 'curly' ? 1 : 0
    body(ink, [8, 5 - crown], [11, 3 - crown], [19, 3 - crown], [22, 5 - crown], [25, 9], [25, 13], [5, 13], [5, 9])
    body(hair.base, [9, 5 - crown], [11, 4 - crown], [19, 4 - crown], [21, 5 - crown], [24, 9], [24, 13], [6, 13], [6, 9])
    if (look.hair === 'curly') {
      for (const [x, y] of [[7, 5], [12, 3], [17, 3], [21, 5], [23, 9], [6, 9]] as const)
        detail(hair.light, x, y, 2)
    } else {
      body(hair.light, [10, 5], [16, 4], [19, 5], [13, 6], [11, 8], [9, 8])
    }
  }
  if (back) {
    body(hair.base, [7, 11], [22, 11], [24, 15], [23, 18], [21, 21], [18, 22], [11, 22], [7, 19], [6, 16])
    body(hair.light, [7, 14], [13, 14], [12, 19], [10, 17], [9, 20], [8, 17])
    detail(skin.shade, 10, 21, 2)
    detail(skin.base, 18, 21, 2)
  } else if (side) {
    body(skin.shade, [8, 11], [22, 11], [23, 16], [24, 18], [22, 19], [21, 22], [17, 23], [12, 22], [8, 19], [6, 16])
    body(
      skin.base,
      [10, 12],
      [21, 12],
      [22, 14],
      [22, 17],
      [23, 18],
      [21, 19],
      [21, 21],
      [16, 22],
      [12, 20],
      [9, 19],
      [7, 16],
    )
    body(
      hair.base,
      [7, 11],
      [22, 11],
      [20, 14],
      [17, 14],
      [15, 16],
      [15, 19],
      [13, 18],
      [12, 16],
      [10, 17],
      [10, 20],
      [7, 18],
      [6, 15],
    )
    detail(hair.light, 8, 14, 4)
    detail(ink, 19, 16, 2, 3)
    detail(eyeShine, 19, 16, 1)
    if (look.body === 'girl') detail(ink, 21, 15, 1)
    detail(skin.light, 21, 18, 2)
    detail(look.body === 'girl' ? skin.blush : '#a73237', 20, 20, 2)
    if (look.body === 'girl') detail(leather, 22, 21, 1)
  } else {
    body(
      skin.shade,
      [7, 12],
      [22, 12],
      [24, 15],
      [24, 17],
      [22, 18],
      [22, 21],
      [18, 23],
      [12, 23],
      [8, 21],
      [8, 18],
      [6, 17],
      [6, 15],
    )
    body(skin.base, [9, 12], [21, 12], [22, 17], [21, 21], [18, 22], [12, 22], [9, 20], [8, 16])
    body(
      hair.base,
      [7, 12],
      [23, 12],
      [23, 17],
      [21, 15],
      [19, 15],
      [17, 13],
      [14, 16],
      [11, 17],
      [12, 15],
      [9, 16],
      [8, 19],
      [7, 17],
    )
    detail(hair.light, 9, 14, 5)
    detail(ink, 10, 17, 3, 3)
    detail(ink, 17, 17, 3, 3)
    detail(eyeShine, 11, 17, 1)
    detail(eyeShine, 18, 17, 1)
    if (look.body === 'girl') {
      detail(ink, 9, 16, 1)
      detail(ink, 20, 16, 1)
    }
    detail(skin.light, 14, 19, 2)
    detail(skin.blush, 9, 20, 2)
    detail(skin.blush, 19, 20, 2)
    detail(leather, 14, 21, 3)
    detail(skin.light, 15, 22, 2)
  }

  // Hair that falls in front of the shoulders or sits on the head.
  const tie = look.hat === 'bow' ? cloth.base : cloth.light
  if (look.hair === 'long') {
    if (back) {
      body(ink, [6, 12], [24, 12], [25, 21], [24, 28], [21, 30], [9, 30], [6, 28], [5, 21])
      body(hair.base, [7, 12], [23, 12], [24, 21], [23, 27], [21, 29], [9, 29], [7, 27], [6, 21])
      body(hair.light, [9, 14], [12, 14], [12, 26], [10, 27], [9, 24])
      detail(hair.light, 17, 15, 2, 10)
    } else if (side) {
      body(ink, [5, 12], [12, 12], [13, 19], [12, 27], [10, 29], [5, 29], [4, 21])
      body(hair.base, [6, 13], [11, 13], [12, 19], [11, 26], [9, 28], [6, 28], [5, 21])
      detail(hair.light, 7, 16, 2, 9)
    } else {
      const lock: Point[] = [[4, 12], [9, 12], [9, 18], [8, 27], [6, 29], [3, 27], [3, 18]]
      const fill: Point[] = [[5, 13], [8, 13], [8, 18], [7, 26], [6, 28], [4, 26], [4, 18]]
      body(ink, ...lock)
      body(hair.base, ...fill)
      body(ink, ...mirror(lock))
      body(hair.base, ...mirror(fill))
      detail(hair.light, 5, 16, 1, 8)
      detail(hair.light, 24, 16, 1, 8)
    }
  } else if (look.hair === 'pigtails') {
    const tail: Point[] = [[3, 13], [7, 13], [8, 17], [7, 23], [5, 27], [3, 26], [1, 21], [2, 16]]
    const fill: Point[] = [[4, 14], [6, 14], [7, 17], [6, 23], [5, 25], [4, 25], [2, 21], [3, 16]]
    const both = !side
    if (side) {
      body(ink, ...tail.map(([x, y]) => [x + 3, y] as const))
      body(hair.base, ...fill.map(([x, y]) => [x + 3, y] as const))
      detail(hair.light, 7, 17, 1, 5)
      detail(tie, 6, 14, 3, 2)
    }
    if (both) {
      body(ink, ...tail)
      body(hair.base, ...fill)
      body(ink, ...mirror(tail))
      body(hair.base, ...mirror(fill))
      detail(hair.light, 4, 17, 1, 5)
      detail(hair.light, 25, 17, 1, 5)
      detail(tie, 4, 14, 3, 2)
      detail(tie, 23, 14, 3, 2)
    }
  } else if (look.hair === 'ponytail' && back) {
    body(ink, [11, 6], [19, 6], [18, 12], [18, 22], [16, 28], [13, 28], [11, 22], [12, 12])
    body(hair.base, [12, 7], [18, 7], [17, 12], [17, 22], [15, 27], [14, 27], [12, 22], [13, 12])
    detail(hair.light, 13, 13, 1, 9)
    detail(tie, 12, hatted ? 15 : 9, 6, 2)
  } else if (look.hair === 'curly') {
    const puff: Point[] = [[4, 11], [8, 11], [9, 16], [8, 21], [4, 22], [2, 19], [2, 14]]
    const fill: Point[] = [[5, 12], [8, 12], [8, 16], [7, 20], [5, 21], [3, 19], [3, 14]]
    body(ink, ...(side ? puff.map(([x, y]) => [x + 2, y] as const) : puff))
    body(hair.base, ...(side ? fill.map(([x, y]) => [x + 2, y] as const) : fill))
    if (!side) {
      body(ink, ...mirror(puff))
      body(hair.base, ...mirror(fill))
      detail(hair.light, 24, 14, 2)
      detail(hair.light, 25, 18, 1)
    }
    detail(hair.light, side ? 6 : 4, 14, 2)
    detail(hair.light, side ? 5 : 3, 18, 1)
  } else if (look.hair === 'buns') {
    const bun = (x: number) => {
      body(ink, [x - 3, 3], [x + 3, 3], [x + 4, 6], [x + 3, 10], [x - 3, 10], [x - 4, 6])
      body(hair.base, [x - 2, 4], [x + 2, 4], [x + 3, 6], [x + 2, 9], [x - 2, 9], [x - 3, 6])
      detail(hair.light, x - 1, 5, 2)
    }
    if (side) bun(9)
    else {
      bun(6)
      bun(23)
    }
  }

  // Headwear.
  if (hatted) {
    const sun = look.hat === 'sunhat'
    const straw = sun ? { shade: '#d9b27a', base: '#f2d79c', light: '#fff0c4' } : { shade: hatShade, base: hat, light: hatLight }
    body(ink, [2, 9], [6, 8], [8, 3], [10, 1], [19, 1], [22, 3], [24, 8], [28, 10], [29, 12], [27, 15], [21, 15], [17, 14], [10, 15], [4, 15], [1, 13])
    body(
      straw.shade,
      [2, 10],
      [7, 9],
      [9, 3],
      [11, 2],
      [19, 2],
      [22, 5],
      [23, 9],
      [27, 10],
      [28, 12],
      [26, 14],
      [21, 14],
      [17, 13],
      [9, 14],
      [4, 14],
      [2, 12],
    )
    body(
      straw.base,
      [3, 10],
      [8, 9],
      [9, 5],
      [11, 3],
      [18, 2],
      [21, 4],
      [22, 9],
      [27, 11],
      [26, 12],
      [22, 12],
      [17, 11],
      [9, 12],
      [4, 13],
      [2, 12],
    )
    body(straw.light, [9, 7], [10, 4], [12, 3], [17, 3], [20, 4], [14, 5], [12, 7])
    body(cloth.dark, [8, 7], [12, 8], [19, 8], [22, 7], [23, 10], [19, 11], [12, 11], [7, 10])
    detail(cloth.base, 10, 9, 10)
    detail(cloth.light, 11, 9, 4)
    detail(straw.light, 3, 11, 5)
    detail(straw.light, 22, 11, 5)
    if (sun) {
      // A little flower tucked in the band.
      const fx = back ? 9 : side ? 9 : 20
      detail(ink, fx - 1, 7, 5, 4)
      detail('#ffffff', fx, 7, 3, 4)
      detail('#ffffff', fx - 1, 8, 5, 2)
      detail(brass, fx + 1, 8, 1, 2)
    } else if (!back) {
      detail(leather, side ? 20 : 15, 8, 3, 3)
      detail(brass, side ? 20 : 15, 8, 2, 2)
    }
  } else if (look.hat === 'cap') {
    body(ink, [7, 4], [11, 1], [19, 1], [23, 4], [25, 10], [5, 10])
    body(cloth.base, [8, 4], [11, 2], [19, 2], [22, 4], [24, 9], [6, 9])
    body(cloth.light, [11, 3], [15, 3], [13, 5], [10, 6])
    detail(cloth.dark, 6, 8, 18)
    detail(ink, 14, 1, 2)
    if (side) {
      body(ink, [19, 7], [27, 8], [29, 10], [28, 12], [19, 12])
      body(cloth.dark, [20, 8], [27, 9], [28, 10], [27, 11], [20, 11])
    } else if (front) {
      body(ink, [6, 9], [24, 9], [26, 12], [4, 12])
      body(cloth.dark, [7, 10], [23, 10], [24, 11], [6, 11])
    } else {
      detail(ink, 13, 8, 4, 2)
      detail(skin.base, 14, 8, 2)
    }
  } else if (look.hat === 'bow') {
    const bx = side ? 9 : back ? 15 : 20
    body(ink, [bx - 6, 2], [bx - 1, 4], [bx + 1, 4], [bx + 6, 2], [bx + 6, 9], [bx + 1, 7], [bx - 1, 7], [bx - 6, 9])
    body(cloth.base, [bx - 5, 3], [bx - 1, 5], [bx + 1, 5], [bx + 5, 3], [bx + 5, 8], [bx + 1, 6], [bx - 1, 6], [bx - 5, 8])
    detail(cloth.light, bx - 4, 4, 2)
    detail(cloth.light, bx + 3, 4, 2)
    detail(ink, bx - 1, 4, 2, 4)
    detail(cloth.dark, bx - 1, 5, 2, 2)
  } else if (look.hat === 'flower') {
    const fx = side ? 9 : back ? 8 : 21
    const petal = '#ffd6ea'
    detail(ink, fx - 3, 5, 7, 7)
    detail(petal, fx - 2, 5, 5, 7)
    detail(petal, fx - 3, 6, 7, 5)
    detail('#ff9cc6', fx - 2, 9, 1)
    detail('#ff9cc6', fx + 2, 7, 1)
    detail(ink, fx - 1, 7, 3, 3)
    detail(brass, fx, 8, 1)
    detail('#ffe58a', fx - 1, 8, 1)
    detail('#ffe58a', fx + 1, 8, 1)
    detail('#ffe58a', fx, 7, 1)
    detail('#ffe58a', fx, 9, 1)
  }
}

/** The colour a creator swatch shows for a skin, hair or outfit choice. */
export function swatch(part: 'skin' | 'hairColor' | 'color', id: string): string {
  if (part === 'skin') return skins[id as Skin].base
  if (part === 'hairColor') return hairs[id as HairColor].light
  return cloths[id as OutfitColor].base
}
