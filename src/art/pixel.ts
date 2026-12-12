// Pixel tools. All paths are rasterised at the world's native resolution.
export function rng(seed: number) {
  let n = seed | 0
  return (max = 1) => {
    n ^= n << 13
    n ^= n >>> 17
    n ^= n << 5
    return ((n >>> 0) / 4294967296) * max
  }
}
export function sheet(w: number, h: number) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  return ctx
}
export type Ctx = CanvasRenderingContext2D
export function painter(ctx: Ctx) {
  function box(x: number, y: number, w: number, h: number, c: string) {
    if (ctx.fillStyle !== c) ctx.fillStyle = c
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }
  function oval(x: number, y: number, w: number, h: number, c: string) {
    h = Math.round(h)
    for (let j = -h; j <= h; j++) {
      const span = Math.round(w * Math.sqrt(1 - (j / (h + 0.3)) ** 2))
      box(x - span, y + j, 1 + 2 * span, 1, c)
    }
  }
  function line(x: number, y: number, x2: number, y2: number, c: string, t = 1) {
    const n = Math.max(1, Math.ceil(Math.max(Math.abs(x2 - x), Math.abs(y2 - y))))
    for (let i = 0; i <= n; i++) box(x + ((x2 - x) * i) / n, y + ((y2 - y) * i) / n, t, t, c)
  }
  function shape(c: string, ...points: number[]) {
    let min = Infinity,
      max = -Infinity
    for (let i = 1; i < points.length; i += 2) {
      min = Math.min(min, points[i])
      max = Math.max(max, points[i])
    }
    for (let y = Math.round(min); y <= max; y++) {
      const hits: number[] = []
      for (let i = 0; i < points.length; i += 2) {
        const n = (i + 2) % points.length,
          a = points[i + 1],
          b = points[n + 1]
        if ((a <= y && y < b) || (b <= y && y < a))
          hits.push(Math.round(points[i] + ((points[n] - points[i]) * (y - a)) / (b - a)))
      }
      hits.sort((a, b) => a - b)
      for (let i = 0; i < hits.length; i += 2) box(hits[i], y, hits[i + 1] - hits[i] + 1, 1, c)
    }
  }
  return { box, oval, line, shape }
}
