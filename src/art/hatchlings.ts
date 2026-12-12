import type { ChildId } from '../breeding'

type HatchlingId = ChildId | 'egg'
type Palette = readonly [ink: string, shadow: string, body: string, light: string, shine: string]

const mint = ['#20364b', '#28667a', '#45aead', '#8be4c8', '#d6ffee'] as const
const leaf = ['#233348', '#32745c', '#6fb353', '#b7e879', '#f4f6af'] as const
const coal = ['#2b2339', '#423147', '#65465d', '#a46e79', '#d9a295'] as const
const magma = ['#4c253d', '#b63747', '#e85f3b', '#ffab43', '#fff297'] as const
const brass = ['#382b48', '#96605a', '#dda34b', '#ffe083', '#fff7b9'] as const
const sky = ['#302b54', '#4d4890', '#6b83d3', '#9ccdf5', '#e7fcff'] as const
const shell = ['#34354c', '#a89891', '#f2dfaf', '#fff0c9', '#fff9e7'] as const
const cream = '#fff2cf'

class Painter {
  constructor(private readonly ctx: CanvasRenderingContext2D) {}

  fill(color: string, path: string) {
    this.ctx.fillStyle = color
    this.ctx.fill(new Path2D(path))
  }

  form(colors: Palette, path: string, shadow: string, light: string, shine?: string) {
    const edge = new Path2D(path)
    this.fill(colors[2], path)
    this.ctx.save()
    this.ctx.clip(edge)
    this.fill(colors[1], shadow)
    this.fill(colors[3], light)
    if (shine) this.fill(colors[4], shine)
    this.ctx.restore()
    this.ctx.strokeStyle = colors[0]
    this.ctx.lineJoin = 'round'
    this.ctx.lineWidth = 1.5
    this.ctx.stroke(edge)
  }

  pixel(color: string, x: number, y: number, width = 1, height = 1) {
    this.ctx.fillStyle = color
    this.ctx.fillRect(x, y, width, height)
  }

  eye(x: number, y: number, iris: string, width = 5) {
    this.fill('#261f36', `M${x} ${y + 1}l1-1h${width - 2}l1 1v4l-1 1h-${width - 2}l-1-1Z`)
    this.pixel('#fff6df', x + 1, y + 1, 2)
    this.pixel(iris, x + width - 2, y + 4)
  }

  spark(color: string, x: number, y: number, radius = 2) {
    this.fill(color, `M${x} ${y - radius}l1 ${radius - 1} ${radius - 1} 1-${radius - 1} 1-1 ${radius - 1}-1-${radius - 1}-${radius - 1}-1 ${radius - 1}-1Z`)
  }
}

function dewbud(p: Painter) {
  p.form(leaf, 'M28 36Q29 30 34 26L44 21 45 26 42 33 45 32 42 38 35 41 29 41Z',
    'M26 37Q37 38 44 28L47 41H28Z',
    'M32 35L35 29 43 23 40 30 42 29 39 34Z', 'M37 30l5-5-3 5Z')
  p.form(mint, 'M16 30L24 27 31 30 35 35 34 41 36 43 33 45H28L25 42 21 44 15 44 12 42 14 38Z',
    'M12 38Q24 42 35 33L37 45H12Z',
    'M19 32L25 30 29 32 28 35 24 37 19 35Z')
  p.form(leaf, 'M12 26L7 23 4 18 3 9 10 11 15 15 19 22Z',
    'M4 11Q9 20 18 23L16 27 4 23Z',
    'M5 11L10 13 14 17 15 21 11 19 8 16Z', 'M6 12l4 2 1 2Z')
  p.form(leaf, 'M20 22L22 15 27 10 33 8 32 16 28 23 25 26Z',
    'M20 23L27 20 32 11 34 23 26 27Z',
    'M23 20L25 15 31 10 29 16 26 20Z', 'M25 16l5-5-3 5Z')
  p.form(mint, 'M8 24L13 20 21 19 28 21 33 25 34 31 31 35 28 35 25 38 20 37 16 39 12 36 7 35 6 32 4 30Z',
    'M4 29Q16 31 23 27L34 25 36 33 27 40H5Z',
    'M7 27L13 22 20 21 27 23 30 26 24 26 19 24 16 26 12 24Z',
    'M11 24l4-2 3 1-3 1Z')
  p.fill(cream, 'M6 30L10 27 14 30 19 27 26 28 31 31 28 34 26 35 25 37 20 36 16 38 13 35 8 35Z')
  p.fill('#debbaa', 'M7 32L13 33 17 35 22 33 28 33 25 36 20 36 16 37 13 35 8 35Z')
  p.eye(9, 26, '#66c8c2', 4)
  p.eye(19, 25, '#78e0ce')
  p.fill(mint[0], 'M5 30h3v1l-1 1-2-1Z M10 33h3l1-1-1 2h-2Z')
  p.pixel('#ed9da3', 25, 32, 3)
  p.pixel(cream, 16, 42, 2)
  p.pixel(cream, 30, 42, 2)

  p.fill(leaf[0], 'M17 21L17 14 19 14 20 20Z')
  p.form(mint, 'M18 4Q20 8 23 11L24 14 22 17 18 18 15 16 14 13 15 10Z',
    'M14 14Q20 15 23 9L25 18H14Z', 'M18 6L20 10 19 13 16 14 16 11Z',
    'M17 10h2v2h-2Z')
}

function magmite(p: Painter) {
  p.fill(coal[0], 'M8 26L5 24 3 20 4 18 7 18 7 21 11 23Z M12 23L12 18 9 15 9 12 12 12 15 16 16 22Z')
  p.pixel(magma[3], 4, 19, 2)
  p.pixel(magma[3], 10, 13, 2)
  p.form(coal, 'M7 31L15 29 18 33 15 38 11 39 10 43 6 43 5 40 8 37Z M18 37L23 35 27 38 25 44 22 45 19 44Z M33 35L38 32 42 39 40 42 36 42Z',
    'M4 40L17 36 19 40 26 41 31 39 43 38V46H4Z',
    'M7 37L12 33 14 34 11 37Z M21 40l2-3h2l-1 3Z M37 37l2-2 1 3Z')
  p.form(magma, 'M14 23L17 17 23 12 31 11 37 14 43 20 45 27 42 34 37 39 28 41 20 37 16 33Z',
    'M14 30L25 35 34 32 44 27V41H16Z',
    'M18 22L22 15 29 13 32 16 35 15 41 20 41 25 34 29 24 30Z',
    'M27 16h4l2 5 5 1 1 2-7-1-2-5h-3Z M24 31l4 4 6 1-5 1-4-2Z')
  p.form(coal, 'M18 20L23 14 30 13 31 17 27 21 28 24 23 27 19 25Z',
    'M17 21L24 23 30 18 32 23 24 28H18Z',
    'M20 19L24 15 28 15 26 18 22 20Z', 'M23 16h3l-3 2Z')
  p.form(coal, 'M34 16L39 18 43 23 42 26 36 28 31 25 32 22 35 21Z',
    'M30 23L37 25 43 22 45 27 35 30 31 26Z',
    'M36 18L40 20 41 22 37 22Z')
  p.form(coal, 'M28 29L34 29 36 31 40 29 43 29 40 35 36 37 32 37 30 34 26 33Z',
    'M27 32L35 34 42 31 44 37 33 40 29 36Z',
    'M30 30h4l1 2h-3Z')
  p.form(coal, 'M5 27L10 22 17 22 24 26 27 32 25 37 20 40 12 40 7 37 4 32Z',
    'M4 31L12 34 20 33 25 29 28 35 22 41H6Z',
    'M6 28L11 24 17 24 22 27 19 28 15 27 10 28 8 30Z',
    'M10 26l3-2 3 1-3 1Z')
  p.fill('#f19371', 'M7 32L11 30 14 33 19 30 23 32 23 35 19 37 12 37 8 35Z')
  p.fill('#b65361', 'M8 35L15 35 21 34 23 33 22 36 19 38H12Z')
  p.eye(7, 28, magma[3], 4)
  p.eye(16, 27, magma[3])
  p.fill(coal[0], 'M12 34H17L16 36H13Z')
  p.pixel(magma[4], 12, 33, 2)
  p.pixel('#f7946b', 20, 36, 2)
  p.spark(magma[3], 41, 11)
  p.pixel(magma[2], 45, 15)
  p.pixel(magma[4], 37, 9)
}

function tickwing(p: Painter) {
  p.form(sky, 'M21 29L13 29 7 32 5 37 7 40 11 41 12 44 17 42 22 36Z M27 30L34 29 41 32 44 37 41 42 37 42 35 44 31 40 27 36Z',
    'M4 38L11 37 19 32 28 33 38 36 44 35 46 46H4Z',
    'M7 36l4-4 8-2-4 4-4 3Z M31 31l7 1 4 4-3 1-3-2-3 1Z')
  p.form(sky, 'M20 31L13 30 7 25 3 19 2 12 9 13 15 16 19 21 22 26Z',
    'M2 18L10 20 17 25 23 26V33H11L6 27Z',
    'M4 14L10 15 15 19 19 25 14 24 11 21 7 20Z',
    'M5 15l4 1 2 2-4-1Z')
  p.form(sky, 'M27 29L29 21 35 16 41 13 46 13 46 19 43 25 37 30 31 32Z',
    'M27 27L37 26 45 20 48 25 39 33H27Z',
    'M30 26L35 19 42 15 44 15 42 20 37 24 34 24Z',
    'M37 18l6-3-2 3-5 2Z')
  p.fill(brass[0], 'M7 17L13 18 18 23 15 24 18 28 10 23 13 22Z M41 17L35 18 31 23 34 24 31 28 39 23 36 22Z')
  p.fill(brass[3], 'M7 17L13 19 16 22 13 23 17 27 11 23 14 21Z M41 17L36 19 33 22 36 23 32 27 38 23 35 21Z')
  p.spark(brass[4], 8, 36)
  p.spark(brass[4], 40, 36)
  p.pixel(sky[4], 6, 14, 2)
  p.pixel(sky[4], 41, 15, 2)
  p.fill(brass[0], 'M19 25L16 15 11 11 10 8 12 6 15 6 17 8 16 11 20 15 22 23Z M26 24L29 14 33 10 32 7 35 5 38 6 39 9 37 12 34 12 32 16 29 25Z')
  p.pixel(brass[3], 12, 8, 3, 2)
  p.pixel(brass[3], 34, 7, 3, 2)
  p.pixel(brass[4], 35, 7)
  p.form(brass, 'M16 31L22 28 29 29 34 35 32 41 28 44 22 44 17 41 15 38Z',
    'M15 37L22 40 29 39 34 34V45H15Z',
    'M17 35L22 31 28 31 31 35 28 39 22 39 18 37Z')
  p.fill(brass[0], 'M22 34H26L29 37 28 40 24 42 21 40 20 37Z')
  p.fill(sky[2], 'M23 35H26L27 37 26 40H23L22 38Z')
  p.pixel(sky[4], 24, 35)
  p.pixel(sky[4], 24, 37, 2)
  p.form(brass, 'M15 24L19 20 24 19 30 20 34 24 35 29 32 33 28 35 24 34 20 35 15 33 13 30Z',
    'M13 28L19 30 23 27 29 29 34 26 36 33 29 36H13Z',
    'M15 26L20 22 24 21 28 22 32 24 28 24 24 23 21 25 18 24Z')
  p.fill(cream, 'M15 29L19 27 23 29 26 28 32 29 33 31 28 34 24 33 20 34 16 32Z')
  p.eye(16, 25, '#9ebcf5', 4)
  p.eye(26, 25, '#9ebcf5')
  p.fill(brass[0], 'M21 31h5l-1 2h-3Z')
  p.pixel('#e49286', 31, 31, 2)
  p.fill(brass[4], 'M23 20L26 17 25 21H27L23 25 24 22H22Z')
  p.spark(sky[3], 5, 8)
  p.spark(brass[3], 43, 8)
}

function caldera(p: Painter) {
  p.form(leaf, 'M34 35L40 31 46 31 45 35 40 40 35 41Z',
    'M34 38L42 36 47 32V42H34Z', 'M38 36l6-3-3 3Z')
  p.form(coal, 'M13 32L18 26 33 25 40 31 41 37 35 42 24 44 15 42 11 38Z',
    'M10 37Q23 42 42 35V46H10Z', 'M14 34L22 29 34 29 38 33 30 36 20 37Z')
  p.form(leaf, 'M16 36L24 38 24 43 21 46H16L13 44Z M33 37L39 36 40 43 37 45H32L30 43Z',
    'M12 42H25V46H12Z M30 42H41V46H30Z',
    'M15 42l2-4 4 2-1 2Z M33 41l2-3h3v2Z')
  p.pixel(cream, 16, 43, 2)
  p.pixel(cream, 34, 43, 2)
  p.form(coal, 'M13 33L15 25 19 22 21 16 24 15 26 8 29 7 36 8 37 14 40 17 41 22 45 26 45 32 42 35 34 38 20 38Z',
    'M13 29L24 32 34 31 45 25 47 34 39 38 27 40H13Z',
    'M18 27L21 23 23 18 26 17 26 12 28 9 30 10 29 16 31 18 26 22 23 28Z M35 13l4 5 1 5-5-2-2-5Z',
    'M22 22l3-4 2-1-1 3Z')
  p.fill(magma[0], 'M26 9L28 7 34 7 37 9 34 12 29 12Z')
  p.fill(magma[2], 'M27 9L30 8 35 8 36 9 34 11 30 11Z')
  p.fill(magma[3], 'M31 9L35 8 36 9 34 11 33 14 35 16 34 19 30 22 31 24 29 27 26 28 24 32 22 34H20L24 28 27 26 28 23 27 21 31 18 32 16 30 14Z')
  p.fill(magma[2], 'M34 17L37 20 37 23 41 26 40 29 38 31 36 31 38 28 38 26 35 24 35 21 32 20Z')
  p.fill(magma[4], 'M31 9H34L32 11V14L33 16 32 18 29 21 30 23 28 26 25 28 24 31 22 32 25 27 27 26 28 23 27 21 31 17Z')
  p.pixel(magma[4], 38, 25)
  p.pixel(magma[3], 39, 27, 1, 2)
  p.fill(leaf[0], 'M14 30L17 26 21 25 23 27 21 30 17 32Z M32 33L34 29 38 30 42 27 45 29 44 34 39 37 34 37Z')
  p.fill(leaf[2], 'M15 30L18 27 21 26 22 27 20 30 17 31Z M33 33L35 30 38 31 42 28 44 29 43 32 40 34 35 35Z')
  p.fill(leaf[3], 'M17 29l4-3-1 2Z M35 32l2-1 1 1-2 1Z M40 31l3-2v2l-2 1Z')
  p.fill(leaf[0], 'M17 28L17 23 19 24 20 27Z M39 32L39 25 41 24 41 30Z')
  p.fill('#f7a5bc', 'M14 23L16 21 18 22 19 21 21 22 20 25H16Z M37 24L37 22 39 21 40 19 42 20 42 22 44 23 42 25H39Z')
  p.pixel(cream, 17, 22, 2)
  p.pixel(cream, 40, 21)
  p.pixel(magma[3], 29, 3)
  p.spark(magma[3], 37, 4)
  p.pixel(magma[2], 32, 5)
  p.pixel(magma[4], 39, 7)
  p.form(leaf, 'M4 34L6 29 11 26 17 27 21 30 23 35 21 39 16 42 9 42 4 39 3 36Z',
    'M3 36L10 38 17 35 23 32 24 40 16 43H3Z',
    'M5 34L8 29 13 28 19 30 17 32 13 31 10 33 8 32Z',
    'M8 30l3-2 3 1-3 1Z')
  p.fill(cream, 'M4 36L8 34 12 36 16 34 20 35 21 38 16 41H9L5 39Z')
  p.fill('#dcad8f', 'M5 38L12 39 17 38 20 37 19 39 16 41H9Z')
  p.eye(6, 33, '#83ca85', 4)
  p.eye(14, 32, '#a5d787', 4)
  p.fill(leaf[0], 'M9 38h5l-1 1h-3Z')
  p.pixel('#ed9a8d', 17, 37, 3)
}

function sunflare(p: Painter) {
  p.form(leaf, 'M21 33L15 30 11 31 6 29 7 34 10 39 17 40 21 38Z M27 34L33 32 37 28 42 27 41 34 39 39 32 41 28 39Z',
    'M5 33L14 36 22 36 29 38 37 35 43 32V42H5Z',
    'M8 31L12 33 17 33 19 36 14 36 11 35Z M30 37L34 33 40 29 38 34 34 35Z')
  p.form(leaf, 'M15 31L21 29 28 30 33 34 33 40 31 43 31 45H26L23 43 20 45H15L13 43 15 39 13 36Z',
    'M13 39L20 41 26 39 33 35 35 44H13Z',
    'M15 35L20 32 27 32 30 36 27 39 19 40 16 38Z')
  p.pixel(leaf[4], 16, 43, 2)
  p.pixel(leaf[4], 27, 43, 2)
  p.form(magma, 'M17 29L12 31 7 29 5 25 3 21 9 21 7 16 5 12 12 13 14 9 13 4 19 6 22 10 24 6 29 3 29 8 33 7 36 5 36 11 34 14 40 13 44 15 40 18 43 19 45 23 40 25 36 25 39 30 34 33 28 30 23 34 18 33Z',
    'M2 23L10 25 18 24 25 25 34 22 44 19 46 25 40 34 23 35 13 33 7 31Z',
    'M5 22L12 23 13 20 8 14 14 16 17 14 16 7 21 12 23 13 28 6 27 11 32 10 34 8 33 14 30 16 35 17 41 15 37 19 42 22 37 23 32 23 36 28 35 30 28 27 23 31 20 30 19 27 13 29 9 28Z',
    'M8 23l5 1 3 3-4-1Z M10 15l4 2 1 3-3-2Z M17 8l3 3 1 3-2-2Z M26 11l2-4-1 5Z M34 17l6-1-3 2Z M36 21h4l2 1h-5Z')
  p.form(brass, 'M12 19L17 15 23 14 29 15 34 18 36 23 34 29 30 33 24 34 17 32 12 29 10 24Z',
    'M10 24L16 27 22 27 27 25 35 22 37 29 30 34 17 34 11 31Z',
    'M12 22L17 17 23 16 29 17 33 20 29 21 24 19 20 20 16 20 13 24Z',
    'M15 20l4-3 4 1-4 1Z')
  p.fill(cream, 'M12 26L16 23 21 26 26 23 33 25 34 27 30 30 24 32 18 31 13 29Z')
  p.fill('#f1bd84', 'M13 28L19 29 25 30 31 27 34 26 32 29 29 31 24 32 19 31Z')
  p.eye(14, 22, '#de9760')
  p.eye(26, 21, '#e8a051')
  p.fill(brass[0], 'M20 27L25 27 24 30H22Z')
  p.pixel('#ee927c', 29, 27, 3)
  p.pixel('#ee927c', 13, 28, 2)
  p.fill(brass[0], 'M19 33L23 35 27 34 31 32 32 33 28 36 25 37 23 40 20 39 19 36 17 34Z')
  p.fill(brass[3], 'M21 35L24 36 23 38 21 39 20 37Z')
  p.pixel(brass[4], 21, 36)
  p.spark(brass[3], 42, 8, 3)
  p.pixel(magma[3], 7, 7)
}

function gardenEgg(p: Painter) {
  p.form(leaf, 'M22 30L17 29 13 25 11 21 6 19 6 25 10 32 15 35 11 34 4 32 5 37 11 42 19 45 28 45 38 42 44 36 44 32 39 35 35 35 39 31 41 25 41 21 37 23 33 29 28 31Z',
    'M4 36Q19 39 31 38L45 33 46 45H4Z',
    'M7 21L12 24 14 28 19 32 14 32 9 28Z M34 31l4-7 2-1-1 5-3 3Z M6 34l8 3 3 4-6-2Z M35 39l7-4-2 3-7 4Z')
  p.form(shell, 'M13 14L17 8 21 5 25 5 30 8 34 13 37 21 37 29 34 35 29 39 22 40 16 38 11 33 9 27 10 21Z',
    'M9 28L16 32 24 34 31 32 37 27 38 34 32 40 22 41 13 38Z',
    'M11 24L14 16 18 10 23 7 27 8 29 11 24 11 19 14 16 21 14 27Z',
    'M15 18L18 12 23 9 24 10 20 13 17 18Z M12 22h2v3h-2Z')
  p.fill('#b79887', 'M17 25l3-1 2 2-1 2h-4l-1-1Z M27 12l2 1 1 2-2 1-2-2Z M28 28l3-2 3 1v3l-3 2-3-1Z M22 35l4-1 2 2-2 2h-3Z')
  p.fill('#a7baa1', 'M24 19l3-1 1 2-1 2-3 1-2-2Z M13 30l3 1 1 2-2 1-2-2Z')
  p.pixel('#d6a892', 32, 20, 2, 2)
  p.pixel('#c3a58a', 19, 15)
  p.pixel('#abc0a7', 27, 25)
  p.pixel('#dfb9a0', 20, 32)
  p.pixel(cream, 15, 22)
  p.fill(leaf[3], 'M13 39L18 40 21 43 16 42Z M28 43l4-3 6-2-4 4Z')
  p.spark(brass[3], 8, 12)
  p.spark(brass[3], 39, 12)
}

const artists: Record<HatchlingId, (painter: Painter) => void> = {
  bloom: dewbud,
  lava: magmite,
  pulse: tickwing,
  grove: caldera,
  sunpetal: sunflare,
  egg: gardenEgg,
}
const cache = new Map<HatchlingId, string>()
const size = 48
const sampleScale = 4

/** Render a transparent, native-resolution garden sprite suitable for an img src. */
export function hatchling(id: HatchlingId): string {
  const cached = cache.get(id)
  if (cached) return cached

  const drawing = document.createElement('canvas')
  drawing.width = drawing.height = size * sampleScale
  const ctx = drawing.getContext('2d', { willReadFrequently: true })!
  ctx.scale(sampleScale, sampleScale)
  artists[id](new Painter(ctx))

  // Sample the center of each high-resolution pixel cluster for a crisp, shared grid.
  const sampled = ctx.getImageData(0, 0, drawing.width, drawing.height).data
  const pixels = ctx.createImageData(size, size)
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const source = ((y * sampleScale + 2) * drawing.width + x * sampleScale + 2) * 4
      if (sampled[source + 3] < 128) continue
      const target = (y * size + x) * 4
      pixels.data.set(sampled.subarray(source, source + 3), target)
      pixels.data[target + 3] = 255
    }
  }

  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  canvas.getContext('2d')!.putImageData(pixels, 0, 0)
  const url = canvas.toDataURL()
  cache.set(id, url)
  return url
}
