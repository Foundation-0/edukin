// The close look: what a thing is made of, drawn as its tiny bits and how they are moving right now.
// A picture of an idea, not a measurement: the bits are far too few and far too big. What is true in it is
// how they behave. In a solid they are held in rows and can only shake. In a liquid they stay close but slide
// past one another. In a gas they fly free. Warmer always means faster.

export type Matter =
  /** A solid, perhaps with water lying on it: `drying` is how fast the water is leaving, 0 to 1. */
  | { kind: 'solid'; temp: number; tint: string; wet?: boolean; drying?: number }
  /** Two solids pressed together, each at its own temperature. */
  | { kind: 'touch'; left: { temp: number; tint: string }; right: { temp: number; tint: string } }
  /** Two solids side by side that do not touch, to compare. */
  | { kind: 'apart'; left: { temp: number; tint: string }; right: { temp: number; tint: string } }
  /** Air on the left, up against a solid on the right. */
  | { kind: 'beside'; gas: number; solid: { temp: number; tint: string } }
  | { kind: 'liquid'; temp: number }
  /** Air. `thin` is how much it has spread out from being warmed, 0 to 1. */
  | { kind: 'gas'; temp: number; thin: number }
  /** One drop of mist with sunlight passing through it. */
  | { kind: 'drop' }

const SIZE = 96
/** How hard a bit shakes or how fast it flies, from its temperature: never still, even when cold. */
export const jiggle = (temp: number) => 0.35 + Math.max(0, Math.min(1, (temp + 5) / 65)) * 2.4

interface Bit {
  x: number
  y: number
  vx: number
  vy: number
  /** Its own rhythm, so that no two shake together. */
  beat: number
}

export function createLens(canvas: HTMLCanvasElement) {
  canvas.width = canvas.height = SIZE
  const ctx = canvas.getContext('2d')!
  let seed = 7
  const rand = () => {
    seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff
    return seed / 0x7fffffff
  }
  const free: Bit[] = Array.from({ length: 46 }, () => ({
    x: rand() * SIZE,
    y: rand() * SIZE,
    vx: rand() - 0.5,
    vy: rand() - 0.5,
    beat: rand() * 6.28,
  }))
  let clock = 0,
    kind = ''
  const dot = (x: number, y: number, r: number, c: string) => {
    ctx.fillStyle = c
    ctx.fillRect(Math.round(x - r), Math.round(y - r), r * 2, r * 2)
  }
  /** Rows of bits from (x0, y0), each shaking about its place. `hot(col)` gives the shake for a column. */
  function rows(x0: number, y0: number, cols: number, n: number, tint: string, hot: (col: number) => number) {
    for (let r = 0; r < n; r++)
      for (let c = 0; c < cols; c++) {
        const a = hot(c),
          k = r * 31 + c * 17
        dot(
          x0 + c * 10 + Math.sin(clock * (7 + a * 5) + k) * a,
          y0 + r * 10 + Math.cos(clock * (6 + a * 5) + k * 1.3) * a,
          3,
          tint,
        )
      }
  }
  /** Bits that wander: close together and slow to part for a liquid, flying free for a gas. */
  function wander(
    n: number,
    speed: number,
    top: number,
    bottom: number,
    tint: string,
    r: number,
    dt: number,
    loose: boolean,
    side = SIZE,
  ) {
    for (let i = 0; i < n; i++) {
      const b = free[i]
      if (loose) {
        b.x += b.vx * speed * 60 * dt
        b.y += b.vy * speed * 60 * dt
      } else {
        // Jostled all the time by its neighbours: it drifts, turning a little at every bump.
        b.beat += (rand() - 0.5) * 2
        b.x += Math.cos(b.beat) * speed * 14 * dt
        b.y += Math.sin(b.beat) * speed * 14 * dt
      }
      if (b.x < 2 || b.x > side - 2) {
        b.vx = -b.vx
        b.beat = Math.PI - b.beat
        b.x = Math.max(2, Math.min(side - 2, b.x))
      }
      if (b.y < top || b.y > bottom) {
        b.vy = -b.vy
        b.beat = -b.beat
        b.y = Math.max(top, Math.min(bottom, b.y))
      }
      dot(b.x, b.y, r, tint)
    }
  }
  return {
    draw(m: Matter, dt: number) {
      clock += dt
      if (m.kind !== kind) {
        kind = m.kind
        // Spread the loose bits afresh for each kind of thing.
        for (const b of free) {
          b.x = rand() * SIZE
          b.y = rand() * SIZE
          const a = rand() * 6.28
          b.vx = Math.cos(a)
          b.vy = Math.sin(a)
        }
      }
      ctx.fillStyle = '#14202b'
      ctx.fillRect(0, 0, SIZE, SIZE)
      if (m.kind === 'solid') {
        const a = jiggle(m.temp)
        if (m.wet) {
          rows(8, 52, 9, 5, m.tint, () => a)
          // Water lies on top. Its fastest bits break free and fly off: the warmer, the more of them.
          wander(16, jiggle(m.temp), 30, 44, '#6fd6e4', 2, dt, false)
          const leaving = Math.round((m.drying ?? 0) * 6)
          for (let i = 0; i < leaving; i++) {
            const b = free[20 + i]
            b.y -= (40 + a * 20) * dt
            b.x += Math.sin(clock * 3 + i) * 10 * dt
            if (b.y < 2) {
              b.y = 30
              b.x = 8 + rand() * 80
            }
            dot(b.x, Math.min(30, b.y), 2, '#c2fcf0')
          }
        } else rows(8, 8, 9, 9, m.tint, () => a)
      } else if (m.kind === 'touch') {
        const l = jiggle(m.left.temp),
          r = jiggle(m.right.temp)
        // Next to the join each side is already partly at the other's pace: the jiggling is passing across.
        rows(4, 8, 4, 9, m.left.tint, (c) => l + ((r - l) * Math.max(0, c - 1)) / 6)
        rows(52, 8, 4, 9, m.right.tint, (c) => r + ((l - r) * Math.max(0, 2 - c)) / 6)
        if (Math.abs(l - r) > 0.08)
          for (let i = 0; i < 9; i++)
            if (Math.sin(clock * 9 + i * 2.1) > 0.75) dot(46, 8 + i * 10, 1, '#fff5a1')
      } else if (m.kind === 'apart') {
        rows(4, 8, 4, 9, m.left.tint, () => jiggle(m.left.temp))
        rows(60, 8, 4, 9, m.right.tint, () => jiggle(m.right.temp))
      } else if (m.kind === 'beside') {
        rows(52, 8, 5, 9, m.solid.tint, () => jiggle(m.solid.temp))
        wander(9, jiggle(m.gas) * 0.8, 4, SIZE - 4, '#d8ecf5', 2, dt, true, 46)
      } else if (m.kind === 'liquid') wander(40, jiggle(m.temp), 6, SIZE - 6, '#6fd6e4', 3, dt, false)
      else if (m.kind === 'gas')
        wander(Math.round(16 - m.thin * 8), jiggle(m.temp) * 0.8, 4, SIZE - 4, '#d8ecf5', 2, dt, true)
      else {
        // One drop. White light goes in at the top left, bounces off the back, and leaves spread into colours.
        ctx.fillStyle = '#2f6f9f'
        ctx.beginPath()
        ctx.arc(54, 46, 30, 0, 6.3)
        ctx.fill()
        const ray = (x0: number, y0: number, x1: number, y1: number, c: string) => {
          ctx.strokeStyle = c
          ctx.lineWidth = 2
          ctx.beginPath()
          ctx.moveTo(x0, y0)
          ctx.lineTo(x1, y1)
          ctx.stroke()
        }
        const t = (clock * 0.7) % 1
        ray(0, 22, 28, 30, '#ffffff')
        ray(28, 30, 82, 54, '#ffffff')
        const fan = ['#ff5a4a', '#ffa63a', '#ffe95a', '#7be36a', '#5ab8ff', '#9a7bff']
        fan.forEach((c, i) => {
          ray(82, 54, 34 + i * 1.6, 70 + i * 0.6, c)
          ray(34 + i * 1.6, 70 + i * 0.6, 0, 74 + i * 4, c)
        })
        // A speck of light running the path.
        const path = [
            [0, 22],
            [28, 30],
            [82, 54],
            [38, 72],
            [0, 84],
          ],
          leg = Math.min(3, Math.floor(t * 4)),
          f = t * 4 - leg
        dot(
          path[leg][0] + (path[leg + 1][0] - path[leg][0]) * f,
          path[leg][1] + (path[leg + 1][1] - path[leg][1]) * f,
          2,
          '#fff5a1',
        )
      }
    },
  }
}
export type Lens = ReturnType<typeof createLens>
