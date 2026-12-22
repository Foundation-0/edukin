import assert from 'node:assert/strict'
import { test } from 'node:test'
import { calmSense, kinPixels, newKin, stepKin, type Intent, type Kin, type KinSense, type Stage } from '../src/kin/index'
import { litAt, tonight } from '../src/kin/families/luna'
import { skyAt } from '../src/living/almanac'
import { pendulumAngle, pendulumPeriod, type Pendulum } from '../src/physics/pendulum'

interface Living { bob: Pendulum; mx: number; my: number; phase: number; crook: number; sits: boolean; tail: Float64Array; joke: { kind: number; t: number; boop: number; lean: number; cross: number }; seen: { x: number; y: number; w: number; h: number }[] }
const own = (k: Kin) => k.o as unknown as Living
const DEG = 180 / Math.PI
const SIZE: Record<Stage, { thread: number; moon: number }> = { small: { thread: 11, moon: 7 }, young: { thread: 12, moon: 9 }, grown: { thread: 24, moon: 11 } }
const STAGES: Stage[] = ['small', 'young', 'grown']

/** One that walks about in the world by itself. */
function live(stage: Stage, facing: number, sense: KinSense = calmSense(), plain?: { plain: boolean }) {
  const k = newKin('luna', stage, 3, plain, { facing }, sense)
  let x = 0
  let y = 0
  const run = (secs: number, want: Partial<Intent> = {}, each?: (i: number) => void) => {
    for (let i = 0; i < Math.round(secs * 60); i++) {
      x += (want.vx ?? 0) / 60
      y += (want.vy ?? 0) / 60
      stepKin(k, 1 / 60, { x, y, vx: 0, vy: 0, facing, ...want }, sense)
      each?.(i)
    }
  }
  return { k, run }
}
const still = calmSense({ wind: () => ({ x: 0, y: 0 }) })
const aslope = (x: number) => calmSense({ ground: { slope: { x, y: 0 } } })
const moonOf = (minute: number) => {
  const s = skyAt(minute, 7)
  return calmSense({ minute, hour: s.hour, moon: { phase: s.moon.phase, lit: s.moon.lit, side: s.moon.phase < 0.5 ? 1 : -1 } })
}
/** The share of its Moon that is painted light, and which half has more of it. */
function painted(k: Kin, stage: Stage) {
  const { px, w, ox, oy } = kinPixels(k, true)
  const o = own(k)
  const r = SIZE[stage].moon / 2
  let lit = 0
  let all = 0
  let side = 0
  for (let j = -7; j <= 7; j++)
    for (let i = -7; i <= 7; i++) {
      if (i * i + j * j > r * r) continue
      const c = px[(o.my + oy + j) * w + o.mx + ox + i]
      // The dark line round it is no part of the Moon.
      if ((c & 255) < 100) continue
      all++
      if ((c & 255) > ((c >> 16) & 255) + 12) lit++, (side += Math.sign(i))
    }
  return { share: lit / all, side: Math.sign(side) }
}

test('luna: its Moon has the shape of the Moon in the sky, lit on the same side, for a whole month', () => {
  for (const stage of STAGES)
    for (let day = 100; day < 130; day += 3) {
      const sense = moonOf(day * 1440)
      const { k, run } = live(stage, 0.7, sense)
      run(0.4, { still: true })
      assert.ok(Math.abs(own(k).phase - sense.moon.phase) < 0.002, `day ${day}: it wears ${own(k).phase}, the sky ${sense.moon.phase}`)
      const p = painted(k, stage)
      assert.ok(Math.abs(p.share - sense.moon.lit) < 0.13, `${stage}, day ${day}: painted ${p.share.toFixed(2)} light, in the sky ${sense.moon.lit.toFixed(2)}`)
      if (sense.moon.lit > 0.1 && sense.moon.lit < 0.9) assert.equal(p.side, sense.moon.side, `${stage}, day ${day}: the lit side`)
    }
})

test('luna: the shape stays the same from dusk to dawn, and is another one after some nights', () => {
  for (let day = 100; day < 131; day++) {
    const first = tonight(moonOf(day * 1440 + 13 * 60))
    for (let h = 13; h <= 35; h++) {
      const s = moonOf(day * 1440 + h * 60)
      assert.ok(Math.abs(Math.sin((tonight(s) - first) * Math.PI)) < 0.004, `day ${day}, hour ${h}`)
      // Never more than half a day from the Moon that stands in the sky at that moment.
      assert.ok(Math.abs(Math.sin((tonight(s) - s.moon.phase) * Math.PI)) < Math.sin((0.5 / 29.53) * Math.PI) + 0.004)
    }
  }
  assert.ok(litAt(0.25, 0.5, 0) && !litAt(0.25, -0.5, 0), 'a growing half Moon is lit on the right')
  assert.ok(!litAt(0.75, 0.5, 0) && litAt(0.75, -0.5, 0), 'a shrinking one on the left')
  assert.ok(litAt(0.5, 0.9, 0) && litAt(0.5, -0.9, 0) && !litAt(0, 0.9, 0))
})

test('luna: the unlit side of its Moon is lighter than its fur', () => {
  const { k, run } = live('grown', 0.7, calmSense({ hour: 0, moon: { phase: 0 } }))
  run(0.4, { still: true })
  const { px, w, ox, oy } = kinPixels(k, true)
  const o = own(k)
  const light = (c: number) => (c & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + ((c >> 16) & 255) * 0.11
  assert.ok(light(px[(o.my + oy) * w + o.mx + ox]) > 120)
})

test('luna: the thread hangs straight down, on a slope as well', () => {
  for (const stage of STAGES)
    for (const slope of [-0.35, 0, 0.35])
      for (const facing of [0, 1, Math.PI, -1.2]) {
        const { k, run } = live(stage, facing, aslope(slope))
        run(1, { still: true })
        const b = own(k).bob
        assert.ok(pendulumAngle(b) < 0.001, `${stage} at slope ${slope}: ${pendulumAngle(b) * DEG} degrees`)
        assert.ok(b.pz - b.z > (SIZE[stage].thread / 60) * 0.99)
      }
  // The body itself does lean, downhill with its top, so there is something to compare it with. Uphill is east at 0.35.
  const tip = (slope: number, stage: Stage) => {
    const { k, run } = live(stage, 0, aslope(slope))
    run(1, { act: 'hold', still: true })
    return own(k).bob.px * 60
  }
  for (const stage of STAGES) assert.ok(tip(0, stage) - tip(0.35, stage) > 4 && tip(-0.35, stage) - tip(0, stage) > 4, `${stage}: it leans downhill`)
})

/** How long one swing there and back takes while it stands, from the turns of its Moon against the tip of the tail. */
function period(stage: Stage, plain?: { plain: boolean }) {
  const { k, run } = live(stage, 0, still, plain)
  // It has sat down by then.
  run(7.6)
  const at: number[] = []
  let was = 0
  run(5, {}, (i) => {
    const b = own(k).bob
    const d = b.x - b.px
    if (was < 0 && d >= 0) at.push((i - d / (d - was)) / 60)
    was = d
  })
  assert.ok(at.length > 2, `${stage}: it ticks`)
  return (at[at.length - 1] - at[0]) / (at.length - 1)
}
test('luna: the length of the thread alone sets the pace: 0.9 s for the young one, 1.3 s for the grown one', () => {
  for (const stage of STAGES) {
    const law = pendulumPeriod(SIZE[stage].thread / 60)
    const got = period(stage)
    assert.ok(Math.abs(got - law) < law * 0.05, `${stage}: ${got.toFixed(3)} s, by the law ${law.toFixed(3)} s`)
  }
  assert.ok(Math.abs(period('young') - 0.9) < 0.06)
  assert.ok(Math.abs(period('grown') - 1.27) < 0.08)
  // Twice as long is not twice as slow: the root of two.
  assert.ok(Math.abs(period('grown') / period('young') - Math.SQRT2) < 0.06)
  assert.equal(period('young', { plain: true }), period('young'), 'another weight makes no difference')
})

test('luna: its Moon is left behind at the start, swings on at the stop, and never flies wild', () => {
  for (const stage of STAGES) {
    const { k, run } = live(stage, 0, still)
    run(1)
    let least = 0
    let most = 0
    let wide = 0
    const lag = () => {
      const b = own(k).bob
      return (b.x - b.px) * 60
    }
    run(0.5, { vx: 90 }, () => { least = Math.min(least, lag()) })
    assert.ok(least < -1.5, `${stage}: left behind by ${least.toFixed(1)} px`)
    run(2, { vx: 165 })
    run(0.6, {}, () => { most = Math.max(most, lag()) })
    assert.ok(most > 1.5, `${stage}: swings on by ${most.toFixed(1)} px`)
    for (const vx of [40, 90, 165, 0, 165, -165, 0]) run(1, { vx, facing: vx < 0 ? Math.PI : 0 }, () => { wide = Math.max(wide, pendulumAngle(own(k).bob)) })
    assert.ok(wide * DEG < 45, `${stage}: at the most ${(wide * DEG).toFixed(0)} degrees, in a turn at a gallop`)
  }
})

test('luna: at a steady pace the swing stays within about 25 degrees', () => {
  for (const stage of STAGES)
    for (const vx of [0, 40, 90, 165]) {
      const { k, run } = live(stage, 0, still)
      run(3, { vx })
      let wide = 0
      run(3, { vx }, () => { wide = Math.max(wide, pendulumAngle(own(k).bob)) })
      assert.ok(wide * DEG < 27, `${stage} at ${vx}: ${(wide * DEG).toFixed(1)} degrees`)
    }
})

test('luna: in a jump nothing pulls at the thread, and its Moon floats', () => {
  const v = 210
  const { k, run } = live('grown', 0, still)
  run(1)
  let pull = 0
  let n = 0
  const air = (2 * v) / 588.6
  for (let i = 1; i < air * 60; i++) {
    const t = i / 60
    run(1 / 60, { z: v * t - 294.3 * t * t, vz: v - 588.6 * t })
    if (t > 0.15 && t < air - 0.1) (pull += own(k).bob.pull), n++
  }
  assert.ok(pull / n < 0.35, `in the air it pulls ${(pull / n).toFixed(2)} of its weight`)
  let sum = 0
  run(2)
  run(2, {}, () => { sum += own(k).bob.pull / 120 })
  assert.ok(Math.abs(sum - 1) < 0.08, `standing it pulls ${sum.toFixed(2)}`)
})

test('luna: asleep, the Moon lies on the grass and rests', () => {
  for (const stage of STAGES)
    for (const facing of [0, 1, 2.4, -1.5]) {
      const { k, run } = live(stage, facing, still)
      run(5, { act: 'sleep' })
      const b = own(k).bob
      assert.ok(Math.abs(b.z * 60 - SIZE[stage].moon / 2) < 0.3, `${stage}: its middle is ${(b.z * 60).toFixed(1)} px up`)
      const x = b.x
      run(1, { act: 'sleep' })
      assert.ok(Math.abs(own(k).bob.x - x) * 60 < 0.6)
    }
})

test('luna: the Moon of the grown one hangs clear of its eyes, whichever way it stands', () => {
  for (let h = 0; h < 24; h++) {
    const facing = (h * Math.PI) / 12
    const { k, run } = live('grown', facing, still)
    run(1)
    const see = (i: number) => {
      // While it sits down its Moon passes behind its head, and in its jokes it may touch its nose.
      if (i % 5 || own(k).joke.t >= 0 || (own(k).crook > 0.02 && own(k).crook < 0.98)) return
      kinPixels(k)
      const o = own(k)
      for (const e of o.seen) {
        const dx = Math.max(e.x - o.mx, 0, o.mx - (e.x + e.w - 1))
        const dy = Math.max(e.y - o.my, 0, o.my - (e.y + e.h - 1))
        assert.ok(Math.hypot(dx, dy) > 5.5, `heading ${h}: its Moon is over an eye`)
      }
    }
    run(3, {}, see)
    run(5)
    run(2.5, {}, see)
    assert.ok(own(k).crook > 0.98, 'it sits by now')
  }
})

test('luna: it lets its Moon go and is not hit until it leans forward itself', () => {
  for (const stage of STAGES) {
    const { k, run } = live(stage, 0.8, still)
    let crossed = 0
    let boop = -1
    let lean = 0
    run(34, {}, () => {
      const j = own(k).joke
      if (j.t < 0 || j.kind) return
      if (j.boop < 0) lean = j.lean
      crossed = Math.max(crossed, j.cross)
      if (j.boop >= 0 && boop < 0) boop = j.t
    })
    assert.ok(boop > 5 && lean > 0.2, `${stage}: touched after ${boop.toFixed(1)} s`)
    assert.ok(crossed > 0.9, 'it goes cross-eyed')
  }
})

test('luna: it sits down by itself, its Moon hangs free before it, and it gets up to go', () => {
  for (const stage of STAGES)
    for (let h = 0; h < 8; h++) {
      const facing = (h * Math.PI) / 4
      const { k, run } = live(stage, facing, still)
      run(1.2)
      assert.ok(!own(k).sits)
      run(1.4, { still: true })
      assert.ok(own(k).sits, 'at once if less motion is wished for')
      const { px, w, ox, oy } = kinPixels(k, true)
      const o = own(k)
      const r = SIZE[stage].moon / 2
      // Two free pixels all round it, but for its thread above.
      for (let a = -0.2; a < 1.21; a += 0.05) {
        const x = Math.round(o.mx + Math.cos(a * Math.PI) * (r + 2.4))
        const y = Math.round(o.my + Math.sin(a * Math.PI) * (r + 2.4))
        assert.equal(px[(y + oy) * w + x + ox], 0, `${stage}, heading ${h}: something touches its Moon at ${x - o.mx}, ${y - o.my}`)
      }
      run(0.3, { vx: Math.cos(facing) * 60, vy: Math.sin(facing) * 60, facing: 'free' })
      assert.ok(!own(k).sits)
    }
})

test('luna: it nods off over its own Moon and wakes with a start; at full Moon it sings', () => {
  const { k, run } = live('young', 0.8, still)
  let shut = 0
  let awake = 0
  run(80, {}, () => {
    const j = own(k).joke
    if (j.t < 0 || j.kind !== 1) return
    if (j.t > 6.5 && j.t < 7.3) shut = Math.max(shut, 1 - k.open.x)
    if (j.t > 8 && j.t < 9) awake = Math.max(awake, k.open.x)
  })
  assert.ok(shut > 0.95 && awake > 0.95, `${shut}, ${awake}`)
  const kinds = (phase: number, hour: number) => {
    const l = live('young', 0.8, calmSense({ hour, moon: { phase } }))
    const all = new Set<number>()
    l.run(48, {}, () => { if (own(l.k).joke.t >= 0) all.add(own(l.k).joke.kind) })
    return all
  }
  assert.ok(kinds(0.5, 23).has(2) && !kinds(0.5, 14).has(2) && !kinds(0.25, 23).has(2))
})

test('luna: no joke while it is asked for something, nor with less motion', () => {
  for (const want of [{ still: true }, { gaze: { x: 60, y: 0 } }, { act: 'hold' }, { vx: 40 }, { mood: 'shy' }] as Partial<Intent>[]) {
    const { k, run } = live('young', 0.8, still)
    run(20, want, () => assert.ok(own(k).joke.t < 0, JSON.stringify(want)))
  }
})
