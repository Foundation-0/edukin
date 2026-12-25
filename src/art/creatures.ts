type Palette = readonly [ink: string, deep: string, mid: string, light: string, shine: string]

const leaf = ['#172e31', '#236050', '#43a454', '#8bd459', '#e3f694'] as const
const fire = ['#401f31', '#913449', '#e85935', '#ffa34a', '#ffdf83'] as const
const water = ['#203151', '#365395', '#409cd4', '#7ad9ec', '#c2fcf0'] as const
const petal = ['#423052', '#a94f90', '#ed84b0', '#f9b4cb', '#ffdee6'] as const
const bolt = ['#352941', '#91603f', '#e8a631', '#ffda52', '#fff5a1'] as const
const gem = ['#27273f', '#574079', '#8860b1', '#bd83e4', '#efd7ff'] as const
const night = ['#271d3b', '#483477', '#7052a7', '#a989e2', '#ded2ff'] as const
const cream = '#fff0bc'

/** What a kin looks out of its eyes like. `open` is how it always looked. */
export type Face = 'open' | 'shut' | 'glad' | 'sleepy' | 'up' | 'down'
/**
 * One way a kin can look, as its picture is painted (which looks west). `ear`: how far the wind has blown what hangs
 * loose on it, from -2 (toward its nose) to 2 (toward its tail). `tilt`: its head on one side. `breath`: 1 with its
 * chest full, as it sleeps.
 */
export interface Look {
  face: Face
  ear: -2 | -1 | 0 | 1 | 2
  tilt: -1 | 0 | 1
  stance: 'stand' | 'sit' | 'asleep'
  breath: 0 | 1
}
/** How it always looked: exactly the picture `creature` gives. */
export const PLAIN: Look = Object.freeze({ face: 'open', ear: 0, tilt: 0, stance: 'stand', breath: 0 })

/** How one part of a kin is moved about its pivot: turned (degrees, clockwise), shifted, squashed. */
interface Move {
  r?: number
  x?: number
  y?: number
  sy?: number
}
type Moves = Partial<Record<'tail' | 'body' | 'head' | 'earL' | 'earR' | 'all', Move>>

const lid = '#232038'

class Sprite {
  constructor(
    private readonly ctx: CanvasRenderingContext2D,
    private readonly face: Face = 'open',
    readonly moves: Moves = {},
    /** How far the wind has blown it: for a crest that is drawn in one line with the head. */
    readonly blown = 0,
  ) {}

  /** A group that moves as one, about a pivot. With nothing to move it, it is drawn exactly as it always was. */
  part(name: keyof Moves, px: number, py: number, draw: () => void) {
    const m = this.moves[name]
    if (!m) return draw()
    this.ctx.save()
    this.ctx.translate(px + (m.x ?? 0), py + (m.y ?? 0))
    if (m.r) this.ctx.rotate((m.r * Math.PI) / 180)
    if (m.sy) this.ctx.scale(1, m.sy)
    this.ctx.translate(-px, -py)
    draw()
    this.ctx.restore()
  }

  shape(color: string, contour: string) {
    this.ctx.fillStyle = color
    this.ctx.fill(new Path2D(contour))
  }

  form(p: Palette, contour: string, shade: string, light: string, gleam?: string) {
    const outline = new Path2D(contour)
    this.ctx.fillStyle = p[2]
    this.ctx.fill(outline)
    this.ctx.save()
    this.ctx.clip(outline)
    this.shape(p[1], shade)
    this.shape(p[3], light)
    if (gleam) this.shape(p[4], gleam)
    this.ctx.restore()
    this.ctx.strokeStyle = p[0]
    this.ctx.lineWidth = 1.45
    this.ctx.lineJoin = 'round'
    this.ctx.stroke(outline)
  }

  box(color: string, x: number, y: number, w = 1, h = 1) {
    this.ctx.fillStyle = color
    this.ctx.fillRect(x, y, w, h)
  }

  /** What a shut eye is drawn with. On a face as dark as ink a line of ink is not seen. */
  line = lid
  /** One eye. In a body that is squashed (`all`) a closed eye is still drawn a whole line thick. */
  eye(x: number, y: number, color: string, small = false) {
    const squash = this.moves.all?.sy
    if (!squash) return this.look(x, y, color, small)
    this.ctx.save()
    this.ctx.translate(0, y + 3.5)
    this.ctx.scale(1, 1 / squash)
    this.ctx.translate(0, -y - 3.5)
    this.look(x, y, color, small)
    this.ctx.restore()
  }
  private look(x: number, y: number, color: string, small: boolean) {
    const f = this.face,
      w = small ? 3 : 4
    if (f === 'shut') {
      this.box(this.line, x, y + 3)
      this.box(this.line, x + 1, y + 4, w - 2)
      this.box(this.line, x + w - 1, y + 3)
      return
    }
    if (f === 'glad') {
      this.box(this.line, x, y + 3, 1, 2)
      this.box(this.line, x + 1, y + 2, w - 2)
      this.box(this.line, x + w - 1, y + 3, 1, 2)
      return
    }
    if (f === 'sleepy') {
      // A heavy lid that droops at its ends, which looks tired and not cross, over the last of the eye.
      this.box(lid, x + 1, y + 2, w - 2, 3)
      this.box(lid, x, y + 3)
      this.box(lid, x + w - 1, y + 3)
      this.box(color, x + 1, y + 4, w - 2)
      return
    }
    if (f === 'up' || f === 'down') {
      const top = small ? 3 : 4,
        up = f === 'up'
      this.shape(lid, `M${x} ${y + 1}l1-1h${small ? 1 : 2}l1 1v${top}l-1 1h-${small ? 1 : 2}l-1-1z`)
      this.box(color, x + 1, y + (up ? top : 2), w - 2)
      this.box('#fff7e8', x + 1, y + (up ? 0 : top))
      if (up) this.box('#fff7e8', x + 1, y + 1, w - 2)
      return
    }
    this.shape(
      lid,
      `M${x} ${y + 1}l1-1h${small ? 1 : 2}l1 1v${small ? 3 : 4}l-1 1h-${small ? 1 : 2}l-1-1z`,
    )
    this.box(color, x + 1, y + (small ? 3 : 4), small ? 1 : 2, 1)
    this.box('#fff7e8', x + 1, y + 1)
  }

  star(color: string, x: number, y: number) {
    this.shape(color, `M${x} ${y - 3}l1 2 2 1-2 1-1 2-1-2-2-1 2-1z`)
  }
}

/**
 * A line drawn whole, with what stands above `below` blown over to one side: the higher up, the further. Only its
 * absolute points move. What is drawn relative to them comes along.
 */
function blow(contour: string, below: number, by: number): string {
  if (!by) return contour
  return contour.replace(/([MLQ])([^A-Za-z]*)/g, (_, c: string, list: string) => {
    const n = (list.match(/-?[\d.]+/g) ?? []).map(Number)
    for (let i = 0; i + 1 < n.length; i += 2) n[i] += Math.max(0, below - n[i + 1]) * by
    return c + n.join(' ')
  })
}

function pip(s: Sprite, evolved: boolean) {
  if (evolved) {
    s.part('tail', 33, 36, () => {
      s.form(
        leaf,
        'M29 33Q28 24 37 22L42 17 42 22 46 19 44 27 46 28 40 35 34 37Z',
        'M28 33Q39 34 46 22V36L33 41Z',
        'M30 30Q32 23 42 21L39 26 44 24 40 29Z',
        'M33 28l7-5-4 5Z',
      )
    })
    s.part('body', 26, 43, () => {
      s.form(
        leaf,
        'M21 31Q29 24 36 29L39 35 36 40 37 43H31L29 39H23L21 44H15L14 42 17 36Z',
        'M14 36Q27 40 39 32V45H14Z',
        'M22 31Q31 27 35 31L30 34 23 35Z',
      )
      s.box(cream, 16, 42, 3)
      s.box(cream, 32, 41, 3)
    })
    s.part('head', 18, 35, () => {
      s.part('earL', 13, 20, () => {
        s.form(
          leaf,
          'M12 23Q4 17 5 7L3 4Q12 4 18 11L19 19Z',
          'M5 5Q9 15 16 18L18 24 6 22Z',
          'M5 5Q12 6 16 13L15 16 11 12 9 12Z',
          'M7 7l6 4-3-1Z',
        )
      })
      s.part('earR', 22, 20, () => {
        s.form(
          leaf,
          'M17 18Q18 7 25 4L33 2 31 7 34 6Q31 17 24 22Z',
          'M18 18Q28 14 32 7L33 18 24 24Z',
          'M19 16Q21 7 31 4L26 11 29 10 24 16Z',
          'M23 12l7-6-3 5Z',
        )
      })
      s.form(
        leaf,
        'M9 19L15 16 21 16 27 19 31 25 29 29 32 31 27 32 25 37 21 35 18 39 14 34 8 34 8 31 4 30 4 25Z',
        'M5 27Q13 29 19 25Q26 27 29 24L33 33 20 40H4Z',
        'M8 22L15 18H22L26 22 21 25 19 21 16 25 14 21 10 24Z',
      )
      s.shape(cream, 'M6 26L10 24 14 28 18 25 25 24 28 27 25 31 25 34 21 32 18 36 16 32 10 33 8 30 5 29Z')
      s.shape('#d9a578', 'M6 29H13L17 31 21 30 24 28 27 28 24 34 21 32 18 35 16 32 10 33Z')
      s.eye(8, 23, '#71a24a', true)
      s.eye(17, 22, '#79b553')
      s.shape(leaf[0], 'M5 27H8L8 29 6 29Z')
      s.box('#ce7a61', 21, 28, 3)
    })
    s.part('body', 26, 43, () => s.box(leaf[4], 28, 31, 2))
  } else {
    s.part('tail', 31, 36, () => {
      s.form(
        leaf,
        'M29 34Q32 28 37 27L39 22 42 25 43 30Q42 36 35 37L30 38Z',
        'M31 35Q40 33 42 27V39H29Z',
        'M34 33Q34 27 41 25L40 29 37 31Z',
        'M36 30l4-3-2 4Z',
      )
    })
    s.part('body', 24, 43, () => {
      s.form(
        leaf,
        'M20 29Q28 25 34 30L36 35 34 39 35 42H29L27 39 22 40 21 43H16L15 41 17 34Z',
        'M16 36Q26 40 35 33L36 43H15Z',
        'M23 31L28 28 33 31 31 34 25 34Z',
      )
      s.box(cream, 17, 41, 2)
      s.box(cream, 30, 40, 2)
    })
    s.part('head', 17, 34, () => {
      s.part('earL', 14, 20, () => {
        s.form(
          leaf,
          'M13 21Q7 20 7 8Q13 9 17 13L18 19Z',
          'M7 10Q11 17 17 18L18 22H9Z',
          'M8 9Q14 12 15 16L12 15 11 12Z',
        )
      })
      s.part('earR', 22, 20, () => {
        s.form(
          leaf,
          'M19 18Q19 9 28 7L32 6Q30 16 24 21Z',
          'M19 17Q26 15 30 9L32 17 25 22Z',
          'M21 16Q23 10 29 8L26 12 27 12 24 16Z',
          'M24 11l5-2-3 3Z',
        )
      })
      s.form(
        leaf,
        'M9 21L14 17 21 17Q26 17 29 22L30 28 27 31 28 33 23 32 21 36 17 34 12 35 10 32 6 31 5 28Z',
        'M5 29Q14 28 19 25L28 24 31 32 21 37 6 34Z',
        'M9 23L15 19 21 19 26 22 22 23 19 21 16 24 14 21Z',
      )
      s.shape(cream, 'M6 27L10 24 14 28 18 25 24 25 27 28 25 31 22 31 21 34 17 32 13 34 10 31 7 31Z')
      s.shape('#dba473', 'M8 30H13L17 31 22 30 25 28 27 29 22 31 21 34 17 32 13 33 10 31Z')
      s.eye(9, 24, '#6c9d59', true)
      s.eye(17, 23, '#77b855')
      s.box(leaf[0], 6, 27, 2)
      s.box('#dc8164', 22, 29, 2)
    })
  }
}

function ember(s: Sprite, evolved: boolean) {
  const flame = (large: boolean) =>
    s.form(
      fire,
      large
        ? 'M35 32L33 26Q33 20 39 18L40 10 43 14 43 8Q48 14 46 20L47 22Q48 29 43 33Z'
        : 'M34 32Q31 28 34 23L37 19 37 15 40 18 41 13Q46 18 43 23Q46 27 42 31L38 33Z',
      'M30 24Q41 30 48 19V36H30Z',
      large
        ? 'M36 29Q34 25 39 22L40 16 43 19 45 15Q47 22 43 25L45 23Q45 30 39 31Z'
        : 'M35 29Q33 26 37 23L39 19 40 22 42 19Q44 24 40 27L43 25Q42 30 38 31Z',
      large ? 'M37 28l4-7 1 6 2-1-2 4-4 1Z' : 'M36 28l3-5 1 4 2-1-2 4-3 1Z',
    )
  if (evolved) {
    s.part('body', 20, 43, () => s.part('tail', 37, 32, () => flame(true)))
    s.part('body', 20, 43, () => {
      s.form(
        fire,
        'M24 32L31 30 38 31 42 29 44 30 41 35 34 38 26 39Z',
        'M24 35Q37 36 44 30L44 39H23Z',
        'M27 32L35 32 39 31 37 34 28 35Z',
      )
      s.form(
        fire,
        'M24 24Q32 25 35 31L34 36 36 40 33 43H27L25 39 20 38 16 42H9L8 39 13 35 15 28Z',
        'M11 35Q24 39 34 32L38 44H8Z',
        'M22 27L30 28 32 32 27 35 23 32Z',
      )
    })
    s.part('head', 18, 30, () => {
      s.form(
        fire,
        'M20 29Q19 21 27 15L28 10 38 9 35 13 40 13 37 17 40 19 33 24 32 30 25 27Z',
        'M24 27Q28 16 38 13L42 22 31 32Z',
        'M22 24L27 16 31 14 30 18 36 16 31 22 29 27Z',
        'M29 16l7-4-4 1Z',
      )
    })
    s.part('body', 20, 43, () => {
      s.shape('#ffbe5d', 'M13 32L17 29 23 29 25 32 23 37 18 37 16 35 12 35Z')
      s.box('#d77c4e', 17, 34, 6)
    })
    s.part('head', 18, 30, () => {
      s.form(
        fire,
        'M5 23L8 19 13 17 15 14 13 10 18 12 20 7 23 12 27 10 26 16Q30 20 28 24L25 28 20 29 16 31 9 30 6 28 3 28 3 24Z',
        'M3 26Q13 28 17 25L24 23 27 17 31 24 24 31 15 33H3Z',
        'M5 24L9 20 14 20 16 17 23 17 26 20 22 22 19 21 16 23 10 23 8 25Z',
        'M15 12l3 2 2-4 1 3-2 3-3 1Z',
      )
      s.shape('#ffbc65', 'M4 25H9L13 27 18 27 21 26 20 29 15 30 8 29 6 28 4 28Z')
      s.shape(fire[0], 'M4 26H7L8 27H13L14 28H16L14 29 10 28H7L5 27H4Z')
      s.eye(8, 21, '#f5ae62', true)
      s.eye(17, 20, '#fac171')
      s.box('#f58b56', 22, 25, 3)
    })
    s.part('body', 20, 43, () => {
      s.box(fire[4], 10, 40, 3)
      s.box(fire[4], 28, 41, 3)
      s.box(fire[4], 32, 40)
      s.box(fire[1], 27, 29, 3)
      s.box(fire[3], 29, 30)
    })
  } else {
    s.part('body', 20, 43, () => s.part('tail', 36, 32, () => flame(false)))
    s.part('body', 20, 43, () => {
      s.form(
        fire,
        'M21 31L28 32 35 29 39 29 40 31 35 35 28 38 22 36Z',
        'M22 35Q32 36 40 30V39H22Z',
        'M26 32l9-1-5 3-4 1Z',
      )
      s.form(
        fire,
        'M14 27Q20 25 27 29L31 35 29 38 31 41 28 43H22L21 40 17 38 14 42H8L7 40 11 37 11 33Z',
        'M9 37Q20 38 29 34L32 43H7Z',
        'M20 29L26 30 28 35 23 35 21 33Z',
      )
      s.shape('#ffc871', 'M12 30L17 29 21 32 20 37 16 38 12 35Z')
      s.box('#da8451', 15, 34, 5)
    })
    s.part('head', 18, 30, () => {
      s.form(
        fire,
        'M5 23L9 19 13 18 14 14 17 16 19 11 22 14 23 18Q28 21 26 25L23 29 17 31 11 30 7 28H3L3 25Z',
        'M4 26Q11 27 16 24L23 23 26 20 28 28 18 32 7 31Z',
        'M5 24L10 20 14 21 17 18H21L24 21 22 22 19 21 16 23 11 23 7 25Z',
        'M16 17l3-4 2 3-2 2Z',
      )
      s.shape('#ffce7a', 'M4 25H9L12 27 17 27 20 26 19 29 14 30 8 28H4Z')
      s.shape(fire[0], 'M4 26H7L8 27H13L14 28 12 29 9 28H7L5 27H4Z')
      s.eye(8, 21, '#f2aa68', true)
      s.eye(16, 20, '#ffb95f')
      s.box('#f78d5e', 21, 25, 3)
    })
    s.part('body', 20, 43, () => {
      s.box(fire[4], 9, 40, 3)
      s.box(fire[4], 23, 41, 3)
      s.box(fire[3], 25, 32, 2)
    })
  }
}

function dew(s: Sprite, evolved: boolean) {
  s.part('all', 20, 43, () => {
    s.form(
      water,
      evolved
        ? 'M24 35Q32 35 34 29L35 23 39 17 44 17 42 20 46 21 44 27 43 32Q41 40 33 41L26 40Z'
        : 'M24 36Q34 37 36 30L34 24 38 23 41 25 43 23 44 28 41 30Q40 40 33 41L26 40Z',
      'M26 37Q38 38 41 29L44 24 48 37 40 43H26Z',
      evolved
        ? 'M31 37Q37 30 37 23L43 18 41 23 44 22 41 29 38 31 37 36Z'
        : 'M34 38Q39 32 36 25L40 26 42 25 40 29 39 35Z',
      evolved ? 'M37 27L39 21 42 19 40 23 41 22Z' : 'M38 26l2 1-1 2Z',
    )
    s.part('earL', 12, 21, () => {
      s.form(
        petal,
        evolved
          ? 'M11 22L7 22 4 18 2 17 4 15 2 10 4 10 4 6 7 7 10 12 12 16Z'
          : 'M13 23L7 22 5 18 3 18 4 15 2 12 5 11 8 13 9 16 12 17Z',
        'M3 15L8 16 12 19 16 23H4Z',
        'M4 11L7 12 8 15 10 16 11 19 7 17 6 14 4 14Z',
      )
    })
    s.part('earR', 28, 24, () => {
      s.form(
        petal,
        evolved
          ? 'M26 24L26 17 29 12 30 4 33 4 34 7 34 12 38 7 40 7 40 11 38 15 42 13 43 15 40 20 35 23 32 26Z'
          : 'M25 24L26 18 29 15 29 10 32 9 34 12 33 16 37 13 39 14 38 18 35 20 38 20 36 24 30 26Z',
        'M25 20L32 18 35 19 41 14 44 20 37 26H25Z',
        evolved
          ? 'M28 19L30 13 31 6 33 6 32 16 38 9 39 9 37 14 33 19 38 17 40 16 39 19 34 21Z'
          : 'M28 20l3-9 2 1-1 6 4-3 2-1-3 5-3 3Z',
        evolved ? 'M31 7h1v5l-1 2Z M37 11l2-2-1 3Z' : 'M31 11h1v3h-1Z',
      )
    })
    s.form(
      water,
      evolved
        ? 'M13 17L23 15Q31 16 34 22L35 31 32 36 33 41 29 43 24 42 22 39 17 39 14 43 7 43 5 41 8 36 5 32 5 24Z'
        : 'M11 19L20 17 27 19 31 24 32 31 28 36 31 40 29 43H24L21 40H16L13 43H8L6 41 8 37 5 34 4 28 6 23Z',
      'M4 30L12 35 21 34 28 31 34 25 35 43H4Z',
      evolved
        ? 'M7 28Q7 19 19 17L26 18 31 22 25 24 18 21 12 24 10 30Z'
        : 'M6 28Q8 21 17 19L22 19 28 23 24 25 19 21 13 23 9 29Z',
      'M10 23L14 20 20 19 23 20 17 20 13 22Z',
    )
    s.shape(water[4], 'M8 32Q15 29 24 30L28 32 26 36 21 38 15 37 11 35Z')
    s.shape(water[3], 'M11 35L19 36 24 35 28 32 26 36 21 38 15 37Z')
    s.eye(8, 26, '#58c7cd', true)
    s.eye(evolved ? 20 : 18, 25, '#72dde4')
    s.shape(water[0], 'M12 32h2l1 1 2-1h1l-1 2h-3Z')
    s.box(petal[3], 6, 31, 3)
    s.box(petal[3], 24, 31, 3)
    s.box(water[4], 10, 40, 3)
    s.box(water[4], 26, 40, 2)
    if (evolved) {
      s.box(water[4], 26, 20, 2)
      s.box(water[3], 30, 24)
      s.box(water[3], 29, 26, 2)
      s.box(water[3], 29, 28)
      s.box(water[4], 33, 29)
    }
  })
}

function volt(s: Sprite, evolved: boolean) {
  /** Its crest is one line with its head, so the wind bends that line. */
  const crest = (line: string) => blow(line, 17, s.blown * 0.28)
  s.part('all', 20, 43, () => {
    s.form(
      bolt,
      evolved
        ? 'M27 32L34 23 42 21 46 17 45 24 41 28 45 26 43 31 38 35 40 36 33 39Z'
        : 'M27 34L34 26 41 23 42 27 39 31 42 30 39 35 33 38Z',
      'M28 35L36 33 45 27 46 36 35 40Z',
      'M34 29L40 24 44 21 41 26 37 29 41 28 39 31 33 34Z',
      'M39 25l4-2-3 4-3 1Z',
    )
    s.form(
      bolt,
      'M13 35L19 35 20 39 18 42 13 43 11 41 14 39Z',
      'M11 40L19 39 22 43H11Z',
      'M13 41L16 37 18 38 17 41Z',
    )
    s.form(
      bolt,
      'M21 35L27 35 28 39 27 42 23 44 20 42 23 39Z',
      'M20 41L27 40 29 44H20Z',
      'M22 42L24 38 26 38 26 41Z',
    )
    s.form(
      bolt,
      crest(
        evolved
          ? 'M7 24L10 19 11 14 18 14 18 10 27 3 25 9 31 7 29 13 34 11 32 18 35 24 35 32 31 37 25 40 16 40 10 37 7 32Z'
          : 'M8 23L12 18 12 15 17 16 22 10 24 9 23 14 28 12 27 17 31 20 34 26 33 33 28 38 22 40 15 40 10 37 7 33 6 28Z',
      ),
      'M5 29Q16 38 25 33L35 25 38 35 30 42H5Z',
      crest(
        evolved
          ? 'M8 25L13 19 18 18 21 12 26 6 24 12 29 10 26 16 31 14 28 20 24 22 18 21 14 23 11 27Z'
          : 'M8 27L12 21 18 18 22 13 22 17 26 14 25 18 29 20 29 23 23 24 17 22 13 23 10 27Z',
      ),
      crest('M11 23L14 20 18 19 16 21 13 22Z M20 15l3-4-1 4Z'),
    )
    s.shape('#fff1a3', 'M8 29Q13 26 21 28L24 31 22 36 18 38 13 37 9 34Z')
    s.form(bolt, 'M8 27L12 29 10 32 6 33 3 30Z', 'M3 30H11L9 34H3Z', 'M5 29l4-1 1 2-2 1Z')
    s.form(
      bolt,
      evolved
        ? 'M23 28Q26 24 33 23L37 20 37 25 33 30 36 29 34 34 28 37 24 35Z'
        : 'M22 29Q26 25 32 26L33 29 30 31 32 31 29 35 24 36 22 34Z',
      'M22 32L29 31 37 25 37 36 27 38Z',
      'M23 31L27 27 34 25 32 28 28 30 32 29 29 32 25 33Z',
    )
    s.eye(8, 24, '#e69356', true)
    s.eye(16, 23, '#e5aa46')
    s.box('#e98264', 20, 29, 2)
    if (evolved) {
      s.shape('#fff8b8', crest('M21 14l-3 5h3l-1 4 5-6h-3l1-3Z'))
      s.box('#fff8b8', 28, 28, 2)
      s.box('#fff8b8', 32, 26)
    }
  })
}

function stone(s: Sprite, evolved: boolean) {
  const crystal = (contour: string, shade: string, light: string, shine: string) =>
    s.form(gem, contour, shade, light, shine)
  s.part('body', 20, 43, () => {
    if (evolved) {
      crystal(
        'M24 24L24 10 30 3 34 7 35 14 39 9 44 12 44 21 41 25 46 24 45 31 35 35Z',
        'M28 29L32 18 30 5 34 5 36 16 40 11 43 11 40 24 46 24 48 33 36 36Z',
        'M25 12L30 5 29 13 32 16 28 23Z M36 19L41 11 42 14 39 20 37 25Z',
        'M27 11L30 6 28 15 27 17Z M39 15l2-3-1 7-2 2Z',
      )
    } else {
      crystal(
        'M21 23L21 15 26 9 31 12 32 16 36 14 39 17 39 24 33 30Z',
        'M25 22L28 17 27 11 31 11 32 19 37 16 39 17 38 24 32 31Z',
        'M22 16L26 11 25 16 27 18 25 23Z M34 20l3-4 1 2-2 5Z',
        'M24 15l2-3-1 5-1 1Z',
      )
    }
    crystal(
      evolved
        ? 'M17 28L25 23 34 25 39 33 35 39 30 40 22 38 16 36Z'
        : 'M18 29L24 25 31 26 35 32 33 37 29 41 21 38 15 36Z',
      'M15 33L24 34 30 30 37 32 39 40H15Z',
      'M19 29L25 25 31 27 27 31 22 33Z',
      'M22 28l3-2 3 1-4 2Z',
    )
    crystal(
      evolved ? 'M23 35L29 33 33 36 34 42 31 44H24L22 40Z' : 'M22 34L28 34 31 37 31 42 28 43H23L21 41Z',
      'M20 40L27 39 32 36 35 42 30 45H20Z',
      'M24 37L28 35 31 37 28 39 24 39Z',
      'M24 37h3v1h-3Z',
    )
    crystal(
      evolved ? 'M9 35L16 33 20 37 19 42 16 44H8L5 41Z' : 'M9 35L15 33 19 37 17 42 14 43H8L6 41Z',
      'M5 40L13 40 18 37 21 43H5Z',
      'M8 38L13 35 16 36 15 39 10 39Z',
      'M9 38l4-2 2 1-3 1Z',
    )
    if (evolved) {
      crystal(
        'M33 29L38 25 43 26 46 32 44 37 39 40 33 38 30 34Z',
        'M31 34L38 34 44 30 47 34 44 39 37 41Z',
        'M33 32L38 27 42 27 43 29 37 33Z',
        'M36 30l3-2h3l-4 2Z',
      )
    } else {
      crystal(
        'M30 29L34 27 39 30 39 34 36 38 30 37 27 33Z',
        'M27 33L35 33 39 30 41 37 34 39 27 37Z',
        'M29 32L34 29 37 30 34 32Z',
        'M32 30l2-1 2 1Z',
      )
    }
  })
  s.part('head', 16, 34, () => {
    crystal(
      evolved
        ? 'M3 20L7 15 13 13 16 9 20 12 21 16 26 17 29 23 28 30 23 35 11 35 5 32 3 27Z'
        : 'M4 22L8 17 15 14 23 17 27 22 27 28 22 34 11 35 5 31 3 27Z',
      'M3 26L10 29 18 28 23 24 28 21 30 35 18 37 7 35Z',
      evolved
        ? 'M4 21L9 16 14 15 16 11 18 13 18 16 23 17 24 20 18 21 16 18 11 19 8 24H5Z'
        : 'M5 23L9 18 15 16 21 18 23 21 17 22 15 19 11 20 7 24Z',
      'M9 18l6-2 3 1-5 1-2 2Z',
    )
    s.shape(gem[1], 'M6 26L10 23 14 25 18 23 23 24 25 27 21 30 11 31 6 29Z')
    s.line = '#dc9cf0'
    s.eye(8, 25, '#f2a5f9', true)
    s.eye(18, 24, '#e6a7ff')
    s.box(gem[0], 13, 31, 4)
    s.box(gem[3], 22, 31, 2)
    if (evolved) {
      s.shape('#ffd4fc', 'M15 15l2 2-2 3-2-2Z')
    }
  })
  if (evolved) s.part('body', 20, 43, () => s.box(gem[4], 39, 33, 2))
}

function luna(s: Sprite, evolved: boolean) {
  const gold = '#ffdb86'
  const rust = '#e6a779'
  s.part('body', 19, 43, () => {
    s.form(
      night,
      evolved
        ? 'M14 26Q5 22 2 14L2 8 7 10 11 14 15 13 17 20 19 23Z'
        : 'M14 27Q5 24 3 17L3 12 9 14 14 19 17 25Z',
      'M2 15L8 18 15 22 21 23 18 28H2Z',
      'M3 10L8 13 10 17 15 17 16 21 12 22 7 17Z',
    )
    s.form(
      night,
      evolved
        ? 'M15 29L9 30 5 35 6 39 9 40 10 44 14 42 18 35 20 31Z'
        : 'M15 28L9 30 6 34 7 39 10 41 14 38 17 32Z',
      'M5 36L10 36 15 32 20 30 19 41 10 45 5 42Z',
      'M7 35l3-4 5-1-2 4-4 3Z',
    )
    s.form(
      night,
      evolved
        ? 'M25 28L36 26 42 29 43 34 40 37 41 41 38 41 39 46 35 44 32 39 27 37 23 32Z'
        : 'M24 29L34 27 39 31 39 36 37 39 38 43 34 42 31 39 27 38 24 34Z',
      'M24 30L35 31 41 34 41 47 34 46 31 41 26 39Z',
      evolved
        ? 'M26 30L35 28 40 30 41 33 39 34 35 33 33 35 38 37 38 42 34 39 31 35Z'
        : 'M25 30L35 29 38 32 36 35 33 33 33 36 36 39 35 40 30 37 27 33Z',
      'M35 30l4 1 1 2-3-1Z M34 37l3 2v2l-2-1Z',
    )
    s.form(
      night,
      evolved
        ? 'M25 28L24 21 30 12 38 6 46 4 46 10 44 14 45 15 43 21 39 25 33 29Z'
        : 'M23 28L23 21 27 15 35 10 43 9 43 14 40 21 35 25 30 29Z',
      'M23 27L30 23 36 19 45 13 47 14 46 25 34 31H22Z',
      evolved
        ? 'M26 23L31 14 39 8 45 6 44 11 40 14 44 13 43 17 37 21 33 21 29 25Z'
        : 'M25 23L29 16 36 12 42 11 40 15 36 18 39 17 37 21 31 22 28 25Z',
      evolved ? 'M32 15L38 10 43 8 41 11 37 13 35 16Z' : 'M31 16l6-3 3-1-3 3-3 2Z',
    )
    s.star(gold, evolved ? 39 : 35, evolved ? 14 : 16)
    s.box(gold, 30, 22)
    s.box(night[4], 33, 20)
    s.box(rust, 36, 23, 2)
    s.box(night[4], 38, 20)
    s.box(gold, 34, 34)
    s.box(rust, 31, 36)
    if (evolved) {
      s.star(gold, 8, 15)
      s.box(gold, 43, 18)
      s.box(rust, 39, 19)
      s.box(gold, 9, 35)
      s.box(rust, 35, 40)
    }
    s.form(
      night,
      'M14 28L23 27 28 32 27 38 24 41 25 43 21 44 18 42 16 44 12 43 13 40 11 36Z',
      'M11 36L19 38 25 33 30 35 27 44H11Z',
      'M13 34L18 29 23 29 25 32 21 35 17 37Z',
      'M14 34l4-3h4l-2 2-4 2Z',
    )
  })
  s.part('head', 17, 33, () => {
    if (!s.moves.earL) {
      s.shape(
        night[0],
        evolved
          ? 'M13 25L12 17 7 12 6 7 8 4 11 4 11 7 10 9 14 13 16 21Z M19 23L19 15 24 8 25 3 28 2 30 5 28 8 24 12 22 23Z'
          : 'M13 25L12 18 8 15 7 10 9 9 11 10 10 13 14 16 16 23Z M18 23L19 17 23 12 23 8 25 6 28 8 27 11 23 15 21 24Z',
      )
      s.shape(
        gold,
        evolved ? 'M7 7L9 5H10V7L8 9Z M26 4l2-1 1 2-2 2h-1Z' : 'M8 11l1-1 1 1-1 2Z M24 8l2-1 1 2-2 1Z',
      )
    } else {
      // Each feeler goes its own way.
      s.part('earL', 14, 24, () => {
        s.shape(
          night[0],
          evolved
            ? 'M13 25L12 17 7 12 6 7 8 4 11 4 11 7 10 9 14 13 16 21Z'
            : 'M13 25L12 18 8 15 7 10 9 9 11 10 10 13 14 16 16 23Z',
        )
        s.shape(gold, evolved ? 'M7 7L9 5H10V7L8 9Z' : 'M8 11l1-1 1 1-1 2Z')
      })
      s.part('earR', 20, 24, () => {
        s.shape(
          night[0],
          evolved
            ? 'M19 23L19 15 24 8 25 3 28 2 30 5 28 8 24 12 22 23Z'
            : 'M18 23L19 17 23 12 23 8 25 6 28 8 27 11 23 15 21 24Z',
        )
        s.shape(gold, evolved ? 'M26 4l2-1 1 2-2 2h-1Z' : 'M24 8l2-1 1 2-2 1Z')
      })
    }
    s.form(
      night,
      'M8 23L12 20 15 20 18 18 22 21 25 22 28 27 27 31 24 33 23 35 19 33 15 35 13 33 9 33 7 30 5 29 6 26Z',
      'M5 28L13 29 18 27 24 27 28 24 30 31 23 36 15 36 7 33Z',
      'M7 26L12 22 16 22 18 20 21 22 25 24 22 26 19 24 15 25 13 24 9 28Z',
      'M11 23l4-1-2 2h-2Z M17 22l1-1 2 1-2 1Z',
    )
    s.shape('#d8b2ee', 'M7 29L11 27 15 30 20 27 24 28 25 30 23 32 20 32 19 33 14 32 10 32Z')
    s.eye(9, 25, '#ffbe79', true)
    s.eye(19, 24, '#ffd48c')
    s.shape(night[0], 'M13 31h5l-1 1h-3Z')
    s.box('#f0a5d1', 23, 30, 2)
  })
  s.part('body', 19, 43, () => {
    s.box(gold, 16, 37, 2)
    s.box(gold, 14, 41)
    s.box(gold, 21, 42)
  })
  if (evolved) s.part('head', 17, 33, () => s.star(gold, 16, 24))
}

const drawCreature = new Map<string, (sprite: Sprite, evolved: boolean) => void>([
  ['pip', pip],
  ['ember', ember],
  ['dew', dew],
  ['volt', volt],
  ['stone', stone],
  ['luna', luna],
])
const cache = new Map<string, HTMLCanvasElement>()
const size = 48
const sampleScale = 4
/** Room round the drawing for what the wind blows out of it, and what `kinArt` leaves of that at the sides and above. */
const margin = 8
export const KIN_PAD = 6

interface Trim {
  left: number
  top: number
  right: number
  bottom: number
}
/** Where in its square each kin stands as `creature` cuts it out. */
const trims = new Map<string, Trim>()
const nameOf = (id: string) => (drawCreature.has(id) ? id : 'pip')
const keyOf = (name: string, evolved: boolean) => (evolved ? `${name}:evolved` : name)

/** What the pictures of looks are drawn on, kept from one to the next. */
let easel: CanvasRenderingContext2D | undefined
/** Draws a kin large and takes the middle of each pixel, which keeps its edges hard. With `edge` pixels of room round it. */
function sample(name: string, evolved: boolean, sprite: (ctx: CanvasRenderingContext2D) => Sprite, edge = 0) {
  const full = size + edge * 2,
    big = full * sampleScale
  let ctx = edge ? easel : undefined
  if (!ctx) {
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = big
    ctx = canvas.getContext('2d', { willReadFrequently: true })!
    if (edge) easel = ctx
  }
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.clearRect(0, 0, big, big)
  ctx.scale(sampleScale, sampleScale)
  if (edge) ctx.translate(edge, edge)
  drawCreature.get(name)!(sprite(ctx), evolved)
  const from = ctx.getImageData(0, 0, big, big).data,
    pixels = ctx.createImageData(full, full),
    to = pixels.data
  for (let y = 0; y < full; y++)
    for (let x = 0; x < full; x++) {
      const source = ((y * sampleScale + 2) * big + x * sampleScale + 2) * 4
      if (from[source + 3] < 128) continue
      const at = (y * full + x) * 4
      to[at] = from[source]
      to[at + 1] = from[source + 1]
      to[at + 2] = from[source + 2]
      to[at + 3] = 255
    }
  return pixels
}
/**
 * A curve drawn a little further along is rounded a hair differently by the browser, and a few pixels of the drawing
 * with room round it come out another shade, or not at all. They are looked for once for each form, and put right in
 * every look, so that no pixel flickers as a kin blinks: where it is in the wide drawing, how it came out, and how it is.
 */
const mends = new Map<string, { at: number; got: number; want: number }[]>()
function mend(pixels: ImageData, name: string, evolved: boolean) {
  const key = keyOf(name, evolved),
    ink = (d: ImageData) => new Uint32Array(d.data.buffer)
  let list = mends.get(key)
  if (!list) {
    list = []
    const wide = ink(sample(name, evolved, (ctx) => new Sprite(ctx), margin)),
      true_ = ink(sample(name, evolved, (ctx) => new Sprite(ctx)))
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const at = (y + margin) * (size + margin * 2) + x + margin,
          want = true_[y * size + x]
        if (wide[at] !== want) list.push({ at, got: wide[at], want })
      }
    mends.set(key, list)
  }
  const all = ink(pixels)
  for (const m of list) if (all[m.at] === m.got) all[m.at] = m.want
}
function trimOf({ data, width, height }: ImageData): Trim {
  const t = { left: width, top: height, right: 0, bottom: 0 }
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      if (!data[(y * width + x) * 4 + 3]) continue
      t.left = Math.min(t.left, x)
      t.right = Math.max(t.right, x)
      t.top = Math.min(t.top, y)
      t.bottom = Math.max(t.bottom, y)
    }
  return t
}
function cut(pixels: ImageData, { left, top, right, bottom }: Trim) {
  const result = document.createElement('canvas')
  result.width = right - left + 1
  result.height = bottom - top + 1
  result.getContext('2d')!.putImageData(pixels, -left, -top)
  return result
}

/** Return a tightly cropped transparent sprite, with the baseline at its last row. */
export function creature(id: string, evolved = false): HTMLCanvasElement {
  const name = nameOf(id),
    key = keyOf(name, evolved),
    cached = cache.get(key)
  if (cached) return cached
  const pixels = sample(name, evolved, (ctx) => new Sprite(ctx)),
    trim = trimOf(pixels),
    result = cut(pixels, trim)
  trims.set(key, trim)
  cache.set(key, result)
  return result
}

// ---------- the same kin, looking some way ----------

/** How the parts of each kin move for a look. Its ears, or what it has instead of them, stream with the wind. */
function movesOf(name: string, { ear: e, tilt, stance, breath }: Look): Moves {
  const m: Moves = {},
    down = stance === 'asleep',
    sits = stance === 'sit',
    /** Blown toward its nose they go less far than toward its tail. */
    wind = (back: number, fore: number) => e * (e > 0 ? back : fore)
  if (name === 'pip') {
    if (down) {
      m.head = { x: 1, y: breath ? 7 : 8 }
      m.body = { sy: breath ? 0.75 : 0.72 }
      m.tail = { r: -30, y: 5 }
      m.earL = { r: -30 + wind(5, 5), y: 1 }
      m.earR = { r: 38 + wind(5, 5), y: 1 }
      return m
    }
    if (sits) {
      m.body = { r: 9, y: 1 }
      m.head = { y: -1 }
      m.tail = { r: 18, x: -1, y: 4 }
    }
    if (e) {
      m.earL = { r: wind(12, 7) }
      m.earR = { r: wind(13, 11) }
      m.tail = { ...m.tail, r: (m.tail?.r ?? 0) + wind(7, 5) }
    }
    if (tilt) m.head = { ...m.head, r: 9 * tilt }
    return m
  }
  if (name === 'dew' || name === 'volt') {
    if (down) m.all = { sy: breath ? 0.8 : 0.77 }
    else if (sits) m.all = { sy: 0.92 }
    if (tilt) m.all = { ...m.all, r: 6 * tilt }
    if (e && name === 'dew') {
      m.earL = { r: wind(11, 9) }
      m.earR = { r: wind(12, 10) }
    }
    return m
  }
  if (down) {
    m.body = { sy: breath ? 0.78 : 0.75 }
    m.head = { y: breath ? 5 : 6 }
  } else if (sits) {
    m.body = { sy: 0.9 }
    m.head = { y: 2 }
  }
  if (tilt) m.head = { ...m.head, r: 8 * tilt }
  if (e && name === 'ember') m.tail = { r: wind(11, 9) }
  if (e && name === 'luna') {
    m.earL = { r: wind(9, 8) }
    m.earR = { r: wind(11, 9) }
  }
  return m
}

/** The most pictures of looks kept at once. The one looked at longest ago goes first. */
const LOOKS_KEPT = 96
const looks = new Map<string, HTMLCanvasElement>()
const lookKey = (name: string, evolved: boolean, l: Look) =>
  `${keyOf(name, evolved)}|${l.face}|${l.ear}|${l.tilt}|${l.stance}|${l.breath}`

/** Whether that picture has been painted already, so that showing it costs nothing. */
export const kinReady = (id: string, evolved: boolean, look: Look): boolean =>
  looks.has(lookKey(nameOf(id), evolved, look))

/**
 * A kin that looks some way: the picture of `creature` with `KIN_PAD` pixels more at the left, the right and above,
 * and the same foot line. Kept, so the same look is the same canvas. Plain, it is that picture to the pixel.
 */
export function kinArt(id: string, evolved: boolean, look: Look): HTMLCanvasElement {
  const name = nameOf(id),
    key = lookKey(name, evolved, look),
    cached = looks.get(key)
  if (cached) {
    looks.delete(key)
    looks.set(key, cached)
    return cached
  }
  creature(id, evolved)
  const { left, top, right, bottom } = trims.get(keyOf(name, evolved))!,
    pixels = sample(name, evolved, (ctx) => new Sprite(ctx, look.face, movesOf(name, look), look.ear), margin),
    // What the drawing with room round it has to spare is `margin`, of which this much is cut away again.
    spare = margin - KIN_PAD
  mend(pixels, name, evolved)
  const result = cut(pixels, { left: left + spare, top: top + spare, right: right + margin + KIN_PAD, bottom: bottom + margin })
  looks.set(key, result)
  if (looks.size > LOOKS_KEPT) looks.delete(looks.keys().next().value!)
  return result
}
