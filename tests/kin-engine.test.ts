/**
 * The engine that all kin share: feet, face, shadow, water, canvas and the words of the old game. Each test here was
 * written after something had been broken on purpose and nobody had noticed.
 */
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { FAMILIES, STAGES, calmSense, intentOf, kinPixels, kinSize, newKin, onKin, paintKin, senseOf, stepKin, stillKin, stillPixels, type Intent, type Kin, type KinId, type KinSense, type Pixels, type Stage } from '../src/kin/index'
import { joint } from '../src/kin/math'
import { Paper } from '../src/kin/paper'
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
