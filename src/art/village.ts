type Direction = 'up' | 'down' | 'left' | 'right'
type Point = readonly [number, number]

const ink = '#292333'
const leather = '#6b3c35'
const leatherLight = '#a06042'
const brass = '#f3c775'
const navy = '#2d3d58'
const blue = '#49617b'
const sky = '#678592'
const skinShade = '#c07950'
const skin = '#e9a966'
const skinLight = '#ffca83'
const hair = '#443035'
const hairLight = '#704638'
const redDark = '#a73237'
const red = '#dd4934'
const redLight = '#ff8042'
const hatShade = '#aa744c'
const hat = '#d8a267'
const hatLight = '#efc68a'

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

const explorers = new Map<string, HTMLCanvasElement>()

export function explorer(dir: Direction, frame: number): HTMLCanvasElement {
  const key = `${dir}:${frame}`
  const cached = explorers.get(key)
  if (cached) return cached
  const { image, box, shape } = canvas(30, 38)
  if (dir === 'left') {
    const ctx = image.getContext('2d')!
    ctx.translate(30, 0)
    ctx.scale(-1, 1)
    ctx.drawImage(explorer('right', frame), 0, 0)
  } else {
    const side = dir === 'right'
    const back = dir === 'up'
    const bob = frame === 0 ? 0 : 1
    const near = frame === 2 ? -2 : 0
    const far = frame === 1 ? -2 : 0
    const boot = (x: number, y: number, w: number, light: boolean) => {
      shape(ink, [x, y], [x + w - 1, y], [x + w - 1, y + 2], [x + w, y + 2], [x + w, y + 5], [x, y + 5])
      box(light ? leatherLight : leather, x + 1, y + 1, w - 2, 3)
      box(light ? brass : leatherLight, x + 2, y + 2, w - 3)
      box(ink, x + 1, y + 4, w - 1)
    }

    boot(side ? 14 + (frame === 1 ? 3 : 0) : 16, 33 + far, 6, false)
    boot(side ? 12 - (frame === 2 ? 3 : 0) : 8, 33 + near, 6, true)
    shape(ink, [8, 26], [22, 26], [22, 34], [16, 35], [14, 33], [13, 35], [8, 34])
    shape(navy, [9, 27], [21, 27], [21, 33], [17, 34], [15, 32], [12, 34], [9, 33])
    box(blue, 10, 30, 3, 3)
    box(blue, 17, 31, 2, 2)

    const body = (color: string, ...points: Point[]) =>
      shape(color, ...points.map(([x, y]) => [x, y + bob] as const))
    const detail = (color: string, x: number, y: number, w: number, h = 1) => box(color, x, y + bob, w, h)
    body(ink, [9, 20], [20, 20], [24, 24], [24, 30], [21, 32], [8, 32], [5, 29], [6, 24])
    body(navy, [9, 22], [20, 22], [23, 25], [22, 29], [20, 31], [9, 31], [6, 28], [7, 24])
    detail(blue, 8, 25, 3, 4)
    detail(blue, 17, 26, 3, 3)
    detail(ink, 9, 30, 12)
    detail(leatherLight, 10, 30, 8)
    detail(brass, 14, 30, 2)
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
    } else {
      detail(leatherLight, 9, 23, 2, 6)
      detail(leatherLight, 19, 23, 2, 6)
      detail(blue, 12, 26, 5, 3)
      detail(sky, 13, 27, 3)
    }

    const handX = side ? (frame === 2 ? 15 : 19) : 6
    detail(ink, handX, 27, 4, 4)
    detail(skinShade, handX + 1, 28, 2, 2)
    detail(skin, handX + 1, 28, 2)
    if (!side) {
      detail(ink, 21, 27, 4, 4)
      detail(skinShade, 22, 28, 2, 2)
      detail(skin, 22, 28, 2)
    }

    body(ink, [8, 20], [21, 20], [23, 23], [23, 25], [19, 26], [14, 27], [8, 25])
    body(redDark, [9, 21], [21, 21], [22, 24], [18, 25], [13, 26], [9, 24])
    detail(red, 9, 23, 13)
    detail(redLight, 11, 23, 6)
    if (side || back) {
      body(ink, [9, 22], [11, 24], [8, 27], [3, 29 - bob], [1, 27 - bob], [5, 26], [6, 23])
      body(red, [8, 23], [10, 24], [7, 27], [3, 28 - bob], [3, 27 - bob], [6, 26])
      detail(redLight, 5, 26, 2)
    } else {
      body(ink, [17, 23], [21, 23], [22, 25], [21, 28], [18, 29], [16, 27])
      body(redDark, [18, 24], [20, 24], [21, 26], [19, 28], [17, 27])
      detail(redLight, 18, 25, 2)
    }

    body(
      ink,
      [6, 10],
      [22, 10],
      [25, 13],
      [25, 17],
      [23, 19],
      [22, 22],
      [18, 24],
      [11, 24],
      [7, 21],
      [5, 18],
      [5, 13],
    )
    if (back) {
      body(hair, [7, 11], [22, 11], [24, 15], [23, 18], [21, 21], [18, 22], [11, 22], [7, 19], [6, 16])
      body(hairLight, [7, 14], [13, 14], [12, 19], [10, 17], [9, 20], [8, 17])
      detail(skinShade, 10, 21, 2)
      detail(skin, 18, 21, 2)
    } else if (side) {
      body(
        skinShade,
        [8, 11],
        [22, 11],
        [23, 16],
        [24, 18],
        [22, 19],
        [21, 22],
        [17, 23],
        [12, 22],
        [8, 19],
        [6, 16],
      )
      body(
        skin,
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
        hair,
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
      detail(hairLight, 8, 14, 4)
      detail(ink, 19, 16, 2, 3)
      detail('#fff2c8', 19, 16, 1)
      detail(skinLight, 21, 18, 2)
      detail(redDark, 20, 20, 2)
    } else {
      body(
        skinShade,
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
      body(skin, [9, 12], [21, 12], [22, 17], [21, 21], [18, 22], [12, 22], [9, 20], [8, 16])
      body(
        hair,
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
      detail(hairLight, 9, 14, 5)
      detail(ink, 10, 17, 3, 3)
      detail(ink, 17, 17, 3, 3)
      detail('#fff2c8', 11, 17, 1)
      detail('#fff2c8', 18, 17, 1)
      detail(skinLight, 14, 19, 2)
      detail('#d9815d', 9, 20, 2)
      detail('#d9815d', 19, 20, 2)
      detail(leather, 14, 21, 3)
      detail(skinLight, 15, 22, 2)
    }

    body(
      ink,
      [2, 9],
      [6, 8],
      [8, 3],
      [10, 1],
      [19, 1],
      [22, 3],
      [24, 8],
      [28, 10],
      [29, 12],
      [27, 15],
      [21, 15],
      [17, 14],
      [10, 15],
      [4, 15],
      [1, 13],
    )
    body(
      hatShade,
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
      hat,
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
    body(hatLight, [9, 7], [10, 4], [12, 3], [17, 3], [20, 4], [14, 5], [12, 7])
    body(redDark, [8, 7], [12, 8], [19, 8], [22, 7], [23, 10], [19, 11], [12, 11], [7, 10])
    detail(red, 10, 9, 10)
    detail(redLight, 11, 9, 4)
    detail(hatLight, 3, 11, 5)
    detail(hatLight, 22, 11, 5)
    if (!back) {
      detail(leather, side ? 20 : 15, 8, 3, 3)
      detail(brass, side ? 20 : 15, 8, 2, 2)
    }
  }
  explorers.set(key, image)
  return image
}

let cottageImage: HTMLCanvasElement | undefined

export function cottage(): HTMLCanvasElement {
  if (cottageImage) return cottageImage
  const { image, box, shape } = canvas(120, 104)
  const wood = '#62403d'
  const woodLit = '#8e5b48'
  const plaster = '#efc894'
  const plasterLit = '#f9ddab'
  const plasterShade = '#cb9774'
  const roofDark = '#693343'
  const roofShade = '#943f46'
  const roofMid = '#b84b45'
  const roofLit = '#d3624e'
  const roofGlint = '#ee8260'
  const stone = '#a47d6c'
  const mortar = '#7f6162'

  // Foundation, plaster infill and the staggered structural timbers.
  shape(
    ink,
    [13, 54],
    [109, 54],
    [109, 98],
    [112, 98],
    [112, 102],
    [105, 102],
    [105, 103],
    [13, 103],
    [13, 101],
    [9, 101],
    [9, 97],
    [13, 97],
  )
  box(plasterShade, 14, 55, 94, 44)
  box(plaster, 17, 64, 87, 33)
  box(plasterLit, 20, 72, 30, 21)
  box(plasterLit, 71, 66, 31, 20)
  box(plaster, 94, 66, 10, 34)
  box(plasterShade, 14, 91, 94, 5)
  box(wood, 14, 61, 4, 37)
  box(woodLit, 15, 71, 1, 23)
  box(wood, 104, 62, 4, 36)
  box(woodLit, 104, 65, 1, 26)
  box(wood, 62, 60, 5, 39)
  box(woodLit, 63, 70, 1, 25)
  box(wood, 17, 91, 88, 3)
  box(woodLit, 20, 91, 82)
  shape(wood, [66, 64], [70, 64], [77, 73], [74, 75])
  shape(wood, [98, 74], [104, 65], [107, 65], [102, 77])
  box(mortar, 13, 97, 96, 5)
  for (let x = 15; x < 105; x += 11) {
    box(stone, x, 97, 9, 2)
    box('#bd957c', x + 1, 97, 5)
    box(stone, x + 4, 100, 6)
  }
  for (const [x, y] of [
    [21, 71],
    [23, 86],
    [54, 69],
    [54, 87],
    [73, 88],
    [93, 67],
    [99, 89],
  ]) {
    box(plasterShade, x, y, 4)
    box(plasterShade, x + 2, y + 1, 3)
    box(plasterLit, x - 1, y + 2, 6)
  }

  // Brick chimney with a black flue and lit southwest faces.
  shape(ink, [76, 1], [95, 1], [95, 6], [93, 6], [93, 30], [79, 27], [79, 7], [76, 7])
  box('#713f46', 80, 6, 12, 20)
  box('#a6534a', 80, 7, 8, 17)
  for (let y = 8; y <= 23; y += 5) {
    box('#d07b61', 81, y, 6, 2)
    box('#ae6357', 89, y + 1, 3, 2)
    box(roofDark, 80, y + 3, 12)
    box(roofShade, 84 + (y % 2) * 2, y, 1, 3)
  }
  box('#b67b68', 77, 3, 17, 3)
  box('#dfa282', 77, 2, 16)
  box(wood, 81, 3, 10)
  box('#70454b', 79, 6, 14)

  shape(
    ink,
    [27, 16],
    [39, 14],
    [90, 14],
    [95, 19],
    [118, 54],
    [119, 59],
    [115, 63],
    [5, 63],
    [2, 60],
    [3, 55],
    [11, 43],
  )
  shape(
    roofShade,
    [28, 18],
    [38, 16],
    [89, 16],
    [94, 20],
    [117, 55],
    [117, 59],
    [113, 61],
    [6, 61],
    [4, 59],
    [5, 55],
    [13, 43],
  )
  const shades = [roofMid, roofLit, '#c15549', roofLit, roofMid, '#cb5948']
  for (let row = 0; row < 8; row++) {
    const y = 18 + row * 5
    const left = 29 - row * 3
    const right = 90 + row * 3
    const offset = row % 2 === 0 ? 4 : 0
    for (let x = left - offset, tile = 0; x < right; x += 9, tile++) {
      const start = Math.max(left, x)
      const end = Math.min(right, x + 8)
      const color = shades[(tile * 2 + row * 3 + Math.floor(tile / 3)) % shades.length]
      shape(color, [start, y], [end - 1, y], [end, y + 1], [end + 1, y + 4], [start - 1, y + 4])
      if (end - start > 4) box(row < 3 ? roofGlint : roofLit, start + 1, y, end - start - 3)
    }
  }
  shape(
    roofDark,
    [5, 55],
    [17, 57],
    [43, 56],
    [62, 58],
    [86, 57],
    [112, 57],
    [117, 55],
    [116, 60],
    [7, 62],
    [4, 59],
  )
  box(roofGlint, 8, 57, 15)
  box(roofLit, 65, 58, 20)
  box(roofLit, 94, 58, 18)
  box(roofDark, 38, 16, 51, 2)
  box(roofGlint, 37, 16, 50)

  const window = (x: number, y: number, small = false) => {
    const width = small ? 11 : 16
    const height = small ? 13 : 19
    shape(
      ink,
      [x, y + 4],
      [x + 3, y],
      [x + width - 3, y],
      [x + width, y + 4],
      [x + width, y + height],
      [x, y + height],
    )
    shape(
      woodLit,
      [x + 1, y + 4],
      [x + 4, y + 1],
      [x + width - 4, y + 1],
      [x + width - 1, y + 4],
      [x + width - 1, y + height - 1],
      [x + 1, y + height - 1],
    )
    box('#b1603d', x + 2, y + 4, width - 4, height - 6)
    box('#f9bb62', x + 3, y + 5, width - 6, height - 8)
    box('#ffdf8b', x + 3, y + 5, width - 7, 3)
    box('#fff3bc', x + 3, y + 6, 2, 3)
    box(wood, x + Math.floor(width / 2), y + 3, 1, height - 4)
    box(wood, x + 1, y + Math.floor(height / 2), width - 2)
    box(ink, x - 2, y + height - 1, width + 4, 3)
    box(woodLit, x - 1, y + height - 1, width + 2)
  }

  // Timber dormer set forward of the tile courses.
  shape(roofDark, [69, 49], [72, 38], [84, 23], [99, 39], [102, 51], [99, 54], [73, 54])
  shape(ink, [71, 42], [85, 25], [101, 42], [99, 45], [97, 45], [97, 51], [75, 51], [75, 45], [72, 45])
  shape(plaster, [76, 41], [85, 30], [96, 41], [96, 50], [76, 50])
  box(woodLit, 76, 46, 20, 3)
  window(81, 36, true)
  shape(roofMid, [72, 42], [85, 26], [100, 42], [98, 43], [85, 30], [74, 44])
  shape(roofGlint, [74, 40], [85, 27], [96, 39], [94, 38], [85, 29], [75, 41])

  // Front-facing gable, flagstone threshold and beadboard door.
  shape(
    ink,
    [8, 70],
    [13, 62],
    [21, 53],
    [37, 33],
    [40, 33],
    [67, 65],
    [67, 70],
    [62, 72],
    [17, 72],
    [12, 74],
    [8, 73],
  )
  shape(plaster, [14, 68], [38, 39], [63, 67], [62, 71], [14, 71])
  shape(plasterLit, [21, 66], [38, 45], [55, 67])
  box(wood, 36, 43, 4, 27)
  box(woodLit, 36, 47, 2, 21)
  shape(woodLit, [16, 67], [18, 65], [30, 65], [35, 69], [32, 70], [28, 68], [16, 69])
  shape(woodLit, [42, 69], [48, 65], [59, 65], [61, 68], [49, 68], [45, 70])
  box(wood, 14, 69, 49, 3)
  box(woodLit, 16, 69, 45)
  window(33, 53, true)
  shape(roofShade, [9, 70], [37, 34], [40, 34], [65, 65], [66, 69], [62, 70], [38, 40], [12, 72])
  shape(roofGlint, [10, 70], [37, 35], [39, 35], [65, 67], [62, 67], [38, 37], [12, 71])
  shape(roofMid, [11, 71], [38, 37], [62, 67], [65, 67], [65, 69], [62, 68], [38, 39], [12, 72])

  shape(ink, [32, 81], [35, 76], [39, 74], [47, 74], [52, 77], [55, 81], [55, 100], [32, 100])
  shape(woodLit, [33, 82], [36, 77], [40, 75], [47, 75], [51, 78], [54, 82], [54, 99], [33, 99])
  shape(wood, [36, 82], [40, 78], [47, 78], [51, 82], [51, 99], [36, 99])
  shape(leatherLight, [37, 83], [41, 79], [47, 79], [50, 83], [50, 98], [37, 98])
  box('#bd7d51', 38, 83, 2, 13)
  box('#8a5542', 41, 83, 1, 15)
  box('#8a5542', 46, 81, 1, 17)
  box(wood, 37, 93, 13, 2)
  box(ink, 47, 88, 3, 3)
  box(brass, 47, 88, 2, 2)
  box(ink, 29, 100, 29, 4)
  box(stone, 30, 100, 27, 3)
  box('#d0a18a', 32, 100, 24)

  window(73, 70)
  window(93, 72, true)
  box(ink, 57, 78, 4, 2)
  box(ink, 55, 80, 7, 8)
  box('#cf834f', 56, 81, 5, 5)
  box('#ffd46e', 57, 82, 3, 3)
  box('#fff3bf', 57, 82, 2)

  const vine = (x: number, y: number, flip = false) => {
    const position = (dx: number, width: number) => (flip ? x - dx - width : x + dx)
    for (const [dx, dy, width, height] of [
      [0, 0, 3, 6],
      [1, 4, 4, 5],
      [3, 7, 3, 5],
      [4, 10, 4, 5],
      [6, 13, 4, 5],
      [6, 17, 5, 5],
      [8, 21, 4, 5],
    ]) {
      box('#365749', position(dx, width), y + dy, width, height)
      box('#628151', position(dx, width + 2), y + dy + 2, width + 2, 2)
      box('#94a761', position(dx + 1, 2), y + dy + 2, 2)
    }
  }
  vine(15, 66)
  vine(109, 66, true)
  box(ink, 71, 90, 20, 6)
  box(woodLit, 72, 90, 18, 4)
  box('#c78857', 72, 90, 18)
  box('#4d6b4a', 72, 88, 18, 2)
  for (const [x, y, bloom] of [
    [73, 86, '#ff976b'],
    [77, 87, '#f5ca6d'],
    [82, 85, '#e87362'],
    [87, 86, '#ff976b'],
  ] as const) {
    box('#658658', x, y + 2, 2, 3)
    box(bloom, x, y, 3, 2)
    box('#ffd98c', x + 1, y, 1)
  }
  cottageImage = image
  return image
}

let signImage: HTMLCanvasElement | undefined

export function signpost(): HTMLCanvasElement {
  if (signImage) return signImage
  const { image, box, shape } = canvas(24, 23)
  shape(ink, [9, 0], [14, 0], [14, 23], [9, 23])
  box('#905d43', 10, 1, 3, 21)
  box('#d69a60', 10, 1, 1, 20)
  shape(ink, [1, 4], [15, 4], [16, 2], [24, 9], [16, 16], [15, 14], [1, 14], [0, 12], [0, 6])
  shape('#a46742', [1, 5], [16, 5], [17, 4], [23, 9], [17, 14], [16, 13], [1, 13])
  shape('#d69a60', [2, 6], [17, 6], [17, 5], [22, 9], [17, 12], [2, 12])
  box('#efbf7a', 2, 6, 13)
  box('#b8784e', 2, 11, 9)
  box('#754739', 3, 9, 2)
  shape('#634438', [7, 8], [13, 8], [13, 6], [18, 9], [13, 12], [13, 10], [7, 10])
  box('#f4ca82', 7, 10, 6)
  signImage = image
  return image
}
