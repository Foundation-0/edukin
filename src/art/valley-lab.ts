import { painter, sheet, type Ctx } from './pixel'
import { observe, type Bed, type BeanBeds } from '../bean-model'

const ink = '#3d2b3d'
function planter(ctx: Ctx, bed: Bed, days: number) {
  const { box, oval, line, shape } = painter(ctx)
  const { newLeaves } = observe(bed, days)
  // Cedar frame, soil and a rolled striped awning.
  box(4, 4, 32, 32, '#b0e5d5b0')
  for (const x of [1, 36]) {
    box(x, 3, 4, 42, ink)
    box(x + 1, 4, 2, 40, '#aa5c39')
    box(x + 1, 4, 1, 35, '#f4b557')
  }
  box(2, 37, 37, 11, ink)
  box(3, 38, 35, 9, '#99513b')
  box(4, 43, 33, 3, '#cf7944')
  box(0, 36, 41, 7, ink)
  box(1, 37, 39, 5, '#f7c066')
  box(3, 37, 35, 3, '#774133')
  for (const x of [4, 11, 25, 33]) box(x, 38, 3, 1, '#bb7044')
  for (const x of [5, 34]) box(x, 43, 2, 2, ink)
  const height = 6 + 3 * newLeaves
  box(19, 38 - height, 3, height, '#184339')
  box(20, 38 - height, 1, height - 1, '#93c742')
  for (let i = 0; i < 2 + newLeaves; i++) {
    const side = i % 2 ? 1 : -1
    const y = 35 - Math.max(0, i - 1) * 3
    const x = 20 + side * (7 + (i % 3))
    line(20, y + 1, x, y - 2, '#184339', 2)
    oval(x, y - 2, 5, 3, '#163f35')
    oval(x, y - 2, 4, 2, '#348649')
    oval(x + side, y - 3, 3, 1, '#8bd43e')
    box(x + side, y - 4, 2, 1, '#e5f573')
  }
  if (bed.extraCO2) {
    box(30, 29, 6, 10, ink)
    box(31, 30, 4, 8, '#38a0cd')
    box(31, 31, 1, 6, '#adf6f0')
    for (const [x, y] of [
      [32, 26],
      [30, 23],
      [33, 19],
    ]) {
      oval(x, y, 1, 1, '#359ac3')
      box(x, y, 1, 1, '#fff')
    }
  }
  const shade = 3 - bed.light
  if (shade) box(3, 5, 35, 35, ['', '#37296922', '#24295d55', '#182244bb'][shade])
  else {
    shape('#fff08764', 5, 6, 16, 6, 7, 32, 5, 32)
    shape('#fff08764', 30, 6, 35, 6, 25, 28, 21, 28)
  }
  const depth = 3 + 2 * shade
  box(1, 0, 39, depth + 1, ink)
  for (let i = 0; i < 7; i++) {
    const x = 3 + i * 5
    box(x - 1, depth - 1, 7, 4, ink)
    box(x, 1, 5, depth + 1, i % 2 ? '#ffd786' : '#c8493e')
    box(x, 1, 5, depth - 1, i % 2 ? '#fff3bd' : '#f47c4c')
  }
}

// Each input change and completed week produces a fresh immutable snapshot.
const cache = new WeakMap<BeanBeds, HTMLCanvasElement>()
export function beanSprite(beds: BeanBeds) {
  const found = cache.get(beds)
  if (found) return found
  const ctx = sheet(86, 48)
  planter(ctx, beds.left, beds.grown ? 7 : 0)
  ctx.translate(45, 0)
  planter(ctx, beds.right, beds.grown ? 7 : 0)
  cache.set(beds, ctx.canvas)
  return ctx.canvas
}

export function paintTrial(ctx: Ctx, beds: BeanBeds, day: number) {
  const { box, oval } = painter(ctx)
  box(0, 0, 160, 66, '#81cdea')
  for (const x of [13, 85, 142]) {
    oval(x, 12, 11, 2, '#fff6d5')
    oval(x + 2, 10, 5, 4, '#fff6d5')
  }
  for (let x = 0; x < 190; x += 17) oval(x, 42, 17, 11 + (x % 7), '#4f9874')
  box(0, 44, 160, 22, '#a9d749')
  for (let i = 0; i < 65; i++) box((i * 53) % 160, 46 + ((i * 23) % 20), 2, 1, i % 4 ? '#77b149' : '#fff7aa')
  for (const [bed, x] of [
    [beds.left, 40],
    [beds.right, 120],
  ] as const) {
    oval(x, 57, 24, 4, '#5c9d46')
    ctx.save()
    ctx.translate(x - 20, 10)
    planter(ctx, bed, day)
    ctx.restore()
  }
}
