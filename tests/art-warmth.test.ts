// The pictures of the evening and of the things that are kept (src/art/evening.ts, src/art/keepsakes.ts), without a
// browser. The stand-in canvas below keeps the alpha and the last colour of every pixel, which is enough to ask where
// a picture is opaque, where its foot is, and whether a shadow stays on the cloth.
import test from 'node:test'
import assert from 'node:assert/strict'

interface Fake {
  width: number
  height: number
  a: Float32Array
  c: string[]
  getContext(): unknown
}
let calls: string[] = [],
  /** Every shape that was filled: the lanes of shade on the grass. */
  lanes: [number, number][][] = [],
  path: [number, number][] = []
function fakeCanvas(): Fake {
  let w = 0,
    h = 0
  const canvas = {
    a: new Float32Array(0),
    c: [] as string[],
    get width() {
      return w
    },
    set width(v: number) {
      w = v
      reset()
    },
    get height() {
      return h
    },
    set height(v: number) {
      h = v
      reset()
    },
    getContext: () => ctx,
  }
  const reset = () => {
    canvas.a = new Float32Array(w * h)
    canvas.c = new Array(w * h).fill('')
  }
  // The matrix of the pen: x' = a x + c y + e, y' = b x + d y + f.
  type M = [a: number, b: number, c: number, d: number, e: number, f: number]
  let at: M = [1, 0, 0, 1, 0, 0]
  const stack: { at: M; alpha: number; op: string }[] = [],
    by = (m: M) => {
      const [a, b, c, d, e, f] = at
      at = [
        a * m[0] + c * m[1],
        b * m[0] + d * m[1],
        a * m[2] + c * m[3],
        b * m[2] + d * m[3],
        a * m[4] + c * m[5] + e,
        b * m[4] + d * m[5] + f,
      ]
    }
  const dot = (x: number, y: number, alpha: number, c: string) => {
    if (x < 0 || y < 0 || x >= w || y >= h) return
    const i = y * w + x,
      was = canvas.a[i],
      s = alpha * ctx.globalAlpha,
      op = ctx.globalCompositeOperation
    if (op === 'lighter') canvas.a[i] = Math.min(1, was + s)
    else if (op === 'destination-out') canvas.a[i] = was * (1 - s)
    else if (op === 'destination-in' || op === 'source-in') canvas.a[i] = was * s
    else canvas.a[i] = s + was * (1 - s)
    if (s > 0 && !op.startsWith('destination')) canvas.c[i] = c
  }
  const ctx = {
    canvas,
    imageSmoothingEnabled: false,
    fillStyle: '' as unknown,
    globalAlpha: 1,
    globalCompositeOperation: 'source-over',
    save: () => void stack.push({ at: [...at], alpha: ctx.globalAlpha, op: ctx.globalCompositeOperation }),
    restore() {
      const s = stack.pop()
      assert.ok(s, 'every restore has its save')
      at = s.at
      ctx.globalAlpha = s.alpha
      ctx.globalCompositeOperation = s.op
    },
    setTransform: () => void (at = [1, 0, 0, 1, 0, 0]),
    translate: (x: number, y: number) => by([1, 0, 0, 1, x, y]),
    scale: (x: number, y: number) => by([x, 0, 0, y, 0, 0]),
    rotate: (r: number) => by([Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0]),
    clearRect() {
      canvas.a.fill(0)
    },
    fillRect(x: number, y: number, rw: number, rh: number) {
      calls.push(
        `f ${x} ${y} ${rw} ${rh} ${ctx.fillStyle} ${ctx.globalAlpha} ${ctx.globalCompositeOperation}`,
      )
      const c = String(ctx.fillStyle)
      for (let j = Math.round(y); j < Math.round(y + rh); j++)
        for (let i = Math.round(x); i < Math.round(x + rw); i++) dot(i + at[4], j + at[5], 1, c)
    },
    drawImage(src: Fake, x: number, y: number, dw = src.width, dh = src.height) {
      calls.push(
        `d ${src.width} ${src.height} ${x} ${y} ${dw} ${dh} ${ctx.globalAlpha} ${ctx.globalCompositeOperation}`,
      )
      for (const v of [x, y, dw, dh])
        assert.ok(Number.isFinite(v), 'a picture is never drawn at a place that is no number')
      const all = /-in$/.test(ctx.globalCompositeOperation)
      const seen = new Map<number, [number, string]>(),
        [a, b, c, d, e, f] = at,
        det = a * d - b * c
      // The middle of every pixel of the canvas, looked up in the picture.
      for (let Y = 0; Y < h; Y++)
        for (let X = 0; X < w; X++) {
          const px = X + 0.5 - e,
            py = Y + 0.5 - f,
            u = Math.floor((((d * px - c * py) / det - x) * src.width) / dw + 1e-9),
            v = Math.floor((((a * py - b * px) / det - y) * src.height) / dh + 1e-9)
          if (u < 0 || v < 0 || u >= src.width || v >= src.height) continue
          const from = v * src.width + u
          seen.set(Y * w + X, [src.a[from], src.c[from]])
        }
      if (all)
        for (let i = 0; i < w * h; i++)
          dot(i % w, Math.floor(i / w), seen.get(i)?.[0] ?? 0, seen.get(i)?.[1] ?? '')
      else for (const [i, [alpha, c]] of seen) if (alpha > 0) dot(i % w, Math.floor(i / w), alpha, c)
    },
    beginPath: () => void (path = []),
    rect() {},
    clip() {},
    moveTo: (x: number, y: number) => void path.push([x, y]),
    lineTo: (x: number, y: number) => void path.push([x, y]),
    closePath() {},
    fill: () => void lanes.push(path),
    createRadialGradient: () => ({ addColorStop() {} }),
    createLinearGradient: () => ({ addColorStop() {} }),
  }
  return canvas
}
;(globalThis as { document?: unknown }).document = { createElement: () => fakeCanvas() }

// A picture must come out the same on every screen, at any time: no dice and no clock but the caller's.
const never = (what: string) => () => {
  throw new Error(`${what} has no place in a picture`)
}
Math.random = never('Math.random')
/** Runs `paint` with the clocks of the machine stopped. The test runner needs them again afterwards. */
function untimed<T>(paint: () => T): T {
  const date = Date.now,
    perf = performance.now
  Date.now = never('Date.now')
  performance.now = never('performance.now')
  try {
    return paint()
  } finally {
    Date.now = date
    performance.now = perf
  }
}

const E = await import('../src/art/evening')
const K = await import('../src/art/keepsakes')
const { looseArt } = await import('../src/art/loose')
const { stamp, stampPosed } = await import('../src/scenery')
const { BARREL_WATER } = await import('../src/play/homestead')
const { LAMP, SHEET, SHEET_D, HEM_GIVES, castOn } = await import('../src/play/shadowplay')
const { sheet } = await import('../src/art/pixel')

const fake = (c: HTMLCanvasElement) => c as unknown as Fake
/** The box round everything opaque in a picture. */
function bounds(c: HTMLCanvasElement, over = 0.05) {
  const { width, height, a } = fake(c),
    b = { left: Infinity, right: -1, top: Infinity, bottom: -1, n: 0 }
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (a[y * width + x] > over) {
        b.left = Math.min(b.left, x)
        b.right = Math.max(b.right, x)
        b.top = Math.min(b.top, y)
        b.bottom = Math.max(b.bottom, y)
        b.n++
      }
  return b
}
/** A body for the light: a solid block. */
function block(w: number, h: number) {
  const ctx = sheet(w, h)
  ctx.fillStyle = '#123456'
  ctx.fillRect(0, 0, w, h)
  return ctx.canvas
}
const pixels = (c: HTMLCanvasElement) => [...fake(c).a].join() + fake(c).c.join()

const pictures: [string, () => HTMLCanvasElement, number, number][] = [
  ['the sheet', () => E.sheetArt(2), E.SHEET_W, E.SHEET_H],
  ['the wet sheet', () => E.sheetArt(0, true), E.SHEET_W, E.SHEET_H],
  ['the cloth', () => E.clothArt(-3), E.SHEET_W, E.SHEET_H],
  ['the lit sheet', () => E.litSheetArt(1), E.SHEET_W, E.SHEET_H],
  ['the lamp', () => E.lampArt(false), E.LAMP_W, E.LAMP_H],
  ['the lit lamp', () => E.lampArt(true, 2), E.LAMP_W, E.LAMP_H],
  ['a shut cone', () => K.coneArt(0), K.KEEP, K.KEEP],
  ['a half open cone', () => K.coneArt(1), K.KEEP, K.KEEP],
  ['an open cone', () => K.coneArt(2), K.KEEP, K.KEEP],
  ['the boat', () => K.boatArt(1), K.KEEP, K.KEEP],
  ['a print', () => K.printArt('web', true), K.PRINT_W, K.PRINT_H],
  ['a boot print', () => K.printArt('boot', false), K.PRINT_W, K.PRINT_H],
  ['the barrel, back', () => K.barrelArt('back'), K.BARREL_W, K.BARREL_H],
  ['the barrel, front', () => K.barrelArt('front', false), K.BARREL_W, K.BARREL_H],
  ...K.WARM_SKETCHES.map((id): [string, () => HTMLCanvasElement, number, number] => [
    id,
    () => K.warmSketch(id),
    K.PAGE,
    K.PAGE,
  ]),
]

test('every picture has the size it says, something in it, and is painted once', () => {
  const seen = new Set<HTMLCanvasElement>()
  for (const [name, make, w, h] of pictures) {
    const art = untimed(make)
    assert.deepEqual([art.width, art.height], [w, h], name)
    assert.ok(bounds(art).n > 12, `${name} is not empty`)
    calls = []
    assert.equal(make(), art, `${name} is kept`)
    assert.equal(calls.length, 0, `${name} costs nothing the second time`)
    assert.ok(!seen.has(art), `${name} is a picture of its own`)
    seen.add(art)
  }
})

test('the sheet hangs over its foot, as large as the cloth the shadows are worked out for', () => {
  for (const wet of [false, true]) {
    const cloth = bounds(E.clothArt(0, wet))
    assert.equal(cloth.right - cloth.left + 1, E.CLOTH_W)
    assert.equal(cloth.left, E.SHEET_FOOT.x - E.CLOTH_W / 2)
    assert.ok(E.SHEET_FOOT.y - cloth.bottom <= 1, 'the hem brushes the grass')
    assert.ok(E.SHEET_FOOT.y - cloth.top >= E.CLOTH_H - 2, 'and the top is up at the line')
    const all = bounds(E.sheetArt(0, wet))
    assert.ok(
      all.left > 0 && all.right < E.SHEET_W - 1 && all.top > 0 && all.bottom < E.SHEET_H,
      'nothing is cut off',
    )
  }
})

test('wind swings the hem and leaves the pegs where they are, and a wet sheet hardly swings', () => {
  const hem = (c: HTMLCanvasElement, up: number) => {
    const f = fake(c),
      y = E.SHEET_FOOT.y - up
    let x = 0
    while (!f.a[y * f.width + x]) x++
    return x
  }
  const still = E.clothArt(0),
    east = E.clothArt(5),
    west = E.clothArt(-5)
  assert.equal(hem(east, 3) - hem(still, 3), 5)
  assert.equal(hem(west, 3) - hem(still, 3), -5)
  assert.equal(hem(east, 42), hem(still, 42))
  assert.equal(E.swayStep(99, false), E.SWAY_MOST)
  assert.equal(E.swayStep(-99, true), -E.SWAY_WET)
  assert.ok(E.SWAY_WET < E.SWAY_MOST / 2)
  // Whole steps only, so a whole evening of wind needs a handful of pictures. A sway that is no number hangs straight.
  assert.equal(E.sheetArt(1.4), E.sheetArt(0.6))
  assert.equal(E.sheetArt(NaN), E.sheetArt(-0.2))
  const all = new Set<HTMLCanvasElement>()
  for (let s = -20; s <= 20; s += 0.1) all.add(E.sheetArt(s)).add(E.sheetArt(s, true))
  assert.equal(all.size, 2 * E.SWAY_MOST + 1 + 2 * E.SWAY_WET + 1)
})

test('a wind across the line brings the hem down the picture toward us, or lifts it away, and the pegs stay', () => {
  const base = bounds(E.sheetArt(0)),
    row = (c: HTMLCanvasElement) => {
      // The lowest row of cloth under the middle of the line.
      const f = fake(c)
      let y = f.height - 1
      while (!f.a[y * f.width + E.SHEET_FOOT.x]) y--
      return y
    }
  assert.equal(row(E.sheetArt(0, false, 10)) - row(E.sheetArt(0)), 10)
  assert.equal(row(E.sheetArt(0, false, -10)) - row(E.sheetArt(0)), -10)
  const far = bounds(E.sheetArt(0, false, 99))
  assert.equal(far.top, base.top)
  assert.ok(far.bottom < E.SHEET_H - 1, 'the furthest it blows is still in the picture')
  assert.equal(E.sheetArt(0, false, 99), E.sheetArt(0, false, E.OUT_MOST))
  assert.equal(E.sheetArt(0, false, -99), E.sheetArt(0, false, -E.BACK_MOST))
  assert.equal(E.sheetArt(0, false, NaN), E.sheetArt(0))
})

test('the lamp stands on its foot and burns only when it is lit', () => {
  const colours = (c: HTMLCanvasElement) => new Set(fake(c).c)
  assert.ok(colours(E.lampArt(true)).has('#fff6cf'))
  assert.ok(!colours(E.lampArt(false)).has('#fff6cf'))
  assert.equal(E.lampArt(false, 2), E.lampArt(false, 0), 'an unlit lamp has no flame to move')
  assert.equal(new Set([0, 1, 2, 3, 4, 5].map((f) => E.lampArt(true, f))).size, 3)
  assert.equal(E.lampArt(true, NaN), E.lampArt(true, 0))
  // The flame is at the height the shadows are worked out from.
  const f = fake(E.lampArt(true)),
    y = E.LAMP_FOOT.y - E.FLAME_Z
  assert.equal(f.c[y * f.width + E.LAMP_FOOT.x], '#fff6cf')
})

test('a shadow is as many times larger as the lamp is nearer, and stands where similar triangles put it', () => {
  const at = { x: 100, y: 40 },
    lamp = { x: 100, y: 100 },
    art = block(20, 30),
    of = (x: number, y: number, more = {}) => E.shadeOf({ art, x, y, ...more }, lamp, at)
  const near = of(110, 40)!
  assert.deepEqual(
    [near.k, near.x, near.foot, near.tall],
    [1, 10, 0, 30],
    'at the cloth: its own size, its foot on the ground',
  )
  const half = of(110, 70)!
  assert.deepEqual([half.k, half.x, half.foot, half.tall], [2, 20, -10, 60])
  assert.equal(half.foot + half.tall, 10 + (30 - 10) * 2, 'its top is where the light past its head falls')
  assert.equal(of(100, 90)!.k, 6)
  assert.deepEqual(of(100, 55, { ground: 70 })!.foot, 20, 'one that hops is off the ground')
  assert.equal(of(100, 70, { scale: 0.5 })!.tall, 30)
  assert.equal(of(100, 101), null, 'nobody behind the lamp')
  assert.equal(of(100, 39), null, 'nobody behind the sheet')
  assert.equal(of(100, 95), null, 'nobody on top of the lamp')
  assert.equal(of(NaN, 70), null)
  assert.equal(of(100, NaN), null)
})

test('the pictures stand on the numbers of the shadow rules, and a mob throws the shadow those rules give', () => {
  assert.deepEqual([E.CLOTH_W, E.CLOTH_H, E.FLAME_Z, E.LAMP_AWAY], [SHEET.w, SHEET.h, LAMP.z, SHEET_D])
  assert.equal(E.SWAY_MOST, HEM_GIVES)
  assert.equal(K.BARREL_FOOT.y - K.BARREL_WATER.y, BARREL_WATER)
  const art = block(20, 30)
  for (const [x, d, z] of [
    [0, 60, 0],
    [7, 41, 3],
    [-5, 23, 12],
    [2, 6, 0],
    [0, 5.9, 0],
    [0, 60.1, 0],
  ]) {
    const s = E.shadeOf(
        { art, x: LAMP.x + x, y: LAMP.y - d - z, ground: LAMP.y - d, scale: 0.8 },
        LAMP,
        SHEET,
      ),
      c = castOn({ x: LAMP.x + x, y: LAMP.y - d, z, h: 24, w: 40 })
    if (!s || !c) assert.equal(s, c, `both or neither at ${d}`)
    else
      for (const [a, b] of [
        [s.k, c.k],
        [s.x + SHEET.x, c.x],
        [s.foot, c.foot],
      ])
        assert.ok(Math.abs(a - b) < 1e-9, `${a} ${b}`)
  }
})

test('the cloth is lit by the cosine cubed, and an edge is as soft as the flame is wide', () => {
  assert.equal(E.clothLight(0), 1)
  assert.ok(Math.abs(E.clothLight(60) - 0.3536) < 1e-4)
  assert.ok(Math.abs(E.clothLight(28) - 0.7443) < 1e-3)
  assert.equal(E.softEdge(1), 0)
  assert.equal(E.softEdge(2), 3)
  assert.equal(E.softEdge(6), 15)
})

test('a shadow has the size it was given, stays on the cloth, and is soft only away from it', () => {
  const art = block(10, 20),
    shade = (more = {}): Parameters<typeof E.shadesArt>[0][number] => ({
      art,
      x: 0,
      foot: 2,
      tall: 20,
      k: 1,
      ...more,
    })
  const near = bounds(E.shadesArt([shade()]))
  assert.deepEqual([near.right - near.left + 1, near.bottom - near.top + 1], [10, 20])
  assert.equal(near.bottom, E.SHEET_FOOT.y - 2)
  const full = (c: HTMLCanvasElement) => [...fake(c).a].filter((v) => v > 0.99).length,
    part = (c: HTMLCanvasElement) => [...fake(c).a].filter((v) => v > 0.01 && v < 0.99).length
  assert.equal(part(E.shadesArt([shade()])), 0, 'a sharp edge at the cloth')
  const soft = E.shadesArt([shade({ k: 3 })])
  assert.ok(part(soft) > 60 && full(soft) > 20, 'a soft edge round a dark middle')
  assert.equal(part(E.shadesArt([shade({ k: 3, soft: 0 })])), 0, 'unless the caller says how soft')
  // Two that overlap are no darker than one, and count once.
  assert.equal(full(E.shadesArt([shade(), shade()])), 200)
  assert.equal(full(E.shadesArt([shade(), shade({ x: 5 })])), 300)
  // A giant is cut to the cloth, wherever the wind has it.
  for (const [sway, wet] of [
    [0, false],
    [6, false],
    [-6, false],
    [0, true],
  ] as const) {
    const giant = fake(E.shadesArt([shade({ x: 3, foot: -50, tall: 200, k: 6 })], sway, wet)),
      cloth = fake(E.clothArt(sway, wet))
    let out = 0,
      on = 0
    giant.a.forEach((v, i) => {
      if (v > 0.01) cloth.a[i] ? on++ : out++
    })
    assert.equal(out, 0, 'no shadow in the air beside the sheet')
    assert.ok(on > 1500)
  }
  assert.equal(bounds(E.shadesArt([])).n, 0)
  assert.equal(bounds(E.shadesArt([shade({ x: 400 })])).n, 0)
})

test('a body that faces the other way throws the other shadow', () => {
  const ctx = sheet(10, 20)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, 3, 20)
  const plain = bounds(E.shadesArt([{ art: ctx.canvas, x: 0, foot: 2, tall: 20, k: 1 }])),
    flipped = bounds(E.shadesArt([{ art: ctx.canvas, x: 0, foot: 2, tall: 20, k: 1, flip: true }]))
  assert.equal(flipped.left - plain.left, 7)
})

test('the evening only reads: twice is the same picture, by day there is none, and whoever stands in front stays there', () => {
  const at = { x: 60, y: 70 },
    lamp = { x: 60, y: 130 },
    scene = {
      sheet: at,
      lamp,
      dark: 1,
      sway: 2,
      flame: 1,
      bodies: [
        { art: block(16, 24), x: 70, y: 90 },
        { art: block(12, 12), x: 40, y: 106, ground: 110, flip: true, scale: 0.5 },
        { art: block(20, 20), x: 55, y: 100, scale: 0.77, pad: 4, pose: { sy: 0.8, rot: 0.1, dx: 1 } },
        { art: looseArt('cone', 0), x: 66, y: 95, ground: 98, turn: Math.PI / 2 },
      ],
    }
  const paint = (s: Parameters<typeof E.paintEvening>[1]) => {
    const ctx = sheet(140, 180)
    calls = []
    untimed(() => E.paintEvening(ctx, s))
    assert.equal(ctx.globalAlpha, 1, 'the pen is given back as it was')
    assert.equal(ctx.globalCompositeOperation, 'source-over')
    return { art: ctx.canvas, calls: calls.length }
  }
  const before = JSON.stringify({ ...scene, bodies: scene.bodies.map((b) => ({ ...b, art: 0 })) })
  const first = paint(scene),
    second = paint(scene)
  assert.equal(pixels(first.art), pixels(second.art))
  assert.equal(JSON.stringify({ ...scene, bodies: scene.bodies.map((b) => ({ ...b, art: 0 })) }), before)
  assert.ok(second.calls < 60, `a frame of the evening is ${second.calls} image calls`)
  for (const dark of [0, 0.05, NaN]) assert.equal(paint({ ...scene, dark }).calls, 0)
  // Where a body stands before the cloth, the bright cloth is not painted over it.
  const only = { ...scene, bodies: [{ art: block(16, 24), x: 60, y: 71 }] },
    a = fake(paint(only).art),
    b = fake(paint({ ...only, bodies: [] }).art),
    i = (71 - 12) * 140 + 60
  assert.notEqual(a.c[i], b.c[i])
})

test('a cone opens as the air dries: each is wider than the one before, and half open is the cone we had', () => {
  const wide = ([0, 1, 2] as const).map((o) => {
    const b = bounds(K.coneArt(o))
    assert.ok(Math.abs((b.left + b.right) / 2 - K.KEEP_MID) <= 0.5, 'its middle is in the middle')
    assert.ok(
      b.top > 0 && b.bottom < K.KEEP - 1 && b.left > 0 && b.right < K.KEEP - 1,
      'its edge is not cut off',
    )
    return b.right - b.left + 1
  })
  assert.ok(wide[0] < wide[1] && wide[1] < wide[2], wide.join())
  assert.equal(K.coneArt(1), looseArt('cone', 0))
})

test('prints and drag marks lie between the two places, and never on nothing', () => {
  const ctx = sheet(100, 60)
  K.drawPrints(ctx, 'web', { x: 20, y: 30 }, { x: 20, y: 30 })
  K.drawDrag(ctx, { x: 20, y: 30 }, { x: 20, y: 30 })
  assert.equal(bounds(ctx.canvas).n, 0)
  K.drawDrag(ctx, { x: 20, y: 30 }, { x: 70, y: 34 }, 5)
  const b = bounds(ctx.canvas)
  assert.ok(b.left === 20 && b.right === 70 && b.top >= 26 && b.bottom <= 38, JSON.stringify(b))
  calls = []
  K.drawPrints(ctx, 'web', { x: 10, y: 30 }, { x: 82, y: 30 }, 9)
  assert.equal(
    calls.filter((c) => c.startsWith('d ')).length,
    9,
    'one print for every step, both ends included',
  )
  assert.equal(ctx.globalAlpha, 1)
  calls = []
  K.drawPrints(ctx, 'boot', { x: NaN, y: 0 }, { x: 5, y: 5 })
  assert.equal(calls.length, 0)
})

test('the barrel hides what sits in it below the rim and leaves the water in view', () => {
  const back = fake(K.barrelArt('back')),
    front = fake(K.barrelArt('front')),
    at = (c: Fake, x: number, y: number) => c.a[y * c.width + x]
  assert.equal(at(back, K.BARREL_WATER.x, K.BARREL_WATER.y), 1)
  assert.equal(at(front, K.BARREL_WATER.x, K.BARREL_WATER.y), 0)
  for (let y = 12; y <= K.BARREL_FOOT.y; y++) assert.equal(at(front, K.BARREL_FOOT.x, y), 1, `staves at ${y}`)
  assert.notEqual(pixels(K.barrelArt('back', true)), pixels(K.barrelArt('back', false)))
})

test('there is a sketch for each day of warmth that had none, and no two look the same', () => {
  assert.equal(new Set(K.WARM_SKETCHES.map((id) => pixels(K.warmSketch(id)))).size, K.WARM_SKETCHES.length)
  assert.ok(K.isWarmSketch('first-giant'))
  assert.ok(!K.isWarmSketch('first-friend') && !K.isWarmSketch('toString'))
})

test('the light lies on a body exactly where the valley has drawn it, however it holds itself', () => {
  const art = block(20, 21),
    lamp = { x: 60, y: 90 },
    set = (c: HTMLCanvasElement, colour?: string) =>
      fake(c)
        .c.map((q, i) => (colour ? q === colour : fake(c).a[i] > 0))
        .flatMap((on, i) => (on ? [i] : []))
  // Aside of the lamp, whose own picture and glow would lie over them here.
  const cast: Parameters<typeof E.shadeOf>[0][] = [
    { art, x: 105, y: 60 },
    { art, x: 105.4, y: 57.7, ground: 60, scale: 0.77, pad: 6, flip: true },
    { art, x: 105, y: 60, scale: 0.77, pad: 6, pose: { sy: 0.62, rot: 0.13, dx: 2 } },
  ]
  for (const b of cast) {
    const valley = sheet(140, 120),
      evening = sheet(140, 120),
      drawn = { scale: 1, ...b }
    if (b.pose) stampPosed(valley, drawn, b.pose)
    else stamp(valley, drawn)
    E.paintEvening(evening, { sheet: { x: 60, y: 30 }, lamp, dark: 1, bodies: [b] })
    const lit = set(evening.canvas, '#ffcf94')
    assert.ok(lit.length > 60)
    assert.deepEqual(lit, set(valley.canvas))
  }
})

test('one who sits throws a lower shadow than one who stands, and a thing that lies on its side a wide one', () => {
  const size = (more: object) => {
    const b = bounds(E.shadesArt([{ art: block(10, 20), x: 0, foot: 2, tall: 20, k: 1, ...more }]))
    return [b.right - b.left + 1, b.bottom - b.top + 1, b.bottom]
  }
  const foot = E.SHEET_FOOT.y - 2
  assert.deepEqual(size({}), [10, 20, foot])
  assert.deepEqual(size({ pose: { sy: 0.5, rot: 0, dx: 0 } }), [10, 10, foot])
  assert.deepEqual(size({ turn: Math.PI / 2 }), [20, 10, foot - 5], 'about its middle')
})

test('the grass behind a body is dark from its feet on, and light goes under what is up in the air', () => {
  const lamp = { x: 104, y: 104 },
    laneOf = (b: Parameters<typeof E.shadeOf>[0]) => {
      lanes = []
      E.paintEvening(sheet(240, 200), { sheet: { x: 104, y: 44 }, lamp, dark: 1, bodies: [b] })
      // The last lane is that of the sheet. In the floor picture the lamp is at (104, 104) too.
      return lanes.slice(0, -1).map((q) => q.map(([, y]) => Math.round(lamp.y - y)))
    }
  const stands = laneOf({ art: block(10, 30), x: 104, y: 84 })
  assert.deepEqual(stands[0], [20, 156, 156, 20])
  // Half as high as the flame, its shadow ends twice as far off as it stands. Similar triangles again.
  assert.deepEqual(laneOf({ art: block(10, 5), x: 104, y: 84 })[0], [20, 40, 40, 20])
  // 5 up in the air the light that passes under it reaches the grass at twice the way.
  assert.deepEqual(laneOf({ art: block(10, 30), x: 104, y: 79, ground: 84 })[0], [40, 156, 156, 40])
  assert.equal(
    laneOf({ art: block(10, 30), x: 104, y: 70, ground: 84 }).length,
    0,
    'all of it is over the flame',
  )
})

test('numbers that are no numbers put nothing wrong on the picture, and a thin cloth lets through what is behind it', () => {
  const at = { x: 60, y: 70 },
    e = { sheet: at, lamp: { x: 60, y: 130 }, dark: 1, bodies: [] },
    cloth = (more: object) => {
      const ctx = sheet(120, 150)
      E.paintEvening(ctx, { ...e, ...more })
      assert.ok(fake(ctx.canvas).a.every((v) => v >= 0 && v <= 1))
      return ctx.canvas
    },
    plain = pixels(cloth({}))
  for (const more of [{ burn: NaN }, { cloth: NaN }, { flame: NaN }, { sway: NaN }, { cloth: 7 }])
    assert.equal(pixels(cloth(more)), plain, JSON.stringify(more))
  // How solid the lit cloth goes on: 0.96 of what it is, as the flame burns still.
  const solid = (more: object) => {
    calls = []
    cloth(more)
    return +calls.find((c) => c.startsWith('d 92 72 14 16 '))!.split(' ')[7]
  }
  assert.equal(solid({}), 0.96)
  assert.ok(Math.abs(solid({ cloth: 0.35 }) - 0.336) < 1e-9)
  const art = block(8, 8)
  for (const b of [
    { art, x: NaN, y: 90 },
    { art, x: 60, y: NaN },
    { art, x: 60, y: 90, ground: NaN },
    { art, x: 1e9, y: 90 },
  ])
    assert.doesNotThrow(() => E.shadesArt([E.shadeOf(b, e.lamp, at)].filter((s) => !!s)))
  assert.equal(bounds(E.shadesArt([{ art, x: NaN, foot: 0, tall: 20, k: 1 }])).n, 0)
  assert.equal(bounds(E.shadesArt([{ art, x: 0, foot: 0, tall: NaN, k: 1 }])).n, 0)
})

test('a print is a hole whichever way the foot went: its far edge is dark and its near edge catches the light', () => {
  for (const foot of ['web', 'boot'] as const)
    for (const left of [false, true])
      for (const way of [0, 1, 2, 3]) {
        const c = fake(K.printArt(foot, left, way)),
          row = (y: number) => c.c.slice(y * c.width, (y + 1) * c.width).filter(Boolean),
          b = bounds(c as unknown as HTMLCanvasElement)
        assert.deepEqual([...new Set(row(b.top))], ['#8a6a42'], `${foot} ${way}`)
        assert.deepEqual([...new Set(row(b.bottom))], ['#f8e9bf'], `${foot} ${way}`)
      }
  // The toes point the way it goes: three separate marks at the front.
  const gaps = (way: number, line: (c: Fake, i: number) => string) => {
    const c = fake(K.printArt('web', false, way))
    return Array.from({ length: 9 }, (_, i) => (line(c, i) === '' || line(c, i) === '#f8e9bf' ? ' ' : '#'))
      .join('')
      .trim()
  }
  assert.equal(
    gaps(0, (c, i) => c.c[2 * 9 + i]),
    '#  #  #',
  )
  assert.equal(
    gaps(2, (c, i) => c.c[6 * 9 + i]),
    '#  #  #',
  )
  assert.equal(
    gaps(1, (c, i) => c.c[i * 9 + 6]),
    '#  #  #',
  )
  assert.equal(
    gaps(3, (c, i) => c.c[i * 9 + 2]),
    '#  #  #',
  )
})
