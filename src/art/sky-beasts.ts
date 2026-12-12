import { sheet, type Ctx } from './pixel'

// Ramps run from the shadow through the local color to the rim light.
type Ramp = [string, string, string, string]
const mint: Ramp = ['#177278', '#2fb9a2', '#79edbe', '#cdffdb']
const blue: Ramp = ['#283773', '#335eae', '#499ee5', '#8feaf8']
const wave: Ramp = ['#1765b9', '#26bcec', '#73f3ff', '#edffff']
const red: Ramp = ['#751e46', '#cb2d47', '#fe6045', '#ffa550']
const gold: Ramp = ['#c85b31', '#fc9e26', '#ffdb56', '#fff9a3']
const plum: Ramp = ['#382969', '#6342aa', '#a27aeb', '#e9b4ff']
const silk: Ramp = ['#d98e68', '#ffda9a', '#fff2ca', '#fffff4']
const mist: Ramp = ['#7571cb', '#b8affe', '#e4deff', '#fffaff']
const ink = '#241d3e'
const pearl = '#fffef0'

function brush(ctx: Ctx) {
  ctx.lineJoin = ctx.lineCap = 'round'
  function paint(color: string, d: string) {
    ctx.fillStyle = color
    ctx.fill(new Path2D(d))
  }
  function stroke(d: string, color = ink, width = 1.5) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke(new Path2D(d))
  }
  function form(p: Ramp, d: string, shadow = '', light = '', rim = '') {
    const path = new Path2D(d)
    paint(p[1], d)
    ctx.save()
    ctx.clip(path)
    if (shadow) paint(p[0], shadow)
    if (light) paint(p[2], light)
    if (rim) paint(p[3], rim)
    ctx.restore()
    stroke(d, ink, 1.8)
  }
  function local(x: number, y: number, draw: () => void, angle = 0, sx = 1, sy = sx) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.scale(sx, sy)
    draw()
    ctx.restore()
  }
  function dot(x: number, y: number, r: number, c: string, ry = r) {
    ctx.fillStyle = c
    ctx.beginPath()
    ctx.ellipse(x, y, r, ry, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  function eye(x: number, y: number, hue: string, size = 1) {
    local(
      x,
      y,
      () => {
        dot(0, 0, 3.6, ink, 4.9)
        dot(0, 2.5, 2.1, hue, 1.4)
        dot(-0.9, -1.8, 1.5, pearl)
        dot(1.8, 0.7, 0.7, pearl)
      },
      0,
      size,
    )
  }
  function star(x: number, y: number, c: string, radius = 4) {
    local(x, y, () => paint(c, 'M0-5 1-1 4 0 1 1 0 5-1 1-4 0-1-1Z'), 0, radius / 5)
  }
  return { form, dot, paint, stroke, local, eye, star }
}
type Pen = ReturnType<typeof brush>

function fox({ form, dot, paint, stroke, local, eye, star }: Pen, grown: boolean, t: number, sway: number) {
  // The two banner-like plumes turn into a full fan as the kit grows.
  const plume = () => {
    form(
      mint,
      'M0 0C-5-23 17-17 22-36Q32-27 27-15L32-18Q27 6 0 0Z',
      'M0-3Q21-8 28-22L35 0 0 5',
      'M0-7Q4-16 20-21L11-12Z',
    )
    paint(silk[2], 'M7-17Q21-26 22-34Q28-26 26-17L22-11 21-17 15-13 16-18Z')
    paint(pearl, 'M14-21Q21-27 22-32L22-26Z')
  }
  if (grown) local(46, 55, plume, -0.24 + t * 0.04, 1.15)
  local(43, 63, plume, 0.04 * sway, grown ? 1 : 0.93)
  if (grown) local(44, 65, plume, 0.54 + sway * 0.06, 0.74)
  form(mint, 'M17 64L45 54 51 73Q50 78 43 76L38 66 25 67 23 76Q12 78 16 72Z', 'M13 51H55V77H13')
  form(
    mint,
    'M20 55Q35 40 52 52Q59 58 52 68L54 74Q54 78 45 77L43 68 33 69 32 76Q26 79 24 75L25 67Z',
    'M20 60Q42 68 56 58L57 80H22',
    'M32 48Q48 44 52 55L44 52 46 56Z',
  )
  paint(silk[2], 'M25 71L28 73 31 71 31 76 26 76ZM45 72L49 74 51 71 53 76H46Z')
  local(0, t, () => {
    form(
      silk,
      grown
        ? 'M24 42L54 33 50 43 63 42 52 53 58 54 44 60 35 69 17 60 13 49Z'
        : 'M16 45L46 43 41 51 48 52 37 59 31 66 21 61 15 55Z',
      'M12 47L42 45 31 62Z',
      'M14 53L53 39 40 51 54 47 39 57 41 54 31 62Z',
    )
    form(mint, 'M11 36Q5 24 9 13L24 28Z', '', 'M8 11L15 29 22 30Z')
    paint(silk[1], 'M11 19L13 31 19 29Z')
    form(
      mint,
      'M9 41Q8 28 20 26L17 21 27 25 34 20 33 26Q44 29 45 40L51 41 45 46 49 47Q37 59 18 53L5 47 4 43Z',
      'M34 25L32 38 47 48 52 38Z',
      'M6 40Q11 27 21 27L20 23 27 26 33 22 29 31 20 30 19 36 15 31Z',
    )
    paint(silk[2], 'M6 43Q12 45 17 40Q26 49 47 41L42 46 47 47Q30 59 10 48Z')
    form(
      mint,
      grown
        ? 'M29 31Q36 11 62 4L54 18 62 16 51 28 57 27 42 38 32 36Z'
        : 'M29 31Q34 19 51 12L49 23 54 20 49 31 40 37 33 37Z',
      'M33 32L61 14V40H34',
      'M29 33L38 12 63 2 43 23Z',
      'M34 26L44 14 59 6Z',
    )
    paint(silk[2], grown ? 'M33 33L53 12 44 26 54 21 44 31 47 30 40 34Z' : 'M33 33L47 19 44 28 49 25 42 33Z')
    eye(12, 39, gold[2], 0.73)
    eye(27, 39, gold[2])
    paint(ink, 'M5 42H12L9 46H6Z')
    stroke('M9 45Q15 51 19 46')
    dot(34, 44, 3, '#ff9873', 1.6)
    star(20, 32, pearl, 3)
    local(
      38,
      53,
      () => {
        for (let j = 0; j < 4; j++)
          local(
            0,
            0,
            () => {
              form(gold, 'M0 0L-4-5 1-8Z', '', 'M0 0L-5-4 1-7Z')
            },
            (j * Math.PI) / 2,
          )
        dot(0, 0, 2, ink)
        dot(0, 0, 1.2, pearl)
      },
      0.35 + sway * 0.2,
      grown ? 1.16 : 0.83,
    )
  })
}

function otter({ form, dot, paint, stroke, local, eye, star }: Pen, grown: boolean, t: number, sway: number) {
  form(
    blue,
    'M39 61Q58 63 60 40L67 40Q76 73 39 73Z',
    'M40 69Q68 64 67 39H75V75H40',
    'M50 61Q61 57 61 43L64 48 61 58Z',
  )
  local(
    62,
    46 + t,
    () => {
      form(
        wave,
        'M-6 4C-4-10-10-17-17-9C-24-22-7-26-3-17Q-9-29 1-33Q7-30 3-18C11-29 19-19 13-10Q7-14 6-6L5 4Z',
        'M-6 1L6-8 5 6H-6',
        'M-19-13Q-16-25-5-17L-1-9-5-22 1-34 0-13Q13-26 14-15Q3-19 0 0L-5-13Z',
        'M-19-14Q-15-22-11-19L-17-12ZM0-29L-2-22 2-26ZM6-18Q13-22 13-16Z',
      )
      form(gold, 'M-7-1Q0 2 7-1L7 5Q0 8-7 5Z', '', 'M-6 0H7L-7 4Z')
      dot(-12, -28 + t, 2.4, wave[2], 3)
      dot(11, -29 - t, 1.7, wave[3], 2.6)
    },
    sway * 0.05,
    grown ? 0.95 : 0.75,
  )
  if (grown) {
    form(wave, 'M29 49Q53 60 53 33L61 38Q60 59 41 64Z', '', 'M37 53Q56 52 56 36L58 41Q55 58 37 57Z')
    form(wave, 'M22 24Q10 12 19 4Q18 15 28 13Q38 9 37 4Q46 10 35 22Z', '', 'M23 21L39 6 35 18Z')
  }
  form(blue, 'M26 47Q13 50 10 60Q10 66 26 60Z', 'M8 61L29 50V64H8')
  form(
    blue,
    'M24 44Q47 36 52 60L50 69Q61 76 48 77L38 73 26 74Q10 79 13 72L19 68Q14 55 24 44Z',
    'M15 65Q40 72 53 56L57 80H9',
    'M36 47Q49 45 51 60L43 55Z',
  )
  dot(30, 60, 11, silk[1], 12)
  dot(28, 59, 8, silk[2], 10)
  local(0, t, () => {
    form(
      blue,
      'M12 31C1 25 12 13 19 23Q27 18 37 23C46 11 56 25 46 31Q56 48 31 51Q5 51 10 36Z',
      'M6 38Q30 52 51 32V55H5',
      'M8 31L10 18 18 24 30 18 43 23 49 18 47 26 37 25 32 32 26 27 19 32 16 28Z',
    )
    dot(14, 26, 3, ink)
    dot(43, 25, 3, ink)
    dot(26, 42, 14, silk[2], 7)
    dot(16, 40, 8, silk[2], 5)
    dot(28, 40, 8, silk[2], 5)
    eye(14, 35, wave[1], 0.78)
    eye(33, 35, wave[1])
    dot(22, 39, 4, ink, 2.7)
    dot(21, 38, 1, pearl)
    stroke('M17 42Q19 45 22 42Q25 45 28 42')
    stroke('M11 40L3 39M12 43L5 45M38 40L49 37M39 43L49 44')
    star(23, 27, wave[3], 4)
    if (grown) {
      form(
        gold,
        'M14 21L10 13 21 18 26 9 32 17 42 12 37 22Q28 19 14 21Z',
        '',
        'M13 15L21 20 26 10 31 19 39 15 37 20 16 20Z',
      )
      dot(26, 17, 2.5, blue[1])
      stroke('M30 44Q40 51 52 45L47 49 55 48Q45 57 30 44M14 44Q8 49 3 45', pearl, 2.4)
    }
  })
  form(blue, 'M46 51Q59 57 39 66Q28 65 34 57L40 53', 'M31 63Q44 63 51 51V67H30', 'M34 59Q38 53 46 53Z')
  form(gold, 'M21 56L27 51 32 56 27 64Z', '', 'M21 56L27 51 28 58Z', 'M24 55L27 53 26 57Z')
}

function moth({ form, dot, paint, stroke, local, eye, star }: Pen, grown: boolean, t: number, sway: number) {
  local(
    37,
    44 + t,
    () => {
      for (const side of [-1, 1]) {
        const width = side === 1 ? 1 : -0.82
        local(
          0,
          0,
          () => {
            if (grown) {
              form(
                red,
                'M7-2Q33 4 33 25L28 21 30 31Q18 26 11 11Z',
                'M18 12L36 19V34H20',
                'M18 8L30 21 26 19 27 25Z',
              )
              star(21, 12, gold[3])
            }
            form(
              red,
              'M2-3Q33-9 26 12Q24 21 14 22L16 18Q4 21 2-3Z',
              'M8 12Q18 13 27 3V25H9',
              'M6 2L25-4Q25 11 14 14L15 10Z',
            )
            dot(17, 7, 5, ink)
            dot(17, 7, 3.6, gold[2])
            star(17, 7, red[0], 3.3)
            form(
              red,
              grown ? 'M3 2Q4-26 37-38L34-29 39-30 36-18 39-19Q38 2 3 2Z' : 'M3 2Q7-22 33-28Q41-1 3 2Z',
              'M10-1Q35-17 30-36H44V4H6',
              'M6-7Q10-23 33-31L26-20 31-22 23-12Z',
              'M15-20L30-29 22-21Z',
            )
            paint(gold[2], 'M7-4L19-18 17-12 28-17 20-10 27-11Z')
            paint(gold[3], 'M8-4L18-13 16-9 21-10Z')
            for (let j = 0; j < 3; j++) dot(21 + 5 * j, -4 - 4 * j, 1.5, gold[2])
            if (grown) {
              stroke('M6-11Q18-26 35-33', gold[2], 2)
              dot(26, -21, 5.5, ink)
              star(26, -21, gold[3], 6)
            }
          },
          side * (0.06 * sway),
          width * (1 + t * 0.06),
          grown ? 1 : 0.85,
        )
      }
      stroke('M-10 5L-17 11M-8 13L-13 18M6 15L12 20', ink, 3)
      form(
        gold,
        'M-9 1C-20 20-8 25 1 26C16 24 17 7 9 1Z',
        'M-15 13Q0 29 15 9L15 29H-16',
        'M-11 5Q-12 24 5 20L10 7Z',
        'M-6 7Q-8 21 1 18L5 6Z',
      )
      stroke('M-7 4Q-13 16-4 24M5 4Q11 16 5 24M-12 18Q0 23 12 18', red[0])
      form(red, 'M-6 24H7L5 28H-4Z', '', 'M-4 25H3L-4 27Z')
      form(
        silk,
        'M-15-6L-19 1-14 0-16 6-9 5-6 10 0 7 6 10 8 5 15 6 13 1 18 2 13-7Z',
        'M-16 1L13-3 6 6Z',
        'M-16-5L10-6 13 3 6 1 4 6 0 3-6 6-9 2Z',
      )
      stroke('M-9-18Q-13-32-21-30M2-18Q4-34 12-32', ink, 3)
      for (const [x, y] of [
        [-21, -30],
        [12, -32],
      ]) {
        dot(x, y, 3.9, ink)
        dot(x, y, 2.7, gold[2])
        dot(x - 1, y - 1, 1.2, pearl)
        if (grown) star(x, y - 4, pearl)
      }
      form(
        red,
        'M-17-6Q-19-21-5-22L1-26 0-22Q14-20 13-8C10 4-14 5-17-6Z',
        'M-17-7Q0-16 15-7V5H-17',
        'M-16-12Q-12-24 1-22L9-15-5-18Z',
      )
      eye(-12, -10, gold[2], 0.9)
      eye(3, -10, gold[2], 1.1)
      star(-5, -16, gold[3])
      stroke('M-8-6Q-6-3-3-6', silk[2])
      dot(9, -5, 2, gold[1], 1)
    },
    0,
    grown ? 0.96 : 0.93,
  )
}

function whale({ form, dot, paint, stroke, local, eye, star }: Pen, grown: boolean, t: number, sway: number) {
  local(0, 1 + t, () => {
    local(
      62,
      38,
      () => {
        form(
          plum,
          'M0 9Q-8 1-6-8Q-16-11-17-27Q-7-27-2-18Q3-29 13-27Q12-13 1-9L7 1Z',
          'M-17-25Q-3-9 14-24L10-10 1-6 6 3 0 10Z',
          'M-16-28L-2-22 0-20 11-28 7-20 1-18-4-12Z',
        )
        paint(gold[2], 'M-15-25L-8-22-9-19-4-15-11-18-10-21ZM10-24L3-21 4-18-2-13 7-17 6-20Z')
      },
      t * 0.1,
      grown ? 1 : 0.84,
    )
    if (grown) {
      form(plum, 'M24 33Q29 10 51 6L45 19 50 18 40 35Z', '', 'M26 29L47 9 37 25Z')
      form(gold, 'M18 34L6 8 18 18 18 12 28 29Z', '', 'M8 11L22 28 19 15 26 28Z')
    }
    form(
      plum,
      'M5 49C4 27 26 20 43 30Q61 42 63 27L71 32Q63 66 30 66Q7 66 5 49Z',
      'M5 46Q24 57 42 44L40 49 73 31 67 66 9 69Z',
      'M6 44Q11 17 48 29L58 38 40 34 44 39 29 32 18 36Z',
      'M10 37Q16 27 31 28L24 31 22 30Z',
    )
    paint(mist[2], 'M6 50Q11 53 19 53Q37 55 55 50Q47 65 30 65Q9 65 6 50Z')
    paint(mist[1], 'M10 56Q26 66 50 55Q35 74 10 56Z')
    stroke('M9 50Q23 55 30 50')
    stroke('M14 55L17 60M20 56L24 63M27 56L32 63', mist[0])
    eye(19, 44, wave[2], 1.06)
    dot(26, 48, 3, mist[1], 1.4)
    for (const [x, y] of [
      [32, 40],
      [42, 43],
      [52, 41],
    ])
      star(x, y, gold[3], x === 32 ? 5 : 3)
    local(
      35,
      50,
      () => {
        form(
          plum,
          grown ? 'M0 0Q16-10 40-6L29 2 35 3 25 9 30 10Q3 23 0 0Z' : 'M0 0Q17-6 28 8Q10 21 0 0Z',
          'M0 1Q13 12 38 0L38 21H0',
          'M4 0L32-5 17 3Z',
        )
        paint(gold[2], grown ? 'M5 2L32-4 19 2 26 2 12 10 17 4Z' : 'M5 2L20 4 15 6 22 8 10 8 13 5Z')
      },
      sway * 0.12,
    )
    const cloud = () => {
      form(
        mist,
        'M-15 3Q-19-6-9-6C-9-16 5-16 6-7Q16-9 15 0Q14 7 6 5Q1 11-6 6Q-12 8-15 3Z',
        'M-17-1Q-9 5-6 0Q0 6 5 1Q13 4 16-3V10H-17',
        'M-15 0Q-15-7-7-5Q-6-16 4-10L6-4Q15-6 13 0L7-2 1 1-1-3-8 0Z',
        'M-7-6Q-4-14 2-10L-2-9Z',
      )
      stroke('M-6 1Q-7-6-1-5Q4-4 0-1', mist[0])
    }
    local(31, 25, cloud, 0, grown ? 0.78 : 0.9)
    if (grown) {
      local(51, 31, cloud, 0.2, 0.67)
      local(59, 62, cloud, -0.3, 0.62)
      form(gold, 'M48 22L59 4 58 13 64 11 52 26 54 19Z', '', 'M49 21L58 7 54 17 61 13Z')
    }
    star(12, 25 + t, wave[3], 4)
    star(67, 52 - t, gold[3], 5)
  })
}

const frames = new Map<number, HTMLCanvasElement>()

// Keep the full square so the feet stay planted when the pose changes.
export function skyBeast(i: number, evolved: boolean, frame: number): HTMLCanvasElement {
  const phase = frame & 3
  const key = (i & 3) * 8 + Number(evolved) * 4 + phase
  const cached = frames.get(key)
  if (cached) return cached
  const size = 80
  const high = sheet(size * 4, size * 4)
  high.scale(4, 4)
  ;[fox, otter, moth, whale][i & 3](brush(high), evolved, [0, -1, 0, 1][phase], [1, 0, -1, 0][phase])
  const result = sheet(size, size)
  result.drawImage(high.canvas, 0, 0, size, size)
  frames.set(key, result.canvas)
  return result.canvas
}
