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
      assert.ok(wide * DEG < 25.5, `${stage} at ${vx}: ${(wide * DEG).toFixed(1)} degrees`)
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

// ---------- form ----------

/** How many pixels of its tail lie nearer to the Moon than two free pixels. The end that the thread hangs from does not count. */
function crowd(k: Kin, stage: Stage, free = 2) {
  const { px, w, h, ox, oy } = kinPixels(k, true)
  const o = own(k)
  const T = o.tail
  const r = SIZE[stage].moon / 2
  let n = 0
  for (let j = -9; j <= 9; j++)
    for (let i = -9; i <= 9; i++) {
      const far = Math.hypot(i, j)
      // Its own dark outline is one pixel; the two after that are to be free.
      if (far < r + 1.4 || far > r + 1 + free) continue
      const x = o.mx + i
      const y = o.my + j
      if (y + oy < 0 || y + oy >= h || !px[(y + oy) * w + x + ox]) continue
      let on = false
      for (let p = 1; p < 4; p++)
        for (let s = 0; s <= 8; s++) {
          const t = s / 8
          const at = (c: number) => T[p * 4 + c] + (T[p * 4 + 4 + c] - T[p * 4 + c]) * t
          if (Math.hypot(at(0) - x - 0.5, at(1) - y - 0.5) < at(3) + 0.6) on = true
        }
      if (on) n++
    }
  return n
}

test('luna: at a gallop and in a leap its tail bends out of the way of its Moon', () => {
  for (const stage of STAGES)
    for (let h = 0; h < 8; h++)
      for (const [v, leaps] of [[110, false], [165, false], [0, true], [110, true]] as const) {
        const facing = (h * Math.PI) / 4 + 0.02
        const { k, run } = live(stage, facing, still)
        const go = { vx: Math.cos(facing) * v, vy: Math.sin(facing) * v }
        run(0.5)
        let bad = 0
        let n = 0
        let worst = 0
        const see = (i: number) => {
          if (i % 3) return
          const c = crowd(k, stage)
          n++
          worst = Math.max(worst, c)
          if (c > 3) bad++
        }
        // It takes a tenth of a second to open its arch as it sets off.
        run(0.1, go)
        run(0.6, go, v ? see : undefined)
        if (leaps) for (let i = 1; i < 43; i++) {
          const t = i / 60
          run(1 / 60, { ...go, z: 210 * t - 294.3 * t * t, vz: 210 - 588.6 * t }, () => see(i))
        }
        run(0.8, {}, see)
        // In the one or two pictures of the landing the Moon still falls as its tail stands already.
        assert.ok(bad <= Math.max(2, n * 0.05) && worst < 12, `${stage}, heading ${h}, ${v} px/s${leaps ? ', leaping' : ''}: crowded in ${bad} of ${n} pictures, by up to ${worst} pixels`)
      }
})

test('luna: in a leap its Moon floats, but it never lies over its tail, not even over the tip', () => {
  for (const stage of STAGES)
    for (let h = 0; h < 8; h++)
      for (const v of [0, 60, 110]) {
        const facing = (h * Math.PI) / 4 + 0.02
        const { k, run } = live(stage, facing, still)
        const go = { vx: Math.cos(facing) * v, vy: Math.sin(facing) * v }
        run(1)
        run(0.7, go)
        let least = 99
        for (let i = 1; i < 43; i++) {
          const t = i / 60
          run(1 / 60, { ...go, z: 210 * t - 294.3 * t * t, vz: 210 - 588.6 * t })
          const o = own(k)
          const T = o.tail
          for (let p = 1; p < 5; p++)
            for (let s = 0; s <= 8; s++) {
              const at = (c: number) => T[p * 4 + c] + ((T[p * 4 + 4 + c] - T[p * 4 + c]) * s) / 8
              least = Math.min(least, Math.hypot(at(0) - o.mx - 0.5, at(1) - o.my - 0.5) - at(3) - SIZE[stage].moon / 2)
            }
        }
        assert.ok(least > -0.5, `${stage}, heading ${h}, ${v} px/s: it lies ${(-least).toFixed(1)} px over its tail`)
      }
})

test('luna: asleep its tail is a ring with the Moon free in the middle, and its closed eyes can be seen', () => {
  const light = (c: number) => (c & 255) * 0.3 + ((c >> 8) & 255) * 0.59 + ((c >> 16) & 255) * 0.11
  for (const stage of STAGES)
    for (let h = 0; h < 8; h++) {
      const { k, run } = live(stage, (h * Math.PI) / 4, still)
      run(5, { act: 'sleep' })
      const { px, w, ox, oy } = kinPixels(k, true)
      const o = own(k)
      const T = o.tail
      const r = SIZE[stage].moon / 2
      const say = `${stage}, heading ${h}`
      // All round the Moon there is tail, but for one small gap.
      let round = 0
      for (let a = 0; a < 16; a++) {
        const c = Math.cos((a * Math.PI) / 8)
        const s = Math.sin((a * Math.PI) / 8)
        let hit = false
        for (let p = 1; p < 5; p++) for (let i = 0; i <= 8; i++) {
          const x = T[p * 4] + ((T[p * 4 + 4] - T[p * 4]) * i) / 8 - o.mx
          const y = T[p * 4 + 1] + ((T[p * 4 + 5] - T[p * 4 + 1]) * i) / 8 - o.my
          if (Math.hypot(x, y) < r + 11 && (x * c + y * s) / Math.hypot(x, y) > 0.92) hit = true
        }
        if (hit) round++
      }
      assert.ok(round >= 13, `${say}: there is tail on ${round} of 16 sides of its Moon`)
      assert.ok(crowd(k, stage, 1) <= 3, `${say}: ${crowd(k, stage, 1)} pixels of tail touch its Moon`)
      // Each lid: a dark line on a skin that is much lighter.
      assert.ok(o.seen.length >= 1, `${say}: no eye`)
      for (const e of o.seen) {
        let dark = 999
        let pale = 0
        for (let y = e.y; y < e.y + e.h; y++) for (let x = e.x; x < e.x + e.w; x++) {
          const l = light(px[(y + oy) * w + x + ox])
          dark = Math.min(dark, l)
          pale = Math.max(pale, l)
        }
        assert.ok(pale - dark > 130, `${say}: lid ${pale.toFixed(0)}, lashes ${dark.toFixed(0)}`)
      }
    }
})

test('luna: on top of a rock it sleeps with its Moon on that rock', () => {
  const { k, run } = live('grown', 0.4, still)
  run(5, { act: 'sleep', floor: 14, z: 14 })
  assert.ok(Math.abs(own(k).bob.z * 60 - 14 - SIZE.grown.moon / 2) < 0.4, `${(own(k).bob.z * 60).toFixed(1)} px up, the rock is 14 px high`)
})

test('luna: it lands softly: its tail gives way, and the thread does not jerk', () => {
  for (const stage of STAGES) {
    const { k, run } = live(stage, 0, still)
    run(1)
    for (let i = 1; i < 43; i++) run(1 / 60, { z: (210 * i) / 60 - 294.3 * (i / 60) ** 2, vz: 210 - (588.6 * i) / 60 })
    let most = 0
    run(0.5, {}, () => { most = Math.max(most, own(k).bob.pull) })
    assert.ok(most < (stage === 'grown' ? 9 : 13), `${stage}: it pulls ${most.toFixed(1)} times the weight of the Moon in one step`)
  }
})

// ---------- which way the reading goes ----------

test('luna: more wind pushes its Moon farther, never less, always downwind and never farther than the law allows', () => {
  for (const stage of STAGES)
    for (const way of [1, -1]) {
      const lean = [0, 3, 6, 9, 12].map((v) => {
        const { k, run } = live(stage, 0, calmSense({ wind: () => ({ x: way * v, y: 0 }) }))
        run(2)
        let sum = 0
        run(3, {}, () => { sum += (own(k).bob.x - own(k).bob.px) * way / 180 })
        return Math.atan(sum / (SIZE[stage].thread / 60)) * DEG
      })
      const say = `${stage}: ${lean.map((d) => d.toFixed(1)).join(', ')} degrees`
      for (let i = 1; i < lean.length; i++) assert.ok(lean[i] > lean[i - 1] - 0.7, say)
      // Drag against weight: 0.02 v^2 / g.
      assert.ok(Math.abs(lean[3] - Math.atan((0.02 * 81) / 9.81) * DEG) < 3, say)
      assert.ok(lean[1] < 3, `${say}: in a light wind it hangs plumb`)
    }
})

test('luna: a longer thread is never quicker, and a steeper slope never moves the thread off plumb', () => {
  const [s, y, g] = STAGES.map((stage) => period(stage))
  assert.ok(s < y && y < g, `${s.toFixed(2)}, ${y.toFixed(2)}, ${g.toFixed(2)} s`)
  for (const stage of STAGES) {
    let was = -1e9
    for (const slope of [0.4, 0.2, 0, -0.2, -0.4]) {
      const { k, run } = live(stage, 0, aslope(slope))
      run(1, { still: true, act: 'hold' })
      const b = own(k).bob
      assert.ok(Math.abs(b.x - b.px) * 60 < 0.01, `${stage} at slope ${slope}: off plumb`)
      assert.ok(b.px * 60 > was, `${stage} at slope ${slope}: the body leans downhill, more for a steeper one`)
      was = b.px * 60
    }
  }
})

test('luna: a fuller Moon in the sky is never a darker Moon on the thread', () => {
  for (const stage of STAGES) {
    const share = [0.02, 0.1, 0.17, 0.25, 0.33, 0.4, 0.5].map((phase) => {
      const { k, run } = live(stage, 0.7, calmSense({ hour: 0, moon: { phase } }))
      run(0.4, { still: true })
      return painted(k, stage).share
    })
    for (let i = 1; i < share.length; i++) assert.ok(share[i] >= share[i - 1], share.map((q) => q.toFixed(2)).join(' '))
    assert.ok(share[0] < 0.1 && share[6] > 0.95, share.map((q) => q.toFixed(2)).join(' '))
  }
})
