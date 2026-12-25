/**
 * The engine that all kin share: feet, face, shadow, water, canvas and the words of the old game. Each test here was
 * written after something had been broken on purpose and nobody had noticed.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FAMILIES, STAGES, calmSense, intentOf, kinPixels, kinSize, newKin, newTurns, onKin, ownOf, paintKin, paintKins, regrow, senseOf, stepKin, stillKin, stillPixels, stillReady, type Intent, type Kin, type KinId, type KinSense, type Pixels, type Stage } from '../src/kin/index'
import { aimFrame, frame, setFrame } from '../src/kin/body'
import { eyes, type EyeSpec } from '../src/kin/faces'
import { joint } from '../src/kin/math'
import { Paper } from '../src/kin/paper'
import type { Quad } from '../src/kin/plans/quad'
import { Palette } from '../src/kin/palette'
import { valleyWorld } from '../src/kin/sense-valley'
import { skyAt } from '../src/living/almanac'

// A page without a page: just enough of a canvas to see which pixels are on it.
class Img {
  constructor(readonly data: Uint8ClampedArray, readonly width: number, readonly height: number) {}
}
class Sheet {
  px: Uint32Array
  constructor(readonly width: number, readonly height: number) {
    this.px = new Uint32Array(width * height)
  }
  getContext() {
    const { px, width, height } = this
    return {
      clearRect: () => px.fill(0),
      putImageData(im: Img, dx: number, dy: number, x = 0, y = 0, w = im.width, h = im.height) {
        const from = new Uint32Array(im.data.buffer, im.data.byteOffset, im.width * im.height)
        for (let j = Math.max(0, y); j < Math.min(im.height, y + h); j++)
          for (let i = Math.max(0, x); i < Math.min(im.width, x + w); i++) if (i + dx < width && j + dy < height) px[(j + dy) * width + i + dx] = from[j * im.width + i]
      },
    }
  }
}
Object.assign(globalThis, { ImageData: Img, OffscreenCanvas: Sheet })
const on = (c: unknown) => (c as Sheet).px

const ids = Object.keys(FAMILIES) as KinId[]
const H = Math.PI / 2
const night = calmSense({ sun: { bearing: 0, height: -30, day: 0, lit: 0, beam: 0 }, hour: 0 })
const still: Intent = { x: 0, y: 0, vx: 0, vy: 0 }
const run = (k: Kin, n: number, q: Partial<Intent> = {}, s: KinSense = calmSense()) => {
  for (let i = 0; i < n; i++) stepKin(k, 1 / 60, { ...still, ...q }, s)
  return k
}
const make = (id: KinId, stage: Stage = 'young', q: Partial<Intent> = {}, s?: KinSense) => newKin(id, stage, 3, undefined, q, s)
const box = (p: { w: number; h: number; px: Uint32Array }) => {
  let x0 = p.w, y0 = p.h, x1 = 0, y1 = 0
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.px[y * p.w + x]) (x0 = Math.min(x0, x)), (x1 = Math.max(x1, x + 1)), (y0 = Math.min(y0, y)), (y1 = Math.max(y1, y + 1))
  return { x0, y0, x1, y1 }
}
const differ = (a: Uint32Array, b: Uint32Array) => {
  let n = 0
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++
  return n
}
/** What is painted only when something changed is what would be painted anew. */
const fresh = (k: Kin, what: string) => {
  const now = kinPixels(k).px.slice()
  assert.equal(differ(now, kinPixels(k, true).px), 0, what)
}
const count = (p: Uint32Array) => p.reduce((n, v) => n + (v ? 1 : 0), 0)

// ---------- the face ----------

test('every kin blinks, also when nothing else moves, and its picture shows it at once', () => {
  for (const id of ids) {
    const k = make(id, 'young', { facing: 0.8, still: true })
    run(k, 90, { facing: 0.8, still: true })
    k.blink = 0
    kinPixels(k)
    let shut = 0
    let changed = 0
    let last = kinPixels(k).px.slice()
    for (let i = 0; i < 600; i++) {
      run(k, 1, { facing: 0.8, still: true })
      const now = kinPixels(k).px
      if (differ(now, last)) {
        changed++
        last = now.slice()
        fresh(k, `${id}: an old face`)
      }
      if (k.blink > 0.02) shut++
    }
    assert.ok(shut >= 6 && shut < 60, `${id}: eyes shut in ${shut} of 600 steps`)
    assert.ok(changed >= 2, `${id}: ten seconds without a blink on the picture`)
  }
})

test('shut, glad, wonder, sleepy and shy are seen in the face and in the outline', () => {
  for (const id of ids) {
    const q = { facing: 0.8, still: true }
    const plain = run(make(id, 'young', q), 90, q)
    plain.blink = 0
    const a = kinPixels(plain, true).px.slice()
    for (const mood of ['shut', 'glad', 'wonder', 'sleepy', 'shy'] as const) {
      const k = run(make(id, 'young', q), 60, q)
      kinPixels(k)
      run(k, 60, { ...q, mood })
      k.blink = 0
      const now = kinPixels(k).px.slice()
      assert.ok(differ(now, a) > 6, `${id}: ${mood} looks as always`)
      fresh(k, `${id}: ${mood}`)
      if (mood !== 'wonder' && mood !== 'shy') continue
      let out = 0
      for (let i = 0; i < a.length; i++) if (!a[i] !== !now[i]) out++
      assert.ok(out >= 12, `${id}: ${mood} changes only ${out} pixels of its outline`)
    }
  }
})

test('to ask, to listen and to be proud each has an outline of its own', () => {
  for (const id of ids) {
    const shape = (act: Intent['act']) => {
      const q = { facing: 0.8, still: true, act }
      return kinPixels(run(make(id, 'young', q), 100, q), true).px.slice()
    }
    const all = (['stand', 'ask', 'listen', 'hold'] as const).map((act) => ({ act, px: shape(act) }))
    for (const a of all)
      for (const b of all) {
        if (a === b) continue
        let out = 0
        for (let i = 0; i < a.px.length; i++) if (!a.px[i] !== !b.px[i]) out++
        assert.ok(out >= 20, `${id}: ${a.act} and ${b.act} differ in ${out} pixels of the outline`)
      }
  }
})

test('head and eyes go to what it looks at, not away from it', () => {
  for (const id of ids)
    for (const side of [-1, 1]) {
      const q = { facing: H, gaze: { x: side * 70, y: 24, h: 14 } }
      const k = make(id, 'young', { facing: H })
      let first = 0
      for (let i = 0; i < 12; i++) {
        run(k, 1, q)
        assert.ok(k.gazeX !== -side, `${id}: its eyes go the other way`)
        if (k.gazeX === side) first++
      }
      assert.ok(first > 1, `${id}: its eyes go first, and the head comes after`)
      run(k, 54, q)
      const turned = k.head.yaw.x - k.yaw
      // Looking to us, a thing in the east lies at a smaller angle.
      assert.ok(turned * -side > 0.15, `${id}: the thing is ${side > 0 ? 'east' : 'west'}, its head turned by ${turned.toFixed(2)}`)
    }
})

test('the nearer eye is at least four pixels wide and two away from the edge of a head seen from the side', () => {
  for (const id of ids)
    for (const [stage, facing] of STAGES.flatMap((s) => [0, 0.3, Math.PI - 0.3, Math.PI].map((f) => [s, f] as const))) {
      const q = { facing, still: true }
      const k = run(make(id, stage, q), 80, q)
      k.blink = 0
      kinPixels(k, true)
      const seen = (k.o as { seen?: { x: number; y: number; w: number; h: number }[] }).seen
      assert.ok(seen && seen.length >= 1, `${id}: no eye is seen from the side`)
      assert.ok(Math.max(...seen.map((s) => s.w)) >= 4, `${id} ${stage} at ${facing.toFixed(1)}: an eye of ${seen.map((s) => s.w)} px`)
      const { paper } = k
      const e = seen[seen.length - 1]
      for (const x of [e.x - 2, e.x + e.w + 1]) assert.ok(paper!.on(x, e.y + (e.h >> 1)), `${id} ${stage} at ${facing.toFixed(1)}: its eye is on the edge of its face`)
    }
})

// ---------- the ground ----------

test('put somewhere else, it stands there on its feet at once', () => {
  for (const id of ids)
    for (const far of [18, 40, 300]) {
      const k = make(id, 'young', { facing: 0.6 })
      run(k, 60, { facing: 0.6 })
      const b0 = box(kinPixels(k, true))
      for (let i = 0; i < 20; i++) {
        run(k, 1, { facing: 0.6, x: far, y: far / 2 })
        const b = box(kinPixels(k))
        assert.ok(b.x1 - b.x0 <= b0.x1 - b0.x0 + 7 && b.y1 - b.y0 <= b0.y1 - b0.y0 + 6, `${id} moved ${far} px: ${b.x1 - b.x0} x ${b.y1 - b.y0} after ${i + 1} steps, it was ${b0.x1 - b0.x0} x ${b0.y1 - b0.y0}`)
      }
      for (const f of k.design.plan.feet(k)) if (!f.swing) assert.ok(Math.hypot(f.x - far, f.y - far / 2) < 34, `${id}: a foot stayed behind`)
    }
})

test('led along without a word about its speed, it walks and is not dragged', () => {
  for (const id of ids)
    for (const [dx, dy] of [[88, 0], [0, 88], [-60, 40]]) {
      const told = make(id, 'young')
      const led = make(id, 'young')
      let most = 0
      let least = 0
      for (let i = 1; i <= 150; i++) {
        const at = { x: (dx * i) / 60, y: (dy * i) / 60 }
        run(told, 1, { ...at, vx: dx, vy: dy })
        run(led, 1, at)
        if (i < 50) continue
        const a = box(kinPixels(told))
        const b = box(kinPixels(led))
        most = Math.max(most, b.x1 - b.x0)
        least = Math.max(least, a.x1 - a.x0)
      }
      assert.ok(Math.abs(led.vx - dx) < 1 && Math.abs(led.vy - dy) < 1, `${id}: thinks it goes ${led.vx}, ${led.vy}`)
      assert.ok(most <= least + 6, `${id}: ${most} px wide when it is led, ${least} when it is told`)
      run(led, 40, { x: dx * 2.5, y: dy * 2.5 })
      assert.equal(led.speed, 0, `${id}: it has stopped`)
    }
})

test('its legs do not become poles on the way up and down the screen', () => {
  for (const id of ids)
    for (const stage of ['young', 'grown'] as const)
      for (const a of [H, -H])
        for (const v of [60, 160]) {
          const k = make(id, stage, { facing: a })
          const stand = box(kinPixels(run(k, 60, { facing: a }), true))
          let low = 0
          for (let i = 0; i < 110; i++) {
            run(k, 1, { y: (Math.sin(a) * v * i) / 60, vy: Math.sin(a) * v })
            if (i > 40 && !k.air) low = Math.max(low, box(kinPixels(k)).y1 - stand.y1)
          }
          // The frog leaps with its whole legs: that is its way.
          assert.ok(low <= (id === 'dew' ? 14 : stage === 'grown' ? 10 : 8), `${id} ${stage} at ${v}: ${low} px below where it stands`)
        }
})

test('it comes down from a leap with its weight', () => {
  for (const id of ids) {
    const k = make(id, 'young')
    run(k, 30)
    let low = 0
    for (let i = 0; i < 60; i++) {
      const t = i / 60
      const z = Math.max(0, 150 * t - 294.3 * t * t)
      run(k, 1, { z, vz: z ? 150 - 588.6 * t : 0 })
      if (i > 10 && !z) low = Math.min(low, k.squash.x)
    }
    assert.ok(low < -0.03, `${id}: it lands like a board (${low.toFixed(3)})`)
    assert.ok(Math.abs(run(k, 60).squash.x) < 0.02, `${id}: and stands up again`)
  }
})

// ---------- shadow ----------

const middle = (p: NonNullable<Pixels['shadow']>) => {
  let x = 0, y = 0, n = 0
  for (let j = 0; j < p.h; j++) for (let i = 0; i < p.w; i++) if (p.px[j * p.w + i]) (x += i - p.ox), (y += j - p.oy), n++
  return { x: x / n, y: y / n, n }
}

test('its shadow falls away from the Sun, longer when the Sun is low, and is gone at night', () => {
  for (const id of ids) {
    const at = (bearing: number, height: number) => middle(kinPixels(run(make(id, 'young', { facing: 0.8 }), 2, { facing: 0.8 }, calmSense({ sun: { bearing, height, lit: 1 } })), true).shadow!)
    const west = at(270, 30), east = at(90, 30), south = at(180, 30), low = at(270, 20)
    assert.ok(west.x > east.x + 10, `${id}: Sun in the west, shadow at ${west.x.toFixed(0)}; in the east ${east.x.toFixed(0)}`)
    assert.ok(south.y < -6, `${id}: Sun in the south, shadow at ${south.y.toFixed(0)}`)
    assert.ok(low.x > west.x + 2 && low.n > west.n, `${id}: lower Sun, longer shadow`)
    const none = middle(kinPixels(run(make(id), 2, {}, night), true).shadow!)
    assert.ok(Math.abs(none.y) < 10 && none.n < west.n, `${id}: at night only what is right under it`)
  }
})

test('there is no dirt round a shadow: no thread and no small loose piece', () => {
  for (const id of ids)
    for (const stage of STAGES)
      for (let h = 0; h < 6; h++) {
        const facing = h * 1.05
        const k = run(make(id, stage, { facing }), 20, { facing })
        const { w, h: high, px } = kinPixels(k, true).shadow!
        const seen = new Uint8Array(w * high)
        for (let i = 0; i < w * high; i++) {
          if (!px[i] || seen[i]) continue
          const heap = [i]
          seen[i] = 1
          for (const j of heap) for (const n of [j % w ? j - 1 : -1, (j + 1) % w ? j + 1 : -1, j - w, j + w]) if (n >= 0 && n < w * high && px[n] && !seen[n]) (seen[n] = 1), heap.push(n)
          assert.ok(heap.length >= 24, `${id} ${stage} at ${facing.toFixed(1)}: a piece of ${heap.length} pixels`)
        }
      }
})

test('a flat piece, such as a sail, throws a whole shadow and not only its rim', () => {
  const pal = new Palette()
  const p = new Paper(pal)
  p.begin()
  p.part({ z: 0, ramp: pal.ramp('#111111', '#222222', '#333333', '#444444', '#555555', '#666666') })
  p.flat([-20, -44, 20, -44, 20, -4, -20, -4], 4, 0, 1)
  const w = 200
  const out = new Uint8Array(w * 160)
  const box = [w, 160, 0, 0]
  p.shadow(out, w, 160, 100, 80, 0.8, -0.8, 0, box)
  let rows = 0
  // Its corners are round and stand out by a pixel: from the second row on.
  for (let y = box[1] + 2; y < box[3] - 2; y++) {
    const row = out.subarray(y * w, y * w + w)
    const from = row.indexOf(1)
    const to = row.lastIndexOf(1)
    if (to - from > 30) rows++
    for (let x = from; x <= to; x++) assert.equal(row[x], 1, `a hole at ${x}, ${y}`)
  }
  assert.ok(rows > 12, `${rows} wide rows`)
})

test('in a leap a small patch stays on the ground right under it, and is smallest at the top', () => {
  for (const id of ids) {
    const at = (z: number) => {
      const k = run(make(id, 'young'), 4, { z, vz: 0 }, night)
      const s = kinPixels(k, true).shadow!
      const m = middle(s)
      assert.ok(Math.abs(m.x) < 6 && Math.abs(m.y) < 8, `${id} at ${z} px: its patch is at ${m.x.toFixed(0)}, ${m.y.toFixed(0)}`)
      return m.n
    }
    const [low, mid, top] = [at(12), at(26), at(44)]
    assert.ok(low > mid && mid > top && top > 24, `${id}: ${low}, ${mid}, ${top} pixels`)
  }
})

// ---------- water ----------

test('in the ford its feet are seen through water; in the deep it floats with its face out', () => {
  for (const id of ids)
    for (const stage of STAGES) {
      const s = (depth: number) => calmSense({ water: { depth } })
      const dry = run(make(id, stage, { facing: 0.8 }), 100, { facing: 0.8 })
      dry.blink = 0
      const a = kinPixels(dry, true).px.slice()
      const wade = (depth: number, q: Partial<Intent> = {}) => {
        const k = run(make(id, stage, { facing: 0.8 }, s(depth)), 100, { facing: 0.8, ...q }, s(depth))
        k.blink = 0
        const p = kinPixels(k, true)
        return { k, p, blue: p.px.reduce((n, v) => n + (v === 0xfff2f4c9 ? 1 : 0), 0) }
      }
      const ford = wade(0.1)
      assert.ok(ford.blue >= 4, `${id} ${stage}: no line where it goes into the water`)
      assert.ok(differ(ford.p.px, a) > 12 && ford.p.shadow === undefined)
      const deep = wade(1.4)
      assert.ok(deep.k.wade < 40, `${id} ${stage}: ${deep.k.wade} px of water over its feet`)
      const seen = (deep.k.o as { seen: { x: number; y: number; w: number; h: number }[] }).seen
      assert.ok(seen.length > 0)
      for (const e of seen) {
        // Its glint is as white as ever.
        const { paper } = deep.k
        const i = (e.y + 1 + paper!.oy) * paper!.w + e.x + 1 + paper!.ox
        assert.equal(deep.p.px[i], paper!.pal.words[paper!.col[i]], `${id} ${stage}: an eye is under water`)
      }
      // The deeper river is not drawn any deeper, and it dives if it is asked to.
      assert.equal(wade(0.95).k.wade, deep.k.wade)
      assert.ok(wade(1.4, { z: -6 }).k.wade > deep.k.wade + 5)
    }
})

test('a free pixel over the water is not seen through it', () => {
  const pal = new Palette()
  const r = pal.ramp('#111111', '#222222', '#333333', '#444444', '#555555', '#666666')
  const red = pal.color('#ff0000')
  const p = new Paper(pal)
  p.begin()
  p.part({ z: 0, ramp: r, after: (q) => {
    q.dot(20, -10, red, true)
    q.thread(24, -20, 0, 24, -14, 0, red)
  } })
  p.limb(0, -6, 0, 4, 0, -10, 0, 4)
  p.finish(true)
  const at = (x: number, y: number) => (y + p.oy) * p.w + x + p.ox
  assert.equal(p.col[at(20, -10)], red)
  assert.ok(p.depth[at(20, -10)] > -100)
  for (let y = -20; y <= -14; y++) assert.equal(p.col[at(24, y)], red)
})

// ---------- on the page ----------

test('what is on the canvas is the picture: no old pixels, no old light, the shadow whole', () => {
  for (const id of ids)
    for (const every of [1, 2, 0]) {
      const k = make(id, 'young', {}, night)
      const sun = calmSense()
      let x = 0
      for (let i = 0; i < 260; i++) {
        const v = i < 90 ? 90 : 0
        x += v / 60
        // It walks, turns away, shuts its eyes, and is glad.
        run(k, 1, { x, vx: v, facing: i < 90 ? 'free' : i < 130 ? -H : 0.8, mood: i > 190 ? 'shut' : 'open', act: i > 220 ? 'glad' : 'stand' }, i % 60 < 30 ? night : sun)
        const p = paintKin(k, every)
        const { px, glow, shadow } = p.pixels
        assert.equal(differ(on(p.image), px), 0, `${id}, step ${i}: the canvas is not the picture`)
        if (p.glow) assert.equal(differ(on(p.glow), glow!), 0, `${id}, step ${i}: light that is not its own`)
        else assert.equal(glow, undefined)
        if (p.shadow) assert.equal(count(on(p.shadow.image)), count(shadow!.px.subarray(0, shadow!.w * shadow!.h)), `${id}, step ${i}: its shadow`)
      }
    }
})

test('painted only now and then, it stays where its feet stood in between', () => {
  for (const id of ids) {
    const k = make(id, 'young')
    let x = 0
    let kept = 0
    let place = NaN
    let n = -1
    for (let i = 0; i < 90; i++) {
      x += 1.5
      run(k, 1, { x, vx: 90 })
      const p = paintKin(k, 2)
      const left = Math.round(k.x) - p.ox
      if (p.pixels.n === n) {
        kept++
        assert.equal(left, place, `${id}: the same picture was moved along`)
        assert.ok(Math.abs(Math.round(k.x) - (left + p.pixels.ox)) <= 3, 'and is never far behind')
      }
      place = left
      n = p.pixels.n
    }
    assert.ok(kept >= 40, `${id}: painted ${90 - kept} times in 90 steps`)
  }
})

test('a portrait keeps its light, is kept, and says where its feet are', () => {
  for (const id of ids)
    for (const stage of STAGES) {
      const p = stillPixels(id, stage)
      assert.ok(p.glow && count(p.glow) > 2, `${id} ${stage}: no light in its eyes`)
      for (let i = 0; i < p.px.length; i++) if (p.glow[i]) assert.equal(p.glow[i] & 0xffffff, p.px[i] & 0xffffff)
      const b = box(p)
      assert.ok(b.x0 <= 1 && b.y0 <= 1 && b.x1 >= p.w - 1 && b.y1 >= p.h - 1, `${id} ${stage}: cut close`)
      assert.ok(p.oy > p.h * 0.7 && p.oy <= p.h && p.h - p.oy < 14, `${id} ${stage}: ${p.h - p.oy} rows under its feet`)
    }
  const a = stillKin('volt', 'young')
  assert.equal(stillKin('volt', 'young'), a, 'asked again, the same picture')
  assert.notEqual(stillKin('volt', 'young', { face: 'glad' }), a)
  assert.equal(differ(on(a.image), a.pixels.px), 0)
  const big = stillKin('volt', 'young', { scale: 3 })
  assert.equal(big.image.width, a.image.width * 3)
  const s = calmSense({ humidity: 20, charge: 1 })
  assert.equal(stillKin('volt', 'young', { sense: s }), stillKin('volt', 'young', { sense: s }))
  assert.ok(differ(stillPixels('volt', 'young', { sense: s }).px, a.pixels.px) > 0, 'and other air is another picture')
})

test('it is touched where it is drawn, its name is over its head, and both ways of asking agree', () => {
  for (const id of ids)
    for (const stage of STAGES) {
      const k = run(make(id, stage, { facing: 0.8 }), 20, { facing: 0.8 })
      const p = kinPixels(k)
      const b = box(p)
      const top = b.y0 - p.oy
      const { name, h } = kinSize(id, stage)
      assert.ok(name < -h && name > -h - 12, `${id} ${stage}: its name is at ${name}`)
      const right = b.x1 - p.ox
      const row = Math.round(top / 2)
      let edge = 0
      for (let x = 0; x < right + 9; x++) if (onKin(p, x, row)) edge = x
      assert.ok(!onKin(p, edge + 4, row) && onKin(p, edge + 4, row, 5), 'a finger may miss by a little')
      const painted = paintKin(k)
      for (const [x, y] of [[0, row], [edge, row], [edge + 6, row], [0, top - 5]]) assert.equal(onKin(painted, x, y, 2), onKin(k, x, y, 2))
      // In the air it is up there, and not on the ground.
      run(k, 2, { facing: 0.8, z: 60, vz: 0 })
      paintKin(k)
      assert.ok(onKin(k, 0, row - 60, 3) && !onKin(k, 0, -4, 2), `${id} ${stage}: lifted`)
    }
})

// ---------- the clock ----------

test('when the child has slept, bodies have lived through the night as well', () => {
  const clock = { minute: 0, sim: 0 }
  const world = valleyWorld(7, clock)
  const place = { x: -100, y: 40 }
  let day = 150
  while (skyAt(day * 1440 + 780, 7).weather.cover > 0.3) day++
  for (const id of ids) {
    clock.minute = day * 1440 + 240
    const q = { ...place, facing: 0.8, still: true }
    const early = senseOf(world, place)
    const k = newKin(id, 'young', 3, undefined, q, early)
    run(k, 20, q, early)
    clock.minute = day * 1440 + 780
    const noon = senseOf(world, place)
    // A second and a half to get up on its feet, no more.
    run(k, 90, q, noon)
    k.blink = 0
    const now = kinPixels(k, true).px.slice()
    run(k, 60 * 60, q, noon)
    k.blink = 0
    const later = differ(kinPixels(k, true).px, now)
    // A minute later hardly anything has changed: it told of noon at once.
    assert.ok(later <= 40, `${id}: ${later} pixels still told of the night`)
  }
  const e = newKin('ember', 'grown', 3, undefined, { ...place, facing: 0.8 }, (clock.minute = day * 1440 + 240, senseOf(world, place)))
  clock.minute = day * 1440 + 780
  const noon = senseOf(world, place)
  run(e, 1, place, noon)
  const heat = (k: Kin) => Array.from((k.o as { heat: { t: ArrayLike<number> } }).heat.t)
  const mean = (t: number[]) => t.reduce((a, b) => a + b, 0) / t.length
  const newborn = mean(heat(newKin('ember', 'grown', 3, undefined, { ...place, facing: 0.8 }, noon)))
  assert.ok(Math.abs(mean(heat(e)) - newborn) < 1.5, `ember is ${mean(heat(e)).toFixed(1)} C, one that lived there would be ${newborn.toFixed(1)}`)
})

test('the ground under a tree is colder at noon than the ground beside it, and a kin feels that', () => {
  const clock = { minute: 0, sim: 0 }
  let day = 160
  while (skyAt(day * 1440 + 780, 7).weather.cover > 0.2) day++
  clock.minute = day * 1440 + 780
  const open = valleyWorld(7, clock)
  const shade = { ...open, sunAt: () => 0 }
  const a = senseOf(open, { x: -100, y: 40 })
  const b = senseOf(shade, { x: -100, y: 40 })
  assert.equal(b.sun.lit, 0)
  assert.equal(b.sun.beam, 0)
  assert.ok(a.sun.lit > 0.5)
  assert.ok(a.ground.surfaceC > b.ground.surfaceC + 2, `${a.ground.surfaceC.toFixed(1)} C in the Sun, ${b.ground.surfaceC.toFixed(1)} in the shade`)
  assert.equal(a.airC, b.airC)
})

test('the lit side of the Moon is the right one while it grows and the left one while it shrinks', () => {
  const clock = { minute: 0, sim: 0 }
  const world = valleyWorld(7, clock)
  let grows = 0
  for (let d = 0; d < 30; d++) {
    clock.minute = (100 + d) * 1440 + 1300
    const { moon } = senseOf(world, { x: 0, y: 0 })
    clock.minute += 1440
    const next = senseOf(world, { x: 0, y: 0 }).moon
    if (Math.abs(next.phase - moon.phase) > 0.5 || (moon.phase < 0.5) !== (next.phase < 0.5)) continue
    assert.equal(moon.side, next.lit > moon.lit ? 1 : -1, `day ${d}`)
    if (moon.side > 0) grows++
  }
  assert.ok(grows > 8 && grows < 20)
})

// ---------- the old words ----------

test('what the game says today comes out as the right wish', () => {
  const o = { x: 5, y: 6 }
  assert.equal(intentOf({ ...o, doing: 'flop' }).act, 'lie')
  assert.equal(intentOf({ ...o, doing: 'proud' }).act, 'hold')
  assert.equal(intentOf({ ...o, doing: 'press' }).act, 'crouch')
  assert.equal(intentOf({ ...o, doing: 'press' }).mood, 'shy')
  assert.equal(intentOf({ ...o, doing: 'sleep' }).mood, 'shut')
  assert.equal(intentOf({ ...o, tuck: true }).tuck, true)
  assert.deepEqual(intentOf({ ...o, child: { x: 9, y: 9 } }).child, { x: 9, y: 9 })
  // The little bounce of a trot is its own; a leap is told from its first step.
  assert.equal(intentOf({ ...o, vx: 88, z: 3, vz: 20 }).z, 0)
  assert.equal(intentOf({ ...o, vx: 88, z: 3, vz: 190 }).z, 3)
  const pose = { sx: 1.04, sy: 0.94, rot: 0, dx: 0, dy: 0 } as unknown as NonNullable<Parameters<typeof intentOf>[0]['pose']>
  assert.ok((intentOf({ ...o, pose }).brace ?? 0) > 0.8, 'it holds out against a gust')
})

test('a limb of two bones reaches its end, keeps its lengths, and bends to the side it is told', () => {
  const out = [0, 0, 0]
  joint([0, 0, 0], [6, 0, 0], 5, 5, [0, -1, 0], out)
  assert.ok(Math.abs(out[0] - 3) < 1e-9 && Math.abs(out[1] + 4) < 1e-9 && out[2] === 0)
  joint([0, 0, 0], [30, 0, 0], 5, 5, [0, -1, 0], out)
  assert.ok(Math.abs(out[0] - 5) < 1e-9 && Math.abs(out[1]) < 1e-9, 'too far away: straight')
})

// ---------- on top of a rock ----------

/** As src/play/life.ts does it: up in a hop, and then it lies on the rock with its height told and no speed. */
const TOP = 14
const warmRock = calmSense({ airC: 14, ground: { kind: 'rock', bed: 'rock', surfaceC: 34, touchK: 90 } })
const perch = (id: KinId, stage: Stage, q: Partial<Intent>, n: number, s = warmRock) => {
  const k = make(id, stage, { facing: 0.8 }, calmSense({ airC: 14 }))
  // A hop of 27 px up and 13 down again.
  const up = Math.sqrt(2 * 588.6 * 27)
  for (let t = 1 / 60; ; t += 1 / 60) {
    const z = up * t - 294.3 * t * t
    if (z < TOP && t > up / 588.6) break
    run(k, 1, { facing: 0.8, z, vz: up - 588.6 * t, floor: t > 0.1 ? TOP : 0 })
    assert.ok(k.air, `${id}: it hops`)
  }
  let shut = 0
  for (let i = 0; i < n; i++) {
    run(k, 1, { facing: 0.8, z: TOP, vz: 0, floor: TOP, ...q }, s)
    if (k.blink > 0.02) shut++
  }
  return { k, shut }
}

test('on top of a rock it stands: it is not in the air, it blinks, and it looks as it does on the ground', () => {
  for (const id of ids) {
    const { k, shut } = perch(id, 'young', { act: 'lie' }, 900)
    assert.equal(k.air, false, `${id}: it floats`)
    assert.ok(shut > 6, `${id}: fifteen seconds without a blink`)
    const low = make(id, 'young', { facing: 0.8 })
    const high = make(id, 'young', { facing: 0.8, floor: TOP })
    assert.equal(high.h, TOP, `${id}: put on the rock at once`)
    run(low, 40, { facing: 0.8 })
    run(high, 40, { facing: 0.8, floor: TOP })
    const a = kinPixels(low, true)
    const b = kinPixels(high, true)
    // Its eyes, locks and ears may feel the stronger wind up there. The rest is the same drawing, fourteen pixels higher.
    assert.equal(b.oy, a.oy + TOP)
    assert.ok(Math.abs(box(a).y1 - box(b).y1) <= 1, `${id}: its feet are drawn on the rock`)
  }
})

test('its shadow lies on the rock under it, and in a hop on the rock the patch stays on the rock', () => {
  for (const id of ids)
    for (const s of [night, calmSense()]) {
      const low = kinPixels(run(make(id), 30, { facing: 0.8 }, s), true).shadow!
      const high = kinPixels(run(make(id, 'young', { floor: TOP }), 30, { facing: 0.8, floor: TOP }, s), true).shadow!
      assert.equal(high.oy, low.oy + TOP, `${id}: its shadow lies on the ground far below it`)
      assert.ok(Math.abs(count(high.px) - count(low.px)) < 60)
    }
  const k = run(make('volt', 'young', { floor: TOP }), 3, { floor: TOP, z: TOP + 26, vz: 0 }, night)
  const p = kinPixels(k, true)
  assert.equal(p.oy, k.paper!.oy + TOP + 26)
  const m = middle(p.shadow!)
  assert.ok(Math.abs(m.y + TOP) < 8, `the patch is at ${m.y.toFixed(0)}, the rock at ${-TOP}`)
})

test('on warm rock ember warms as it does on the same rock without a height', () => {
  const heat = (k: Kin) => {
    const { t } = (k.o as { heat: { t: Float64Array } }).heat
    return t.reduce((a, b) => a + b, 0) / t.length
  }
  const { k } = perch('ember', 'young', { act: 'lie' }, 1800)
  const flat = run(run(make('ember', 'young', { facing: 0.8 }, calmSense({ airC: 14 })), 36, { facing: 0.8 }), 1800, { facing: 0.8, act: 'lie' }, warmRock)
  assert.ok(Math.abs(heat(k) - heat(flat)) < 1, `${heat(k).toFixed(1)} C on the rock, ${heat(flat).toFixed(1)} on the ground`)
  assert.ok(heat(k) > 20)
})

test('it hops on the rock from the rock, falls when there is no rock under it any more, and the old game says where it rests', () => {
  for (const id of ids) {
    const k = run(make(id, 'young', { floor: TOP }), 30, { floor: TOP })
    const low = run(make(id, 'young'), 30)
    for (let i = 0; i < 120; i++) {
      run(k, 1, { floor: TOP, act: 'glad' })
      run(low, 1, { act: 'glad' })
      assert.ok(Math.abs(k.h - TOP - low.h) < 1e-9 && k.air === low.air, `${id}: glad on the rock, it hops from the rock and not from the ground (${k.h.toFixed(1)}, ${low.h.toFixed(1)})`)
    }
    run(k, 90, { floor: TOP })
    const was = k.h
    run(k, 1)
    assert.ok(k.air && k.h > was - 3, `${id}: it does not drop like a picture`)
    run(k, 30)
    assert.ok(!k.air && k.h === 0, `${id}: and comes down`)
  }
  assert.equal(intentOf({ x: 0, y: 0, z: 14, vz: 0, doing: 'bask' }).floor, 14)
  assert.equal(intentOf({ x: 0, y: 0, z: 14, vz: 30 }).floor, undefined)
  assert.equal(intentOf({ x: 0, y: 0, z: 20, vz: -30, floor: 14 }).floor, 14)
})

// ---------- the wish and the body ----------

const odd: Partial<Intent>[] = [
  { peek: { rail: 14, up: 0.6 } }, { act: 'sleep' }, { act: 'glad' }, { act: 'ask' }, { z: 30, vz: 0 }, { floor: 12 }, { still: true }, { act: 'lie', child: { x: 12, y: 4 } },
  { gaze: { x: 50, y: 20, h: 20 } }, { tuck: true }, { vx: 90 }, { hand: true, stroke: 1 }, { mood: 'shy' },
]

test('no wish is newer than the body: on quick screens, in a standstill and as the clock jumps', () => {
  for (const id of ids)
    for (const [i, q] of odd.entries())
      for (const next of [{}, odd[(i + 5) % odd.length]]) {
        const s = calmSense()
        const k = run(make(id, 'young', q), 50, q)
        const was = k.intent
        const before = kinPixels(k, true).px.slice()
        for (const dt of [0, 1 / 144, 1 / 240]) {
          stepKin(k, dt, { ...still, ...next }, s)
          assert.equal(k.intent, was, `${id}: a new wish in a body that has not moved`)
          assert.equal(differ(before, kinPixels(k).px), 0)
        }
        const step = k.t
        stepKin(k, 1 / 120, { ...still, ...next }, s)
        assert.ok(k.t > step && k.intent !== was, `${id}: and with the next step it has it`)
        kinPixels(k)
        // The clock jumps in the very call in which the wish changes, and once more in a call without a step.
        run(k, 20, q)
        stepKin(k, 1 / 60, { ...still, ...next }, calmSense({ minute: s.minute + 60 }))
        kinPixels(k)
        run(k, 20, q, calmSense({ minute: s.minute + 60 }))
        stepKin(k, 1 / 240, { ...still, ...next }, calmSense({ minute: s.minute + 300 }))
        kinPixels(k)
        stepKin(k, 1 / 60, { ...still, ...next }, calmSense({ minute: s.minute + 300 }))
        kinPixels(k)
      }
})

test('one wish that is changed and handed over again does not change a body between its steps', () => {
  const k = make('gale')
  const q: Intent = { ...still, peek: { rail: 14, up: 0.6 } }
  for (let i = 0; i < 40; i++) stepKin(k, 1 / 60, q, calmSense())
  q.peek!.rail = 3
  delete q.peek
  assert.equal(k.intent.peek?.rail, 14)
  kinPixels(k, true)
})

// ---------- the hours it missed ----------

/** All numbers in what the living part keeps, by name. */
const numbers = (o: unknown, name = '', out = new Map<string, number>(), seen = new Set<unknown>()) => {
  if (typeof o === 'number') out.set(name, o)
  else if (o && typeof o === 'object' && !seen.has(o)) {
    seen.add(o)
    if (ArrayBuffer.isView(o)) (o as unknown as number[]).forEach((v, i) => out.set(`${name}.${i}`, v))
    else for (const [key, v] of Object.entries(o)) numbers(v, `${name}.${key}`, out, seen)
  }
  return out
}

const dryNoon = calmSense({ airC: 31, dewPointC: 8, humidity: 24, ground: { soil: 0.07, surfaceC: 32 }, sun: { lit: 1, beam: 900, height: 60 } })

test('a clock that jumps by ten minutes does what ten minutes do', () => {
  for (const id of ids) {
    // With something to look at it plays no tricks of its own, which run on real seconds.
    const q = { facing: 0.8, gaze: { x: 60, y: 70, h: 12 } }
    const lives = (jump: boolean) => {
      const k = run(make(id, 'grown', q, calmSense({ airC: 12 })), 60, q, calmSense({ airC: 12, rate: 0 }))
      const from = dryNoon.minute
      k.minute = from
      for (let i = 1; i <= 600; i++) stepKin(k, 1 / 60, { ...still, ...q }, { ...dryNoon, minute: from + (jump ? 0 : i / 60), rate: jump ? 0 : 1 })
      if (jump) stepKin(k, 1 / 60, { ...still, ...q }, { ...dryNoon, minute: from + 10, rate: 0 })
      else run(k, 1, q, { ...dryNoon, minute: from + 10, rate: 0 })
      k.blink = 0
      return k
    }
    const a = lives(false)
    const b = lives(true)
    if (id === 'ember' || id === 'stone') {
      const heat = (k: Kin) => (k.o as { heat: { t: Float64Array } }).heat.t
      // The thin sail also goes by how it was held on the way, and one that has slept did not move it.
      heat(a).forEach((t, i) => assert.ok(Math.abs(t - heat(b)[i]) < (id === 'ember' && i > 10 ? 1.2 : 0.3), `${id}, part ${i}: ${t.toFixed(2)} C lived, ${heat(b)[i].toFixed(2)} jumped`))
    }
    // What each of them reads on the clock of the valley. The rest goes on real seconds: it swings, looks about and plays.
    for (const name of ['.limp', '.water', '.lx', '.lz', '.sunX', '.drunk', '.share', '.dew', '.charge', '.wet', '.frost']) {
      const [x, y] = [numbers(a.o).get(name), numbers(b.o).get(name)]
      if (x !== undefined) assert.ok(Math.abs(x - y!) < 0.03, `${id}${name}: ${x.toFixed(3)} lived, ${y!.toFixed(3)} jumped`)
    }
  }
  // A leaf sinks in about an hour: after ten minutes it is on its way, and not there.
  const q = { facing: 0.8 }
  const k = run(make('pip', 'grown', q), 30, q)
  const from = numbers(k.o).get('.limp')!
  run(k, 1, q, { ...dryNoon, minute: k.minute + 10 })
  const now = numbers(k.o).get('.limp')!
  run(k, 1, q, { ...dryNoon, minute: k.minute + 300 })
  const end = numbers(k.o).get('.limp')!
  assert.ok(now > from + 0.02 && now < from + (end - from) * 0.35, `${from.toFixed(2)}, ${now.toFixed(2)} after ten minutes, ${end.toFixed(2)} after five hours`)
})

test('on a slow machine its body still lives as fast as the clock', () => {
  const warm = (fps: number) => {
    const k = make('ember', 'young', { act: 'lie' }, calmSense({ airC: 12 }))
    for (let i = 1; i <= 40 * fps; i++) stepKin(k, 1 / fps, { ...still, act: 'lie' }, { ...warmRock, minute: warmRock.minute + i / fps })
    const { t } = (k.o as { heat: { t: Float64Array } }).heat
    return t.reduce((a, b) => a + b, 0) / t.length
  }
  assert.ok(Math.abs(warm(60) - warm(6)) < 0.7, `${warm(60).toFixed(1)} C at 60 pictures a second, ${warm(6).toFixed(1)} at 6`)
})

test('and at eight pictures a second it walks as fast as it goes, and not faster', () => {
  for (const id of ids) {
    const k = make(id)
    let x = 0
    for (let i = 0; i < 40; i++) stepKin(k, 1 / 8, { ...still, x: (x += 104 / 8), vx: 104 }, calmSense())
    assert.ok(Math.abs(k.speed - 104) < 8, `${id}: it thinks it goes ${k.speed.toFixed(0)} px/s`)
  }
})

test('a child who asks for less motion lives in the same time: ten minutes are ten minutes', () => {
  for (const id of ids) {
    const lives = (less: boolean) => {
      const q = { facing: 0.8 }
      const k = run(make(id, 'grown', q, calmSense({ airC: 12 })), 60, q, calmSense({ airC: 12, rate: 0 }))
      k.minute = dryNoon.minute
      for (let i = 1; i <= 300; i++) stepKin(k, 1 / 60, { ...still, ...q, still: less }, { ...dryNoon, minute: dryNoon.minute + i / 60 })
      return numbers(k.o)
    }
    const a = lives(false)
    const b = lives(true)
    const off: string[] = []
    for (const [name, x] of a)
      if (/^\.(limp|lx|lz|sunX|drunk|charge|wet|frost)$/.test(name) || name.startsWith('.heat.t.')) if (Math.abs(x - b.get(name)!) > (name.startsWith('.heat') ? 1.5 : 0.06)) off.push(`${name}: ${x.toFixed(2)} lived, ${b.get(name)!.toFixed(2)} with less motion`)
    assert.deepEqual(off, [], id)
  }
})

// ---------- who is painted when ----------

const tick = (k: Kin, i: number, q: Partial<Intent> = {}) => run(k, 1, { facing: 0.8 + (k.seed % 3), ...q }, calmSense({ wind: () => ({ x: 2 + Math.sin(i / 9), y: 0 }) }))
const crowd = () => ids.concat(ids).map((id, i) => newKin(id, 'young', 6 * i, undefined, { facing: 0.8 }))

test('of many on the page the watched one is painted at every step and the others in turns, never many at once', () => {
  const kin = crowd()
  const turns = newTurns()
  const [w, ...others] = kin
  paintKins(turns, kin, w, 16.7)
  // How a picture was painted is seen from its feet: only a new one is put where the kin is now.
  let x = 0
  const left = new Map<Kin, number>()
  const painted = new Map<Kin, number>(kin.map((k) => [k, 0]))
  let most = 0
  for (let i = 0; i < 240; i++) {
    x += 1.5
    for (const k of kin) run(k, 1, { x, vx: 90 })
    let now = 0
    paintKins(turns, kin, w, 16.7).forEach((p, j) => {
      const k = kin[j]
      const at = Math.round(k.x) - p.ox
      if (at !== left.get(k)) {
        painted.set(k, painted.get(k)! + 1)
        if (k !== w) now++
      }
      left.set(k, at)
    })
    if (i > 5) most = Math.max(most, now)
  }
  assert.ok(painted.get(w)! >= 238, `the watched one ${painted.get(w)} times in 240 steps`)
  for (const k of others) assert.ok(painted.get(k)! > 90 && painted.get(k)! <= 125, `${k.id}: ${painted.get(k)} times in 240 steps`)
  assert.ok(most <= 9, `${most} of ${others.length} in one frame`)
})

test('a slow page paints the others seldomer until it is quick again, and gives them back their turns if that does not help', () => {
  const kin = crowd()
  const film = (ms: (pace: number) => number, n: number, t = newTurns()) => {
    for (let i = 0; i < n; i++) paintKins(t, [], undefined, ms(t.pace))
    return t
  }
  const t = film(() => 16.7, 600)
  assert.equal(t.pace, 0, 'a quick page')
  film(() => 400, 60, t)
  assert.equal(t.pace, 0, 'a tab that slept')
  // A machine on which the pictures take the time: at the third pace it is quick enough.
  film((p) => (p < 2 ? 26 : 16.8), 400, t)
  assert.equal(t.pace, 2)
  // It tries again now and then, and seldomer each time.
  let tries = 0
  for (let i = 0, was = t.pace; i < 9000; i++) {
    film((p) => (p < 2 ? 26 : 16.8), 1, t)
    if (t.pace < was) tries++
    was = t.pace
  }
  assert.ok(tries >= 2 && tries < 9, `${tries} tries in two and a half minutes`)
  film(() => 16.7, 20000, t)
  assert.equal(t.pace, 0, 'quick again')
  // Another tab eats the machine: painting less does not make it quicker.
  const u = newTurns()
  let slow = 0
  for (let i = 0; i < 4000; i++) if (film(() => 40, 1, u).pace > 0) slow++
  assert.ok(slow < 2000, `${slow} of 4000 frames painted seldom for nothing`)
  // And at the slowest pace nobody is forgotten.
  const v = newTurns()
  v.pace = 3
  const last = new Map<Kin, number>()
  for (let i = 0; i < 90; i++) {
    for (const k of kin) tick(k, i, { x: i * 1.5, vx: 90 })
    paintKins(v, kin, kin[0], 16.7).forEach((p, j) => {
      const late = Math.round(kin[j].x) - p.pixels.ox - (Math.round(kin[j].x) - p.ox)
      last.set(kin[j], Math.max(last.get(kin[j]) ?? 0, late))
    })
  }
  for (const [k, late] of last) assert.ok(late <= 20, `${k.id} stood ${late} px behind`)
})

test('with little to see a kin is painted seldomer, but a new face is seen at once', () => {
  for (const id of ids) {
    const k = make(id, 'young', { facing: 0.8 })
    const paints = (n: number, q: Partial<Intent>) => {
      let drawn = 0
      for (let i = 0; i < n; i++) {
        tick(k, i, q)
        const draw = k.design.draw
        ;(k.design as { draw: typeof draw }).draw = (p, q) => (drawn++, draw(p, q))
        paintKin(k, 0)
        ;(k.design as { draw: typeof draw }).draw = draw
      }
      return drawn
    }
    paints(30, {})
    const calm = paints(180, { act: 'sleep' })
    assert.ok(calm <= 62, `${id}: asleep it is painted ${calm} times in 180 steps`)
    // Its lids start to fall: the picture is there within the next steps, whatever turn it had.
    let i = 0
    const was = shapeOf(k)
    for (; i < 40 && shapeOf(k) === was; i++) paints(1, { mood: 'shut', act: 'glad' })
    assert.ok(paintKin(k, 0).pixels === kinPixels(k) && differ(paintKin(k, 0).pixels.px.slice(), kinPixels(k, true).px) < 400)
  }
})
const shapeOf = (k: Kin) => `${k.act}${k.face.mouth}${k.face.glad}`

test('on a screen of 144 Hz it is painted once for each step and not more', () => {
  const k = make('volt', 'young', { facing: 0.8 })
  const draw = k.design.draw
  let drawn = 0
  ;(k.design as { draw: typeof draw }).draw = (p, q) => (drawn++, draw(p, q))
  for (let i = 0; i < 288; i++) {
    stepKin(k, 1 / 144, { ...still, facing: 0.8 }, calmSense())
    paintKin(k)
  }
  assert.ok(drawn >= 118 && drawn <= 122, `${drawn} times in two seconds`)
})

// ---------- what stays with it ----------

test('what belongs to it is plain numbers, and with them it goes on where it was', () => {
  const river = calmSense({ water: { depth: 0.4 } })
  const cold = calmSense({ airC: 9, ground: { surfaceC: 8 }, sun: { lit: 0, beam: 0 } })
  const mean = (k: Kin) => {
    const { t } = (k.o as { heat: { t: Float64Array } }).heat
    return t.reduce((a, b) => a + b, 0) / t.length
  }
  const e = run(newKin('ember', 'young', 5, { warm: new Array(14).fill(31) }, { x: 40, y: 7, facing: 2 }, cold), 60, { x: 40, y: 7, facing: 2 }, cold)
  const own = ownOf(e) as { warm: number[] }
  assert.deepEqual(JSON.parse(JSON.stringify(own)), own)
  assert.equal(own.warm.length, 14)
  const saved = newKin('ember', 'young', 5, own, {}, cold)
  assert.ok(Math.abs(mean(saved) - mean(e)) < 0.3, `${mean(e)} C, and from the save ${mean(saved)}`)
  // It grows up: as warm as before, in the same place, turned the same way.
  const g = regrow(e, 'grown')
  assert.ok(Math.abs(mean(g) - mean(e)) < 1e-9 && g.stage === 'grown')
  assert.deepEqual([g.x, g.y, g.seed, g.minute], [e.x, e.y, e.seed, e.minute])
  assert.ok(Math.abs(g.yaw - e.yaw) < 0.05)
  run(g, 5, { x: 40, y: 7, facing: 2 }, cold)
  assert.ok(Math.abs(mean(g) - mean(e)) < 0.5, 'and it does not jump in its first steps')

  const d = run(newKin('dew', 'young', 5, undefined, {}, river), 300, {}, river)
  const drunk = (k: Kin) => (k.o as { drunk: number }).drunk
  assert.ok(drunk(d) > 0.05)
  assert.ok(Math.abs((ownOf(d) as { drunk: number }).drunk - drunk(d)) < 1e-3)
  assert.ok(drunk(regrow(d, 'grown')) === drunk(d))

  // The rock of a shell goes on as warm as it was too, from a save and grown up. And here it gets one bed more.
  const beds = [{ kind: 'sand' }, { kind: 'mud' }]
  const s = run(newKin('stone', 'young', 5, { beds }, {}, cold), 60, {}, cold)
  ;(s.o as { heat: { t: Float64Array } }).heat.t.fill(27)
  const more = regrow(s, 'grown', { beds: [...beds, { kind: 'red' }] })
  assert.ok(Math.abs(mean(more) - 27) < 1e-9)
  const again = newKin('stone', 'young', 5, ownOf(s), {}, cold)
  assert.ok(Math.abs(mean(again) - 27) < 0.3, `from the save the shell has ${mean(again).toFixed(1)} C`)
  assert.ok(Math.abs(mean(newKin('stone', 'young', 5, { beds }, {}, cold)) - cold.ground.rockC) < 0.3, 'without one it is as warm as the rocks here')
  assert.equal((ownOf(more) as { beds: unknown[] }).beds.length, 3)
  assert.equal((ownOf(s) as { beds: unknown[] }).beds.length, 2)

  // The list of acorns belongs to the page. It goes on being the same list.
  const mine = { planted: [{ x: 3, y: 4, minute: 9 }] }
  const p = regrow(newKin('pip', 'small', 5, mine), 'grown')
  assert.equal((p.own as typeof mine).planted, mine.planted)
  assert.notEqual((ownOf(p) as typeof mine).planted, mine.planted)
  assert.deepEqual(ownOf(p), mine)
})

test('a page can ask whether a portrait is there already, so that it paints one in a frame', () => {
  const own = { beds: [{ kind: 'sand' }] }
  const o = { seed: 77, own }
  assert.equal(stillReady('stone', 'young', o), false)
  const p = stillKin('stone', 'young', o)
  assert.equal(stillReady('stone', 'young', o), true)
  assert.equal(stillReady('stone', 'grown', o), false)
  assert.equal(stillReady('stone', 'young', { ...o, own: { beds: [] } }), false)
  // Another diary is another portrait.
  assert.ok(differ(stillKin('stone', 'young', { seed: 77, own: { beds: [{ kind: 'sand' }, { kind: 'mud' }, { kind: 'red' }] } }).pixels.px.slice(0, 900), p.pixels.px.slice(0, 900)) > 0)
  // They are not all kept for ever, and the one used last stays longest.
  for (let i = 0; i < 100; i++) {
    stillKin('dew', 'small', { heading: i / 50 })
    if (i === 50) stillKin('stone', 'young', o)
  }
  assert.equal(stillReady('dew', 'small', { heading: 0 }), false, 'the first of a hundred')
  assert.equal(stillReady('stone', 'young', o), true)
})

// ---------- things that nobody noticed when they were broken ----------

test('what hangs loose goes with the wind, up with rising air, and back as it runs', () => {
  const air = (x: number, y: number, up = 0) => calmSense({ wind: () => ({ x, y }), rise: () => up })
  for (const id of ids) {
    const loose = make(id).strands.length
    if (!loose) continue
    const tips = (s: KinSense, q: Partial<Intent> = {}) => {
      const k = run(make(id, 'young', { facing: H }), 60, { facing: H, ...q }, s)
      const sum = [0, 0]
      let x = q.vx ? k.x : 0
      for (let i = 0; i < 60; i++) {
        run(k, 1, { facing: H, ...q, x: (x += (q.vx ?? 0) / 60) }, s)
        for (const t of k.strands) (sum[0] += t.p[t.p.length - 3] / 60), (sum[1] += t.p[t.p.length - 2] / 60)
      }
      return sum
    }
    const [east, west, rising, falling] = [tips(air(9, 0)), tips(air(-9, 0)), tips(air(0, 0, 6)), tips(air(0, 0, -6))]
    assert.ok(east[0] > west[0] + 0.8, `${id}: in a west wind its loose ends are at ${east[0].toFixed(1)}, in an east wind at ${west[0].toFixed(1)}`)
    assert.ok(rising[1] < falling[1] - 0.3, `${id}: in rising air at ${rising[1].toFixed(1)}, in sinking air at ${falling[1].toFixed(1)}`)
  }
})

test('against a strong wind it turns its head into it, and ducks', () => {
  for (const id of ids) {
    const at = (brace: number, x: number) => {
      const s = calmSense({ wind: () => ({ x, y: 0 }) })
      const k = run(make(id, 'young', { facing: H }), 90, { facing: H, brace }, s)
      return { yaw: k.head.yaw.x, high: k.head.u.x, body: k.squash.x }
    }
    // It looks to the viewer: more than that is to the west, less to the east.
    const [west, east, none] = [at(1, 12), at(1, -12), at(0, 12)]
    assert.ok(west.yaw > none.yaw + 0.2 && east.yaw < at(0, -12).yaw - 0.2, `${id}: ${west.yaw.toFixed(2)} in a wind from the west, ${east.yaw.toFixed(2)} from the east, ${none.yaw.toFixed(2)} if it does not mind`)
    assert.ok(west.high < none.high - 0.8 && west.body < none.body - 0.05, `${id}: it does not duck`)
  }
})

test('out of breath it breathes faster, and asleep slower', () => {
  for (const id of ids) {
    const breaths = (q: Partial<Intent>) => {
      const k = run(make(id, 'young', q), 240, q)
      let n = 0
      for (let i = 0, was = k.breath; i < 1200; i++, was = k.breath) if (run(k, 1, q).breath < was) n++
      return n
    }
    const [calm, tired, asleep] = [breaths({}), breaths({ breath: 0 }), breaths({ act: 'sleep' })]
    assert.ok(tired > calm * 2 && asleep < calm * 0.75, `${id}: ${calm} breaths in 20 s, ${tired} tired, ${asleep} asleep`)
  }
})

test('two of one kind are not one: each blinks and looks about in its own time, and the same seed does the same', () => {
  for (const id of ids) {
    const film = (seed: number) => {
      const k = newKin(id, 'young', seed)
      let out = ''
      for (let i = 0; i < 900; i++) out += run(k, 1).blink > 0.02 ? 1 : 0
      return out
    }
    assert.notEqual(film(1), film(2), id)
    assert.equal(film(1), film(1), id)
  }
})

test('after a standstill of the page its legs do not run on', () => {
  const k = make('volt')
  stepKin(k, 5, still, calmSense())
  assert.ok(k.t <= 4 / 60 + 1e-9, `${k.t} s in one call`)
  stepKin(k, 1 / 60, still, calmSense())
  assert.ok(k.t <= 5 / 60 + 1e-9, 'and not in the next one either')
  for (const dt of [NaN, -3]) stepKin(k, dt, still, calmSense())
  assert.ok(k.t <= 5 / 60 + 1e-9)
  run(k, 3, { x: NaN, y: NaN })
  assert.ok(Number.isFinite(k.x) && count(kinPixels(k, true).px) > 100, 'a broken place is no place')
})

test('while a picture waits for its turn it is touched where it is drawn', () => {
  const k = make('volt', 'young', { facing: 0 })
  let x = 0
  let tried = 0
  for (let i = 0; i < 60; i++) {
    run(k, 1, { x: (x += 2.6), vx: 156 })
    const p = paintKin(k, 6)
    const by = p.ox - p.pixels.ox
    if (by < 5) continue
    tried++
    const b = box(p.pixels)
    // The last pixel at its nose. `x` counts from where the kin is now.
    const row = [...Array(p.pixels.h).keys()].find((j) => p.pixels.px[j * p.pixels.w + b.x1 - 1])!
    assert.ok(onKin(p, b.x1 - 1 - p.ox, row - p.oy))
    assert.ok(!onKin(p, b.x1 - 1 - p.pixels.ox, row - p.oy), 'where it will be there is nothing yet')
  }
  assert.ok(tried > 9)
})

test('the box to touch it holds its picture, but for the tips', () => {
  for (const id of ids)
    for (const stage of STAGES) {
      const { tap } = kinSize(id, stage)
      const k = run(make(id, stage, { facing: 0.8 }), 40, { facing: 0.8 })
      const p = kinPixels(k)
      let out = 0
      const all = count(p.px)
      for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) if (p.px[y * p.w + x] && (x - p.ox < tap.x || x - p.ox >= tap.x + tap.w || y - p.oy < tap.y)) out++
      assert.ok(out < all * 0.1, `${id} ${stage}: ${out} of ${all} pixels are outside of it`)
      assert.ok(tap.w >= 30 && tap.h >= 30, 'and is large enough for a finger')
    }
})

test('the painter is told of a new ramp', () => {
  const pal = new Palette()
  const [a, b] = [pal.ramp('#200000', '#400000', '#800000', '#a00000', '#c00000', '#ff0000'), pal.ramp('#000020', '#000040', '#000080', '#0000a0', '#0000c0', '#0000ff')]
  const paper = new Paper(pal)
  const ball = (ramp: number) => {
    paper.begin()
    paper.part({ z: 0, ramp })
    paper.limb(0, -20, 0, 8, 0, -12, 0, 8)
    const done = paper.finish()
    return [done, paper.col.slice()] as const
  }
  const [, red] = ball(a)
  assert.equal(ball(a)[0], false, 'the same is not painted again')
  const [done, blue] = ball(b)
  assert.ok(done && blue.some((c, i) => c !== red[i]))
})

// ---------- lids ----------

test('closed eyes are always seen: over hair, in shade and on dark skin, from every side from which there is a face', () => {
  const grey = (c: number) => (c & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + ((c >> 16) & 255) * 0.11
  const weak: string[] = []
  for (const id of ids)
    for (const stage of STAGES)
      for (const [name, q] of [['shut', { mood: 'shut' }], ['glad', { mood: 'glad' }], ['asleep', { act: 'sleep' }]] as [string, Partial<Intent>][])
        for (const facing of [0.5, 1, H, 2.1, 2.7]) {
          const k = run(make(id, stage, { facing, ...q }), 90, { facing, ...q })
          k.blink = 0
          const p = kinPixels(k, true)
          const seen = (k.o as { seen: { x: number; y: number; w: number; h: number }[] }).seen
          if (name !== 'asleep') assert.ok(seen.length > 0, `${id} ${stage} ${name} ${facing}: no eye at all`)
          for (const e of seen) {
            const at = (x: number, y: number) => grey(p.px[(y + k.paper!.oy) * p.w + x + k.paper!.ox])
            // In how many of its columns there is a dark pixel with a clearly lighter one over or under it.
            let line = 0
            for (let x = e.x; x < e.x + e.w; x++) {
              let best = 0
              for (let y = e.y + (e.h >> 1) - 1; y < e.y + (e.h >> 1) + 2; y++) best = Math.max(best, Math.max(at(x, y - 1), at(x, y + 1), at(x, y - 2)) - at(x, y))
              if (best > 45) line++
            }
            if (line < e.w - 1) weak.push(`${id} ${stage} ${name} ${facing}: ${line} of ${e.w}`)
          }
        }
  assert.equal(weak.length, 0, weak.join('\n'))
})

// ---------- form ----------

test('in a leap there is one shadow: a round patch, whole, under the kin', () => {
  for (const id of ids)
    for (const facing of [0.3, H, 2.4])
      for (const z of [18, 26, 40]) {
        const k = run(make(id, 'young', { facing }), 6, { facing, z, vz: 0 }, calmSense({ sun: { bearing: 230, height: 28 } }))
        const s = kinPixels(k, true).shadow!
        // Every row of it is one piece, and it lies about the root.
        for (let y = 0; y < s.h; y++) {
          let n = 0
          for (let x = 0; x < s.w; x++) if (s.px[y * s.w + x] && !(x && s.px[y * s.w + x - 1])) n++
          assert.ok(n <= 1, `${id}, ${z} px up: ${n} pieces in one row`)
        }
        const m = middle(s)
        assert.ok(Math.abs(m.x) < 4 && Math.abs(m.y) < 4 && s.w < 32, `${id}, ${z} px up: at ${m.x.toFixed(0)}, ${m.y.toFixed(0)}, ${s.w} wide`)
      }
})

/** The pixels at and under the ground row that are not of the head and what grows on it, near the middle. */
const under = (k: Kin) => {
  kinPixels(k, true)
  const p = k.paper as unknown as { who: Uint8Array; order: { group?: number }[]; w: number; ox: number; oy: number; y1: number }
  const e = (k.o as { seen: { x: number; y: number; w: number; h: number }[] }).seen[0]
  if (!e) return NaN
  const head = p.who[(e.y + (e.h >> 1) + p.oy) * p.w + e.x + 1 + p.ox]
  const group = p.order[head - 1]?.group
  let n = 0
  for (let y = p.oy - 5; y < p.y1; y++)
    for (let x = p.ox - 14; x < p.ox + 14; x++) {
      const w = p.who[y * p.w + x]
      if (w && w !== head && !(group && p.order[w - 1].group === group)) n++
    }
  return n
}

test('coming straight to us it has feet and a chest under its chin, in every step of every gait', () => {
  const few: string[] = []
  for (const id of ids)
    for (const stage of STAGES)
      for (const v of [30, 70, 150]) {
        const k = make(id, stage, { facing: H })
        let y = 0
        for (let i = 0; i < 150; i++) {
          run(k, 1, { y: (y += v / 60), vy: v, facing: H })
          if (i < 60 || k.air || i % 2) continue
          k.blink = 0
          const n = under(k)
          if (!(n >= 6)) few.push(`${id} ${stage} at ${v} px/s, step ${i}: ${n} pixels`)
        }
      }
  assert.equal(few.length, 0, few.slice(0, 12).join('\n'))
})

test('it sits with its rump on the ground and its hind feet before it', () => {
  for (const id of ['volt', 'luna'] as KinId[])
    for (const stage of STAGES) {
      const k = run(make(id, stage, { facing: 0 }), 90, { act: 'sit', facing: 0 })
      const p = k.p as Quad
      const { build } = p
      assert.ok(p.rumpU.x < build.rump * 0.95, `${id} ${stage}: its rump is ${(p.rumpU.x - build.rump).toFixed(1)} px off the ground`)
      assert.ok(p.chestU.x > p.rumpU.x + build.rump * 0.8, 'its chest is high')
      for (const i of [0, 2]) assert.ok(p.feet[i].x - k.x > p.rumpF.x + build.rump * 0.5 && !p.feet[i].swing, `${id} ${stage}: a hind foot is under it`)
      // The fore feet stay ahead of them.
      assert.ok(p.feet[1].x > p.feet[0].x + 1)
    }
})

test('out of its depth it swims: no foot stands, each goes round in a stroke, and its chin is up', () => {
  const deep = calmSense({ water: { depth: 1.4 } })
  const ford = calmSense({ water: { depth: 0.08 } })
  for (const id of ['volt', 'luna', 'ember', 'stone'] as KinId[])
    for (const stage of STAGES) {
      const go = (s: KinSense, v: number) => {
        const k = run(make(id, stage, { facing: 0 }), 40, { facing: 0 }, s)
        const path: [number, number][] = []
        let x = 0
        let stood = 0
        for (let i = 0; i < 120; i++) {
          run(k, 1, { x: (x += v / 60), vx: v, facing: 0 }, s)
          const f = (k.p as Quad).feet[1]
          if (i > 50) path.push([f.x - k.x, f.h])
          if (i > 50 && (k.p as Quad).feet.some((f) => !f.swing)) stood++
        }
        // Which way round it goes: forward high, back low. The area it goes round is then of one sign.
        let area = 0
        for (let i = 1; i < path.length; i++) area += (path[i][0] - path[i - 1][0]) * (path[i][1] + path[i - 1][1])
        return { area, stood, high: k.head.u.x, wide: Math.max(...path.map((q) => q[0])) - Math.min(...path.map((q) => q[0])), swim: k.swim }
      }
      const [swims, walks, floats] = [go(deep, 50), go(ford, 50), go(deep, 0)]
      assert.equal(swims.stood, 0, `${id} ${stage}: a foot stands on nothing`)
      assert.ok(swims.area > 8, `${id} ${stage}: its paw goes round ${swims.area.toFixed(1)}`)
      assert.ok(swims.high > walks.high + 0.4, `${id} ${stage}: its chin is not up`)
      assert.ok(walks.stood > 60 && walks.swim === 0, `${id} ${stage}: in the ford it walks`)
      assert.ok(floats.stood === 0 && floats.wide > 1 && floats.wide < swims.wide, `${id} ${stage}: it treads water with small strokes`)
    }
})

test('a closed eye is painted over the hair that hangs into the face, and not over a paw in front of it', () => {
  const pal = new Palette()
  const skin = pal.ramp('#201010', '#604030', '#906050', '#b08060', '#d0a080', '#f0d0b0')
  const hair = pal.ramp('#101020', '#202050', '#303070', '#404090', '#5050b0', '#6060d0')
  const ink = { K: pal.color('#000000'), W: pal.color('#ffffff'), w: pal.color('#ffffff'), c: pal.color('#002020'), C: pal.color('#00ffff'), white: pal.color('#eeeeee'), lid: pal.of(skin, 3) }
  const fr = frame()
  aimFrame(fr, H, 0, 0)
  setFrame(fr, 0, 16, 0)
  const line = (over: number) => {
    const paper = new Paper(pal)
    paper.begin()
    const k = { blink: 1, open: { x: 1 }, face: { glad: false, mouth: 'smile' }, gazeX: 0, gazeY: 0 } as unknown as Kin
    const spec: EyeSpec = { at: [6, 4, 1], out: 0.3, w: 5, h: 7, ink }
    paper.part({ z: 0, ramp: skin, frame: fr, after: (p) => void eyes(p, k, fr, spec) })
    paper.ball(fr, 0, 0, 0, 9)
    // It hangs over all of the face.
    const z = fr.o[2] + 9 + over
    paper.part({ z: 40, ramp: hair })
    paper.limb(-9, fr.o[1], z, 4, 9, fr.o[1], z, 4)
    paper.finish()
    return paper.col.reduce((n, c) => n + (c === ink.K ? 1 : 0), 0)
  }
  assert.ok(line(-3) >= 8, `${line(-3)} pixels of two lids`)
  assert.equal(line(16), 0, 'a paw is a paw')
})
