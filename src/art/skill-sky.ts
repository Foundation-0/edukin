import { painter, rng, sheet } from './pixel'
import type { JobId } from '../skills'

// The foliage frames the playable branches. Keep the sky clear behind labels.
export function nightGarden() {
  const c = sheet(260, 200)
  const { box, oval, line, shape } = painter(c)
  const rand = rng(506)
  const fog = ['#18203f', '#20294c', '#263359', '#284163', '#2e5570', '#357285']
  for (let y = 0; y < 200; y++)
    for (let x = 0; x < 260; x += 2)
      box(x, y, 2, 1, fog[Math.min(5, Math.max(0, Math.floor((y + rand(15) - 5) / 34)))])
  for (let i = 0; i < 200; i++) {
    const x = rand(260),
      y = rand(180)
    box(x, y, 1, 1, '#a7e8f688')
    if (i % 14 === 0) {
      box(x - 1, y, 3, 1, '#f5f3b9')
      box(x, y - 2, 1, 5, '#fffdd4')
    }
  }
  for (let x = 0; x < 290; x += 14) {
    const y = 142 + rand(29)
    shape('#305279', x - 42, 199, x, y, x + 40, 199)
  }
  for (const side of [0, 260]) {
    for (let i = 0; i < 4; i++) {
      const x = side ? 260 - i * 10 : i * 10,
        y = 86 + i * 29 + rand(20)
      line(x, y, x, 199, '#142644', 3)
      for (let j = 0; j < 6; j++)
        shape('#17314f', x - 6 - j * 2, y + j * 12 + 19, x, y + j * 12, x + 7 + j * 2, y + j * 12 + 19)
    }
  }
  for (let x = 0; x < 270; x += 5) {
    const y = 195 - rand(6) - 13 * Math.pow((x - 130) / 130, 4)
    oval(x, y, 8, 5, '#327979')
    oval(x, y + 3, 8, 6, '#245365')
    oval(x, y + 8, 9, 7, '#152a48')
    box(x, y - 3, 2, 1, '#ffc960')
    box(x + 1, y - 4, 1, 2, '#fff0a2')
  }
  return c.canvas.toDataURL()
}

export function emblem(job: JobId) {
  const c = sheet(24, 24)
  const { box, oval, line, shape } = painter(c)
  const dark = '#332744',
    brass = '#e98135',
    light = '#ffdf71'
  if (job === 'grower') {
    box(11, 8, 2, 10, '#28724c')
    for (const [x, y] of [
      [6, 9],
      [17, 6],
    ]) {
      oval(x, y, 5, 4, dark)
      oval(x, y, 4, 3, '#409248')
      oval(x, y - 1, 3, 2, '#b0e554')
      line(x, y, 12, 13, '#215f40')
    }
    shape(dark, 3, 14, 21, 14, 18, 23, 6, 23)
    shape('#be5738', 5, 15, 19, 15, 17, 22, 7, 22)
    box(3, 14, 18, 4, dark)
    box(4, 15, 16, 2, '#ffad57')
    box(8, 18, 3, 3, brass)
  } else if (job === 'water') {
    shape(dark, 2, 15, 12, 0, 22, 15)
    oval(12, 15, 10, 8, dark)
    shape('#43ccdf', 4, 15, 12, 3, 20, 15)
    oval(12, 15, 8, 6, '#326cc4')
    oval(11, 13, 6, 6, '#43ccdf')
    oval(9, 12, 2, 3, '#eafff8')
    box(14, 18, 3, 1, '#bffdfc')
  } else if (job === 'mill') {
    for (let i = 0; i < 4; i++) {
      box(10, 0, 7, 10, dark)
      box(11, 1, 5, 8, brass)
      box(11, 1, 4, 6, light)
      box(12, 2, 3, 2, '#fff8d6')
      c.translate(24, 0)
      c.rotate(Math.PI / 2)
    }
    oval(12, 12, 4, 4, dark)
    oval(12, 12, 2, 2, brass)
    box(11, 11, 2, 2, light)
  } else {
    oval(12, 5, 4, 5, dark)
    oval(12, 5, 2, 3, light)
    box(5, 5, 15, 17, dark)
    box(7, 7, 11, 12, brass)
    box(8, 8, 9, 9, light)
    oval(12, 12, 3, 4, '#ffffec')
    for (const y of [5, 19]) {
      box(3, y, 19, 4, dark)
      box(4, y + 1, 17, 2, '#c2563a')
      box(6, y + 1, 10, 1, '#fff099')
    }
  }
  return c.canvas.toDataURL()
}
